import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

// Run with Node 24, existing project dependencies and locally installed Chromium:
// node dev/checks/browser-loopback.mjs [--root <checkout>] [--browser <binary>] [--guard]
const options = { root: fileURLToPath(new URL('../..', import.meta.url)), browser: process.env.BROWSER_BIN, guard: false };
for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === '--guard') options.guard = true;
    else if ((arg === '--root' || arg === '--browser') && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) {
        options[arg.slice(2)] = process.argv[++i];
    } else throw new Error(`Unknown or incomplete option: ${arg}`);
}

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
    return () => {
        if (error) throw error;
        if (child.exitCode !== null || child.signalCode !== null) {
            throw new Error(`Process exited before test readiness: ${child.exitCode ?? child.signalCode}\n${output}`);
        }
        return output;
    };
}

async function localFetch(port, path) {
    return fetch(`http://${loopback}:${port}${path}`, { redirect: 'error', signal: AbortSignal.timeout(1000) });
}

async function startServer() {
    const reservation = createServer();
    const port = await listen(reservation);
    await new Promise((resolve, reject) => reservation.close(err => err ? reject(err) : resolve()));
    const rtcPath = join(work, 'rtc.json');
    await writeFile(rtcPath, JSON.stringify({ iceServers: [] }));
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
            for (const listener of events.get(reply.method) ?? []) listener(reply.params);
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
        async send(method, params = {}) {
            if (socket.readyState !== WebSocket.OPEN) throw new Error(`CDP is not open for ${method}`);
            const id = ++nextId;
            let timer;
            try {
                return await new Promise((resolve, reject) => {
                    paramsById.set(id, { method, resolve, reject });
                    timer = setTimeout(() => reject(new Error(`CDP timed out: ${method}`)), 5000);
                    socket.send(JSON.stringify({ id, method, params }));
                });
            } finally {
                clearTimeout(timer);
                paramsById.delete(id);
            }
        },
        async eval(expression) {
            const response = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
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

async function openBrowser(name, port, proxyPort, locale, guardToken) {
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
    const debuggerPort = await waitFor(`${name} CDP`, async () => {
        status();
        const endpoint = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(err => {
            if (err.code === 'ENOENT') return '';
            throw err;
        });
        return Number(endpoint.split(/\r?\n/, 1)[0]);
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
    const navigation = await cdp.send('Page.navigate', { url: `http://${loopback}:${port}/${guardToken ? '?init=pair' : ''}` });
    assert.equal(navigation.errorText, undefined);
    await waitFor(`${name} document`, () => cdp.eval(`location.port === '${port}' && document.readyState === 'complete'`));
    assert.deepEqual(await cdp.eval(`({ userAgent: navigator.userAgent, language: navigator.language })`), { userAgent, language: locale });
    return { cdp, name, requests, sockets, downloads, version: version.product };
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
    const { root } = await a.cdp.send('DOM.getDocument');
    const { nodeId } = await a.cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'x-peer input[type=file]' });
    assert(nodeId, 'Peer file input not found');
    await a.cdp.send('DOM.setFileInputFiles', { nodeId, files: [outgoing] });
    await waitFor('receiver accept request button', () => b.cdp.eval(visible('#receive-request-dialog[show] #accept-request:enabled')));
    await b.cdp.eval(`document.querySelector('#accept-request').click()`);
    await waitFor('receiver file dialog', () => b.cdp.eval(visible('#receive-file-dialog[show] #download-btn:enabled')));
    const received = await waitFor('downloaded file on disk', () => readFile(join(b.downloads, fileName)).catch(err => {
        if (err.code === 'ENOENT') return null;
        throw err;
    }));
    assert.equal(received.length, bytes.length);
    assert.equal(sha256(received), sha256(bytes));
    console.log(`PASS: accepted file transfer downloaded ${received.length} B, SHA-256 ${sha256(received)}`);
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

try {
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
    if (options.guard) await guardPortion(port, proxyPort);
    console.log(`PASS: browser loopback smoke (${((Date.now() - started) / 1000).toFixed(1)} s)`);
} catch (error) {
    console.error(`FAIL during ${phase}:`, error);
    process.exitCode = 1;
} finally {
    try {
        for (const cleanup of cleanups.reverse()) await cleanup();
    } finally {
        await rm(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
    }
}
