import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createCipheriv, createHash } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, mkdtemp, open, readFile, readdir, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createInflateRaw } from 'node:zlib';

// Run with Node 24, existing project dependencies and locally installed Chromium:
// node dev/checks/browser-loopback.mjs [--root <checkout>] [--browser <binary>] [--guard] [--stream] [--integrity] [--resume] [--resume-review] [--download-lifecycle] [--download-fallback] [--network-recovery] [--ice-probe] [--sw-log-privacy]
// Add --resume --memory <output.json> [--memory-size <MiB>] to sample the resumable OPFS transfer.
const options = { root: fileURLToPath(new URL('../..', import.meta.url)), browser: process.env.BROWSER_BIN };
for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === '--guard') options.guard = true;
    else if (arg === '--stream') options.stream = true;
    else if (arg === '--integrity') options.integrity = true;
    else if (arg === '--resume') options.resume = true;
    else if (arg === '--resume-review') options.resumeReview = true;
    else if (arg === '--download-lifecycle') options.downloadLifecycle = true;
    else if (arg === '--download-fallback') options.downloadFallback = true;
    else if (arg === '--network-recovery') options.networkRecovery = true;
    else if (arg === '--ice-probe') options.iceProbe = true;
    else if (arg === '--sw-log-privacy') options.swLogPrivacy = true;
    else if (['--root', '--browser', '--memory', '--memory-size'].includes(arg) && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) {
        options[arg.slice(2)] = process.argv[++i];
    } else throw new Error(`Unknown or incomplete option: ${arg}`);
}
assert(!options.memory || options.resume, '--memory requires --resume');
const measuredMiB = Number(options['memory-size'] ?? 500);
assert(options['memory-size'] === undefined || (options.memory && Number.isSafeInteger(measuredMiB) && measuredMiB >= 50),
    '--memory-size requires --memory and an integer of at least 50 MiB');

const loopback = '127.0.0.1';
// Chromium may omit literal loopback ICE candidates even with its loopback flag.
// Allow only host ICE candidates addressed to an interface on this same machine.
const localAddresses = [...new Set(['127.0.0.1', '::1', ...Object.values(networkInterfaces()).flat().map(entry => entry.address)])];
const browser = options.browser ?? [
    ...[process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
        .filter(Boolean).flatMap(base => [
            join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'),
            join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        ]),
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
].find(path => existsSync(path));
assert(browser && existsSync(browser), 'Local Chromium binary not found. Supply --browser <path> or BROWSER_BIN.');
const root = resolve(options.root);
assert(existsSync(join(root, 'server/index.js')), `No project server entry under ${root}`);
const work = await mkdtemp(join(tmpdir(), 'wispdrop-browser-loopback-'));
const started = Date.now();
const cleanups = [];
let phase = 'startup';

async function waitFor(description, probe, timeoutMs = 15_000) {
    const end = Date.now() + timeoutMs;
    let result;
    do {
        result = await probe();
        if (result) return result;
        await delay(75);
    } while (Date.now() < end);
    throw new Error(`Timed out waiting for ${description} (${timeoutMs} ms)`);
}

async function listen(server) {
    server.listen(0, loopback);
    await once(server, 'listening');
    return server.address().port;
}

function launch(binary, args, extra = {}) {
    const child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, ...extra });
    let error;
    let output = '';
    const closed = new Promise(resolve => child.once('close', resolve));
    child.on('error', exception => { error = exception; });
    for (const pipe of [child.stdout, child.stderr]) {
        pipe.on('data', chunk => { output = (output + chunk).slice(-4000); });
    }
    cleanups.push(async () => {
        if (child.exitCode === null && child.signalCode === null) child.kill();
        await closed;
    });
    const status = () => {
        if (error) throw error;
        if (child.exitCode !== null || child.signalCode !== null) {
            throw new Error(`Process exited before test readiness: ${child.exitCode ?? child.signalCode}\n${output}`);
        }
        return output;
    };
    status.pid = child.pid;
    return status;
}

async function localFetch(port, path) {
    return fetch(`http://${loopback}:${port}${path}`, { redirect: 'error', signal: AbortSignal.timeout(1000) });
}

async function startServer(rtcConfig = { iceServers: [] }) {
    const reservation = createServer();
    const port = await listen(reservation);
    await new Promise((resolve, reject) => reservation.close(err => err ? reject(err) : resolve()));
    const rtcPath = join(work, `rtc-${port}.json`);
    await writeFile(rtcPath, JSON.stringify(rtcConfig));
    // Do not inherit deployment config, proxies or custom Node preload options.
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
        /^(path|pathext|systemroot|windir|temp|tmp|tmpdir|home|userprofile)$/i.test(name)));
    const status = launch(process.execPath, ['server/index.js', '--localhost-only'], {
        cwd: root,
        env: { ...env, PORT: String(port), RTC_CONFIG: rtcPath, WS_FALLBACK: 'false', SIGNALING_SERVER: 'false', DEBUG_MODE: 'false' },
    });
    await waitFor('server startup', async () => {
        if (!status().includes(`is running on port ${port}`)) return false;
        const response = await localFetch(port, '/config').catch(() => null);
        if (!response?.ok) return false;
        assert.equal((await response.json()).signalingServer, false);
        return true;
    });
    return port;
}

async function connectCdp(url) {
    const socket = new WebSocket(url);
    const opened = new Promise((resolve, reject) => {
        socket.addEventListener('open', resolve, { once: true });
        socket.addEventListener('error', () => reject(new Error('CDP websocket failed to open')), { once: true });
    });
    const paramsById = new Map();
    const events = new Map();
    let nextId = 0;
    socket.addEventListener('message', event => {
        const reply = JSON.parse(event.data);
        if (!reply.id) {
            for (const listener of events.get(reply.method) ?? []) listener(reply.params, reply.sessionId);
            return;
        }
        const pending = paramsById.get(reply.id);
        if (!pending) return;
        if (reply.error) pending.reject(new Error(`${pending.method}: ${reply.error.message}`));
        else pending.resolve(reply.result);
    });
    socket.addEventListener('close', () => {
        for (const pending of paramsById.values()) pending.reject(new Error(`CDP closed during ${pending.method}`));
    });
    cleanups.push(() => { if (socket.readyState < WebSocket.CLOSING) socket.close(); });
    const controller = new AbortController();
    try {
        await Promise.race([opened, delay(5000, null, { signal: controller.signal }).then(() => {
            throw new Error('Timed out opening CDP websocket');
        })]);
    } finally {
        controller.abort();
    }
    return {
        on(method, listener) {
            if (!events.has(method)) events.set(method, []);
            events.get(method).push(listener);
        },
        async send(method, params = {}, sessionId) {
            if (socket.readyState !== WebSocket.OPEN) throw new Error(`CDP is not open for ${method}`);
            const id = ++nextId;
            let timer;
            try {
                return await new Promise((resolve, reject) => {
                    paramsById.set(id, { method, resolve, reject });
                    timer = setTimeout(() => reject(new Error(`CDP timed out: ${method}`)), 5000);
                    socket.send(JSON.stringify({ id, method, params, sessionId }));
                });
            } finally {
                clearTimeout(timer);
                paramsById.delete(id);
            }
        },
        async eval(expression, sessionId) {
            const response = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
            if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
            return response.result.value;
        },
    };
}

function observePage(hostAddresses) {
    const probe = window.__loopbackProbe = { focus: [], registrationAttempts: 0, dbOpens: 0, wsConfig: null, ice: [] };
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...args) {
        probe.dbOpens++;
        return Reflect.apply(open, this, args);
    };
    window.addEventListener('focusin', event => { probe.focus.push(event.target); });
    window.addEventListener('ws-config', event => { probe.wsConfig = event.detail; });
    const register = ServiceWorkerContainer.prototype.register;
    ServiceWorkerContainer.prototype.register = function (...args) {
        probe.registrationAttempts++;
        return Reflect.apply(register, this, args);
    };

    const fieldsAreLocal = fields => fields[7] === 'host' && hostAddresses.includes(fields[4]);
    probe.isLocalAddress = address => hostAddresses.includes(address);
    const addIceCandidate = RTCPeerConnection.prototype.addIceCandidate;
    RTCPeerConnection.prototype.addIceCandidate = function (candidate) {
        if (candidate?.candidate) {
            const fields = candidate.candidate.split(' ');
            const allowed = fieldsAreLocal(fields);
            probe.ice.push({ sameHost: allowed, protocol: fields[2], type: fields[7] });
            if (!allowed) return Promise.resolve();
        }
        return Reflect.apply(addIceCandidate, this, arguments);
    };
    const setRemoteDescription = RTCPeerConnection.prototype.setRemoteDescription;
    RTCPeerConnection.prototype.setRemoteDescription = function (description) {
        if (!description?.sdp) return Reflect.apply(setRemoteDescription, this, arguments);
        const sdp = description.sdp.split('\r\n').filter(line =>
            !line.startsWith('a=candidate:') || fieldsAreLocal(line.split(' '))).join('\r\n');
        return Reflect.apply(setRemoteDescription, this, [{ type: description.type, sdp }]);
    };
}

async function openBrowser(name, port, proxyPort, locale, guardToken, path = guardToken ? '/?init=pair' : '/') {
    const profile = join(work, name);
    const downloads = join(profile, 'downloads');
    await mkdir(downloads, { recursive: true });
    const status = launch(resolve(browser), [
        '--headless', '--remote-debugging-port=0', `--remote-debugging-address=${loopback}`,
        `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
        '--disable-background-networking', '--disable-component-update', '--disable-sync',
        '--disable-crash-reporter', '--disable-quic', '--autoplay-policy=no-user-gesture-required',
        '--allow-loopback-in-peer-connection', '--disable-features=WebRtcHideLocalIpsWithMdns',
        `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${loopback}`,
        `--proxy-server=http://${loopback}:${proxyPort}`, 'about:blank',
    ]);
    const { debuggerPort, debuggerPath } = await waitFor(`${name} CDP`, async () => {
        status();
        const endpoint = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(err => {
            if (err.code === 'ENOENT') return '';
            throw err;
        });
        const [port, path] = endpoint.split(/\r?\n/);
        if (Number(port) && /^\/devtools\/browser\/[\da-f-]+$/i.test(path)) {
            return { debuggerPort: Number(port), debuggerPath: path };
        }
        return null;
    });
    const targets = await (await localFetch(debuggerPort, '/json/list')).json();
    const target = targets.find(target => target.type === 'page');
    assert(target, `${name} has no CDP page target`);
    const endpoint = new URL(target.webSocketDebuggerUrl);
    assert.equal(endpoint.host, `${loopback}:${debuggerPort}`);
    const cdp = await connectCdp(endpoint);
    cleanups.push(() => cdp.send('Browser.close').catch(() => {}));
    const version = await cdp.send('Browser.getVersion');
    const userAgent = version.userAgent.replace('HeadlessChrome/', 'Chrome/') + (guardToken ? ` ${guardToken}` : '');
    const requests = [];
    const sockets = [];
    cdp.on('Network.requestWillBeSent', event => requests.push(event.request.url));
    cdp.on('Network.webSocketCreated', event => sockets.push(event.url));
    await cdp.send('Page.enable');
    await cdp.send('Network.enable');
    await cdp.send('Network.setUserAgentOverride', { userAgent, acceptLanguage: `${locale},en;q=0.9` });
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${observePage})(${JSON.stringify(localAddresses)})` });
    const navigation = await cdp.send('Page.navigate', { url: `http://${loopback}:${port}${path}` });
    assert.equal(navigation.errorText, undefined);
    await waitFor(`${name} document`, () => cdp.eval(`location.port === '${port}' && document.readyState === 'complete'`));
    assert.deepEqual(await cdp.eval(`({ userAgent: navigator.userAgent, language: navigator.language })`), { userAgent, language: locale });
    const browserDebugger = `ws://${loopback}:${debuggerPort}${debuggerPath}`;
    return { cdp, browserDebugger, name, requests, sockets, downloads, version: version.product, pid: status.pid };
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const visible = selector => `document.querySelector(${JSON.stringify(selector)})?.checkVisibility({ opacityProperty: true, visibilityProperty: true })`;
const configRequests = context => context.requests.filter(url => new URL(url).pathname === '/config');

async function normalPortion(a, b, port) {
    phase = 'normal bootstrap and WebRTC discovery';
    const peers = await Promise.all([a, b].map(async context => {
        const { cdp, name, sockets } = context;
        const peers = await waitFor(`${name} discovery, DataChannel and control by an active service worker`, () => cdp.eval(`(async () => {
            const id = sessionStorage.getItem('peer_id');
            const tiles = Array.from(document.querySelectorAll('x-peer'));
            if (!id || tiles.length !== 1 || !navigator.serviceWorker.controller || !window.__loopbackProbe.wsConfig) return null;
            const tile = tiles[0];
            const peer = pairDrop.peers.peers[tile.id];
            if (!(peer?._channel instanceof RTCDataChannel) || peer._channel.readyState !== 'open') return null;
            const stats = await peer._conn.getStats();
            const transport = Array.from(stats.values()).find(row => row.type === 'transport' && row.selectedCandidatePairId);
            if (!transport) return null;
            const pair = stats.get(transport.selectedCandidatePairId);
            const candidate = id => {
                const entry = stats.get(id);
                return { type: entry.candidateType, sameHost: window.__loopbackProbe.isLocalAddress(entry.address ?? entry.ip) };
            };
            const sw = await navigator.serviceWorker.getRegistration();
            return { id, other: tile.id, serviceWorker: sw?.active?.state, scope: sw?.scope,
                wsConfig: window.__loopbackProbe.wsConfig,
                candidates: [candidate(pair.localCandidateId), candidate(pair.remoteCandidateId)] };
        })()`)).catch(async error => {
            const state = await cdp.eval(`({
                id: !!sessionStorage.getItem('peer_id'),
                tiles: document.querySelectorAll('x-peer').length,
                controller: navigator.serviceWorker.controller?.state,
                wsConfig: window.__loopbackProbe.wsConfig,
                remoteIce: window.__loopbackProbe.ice,
                connections: Object.values(pairDrop?.peers?.peers ?? {}).map(peer => peer._conn?.connectionState),
            })`).catch(() => null);
            throw new Error(`${error.message}; state=${JSON.stringify(state)}`, { cause: error });
        });
        assert(configRequests(context).includes(`http://${loopback}:${port}/config`), `${name}: no app configuration request`);
        assert(sockets.some(url => new URL(url).host === `${loopback}:${port}`), `${name}: no local signaling websocket`);
        assert.deepEqual(peers.wsConfig, { rtcConfig: { iceServers: [] }, wsFallback: false });
        assert.deepEqual(peers.candidates, Array(2).fill({ type: 'host', sameHost: true }));
        assert.equal(peers.serviceWorker, 'activated');
        assert.equal(peers.scope, `http://${loopback}:${port}/`);
        return peers;
    }));
    assert.notEqual(peers[0].id, peers[1].id, 'Profiles must have distinct peer identities');
    assert.equal(peers[0].id, peers[1].other);
    assert.equal(peers[1].id, peers[0].other);
    const measureNatBadge = () => a.cdp.eval(`(() => {
        const badge = document.getElementById('nat-type');
        const panel = document.querySelector('footer .discovery-wrapper');
        const badgeBox = badge.getBoundingClientRect();
        const panelBox = panel.getBoundingClientRect();
        return {
            text: badge.innerText,
            title: badge.title,
            insidePanel: panel.contains(badge),
            badgeRight: badgeBox.right,
            panelLeft: panelBox.left,
            badgeCenter: (badgeBox.top + badgeBox.bottom) / 2,
            panelCenter: (panelBox.top + panelBox.bottom) / 2,
            overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
    })()`);
    const assertNatBadgeGeometry = (natBadge, label) => {
        assert.ok(['NAT: unknown', 'NAT4-like', 'STUN blocked'].includes(natBadge.text), `${label}: unexpected NAT badge text: ${natBadge.text}`);
        assert.match(natBadge.title, /heuristic/i, `${label}: NAT badge title must disclose the heuristic`);
        assert.equal(natBadge.insidePanel, false, `${label}: the NAT badge must render outside the discovery panel`);
        assert.ok(natBadge.badgeRight <= natBadge.panelLeft, `${label}: the NAT badge sits to the left of the discovery panel`);
        // Interval overlap alone let a 7.5 px midline offset pass (REVIEW-011 R-015/R-016).
        const delta = natBadge.badgeCenter - natBadge.panelCenter;
        assert.ok(Math.abs(delta) <= 1, `${label}: NAT badge midline must match the panel midline, delta ${delta.toFixed(2)} px`);
        assert.equal(natBadge.overflowX, 0, `${label}: the footer must not overflow horizontally`);
    };

    let natBadge = await measureNatBadge();
    assertNatBadgeGeometry(natBadge, 'default footer');

    // The panel grows when paired-device or public-room badges appear; the midlines
    // must still match, and the row must not wrap the NAT badge onto its own line.
    await a.cdp.eval(`(() => {
        for (const selector of ['.badge-room-secret', '.badge-room-public-id']) {
            document.querySelector('footer ' + selector)?.removeAttribute('hidden');
        }
    })()`);
    await waitFor('footer re-layout with every badge visible', async () =>
        await a.cdp.eval(`!!document.querySelector('footer .badge-room-secret:not([hidden])')`));
    await delay(120);
    natBadge = await measureNatBadge();
    assertNatBadgeGeometry(natBadge, 'footer with paired and room badges');
    console.log('PASS: normal desktop UA en-GB/en-US; two distinct peers mutually discovered; same-machine host DataChannels; both service workers activated and controlling');

    phase = 'Unicode text transfer';
    for (const [source, destination, direction] of [[a, b, 'GB → US'], [b, a, 'US → GB']]) {
        const text = `WispDrop ${direction}: 你好 🌍 café\n第二行 & <tags>`;
        await source.cdp.eval(`document.querySelector('x-peer label').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`);
        await waitFor(`${source.name} send-text dialog`, () => source.cdp.eval(visible('#send-text-dialog[show] .textarea')));
        await source.cdp.eval(`(() => {
            const input = document.querySelector('#send-text-dialog .textarea');
            input.innerText = ${JSON.stringify(text)};
            input.dispatchEvent(new Event('input', { bubbles: true }));
            document.querySelector('#send-text-dialog button[type=submit]').click();
        })()`);
        await waitFor(`${destination.name} receive-text dialog`, () => destination.cdp.eval(visible('#receive-text-dialog[show] #text')));
        assert.equal(await destination.cdp.eval(`document.querySelector('#receive-text-dialog #text').innerText`), text);
        await destination.cdp.eval(`document.querySelector('#receive-text-dialog #close').click()`);
    }
    console.log('PASS: bidirectional multiline Unicode text matched exactly in receiver dialogs');

    phase = 'binary file transfer and actual download';
    const fileName = 'wispdrop-loopback.bin';
    const outgoing = join(work, fileName);
    const bytes = Buffer.from(Array.from({ length: 65_536 }, (_, index) => (index * 73 + 29) % 256));
    await writeFile(outgoing, bytes);
    await sendFiles(a, b, [outgoing]);
    const path = await waitForDownload(b, name => name === fileName);
    const received = await readFile(path);
    assert.equal(received.length, bytes.length);
    assert.equal(sha256(received), sha256(bytes));
    console.log(`PASS: accepted file transfer downloaded ${received.length} B, SHA-256 ${sha256(received)}`);
}

async function networkRecoveryPortion(a, b) {
    phase = 'reopen signaling while the browser reports offline';
    const { cdp } = a;
    const forceOfflineHint = `Object.defineProperty(navigator, 'onLine', {get: () => false})`;
    const attempts = a.sockets.length;
    await cdp.eval(`${forceOfflineHint};
        window.__loopbackProbe.recoveryNotices = [];
        window.addEventListener('notify-user', ({detail}) => {
            const message = detail.message ?? detail;
            for (const kind of ['offline', 'connected']) {
                if (message === Localization.getTranslation('notifications.' + kind)) window.__loopbackProbe.recoveryNotices.push(kind);
            }
        });
        window.addEventListener('ws-disconnected', () => window.dispatchEvent(new Event('offline')), {once: true});
        window.addEventListener('peers', event => {
            if (event.detail.roomType === 'ip' && event.detail.peers.length === 1) window.__loopbackProbe.rediscovered = true;
        });
        pairDrop.server._socket.close();`);
    await waitFor('a new signaling connection and room discovery', async () =>
        a.sockets.length > attempts && await cdp.eval(`!navigator.onLine && window.__loopbackProbe.rediscovered
            && pairDrop.server._socket?.readyState === WebSocket.OPEN && !!document.querySelector('x-peer')`)
        && await b.cdp.eval(`!!document.querySelector('x-peer')`), 6000);
    assert.deepEqual(await cdp.eval('window.__loopbackProbe.recoveryNotices'), ['offline', 'connected'], 'signaling recovery must replace the offline notice exactly once');

    phase = 'reload with the cached app and the same false offline hint';
    const reloadAttempts = a.sockets.length;
    const probe = await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: forceOfflineHint });
    await cdp.send('Page.reload');
    await waitFor('signaling and discovery after reload', async () =>
        a.sockets.length > reloadAttempts && await cdp.eval(`!navigator.onLine && !!navigator.serviceWorker.controller
            && !!document.querySelector('x-peer') && document.querySelector('#toast span')?.innerText === Localization.getTranslation('notifications.connected')`));
    await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: probe.identifier });
    console.log('PASS: signaling and device discovery recover after socket close and page reload, without a browser online event');

    phase = 'navigator.connection change on a live signaling socket';
    const socketsBefore = a.sockets.length;
    const peerIdBefore = await cdp.eval(`sessionStorage.getItem('peer_id')`);
    await cdp.eval(`(() => {
        window.__connectionEvents = 0;
        window.__disconnectFrames = [];
        const send = pairDrop.server._socket.send.bind(pairDrop.server._socket);
        pairDrop.server._socket.send = data => { window.__disconnectFrames.push(data); return send(data); };
        navigator.connection.addEventListener('change', () => { window.__connectionEvents++; });
    })()`);
    await cdp.eval(`navigator.connection.dispatchEvent(new Event('change'))`);
    await delay(3000);
    const afterChange = await cdp.eval(`({
        events: window.__connectionEvents,
        readyState: pairDrop.server._socket?.readyState,
        peerId: sessionStorage.getItem('peer_id'),
        tiles: document.querySelectorAll('x-peer').length,
        disconnectFrames: window.__disconnectFrames.filter(frame => String(frame).includes('"disconnect"')).length
    })`);
    assert.equal(afterChange.events, 1, 'the change event reached the page');
    assert.equal(afterChange.readyState, 1, 'the live socket stayed open');
    assert.equal(a.sockets.length, socketsBefore, 'no replacement socket was created');
    assert.equal(afterChange.disconnectFrames, 0, 'no hard disconnect frame was sent');
    assert.equal(afterChange.peerId, peerIdBefore, 'the peer id is preserved');
    assert.equal(afterChange.tiles, 1, 'the peer tile survives the network change');
    console.log('PASS: a navigator.connection change on a live socket keeps the socket, peer id and rooms (no hard disconnect)');

    phase = 'about page locale switching';
    for (const locale of ['en', 'zh-CN', 'zh-HK', 'zh-TW', 'fr']) {
        const pack = JSON.parse(await readFile(join(root, 'public/lang', locale === 'fr' ? 'en.json' : `${locale}.json`), 'utf8'));
        const content = await cdp.eval(`(async () => {
            location.hash = 'about';
            await Localization.setTranslation(${JSON.stringify(locale)});
            return ['baseline', 'attribution', 'summary'].map(key =>
                document.querySelector('#about [data-i18n-key="about.' + key + '"]')?.innerText);
        })()`);
        assert.deepEqual(content, ['baseline', 'attribution', 'summary'].map(key => pack.about[key]), locale);
    }
    console.log('PASS: About text switches in English and three Chinese locales; French uses the existing English fallback');
}

async function iceProbePortion({ cdp }) {
    phase = 'same-origin ICE diagnostic (local candidate gathering only)';
    const urls = ['stun:one.invalid:3478', 'stun:two.invalid:3478', 'stun:three.invalid:3478', 'stun:four.invalid:19302'];
    const port = await startServer({ iceServers: [{ urls }] });
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {source: `(() => {
        window.__iceSmoke = { sockets: [], sentTypes: [], peers: [], urls: [] };
        const NativeWebSocket = WebSocket;
        window.WebSocket = class extends NativeWebSocket {
            constructor(url) { super(url); __iceSmoke.sockets.push(this); }
            send(data) { __iceSmoke.sentTypes.push(JSON.parse(data).type); return super.send(data); }
        };
        const NativePeerConnection = RTCPeerConnection;
        window.RTCPeerConnection = class extends NativePeerConnection {
            constructor(config) {
                // Keep Chromium's real lifecycle but never send STUN traffic from this fixture.
                super({iceServers: []});
                this.isNat = Array.isArray(config?.iceServers?.[0]?.urls);
                __iceSmoke.urls.push(config.iceServers[0].urls);
                __iceSmoke.peers.push(this);
            }
        };
    })()`});
    const target = `http://${loopback}:${port}/ice-probe.html`;
    assert.equal((await cdp.send('Page.navigate', {url: target})).errorText, undefined);
    await waitFor('probe document', () => cdp.eval(`location.href === ${JSON.stringify(target)} && document.readyState === 'complete'`));
    assert(await cdp.eval(`!!document.getElementById('start-nat') && document.getElementById('nat-caveat').innerText.includes('cone-like')`), 'NAT section is present in the diagnostic page');
    assert.equal(await cdp.eval(`__iceSmoke.sockets.length`), 0, 'loading the diagnostic does not connect');
    await cdp.eval(`document.getElementById('start').click()`);
    await waitFor('four closed probe connections and a closed signaling socket', () => cdp.eval(`
        !document.getElementById('report').hidden && __iceSmoke.peers.length === 4
        && __iceSmoke.peers.every(pc => pc.signalingState === 'closed')
        && __iceSmoke.sockets.every(ws => ws.readyState === WebSocket.CLOSED)`));
    const observed = await cdp.eval(`({ urls: __iceSmoke.urls, requests: __iceSmoke.sockets.map(ws => ws.url),
        sent: __iceSmoke.sentTypes, text: document.getElementById('summary').value })`);
    assert.deepEqual(observed.urls, urls);
    assert.deepEqual(observed.requests, [`ws://${loopback}:${port}/server`]);
    assert.deepEqual(observed.sent, ['disconnect']);
    for (const url of urls) assert.ok(observed.text.includes(url), `${url} in redacted report`);
    assert.equal((observed.text.match(/host=\d+，srflx=0，relay=0/g) ?? []).length, urls.length);
    assert.doesNotMatch(observed.text, /(?:\d{1,3}\.){3}\d{1,3}|\b(?:[a-f\d]{0,4}:){3}[a-f\d:]+\b/i);
    await cdp.eval(`document.getElementById('start-nat').click()`);
    await waitFor('NAT diagnostic result', () => cdp.eval(`!document.getElementById('nat-report').hidden`), 8000);
    const natResult = await cdp.eval(`({
        summary: document.getElementById('nat-summary').value,
        status: document.getElementById('nat-status').innerText
    })`);
    assert.match(natResult.summary, /STUN blocked/, 'the harness has no STUN servers, so only host candidates exist');
    assert.doesNotMatch(natResult.summary, /(?:\d{1,3}\.){3}\d{1,3}/, 'NAT summary must not print IP addresses');
    assert.equal(await cdp.eval(`__iceSmoke.peers.some(pc => pc.isNat)`), true, 'the NAT probe used one real PC');
    console.log('PASS: ICE diagnostic shows four per-URL summaries through real loopback WS, does not join rooms, and releases its connections (native STUN disabled by harness)');
}

const MiB = 1024 * 1024;
const streamTimeout = 90_000;
const acceptSelector = '#receive-request-dialog[show] #accept-request:enabled';
const resultSelector = '#receive-file-dialog[show]';
const downloadSelector = `${resultSelector} #download-btn:enabled`;

async function clickByMouse(context, selector) {
    const pos = await waitFor(`clickable ${selector}`, () => context.cdp.eval(`(() => {
        const button = document.querySelector(${JSON.stringify(selector)});
        if (!button) return null;
        const { x, y, width, height } = button.getBoundingClientRect();
        const center = { x: x + width / 2, y: y + height / 2 };
        return button.contains(document.elementFromPoint(center.x, center.y)) ? center : null;
    })()`));
    await context.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...pos });
    await context.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...pos });
}

async function sendFiles(sender, receiver, files, { timeout = 15_000, waitForDialog = true, dialogSelector = downloadSelector } = {}) {
    const { root } = await sender.cdp.send('DOM.getDocument');
    const { nodeId } = await sender.cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'x-peer input[type=file]' });
    assert(nodeId, 'Peer file input not found');
    await sender.cdp.send('DOM.setFileInputFiles', { nodeId, files });
    await clickByMouse(receiver, acceptSelector);
    if (waitForDialog) await waitFor('receiver file dialog', () => receiver.cdp.eval(visible(dialogSelector)), timeout);
}

async function closeFileDialog(context, { trusted = false } = {}) {
    const close = '#receive-file-dialog[show] [close]';
    if (trusted) await clickByMouse(context, close);
    else await context.cdp.eval(`document.querySelector(${JSON.stringify(close)}).click()`);
    await waitFor('file dialog to release its display slot', () => context.cdp.eval(`(() => {
        const dialog = pairDrop.receiveFileDialog;
        return !dialog._busy && !dialog._closing && !dialog._activeBatch;
    })()`));
}

async function waitForDownload(context, match, timeout = 15_000) {
    return waitFor('completed receiver download on disk', async () => {
        const names = (await readdir(context.downloads)).filter(name => !name.endsWith('.crdownload') && match(name));
        assert(names.length <= 1, 'Unexpected duplicate downloads');
        return names.length === 1 && join(context.downloads, names[0]);
    }, timeout);
}

async function generateFixture(name, size) {
    // Deterministic, not real user data and not unrealistically compressible.
    const key = createHash('sha256').update(`wispdrop fixture: ${name}`).digest();
    const cipher = createCipheriv('aes-256-ctr', key, Buffer.alloc(16));
    const block = Buffer.alloc(MiB);
    const path = join(work, name);
    function* encodedBlocks() {
        for (let left = size; left > 0; left -= block.length) yield cipher.update(block.subarray(0, Math.min(left, block.length)));
        yield cipher.final();
    }
    await pipeline(Readable.from(encodedBlocks()), createWriteStream(path, { flags: 'wx' }));
    assert.equal((await stat(path)).size, size);
    return { path, name, size, hash: (await digestStream(createReadStream(path))).hash };
}

async function digestStream(source, decompress) {
    const hash = createHash('sha256');
    let size = 0;
    const sink = new Writable({ write(chunk, encoding, done) {
        hash.update(chunk);
        size += chunk.length;
        done();
    } });
    if (decompress) await pipeline(source, createInflateRaw(), sink);
    else await pipeline(source, sink);
    return { hash: hash.digest('hex'), size };
}

async function scanOpfs(directory, path = '', files = []) {
    // Cleanup can remove a directory during iteration, or a file after its handle is yielded.
    let entries;
    while (true) {
        let entry;
        try { entry = await (entries ??= directory.entries()).next(); }
        catch (error) { if (error?.name === 'NotFoundError') return files; throw error; }
        if (entry.done) return files;
        const [name, handle] = entry.value;
        const childPath = path + '/' + name;
        if (handle.kind === 'directory') {
            await scanOpfs(handle, childPath, files);
        } else {
            let file;
            try { file = await handle.getFile(); }
            catch (error) { if (error?.name === 'NotFoundError') continue; throw error; }
            files.push({ path: childPath, size: file.size });
        }
    }
}

async function opfsSnapshot(context) {
    return context.cdp.eval(`(async () => (${scanOpfs})(await navigator.storage.getDirectory()))()`);
}

async function assertOpfsSnapshotRaces() {
    // Deterministically model both stale handle outcomes, plus an unrelated failure from each API.
    const root = (...entries) => ({ async *entries() { yield* entries; } });
    const failure = name => new DOMException('Synthetic enumeration failure', name);
    const brokenFile = error => ({ kind: 'file', async getFile() { throw error; } });
    const brokenDirectory = error => ({ kind: 'directory', async *entries() { throw error; } });
    const survivingFile = { kind: 'file', async getFile() { return { size: 17 }; } };
    assert.deepEqual(await scanOpfs(root(['gone-dir', brokenDirectory(failure('NotFoundError'))],
        ['gone-file', brokenFile(failure('NotFoundError'))], ['survivor', survivingFile])), [{ path: '/survivor', size: 17 }]);
    for (const brokenHandle of [brokenDirectory, brokenFile]) {
        const error = failure('NotAllowedError');
        await assert.rejects(scanOpfs(root(['denied', brokenHandle(error)])), other => other === error);
    }
    console.log('PASS: OPFS snapshot tolerates deleted directory/file handles but propagates unrelated errors');
}

const newOpfsFiles = (before, after) => after.filter(file => !before.some(old => old.path === file.path));

// Injected by CDP into the receiving profile's actual Service Worker, never served
// by the app. Keep the native OPFS file/slices and forward the original read;
// only add finite time before reads of the selected synthetic source size.
function installDownloadReadProbe() {
    const probe = globalThis.__loopbackDownloadReadProbe = { reads: [], pace: null };
    const nativeGetFile = FileSystemFileHandle.prototype.getFile;
    const nativeSlice = Blob.prototype.slice;
    const nativeRead = Blob.prototype.arrayBuffer;
    const sources = new WeakMap();
    const slices = new WeakMap();
    FileSystemFileHandle.prototype.getFile = async function () {
        const file = await Reflect.apply(nativeGetFile, this, arguments);
        sources.set(file, { name: this.name, size: file.size, bytesRead: 0, pending: 0, reads: 0 });
        return file;
    };
    Blob.prototype.slice = function () {
        const slice = Reflect.apply(nativeSlice, this, arguments);
        const source = sources.get(this);
        if (source) slices.set(slice, source);
        return slice;
    };
    Blob.prototype.arrayBuffer = async function () {
        const source = slices.get(this);
        if (!source) return Reflect.apply(nativeRead, this, arguments);
        if (source.reads++ === 0) {
            source.paceMs = probe.pace?.size === source.size ? probe.pace.durationMs : 0;
            probe.reads.push(source);
        }
        source.pending++;
        try {
            if (source.paceMs) {
                await new Promise(resolve => setTimeout(resolve, Math.ceil(source.paceMs * this.size / source.size)));
            }
            const bytes = await Reflect.apply(nativeRead, this, arguments);
            source.bytesRead += bytes.byteLength;
            return bytes;
        } finally {
            source.pending--;
        }
    };
}

async function attachControlledWorker(context) {
    const cdp = await connectCdp(context.browserDebugger);
    const workerUrl = await context.cdp.eval('navigator.serviceWorker.controller?.scriptURL');
    assert(workerUrl, 'Expected a Service Worker controlling the app page');
    const worker = await waitFor('controlled app Service Worker CDP target', async () => {
        const { targetInfos } = await cdp.send('Target.getTargets');
        return targetInfos.find(target => target.type === 'service_worker' && target.url === workerUrl);
    });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: worker.targetId, flatten: true });
    return { cdp, sessionId, workerUrl };
}

async function swLogPrivacyPortion(context) {
    phase = 'Service Worker console privacy: attach to the controlled page and worker';
    const page = context.cdp;
    // A controlled page can outlive an idle worker process after the preceding phases.
    assert(await page.eval(`fetch('/manifest.json').then(response => response.ok)`), 'Could not wake the app Service Worker');
    const { cdp: browserCdp, sessionId, workerUrl } = await attachControlledWorker(context);
    const [miss, updated, updateFailed, fetchFailed] = [
        'Service Worker: cache miss or read failure; fetching from network',
        'Service Worker: cache updated',
        'Service Worker: cache update failed',
        'Service Worker: network fetch failed',
    ];
    const safeMessages = new Set([miss, updated, updateFailed, fetchFailed]);
    const shareMarker = 'loopback-share-marker';
    const ordinaryMarker = 'loopback-ordinary-marker';
    const sensitiveParams = {
        pair_key: 'loopback-pair-marker',
        room_id: 'loopback-room-marker',
        base64text: Buffer.from(shareMarker).toString('base64'),
    };
    const markers = [shareMarker, ordinaryMarker, 'probe=', ...Object.keys(sensitiveParams).map(key => `${key}=`),
        ...Object.values(sensitiveParams).flatMap(value => [value, encodeURIComponent(value)])];
    const sensitiveMarkers = [shareMarker, ...Object.keys(sensitiveParams).map(key => `${key}=`),
        ...Object.values(sensitiveParams).flatMap(value => [value, encodeURIComponent(value)])];
    let armed = false;
    let leaked = false;
    let unexpected = false;
    let messages = [];
    function inspectConsole({ args }, worker) {
        if (!armed) return;
        const serialized = JSON.stringify(args);
        leaked ||= markers.some(marker => serialized.includes(marker));
        if (!worker) return;
        const message = args.length === 1 && args[0].type === 'string' && args[0].value;
        if (safeMessages.has(message)) messages.push(message);
        else unexpected = true;
    }
    // Listen only to app console calls, not Chromium's own network/DevTools messages.
    page.on('Runtime.consoleAPICalled', event => inspectConsole(event, false));
    browserCdp.on('Runtime.consoleAPICalled', (event, source) => {
        if (source === sessionId) inspectConsole(event, true);
    });
    await Promise.all([page.send('Runtime.enable'), browserCdp.send('Runtime.enable', {}, sessionId)]);
    armed = true; // Exclude buffered startup console calls replayed by Runtime.enable.

    // All requests use the real browser fetch/Cache APIs and installed worker. Ordinary
    // queries exercise the cache/log paths; app-sensitive queries must bypass caching.
    const fixtureUrl = (path, test, extra = {}) => {
        const url = new URL(path, workerUrl);
        url.search = new URLSearchParams({ ...extra, fixture: test });
        return JSON.stringify(url.href);
    };
    // Never print evaluated errors, CDP console payloads, or fixture URLs in failure output.
    const evaluate = expression => page.eval(expression).catch(() => {
        throw new Error('Service Worker privacy fixture evaluation failed');
    });
    const assertSafe = () => {
        assert(!leaked, 'Synthetic query data reached the page or Service Worker console');
        assert(!unexpected, 'Service Worker console call was not one fixed message with no extra arguments');
    };
    async function check(test, url, expectedLogs, requestCheck, shouldCache) {
        phase = `Service Worker console privacy: ${test}`;
        messages = [];
        assert.equal(await evaluate(`caches.match(${url}).then(response => !!response)`), false, 'Fixture must start uncached');
        assert(await evaluate(requestCheck), 'Unexpected fixture fetch behavior');
        await waitFor('Service Worker branch console calls', () => {
            assertSafe();
            return messages.length >= expectedLogs.length;
        }, 5000);
        assert.equal(await evaluate(`caches.match(${url}).then(response => !!response)`), shouldCache, 'Unexpected fixture cache state');
        assertSafe();
        assert.deepEqual(messages, expectedLogs);
    }

    const success = fixtureUrl('/manifest.json', 'success', {probe: ordinaryMarker});
    await check('cache miss and update success', success, [miss, updated], `(async () => {
        const response = await fetch(${success});
        return response.ok && (await response.json()).name === 'WispDrop';
    })()`, true);

    // Static file Range yields a real HTTP 206. Cache.put rejects Partial Content,
    // but the worker must still return the first network response to its caller.
    const mutationFailure = fixtureUrl('/manifest.json', 'mutation-failure', {probe: ordinaryMarker});
    await check('cache mutation failure', mutationFailure, [miss, updateFailed], `(async () => {
        const response = await fetch(${mutationFailure}, { headers: { Range: 'bytes=0-31' } });
        return response.status === 206 && (await response.arrayBuffer()).byteLength === 32;
    })()`, false);

    // The loopback app redirects unknown paths to /. Disallow redirects so the
    // underlying fetch rejects without changing connectivity or contacting another origin.
    const networkFailure = fixtureUrl('/__sw-log-privacy-missing__', 'network-failure', {probe: ordinaryMarker});
    await check('network fetch failure', networkFailure, [miss, fetchFailed], `fetch(${networkFailure}, { redirect: 'error' })
        .then(() => false, error => error instanceof TypeError)`, false);

    phase = 'Service Worker sensitive-link cache exclusion';
    const scanCache = () => evaluate(`(async () => {
        const names = await caches.keys();
        const keys = [];
        for (const name of names) {
            const cache = await caches.open(name);
            keys.push(...(await cache.keys()).map(request => request.url));
        }
        return { names, keys };
    })()`);
    const initial = await scanCache();
    assert.deepEqual(initial.names, ['pairdrop-cache-v1.11.5-wispdrop.23'], 'only the current app cache generation remains');
    assert(!initial.keys.some(key => sensitiveMarkers.some(marker => key.includes(marker))), 'no synthetic sensitive query may already be cached');

    const sensitiveUrl = new URL('/manifest.json', workerUrl);
    sensitiveUrl.search = new URLSearchParams({ ...sensitiveParams, probe: ordinaryMarker });
    messages = [];
    assert(await evaluate(`fetch(${JSON.stringify(sensitiveUrl.href)}).then(response => response.ok)`), 'sensitive URL is still served from the network');
    await delay(250);
    assert.deepEqual(messages, [], 'a sensitive URL must not emit cache log messages');
    const after = await scanCache();
    assert.deepEqual(after.keys, initial.keys, 'a sensitive URL must not add any Cache Storage entry');
    assert.equal(await evaluate(`caches.match(${JSON.stringify(sensitiveUrl.href)}).then(response => !!response)`), false, 'a sensitive URL must not be matched from Cache Storage');
    assert(!after.keys.some(key => key.includes('pair_key') || key.includes('base64text')), 'no sensitive query may reach a cache key');

    // The ordinary query above is already cached; confirm the app shell is still available.
    assert(await evaluate(`caches.match('./').then(response => !!response) || caches.match('index.html').then(response => !!response)`), 'the queryless app shell stays pre-cached');

    armed = false;
    await browserCdp.send('Target.detachFromTarget', { sessionId });
    console.log('PASS: Service Worker privacy through real same-origin fetches; cache miss, update success, mutation failure and network failure emit only fixed worker messages; app-sensitive links are served from the network and never enter Cache Storage; no synthetic query data in page or worker console');
}

async function observeOpfsDownloads(context) {
    const { cdp, sessionId, workerUrl } = await attachControlledWorker(context);
    const evalWorker = expression => cdp.eval(expression, sessionId);
    await evalWorker(`(${installDownloadReadProbe})()`);

    const byGuid = new Map();
    const downloads = [];
    const blobDownloads = [];
    const origin = new URL(workerUrl).origin;
    cdp.on('Browser.downloadWillBegin', event => {
        const { origin: downloadOrigin, pathname, protocol } = new URL(event.url);
        if (downloadOrigin !== origin) return;
        const matches = protocol === 'blob:' ? blobDownloads :
            /^\/__wispdrop_download\/[a-f0-9]{32}$/.test(pathname) ? downloads : null;
        if (!matches) return;
        const download = { ...event };
        byGuid.set(event.guid, download);
        matches.push(download);
    });
    cdp.on('Browser.downloadProgress', event => {
        const download = byGuid.get(event.guid);
        if (download) download.progress = event;
    });
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: context.downloads, eventsEnabled: true });
    return {
        downloads,
        blobDownloads,
        reads: () => evalWorker('globalThis.__loopbackDownloadReadProbe.reads'),
        pace: (size, durationMs) => evalWorker(`void (globalThis.__loopbackDownloadReadProbe.pace = ${JSON.stringify({ size, durationMs })})`),
        cancel: download => cdp.send('Browser.cancelDownload', { guid: download.guid }),
    };
}

async function waitForNativeOpfsDownload(probe, index, match, timeout = streamTimeout) {
    return waitFor('Chromium native Service Worker download to start', () => {
        const download = probe.downloads[index];
        if (download) assert(match(download.suggestedFilename), `Unexpected download: ${download.suggestedFilename}`);
        return download;
    }, timeout);
}

async function waitForNativeBody(probe, download, { size, firstRead = 0, timeout = streamTimeout }) {
    await waitFor('Chromium native Service Worker download to complete', () => {
        assert.notEqual(download.progress?.state, 'canceled', 'Chromium reported a canceled download');
        return download.progress?.state === 'completed';
    }, timeout);
    assert.equal(download.progress.receivedBytes, size);
    const reads = (await probe.reads()).slice(firstRead);
    assert.equal(reads.length, 1, 'One native download must read one real OPFS source');
    assert.equal(reads[0].pending, 0, 'No OPFS read may remain pending after the full native download');
    assert.equal(reads[0].bytesRead, size, 'Native Worker must read every source byte via real OPFS slices');
    assert.equal(reads[0].size, size);
    return reads[0];
}

async function assertNewOpfsReleased(context, before) {
    await waitFor('new OPFS backing to release after the HTTP body drains, before dialog teardown', async () =>
        newOpfsFiles(before, await opfsSnapshot(context)).length === 0, 5000);
    assert.equal(await context.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`), true,
        'Post-drain cleanup must precede closing the receive dialog');
}

async function assertZipEntries(path, fixtures) {
    // Small standard ZIP verifier independent of the application's ZIP writer.
    // Read central/local headers and stream the payload; never extract by archive path.
    const zip = await open(path, 'r');
    try {
        const read = async (position, length) => {
            const { bytesRead, buffer } = await zip.read(Buffer.alloc(length), 0, length, position);
            assert.equal(bytesRead, length, 'Unexpected end of ZIP');
            return buffer;
        };
        const { size } = await zip.stat();
        const tail = await read(Math.max(0, size - 65557), Math.min(size, 65557));
        let end = -1;
        for (let i = tail.length - 22; i >= 0; i--) {
            if (tail.readUInt32LE(i) === 0x06054b50 && i + 22 + tail.readUInt16LE(i + 20) === tail.length) { end = i; break; }
        }
        assert(end >= 0, 'ZIP end of central directory missing');
        assert.equal(tail.readUInt32LE(end + 4), 0, 'Fixture must be in a single-volume ZIP');
        const totalEntries = tail.readUInt16LE(end + 10);
        assert.equal(totalEntries, fixtures.length);
        assert.equal(tail.readUInt16LE(end + 8), totalEntries);
        const directory = tail.readUInt32LE(end + 16);
        const directoryEnd = directory + tail.readUInt32LE(end + 12);
        assert(directoryEnd <= size - tail.length + end);
        let cursor = directory;
        const verified = new Set();
        for (let i = 0; i < totalEntries; i++) {
            const central = await read(cursor, 46);
            assert.equal(central.readUInt32LE(0), 0x02014b50);
            assert.equal(central.readUInt16LE(8) & 1, 0, 'Fixture ZIP must not be encrypted');
            const method = central.readUInt16LE(10);
            assert([0, 8].includes(method), `Unexpected ZIP compression ${method}`);
            const compressed = central.readUInt32LE(20);
            const nameBytes = central.readUInt16LE(28);
            const name = (await read(cursor + 46, nameBytes)).toString('utf8');
            const fixture = fixtures.find(item => item.name === name);
            assert(fixture && !verified.has(name), `Unexpected ZIP entry: ${name}`);
            assert.equal(central.readUInt32LE(24), fixture.size);
            const offset = central.readUInt32LE(42);
            const local = await read(offset, 30);
            assert.equal(local.readUInt32LE(0), 0x04034b50);
            assert.equal(local.readUInt16LE(8), method);
            assert.equal((await read(offset + 30, local.readUInt16LE(26))).toString('utf8'), name);
            const start = offset + 30 + local.readUInt16LE(26) + local.readUInt16LE(28);
            assert(compressed > 0 && start + compressed <= directory);
            const result = await digestStream(createReadStream(path, { start, end: start + compressed - 1 }), method === 8);
            assert.deepEqual(result, { size: fixture.size, hash: fixture.hash });
            verified.add(name);
            cursor += 46 + nameBytes + central.readUInt16LE(30) + central.readUInt16LE(32);
        }
        assert.equal(cursor, directoryEnd);
    } finally {
        await zip.close();
    }
}

async function streamPortion(a, b, probe) {
    phase = 'stream small-file control';
    assert.deepEqual(await opfsSnapshot(b), [], 'Small file must not allocate OPFS temporary files');
    await closeFileDialog(b);
    await b.cdp.eval(`(() => {
        window.__unexpectedPickerCalls = 0;
        Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: async () => {
            window.__unexpectedPickerCalls++;
            throw new DOMException('Unexpected picker call', 'AbortError');
        } });
    })()`);

    let fallback;
    for (const [name, size] of [['exact', 50 * MiB], ['fallback', 51 * MiB]]) {
        phase = `stream ${name} single-file OPFS path`;
        if (name === 'fallback') await b.cdp.eval(`void Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: undefined })`);
        const fixture = await generateFixture(`wispdrop-${name}-${size / MiB}MiB.bin`, size);
        if (name === 'fallback') fallback = fixture;
        const before = await opfsSnapshot(b);
        const firstRead = (await probe.reads()).length;
        const downloadIndex = probe.downloads.length;
        await sendFiles(a, b, [fixture.path], { timeout: streamTimeout, dialogSelector: resultSelector });
        const download = await waitForNativeOpfsDownload(probe, downloadIndex, name => name === fixture.name);
        await waitForNativeBody(probe, download, { size, firstRead });
        const path = await waitForDownload(b, name => name === fixture.name, streamTimeout);
        await assertNewOpfsReleased(b, before);
        assert.deepEqual(await digestStream(createReadStream(path)), { size, hash: fixture.hash });
        assert.equal(await b.cdp.eval(`window.__unexpectedPickerCalls`), 0);
        console.log(`PASS: ${name} ${size / MiB} MiB read from real OPFS, released after drain while dialog open; native download SHA-256 ${fixture.hash}`);
        await closeFileDialog(b);
    }

    phase = 'stream large multi-file native ZIP download';
    const parts = await Promise.all([26, 25].map(size => generateFixture(`wispdrop-zip-${size}MiB.bin`, size * MiB)));
    const beforeZip = await opfsSnapshot(b);
    const zipFirstRead = (await probe.reads()).length;
    const zipIndex = probe.downloads.length;
    await sendFiles(a, b, parts.map(file => file.path), { timeout: streamTimeout, dialogSelector: resultSelector });
    const zipDownload = await waitForNativeOpfsDownload(probe, zipIndex, name => name.endsWith('.zip'));
    const zipPath = await waitForDownload(b, name => name === zipDownload.suggestedFilename, streamTimeout);
    const zipOutput = await digestStream(createReadStream(zipPath));
    await waitForNativeBody(probe, zipDownload, { size: zipOutput.size, firstRead: zipFirstRead });
    await assertNewOpfsReleased(b, beforeZip);
    await assertZipEntries(zipPath, parts);
    console.log(`PASS: 51 MiB aggregate batch downloaded as ${zipOutput.size} B OPFS-backed ZIP SHA-256 ${zipOutput.hash}; entry hashes ${parts.map(file => file.hash).join(', ')}`);
    await closeFileDialog(b);

    phase = 'stream direct picker cancellation via CDP trusted click';
    await b.cdp.eval(`(() => {
        window.__pickerCalls = [];
        let event;
        window.addEventListener('click', click => { if (click.target.id === 'accept-request') event = click; }, true);
        Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: async ({ suggestedName }) => {
            window.__pickerCalls.push({ suggestedName, trusted: event?.isTrusted, active: navigator.userActivation.isActive });
            throw new DOMException('Synthetic picker cancellation', 'AbortError');
        } });
    })()`);
    const beforeCancel = await opfsSnapshot(b);
    const downloads = await readdir(b.downloads);
    await sendFiles(a, b, [fallback.path], { waitForDialog: false });
    const calls = await waitFor('direct picker stub call', () => b.cdp.eval(`window.__pickerCalls.length && window.__pickerCalls`));
    assert.deepEqual(calls, [{ suggestedName: fallback.name, trusted: true, active: true }]);
    await waitFor('sender to leave rejected transfer', () => a.cdp.eval(`Object.values(pairDrop.peers.peers).every(peer => !peer._fileTransfer)`));
    assert.equal(await b.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`), false);
    assert.deepEqual(newOpfsFiles(beforeCancel, await opfsSnapshot(b)), [], 'No OPFS fallback on picker cancellation');
    assert.deepEqual(await readdir(b.downloads), downloads, 'No receiver download on picker cancellation');
    console.log('PASS: a trusted CDP receive click reached the picker stub with active user activation; cancellation produced no download or OPFS fallback (no native dialog tested)');
}

async function downloadLifecyclePortion(a, b, probe) {
    phase = 'download lifecycle real OPFS source and native Chromium cancellation';
    if (await b.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`)) await closeFileDialog(b);
    await b.cdp.eval(`(() => {
        Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: undefined });
        window.__downloadLifecycleNotices = [];
        window.addEventListener('notify-user', event => window.__downloadLifecycleNotices.push(event.detail));
    })()`);
    const notices = key => b.cdp.eval(`window.__downloadLifecycleNotices.filter(text =>
        text === Localization.getTranslation(${JSON.stringify(`notifications.file-download-${key}`)})).length`);
    const fixture = await generateFixture('wispdrop-opfs-download-lifecycle-51MiB.bin', 51 * MiB);
    const before = await opfsSnapshot(b);
    const firstRead = (await probe.reads()).length;
    const downloadIndex = probe.downloads.length;
    const isFixture = name => name === fixture.name;

    const activeRead = (index, download, afterBytes = 0) => waitFor('incomplete native download with real OPFS reads in flight', async () => {
        const state = (await probe.reads())[index];
        const progress = download.progress;
        assert(!['completed', 'canceled'].includes(progress?.state), `Download settled unexpectedly: ${JSON.stringify(progress)}`);
        assert((state?.bytesRead ?? 0) < fixture.size, 'Worker drained the entire source before the active-read assertion');
        return progress?.state === 'inProgress' && progress.receivedBytes > 0 && progress.receivedBytes < fixture.size &&
            state?.pending > 0 && state.bytesRead > afterBytes && state;
    });
    const findSource = (read, files) => files.find(file => file.path.endsWith(`/${read.name}`));

    // First let Chromium actually consume bytes, then cancel the native download
    // by GUID, rather than simulating a DOM cancellation or stopping the receiver.
    await probe.pace(fixture.size, 25_000);
    await sendFiles(a, b, [fixture.path], { timeout: streamTimeout, dialogSelector: resultSelector });
    const canceled = await waitForNativeOpfsDownload(probe, downloadIndex, isFixture);
    const first = await activeRead(firstRead, canceled);
    const backing = findSource(first, newOpfsFiles(before, await opfsSnapshot(b)));
    assert.equal(backing?.size, fixture.size, 'Live native download must be backed by the received OPFS file');
    const cancelAt = performance.now();
    await probe.cancel(canceled);
    await waitFor('Chromium native download cancellation', () => canceled.progress?.state === 'canceled', 5000);
    await waitFor('canceled Worker read to settle while reporting interruption and keeping Retry available', async () =>
        (await probe.reads())[firstRead]?.pending === 0 && await notices('interrupted') === 1 &&
        await b.cdp.eval(visible(downloadSelector)), 5000);
    assert.equal(await notices('data-handed-off'), 0, 'Canceled attempt must not report data handoff');
    assert.deepEqual((await opfsSnapshot(b)).find(file => file.path === backing.path), backing,
        'A native cancellation with the dialog open must retain the OPFS source for retry');
    assert(!(await readdir(b.downloads)).includes(fixture.name), 'Canceled native download must not have a completed file');
    const canceledBytes = (await probe.reads())[firstRead].bytesRead;
    assert(canceledBytes > 0 && canceledBytes < fixture.size);
    console.log(`PASS: Chromium canceled a native Service Worker download in ${(performance.now() - cancelAt).toFixed(0)} ms; ` +
        `Worker read ${canceledBytes}/${fixture.size} B and OPFS source retained for retry`);

    phase = 'download lifecycle native retry with OPFS body reading beyond 60 seconds';
    // Nominal total delay, weighted by chunk size. Chromium's real HTTP stream
    // still demands each chunk, and every delayed read is a real OPFS read.
    const paceMs = 76_000;
    await probe.pace(fixture.size, paceMs);
    await clickByMouse(b, downloadSelector);
    const retry = await waitForNativeOpfsDownload(probe, downloadIndex + 1, isFixture);
    assert.notEqual(retry.url, canceled.url, 'Retry must use a fresh download URL');
    const initial = await activeRead(firstRead + 1, retry);
    assert.equal(initial.name, first.name, 'Retry must read the same OPFS source');
    assert.equal(initial.paceMs, paceMs);
    await closeFileDialog(b, { trusted: true });
    const closedAt = performance.now();
    assert.equal(await b.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`), false);
    await delay(61_000);
    const overdue = await activeRead(firstRead + 1, retry, initial.bytesRead);
    assert.deepEqual((await opfsSnapshot(b)).find(file => file.path === backing.path), backing,
        'Closing the result dialog must not delete the source while native reading is in progress beyond 60 seconds');
    const overdueElapsed = performance.now() - closedAt;
    assert(overdueElapsed > 60_000);
    const continuing = await activeRead(firstRead + 1, retry, overdue.bytesRead);
    assert.equal(await notices('requested'), 2);
    assert.equal(await notices('data-handed-off'), 0, 'An active HTTP-body read must not report data handoff');
    console.log(`PASS: ${overdueElapsed.toFixed(0)} ms after closing the result dialog, OPFS source still exists; ` +
        `native download remained in progress and real OPFS bytes advanced from ${overdue.bytesRead} to ${continuing.bytesRead}/${fixture.size} B`);

    phase = 'download lifecycle full native download hash and OPFS release';
    await waitForNativeBody(probe, retry, { size: fixture.size, firstRead: firstRead + 1 });
    const path = await waitForDownload(b, isFixture);
    await waitFor('read-complete and detached OPFS source to be released', async () =>
        newOpfsFiles(before, await opfsSnapshot(b)).length === 0, 5000);
    assert.deepEqual(await digestStream(createReadStream(path)), { size: fixture.size, hash: fixture.hash });
    assert.equal(await notices('data-handed-off'), 1, 'Only the fully drained HTTP body should report data handoff');
    console.log(`PASS: native response fully drained; OPFS source released; ${fixture.size} B downloaded SHA-256 ${fixture.hash} ` +
        `(${(performance.now() - closedAt).toFixed(0)} ms after dialog close)`);
}

function installBlockedDownloadProbe() {
    const picker = Object.getOwnPropertyDescriptor(window, 'showSaveFilePicker');
    Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: undefined });
    const body = document.body;
    const append = body.appendChild;
    const createURL = URL.createObjectURL;
    const click = HTMLAnchorElement.prototype.click;
    const existingFiles = new Map();
    const state = { blocked: [], anchors: [], notices: [] };
    const notify = event => state.notices.push(event.detail);
    window.addEventListener('notify-user', notify);
    // A ready registration still owns the real Worker lease. Suppress only its
    // new hidden iframe navigation, not the Worker handshake, routes or settings.
    body.appendChild = function (node) {
        if (node instanceof HTMLIFrameElement && node.hidden &&
            node.src.startsWith(`${location.origin}/__wispdrop_download/`) &&
            /^\/__wispdrop_download\/[a-f0-9]{32}$/.test(new URL(node.src).pathname)) {
            state.blocked.push(node.src);
            return node;
        }
        return Reflect.apply(append, this, arguments);
    };
    URL.createObjectURL = function (file) {
        const url = Reflect.apply(createURL, this, arguments);
        const batch = pairDrop.receiveFileDialog._activeBatch;
        if (file instanceof File && batch?.storageMode === 'opfs' && batch.outputs.has(file)) existingFiles.set(url, file.size);
        return url;
    };
    HTMLAnchorElement.prototype.click = function () {
        if (this.hasAttribute('download') && this.protocol === 'blob:') {
            // `window.event` identifies the actual event still being dispatched, not
            // just a transient activation that can survive after an asynchronous hop.
            const event = window.event;
            state.anchors.push({ url: this.href, name: this.download, existingFileSize: existingFiles.get(this.href),
                trigger: event?.type === 'click' ? event.target.id : null,
                trusted: event?.isTrusted ?? false, active: navigator.userActivation.isActive });
        }
        return Reflect.apply(click, this, arguments);
    };
    window.__blockedDownloadProbe = {
        state,
        restore() {
            delete body.appendChild;
            URL.createObjectURL = createURL;
            HTMLAnchorElement.prototype.click = click;
            window.removeEventListener('notify-user', notify);
            if (picker) Object.defineProperty(window, 'showSaveFilePicker', picker);
            else delete window.showSaveFilePicker;
            delete window.__blockedDownloadProbe;
        },
    };
}

async function downloadFallbackPortion(a, b, probe) {
    phase = 'download fallback: blocked hidden iframe and no automatic Blob replay';
    const plainSelector = `${resultSelector} #plain-download-btn:enabled`;
    const state = () => b.cdp.eval('window.__blockedDownloadProbe.state');
    const fixture = await generateFixture('wispdrop-opfs-ordinary-download-50MiB.bin', 50 * MiB);
    const isFixture = name => name === fixture.name;
    if (await b.cdp.eval(`!!document.querySelector(${JSON.stringify(resultSelector)})`)) {
        assert.equal(await b.cdp.eval(visible(plainSelector)) ?? false, false, 'Ordinary fallback is not for non-OPFS results');
        await closeFileDialog(b);
    }
    const before = await opfsSnapshot(b);
    const firstBlob = probe.blobDownloads.length;
    const firstWorker = probe.downloads.length;
    const firstRead = (await probe.reads()).length;
    await b.cdp.eval(`(${installBlockedDownloadProbe})()`);
    try {
        await sendFiles(a, b, [fixture.path], { dialogSelector: plainSelector });
        const blocked = await waitFor('suppressed automatic Worker iframe', async () => (await state()).blocked[0], 5000);
        const [source, ...others] = newOpfsFiles(before, await opfsSnapshot(b));
        assert.equal(source?.size, fixture.size);
        assert.deepEqual(others, []);
        // Resume output leases use the fingerprint, without the on-disk .part suffix.
        const lock = `wispdrop:${source.path.split('/').filter(Boolean).join(':').replace(/\.part$/, '')}`;
        const leases = () => b.cdp.eval(`(async () => (await navigator.locks.query()).held.filter(lock =>
            lock.mode === 'shared' && lock.name === ${JSON.stringify(lock)}).length)()`);
        assert.equal(await leases(), 2, 'Ready Worker and page must both hold a real source lease');

        await clickByMouse(b, downloadSelector);
        const retry = await waitFor('suppressed user retry through the primary Worker action', async () =>
            (await state()).blocked[1], 5000);
        assert.notEqual(retry, blocked, 'Primary retry must request a fresh Worker token');
        assert.deepEqual((await state()).anchors, [], 'Neither automatic nor primary retry may issue a Blob download');
        assert.equal(probe.blobDownloads.length, firstBlob, 'Browser must not begin an automatic Blob download');
        assert.equal(probe.downloads.length, firstWorker, 'Suppressed navigation must not begin a Worker download');
        assert(!(await readdir(b.downloads)).some(isFixture));

        phase = 'download fallback: trusted synchronous click and native Blob download';
        await b.cdp.eval(`document.querySelector(${JSON.stringify(plainSelector)}).click()`);
        assert.deepEqual((await state()).anchors, [], 'Synthetic clicks must not issue the regular download');
        await clickByMouse(b, plainSelector);
        const { anchors } = await state();
        assert.equal(anchors.length, 1, 'Only the separate user action may issue a Blob download');
        const { url } = anchors[0];
        assert.match(url, /^blob:http:\/\/127\.0\.0\.1:/);
        assert.deepEqual(anchors, [{ url, name: fixture.name, existingFileSize: fixture.size,
            trigger: 'plain-download-btn', trusted: true, active: true }]);
        const download = await waitFor('native Chrome Blob download to begin', () => probe.blobDownloads[firstBlob], 5000);
        assert.equal(download.url, url);
        assert.equal(download.suggestedFilename, fixture.name);
        await waitFor('superseded Worker lease to release while the page keeps its lease', async () => await leases() === 1, 5000);
        assert.deepEqual(newOpfsFiles(before, await opfsSnapshot(b)), [source]);
        await closeFileDialog(b, { trusted: true });
        await waitFor('native Chrome Blob download to complete', () => {
            assert.notEqual(download.progress?.state, 'canceled', 'Chromium reported a canceled Blob download');
            return download.progress?.state === 'completed';
        }, 10_000);
        assert.equal(download.progress.receivedBytes, fixture.size);
        const path = await waitForDownload(b, isFixture, 5000);
        assert.deepEqual(await digestStream(createReadStream(path)), { size: fixture.size, hash: fixture.hash });
        assert.deepEqual(newOpfsFiles(before, await opfsSnapshot(b)), [source], 'Closing the dialog must not delete the Blob source');
        assert.equal(await leases(), 1, 'Closing the dialog must preserve the Blob source lease');
        const slice = await b.cdp.eval(`(async () => {
            const response = await fetch(${JSON.stringify(url)}, { headers: { Range: 'bytes=0-31' } });
            return { status: response.status, range: response.headers.get('Content-Range'), bytes: Array.from(new Uint8Array(await response.arrayBuffer())) };
        })()`);
        const input = await open(fixture.path, 'r');
        try {
            const { buffer } = await input.read(Buffer.alloc(32), 0, 32, 0);
            assert.deepEqual(slice, { status: 206, range: `bytes 0-31/${fixture.size}`, bytes: [...buffer] },
                'The original Blob URL must still read the retained OPFS file after dialog close');
        } finally {
            await input.close();
        }
        const handedOff = await b.cdp.eval(`Localization.getTranslation('notifications.file-download-data-handed-off')`);
        const finalState = await state();
        assert.deepEqual(finalState.blocked, [blocked, retry]);
        assert.deepEqual(finalState.anchors, anchors);
        assert(!finalState.notices.includes(handedOff), 'The application cannot infer data handoff or a save from the Blob click');
        assert.equal(probe.blobDownloads.length, firstBlob + 1);
        assert.equal(probe.downloads.length, firstWorker);
        assert.equal((await probe.reads()).length, firstRead, 'Blocked Worker must not read the OPFS body');
        console.log(`PASS: only hidden Worker iframe navigations suppressed; trusted separate click downloaded the existing OPFS File via native Blob (${fixture.size} B, SHA-256 ${fixture.hash}); source and URL retained after dialog close`);
    } finally {
        await b.cdp.eval('window.__blockedDownloadProbe.restore()');
    }
}

function installIntegrityProbe() {
    const probe = window.__integrityProbe = {
        frames: [], notices: [], releases: [], verifiedBatches: [], changed: null, mutateNextBinary: false,
    };
    const nativeSend = RTCDataChannel.prototype.send;
    RTCDataChannel.prototype.send = function (frame) {
        if (typeof frame === 'string') {
            const msg = JSON.parse(frame);
            if (['request', 'file-transfer-done', 'file-transfer-complete', 'files-transfer-response'].includes(msg.type)) {
                probe.frames.push(msg);
            }
        } else if (probe.mutateNextBinary) {
            const bytes = frame instanceof ArrayBuffer ? new Uint8Array(frame) :
                ArrayBuffer.isView(frame) ? new Uint8Array(frame.buffer, frame.byteOffset, frame.byteLength) : null;
            if (bytes?.length) {
                const modified = bytes.slice();
                modified[0] ^= 1;
                probe.changed = { initial: bytes[0], sent: modified[0], frameBytes: bytes.length };
                probe.mutateNextBinary = false;
                return Reflect.apply(nativeSend, this, [modified.buffer]);
            }
        }
        return Reflect.apply(nativeSend, this, arguments);
    };
    window.addEventListener('notify-user', event => {
        const text = typeof event.detail === 'string' ? event.detail : event.detail?.message;
        if (typeof text === 'string') probe.notices.push(text);
    });
    for (const type of ['file-received', 'files-received']) {
        window.addEventListener(type, event => {
            probe.releases.push(type);
            if (type === 'files-received') probe.verifiedBatches.push(event.detail.integrityVerified === true);
        });
    }
}

async function integrityPortion(a, b) {
    if (await b.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`)) await closeFileDialog(b);
    for (const { cdp } of [a, b]) await cdp.eval(`(${installIntegrityProbe})()`);

    const passedEn = 'SHA-256 verification passed.';
    const failedEn = 'File integrity check failed.';
    const passedZh = '校验通过';
    const failedZh = '文件校验失败';
    const result = context => context.cdp.eval('window.__integrityProbe');
    const idle = context => context.cdp.eval('Object.values(pairDrop.peers.peers).every(peer => !peer._fileTransfer)');
    const selectLocale = locale => b.cdp.eval(`(async () => {
        await Localization.setTranslation(${JSON.stringify(locale)});
        return Localization.getLocale();
    })()`);
    const reset = async (context, tamper) => context.cdp.eval(`void Object.assign(window.__integrityProbe, {
        frames: [], notices: [], releases: [], verifiedBatches: [], changed: null, mutateNextBinary: ${tamper},
    })`);
    const doneFrame = (fixture, sender, accept) => {
        const offered = sender.frames.filter(frame => frame.type === 'request');
        assert.equal(offered.length, 1, 'Expected exactly one transfer request');
        assert.equal(offered[0].integrity, 'sha256-v1');
        assert.equal(accept.integrity, offered[0].integrity, 'Receiver must negotiate the same integrity version');
        assert.match(offered[0].transferId, /^[a-f0-9]{32}$/);
        assert.equal(accept.transferId, offered[0].transferId);
        const done = sender.frames.filter(frame => frame.type === 'file-transfer-done');
        assert.equal(done.length, 1, 'Expected exactly one negotiated final digest frame');
        assert.equal(done[0].fileId, `${offered[0].transferId}:0`, 'Final digest must bind to the negotiated file ID');
        assert.equal(done[0].totalBytes, fixture.size, 'Final digest must bind to the fixture byte count');
        assert.equal(done[0].sha256, fixture.hash, 'Final digest must match independently hashed source bytes');
        return done[0].fileId;
    };
    const accepted = probe => probe.frames.filter(frame => frame.type === 'files-transfer-response' && frame.accepted === true);
    const rejected = probe => probe.frames.filter(frame => frame.type === 'files-transfer-response' && frame.accepted === false);
    const completed = probe => probe.frames.filter(frame => frame.type === 'file-transfer-complete');
    const saw = (probe, text, exact) => probe.notices.some(notice => exact ? notice === text : notice.includes(text));

    async function transfer({ name, size, locale, tampered = false }) {
        phase = `integrity ${name}`;
        const fixture = await generateFixture(`wispdrop-integrity-${name}.bin`, size);
        const english = locale === 'en';
        assert.equal(await selectLocale(locale), locale);
        await Promise.all([reset(a, tampered), reset(b, false)]);
        const beforeDownloads = await readdir(b.downloads);
        await sendFiles(a, b, [fixture.path], { waitForDialog: !tampered });
        if (tampered) {
            await waitFor('receiver integrity failure response', async () => rejected(await result(b)).length);
            await waitFor('both contexts to leave rejected transfer', async () => await idle(a) && await idle(b));
            // Normal receive automatically downloads after 500 ms. Observe beyond that window.
            await delay(650);
            const receiver = await result(b);
            const sender = await result(a);
            const first = (await readFile(fixture.path))[0];
            assert.deepEqual(sender.changed, { initial: first, sent: first ^ 1, frameBytes: size });
            assert.equal(sender.mutateNextBinary, false);
            assert.equal(accepted(receiver).length, 1, 'Reject must occur after this transfer was accepted');
            assert.deepEqual(rejected(receiver).map(frame => frame.reason), ['file-integrity-failed']);
            assert(saw(receiver, english ? failedEn : failedZh, english), `Expected localized integrity failure: ${locale}`);
            assert(saw(sender, failedEn, true), 'Sender must show the rejected integrity result');
            assert(!saw(receiver, english ? passedEn : passedZh, english), 'Corrupt transfer must not report verification passed');
            assert.equal(completed(receiver).length, 0);
            assert.deepEqual(receiver.releases, [], 'Corrupt transfer must not release a received file');
            assert.equal(await b.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`), false);
            assert.deepEqual((await readdir(b.downloads)).sort(), beforeDownloads.sort(), 'Corrupt transfer must not create a download');
            doneFrame(fixture, sender, accepted(receiver)[0]);
            console.log(`PASS: ${locale} detected one locally flipped byte in ${size} B; intact sender digest, localized failure, no success/received-file/download`);
            return;
        }
        const download = await waitForDownload(b, file => file === fixture.name);
        await waitFor('clean transfer completion', async () => await idle(a) && await idle(b));
        const receiver = await result(b);
        const sender = await result(a);
        assert.equal(accepted(receiver).length, 1);
        assert.equal(rejected(receiver).length, 0);
        assert(saw(receiver, english ? passedEn : passedZh, english), `Expected localized verification success: ${locale}`);
        assert.deepEqual(receiver.verifiedBatches, [true]);
        assert.equal(sender.changed, null);
        const fileId = doneFrame(fixture, sender, accepted(receiver)[0]);
        assert.deepEqual(completed(receiver).map(frame => frame.fileId), [fileId]);
        assert.deepEqual(await digestStream(createReadStream(download)), { size, hash: fixture.hash });
        console.log(`PASS: ${locale} ${name} ${size} B negotiated SHA-256, localized confirmation and verified disk download ${fixture.hash}`);
        await closeFileDialog(b);
    }

    await transfer({ name: 'valid', size: 65_543, locale: 'en' });
    await transfer({ name: 'one-byte-different', size: 1023, locale: 'en', tampered: true });
    await transfer({ name: 'recovery', size: 4097, locale: 'zh-CN' });
    await transfer({ name: 'tampered-zh', size: 4095, locale: 'zh-CN', tampered: true });
    await transfer({ name: 'empty', size: 0, locale: 'zh-CN' });
    assert.equal(await selectLocale('en'), 'en');
}

function installResumeProbe(disablePicker) {
    if (disablePicker) Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: undefined });
    if (window.__resumeProbe) return;
    const probe = window.__resumeProbe = { frames: [], notices: [], binaryBytes: 0, pauseAt: Infinity, paused: false,
        selected: [], releases: [] };
    window.addEventListener('change', event => {
        if (!event.target.matches?.('x-peer input[type=file]')) return;
        for (const { name, size, lastModified } of event.target.files) probe.selected.push({ name, size, lastModified });
    }, true);
    for (const type of ['file-received', 'files-received']) {
        window.addEventListener(type, () => probe.releases.push(type));
    }
    window.addEventListener('notify-user', event => {
        const text = typeof event.detail === 'string' ? event.detail : event.detail?.message;
        if (typeof text === 'string') probe.notices.push(text);
    });
    const nativeSend = RTCDataChannel.prototype.send;
    RTCDataChannel.prototype.send = function (frame) {
        const result = Reflect.apply(nativeSend, this, arguments);
        if (typeof frame === 'string') {
            const message = JSON.parse(frame);
            if (['request', 'files-transfer-response', 'file-offer', 'file-accept', 'header', 'file-transfer-done',
                'file-transfer-complete'].includes(message.type)) probe.frames.push(message);
        } else {
            probe.binaryBytes += frame.byteLength ?? frame.size;
        }
        return result;
    };
}

function readResumeCheckpoints() {
    // Read only; do not initialize a database which the product has not created.
    const name = 'pairdrop_resume_store';
    return indexedDB.databases().then(databases => {
        if (!databases.some(database => database.name === name)) return [];
        return new Promise((resolve, reject) => {
            const opening = indexedDB.open(name);
            opening.onupgradeneeded = () => opening.transaction.abort();
            opening.onerror = () => reject(opening.error);
            opening.onsuccess = () => {
                const db = opening.result;
                if (!db.objectStoreNames.contains('checkpoints')) {
                    db.close();
                    resolve([]);
                    return;
                }
                const query = db.transaction('checkpoints', 'readonly').objectStore('checkpoints').getAll();
                query.onerror = () => { db.close(); reject(query.error); };
                query.onsuccess = () => {
                    db.close();
                    resolve(query.result.map(({ fingerprint, offset, fileName, prefix, size }) => ({ fingerprint, offset, fileName, prefix, size })));
                };
            };
        });
    });
}

const resumeVersion = 'opfs-resume-v1';
const readCheckpoints = context => context.cdp.eval(`(${readResumeCheckpoints})()`);
const sampleResume = context => context.cdp.eval(`(() => {
    const { binaryBytes, frames, notices, paused, selected, releases } = window.__resumeProbe;
    return { binaryBytes, frames, notices, paused, selected, releases };
})()`);

function oneFrame(stream, type, filter = () => true) {
    const matches = stream.frames.filter(frame => frame.type === type && filter(frame));
    assert.equal(matches.length, 1, `Expected one ${type} control frame`);
    return matches[0];
}

async function resetResumeProbe(context) {
    await context.cdp.eval(`void Object.assign(window.__resumeProbe, {
        frames: [], notices: [], binaryBytes: 0, pauseAt: Infinity, paused: false, selected: [], releases: [],
    })`);
}

async function pauseResumeSender(context, pauseAt) {
    await context.cdp.eval(`(() => {
        const peer = Object.values(pairDrop.peers.peers).find(candidate => candidate._channel?.readyState === 'open');
        const probe = window.__resumeProbe;
        probe.initialChannel = peer._channel;
        probe.pauseAt = ${pauseAt};
        if (probe.pausedPeer === peer) return;
        probe.pausedPeer = peer;
        const waitForBuffer = peer._waitForFileBuffer;
        // Pause before the next synthetic fixture read, not by dropping frames.
        // A real peer reload/abort still terminates the product transfer.
        peer._waitForFileBuffer = function (bytes, state) {
            if (probe.binaryBytes < probe.pauseAt) return Reflect.apply(waitForBuffer, this, arguments);
            probe.paused = true;
            const signal = state.controller.signal;
            if (signal.aborted) return Promise.reject(signal.reason);
            return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
        };
    })()`);
}

async function reloadResumePage(context) {
    await context.cdp.eval('void (window.__resumeBeforeReload = true)');
    if (!context.handlesBeforeUnload) {
        context.handlesBeforeUnload = true;
        context.cdp.on('Page.javascriptDialogOpening', event => {
            if (event.type === 'beforeunload') void context.cdp.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
        });
    }
    await context.cdp.send('Page.reload');
    await waitFor(`${context.name} page to reload and reconnect on a fresh RTC channel`, () => context.cdp.eval(`(() => {
        if (window.__resumeBeforeReload || !window.__resumeProbe || typeof pairDrop === 'undefined') return false;
        return !!navigator.serviceWorker.controller && Object.values(pairDrop.peers?.peers ?? {}).some(peer => peer._channel?.readyState === 'open');
    })()`).catch(error => {
        if (/context (was destroyed|with specified id)/i.test(error.message)) return false;
        throw error;
    }), streamTimeout);
}

async function resumePortion(a, b, probe, memory, memoryStarted) {
    phase = `resume prepare a ${measuredMiB} MiB fixture and midpoint pause`;
    if (await b.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`)) await closeFileDialog(b);
    const fixture = await generateFixture(`wispdrop-resume-${measuredMiB}MiB.bin`, measuredMiB * MiB);
    const pauseAt = fixture.size / 2;
    await a.cdp.eval(`(${installResumeProbe})(false)`);
    await b.cdp.eval(`(${installResumeProbe})(true)`);
    await b.cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${installResumeProbe})(true)` });
    const beforeDownloads = await readdir(b.downloads);
    assert.deepEqual(await readCheckpoints(b), []);
    await pauseResumeSender(a, pauseAt);
    if (memory) {
        phase = 'resume memory baseline before first offer';
        for (const [role, context] of [['sender', a], ['receiver', b]]) {
            memory.registerBrowser({ role, pid: context.pid, browserVersion: context.version, session: context.cdp,
                sampleProgress: async () => ({ fixtureBytes: fixture.size, ...await context.cdp.eval(`(() => {
                    const peers = typeof pairDrop === 'undefined' ? {} : pairDrop?.peers?.peers ?? {};
                    const state = Object.values(peers)[0]?._fileTransfer;
                    return { rtcBytesSentThisAttempt: window.__resumeProbe?.binaryBytes ?? null,
                        receiverBytesIncludingPrefix: state?.direction === 'receive' ? state.received : null };
                })()`) }) });
        }
        await memory.start();
        memoryStarted();
    }

    phase = 'resume initial transfer and real durable midpoint';
    await sendFiles(a, b, [fixture.path], { waitForDialog: false });
    await waitFor('sender to pause at the midpoint of real RTC bytes', async () => (await sampleResume(a)).paused, streamTimeout);
    const first = await sampleResume(a);
    const initialReceive = await sampleResume(b);
    assert.equal(oneFrame(first, 'request').resume, resumeVersion);
    assert.equal(oneFrame(initialReceive, 'files-transfer-response', frame => frame.accepted).resume, resumeVersion);
    const firstOffer = oneFrame(first, 'file-offer');
    const firstAccept = oneFrame(initialReceive, 'file-accept');
    assert.equal(firstAccept.fileId, firstOffer.fileId);
    assert.equal(firstAccept.offset, 0);
    assert.match(firstOffer.fileFingerprint, /^[0-9a-f]{64}$/);
    assert(first.binaryBytes >= pauseAt && first.binaryBytes <= pauseAt + 65_536, 'First RTC attempt must actually stop near halfway');
    const midpoint = await waitFor('an IndexedDB checkpoint near the halfway interruption', async () => {
        const records = await readCheckpoints(b);
        return records.find(record => record.fingerprint === firstOffer.fileFingerprint && record.offset >= fixture.size * 0.45);
    }, streamTimeout);
    assert.equal(midpoint.size, fixture.size);
    assert(midpoint.offset <= first.binaryBytes);

    memory?.mark('durable-midpoint', { checkpointBytes: midpoint.offset, rtcBytesSent: first.binaryBytes });
    phase = 'resume receiver reload and persisted OPFS checkpoint';
    await reloadResumePage(b);
    await waitFor('sender to reconnect with a fresh RTC channel and no old in-flight transfer', () => a.cdp.eval(`
        Object.values(pairDrop.peers.peers).some(peer => !peer._fileTransfer && peer._channel?.readyState === 'open' &&
            peer._channel !== window.__resumeProbe.initialChannel)`), streamTimeout);
    const recordsAfterReload = await readCheckpoints(b);
    const saved = recordsAfterReload.find(record => record.fingerprint === firstOffer.fileFingerprint);
    assert(saved && saved.offset >= midpoint.offset && saved.offset <= first.binaryBytes, 'Durable checkpoint must survive the receiving profile reload');
    assert.equal(saved.fileName, `${saved.fingerprint}.part`);
    assert.equal(saved.size, fixture.size);
    const partialPath = `/.wispdrop-transfer-resume-v1/${saved.fileName}`;
    const partial = (await opfsSnapshot(b)).find(file => file.path === partialPath);
    assert(partial && partial.size >= saved.offset && partial.size <= first.binaryBytes, 'Reloaded OPFS file must contain the committed prefix');
    const prefix = await digestStream(createReadStream(fixture.path, { start: 0, end: saved.offset - 1 }));
    assert.deepEqual(prefix, { size: saved.offset, hash: saved.prefix });
    assert.deepEqual((await readdir(b.downloads)).sort(), beforeDownloads.sort(), 'No partial file must download on interruption');
    assert.equal(await b.cdp.eval(`typeof showSaveFilePicker`), 'undefined');
    memory?.mark('reloaded-checkpoint', { checkpointBytes: saved.offset, opfsBytes: partial.size });
    console.log(`PASS: receiver reload retained OPFS ${partial.size} B and IDB checkpoint ${saved.offset} B / ${fixture.size} B; first RTC attempt sent ${first.binaryBytes} B`);

    phase = 'resume positive offset, actual RTC tail, verified download';
    await resetResumeProbe(a);
    const firstRead = (await probe.reads()).length;
    const downloadIndex = probe.downloads.length;
    await sendFiles(a, b, [fixture.path], { timeout: streamTimeout, dialogSelector: resultSelector });
    const native = await waitForNativeOpfsDownload(probe, downloadIndex, name => name === fixture.name);
    const source = await waitForNativeBody(probe, native, { size: fixture.size, firstRead });
    assert.equal(source.name, saved.fileName, 'Native download must read the same real OPFS file as the resumed checkpoint');
    const downloaded = await waitForDownload(b, name => name === fixture.name, streamTimeout);
    await waitFor('resumed sender completion acknowledgement', () => a.cdp.eval(`Object.values(pairDrop.peers.peers).every(peer => !peer._fileTransfer)`));
    const second = await sampleResume(a);
    const resumedReceiver = await sampleResume(b);
    assert.equal(oneFrame(second, 'request').resume, resumeVersion);
    assert.equal(oneFrame(resumedReceiver, 'files-transfer-response', frame => frame.accepted).resume, resumeVersion);
    const secondOffer = oneFrame(second, 'file-offer');
    const secondAccept = oneFrame(resumedReceiver, 'file-accept');
    assert.deepEqual({ name: secondOffer.name, size: secondOffer.size, fingerprint: secondOffer.fileFingerprint },
        { name: fixture.name, size: fixture.size, fingerprint: saved.fingerprint });
    assert.deepEqual({ fileId: secondAccept.fileId, offset: secondAccept.offset, prefix: secondAccept.prefixSha256 },
        { fileId: secondOffer.fileId, offset: saved.offset, prefix: saved.prefix });
    const header = oneFrame(second, 'header');
    assert.equal(header.fileId, secondOffer.fileId);
    assert.equal(header.offset, saved.offset);
    assert.equal(second.binaryBytes, fixture.size - saved.offset, 'Actual WebRTC binary byte count must contain only the remaining tail');
    const progress = Math.floor(saved.offset * 100 / fixture.size);
    assert(resumedReceiver.notices.includes(`Resuming the unfinished transfer from ${progress}%…`));
    assert.equal(oneFrame(second, 'file-transfer-done').sha256, fixture.hash);
    assert.equal(oneFrame(resumedReceiver, 'file-transfer-complete').fileId, secondOffer.fileId);
    assert.deepEqual(await digestStream(createReadStream(downloaded)), { size: fixture.size, hash: fixture.hash });
    assert.deepEqual(await readCheckpoints(b), [], 'Completed download must not leave a resumable IDB checkpoint');
    memory?.mark('verified-download', { fixtureBytes: fixture.size, acceptedOffset: saved.offset, rtcTailBytes: second.binaryBytes, sha256: fixture.hash });
    console.log(`PASS: accepted offset ${saved.offset} B; actual RTC retry tail ${second.binaryBytes} B; downloaded ${fixture.size} B SHA-256 ${fixture.hash}; IDB checkpoint cleared`);

    phase = 'resume OPFS backing cleanup on HTTP-body drain';
    await waitFor('resumed OPFS backing to release after the HTTP body drains, before dialog teardown', async () =>
        !(await opfsSnapshot(b)).some(file => file.path === partialPath), 5000);
    assert.equal(await b.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`), true);
    memory?.mark('lease-cleanup-complete', { boundary: 'native-http-body-drained', dialogOpen: true });
    console.log('PASS: resumed OPFS backing removed after the native response drained with the receive dialog still open');
    await closeFileDialog(b);
}

async function resumeReviewPortion(a, b) {
    phase = 'OPFS snapshot enumeration races';
    await assertOpfsSnapshotRaces();
    if (await b.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`)) await closeFileDialog(b);
    for (const [context, disablePicker] of [[a, false], [b, true]]) {
        const source = `(${installResumeProbe})(${disablePicker})`;
        await context.cdp.eval(source);
        if (context === a) await context.cdp.send('Page.addScriptToEvaluateOnNewDocument', { source });
    }
    const openPeer = `Object.values(pairDrop.peers.peers).find(peer => peer._channel?.readyState === 'open')`;
    const idle = context => context.cdp.eval(`!!(${openPeer}) && !(${openPeer})._fileTransfer`);
    const pausedBytes = 10 * MiB;
    const cleanResumeProbes = () => Promise.all([resetResumeProbe(a), resetResumeProbe(b)]);
    const sortedDownloads = async () => (await readdir(b.downloads)).sort();

    async function startPaused(fixture) {
        await cleanResumeProbes();
        assert.deepEqual(await readCheckpoints(b), []);
        const downloads = await sortedDownloads();
        await b.cdp.eval(`void (window.__resumeProbe.initialChannel = (${openPeer})._channel)`);
        await pauseResumeSender(a, pausedBytes);
        await sendFiles(a, b, [fixture.path], { waitForDialog: false });
        const sent = await waitFor('sender to pause after real RTC bytes', async () => {
            const sample = await sampleResume(a);
            return sample.paused && sample;
        }, streamTimeout);
        const offer = oneFrame(sent, 'file-offer');
        assert.equal(oneFrame(sent, 'request').resume, resumeVersion);
        assert.equal(oneFrame(await sampleResume(b), 'file-accept').offset, 0);
        assert(sent.binaryBytes >= pausedBytes && sent.binaryBytes <= pausedBytes + 65_536);
        const [metadata] = sent.selected;
        assert.equal(sent.selected.length, 1);
        assert.deepEqual({ name: metadata.name, size: metadata.size }, { name: fixture.name, size: fixture.size });
        const checkpoint = await waitFor('durable receiver checkpoint in IndexedDB', async () =>
            (await readCheckpoints(b)).find(record => record.fingerprint === offer.fileFingerprint && record.offset >= 5 * MiB));
        assert.equal(checkpoint.size, fixture.size);
        assert(checkpoint.offset <= sent.binaryBytes);
        assert.equal(checkpoint.fileName, `${checkpoint.fingerprint}.part`);
        const partialPath = `/.wispdrop-transfer-resume-v1/${checkpoint.fileName}`;
        return { sent, checkpoint, metadata, downloads, partialPath };
    }

    async function waitForUnlock(fingerprint, timeout) {
        const lock = JSON.stringify(`wispdrop:.wispdrop-transfer-resume-v1:${fingerprint}`);
        await waitFor('receiver to release the partial file lock', () => b.cdp.eval(`navigator.locks.query().then(({ held }) =>
            !held.some(lock => lock.name === ${lock}))`), timeout);
    }

    async function verifyDownload(fixture, hash = fixture.hash) {
        await waitFor('sender and receiver to finish', async () => await idle(a) && await idle(b));
        const sender = await sampleResume(a);
        const receiver = await sampleResume(b);
        const done = oneFrame(sender, 'file-transfer-done');
        assert.equal(done.sha256, hash);
        assert.equal(done.totalBytes, fixture.size);
        assert.deepEqual(receiver.releases, ['file-received', 'files-received']);
        assert.equal(oneFrame(receiver, 'file-transfer-complete').fileId, done.fileId);
        assert.deepEqual(await readCheckpoints(b), [], 'Verified download must clear the IndexedDB checkpoint');
        const downloaded = await waitForDownload(b, name => name === fixture.name, streamTimeout);
        assert.deepEqual(await digestStream(createReadStream(downloaded)), { size: fixture.size, hash });
        await closeFileDialog(b);
        return { sender, receiver };
    }

    const focusedSize = 51 * MiB;
    for (const scenario of ['sender refresh', 'prefix changed', 'tail changed']) {
        phase = `resume review ${scenario}: persisted prefix before sender refresh`;
        const fixture = await generateFixture(`wispdrop-${scenario.replace(' ', '-')}-51MiB.bin`, focusedSize);
        // Set an exactly restorable time before the first browser selection.
        const stamp = new Date(Math.floor(Date.now() / 1000) * 1000);
        await utimes(fixture.path, stamp, stamp);
        const { checkpoint, sent, metadata, downloads, partialPath } = await startPaused(fixture);
        await reloadResumePage(a);
        await waitFor('receiver to reconnect without its old active transfer/channel', () => b.cdp.eval(`(() => {
            const peer = ${openPeer};
            return !!peer && !peer._fileTransfer && peer._channel !== window.__resumeProbe.initialChannel;
        })()`), streamTimeout);
        await waitForUnlock(checkpoint.fingerprint, streamTimeout);
        const saved = (await readCheckpoints(b)).find(record => record.fingerprint === checkpoint.fingerprint);
        assert(saved && saved.offset >= checkpoint.offset && saved.offset <= sent.binaryBytes,
            'The receiving profile must preserve the durable checkpoint across a sender refresh');
        const partial = (await opfsSnapshot(b)).find(file => file.path === partialPath);
        assert(partial && partial.size >= saved.offset && partial.size <= sent.binaryBytes);
        assert.deepEqual(await sortedDownloads(), downloads, 'An interrupted transfer must not initiate a download');
        const originalPrefix = await digestStream(createReadStream(fixture.path, { start: 0, end: saved.offset - 1 }));
        assert.deepEqual(originalPrefix, { size: saved.offset, hash: saved.prefix });

        phase = `resume review ${scenario}: re-select original path and verify output`;
        const prefixChanged = scenario === 'prefix changed';
        // Both changes are beyond the first MiB, so the file's actual fingerprint must still match.
        const changedByte = prefixChanged ? 2 * MiB : scenario === 'tail changed' ? 20 * MiB : null;
        let hash = fixture.hash;
        if (changedByte !== null) {
            assert(changedByte >= MiB && (prefixChanged ? changedByte < saved.offset : changedByte >= saved.offset));
            const file = await open(fixture.path, 'r+');
            try {
                const byte = Buffer.alloc(1);
                assert.equal((await file.read(byte, 0, 1, changedByte)).bytesRead, 1);
                byte[0] ^= 1;
                assert.equal((await file.write(byte, 0, 1, changedByte)).bytesWritten, 1);
            } finally {
                await file.close();
            }
            await utimes(fixture.path, stamp, stamp);
            hash = (await digestStream(createReadStream(fixture.path))).hash;
            assert.notEqual(hash, fixture.hash, 'The on-disk fixture must contain changed bytes');
        }
        await cleanResumeProbes();
        await sendFiles(a, b, [fixture.path], { timeout: streamTimeout, dialogSelector: resultSelector });
        const { sender, receiver } = await verifyDownload(fixture, hash);
        assert.deepEqual(sender.selected, [metadata], 'The newly selected File must keep its name, size and lastModified');
        const offers = sender.frames.filter(frame => frame.type === 'file-offer');
        const accepted = receiver.frames.filter(frame => frame.type === 'file-accept');
        const expectedOffset = prefixChanged ? 0 : saved.offset;
        assert.deepEqual(offers.map(offer => [offer.fileFingerprint, offer.restart]),
            (prefixChanged ? [false, true] : [false]).map(restart => [saved.fingerprint, restart]));
        assert.deepEqual(accepted.map(frame => [frame.offset, frame.prefixSha256]),
            prefixChanged ? [[saved.offset, saved.prefix], [0, null]] : [[saved.offset, saved.prefix]]);
        assert.equal(oneFrame(sender, 'header').offset, expectedOffset);
        assert.equal(sender.binaryBytes, fixture.size - expectedOffset);
        const change = changedByte === null ? 'unchanged' : `same name/size/mtime, byte ${changedByte} flipped`;
        console.log(`PASS: ${scenario}, ${fixture.size} B (${change}); committed prefix ${saved.offset} B; ` +
            `header offset ${expectedOffset} B, actual RTC ${sender.binaryBytes} B, verified download SHA-256 ${hash}`);
    }

    phase = 'resume review user cancellation after a committed checkpoint';
    const fixture = await generateFixture('wispdrop-review-cancel-500MiB.bin', 500 * MiB);
    const { checkpoint, sent, downloads, partialPath } = await startPaused(fixture);
    const partial = (await opfsSnapshot(b)).find(file => file.path === partialPath);
    assert(partial && partial.size >= checkpoint.offset && partial.size <= sent.binaryBytes);
    const cancelSelector = 'x-peer [data-action="cancel-transfer"]:enabled';
    const cancelObservation = await b.cdp.eval(`(() => {
        const peer = ${openPeer};
        const button = document.querySelector(${JSON.stringify(cancelSelector)});
        if (button) button.addEventListener('click', event => {
            window.__resumeProbe.trustedCancel = event.isTrusted && navigator.userActivation.isActive;
        }, { once: true });
        const rect = element => element?.getBoundingClientRect().toJSON();
        const buttonRect = rect(button);
        const hit = buttonRect && document.elementFromPoint(buttonRect.x + buttonRect.width / 2, buttonRect.y + buttonRect.height / 2);
        return { peerId: button?.closest('x-peer').id, receivingPeerId: peer?._peerId, phase: peer?._fileTransfer?.phase,
            buttonRect, peerRect: rect(button?.closest('x-peer')), listRect: rect(button?.closest('x-peers')),
            pointerEvents: button && getComputedStyle(button).pointerEvents, hit: hit && [hit.tagName, hit.getAttribute('class')] };
    })()`);
    assert(cancelObservation.peerId && cancelObservation.peerId === cancelObservation.receivingPeerId, JSON.stringify(cancelObservation));
    assert.equal(cancelObservation.phase, 'receiving');
    const canceledAt = Date.now();
    await clickByMouse(b, cancelSelector).catch(error => {
        throw new Error(`${error.message}; cancel control state=${JSON.stringify(cancelObservation)}`, { cause: error });
    });
    assert.equal(await b.cdp.eval('window.__resumeProbe.trustedCancel'), true);
    await waitFor('cancelled transfer to go idle and delete checkpoint and OPFS file', async () => await idle(a) && await idle(b) &&
        !(await readCheckpoints(b)).length && !(await opfsSnapshot(b)).some(file => file.path === partialPath), 5000);
    await waitForUnlock(checkpoint.fingerprint, 5000);
    const cleanupMs = Date.now() - canceledAt;
    const canceled = await sampleResume(b);
    assert.equal(oneFrame(canceled, 'files-transfer-response', frame => frame.accepted).resume, resumeVersion);
    assert.equal(oneFrame(canceled, 'files-transfer-response', frame => frame.accepted === false).reason, 'file-transfer-canceled');
    assert(!canceled.frames.some(frame => frame.type === 'file-transfer-complete'));
    assert.deepEqual(canceled.releases, []);
    assert.equal(await b.cdp.eval(visible(cancelSelector)) ?? false, false, 'Idle peer must not show the cancel action');
    assert.equal(await b.cdp.eval(`(${openPeer})._channel === window.__resumeProbe.initialChannel`), true,
        'Cancellation must not close the transfer channel');
    assert.equal(await b.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`), false);
    assert.deepEqual(await sortedDownloads(), downloads, 'Cancel must not create a download');
    console.log(`PASS: trusted peer receive cancel, ${fixture.size} B fixture, ${sent.binaryBytes} RTC B sent, ` +
        `checkpoint ${checkpoint.offset} B; IDB/OPFS/lock removed after ${cleanupMs} ms, same RTC channel and no delivery`);

    phase = 'resume review transfer after active cancel';
    const recovery = await generateFixture('wispdrop-review-after-cancel-51MiB.bin', focusedSize);
    await cleanResumeProbes();
    await sendFiles(a, b, [recovery.path], { timeout: streamTimeout, dialogSelector: resultSelector });
    const { sender, receiver } = await verifyDownload(recovery);
    assert.equal(oneFrame(receiver, 'file-accept').offset, 0);
    assert.equal(sender.binaryBytes, recovery.size);
    console.log(`PASS: after cancel, new ${recovery.size} B OPFS transfer on same peer from offset 0; verified SHA-256 ${recovery.hash}`);
}

async function guardPortion(port, proxyPort) {
    phase = 'embedded-browser guard';
    for (const [name, token] of [['wechat', 'MicroMessenger/8.0.50'], ['qq', 'QQ/9.1.0']]) {
        const context = await openBrowser(name, port, proxyPort, 'en-US', token);
        const { cdp } = context;
        const selector = '#embedded-browser-guard';
        await waitFor(`${name} visible guard`, () => cdp.eval(visible(selector)));
        assert.equal(await cdp.eval(`document.querySelector('${selector}').innerText.trim()`), '请点击右上角选择『在默认浏览器中打开』');
        for (const hidden of ['body > header', '#center', 'body > footer']) {
            assert.equal(await cdp.eval(visible(hidden)), false, `${name}: ${hidden} must be hidden`);
        }
        assert.equal(await cdp.eval(`document.activeElement.id`), 'embedded-browser-guard');
        assert(await cdp.eval(`(() => {
            const { top, left, right, bottom } = document.querySelector('${selector}').getBoundingClientRect();
            return top <= 0 && left <= 0 && right >= innerWidth && bottom >= innerHeight;
        })()`), `${name}: guard must cover the viewport`);
        for (let i = 0; i < 3; i++) {
            await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
            await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        }
        // Give normal asynchronous boot a chance to start, not just DOMContentLoaded.
        await delay(1500);
        const page = await cdp.eval(`(async () => {
            const guard = document.querySelector('${selector}');
            const allowed = element => element === document.body || element === document.documentElement || guard.contains(element);
            return { normalFocus: !allowed(document.activeElement) || window.__loopbackProbe.focus.some(element => !allowed(element)),
                registrations: (await navigator.serviceWorker.getRegistrations()).length,
                registrationAttempts: window.__loopbackProbe.registrationAttempts,
                controller: !!navigator.serviceWorker.controller,
                dbOpens: window.__loopbackProbe.dbOpens,
                params: location.search };
        })()`);
        assert.deepEqual(page, { normalFocus: false, registrations: 0, registrationAttempts: 0, controller: false, dbOpens: 0, params: '?init=pair' });
        assert.deepEqual(configRequests(context), [], `${name}: no config request allowed`);
        assert.deepEqual(context.sockets, [], `${name}: no WebSocket allowed`);
        const deferred = /\/(?:network\.js|ui\.js|styles-deferred\.css|browser-tabs-connector\.js|util\.js)$/;
        assert(!context.requests.some(url => deferred.test(new URL(url).pathname)), `${name}: deferred app resource requested`);
        console.log(`PASS: ${token} showed the exact full-screen prompt; no normal focus, config request, WebSocket, SW registration, IndexedDB open, deferred load or URL consumption`);
    }
}

let memory;
let memoryRunning = false;
async function stopMemory(passed) {
    if (!memoryRunning) return;
    memoryRunning = false;
    await memory.stop({ passed, fixtureBytes: measuredMiB * MiB });
}

try {
    if (options.memory) {
        const { createBrowserMemoryMonitor } = await import('./browser-memory.mjs');
        memory = createBrowserMemoryMonitor({ outputPath: resolve(options.memory), getPhase: () => phase });
    }
    const port = await startServer();
    // A loopback sink, never a forwarding proxy: non-loopback Chromium traffic
    // cannot reach external services even if a fresh profile tries to fetch it.
    const denyProxy = createServer(socket => socket.destroy());
    const proxyPort = await listen(denyProxy);
    cleanups.push(() => new Promise(resolve => denyProxy.close(resolve)));
    phase = 'launch fresh browser profiles';
    const a = await openBrowser('normal-gb', port, proxyPort, 'en-GB');
    const b = await openBrowser('normal-us', port, proxyPort, 'en-US');
    console.log(`Loopback browser smoke: ${process.version}; ${a.version}; app http://${loopback}:${port}/; root ${root}`);
    await normalPortion(a, b, port);
    let downloadProbe;
    if (options.stream || options.resume || options.downloadLifecycle || options.downloadFallback) {
        phase = 'attach CDP to receiver app Service Worker and observe native downloads';
        downloadProbe = await observeOpfsDownloads(b);
    }
    if (options.stream) await streamPortion(a, b, downloadProbe);
    if (options.integrity) await integrityPortion(a, b);
    if (options.resume) {
        await resumePortion(a, b, downloadProbe, memory, () => { memoryRunning = true; });
        await stopMemory(true);
    }
    if (options.resumeReview) await resumeReviewPortion(a, b);
    if (options.downloadLifecycle) await downloadLifecyclePortion(a, b, downloadProbe);
    if (options.downloadFallback) await downloadFallbackPortion(a, b, downloadProbe);
    if (options.guard) await guardPortion(port, proxyPort);
    if (options.networkRecovery) await networkRecoveryPortion(a, b);
    if (options.iceProbe) await iceProbePortion(a);
    if (options.swLogPrivacy) await swLogPrivacyPortion(b);
    console.log(`PASS: browser loopback smoke (${((Date.now() - started) / 1000).toFixed(1)} s)`);
} catch (error) {
    console.error(`FAIL during ${phase}:`, error);
    process.exitCode = 1;
    await stopMemory(false).catch(memoryError => console.error('FAIL writing browser memory evidence:', memoryError));
} finally {
    try {
        for (const cleanup of cleanups.reverse()) await cleanup();
    } finally {
        await rm(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
    }
}
