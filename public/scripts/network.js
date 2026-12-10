const TRANSFER_CHUNK_BYTES = 64 * 1024;
const TRANSFER_PARTITION_BYTES = 1024 * 1024;
const RTC_BUFFER_LOW = 256 * 1024;
const RTC_BUFFER_HIGH = 1024 * 1024;
const TRANSFER_INTEGRITY = 'sha256-v1';
const TRANSFER_RESUME = 'opfs-resume-v1';
const TRANSFER_ID = /^[0-9a-f]{32}$/;
const TRANSFER_DIGEST = /^[0-9a-f]{64}$/;
// The server sends a heartbeat every second; a quiet socket for this long is treated as stale.
const WS_LIVENESS_MS = 2500;

class ServerConnection {

    constructor() {
        Events.on('pagehide', _ => {
            this._pageHidden = true;
            clearTimeout(this._reconnectTimer);
            this._clearLivenessTimer();
            this._disconnect();
        });
        Events.on('pageshow', e => {
            if (!e.persisted) return;
            this._pageHidden = false;
            this._connect();
        });
        Events.on('visibilitychange', _ => {
            if (!document.hidden) this._connect();
        });

        if (navigator.connection) {
            navigator.connection.addEventListener('change', _ => this._reconnect());
        }

        Events.on('room-secrets', e => this.send({ type: 'room-secrets', roomSecrets: e.detail }));
        Events.on('join-ip-room', _ => this.send({ type: 'join-ip-room'}));
        Events.on('room-secrets-deleted', e => this.send({ type: 'room-secrets-deleted', roomSecrets: e.detail}));
        Events.on('regenerate-room-secret', e => this.send({ type: 'regenerate-room-secret', roomSecret: e.detail}));
        Events.on('pair-device-initiate', _ => this._onPairDeviceInitiate());
        Events.on('pair-device-join', e => this._onPairDeviceJoin(e.detail));
        Events.on('pair-device-cancel', _ => this.send({ type: 'pair-device-cancel' }));

        Events.on('create-public-room', _ => this._onCreatePublicRoom());
        Events.on('join-public-room', e => this._onJoinPublicRoom(e.detail.roomId, e.detail.createIfInvalid));
        Events.on('leave-public-room', _ => this._onLeavePublicRoom());

        Events.on('online', _ => this._connect());

        this._getConfig().then(() => this._connect());
    }

    _getConfig() {
        console.log('Loading config...');
        return new Promise(resolve => {
            const xhr = new XMLHttpRequest();
            const load = () => {
                xhr.open('GET', 'config');
                xhr.send();
            };
            const retry = () => setTimeout(load, 1000);

            xhr.addEventListener('load', () => {
                if (xhr.status !== 200) return retry();

                let config;
                try {
                    config = JSON.parse(xhr.responseText);
                } catch (_) {
                    // A proxy or gateway can temporarily return HTML with status 200.
                    console.warn('Invalid JSON from /config; retrying.');
                    return retry();
                }
                if (!config || typeof config !== 'object' || Array.isArray(config)) {
                    console.warn('Invalid config object; retrying.');
                    return retry();
                }
                console.log('Config loaded');
                this._config = config;
                Events.fire('config', config);
                resolve();
            });
            xhr.addEventListener('error', retry);
            load();
        });
    }

    _setWsConfig(wsConfig) {
        this._wsConfig = wsConfig;
        Events.fire('ws-config', wsConfig);
    }

    _connect() {
        clearTimeout(this._reconnectTimer);
        // navigator.onLine is only a browser hint, not a test of the signaling endpoint.
        if (!this._config || this._pageHidden || this._isConnected() || this._isConnecting()) return;
        if (this._isReconnect && !this._pairingPolicyReconnect) {
            Events.fire('notify-user', {
                message: Localization.getTranslation("notifications.connecting"),
                persistent: true
            });
        }
        const ws = new WebSocket(this._endpoint());
        ws.binaryType = 'arraybuffer';
        ws.onopen = _ => { if (this._socket === ws) this._onOpen(); };
        ws.onmessage = e => { if (this._socket === ws) this._onMessage(e.data); };
        ws.onclose = e => { if (this._socket === ws) this._onDisconnect(e); };
        ws.onerror = _ => { if (this._socket === ws) console.error('WS: connection error'); };
        this._socket = ws;
    }

    _onOpen() {
        console.log('WS: server connected');
        Events.fire('ws-connected', {showReconnectNotice: this._isReconnect === true && !this._pairingPolicyReconnect});
        this._pairingPolicyReconnect = false;
    }

    _onPairDeviceInitiate() {
        if (!this._isConnected()) {
            Events.fire('notify-user', {message: Localization.getTranslation("notifications.online-requirement-pairing"), type: 'warning'});
            return;
        }
        this.send({ type: 'pair-device-initiate' });
    }

    _onPairDeviceJoin(pairKey) {
        if (!this._isConnected()) {
            setTimeout(() => this._onPairDeviceJoin(pairKey), 1000);
            return;
        }
        this.send({ type: 'pair-device-join', pairKey: pairKey });
    }

    _onCreatePublicRoom() {
        if (!this._isConnected()) {
            Events.fire('notify-user', {message: Localization.getTranslation("notifications.online-requirement-public-room"), type: 'warning'});
            return;
        }
        this.send({ type: 'create-public-room' });
    }

    _onJoinPublicRoom(roomId, createIfInvalid) {
        if (!this._isConnected()) {
            setTimeout(() => this._onJoinPublicRoom(roomId), 1000);
            return;
        }
        this.send({ type: 'join-public-room', publicRoomId: roomId, createIfInvalid: createIfInvalid });
    }

    _onLeavePublicRoom() {
        if (!this._isConnected()) {
            setTimeout(() => this._onLeavePublicRoom(), 1000);
            return;
        }
        this.send({ type: 'leave-public-room' });
    }

    _onMessage(msg) {
        // Any frame (the server's ping included) proves the current socket is alive.
        this._clearLivenessTimer();
        msg = JSON.parse(msg);
        // Raw signaling frames may contain ICE addresses, pairing secrets or credentials.
        switch (msg.type) {
            case 'ws-config':
                this._setWsConfig(msg.wsConfig);
                break;
            case 'peers':
                this._onPeers(msg);
                break;
            case 'peer-joined':
                Events.fire('peer-joined', msg);
                break;
            case 'peer-left':
                Events.fire('peer-left', msg);
                break;
            case 'signal':
                Events.fire('signal', msg);
                break;
            case 'ping':
                this.send({ type: 'pong' });
                break;
            case 'display-name':
                this._onDisplayName(msg);
                break;
            case 'pair-device-initiated':
                Events.fire('pair-device-initiated', msg);
                break;
            case 'pair-device-joined':
                Events.fire('pair-device-joined', msg);
                break;
            case 'pair-device-join-key-invalid':
                Events.fire('pair-device-join-key-invalid');
                break;
            case 'pair-device-canceled':
                Events.fire('pair-device-canceled', msg.pairKey);
                break;
            case 'join-key-rate-limit':
                Events.fire('notify-user', {message: Localization.getTranslation("notifications.rate-limit-join-key"), type: 'warning'});
                break;
            case 'secret-room-deleted':
                Events.fire('secret-room-deleted', msg.roomSecret);
                break;
            case 'room-secret-regenerated':
                Events.fire('room-secret-regenerated', msg);
                break;
            case 'public-room-id-invalid':
                Events.fire('public-room-id-invalid', msg.publicRoomId);
                break;
            case 'public-room-created':
                Events.fire('public-room-created', msg.roomId);
                break;
            case 'public-room-left':
                Events.fire('public-room-left');
                break;
            case 'request':
            case 'header':
            case 'partition':
            case 'partition-received':
            case 'progress':
            case 'files-transfer-response':
            case 'file-transfer-complete':
            case 'message-transfer-complete':
            case 'text':
            case 'display-name-changed':
            case 'ws-chunk':
                // ws-fallback
                if (this._wsConfig.wsFallback) {
                    Events.fire('ws-relay', JSON.stringify(msg));
                }
                else {
                    console.log("WS receive: message type is for websocket fallback only but websocket fallback is not activated on this instance.")
                }
                break;
            default:
                console.error('WS receive: unknown message type');
        }
    }

    send(msg) {
        if (!this._isConnected()) return;
        this._socket.send(JSON.stringify(msg));
    }

    _onPeers(msg) {
        Events.fire('peers', msg);
    }

    _onDisplayName(msg) {
        // Add peerId and peerIdHash to sessionStorage to authenticate as the same device on page reload
        sessionStorage.setItem('peer_id', msg.peerId);
        sessionStorage.setItem('peer_id_hash', msg.peerIdHash);

        // Add peerId to localStorage to mark it for other PairDrop tabs on the same browser
        BrowserTabsConnector
            .addPeerIdToLocalStorage()
            .then(peerId => {
                if (!peerId) return;
                console.log("successfully added peerId to localStorage");

                // Only now join rooms
                Events.fire('join-ip-room');
                PersistentStorage.getAllRoomSecrets()
                    .then(roomSecrets => {
                        Events.fire('room-secrets', roomSecrets);
                    });
            });

        Events.fire('display-name', msg);
    }

    _endpoint() {
        const protocol = location.protocol.startsWith('https') ? 'wss' : 'ws';
        // Check whether the instance specifies another signaling server otherwise use the current instance for signaling
        let wsServerDomain = this._config.signalingServer
            ? this._config.signalingServer
            : location.host + location.pathname;

        let wsUrl = new URL(protocol + '://' + wsServerDomain + 'server');

        wsUrl.searchParams.append('webrtc_supported', window.isRtcSupported ? 'true' : 'false');

        const peerId = sessionStorage.getItem('peer_id');
        const peerIdHash = sessionStorage.getItem('peer_id_hash');
        if (peerId && peerIdHash) {
            wsUrl.searchParams.append('peer_id', peerId);
            wsUrl.searchParams.append('peer_id_hash', peerIdHash);
        }

        return wsUrl.toString();
    }

    _disconnect() {
        this._clearLivenessTimer();
        this.send({ type: 'disconnect' });

        const peerId = sessionStorage.getItem('peer_id');
        BrowserTabsConnector
            .removePeerIdFromLocalStorage(peerId)
            .then(_ => {
                console.log("successfully removed peerId from localStorage");
            });

        if (!this._socket) return;

        this._socket.onclose = null;
        this._socket.close();
        this._socket = null;
        Events.fire('ws-disconnected');
        this._isReconnect = true;
    }

    _onDisconnect(event) {
        this._clearLivenessTimer();
        this._socket = null;
        this._isReconnect = true;
        if (event.code === 4008) {
            this._pairingPolicyReconnect = true;
            Events.fire('notify-user', {message: Localization.getTranslation('notifications.pairing-too-many-misses'), type: 'warning'});
        }
        console.log('WS: server disconnected');
        // Keep the retry delay, but publish the closure before a new connection can open.
        this._reconnectTimer = setTimeout(() => this._connect(), 1100);
        Events.fire('ws-disconnected');
    }

    _isConnected() {
        return this._socket && this._socket.readyState === this._socket.OPEN;
    }

    _isConnecting() {
        return this._socket && this._socket.readyState === this._socket.CONNECTING;
    }

    _reconnect() {
        if (!this._config || this._pageHidden) return;
        // Never abort a handshake: closing a CONNECTING socket drops the peer id
        // from the multi-tab list and emits "closed before the connection is established".
        if (this._isConnecting()) return;
        if (!this._isConnected()) {
            this._connect();
            return;
        }
        // An OPEN socket may still be healthy after a network-information change.
        // Wait for the server heartbeat before tearing it down.
        if (this._livenessTimer) return;
        this._livenessTimer = setTimeout(() => {
            this._livenessTimer = null;
            if (!this._isConnected() || this._pageHidden) return;
            this._softReconnect();
        }, WS_LIVENESS_MS);
    }

    _softReconnect() {
        if (!this._config || this._pageHidden || !this._isConnected()) return;
        const socket = this._socket;
        this._socket = null;
        socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
        socket.close();
        // Keep sessionStorage.peer_id, the tab list and the server rooms: reconnect with
        // the same peer id instead of sending the hard 'disconnect'.
        this._isReconnect = true;
        this._connect();
    }

    _clearLivenessTimer() {
        if (!this._livenessTimer) return;
        clearTimeout(this._livenessTimer);
        this._livenessTimer = null;
    }
}

class Peer {

    constructor(serverConnection, isCaller, peerId, roomType, roomId) {
        this._server = serverConnection;
        this._isCaller = isCaller;
        this._peerId = peerId;

        this._roomIds = {};
        this._updateRoomIds(roomType, roomId);

        this._fileTransfer = null;
        this._busy = false;

        // evaluate auto accept
        this._evaluateAutoAccept();
    }

    sendJSON(message) {
        this._send(JSON.stringify(message));
    }

    // Is overwritten in expanding classes
    _send(message) {}

    sendDisplayName(displayName) {
        this.sendJSON({type: 'display-name-changed', displayName: displayName});
    }

    _isSameBrowser() {
        return BrowserTabsConnector.peerIsSameBrowser(this._peerId);
    }

    _isPaired() {
        return !!this._roomIds['secret'];
    }

    _getPairSecret() {
        return this._roomIds['secret'];
    }

    _regenerationOfPairSecretNeeded() {
        return this._getPairSecret() && this._getPairSecret().length !== 256
    }

    _getRoomTypes() {
        return Object.keys(this._roomIds);
    }

    _updateRoomIds(roomType, roomId) {
        const roomTypeIsSecret = roomType === "secret";
        const roomIdIsNotPairSecret = this._getPairSecret() !== roomId;

        // if peer is another browser tab, peer is not identifiable with roomSecret as browser tabs share all roomSecrets
        // -> do not delete duplicates and do not regenerate room secrets
        if (!this._isSameBrowser()
            && roomTypeIsSecret
            && this._isPaired()
            && roomIdIsNotPairSecret) {
            // multiple roomSecrets with same peer -> delete old roomSecret
            PersistentStorage
                .deleteRoomSecret(this._getPairSecret())
                .then(deletedRoomSecret => {
                    if (deletedRoomSecret) console.log('Successfully deleted duplicate room secret for the same peer');
                });
        }

        this._roomIds[roomType] = roomId;

        if (!this._isSameBrowser()
            &&  roomTypeIsSecret
            &&  this._isPaired()
            &&  this._regenerationOfPairSecretNeeded()
            &&  this._isCaller) {
            // increase security by initiating the increase of the roomSecret length
            // from 64 chars (<v1.7.0) to 256 chars (v1.7.0+)
            console.log('RoomSecret is regenerated to increase security')
            Events.fire('regenerate-room-secret', this._getPairSecret());
        }
    }

    _removeRoomType(roomType) {
        delete this._roomIds[roomType];

        Events.fire('room-type-removed', {
            peerId: this._peerId,
            roomType: roomType
        });
    }

    _evaluateAutoAccept() {
        if (!this._isPaired()) {
            this._setAutoAccept(false);
            return;
        }

        PersistentStorage
            .getRoomSecretEntry(this._getPairSecret())
            .then(roomSecretEntry => {
                const autoAccept = roomSecretEntry
                    ? roomSecretEntry.entry.auto_accept
                    : false;
                this._setAutoAccept(autoAccept);
            })
            .catch(_ => {
                this._setAutoAccept(false);
            });
    }

    _setAutoAccept(autoAccept) {
        this._autoAccept = !this._isSameBrowser()
            ? autoAccept
            : false;
    }

    async requestFileTransfer(files) {
        if (!files.length || this._fileTransfer) return;
        const state = this._beginFileTransfer('send', {files});
        try {
            const header = files.map(file => ({name: file.name, size: file.size, mime: file.type}));
            const totalSize = header.reduce((total, file) => total + file.size, 0);
            const imagesOnly = header.every(file => file.mime.startsWith('image/'));
            this._fileProgress(0, 'prepare');
            let thumbnailDataUrl = '';
            if (files[0].type.startsWith('image/') && files[0].size < TransferStorage.limit) {
                try { thumbnailDataUrl = await getThumbnailAsDataUrl(files[0], 400, null, 0.9); }
                catch (_) { /* Optional preview. */ }
            }
            if (this._fileTransfer !== state) return;
            state.phase = 'pending';
            const capabilities = this._supportsIntegrity()
                ? {integrity: TRANSFER_INTEGRITY, transferId: Array.from(crypto.getRandomValues(new Uint8Array(16)),
                    byte => byte.toString(16).padStart(2, '0')).join('')}
                : {};
            if (capabilities.integrity && typeof TransferResume !== 'undefined') capabilities.resume = TRANSFER_RESUME;
            state.transferId = capabilities.transferId;
            state.resumeOffered = capabilities.resume === TRANSFER_RESUME;
            this.sendJSON({type: 'request', header, totalSize, imagesOnly, thumbnailDataUrl, ...capabilities});
            this._fileProgress(0, 'wait');
        } catch (_) {
            this._failFileTransfer(state);
        }
    }

    _supportsIntegrity() {
        return this.rtcSupported === true && typeof globalThis.sha256?.create === 'function';
    }

    _transferFileId(state) {
        return `${state.transferId}:${state.index}`;
    }

    _fileFailureReason(state) {
        return state.integrity && state.direction === 'receive' && state.phase === 'receiving' &&
            state.offset === state.request.header[state.index]?.size ? 'file-integrity-failed' : 'file-stream-error';
    }

    _beginFileTransfer(direction, properties) {
        const state = {direction, index: 0, phase: 'preparing', controller: new AbortController(), ...properties};
        this._fileTransfer = state;
        this._busy = true;
        this._touchFileTransfer(state);
        return state;
    }

    _waitingForResumeHeader(state) {
        return state.direction === 'receive' && state.resumeEnabled &&
            (state.phase === 'accepted' || state.phase === 'resume-ready');
    }

    _touchFileTransfer(state) {
        if (this._fileTransfer !== state) return;
        clearTimeout(state.timeout);
        state.timeout = setTimeout(() => {
            if (this._fileTransfer !== state) return;
            const preserve = this._waitingForResumeHeader(state);
            const resumeWait = preserve || state.phase === 'await-offset' || state.phase === 'aligning';
            if (resumeWait) this._notifyFileTransfer('file-resume-timeout');
            this._failFileTransfer(state, true, this._fileFailureReason(state), !resumeWait, preserve);
        }, 120_000);
    }

    _fileProgress(progress, status) {
        Events.fire('set-progress', {peerId: this._peerId, progress, status});
    }

    _notifyFileTransfer(key, params) {
        Events.fire('notify-user', Localization.getTranslation(`notifications.${key}`, null, params));
    }

    _setReceiveCancellable(state, active) {
        if (Boolean(state.receiveCancellable) === active) return;
        state.receiveCancellable = active;
        Events.fire('receive-transfer-active', {peerId: this._peerId, request: state.request, active});
    }

    _cancelReceivingTransfer(request) {
        const state = this._fileTransfer;
        if (state?.receiveCancellable && state.request === request) {
            state.cancelRequested = true;
            this._failFileTransfer(state, true, 'file-transfer-canceled');
        }
    }

    _clearFileTransfer(state) {
        if (this._fileTransfer !== state) return false;
        this._fileTransfer = null;
        this._busy = false;
        clearTimeout(state.timeout);
        this._setReceiveCancellable(state, false);
        return true;
    }

    _failFileTransfer(state, notifyPeer = false, reason = 'file-stream-error', notify = true, preserve = false) {
        if (!state || !this._clearFileTransfer(state)) return;
        state.preserve = preserve;
        state.controller.abort();
        this._fileProgress(1, 'wait');
        if (state.request && (state.phase === 'pending' || state.phase === 'preparing')) {
            Events.fire('file-transfer-request-ended', {peerId: this._peerId, request: state.request});
        }
        if (notify) this._notifyFileTransfer(reason);
        if (notifyPeer) {
            try { this.sendJSON({type: 'files-transfer-response', accepted: false, reason}); }
            catch (_) { /* The link may already be closed. */ }
        }
        // Wait for any in-flight write/finalization before disposing its resources.
        if (state.direction === 'receive') {
            void state.queue.then(async () => {
                try {
                    if (preserve && state.resume) await state.resume.keep();
                    else await state.writer?.abort();
                }
                finally { await this._releaseReceived(state.outputs); }
            }).catch(() => {});
        }
    }

    async _releaseReceived(outputs) {
        await Promise.allSettled(outputs.map(output => output.release?.()));
    }

    _onMessage(message) {
        if (typeof message !== 'string') {
            this._queueReceive(state => this._receiveChunk(state, message), message?.byteLength ?? 0);
            return;
        }
        try {
            const frame = JSON.parse(message);
            switch (frame.type) {
                case 'request': this._onFilesTransferRequest(frame); break;
                case 'header': this._queueReceive(state => this._receiveHeader(state, frame)); break;
                case 'file-offer': this._queueReceive(state => this._receiveOffer(state, frame)); break;
                case 'file-accept': void this._receiveResumeOffset(frame); break;
                case 'partition': this._queueReceive(state => this._acknowledgePartition(state, frame)); break;
                case 'partition-received': this._onPartitionAcknowledged(frame); break;
                case 'progress':
                    if (this._fileTransfer?.direction === 'send' && Number.isFinite(frame.progress) &&
                        frame.progress >= 0 && frame.progress <= 1) this._fileProgress(frame.progress, 'transfer');
                    break;
                case 'files-transfer-response': this._onFileTransferRequestResponded(frame); break;
                case 'file-transfer-done':
                    this._queueReceive(state => this._checkReceivedDigest(state, frame));
                    break;
                case 'file-transfer-complete': this._onFileTransferCompleted(frame); break;
                case 'message-transfer-complete': this._onMessageTransferCompleted(); break;
                case 'text': this._onTextReceived(frame); break;
                case 'display-name-changed': this._onDisplayNameChanged(frame); break;
            }
        } catch (_) {
            this._failFileTransfer(this._fileTransfer, true);
        }
    }

    _onFilesTransferRequest(request) {
        const header = request.header;
        if (this._fileTransfer || !Array.isArray(header) || !header.length || !header.every(file =>
                file && typeof file.name === 'string' && file.name.length && !/[\\/\u0000-\u001f]/.test(file.name) &&
                Number.isSafeInteger(file.size) && file.size >= 0 && (file.mime == null || typeof file.mime === 'string')) ||
            !Number.isSafeInteger(request.totalSize) || request.totalSize !== header.reduce((total, file) => total + file.size, 0)) {
            this.sendJSON({type: 'files-transfer-response', accepted: false});
            return;
        }
        if (request.thumbnailDataUrl != null && typeof request.thumbnailDataUrl !== 'string') {
            this.sendJSON({type: 'files-transfer-response', accepted: false});
            return;
        }
        const integrity = this._supportsIntegrity() && request.integrity === TRANSFER_INTEGRITY;
        if (integrity && (typeof request.transferId !== 'string' || !TRANSFER_ID.test(request.transferId))) {
            this.sendJSON({type: 'files-transfer-response', accepted: false, reason: 'file-integrity-failed'});
            return;
        }
        const mode = TransferStorage.modeFor(request);
        const resumeEnabled = integrity && request.resume === TRANSFER_RESUME && mode === 'opfs' &&
            typeof TransferResume !== 'undefined' && TransferResume.available();
        const state = this._beginFileTransfer('receive', {
            integrity, transferId: integrity ? request.transferId : undefined, resumeEnabled,
            request, mode, queue: Promise.resolve(), pendingBytes: 0,
            pendingFrames: 0, outputs: [], received: 0, lastProgress: 0
        });
        state.phase = 'pending';
        if (this._autoAccept && state.mode !== 'direct') {
            void this._respondToFileTransferRequest(true);
            return;
        }
        Events.fire('files-transfer-request', {request, peerId: this._peerId});
    }

    async _respondToFileTransferRequest(accepted, userGesture, request) {
        const state = this._fileTransfer;
        if (state?.direction !== 'receive' || state.phase !== 'pending' || (request && request !== state.request)) return;
        if (!accepted) {
            this._failFileTransfer(state, true, undefined, false);
            return;
        }
        if (state.mode === 'direct' && !userGesture) return;
        state.phase = 'preparing';
        this._touchFileTransfer(state);
        try {
            // Invoke the picker before the first await, in the trusted click's synchronous stack.
            const save = state.mode === 'direct' ? TransferStorage.pick(state.request.header[0].name) : null;
            state.destination = await save;
            if (this._fileTransfer !== state) return;
            if (!state.resumeEnabled) {
                const writer = await TransferStorage.open(state.mode, state.request.header[0], state.destination);
                if (this._fileTransfer !== state) { await writer.abort(); return; }
                state.writer = writer;
            }
            state.phase = 'accepted';
            const capabilities = state.integrity ? {integrity: TRANSFER_INTEGRITY, transferId: state.transferId} : {};
            if (state.resumeEnabled) capabilities.resume = TRANSFER_RESUME;
            this.sendJSON({type: 'files-transfer-response', accepted: true, ...capabilities});
            this._setReceiveCancellable(state, true);
            if (this.rtcSupported && !state.integrity) this._notifyFileTransfer('file-integrity-unsupported');
        } catch (error) {
            this._failFileTransfer(state, true, state.mode === 'direct' && ['AbortError', 'NotAllowedError'].includes(error?.name)
                ? 'file-save-canceled' : 'file-storage-unavailable');
        }
    }

    _queueReceive(action, bytes = 0) {
        const state = this._fileTransfer;
        if (state?.direction !== 'receive' || !['accepted', 'resume-ready', 'receiving'].includes(state.phase)) return;
        if (state.pendingFrames >= 2048 || state.pendingBytes + bytes > TRANSFER_PARTITION_BYTES) {
            this._failFileTransfer(state, true);
            return;
        }
        state.pendingBytes += bytes;
        state.pendingFrames++;
        state.queue = state.queue.then(async () => {
            if (this._fileTransfer === state) await action(state);
        }).catch(() => this._failFileTransfer(state, true)).finally(() => {
            state.pendingBytes -= bytes;
            state.pendingFrames--;
        });
    }

    async _receiveOffer(state, frame) {
        const meta = state.request.header[state.index];
        const restart = frame.restart === true;
        if (!state.resumeEnabled || !meta || frame.fileId !== this._transferFileId(state) || frame.name !== meta.name ||
            frame.size !== meta.size || (frame.mime || '') !== (meta.mime || '') ||
            typeof frame.fileFingerprint !== 'string' || !TRANSFER_DIGEST.test(frame.fileFingerprint) ||
            (restart ? state.phase !== 'resume-ready' || state.resumeRestarted || frame.fileFingerprint !== state.fileFingerprint
                : state.phase !== 'accepted')) {
            this._failFileTransfer(state, true);
            return;
        }
        if (restart) {
            state.resumeRestarted = true;
            await state.writer.abort();
            state.writer = state.resume = null;
            if (this._fileTransfer !== state) return;
        } else {
            state.fileFingerprint = frame.fileFingerprint;
            state.resumeRestarted = false;
        }
        this._touchFileTransfer(state);
        const session = await TransferResume.prepare({...meta, fingerprint: frame.fileFingerprint}, {
            restart, signal: state.controller.signal, discardOnAbort: () => state.cancelRequested
        });
        if (this._fileTransfer !== state) {
            if (state.preserve) await session?.keep();
            else await session?.writer.abort();
            return;
        }
        const writer = session ? session.writer : await TransferStorage.open(state.mode, meta, state.destination);
        if (this._fileTransfer !== state) { await writer.abort(); return; }
        state.resume = session;
        state.writer = writer;
        state.resumeOffset = session?.offset ?? 0;
        state.phase = 'resume-ready';
        this.sendJSON({type: 'file-accept', fileId: frame.fileId, offset: state.resumeOffset, prefixSha256: session?.prefix ?? null});
    }

    async _receiveHeader(state, header) {
        const expected = state.request.header[state.index];
        const offset = state.resumeEnabled ? state.resumeOffset : 0;
        if (state.phase !== (state.resumeEnabled ? 'resume-ready' : 'accepted') ||
            !expected || expected.name !== header.name || expected.size !== header.size ||
            (expected.mime || '') !== (header.mime || '') || (state.resumeEnabled && header.offset !== offset)) {
            throw new Error('Invalid file header');
        }
        if (state.integrity && header.fileId !== this._transferFileId(state)) {
            this._failFileTransfer(state, true, 'file-integrity-failed');
            return;
        }
        state.hash = state.integrity ? state.resume?.hash ?? sha256.create() : null;
        state.offset = state.partitionStart = offset;
        state.received += offset;
        state.phase = 'receiving';
        if (offset) {
            this._notifyFileTransfer('file-transfer-resuming', {progress: Math.floor(offset * 100 / expected.size)});
            this._fileProgress(state.received / state.request.totalSize, 'transfer');
        }
        this._touchFileTransfer(state);
        if (!state.writer) {
            const writer = await TransferStorage.open(state.mode, expected, state.destination);
            if (this._fileTransfer !== state) { await writer.abort(); return; }
            state.writer = writer;
        }
        if (expected.size === 0 && !state.integrity) await this._finishReceivedFile(state);
    }

    async _receiveChunk(state, chunk) {
        if (!(chunk instanceof ArrayBuffer)) throw new Error('Invalid chunk');
        if (!chunk.byteLength) return; // Old senders may send one empty chunk for an empty file.
        const size = state.request.header[state.index]?.size;
        if (state.phase !== 'receiving' || !state.writer || chunk.byteLength > TRANSFER_CHUNK_BYTES ||
            state.offset + chunk.byteLength > size || state.offset + chunk.byteLength > state.partitionStart + TRANSFER_PARTITION_BYTES) {
            throw new Error('Unexpected file chunk');
        }
        this._touchFileTransfer(state);
        await state.writer.write(chunk);
        if (this._fileTransfer !== state) return;
        state.hash?.update(chunk);
        state.offset += chunk.byteLength;
        state.received += chunk.byteLength;
        if (state.resume) {
            await state.resume.checkpoint(state.offset, state.hash);
            if (this._fileTransfer !== state) return;
        }
        const progress = state.received / state.request.totalSize;
        this._fileProgress(progress, 'transfer');
        if (progress - state.lastProgress >= 0.005 || progress === 1) {
            state.lastProgress = progress;
            this.sendJSON({type: 'progress', progress});
        }
        if (state.offset === size && !state.integrity) await this._finishReceivedFile(state);
    }

    _acknowledgePartition(state, frame) {
        if (state.phase !== 'receiving' || !Number.isSafeInteger(frame.offset) ||
            frame.offset !== state.offset || frame.offset <= state.partitionStart) throw new Error('Invalid partition');
        state.partitionStart = state.offset;
        this.sendJSON({type: 'partition-received', offset: state.offset});
    }

    async _checkReceivedDigest(state, frame) {
        if (!state.integrity) return;
        const file = state.request.header[state.index];
        if (state.phase !== 'receiving' || !file || frame.fileId !== this._transferFileId(state) ||
            frame.totalBytes !== file.size || state.offset !== file.size || typeof frame.sha256 !== 'string' ||
            !TRANSFER_DIGEST.test(frame.sha256) || frame.sha256 !== state.hash.hex()) {
            this._failFileTransfer(state, true, 'file-integrity-failed');
            return;
        }
        await this._finishReceivedFile(state);
    }

    async _finishReceivedFile(state) {
        const acknowledgement = state.integrity ? {fileId: this._transferFileId(state)} : {};
        if (state.index + 1 === state.request.header.length) this._setReceiveCancellable(state, false);
        const output = await state.writer.close();
        state.writer = null;
        state.resume = null;
        if (this._fileTransfer !== state) { await output?.release?.(); return; }
        if (output) state.outputs.push(output);
        if (output) Events.fire('file-received', output.file); // Android compatibility hook.
        state.index++;
        state.phase = 'accepted';
        if (state.index === state.request.header.length) {
            this._clearFileTransfer(state);
            if (state.mode === 'direct') {
                this._fileProgress(1, 'process');
                this._notifyFileTransfer(state.integrity ? 'file-saved-and-verified' : 'file-saved-to-disk');
            } else {
                this._fileProgress(1, 'process');
                if (state.integrity) this._notifyFileTransfer('file-integrity-passed');
                Events.fire('files-received', {
                    integrityVerified: state.integrity,
                    integrityApplicable: this.rtcSupported === true,
                    peerId: this._peerId, files: state.outputs.map(output => output.file), outputs: state.outputs,
                    imagesOnly: state.request.imagesOnly, totalSize: state.request.totalSize,
                    storageMode: state.mode, release: () => this._releaseReceived(state.outputs)
                });
            }
        }
        this.sendJSON({type: 'file-transfer-complete', ...acknowledgement});
    }

    _onFileTransferRequestResponded(frame) {
        const state = this._fileTransfer;
        if (!state) return;
        if (frame.accepted === false) {
            const reason = ['ios-memory-limit', 'file-storage-unavailable', 'file-stream-error', 'file-integrity-failed',
                'file-transfer-canceled'].includes(frame.reason)
                ? frame.reason : 'file-stream-error';
            const preserve = frame.reason === 'file-stream-error' && this._waitingForResumeHeader(state);
            this._failFileTransfer(state, false, reason, reason !== 'file-stream-error' || state.phase !== 'pending', preserve);
            return;
        }
        if (frame.accepted !== true || state.direction !== 'send' || state.phase !== 'pending') return;
        if (frame.integrity !== undefined &&
            (frame.integrity !== TRANSFER_INTEGRITY || !state.transferId || frame.transferId !== state.transferId)) {
            this._failFileTransfer(state, true, 'file-integrity-failed');
            return;
        }
        state.integrity = frame.integrity === TRANSFER_INTEGRITY;
        state.resumeEnabled = state.integrity && state.resumeOffered && frame.resume === TRANSFER_RESUME;
        Events.fire('file-transfer-accepted');
        this._fileProgress(0, 'transfer');
        this._startNextFile(state);
    }

    _startNextFile(state) {
        if (!state.resumeEnabled) { this._sendFileHeader(state); return; }
        state.resumeRestarted = false;
        state.phase = 'fingerprint';
        this._touchFileTransfer(state);
        void (async () => {
            try {
                const fileFingerprint = await TransferResume.fingerprint(state.files[state.index], state.controller.signal);
                if (this._fileTransfer !== state) return;
                state.fileFingerprint = fileFingerprint;
                this._sendFileOffer(state, false);
            } catch (_) { this._failFileTransfer(state, true); }
        })();
    }

    _sendFileOffer(state, restart) {
        const file = state.files[state.index];
        state.phase = 'await-offset';
        this._touchFileTransfer(state);
        this.sendJSON({type: 'file-offer', fileId: this._transferFileId(state), fileFingerprint: state.fileFingerprint,
            name: file.name, size: file.size, mime: file.type, restart});
    }

    async _receiveResumeOffset(frame) {
        const state = this._fileTransfer;
        if (state?.direction !== 'send' || !state.resumeEnabled || state.phase !== 'await-offset') return;
        if (frame.fileId !== this._transferFileId(state)) { this._failFileTransfer(state, true); return; }
        const file = state.files[state.index];
        const offset = frame.offset;
        state.phase = 'aligning';
        this._touchFileTransfer(state);
        try {
            if (offset === 0 && frame.prefixSha256 == null) { this._sendFileHeader(state); return; }
            if (!state.resumeRestarted && Number.isSafeInteger(offset) && offset > 0 && offset < file.size &&
                typeof frame.prefixSha256 === 'string' && TRANSFER_DIGEST.test(frame.prefixSha256)) {
                const prefix = await TransferResume.hashPrefix(file, offset, state.controller.signal);
                if (this._fileTransfer !== state) return;
                if (prefix.digest === frame.prefixSha256) {
                    this._sendFileHeader(state, offset, prefix.hash);
                    return;
                }
            }
            if (state.resumeRestarted) { this._failFileTransfer(state, true); return; }
            state.resumeRestarted = true;
            this._sendFileOffer(state, true);
        } catch (_) { this._failFileTransfer(state, true); }
    }

    _sendFileHeader(state, offset = 0, prefixHash = null) {
        const file = state.files[state.index];
        state.offset = offset;
        state.hash = state.integrity ? prefixHash ?? sha256.create() : null;
        const metadata = state.integrity ? {fileId: this._transferFileId(state)} : {};
        if (state.resumeEnabled) metadata.offset = offset;
        this.sendJSON({type: 'header', size: file.size, name: file.name, mime: file.type, ...metadata});
        void this._sendPartition(state);
    }

    async _sendPartition(state) {
        state.phase = 'sending';
        const file = state.files[state.index];
        const end = Math.min(file.size, state.offset + TRANSFER_PARTITION_BYTES);
        try {
            while (state.offset < end) {
                const next = Math.min(end, state.offset + this._fileChunkSize());
                await this._waitForFileBuffer(next - state.offset, state);
                if (this._fileTransfer !== state) return;
                const chunk = await file.slice(state.offset, next).arrayBuffer();
                await this._waitForFileBuffer(chunk.byteLength, state);
                if (this._fileTransfer !== state) return;
                state.hash?.update(chunk);
                this._send(chunk);
                this._touchFileTransfer(state);
                state.offset = next;
            }
            if (state.offset === file.size) {
                state.phase = 'sent';
                if (state.integrity) this.sendJSON({type: 'file-transfer-done', fileId: this._transferFileId(state),
                    totalBytes: file.size, sha256: state.hash.hex()});
            } else {
                state.phase = 'partition';
                this.sendJSON({type: 'partition', offset: state.offset});
            }
        } catch (_) {
            this._failFileTransfer(state, true);
        }
    }

    _fileChunkSize() { return TRANSFER_CHUNK_BYTES; }
    _waitForFileBuffer() { } // WebSocket fallback retains the existing partition flow.

    _onPartitionAcknowledged(frame) {
        const state = this._fileTransfer;
        if (state?.direction !== 'send' || state.phase !== 'partition') return;
        // Older PairDrop clients echo the entire partition object as `offset`.
        const offset = frame.offset?.type === 'partition' ? frame.offset.offset : frame.offset;
        if (offset !== state.offset) { this._failFileTransfer(state, true); return; }
        void this._sendPartition(state);
    }

    _onFileTransferCompleted(frame) {
        const state = this._fileTransfer;
        if (state?.direction !== 'send' || state.phase !== 'sent') return;
        if (state.integrity && frame.fileId !== this._transferFileId(state)) {
            this._failFileTransfer(state, true, 'file-integrity-failed');
            return;
        }
        if (++state.index < state.files.length) this._startNextFile(state);
        else {
            this._clearFileTransfer(state);
            this._fileProgress(1, 'transfer');
            this._notifyFileTransfer('file-transfer-completed');
            Events.fire('files-sent'); // Android compatibility hook.
        }
    }

    _onMessageTransferCompleted() {
        Events.fire('notify-user', {message: Localization.getTranslation("notifications.message-transfer-completed"), type: 'success'});
    }

    sendText(text) {
        const unescaped = btoa(unescape(encodeURIComponent(text)));
        this.sendJSON({ type: 'text', text: unescaped });
    }

    _onTextReceived(message) {
        if (!message.text) return;
        const escaped = decodeURIComponent(escape(atob(message.text)));
        Events.fire('text-received', { text: escaped, peerId: this._peerId });
        this.sendJSON({ type: 'message-transfer-complete' });
    }

    _onDisplayNameChanged(message) {
        const displayNameHasChanged = this._displayName !== message.displayName

        if (message.displayName && displayNameHasChanged) {
            this._displayName = message.displayName;
        }

        Events.fire('peer-display-name-changed', {peerId: this._peerId, displayName: message.displayName});

        if (!displayNameHasChanged) return;
        Events.fire('notify-peer-display-name-changed', this._peerId);
    }
}

class RTCPeer extends Peer {

    constructor(serverConnection, isCaller, peerId, roomType, roomId, rtcConfig) {
        super(serverConnection, isCaller, peerId, roomType, roomId);

        this.rtcSupported = true;
        this.rtcConfig = rtcConfig
        this._natType = null;
        this._natCollected = false;
        this._hasRelay = false;

        if (!this._isCaller) return; // we will listen for a caller
        this._connect();
    }

    _connect() {
        if (!this._conn || this._conn.signalingState === "closed") this._openConnection();

        if (this._isCaller) {
            this._openChannel();
        }
        else {
            this._conn.ondatachannel = e => this._onChannelOpened(e);
        }
    }

    _openConnection() {
        this._conn = new RTCPeerConnection(this.rtcConfig);
        this._conn.onicecandidate = e => this._onIceCandidate(e);
        this._conn.onicecandidateerror = _ => this._onError('ICE candidate gathering error');
        this._conn.onconnectionstatechange = _ => this._onConnectionStateChange();
        this._conn.oniceconnectionstatechange = e => this._onIceConnectionStateChange(e);
        this._conn.onicegatheringstatechange = _ => this._onIceGatheringStateChange();
    }

    _openChannel() {
        if (!this._conn) return;

        const channel = this._conn.createDataChannel('data-channel', {
            ordered: true,
            reliable: true // Obsolete. See https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/reliable
        });
        channel.bufferedAmountLowThreshold = RTC_BUFFER_LOW;
        channel.onopen = e => this._onChannelOpened(e);
        channel.onerror = _ => this._onError('DataChannel open error');

        this._conn
            .createOffer()
            .then(d => this._onDescription(d))
            .catch(() => this._onError('Could not create an offer'));
    }

    _onDescription(description) {
        // description.sdp = description.sdp.replace('b=AS:30', 'b=AS:1638400');
        this._conn
            .setLocalDescription(description)
            .then(_ => this._sendSignal({ sdp: description }))
            .catch(() => this._onError('Could not set or send the local description'));
    }

    _onIceCandidate(event) {
        if (!event.candidate) return;
        if (event.candidate.type === 'relay') this._hasRelay = true;
        this._sendSignal({ ice: event.candidate });
    }

    onServerMessage(message) {
        if (!this._conn) this._connect();

        if (message.sdp) {
            this._conn
                .setRemoteDescription(message.sdp)
                .then(_ => {
                    if (message.sdp.type === 'offer') {
                        return this._conn
                            .createAnswer()
                            .then(d => this._onDescription(d));
                    }
                })
                .catch(() => this._onError('Could not process the remote description'));
        }
        else if (message.ice) {
            this._conn
                .addIceCandidate(new RTCIceCandidate(message.ice))
                .catch(() => this._onError('Could not add the remote ICE candidate'));
        }
    }

    _onChannelOpened(event) {
        console.log('RTC: channel opened');
        const channel = event.channel || event.target;
        channel.binaryType = 'arraybuffer';
        channel.bufferedAmountLowThreshold = RTC_BUFFER_LOW;
        channel.onmessage = event => { if (this._channel === channel) this._onMessage(event.data); };
        channel.onclose = () => { if (this._channel === channel) this._onChannelClosed(); };
        channel.onerror = () => { if (this._channel === channel) this._failFileTransfer(this._fileTransfer, false, undefined, true, true); };
        this._channel = channel;
        Events.on('beforeunload', e => this._onBeforeUnload(e));
        Events.on('pagehide', _ => this._onPageHide());
        Events.fire('peer-connected', {peerId: this._peerId, connectionHash: this.getConnectionHash()});
    }

    _fileChunkSize() {
        const maxMessageSize = this._conn?.sctp?.maxMessageSize;
        return Number.isSafeInteger(maxMessageSize) && maxMessageSize > 0
            ? Math.min(TRANSFER_CHUNK_BYTES, maxMessageSize) : TRANSFER_CHUNK_BYTES;
    }

    _waitForFileBuffer(bytes, state) {
        const channel = state.channel ||= this._channel;
        const signal = state.controller.signal;
        if (!channel || channel !== this._channel || channel.readyState !== 'open' || signal.aborted) {
            throw new Error('File channel closed');
        }
        if (channel.bufferedAmount + bytes <= RTC_BUFFER_HIGH) return;
        return new Promise((resolve, reject) => {
            const cleanup = () => {
                channel.removeEventListener('bufferedamountlow', onLow);
                channel.removeEventListener('close', onStop);
                channel.removeEventListener('error', onStop);
                signal.removeEventListener('abort', onStop);
            };
            const onStop = () => { cleanup(); reject(new Error('File channel closed')); };
            const onLow = () => {
                if (channel !== this._channel || channel.readyState !== 'open' || signal.aborted) { onStop(); return; }
                if (channel.bufferedAmount > RTC_BUFFER_LOW) return;
                cleanup();
                resolve();
            };
            channel.addEventListener('bufferedamountlow', onLow);
            channel.addEventListener('close', onStop);
            channel.addEventListener('error', onStop);
            signal.addEventListener('abort', onStop);
            onLow(); // Close/drain can race with listener registration.
        });
    }

    getConnectionHash() {
        const localDescriptionLines = this._conn.localDescription.sdp.split("\r\n");
        const remoteDescriptionLines = this._conn.remoteDescription.sdp.split("\r\n");
        let localConnectionFingerprint, remoteConnectionFingerprint;
        for (let i=0; i<localDescriptionLines.length; i++) {
            if (localDescriptionLines[i].startsWith("a=fingerprint:")) {
                localConnectionFingerprint = localDescriptionLines[i].substring(14);
                break;
            }
        }
        for (let i=0; i<remoteDescriptionLines.length; i++) {
            if (remoteDescriptionLines[i].startsWith("a=fingerprint:")) {
                remoteConnectionFingerprint = remoteDescriptionLines[i].substring(14);
                break;
            }
        }
        const combinedFingerprints = this._isCaller
            ? localConnectionFingerprint + remoteConnectionFingerprint
            : remoteConnectionFingerprint + localConnectionFingerprint;
        let hash = cyrb53(combinedFingerprints).toString();
        while (hash.length < 16) {
            hash = "0" + hash;
        }
        return hash;
    }

    _onBeforeUnload(e) {
        if (this._busy) {
            e.preventDefault();
            return Localization.getTranslation("notifications.unfinished-transfers-warning");
        }
    }

    _onPageHide() {
        this._disconnect();
    }

    _disconnect() {
        this._failFileTransfer(this._fileTransfer, false, undefined, false, true);
        if (this._conn && this._channel) {
            this._channel.onclose = null;
            this._channel.close();
        }
        Events.fire('peer-disconnected', this._peerId);
    }

    _onChannelClosed() {
        console.log('RTC: channel closed');
        Events.fire('peer-disconnected', this._peerId);
        if (!this._isCaller) return;
        this._connect(); // reopen the channel
    }

    _onIceGatheringStateChange() {
        if (this._conn.iceGatheringState === 'complete') this._collectNatType();
    }

    _collectNatType() {
        if (this._natCollected || !this._conn || typeof this._conn.getStats !== 'function') return;
        this._natCollected = true;
        this._conn.getStats()
            .then(stats => {
                const type = NatType.evaluate(NatType.fromStats(stats));
                this._natType = type;
                NatType.publish(type);
            })
            .catch(() => {
                // Keep the neutral 'unknown'; never print the raw stats error.
            });
    }

    _onConnectionStateChange() {
        console.log('RTC: state changed:', this._conn.connectionState);
        switch (this._conn.connectionState) {
            case 'disconnected':
                Events.fire('peer-disconnected', this._peerId);
                this._onError('rtc connection disconnected');
                break;
            case 'failed':
                Events.fire('peer-connection-failed', {
                    peerId: this._peerId,
                    natType: this._natType || 'unknown',
                    relay: this._hasRelay,
                    signalingStable: !!(this._server && this._server._isConnected())
                });
                Events.fire('peer-disconnected', this._peerId);
                this._onError('rtc connection failed');
                break;
        }
    }

    _onIceConnectionStateChange() {
        switch (this._conn.iceConnectionState) {
            case 'failed':
                this._onError('ICE Gathering failed');
                break;
            default:
                console.log('ICE Gathering', this._conn.iceConnectionState);
        }
    }

    _onError(stage) {
        // RTC error objects can include a STUN URL, candidate address or SDP.
        console.error('RTC:', stage);
    }

    _send(message) {
        if (!this._channel) this.refresh();
        this._channel.send(message);
    }

    _sendSignal(signal) {
        signal.type = 'signal';
        signal.to = this._peerId;
        signal.roomType = this._getRoomTypes()[0];
        signal.roomId = this._roomIds[this._getRoomTypes()[0]];
        this._server.send(signal);
    }

    refresh() {
        // check if channel is open. otherwise create one
        if (this._isConnected() || this._isConnecting()) return;

        // only reconnect if peer is caller
        if (!this._isCaller) return;

        this._connect();
    }

    _isConnected() {
        return this._channel && this._channel.readyState === 'open';
    }

    _isConnecting() {
        return this._channel && this._channel.readyState === 'connecting';
    }

    sendDisplayName(displayName) {
        if (!this._isConnected()) return;
        super.sendDisplayName(displayName);
    }
}

class WSPeer extends Peer {

    constructor(serverConnection, isCaller, peerId, roomType, roomId) {
        super(serverConnection, isCaller, peerId, roomType, roomId);

        this.rtcSupported = false;

        if (!this._isCaller) return; // we will listen for a caller
        this._sendSignal();
    }

    _send(chunk) {
        this.sendJSON({
            type: 'ws-chunk',
            chunk: arrayBufferToBase64(chunk)
        });
    }

    sendJSON(message) {
        message.to = this._peerId;
        message.roomType = this._getRoomTypes()[0];
        message.roomId = this._roomIds[this._getRoomTypes()[0]];
        this._server.send(message);
    }

    _sendSignal(connected = false) {
        this.sendJSON({type: 'signal', connected: connected});
    }

    onServerMessage(message) {
        this._peerId = message.sender.id;
        Events.fire('peer-connected', {peerId: message.sender.id, connectionHash: this.getConnectionHash()})
        if (message.connected) return;
        this._sendSignal(true);
    }

    getConnectionHash() {
        // Todo: implement SubtleCrypto asymmetric encryption and create connectionHash from public keys
        return "";
    }
}

class PeersManager {

    constructor(serverConnection) {
        this.peers = {};
        this._server = serverConnection;
        Events.on('signal', e => this._onMessage(e.detail));
        Events.on('peers', e => this._onPeers(e.detail));
        Events.on('files-selected', e => this._onFilesSelected(e.detail));
        Events.on('respond-to-files-transfer-request', e => this._onRespondToFileTransferRequest(e.detail));
        Events.on('cancel-receiving-transfer', ({detail}) => this.peers[detail.peerId]?._cancelReceivingTransfer(detail.request));
        Events.on('send-text', e => this._onSendText(e.detail));
        Events.on('peer-left', e => this._onPeerLeft(e.detail));
        Events.on('peer-joined', e => this._onPeerJoined(e.detail));
        Events.on('peer-connected', e => this._onPeerConnected(e.detail.peerId));
        Events.on('peer-disconnected', e => this._onPeerDisconnected(e.detail));

        // this device closes connection
        Events.on('room-secrets-deleted', e => this._onRoomSecretsDeleted(e.detail));
        Events.on('leave-public-room', e => this._onLeavePublicRoom(e.detail));

        // peer closes connection
        Events.on('secret-room-deleted', e => this._onSecretRoomDeleted(e.detail));

        Events.on('room-secret-regenerated', e => this._onRoomSecretRegenerated(e.detail));
        Events.on('display-name', e => this._onDisplayName(e.detail.displayName));
        Events.on('self-display-name-changed', e => this._notifyPeersDisplayNameChanged(e.detail));
        Events.on('notify-peer-display-name-changed', e => this._notifyPeerDisplayNameChanged(e.detail));
        Events.on('auto-accept-updated', e => this._onAutoAcceptUpdated(e.detail.roomSecret, e.detail.autoAccept));
        Events.on('ws-disconnected', _ => this._onWsDisconnected());
        Events.on('ws-relay', e => this._onWsRelay(e.detail));
        Events.on('ws-config', e => this._onWsConfig(e.detail));
    }

    _onWsConfig(wsConfig) {
        this._wsConfig = wsConfig;
    }

    _onMessage(message) {
        const peerId = message.sender.id;
        this.peers[peerId].onServerMessage(message);
    }

    _refreshPeer(peerId, roomType, roomId) {
        if (!this._peerExists(peerId)) return false;

        const peer = this.peers[peerId];
        const roomTypesDiffer = Object.keys(peer._roomIds)[0] !== roomType;
        const roomIdsDiffer = peer._roomIds[roomType] !== roomId;

        // if roomType or roomId for roomType differs peer is already connected
        // -> only update roomSecret and reevaluate auto accept
        if (roomTypesDiffer || roomIdsDiffer) {
            peer._updateRoomIds(roomType, roomId);
            peer._evaluateAutoAccept();

            return true;
        }

        peer.refresh();

        return true;
    }

    _createOrRefreshPeer(isCaller, peerId, roomType, roomId, rtcSupported) {
        if (this._peerExists(peerId)) {
            this._refreshPeer(peerId, roomType, roomId);
            return;
        }

        if (window.isRtcSupported && rtcSupported) {
            this.peers[peerId] = new RTCPeer(this._server, isCaller, peerId, roomType, roomId, this._wsConfig.rtcConfig);
        }
        else if (this._wsConfig.wsFallback) {
            this.peers[peerId] = new WSPeer(this._server, isCaller, peerId, roomType, roomId);
        }
        else {
            console.warn("Websocket fallback is not activated on this instance.\n" +
                "Activate WebRTC in this browser or ask the admin of this instance to activate the websocket fallback.")
        }
    }

    _onPeerJoined(message) {
        this._createOrRefreshPeer(false, message.peer.id, message.roomType, message.roomId, message.peer.rtcSupported);
    }

    _onPeers(message) {
        message.peers.forEach(peer => {
            this._createOrRefreshPeer(true, peer.id, message.roomType, message.roomId, peer.rtcSupported);
        })
    }

    _onWsRelay(message) {
        if (!this._wsConfig.wsFallback) return;

        const messageJSON = JSON.parse(message);
        if (messageJSON.type === 'ws-chunk') message = base64ToArrayBuffer(messageJSON.chunk);
        this.peers[messageJSON.sender.id]._onMessage(message);
    }

    _onRespondToFileTransferRequest(detail) {
        void this.peers[detail.to]?._respondToFileTransferRequest(detail.accepted, detail.userGesture, detail.request);
    }

    async _onFilesSelected(message) {
        let files = mime.addMissingMimeTypesToFiles([...message.files]);
        await this.peers[message.to].requestFileTransfer(files);
    }

    _onSendText(message) {
        this.peers[message.to].sendText(message.text);
    }

    _onPeerLeft(message) {
        if (this._peerExists(message.peerId) && this._webRtcSupported(message.peerId)) {
            console.log('WS: peer left');
        }
        if (message.disconnect === true) {
            // if user actively disconnected from PairDrop server, disconnect all peer to peer connections immediately
            this._disconnectOrRemoveRoomTypeByPeerId(message.peerId, message.roomType);

            // If no peers are connected anymore, we can safely assume that no other tab on the same browser is connected:
            // Tidy up peerIds in localStorage
            if (Object.keys(this.peers).length === 0) {
                BrowserTabsConnector
                    .removeOtherPeerIdsFromLocalStorage()
                    .then(peerIds => {
                        if (!peerIds) return;
                        console.log("successfully removed other peerIds from localStorage");
                    });
            }
        }
    }

    _onPeerConnected(peerId) {
        this._notifyPeerDisplayNameChanged(peerId);
    }

    _peerExists(peerId) {
        return !!this.peers[peerId];
    }

    _webRtcSupported(peerId) {
        return this.peers[peerId].rtcSupported
    }

    _onWsDisconnected() {
        if (!this._wsConfig || !this._wsConfig.wsFallback) return;

        for (const peerId in this.peers) {
            if (!this._webRtcSupported(peerId)) {
                Events.fire('peer-disconnected', peerId);
            }
        }
    }

    _onPeerDisconnected(peerId) {
        const peer = this.peers[peerId];
        delete this.peers[peerId];
        if (!peer) return;
        peer._failFileTransfer(peer._fileTransfer, false, undefined, true, true);
        if (!peer._conn) return;
        if (peer._channel) peer._channel.onclose = null;
        peer._conn.close();
        peer._busy = false;
        peer._roomIds = {};
    }

    _onRoomSecretsDeleted(roomSecrets) {
        for (let i=0; i<roomSecrets.length; i++) {
            this._disconnectOrRemoveRoomTypeByRoomId('secret', roomSecrets[i]);
        }
    }

    _onLeavePublicRoom(publicRoomId) {
        this._disconnectOrRemoveRoomTypeByRoomId('public-id', publicRoomId);
    }

    _onSecretRoomDeleted(roomSecret) {
        this._disconnectOrRemoveRoomTypeByRoomId('secret', roomSecret);
    }

    _disconnectOrRemoveRoomTypeByRoomId(roomType, roomId) {
        const peerIds = this._getPeerIdsFromRoomId(roomId);

        if (!peerIds.length) return;

        for (let i=0; i<peerIds.length; i++) {
            this._disconnectOrRemoveRoomTypeByPeerId(peerIds[i], roomType);
        }
    }

    _disconnectOrRemoveRoomTypeByPeerId(peerId, roomType) {
        const peer = this.peers[peerId];

        if (!peer) return;

        if (peer._getRoomTypes().length > 1) {
            peer._removeRoomType(roomType);
        }
        else {
            Events.fire('peer-disconnected', peerId);
        }
    }

    _onRoomSecretRegenerated(message) {
        PersistentStorage
            .updateRoomSecret(message.oldRoomSecret, message.newRoomSecret)
            .then(_ => {
                console.log("successfully regenerated room secret");
                Events.fire("room-secrets", [message.newRoomSecret]);
            })
    }

    _notifyPeersDisplayNameChanged(newDisplayName) {
        this._displayName = newDisplayName ? newDisplayName : this._originalDisplayName;
        for (const peerId in this.peers) {
            this._notifyPeerDisplayNameChanged(peerId);
        }
    }

    _notifyPeerDisplayNameChanged(peerId) {
        const peer = this.peers[peerId];
        if (!peer) return;
        this.peers[peerId].sendDisplayName(this._displayName);
    }

    _onDisplayName(displayName) {
        this._originalDisplayName = displayName;
        // if the displayName has not been changed (yet) set the displayName to the original displayName
        if (!this._displayName) this._displayName = displayName;
    }

    _onAutoAcceptUpdated(roomSecret, autoAccept) {
        const peerId = this._getPeerIdsFromRoomId(roomSecret)[0];

        if (!peerId) return;

        this.peers[peerId]._setAutoAccept(autoAccept);
    }

    _getPeerIdsFromRoomId(roomId) {
        if (!roomId) return [];

        let peerIds = []
        for (const peerId in this.peers) {
            const peer = this.peers[peerId];

            // peer must have same roomId.
            if (Object.values(peer._roomIds).includes(roomId)) {
                peerIds.push(peer._peerId);
            }
        }
        return peerIds;
    }
}
