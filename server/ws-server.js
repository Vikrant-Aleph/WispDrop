import {WebSocketServer} from "ws";
import crypto from "crypto"

import Peer from "./peer.js";
import {
    hasher,
    isValidPairKey,
    isValidPublicRoomId,
    isValidRoomSecret,
    isValidRoomType,
    randomizer
} from "./helper.js";
import {AttemptLimiter} from "./rate-limiter.js";
import PairKeyStore from "./pair-key-store.js";
import RoomRegistry from "./room-registry.js";

const MAX_ROOM_SECRETS_PER_MESSAGE = 1000;
const MAX_SDP_LENGTH = 64 * 1024;
const MAX_ICE_CANDIDATE_LENGTH = 4096;
const MAX_ICE_SDP_MID_LENGTH = 256;
const MAX_ICE_USERNAME_FRAGMENT_LENGTH = 1024;
const MAX_ICE_SDP_MLINE_INDEX = 65535;
const MAX_SIGNAL_MESSAGE_LENGTH = 96 * 1024;
const SDP_TYPES = new Set(['offer', 'answer', 'pranswer', 'rollback']);
const PAIR_MISS_LIMIT = 5;
const PAIR_MISS_CLOSE_CODE = 4008;

const SECURITY_DEFAULTS = {
    pairKeyTtlMs: 5 * 60 * 1000,
    maxPendingPairKeys: 1000,
    maxPendingPairKeysPerSource: 50,
    pairJoin: {limit: 10, windowMs: 10_000},
    pairJoinGlobal: {limit: 1000, windowMs: 10_000},
    publicJoin: {limit: 10, windowMs: 10_000},
    pairInitiate: {limit: 5, windowMs: 10_000},
    // Large public rooms may negotiate with many peers at once; keep a bound
    // that still covers normal ICE/SDP bursts.
    signal: {limit: 1000, windowMs: 10_000},
};

export default class PairDropWsServer {

    constructor(server, conf) {
        this._conf = conf

        const security = {...SECURITY_DEFAULTS, ...(conf.security ?? {})};
        this._rooms = new RoomRegistry();
        this._pairKeys = new PairKeyStore({
            ttlMs: security.pairKeyTtlMs,
            maxPending: security.maxPendingPairKeys
        });
        this._maxPendingPairKeysPerSource = security.maxPendingPairKeysPerSource;
        this._pairJoinLimiter = new AttemptLimiter(security.pairJoin);
        this._pairJoinGlobalLimiter = new AttemptLimiter(security.pairJoinGlobal);
        this._publicJoinLimiter = new AttemptLimiter(security.publicJoin);
        this._pairInitiateLimiter = new AttemptLimiter(security.pairInitiate);
        this._signalLimiter = new AttemptLimiter(security.signal);
        this._keepAliveTimers = new Map();

        this._wss = new WebSocketServer({ server });
        this._wss.on('connection', (socket, request) => this._onConnection(new Peer(socket, request, conf)));
    }

    _onConnection(peer) {
        peer.socket.on('message', message => this._onMessage(peer, message));
        peer.socket.onerror = e => console.error(e);

        this._keepAlive(peer);

        this._send(peer, {
            type: 'ws-config',
            wsConfig: {
                rtcConfig: this._conf.rtcConfig,
                wsFallback: this._conf.wsFallback
            }
        });

        // send displayName
        this._send(peer, {
            type: 'display-name',
            displayName: peer.name.displayName,
            deviceName: peer.name.deviceName,
            peerId: peer.id,
            peerIdHash: hasher.hashCodeSalted(peer.id)
        });
    }

    _onMessage(sender, message) {
        if (sender.disconnected) return;
        // Try to parse message
        try {
            message = JSON.parse(message);
        } catch (e) {
            console.warn("WS: Received JSON is malformed");
            return;
        }

        if (!message || typeof message !== 'object' || Array.isArray(message) || typeof message.type !== 'string') {
            console.warn("WS: Received message with invalid shape");
            return;
        }

        switch (message.type) {
            case 'disconnect':
                this._onDisconnect(sender);
                break;
            case 'pong':
                this._setKeepAliveTimerToNow(sender);
                break;
            case 'join-ip-room':
                this._joinIpRoom(sender);
                break;
            case 'room-secrets':
                this._onRoomSecrets(sender, message);
                break;
            case 'room-secrets-deleted':
                this._onRoomSecretsDeleted(sender, message);
                break;
            case 'pair-device-initiate':
                this._onPairDeviceInitiate(sender);
                break;
            case 'pair-device-join':
                this._onPairDeviceJoin(sender, message);
                break;
            case 'pair-device-cancel':
                this._onPairDeviceCancel(sender);
                break;
            case 'regenerate-room-secret':
                this._onRegenerateRoomSecret(sender, message);
                break;
            case 'create-public-room':
                this._onCreatePublicRoom(sender);
                break;
            case 'join-public-room':
                this._onJoinPublicRoom(sender, message);
                break;
            case 'leave-public-room':
                this._onLeavePublicRoom(sender);
                break;
            case 'signal':
                this._signalAndRelay(sender, message);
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
                // relay ws-fallback
                if (this._conf.wsFallback) {
                    this._signalAndRelay(sender, message);
                }
                else {
                    console.log("Websocket fallback is not activated on this instance.")
                }
        }
    }

    _signalAndRelay(sender, message) {
        if (!message.to || !Peer.isValidUuid(message.to)) return;

        const roomType = message.roomType;
        if (!isValidRoomType(roomType)) return;

        const roomId = roomType === 'ip' ? sender.ip : message.roomId;
        if (typeof roomId !== 'string' || !roomId) return;

        // The sender must be the connected member of this room, and the
        // recipient must be in the same room. Knowing an id/secret is not
        // enough to address another room.
        if (!this._rooms.isMember(roomType, roomId, sender)) return;
        const recipient = this._rooms.getPeer(roomType, roomId, message.to);
        if (!recipient || recipient === sender) return;

        if (message.type === 'signal') {
            if (!this._signalLimiter.take(sender.rateLimitKey).allowed) return;

            const signal = this._sanitizeSignal(message, roomType, roomId);
            if (!signal) return;

            signal.sender = {
                id: sender.id,
                rtcSupported: sender.rtcSupported
            };
            if (JSON.stringify(signal).length > MAX_SIGNAL_MESSAGE_LENGTH) return;
            this._send(recipient, signal);
            return;
        }

        // ws-fallback business frames keep their protocol fields, but the
        // server still controls routing and overwrites the sender identity.
        delete message.to;
        message.roomType = roomType;
        message.roomId = roomId;
        message.sender = {
            id: sender.id,
            rtcSupported: sender.rtcSupported
        };
        this._send(recipient, message);
    }

    _sanitizeSignal(message, roomType, roomId) {
        const signal = {
            type: 'signal',
            roomType: roomType,
            roomId: roomId
        };
        let hasPayload = false;

        if (message.sdp !== undefined) {
            const sdp = message.sdp;
            if (!sdp || typeof sdp !== 'object' || Array.isArray(sdp) ||
                !SDP_TYPES.has(sdp.type) ||
                typeof sdp.sdp !== 'string' || sdp.sdp.length === 0 || sdp.sdp.length > MAX_SDP_LENGTH) {
                return null;
            }
            signal.sdp = {
                type: sdp.type,
                sdp: sdp.sdp
            };
            hasPayload = true;
        }

        if (message.ice !== undefined) {
            const ice = message.ice;
            if (!ice || typeof ice !== 'object' || Array.isArray(ice) ||
                typeof ice.candidate !== 'string' || ice.candidate.length > MAX_ICE_CANDIDATE_LENGTH) {
                return null;
            }
            const sanitizedIce = {candidate: ice.candidate};
            if (ice.sdpMid === null || typeof ice.sdpMid === 'string') {
                if ((ice.sdpMid?.length ?? 0) > MAX_ICE_SDP_MID_LENGTH) return null;
                sanitizedIce.sdpMid = ice.sdpMid;
            }
            if (ice.sdpMLineIndex === null || Number.isInteger(ice.sdpMLineIndex)) {
                if (ice.sdpMLineIndex !== null &&
                    (ice.sdpMLineIndex < 0 || ice.sdpMLineIndex > MAX_ICE_SDP_MLINE_INDEX)) {
                    return null;
                }
                sanitizedIce.sdpMLineIndex = ice.sdpMLineIndex;
            }
            if (ice.usernameFragment === null || typeof ice.usernameFragment === 'string') {
                if ((ice.usernameFragment?.length ?? 0) > MAX_ICE_USERNAME_FRAGMENT_LENGTH) return null;
                sanitizedIce.usernameFragment = ice.usernameFragment;
            }
            signal.ice = sanitizedIce;
            hasPayload = true;
        }

        if (message.connected !== undefined) {
            if (typeof message.connected !== 'boolean') return null;
            signal.connected = message.connected;
            hasPayload = true;
        }

        return hasPayload ? signal : null;
    }

    _onDisconnect(sender) {
        this._disconnect(sender);
    }

    _disconnect(sender, closeCode) {
        if (sender.disconnected) return;
        sender.disconnected = true;
        this._removePairKey(sender.pairKey);
        sender.pairKey = null;
        sender.consecutivePairMisses = 0;

        this._cancelKeepAlive(sender);
        this._keepAliveTimers.delete(sender.id);

        this._leaveIpRoom(sender, true);
        this._leaveAllSecretRooms(sender, true);
        this._leavePublicRoom(sender, true);

        if (closeCode === undefined) sender.socket.terminate();
        else sender.socket.close(closeCode);
    }

    _onRoomSecrets(sender, message) {
        if (!Array.isArray(message.roomSecrets)) return;

        const roomSecrets = [...new Set(
            message.roomSecrets.slice(0, MAX_ROOM_SECRETS_PER_MESSAGE).filter(isValidRoomSecret)
        )];
        if (!roomSecrets.length) return;

        this._joinSecretRooms(sender, roomSecrets);
    }

    _onRoomSecretsDeleted(sender, message) {
        if (!Array.isArray(message.roomSecrets)) return;

        const roomSecrets = [...new Set(
            message.roomSecrets.slice(0, MAX_ROOM_SECRETS_PER_MESSAGE).filter(isValidRoomSecret)
        )];
        for (const roomSecret of roomSecrets) {
            this._deleteSecretRoom(sender, roomSecret);
        }
    }

    _deleteSecretRoom(requester, roomSecret) {
        if (!this._rooms.isMember('secret', roomSecret, requester)) return;

        const room = this._rooms.get('secret', roomSecret);
        if (!room) return;

        for (const peer of [...room.values()]) {
            this._leaveSecretRoom(peer, roomSecret, true);

            this._send(peer, {
                type: 'secret-room-deleted',
                roomSecret: roomSecret,
            });
        }

        this._rooms.deleteRoom('secret', roomSecret);
    }

    _onPairDeviceInitiate(sender) {
        this._expirePairKeys();

        if (!this._pairInitiateLimiter.take(sender.rateLimitKey).allowed) {
            this._send(sender, {type: 'join-key-rate-limit'});
            return;
        }

        const oldEntry = this._removePairKey(sender.pairKey);
        if (oldEntry) this._leaveSecretRoom(sender, oldEntry.roomSecret);

        if (this._pairKeys.size >= this._pairKeys.maxPending) {
            this._send(sender, {type: 'join-key-rate-limit'});
            return;
        }
        if (this._maxPendingPairKeysPerSource > 0 &&
            this._pairKeys.countFor(entry => entry.creator.rateLimitKey === sender.rateLimitKey) >=
            this._maxPendingPairKeysPerSource) {
            this._send(sender, {type: 'join-key-rate-limit'});
            return;
        }

        let pairKey;
        do {
            // get randomInt until keyRoom not occupied; include leading 0s
            pairKey = crypto.randomInt(1000000, 1999999).toString().substring(1);
        } while (this._pairKeys.has(pairKey));

        const roomSecret = randomizer.getRandomString(256);
        if (!this._pairKeys.create(pairKey, roomSecret, sender)) {
            this._send(sender, {type: 'join-key-rate-limit'});
            return;
        }

        this._send(sender, {
            type: 'pair-device-initiated',
            roomSecret: roomSecret,
            pairKey: pairKey
        });
        this._joinSecretRoom(sender, roomSecret);
    }

    _onPairDeviceJoin(sender, message) {
        if (!isValidPairKey(message.pairKey)) {
            this._send(sender, {type: 'pair-device-join-key-invalid'});
            return;
        }

        this._expirePairKeys();

        if (!this._pairJoinLimiter.take(sender.rateLimitKey).allowed) {
            this._send(sender, {type: 'join-key-rate-limit'});
            return;
        }
        if (!this._pairJoinGlobalLimiter.take('global').allowed) {
            this._send(sender, {type: 'join-key-rate-limit'});
            return;
        }

        const entry = this._pairKeys.get(message.pairKey);
        if (entry?.creator.id === sender.id) {
            this._send(sender, {type: 'pair-device-join-key-invalid'});
            return;
        }

        const consumed = entry && this._pairKeys.consume(message.pairKey);
        if (!consumed) {
            if (++sender.consecutivePairMisses >= PAIR_MISS_LIMIT) {
                this._disconnect(sender, PAIR_MISS_CLOSE_CODE);
            } else {
                this._send(sender, {type: 'pair-device-join-key-invalid'});
            }
            return;
        }

        sender.consecutivePairMisses = 0;
        this._send(sender, {
            type: 'pair-device-joined',
            roomSecret: consumed.roomSecret,
            peerId: consumed.creator.id
        });
        this._send(consumed.creator, {
            type: 'pair-device-joined',
            roomSecret: consumed.roomSecret,
            peerId: sender.id
        });
        this._joinSecretRoom(sender, consumed.roomSecret);

        const ownEntry = this._removePairKey(sender.pairKey);
        if (ownEntry) this._leaveSecretRoom(sender, ownEntry.roomSecret);
    }

    _onPairDeviceCancel(sender) {
        const pairKey = sender.pairKey

        if (!pairKey) return;

        const entry = this._removePairKey(pairKey);
        if (entry) this._leaveSecretRoom(sender, entry.roomSecret);
        this._send(sender, {
            type: 'pair-device-canceled',
            pairKey: pairKey,
        });
    }

    _onCreatePublicRoom(sender) {
        let publicRoomId;
        do {
            publicRoomId = randomizer.getRandomString(5, true).toLowerCase();
        } while (this._rooms.get('public-id', publicRoomId));

        this._send(sender, {
            type: 'public-room-created',
            roomId: publicRoomId
        });

        this._joinPublicRoom(sender, publicRoomId);
    }

    _onJoinPublicRoom(sender, message) {
        if (!isValidPublicRoomId(message.publicRoomId)) {
            this._send(sender, { type: 'public-room-id-invalid', publicRoomId: message.publicRoomId });
            return;
        }

        if (!this._publicJoinLimiter.take(sender.rateLimitKey).allowed) {
            this._send(sender, { type: 'join-key-rate-limit' });
            return;
        }

        if (!this._rooms.get('public-id', message.publicRoomId) && message.createIfInvalid !== true) {
            this._send(sender, { type: 'public-room-id-invalid', publicRoomId: message.publicRoomId });
            return;
        }

        this._leavePublicRoom(sender);
        this._joinPublicRoom(sender, message.publicRoomId);
    }

    _onLeavePublicRoom(sender) {
        this._leavePublicRoom(sender, true);
        this._send(sender, { type: 'public-room-left' });
    }

    _onRegenerateRoomSecret(sender, message) {
        const oldRoomSecret = message.roomSecret;
        if (!isValidRoomSecret(oldRoomSecret)) return;
        if (!this._rooms.isMember('secret', oldRoomSecret, sender)) return;

        const room = this._rooms.get('secret', oldRoomSecret);
        if (!room) return;

        const newRoomSecret = randomizer.getRandomString(256);

        // notify all other peers
        for (const peer of [...room.values()]) {
            this._send(peer, {
                type: 'room-secret-regenerated',
                oldRoomSecret: oldRoomSecret,
                newRoomSecret: newRoomSecret,
            });
            peer.removeRoomSecret(oldRoomSecret);
        }
        this._rooms.deleteRoom('secret', oldRoomSecret);
    }

    _removePairKey(pairKey) {
        return this._pairKeys.remove(pairKey);
    }

    _expirePairKeys() {
        for (const entry of this._pairKeys.prune()) {
            // A pending pair key only creates a room for its creator.
            if (this._rooms.isMember('secret', entry.roomSecret, entry.creator)) {
                this._leaveSecretRoom(entry.creator, entry.roomSecret);
            }
        }
    }

    _joinIpRoom(peer) {
        if (!peer.ip) return;
        this._joinRoom(peer, 'ip', peer.ip);
    }

    _joinSecretRoom(peer, roomSecret) {
        if (!this._joinRoom(peer, 'secret', roomSecret)) return;

        // add secret to peer
        peer.addRoomSecret(roomSecret);
    }

    _joinPublicRoom(peer, publicRoomId) {
        // prevent joining of 2 public rooms simultaneously
        this._leavePublicRoom(peer);

        if (!this._joinRoom(peer, 'public-id', publicRoomId)) return;

        peer.publicRoomId = publicRoomId;
    }

    _joinRoom(peer, roomType, roomId) {
        // roomType: 'ip', 'secret' or 'public-id'
        if (!isValidRoomType(roomType) || typeof roomId !== 'string' || !roomId) return false;

        const existingPeer = this._rooms.getPeer(roomType, roomId, peer.id);
        if (existingPeer) {
            // ensures that otherPeers never receive `peer-left` after `peer-joined` on reconnect.
            this._leaveRoom(existingPeer, roomType, roomId);
        }

        this._notifyPeers(peer, roomType, roomId);

        // add peer to room
        this._rooms.add(roomType, roomId, peer);
        return true;
    }


    _leaveIpRoom(peer, disconnect = false) {
        this._leaveRoom(peer, 'ip', peer.ip, disconnect);
    }

    _leaveSecretRoom(peer, roomSecret, disconnect = false) {
        this._leaveRoom(peer, 'secret', roomSecret, disconnect)

        //remove secret from peer
        peer.removeRoomSecret(roomSecret);
    }

    _leavePublicRoom(peer, disconnect = false) {
        if (!peer.publicRoomId) return;

        this._leaveRoom(peer, 'public-id', peer.publicRoomId, disconnect);

        peer.publicRoomId = null;
    }

    _leaveRoom(peer, roomType, roomId, disconnect = false) {
        const room = this._rooms.get(roomType, roomId);
        if (!room || room.get(peer.id) !== peer) return;

        // remove peer from room
        this._rooms.delete(roomType, roomId, peer.id);

        // delete room if empty and abort
        if (!room.size) return;

        // notify all other peers that remain in room that peer left
        for (const otherPeer of room.values()) {
            this._send(otherPeer, {
                type: 'peer-left',
                peerId: peer.id,
                roomType: roomType,
                roomId: roomId,
                disconnect: disconnect
            });
        }
    }

    _notifyPeers(peer, roomType, roomId) {
        const room = this._rooms.get(roomType, roomId);
        const peerInfo = peer.getInfo();
        const otherPeers = [];

        if (room) {
            for (const otherPeer of room.values()) {
                if (otherPeer.id === peer.id) continue;
                otherPeers.push(otherPeer.getInfo());

                this._send(otherPeer, {
                    type: 'peer-joined',
                    peer: peerInfo,
                    roomType: roomType,
                    roomId: roomId
                });
            }
        }

        // notify peer about peers already in the room; a newly created room
        // still gets an empty list so the client knows the join succeeded.
        this._send(peer, {
            type: 'peers',
            peers: otherPeers,
            roomType: roomType,
            roomId: roomId
        });
    }

    _joinSecretRooms(peer, roomSecrets) {
        for (let i=0; i<roomSecrets.length; i++) {
            this._joinSecretRoom(peer, roomSecrets[i]);
        }
    }

    _leaveAllSecretRooms(peer, disconnect = false) {
        for (const roomSecret of [...peer.roomSecrets]) {
            this._leaveSecretRoom(peer, roomSecret, disconnect);
        }
    }

    _send(peer, message) {
        if (!peer) return;
        if (this._wss.readyState !== this._wss.OPEN) return;
        message = JSON.stringify(message);
        peer.socket.send(message);
    }

    _keepAlive(peer) {
        this._cancelKeepAlive(peer);
        let timeout = 1000;

        if (!this._keepAliveTimers.has(peer.id)) {
            this._keepAliveTimers.set(peer.id, {
                timer: 0,
                lastBeat: Date.now()
            });
        }

        const keepAliveTimer = this._keepAliveTimers.get(peer.id);

        if (Date.now() - keepAliveTimer.lastBeat > 5 * timeout) {
            // Disconnect peer if unresponsive for 5s
            this._disconnect(peer);
            return;
        }

        this._send(peer, { type: 'ping' });

        keepAliveTimer.timer = setTimeout(() => this._keepAlive(peer), timeout);
    }

    _cancelKeepAlive(peer) {
        if (this._keepAliveTimers.get(peer.id)?.timer) {
            clearTimeout(this._keepAliveTimers.get(peer.id).timer);
        }
    }

    _setKeepAliveTimerToNow(peer) {
        if (this._keepAliveTimers.get(peer.id)?.lastBeat) {
            this._keepAliveTimers.get(peer.id).lastBeat = Date.now();
        }
    }
}