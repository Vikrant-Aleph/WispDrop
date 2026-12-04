import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createCipheriv, createHash } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, mkdtemp, open, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createInflateRaw } from 'node:zlib';

// Run with Node 24, existing project dependencies and locally installed Chromium:
// node dev/checks/browser-loopback.mjs [--root <checkout>] [--browser <binary>] [--guard] [--stream] [--integrity] [--resume]
const options = { root: fileURLToPath(new URL('../..', import.meta.url)), browser: process.env.BROWSER_BIN, guard: false, stream: false, integrity: false, resume: false };
for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === '--guard') options.guard = true;
    else if (arg === '--stream') options.stream = true;
    else if (arg === '--integrity') options.integrity = true;
    else if (arg === '--resume') options.resume = true;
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
    await sendFiles(a, b, [outgoing]);
    const path = await waitForDownload(b, name => name === fileName);
    const received = await readFile(path);
    assert.equal(received.length, bytes.length);
    assert.equal(sha256(received), sha256(bytes));
    console.log(`PASS: accepted file transfer downloaded ${received.length} B, SHA-256 ${sha256(received)}`);
}

const MiB = 1024 * 1024;
const streamTimeout = 90_000;
const acceptSelector = '#receive-request-dialog[show] #accept-request:enabled';
const downloadSelector = '#receive-file-dialog[show] #download-btn:enabled';

async function acceptByMouse(context) {
    const pos = await waitFor('clickable receive request button', () => context.cdp.eval(`(() => {
        const button = document.querySelector(${JSON.stringify(acceptSelector)});
        if (!button) return null;
        const { x, y, width, height } = button.getBoundingClientRect();
        const center = { x: x + width / 2, y: y + height / 2 };
        return button.contains(document.elementFromPoint(center.x, center.y)) ? center : null;
    })()`));
    await context.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...pos });
    await context.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...pos });
}

async function sendFiles(sender, receiver, files, { timeout = 15_000, waitForDialog = true } = {}) {
    const { root } = await sender.cdp.send('DOM.getDocument');
    const { nodeId } = await sender.cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'x-peer input[type=file]' });
    assert(nodeId, 'Peer file input not found');
    await sender.cdp.send('DOM.setFileInputFiles', { nodeId, files });
    await acceptByMouse(receiver);
    if (waitForDialog) await waitFor('receiver file dialog', () => receiver.cdp.eval(visible(downloadSelector)), timeout);
}

async function closeFileDialog(context) {
    await context.cdp.eval(`document.querySelector('#receive-file-dialog[show] [close]').click()`);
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

async function opfsSnapshot(context) {
    return context.cdp.eval(`(async () => {
        const files = [];
        async function scan(directory, path) {
            for await (const [name, handle] of directory.entries()) {
                const childPath = path + '/' + name;
                if (handle.kind === 'directory') await scan(handle, childPath);
                else files.push({ path: childPath, size: (await handle.getFile()).size });
            }
        }
        await scan(await navigator.storage.getDirectory(), '');
        return files;
    })()`);
}

const newOpfsFiles = (before, after) => after.filter(file => !before.some(old => old.path === file.path));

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

async function streamPortion(a, b) {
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
        await sendFiles(a, b, [fixture.path], { timeout: streamTimeout });
        const path = await waitForDownload(b, name => name === fixture.name, streamTimeout);
        const stored = newOpfsFiles(before, await opfsSnapshot(b));
        assert.deepEqual(stored.map(file => file.size), [size], 'Receiver must retain the expected real OPFS file');
        assert.deepEqual(await digestStream(createReadStream(path)), { size, hash: fixture.hash });
        assert.equal(await b.cdp.eval(`window.__unexpectedPickerCalls`), 0);
        console.log(`PASS: ${name} ${size / MiB} MiB OPFS disk file and download; SHA-256 ${fixture.hash}`);
        await closeFileDialog(b);
    }

    phase = 'stream large multi-file native ZIP download';
    const parts = await Promise.all([26, 25].map(size => generateFixture(`wispdrop-zip-${size}MiB.bin`, size * MiB)));
    const beforeZip = await opfsSnapshot(b);
    await sendFiles(a, b, parts.map(file => file.path), { timeout: streamTimeout });
    const zipPath = await waitForDownload(b, name => name.endsWith('.zip'), streamTimeout);
    const zipOutput = await digestStream(createReadStream(zipPath));
    const stored = newOpfsFiles(beforeZip, await opfsSnapshot(b));
    assert(stored.some(file => file.size === zipOutput.size), 'ZIP download must have a real OPFS-backed output');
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
    const probe = window.__resumeProbe = { frames: [], notices: [], binaryBytes: 0, pauseAt: Infinity, paused: false };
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

async function resumePortion(a, b) {
    phase = 'resume prepare a 500 MiB fixture and midpoint pause';
    if (await b.cdp.eval(`!!document.querySelector('#receive-file-dialog[show]')`)) await closeFileDialog(b);
    const fixture = await generateFixture('wispdrop-resume-500MiB.bin', 500 * MiB);
    const pauseAt = fixture.size / 2;
    const resumeVersion = 'opfs-resume-v1';
    const readCheckpoints = () => b.cdp.eval(`(${readResumeCheckpoints})()`);
    const sample = context => context.cdp.eval(`(() => {
        const { binaryBytes, frames, notices, paused } = window.__resumeProbe;
        return { binaryBytes, frames, notices, paused };
    })()`);
    const oneFrame = (stream, type, filter = () => true) => {
        const matches = stream.frames.filter(frame => frame.type === type && filter(frame));
        assert.equal(matches.length, 1, `Expected one ${type} control frame`);
        return matches[0];
    };
    await a.cdp.eval(`(${installResumeProbe})(false)`);
    await b.cdp.eval(`(${installResumeProbe})(true)`);
    await b.cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${installResumeProbe})(true)` });
    const beforeDownloads = await readdir(b.downloads);
    assert.deepEqual(await readCheckpoints(), []);
    await a.cdp.eval(`(() => {
        const peer = Object.values(pairDrop.peers.peers).find(candidate => candidate._channel?.readyState === 'open');
        const probe = window.__resumeProbe;
        probe.initialChannel = peer._channel;
        probe.pauseAt = ${pauseAt};
        const waitForBuffer = peer._waitForFileBuffer;
        // Pause before the next synthetic fixture read, not by dropping frames.
        // Abort with the transfer when the receiving tab closes its live channel.
        peer._waitForFileBuffer = function (bytes, state) {
            if (probe.binaryBytes < probe.pauseAt) return Reflect.apply(waitForBuffer, this, arguments);
            probe.paused = true;
            const signal = state.controller.signal;
            if (signal.aborted) return Promise.reject(signal.reason);
            return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
        };
    })()`);

    phase = 'resume initial transfer and real durable midpoint';
    await sendFiles(a, b, [fixture.path], { waitForDialog: false });
    await waitFor('sender to pause at the midpoint of real RTC bytes', async () => (await sample(a)).paused, streamTimeout);
    const first = await sample(a);
    const initialReceive = await sample(b);
    assert.equal(oneFrame(first, 'request').resume, resumeVersion);
    assert.equal(oneFrame(initialReceive, 'files-transfer-response', frame => frame.accepted).resume, resumeVersion);
    const firstOffer = oneFrame(first, 'file-offer');
    const firstAccept = oneFrame(initialReceive, 'file-accept');
    assert.equal(firstAccept.fileId, firstOffer.fileId);
    assert.equal(firstAccept.offset, 0);
    assert.match(firstOffer.fileFingerprint, /^[0-9a-f]{64}$/);
    assert(first.binaryBytes >= pauseAt && first.binaryBytes <= pauseAt + 65_536, 'First RTC attempt must actually stop near halfway');
    const midpoint = await waitFor('an IndexedDB checkpoint near the halfway interruption', async () => {
        const records = await readCheckpoints();
        return records.find(record => record.fingerprint === firstOffer.fileFingerprint && record.offset >= fixture.size * 0.45);
    }, streamTimeout);
    assert.equal(midpoint.size, fixture.size);
    assert(midpoint.offset <= first.binaryBytes);

    phase = 'resume receiver reload and persisted OPFS checkpoint';
    await b.cdp.eval('void (window.__resumeBeforeReload = true)');
    b.cdp.on('Page.javascriptDialogOpening', event => {
        if (event.type === 'beforeunload') void b.cdp.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    });
    await b.cdp.send('Page.reload');
    await waitFor('receiver page to reload, reconnect and recover a fresh RTC channel', () => b.cdp.eval(`(() => {
        if (window.__resumeBeforeReload || !window.__resumeProbe || typeof pairDrop === 'undefined') return false;
        return !!navigator.serviceWorker.controller && Object.values(pairDrop.peers?.peers ?? {}).some(peer => peer._channel?.readyState === 'open');
    })()`).catch(error => {
        if (/context (was destroyed|with specified id)/i.test(error.message)) return false;
        throw error;
    }), streamTimeout);
    await waitFor('sender to reconnect with a fresh RTC channel and no old in-flight transfer', () => a.cdp.eval(`
        Object.values(pairDrop.peers.peers).some(peer => !peer._fileTransfer && peer._channel?.readyState === 'open' &&
            peer._channel !== window.__resumeProbe.initialChannel)`), streamTimeout);
    const recordsAfterReload = await readCheckpoints();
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
    console.log(`PASS: receiver reload retained OPFS ${partial.size} B and IDB checkpoint ${saved.offset} B / ${fixture.size} B; first RTC attempt sent ${first.binaryBytes} B`);

    phase = 'resume positive offset, actual RTC tail, verified download';
    await a.cdp.eval(`void Object.assign(window.__resumeProbe, { frames: [], binaryBytes: 0, pauseAt: Infinity, paused: false })`);
    await sendFiles(a, b, [fixture.path], { timeout: streamTimeout });
    const downloaded = await waitForDownload(b, name => name === fixture.name, streamTimeout);
    await waitFor('resumed sender completion acknowledgement', () => a.cdp.eval(`Object.values(pairDrop.peers.peers).every(peer => !peer._fileTransfer)`));
    const second = await sample(a);
    const resumedReceiver = await sample(b);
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
    assert.deepEqual(await readCheckpoints(), [], 'Completed download must not leave a resumable IDB checkpoint');
    assert.equal((await opfsSnapshot(b)).find(file => file.path === partialPath)?.size, fixture.size,
        'Completed OPFS backing must remain while its download dialog can retry');
    console.log(`PASS: accepted offset ${saved.offset} B; actual RTC retry tail ${second.binaryBytes} B; downloaded ${fixture.size} B SHA-256 ${fixture.hash}; IDB checkpoint cleared`);

    phase = 'resume OPFS download backing lease cleanup';
    await closeFileDialog(b);
    await waitFor('completed OPFS backing cleanup after the download lease', async () =>
        !(await opfsSnapshot(b)).some(file => file.path === partialPath), 75_000);
    console.log('PASS: completed OPFS backing removed after the download lease');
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
    if (options.stream) await streamPortion(a, b);
    if (options.integrity) await integrityPortion(a, b);
    if (options.resume) await resumePortion(a, b);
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
