import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createCipheriv, createHash } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, mkdtemp, open, readFile, readdir, realpath, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createInflateRaw } from 'node:zlib';

// Run with Node 24, existing project dependencies and locally installed Chromium:
// node dev/checks/browser-loopback.mjs [--root <checkout>] [--browser <binary>] [--guard] [--stream] [--integrity] [--resume] [--resume-review] [--download-lifecycle] [--download-fallback] [--network-recovery] [--ice-probe] [--sw-log-privacy]
// Add --resume --memory <output.json> [--memory-size <MiB>] to sample the resumable OPFS transfer.
// Add --ui for responsive UI assertions. Add --ui-screenshots to retain evidence in a new system temp directory.
// Use --root <pre-UI checkout> --ui-baseline --ui-screenshots for comparable screenshots without candidate-only assertions.
// --ui also samples the radar decoration per rendered frame from navigation to the first
// interactive screen (T-0012 item 1) and measures its layout/style cost through CDP
// (T-0012 item 2). Both are desktop headless Chromium measurements, not phone ones.
const checkout = fileURLToPath(new URL('../..', import.meta.url));
const options = { root: checkout, browser: process.env.BROWSER_BIN };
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
    else if (arg === '--ui') options.ui = true;
    else if (arg === '--ui-baseline') options.uiBaseline = true;
    else if (arg === '--ui-screenshots') options.uiScreenshots = true;
    else if (['--root', '--browser', '--memory', '--memory-size'].includes(arg) && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) {
        options[arg.slice(2)] = process.argv[++i];
    } else throw new Error(`Unknown or incomplete option: ${arg}`);
}
assert(!options.memory || options.resume, '--memory requires --resume');
assert(!options.uiBaseline || (!options.ui && options.uiScreenshots), '--ui-baseline requires --ui-screenshots instead of --ui');
assert(!options.uiScreenshots || options.ui || options.uiBaseline, '--ui-screenshots requires --ui or --ui-baseline');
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
let uiScreenshots;
// Filled by the isolated empty-state phase: the same 390px window must stay
// concentric when the first real peer arrives, and the reduced-motion ring set
// must not change with peers (it is decoration, not discovery state).
let radarPeerBaseline = null;
let radarStillSignature = null;
let radarBootFrameReport = null;
// T-0012 item 1: the visual contract for every rendered frame, not only for the
// settled state. The settle-based assertions below keep their own, tighter
// final-state thresholds; this constant is added and never replaces them.
const RADAR_FRAME_TOLERANCE = 2;
// T-0012 item 2: how much layout/style work the decoration may still cause per
// second of an otherwise idle page in this headless desktop Chromium. The counters
// are CDP Performance.getMetrics (LayoutCount, RecalcStyleCount). A compositor-only
// animation leaves these near zero; animating a layout property drives them at
// roughly the frame rate. Neither number is a phone measurement.
const RADAR_LAYOUT_BUDGET_PER_SECOND = 5;
const RADAR_STYLE_BUDGET_PER_SECOND = 10;

async function createUiEvidenceDirectory() {
    const temp = await realpath(tmpdir());
    for (const path of new Set([checkout, root, process.cwd()])) {
        const fromCheckout = relative(await realpath(path), temp);
        assert(fromCheckout === '..' || fromCheckout.startsWith(`..${sep}`) || isAbsolute(fromCheckout),
            `UI evidence requires system temp outside ${path}`);
    }
    return mkdtemp(join(temp, 'wispdrop-ui-evidence-'));
}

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

// Injected before the document exists (alongside observePage): T-0012 item 1 records
// the real rendered centre of .radar-core and of all eight .radar-ripple rings on
// every animation frame, from the first document state to the first interactive
// screen. Only getBoundingClientRect is read; nothing writes the product anchor,
// forces a layout or sleeps, so a sample cannot "fix" what it measures.
function observeRadarFrames() {
    const probe = window.__radarFrames = {
        initial: null, boot: null, finish: null, end: false, frames: [], milestones: [], errors: [],
        console: { loaded: false, translated: false, deferred: false, hydrated: false },
    };
    const milestones = [
        ['Initial translation successful.', 'translated'],
        ['Load deferred assets...', 'deferred'],
        ['UI hydrated.', 'hydrated'],
    ];
    const log = console.log;
    console.log = function (...args) {
        probe.console.loaded = true;
        const text = String(args[0] ?? '');
        for (const [needle, key] of milestones) if (text.includes(needle)) probe.console[key] = true;
        return Reflect.apply(log, this, args);
    };
    const centre = element => {
        const rect = element.getBoundingClientRect();
        return rect.width || rect.height ? [rect.left + rect.width / 2, rect.top + rect.height / 2] : null;
    };
    const anchor = () => {
        const style = document.documentElement?.style;
        return style
            ? [style.getPropertyValue('--radar-halo-x').trim(), style.getPropertyValue('--radar-halo-y').trim()]
            : ['', ''];
    };
    const read = () => {
        const radar = document.querySelector('.radar');
        const core = document.querySelector('.radar-core');
        const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
        const radarStyle = radar ? getComputedStyle(radar) : null;
        // A frame is user-visible only when the decoration layer itself is painted
        // and the ring is not concealed by the "anchor not measured yet" gate.
        const layerVisible = !!radarStyle && Number(radarStyle.opacity) > 0.01 && radarStyle.visibility !== 'hidden'
            && radarStyle.display !== 'none';
        const ringVisible = rings.length ? getComputedStyle(rings[0]).visibility !== 'hidden' : false;
        return {
            t: performance.now(),
            core: core ? centre(core) : null,
            rings: rings.map(centre),
            anchor: anchor(),
            viewport: [innerWidth, innerHeight],
            peers: document.querySelectorAll('x-peer').length,
            visible: layerVisible && ringVisible,
            haloReady: !!radar?.hasAttribute('data-halo-ready'),
            hidden: document.visibilityState !== 'visible',
        };
    };
    // The product's own "first screen is up" signal: load fired and the shell has
    // already removed its opacity-0 gate from both #center and the radar.
    const fading = () => !!document.querySelector('#center.opacity-0') || !!document.querySelector('.radar.opacity-0');
    const complete = () => document.readyState === 'complete' && !fading();
    const begin = () => {
        if (probe.initial) return;
        probe.initial = { ...read(), stage: 'initial' };
        probe.timing = { begunAt: probe.initial.t, ticks: 0, lastTick: probe.initial.t, gaps: [] };
        const deadline = performance.now() + 45_000;
        let budget = 1800;
        const tick = () => {
            if (probe.end || budget-- < 0 || performance.now() > deadline) return;
            try {
                const sample = { ...read(), stage: 'frame' };
                probe.frames.push(sample);
                probe.timing.ticks = probe.frames.length;
                probe.timing.gaps.push(Math.round(sample.t - probe.timing.lastTick));
                probe.timing.lastTick = sample.t;
                probe.timing.hidden = probe.timing.hidden || document.visibilityState !== 'visible';
                if (!probe.boot && complete()) probe.boot = { ...sample, stage: 'boot' };
            } catch (error) {
                // A sample must never silently stop the chain: a dead probe would look
                // like "no frames" instead of "the probe broke".
                probe.errors.push(`frame ${probe.frames.length}: ${error?.message ?? error}`);
                return;
            }
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    };
    // Start at document_start, not at DOMContentLoaded: the frames that matter most
    // are the ones before the parser reaches the radar, and they only exist in the
    // first paint. read() tolerates a missing <html>/<body>.
    begin();
    window.addEventListener('load', () => probe.milestones.push({ at: 'load', ...read() }), { once: true });
    window.addEventListener('error', event => probe.errors.push(`${event.message} @${event.filename}:${event.lineno}`));
    window.addEventListener('unhandledrejection', event => probe.errors.push(String(event.reason?.message ?? event.reason)));
    const reach = selector => {
        const element = document.querySelector(selector);
        if (!element) return { missing: selector };
        element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        const rect = element.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const hit = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
        return { reachable: !!hit && (hit === element || element.contains(hit)) };
    };
    window.__radarFramesFinish = () => {
        if (!probe.end) {
            const sample = { ...read(), stage: 'finish' };
            sample.reach = { displayName: reach('#display-name'), pair: reach('#pair-device') };
            sample.coreVisible = !!document.querySelector('.radar-core')?.checkVisibility({ opacityProperty: true, visibilityProperty: true });
            scrollTo({ top: 0, behavior: 'instant' });
            probe.finish = sample;
            probe.frames.push(sample);
            probe.end = true;
        }
        return probe;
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
            // Windows can briefly lock DevToolsActivePort while Chromium creates it.
            if (err.code === 'ENOENT' || (process.platform === 'win32' && err.code === 'EBUSY')) return '';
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
    // Installed before the navigation below, so the first document frame is sampled.
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${observeRadarFrames})()` });
    const navigation = await cdp.send('Page.navigate', { url: `http://${loopback}:${port}${path}` });
    assert.equal(navigation.errorText, undefined);
    await waitFor(`${name} document`, () => cdp.eval(`location.port === '${port}' && document.readyState === 'complete'`));
    assert.deepEqual(await cdp.eval(`({ userAgent: navigator.userAgent, language: navigator.language })`), { userAgent, language: locale });
    const browserDebugger = `ws://${loopback}:${debuggerPort}${debuggerPath}`;
    return { cdp, browserDebugger, name, requests, sockets, downloads, version: version.product, pid: status.pid,
        pageUrl: `http://${loopback}:${port}${path}` };
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const visible = selector => `document.querySelector(${JSON.stringify(selector)})?.checkVisibility({ opacityProperty: true, visibilityProperty: true })`;
const configRequests = context => context.requests.filter(url => new URL(url).pathname === '/config');
const uiEnabled = options.ui || options.uiBaseline;
const uiWidths = [320, 375, 390, 768, 1024, 1280, 1440, 1920];
const uiEvidenceWidths = [390, 1440];
const uiLocales = ['en', 'zh-CN', 'ar'];
const uiThemes = ['light', 'dark'];
const uiLanguages = '#language-select-dialog';

async function uiViewport(context, width = 0) {
    if (!width) return context.cdp.send('Emulation.clearDeviceMetricsOverride');
    const height = width === 320 ? 640 : width <= 390 ? 800 : width === 1920 ? 1080 : 900;
    // These are CSS viewport checks, not mobile OS/UA, touch, safe-area or real-device tests.
    await context.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await waitFor(`CSS viewport ${width} × ${height}`, () => context.cdp.eval(`innerWidth === ${width} && innerHeight === ${height}`));
    // Let the compositor present the resized hit-test surface before sending mouse input.
    await context.cdp.eval(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
}

// Bounded settle: poll the REAL rendered geometry inside the page with
// requestAnimationFrame instead of guessing a sleep. Both the rings (fixed) and
// the core are read through getBoundingClientRect, so a CSS-only change that
// leaves the anchor custom property in place cannot pass. The wait is capped in
// frames and wall-clock, so a genuinely stale anchor still fails fast.
async function uiRadarSettle(context, description, { maxFrames = 120, maxMs = 2500, tolerance = 1 } = {}) {
    return context.cdp.eval(`(async () => {
        const read = () => {
            const core = document.querySelector('.radar-core');
            const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
            if (!core) return { missing: true };
            const centre = element => {
                const box = element.getBoundingClientRect();
                return [box.left + box.width / 2, box.top + box.height / 2];
            };
            const root = document.documentElement;
            const coreCentre = centre(core);
            return {
                viewport: [innerWidth, innerHeight],
                core: coreCentre,
                rings: rings.map(ring => {
                    const box = ring.getBoundingClientRect();
                    return { centre: centre(ring), width: box.width, height: box.height };
                }),
                halo: [root.style.getPropertyValue('--radar-halo-x').trim(), root.style.getPropertyValue('--radar-halo-y').trim()],
                scroll: [Math.round(scrollX), Math.round(scrollY)],
            };
        };
        const offsets = sample => sample.rings.map(({ centre }) =>
            Math.max(Math.abs(centre[0] - sample.core[0]), Math.abs(centre[1] - sample.core[1])));
        const started = performance.now();
        const samples = [];
        let sample = read();
        let stable = 0;
        for (let frame = 0; frame < ${maxFrames}; frame++) {
            samples.push(sample);
            const worst = Math.max(...offsets(sample));
            if (worst <= ${tolerance}) stable += 1;
            else stable = 0;
            if (stable >= 4) return { settled: true, frames: frame, waitedMs: Math.round(performance.now() - started),
                tolerance: worst, sample };
            if (performance.now() - started > ${maxMs}) break;
            await new Promise(resolve => requestAnimationFrame(resolve));
            sample = read();
        }
        const worst = Math.max(...offsets(sample));
        return { settled: false, frames: samples.length, waitedMs: Math.round(performance.now() - started),
            tolerance: worst, sample, first: samples[0], lastFrames: samples.slice(-3), description: ${JSON.stringify(description)} };
    })()`);
}

// Actual rendered concentricity of every ring against the visible core, not the
// wrapper box and not the anchor variables. This is the contract a peer arriving,
// a locale change, a webfont swap or a footer reflow must not break.
function assertRadarConcentric(settle, label, { rings = 8 } = {}) {
    assert.equal(settle.settled, true,
        `${label}: rings must stay concentric with the core (${JSON.stringify({
            worst: settle.tolerance, frames: settle.frames, waitedMs: settle.waitedMs,
            core: settle.sample?.core, rings: settle.sample?.rings,
        })})`);
    assert.equal(settle.sample.rings.length, rings, `${label}: expected the eight decorative rings`);
    const haloX = Number.parseFloat(settle.sample.halo[0]);
    const haloY = Number.parseFloat(settle.sample.halo[1]);
    assert.ok(Math.abs(haloX - settle.sample.core[0]) <= 2 && Math.abs(haloY - settle.sample.core[1]) <= 2,
        `${label}: the written anchor must match the real core centre (${JSON.stringify(settle.sample.halo)} vs ${JSON.stringify(settle.sample.core)})`);
    for (const [index, ring] of settle.sample.rings.entries()) {
        assert(Number.isFinite(ring.width) && ring.width > 0 && Number.isFinite(ring.height) && ring.height > 0,
            `${label}: ring ${index + 1} must have a rendered box (${JSON.stringify(ring)})`);
    }
}

// Real CSSAnimation progress, sampled twice across wall-clock time. A still frame,
// a paused animation or a decoration replaced by an interval would not advance.
async function uiRadarMotion(context, label, { waitMs = 320 } = {}) {
    return context.cdp.eval(`(async () => {
        const read = () => {
            const animations = document.getAnimations().filter(animation => animation.animationName === 'radar-ripple');
            const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
            const width = ring => ring.getBoundingClientRect().width;
            return {
                at: performance.now(),
                animations: animations.map(animation => ({
                    state: animation.playState,
                    time: animation.currentTime,
                    progress: animation.effect?.getComputedTiming?.().progress ?? null,
                })),
                widths: rings.map(width),
                opacities: rings.map(ring => Number(getComputedStyle(ring).opacity)),
                paused: document.querySelector('.radar')?.hasAttribute('data-paused') ?? null,
                overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            };
        };
        const first = read();
        await new Promise(resolve => setTimeout(resolve, ${waitMs}));
        const second = read();
        return { first, second, elapsed: second.at - first.at, label: ${JSON.stringify(label)} };
    })()`);
}

function assertRadarMoving(motion, label, { rings = 8, cycle = 16_000 } = {}) {
    assert.equal(motion.first.paused, false, `${label}: nothing may pause the decoration`);
    assert.equal(motion.first.animations.length, rings, `${label}: expected ${rings} live CSSAnimations`);
    assert.equal(motion.second.animations.length, rings, `${label}: the animations must not be replaced mid-sample`);
    assert(motion.elapsed >= 150, `${label}: the samples must span real wall-clock time (${motion.elapsed} ms)`);
    for (const [index, animation] of motion.second.animations.entries()) {
        assert.equal(animation.state, 'running', `${label}: ring ${index + 1} must be running`);
        const delta = animation.time - motion.first.animations[index].time;
        assert(delta > motion.elapsed * 0.5 && delta < motion.elapsed * 3 + 100,
            `${label}: ring ${index + 1} progress must advance with wall-clock time (${delta} ms for ${motion.elapsed} ms)`);
    }
    // Uniform radial speed: every ring grows by the same amount in the same window,
    // and each pair stays one eighth of one cycle apart. A single frozen frame, or
    // rings moving at different speeds, would break one of these.
    const deltas = motion.second.widths.map((width, index) => width - motion.first.widths[index]);
    const moved = deltas.filter(delta => delta > 0.5);
    assert(moved.length >= rings - 1,
        `${label}: almost every ring must visibly grow (${JSON.stringify(deltas)})`);
    const sortedWidths = [...motion.second.widths].sort((a, b) => a - b);
    const gaps = sortedWidths.slice(1).map((width, index) => width - sortedWidths[index]);
    const smallest = Math.min(...gaps);
    const largest = Math.max(...gaps);
    assert(largest - smallest <= Math.max(4, largest * 0.06),
        `${label}: the eight rings must stay equally spaced while moving (${JSON.stringify(gaps)})`);
    assert.equal(motion.first.overflow, 0, `${label}: the moving rings must not create horizontal overflow`);
    // The largest gap is one eighth of the 97 % travel, ~ bandwidth of --radar-halo-size.
    assert(largest > 0, `${label}: the ring spacing must be positive`);
}

// Distance between the visible core centre and the worst ring centre of one sample.
// Null means the sample itself is unusable (no core or no rendered ring box).
function radarFrameDeviation(sample) {
    if (!Array.isArray(sample?.core) || !Array.isArray(sample.rings) || sample.rings.length !== 8) return null;
    let worst = 0;
    for (const ring of sample.rings) {
        if (!Array.isArray(ring)) return null;
        worst = Math.max(worst, Math.abs(ring[0] - sample.core[0]), Math.abs(ring[1] - sample.core[1]));
    }
    return worst;
}

function summarizeRadarFrames(run) {
    const samples = [];
    if (run?.initial) samples.push(run.initial);
    for (const frame of run?.frames ?? []) samples.push(frame);
    // The boot sample is the first frame where the shell was complete and faded in.
    // It is stored separately from the frame log, so it must be merged back in or
    // the first-screen assertion would never see it.
    if (run?.boot && !samples.includes(run.boot)) samples.push(run.boot);
    // A frame whose core or a ring still has no rendered box cannot be judged for
    // concentricity; it is counted and reported (unmeasurable), never treated as a pass.
    const mapped = samples.map(sample => ({
        stage: sample.stage,
        t: Math.round(sample.t ?? 0),
        core: sample.core,
        anchor: sample.anchor,
        viewport: sample.viewport,
        peers: sample.peers,
        visible: sample.visible !== false,
        haloReady: sample.haloReady,
        ringCount: Array.isArray(sample.rings) ? sample.rings.length : 0,
        reach: sample.reach,
        coreVisible: sample.coreVisible,
        deviation: radarFrameDeviation(sample),
    }));
    // The visual contract (AC-001) is about frames the user can actually see. A
    // sample taken while the layer is still concealed (shell fading in, or the
    // "anchor not measured yet" gate) is reported as gated, not as a pass.
    const visible = mapped.filter(sample => sample.visible);
    const gated = mapped.filter(sample => !sample.visible);
    const judged = visible.filter(sample => sample.deviation !== null);
    const unmeasurable = visible.length - judged.length;
    const deviations = judged.map(sample => sample.deviation);
    const broken = judged.filter(sample => sample.deviation > RADAR_FRAME_TOLERANCE || sample.ringCount !== 8);
    // A gated frame that was already positioned correctly is not a defect; a gated
    // frame is only interesting because it must not become a visible wrong frame.
    const firstVisible = visible[0] ?? null;
    return {
        samples: mapped.length,
        visible: visible.length,
        gated: gated.length,
        judged: judged.length,
        unmeasurable,
        firstVisible,
        frames: visible.filter(sample => sample.stage === 'frame' || sample.stage === 'finish').length,
        spanMs: mapped.length > 1 ? Math.round(mapped.at(-1).t - mapped[0].t) : 0,
        worst: deviations.length ? Math.max(...deviations) : null,
        worstSample: [...judged].sort((left, right) => right.deviation - left.deviation)[0] ?? null,
        broken,
        boot: judged.find(sample => sample.stage === 'boot') ?? null,
        finish: mapped.find(sample => sample.stage === 'finish') ?? null,
        milestones: run?.milestones ?? [],
        errors: run?.errors ?? [],
        console: run?.console ?? {},
    };
}

// Per-frame contract for the decoration once it is on screen. It deliberately
// reports the first offending frame and the boot frame, because the defect it
// guards against is "wrong first, corrected later": a final-state-only assertion
// cannot see that.
function assertRadarFrames(run, label, { requireBoot = true } = {}) {
    assert(run, `${label}: the per-frame radar probe must be installed before navigation`);
    const summary = summarizeRadarFrames(run);
    assert.deepEqual(summary.errors, [], `${label}: the page must not throw while the decoration is anchored (${JSON.stringify(summary.errors)})`);
    assert(summary.errors.length === 0,
        `${label}: the probe reported errors instead of sampling (${JSON.stringify(summary.errors)})`);
    // The number of frames is bounded by what the renderer actually produced: a boot
    // that blocks the main thread for 300 ms genuinely paints few frames. Coverage is
    // therefore asserted as "started before navigation, saw the interactive screen,
    // and judged every frame it got" -- the state-change windows below prove the probe
    // keeps sampling at full rate once the page is idle.
    assert(summary.samples >= 3,
        `${label}: only ${summary.samples} frame sample(s) were captured; the probe must see the boot frames `
        + `(${JSON.stringify({ frames: run?.frames?.length ?? 0, initial: !!run?.initial, boot: !!run?.boot,
            halted: run?.end, milestones: run?.milestones?.length ?? 0, errors: summary.errors,
            timing: run?.timing, visibility: run?.visibility ?? null })})`);
    assert(summary.judged >= 2,
        `${label}: only ${summary.judged} of ${summary.visible} visible frame(s) had a rendered core and eight rings; `
        + `the first-screen samples must be judgeable (${summary.unmeasurable} not yet laid out, ${summary.gated} gated)`);
    assert(summary.unmeasurable <= Math.max(2, Math.round(Math.max(1, summary.visible) * 0.25)),
        `${label}: ${summary.unmeasurable} of ${summary.visible} visible frame(s) had no rendered centre, which hides real drift`);
    // AC-001 in its strongest form: the very first frame the user can see must
    // already be concentric, because "wrong first, corrected later" is exactly the
    // defect. This is the assertion a final-state-only check cannot make.
    assert(summary.firstVisible, `${label}: no visible decoration frame was sampled`);
    assert(summary.firstVisible.deviation !== null && summary.firstVisible.deviation <= RADAR_FRAME_TOLERANCE,
        `${label}: the FIRST visible frame must already be concentric (${JSON.stringify(summary.firstVisible)})`);
    assert.equal(summary.firstVisible.ringCount, 8,
        `${label}: the first visible frame must already show all eight rings (${summary.firstVisible.ringCount})`);
    assert(summary.spanMs >= 30, `${label}: the samples must span real wall-clock time (${summary.spanMs} ms)`);
    assert.equal(summary.broken.length, 0,
        `${label}: every rendered frame must keep all eight rings on the .radar-core centre within ${RADAR_FRAME_TOLERANCE}px, `
        + `but ${summary.broken.length} of ${summary.samples} sample(s) missed it `
        + `(worst ${summary.worst?.toFixed(2)} px at ${summary.worstSample?.t} ms, `
        + `anchor ${JSON.stringify(summary.worstSample?.anchor)}, first offence ${JSON.stringify({
            t: summary.broken[0]?.t, stage: summary.broken[0]?.stage, deviation: summary.broken[0]?.deviation,
            rings: summary.broken[0]?.ringCount, anchor: summary.broken[0]?.anchor,
        })})`);
    if (requireBoot) {
        assert(summary.boot, `${label}: the probe never observed the first interactive screen (readyState complete + shell faded in)`);
        assert.equal(summary.boot.deviation !== null && summary.boot.deviation <= RADAR_FRAME_TOLERANCE, true,
            `${label}: the first interactive frame must already be concentric (${JSON.stringify(summary.boot)})`);
        const finish = summary.finish;
        assert(finish, `${label}: the probe must record one final sample`);
        assert.equal(finish.ringCount, 8, `${label}: eight rings must still exist at the first interactive screen`);
        assert.equal(finish.reach?.pair?.reachable, true,
            `${label}: the pairing control must be interactive at the first screen (${JSON.stringify(finish.reach)})`);
        assert.equal(finish.reach?.displayName?.reachable, true,
            `${label}: the display-name control must be interactive at the first screen (${JSON.stringify(finish.reach)})`);
        assert.equal(finish.coreVisible, true, `${label}: the core must be visible at the first interactive screen`);
    }
    return summary;
}

async function uiRadarBootFrames(context, label) {
    // A short tail past the interactive signal so the settled first screen is sampled
    // too. Frames after interactive must stay concentric, and a machine with a long
    // blocking boot task then still yields more than the bare minimum.
    await delay(250);
    const run = await context.cdp.eval('window.__radarFramesFinish ? window.__radarFramesFinish() : null');
    const summary = assertRadarFrames(run, label);
    radarBootFrameReport = summary;
    console.log(`PASS: ${label}: ${summary.samples} frame(s) sampled over ${summary.spanMs} ms from navigation to the first `
        + `interactive screen (${summary.visible} visible, ${summary.gated} gated, ${summary.unmeasurable} unmeasurable); `
        + `worst ring-to-core offset among visible frames ${summary.worst?.toFixed(2)} px `
        + `(${RADAR_FRAME_TOLERANCE} px allowed, ${summary.broken.length} offending); `
        + `first visible frame at ${summary.firstVisible?.t} ms was ${summary.firstVisible?.deviation?.toFixed(2)} px `
        + `(anchor ${JSON.stringify(summary.firstVisible?.anchor)}, halo-ready ${summary.firstVisible?.haloReady}); `
        + `boot frame at ${summary.boot?.t} ms was ${summary.boot?.deviation?.toFixed(2)} px; `
        + `console milestones ${JSON.stringify(summary.console)}`);
    return summary;
}

// A separate per-frame window for state changes that happen after the boot, such
// as the first real peer arriving or the last one leaving. Node-side actions (for
// example closing another profile) can happen while this window is open.
const radarFrameReader = `(() => {
    const centre = element => {
        const rect = element.getBoundingClientRect();
        return rect.width || rect.height ? [rect.left + rect.width / 2, rect.top + rect.height / 2] : null;
    };
    const root = document.documentElement;
    const core = document.querySelector('.radar-core');
    const radar = document.querySelector('.radar');
    const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
    const radarStyle = radar ? getComputedStyle(radar) : null;
    const layerVisible = !!radarStyle && Number(radarStyle.opacity) > 0.01 && radarStyle.visibility !== 'hidden'
        && radarStyle.display !== 'none';
    return {
        t: performance.now(),
        core: core ? centre(core) : null,
        rings: rings.map(centre),
        anchor: [root.style.getPropertyValue('--radar-halo-x').trim(), root.style.getPropertyValue('--radar-halo-y').trim()],
        peers: document.querySelectorAll('x-peer').length,
        visible: layerVisible && (rings.length ? getComputedStyle(rings[0]).visibility !== 'hidden' : false),
        haloReady: !!radar?.hasAttribute('data-halo-ready'),
        empty: !!document.querySelector('x-no-peers')?.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }),
    };
})()`;

async function uiRadarFrameWindowStart(context) {
    await context.cdp.eval(`(() => {
        const read = () => ${radarFrameReader};
        window.__radarWindow = { samples: [], stop: false };
        // Sample from the first real frame callback, never synchronously here: a read
        // taken in the same task as the caller cannot observe a rendering update, so it
        // is not a paintable frame and must not be judged as one.
        const tick = () => {
            if (window.__radarWindow.stop) return;
            window.__radarWindow.samples.push(read());
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    })()`);
}

async function uiRadarFrameWindowStop(context) {
    return context.cdp.eval(`(() => {
        window.__radarWindow.stop = true;
        window.__radarWindow.samples.push(${radarFrameReader});
        return window.__radarWindow.samples;
    })()`);
}

function assertRadarFrameWindow(samples, label, { transition } = {}) {
    assert(Array.isArray(samples) && samples.length >= 6,
        `${label}: the state-change window must sample real frames (${samples?.length ?? 0})`);
    const summary = summarizeRadarFrames({ frames: samples });
    assert(summary.visible >= 4,
        `${label}: the decoration must stay visible across the state change (${summary.visible} of ${summary.samples} frames)`);
    if (summary.broken.length) {
        // Report the offending frame with its neighbours: a one-frame miss right after
        // the DOM change means the anchor was rewritten a frame late, which is the
        // same "wrong first, corrected later" defect this task exists to remove.
        const firstIndex = summary.broken[0] ? samples.indexOf(samples.find(sample =>
            radarFrameDeviation(sample) === summary.broken[0].deviation)) : -1;
        const window = firstIndex >= 0 ? samples.slice(Math.max(0, firstIndex - 2), firstIndex + 3)
            .map(sample => ({ t: Math.round(sample.t), peers: sample.peers, dev: radarFrameDeviation(sample),
                core: sample.core, ring: sample.rings?.[0], anchor: sample.anchor, visible: sample.visible })) : null;
        console.log(`RADAR WINDOW FAIL ${label}: ${JSON.stringify(window)}`);
    }
    assert.equal(summary.broken.length, 0,
        `${label}: every visible frame of the state change must keep the rings on the core within ${RADAR_FRAME_TOLERANCE}px `
        + `(${summary.broken.length}/${summary.visible} visible frame(s) missed; worst ${summary.worst?.toFixed(2)} px `
        + `at ${summary.worstSample?.t} ms, anchor ${JSON.stringify(summary.worstSample?.anchor)})`);
    if (transition) {
        const before = samples.filter(sample => sample.peers === transition.before).length;
        const after = samples.filter(sample => sample.peers === transition.after).length;
        assert(before > 0 && after > 0,
            `${label}: the window must contain frames on both sides of the change (${JSON.stringify({
                before: transition.before, after: transition.after,
                peers: samples.map(sample => sample.peers),
            })})`);
    }
    return summary;
}

// CDP Performance.getMetrics is a per-target counter set; sampling it before and
// after a wall-clock window gives the main-thread layout/style work caused while
// the decoration animates. Every number here is measured, never assumed.
async function uiPerformanceWindow(cdp, { samples = 6, sampleMs = 170 } = {}) {
    const read = async () => {
        const { metrics } = await cdp.send('Performance.getMetrics');
        const value = name => metrics.find(metric => metric.name === name)?.value ?? null;
        return {
            at: value('Timestamp'), layout: value('LayoutCount'), style: value('RecalcStyleCount'),
            task: value('TaskDuration'), script: value('ScriptDuration'),
        };
    };
    const start = await read();
    const windows = [];
    let previous = start;
    for (let index = 0; index < samples; index++) {
        await delay(sampleMs);
        const next = await read();
        windows.push({
            ms: Math.round((next.at - previous.at) * 1000),
            layout: next.layout - previous.layout,
            style: next.style - previous.style,
            taskMs: Math.round((next.task - previous.task) * 1000),
            scriptMs: Math.round((next.script - previous.script) * 1000),
        });
        previous = next;
    }
    const elapsedMs = Math.max(1, (previous.at - start.at) * 1000);
    const layout = previous.layout - start.layout;
    const style = previous.style - start.style;
    return {
        elapsedMs: Math.round(elapsedMs), windows, layout, style,
        layoutPerSecond: layout / (elapsedMs / 1000),
        stylePerSecond: style / (elapsedMs / 1000),
    };
}

async function uiRadarLayoutCost(context) {
    phase = 'UI radar animation main-thread layout/style cost (CDP Performance.getMetrics)';
    const { cdp } = context;
    await cdp.send('Performance.enable');
    const running = await uiPerformanceWindow(cdp);
    // Canary: prove the counters can actually see layout work before trusting a
    // zero. A padding toggle plus a forced read lays the document out once per frame.
    await cdp.eval(`(() => {
        const body = document.body;
        const previous = body.style.paddingTop;
        window.__layoutCanary = { stop: false, previous };
        const tick = () => {
            if (window.__layoutCanary.stop) return;
            body.style.paddingTop = body.style.paddingTop === '1px' ? '0px' : '1px';
            void body.offsetHeight;
            requestAnimationFrame(tick);
        };
        tick();
    })()`);
    const canary = await uiPerformanceWindow(cdp, { samples: 4, sampleMs: 170 });
    await cdp.eval(`(() => {
        window.__layoutCanary.stop = true;
        document.body.style.paddingTop = window.__layoutCanary.previous || '';
        delete window.__layoutCanary;
    })()`);
    // Pause the product animations to separate "cost of the decoration" from
    // "cost of the rest of the idle page"; the same profile and viewport stay.
    const pausedCount = await cdp.eval(`(() => {
        const animations = document.getAnimations().filter(animation => animation.animationName === 'radar-ripple');
        for (const animation of animations) animation.pause();
        return animations.length;
    })()`);
    assert(pausedCount >= 8, `the layout-cost baseline must pause the eight real radar animations (${pausedCount})`);
    const paused = await uiPerformanceWindow(cdp);
    await uiRadarResume(context);
    const resumed = await uiPerformanceWindow(cdp);
    assert.equal(await cdp.eval(`document.getAnimations().filter(animation => animation.animationName === 'radar-ripple'
        && animation.playState === 'running').length`), 8, 'the layout-cost baseline must leave the eight waves running again');

    // The canary must move the counters, otherwise a zero below is not evidence.
    assert(canary.layoutPerSecond >= 20,
        `the layout counter must observe the forced-layout canary (${canary.layoutPerSecond.toFixed(1)} layouts/s)`);
    // Measured, reported, then gated: animating a box size drives a layout per
    // frame; a compositor-only animation does not. Desktop headless Chromium with
    // a 390 px CSS viewport is not a phone measurement.
    assert(running.layoutPerSecond <= RADAR_LAYOUT_BUDGET_PER_SECOND,
        `the decoration must not lay the page out every frame: ${running.layout.toFixed(0)} layout(s) in ${running.elapsedMs} ms `
        + `(${running.layoutPerSecond.toFixed(1)}/s, budget ${RADAR_LAYOUT_BUDGET_PER_SECOND}/s); windows ${JSON.stringify(running.windows)}`);
    assert(resumed.layoutPerSecond <= RADAR_LAYOUT_BUDGET_PER_SECOND,
        `the resumed decoration must stay inside the layout budget (${resumed.layoutPerSecond.toFixed(1)}/s, `
        + `budget ${RADAR_LAYOUT_BUDGET_PER_SECOND}/s); windows ${JSON.stringify(resumed.windows)}`);
    assert(running.stylePerSecond <= RADAR_STYLE_BUDGET_PER_SECOND,
        `the decoration must not recalculate style every frame: ${running.stylePerSecond.toFixed(1)}/s, `
        + `budget ${RADAR_STYLE_BUDGET_PER_SECOND}/s`);
    console.log(`PASS: radar animation cost in headless desktop Chromium at a 390x800 CSS viewport (NOT a phone): `
        + `running ${running.layout} layout(s)/${running.style} style recalc(s) in ${running.elapsedMs} ms `
        + `(${running.layoutPerSecond.toFixed(2)} layouts/s, ${running.stylePerSecond.toFixed(2)} style recalc/s); `
        + `frames paused baseline ${paused.layout} layout(s) in ${paused.elapsedMs} ms (${paused.layoutPerSecond.toFixed(2)}/s); `
        + `resumed ${resumed.layout}/${resumed.elapsedMs} ms (${resumed.layoutPerSecond.toFixed(2)}/s); `
        + `forced-layout canary ${canary.layout} layout(s) in ${canary.elapsedMs} ms (${canary.layoutPerSecond.toFixed(1)}/s); `
        + `windows ${JSON.stringify(running.windows)}`);
    return { running, paused, resumed, canary };
}

// Negative control for the frame window used at peer arrival/departure: prove it
// rejects a stale anchor instead of silently accepting whatever it samples. Only
// the product's own inline custom properties are touched and restored exactly.
async function uiRadarFrameWindowSelfCheck(context) {
    const health = await context.cdp.eval(`(() => {
        const root = document.documentElement;
        const box = document.querySelector('.radar-core').getBoundingClientRect();
        return {
            anchor: [root.style.getPropertyValue('--radar-halo-x'), root.style.getPropertyValue('--radar-halo-y')],
            centre: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)],
        };
    })()`);
    await uiRadarFrameWindowStart(context);
    await delay(260);
    const healthy = await uiRadarFrameWindowStop(context);
    const healthySummary = assertRadarFrameWindow(healthy, 'self-check: live anchor frame window');

    const stale = [health.centre[0] + 140, health.centre[1] + 90];
    await context.cdp.eval(`(() => {
        const root = document.documentElement;
        root.style.setProperty('--radar-halo-x', '${stale[0]}px');
        root.style.setProperty('--radar-halo-y', '${stale[1]}px');
    })()`);
    await uiRadarFrameWindowStart(context);
    await delay(260);
    const displaced = summarizeRadarFrames({ frames: await uiRadarFrameWindowStop(context) });
    assert(displaced.broken.length > 0,
        `the frame window must reject a stale anchor instead of passing (${JSON.stringify({ worst: displaced.worst, samples: displaced.samples })})`);

    await context.cdp.eval(`(() => {
        const root = document.documentElement;
        root.style.setProperty('--radar-halo-x', ${JSON.stringify(health.anchor[0])});
        root.style.setProperty('--radar-halo-y', ${JSON.stringify(health.anchor[1])});
    })()`);
    await uiRadarFrameWindowStart(context);
    await delay(260);
    const restored = await uiRadarFrameWindowStop(context);
    const restoredSummary = assertRadarFrameWindow(restored, 'self-check: restored anchor frame window');
    console.log(`PASS: frame-window self-check: live anchor all ${healthySummary.samples} frames within `
        + `${RADAR_FRAME_TOLERANCE}px; forced ${stale.join('/')} rejected in ${displaced.broken.length}/${displaced.samples} frame(s) `
        + `(worst ${displaced.worst?.toFixed(2)} px); restore ${health.anchor.join('/')} accepted again `
        + `(${restoredSummary.samples} frames, worst ${restoredSummary.worst?.toFixed(2)} px)`);
}

// A programmatic scroll is the one layout change the decoration reacts to through
// an event rather than a ResizeObserver. Characterise that lag explicitly so the
// state-change windows are not blamed for a pre-existing one-frame offset.
async function uiRadarScrollFrames(context, label) {
    // Scroll coverage itself is asserted where the document is really scrollable (the
    // 320px ten-card case). Here the probe only has to prove the page is quiescent
    // before the state-change window opens; when maxScroll is 0 it verifies nothing and
    // says so in the log instead of implying a scroll happened.
    const run = await context.cdp.eval(`(async () => {
        const read = () => {
            const root = document.documentElement;
            const box = document.querySelector('.radar-core').getBoundingClientRect();
            const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
            return {
                t: performance.now(), scrollY: Math.round(scrollY),
                core: [box.left + box.width / 2, box.top + box.height / 2],
                rings: rings.map(ring => {
                    const rect = ring.getBoundingClientRect();
                    return [rect.left + rect.width / 2, rect.top + rect.height / 2];
                }),
                anchor: [root.style.getPropertyValue('--radar-halo-x').trim(),
                    root.style.getPropertyValue('--radar-halo-y').trim()],
            };
        };
        const out = [];
        const maxScroll = document.documentElement.scrollHeight - innerHeight;
        // Read only from real frame callbacks. A read taken in the same task as
        // scrollTo() sees the new offset but not the event-driven anchor update, and no
        // rendering update can happen inside that task, so it is not a paintable frame.
        scrollTo({ top: Math.max(0, Math.round(maxScroll * 0.5)), behavior: 'instant' });
        for (let i = 0; i < 8; i++) {
            await new Promise(resolve => requestAnimationFrame(resolve));
            out.push(read());
        }
        return { samples: out, maxScroll, scrolled: Math.round(scrollY) };
    })()`);
    const summary = summarizeRadarFrames({ frames: run.samples.map(sample => ({ ...sample, visible: true, peers: 0 })) });
    console.log(`RADAR SCROLL ${label}: scrolled to ${run.scrolled}px of ${run.maxScroll}px; ${summary.samples} frame(s), `
        + `worst ${summary.worst?.toFixed(2)} px, ${summary.broken.length} offending; per-frame `
        + `${JSON.stringify(run.samples.map(sample => ({
            scrollY: sample.scrollY, dev: Math.round(radarFrameDeviation(sample) * 100) / 100, anchor: sample.anchor,
        })))}`);
    return summary;
}

// Bring the page to a settled visual state: fonts loaded, two frames presented,
// and every finite animation or CSS transition finished. Evidence screenshots and
// the performance sampling both need this, so it must not depend on whether
// screenshots are enabled: that coupling made the sampling observe a running
// toast/notice transition and fail only without --ui-screenshots (R-002).
async function uiWaitForQuiescence(context) {
    await context.cdp.eval(`(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const finite = document.getAnimations().filter(animation => animation.playState === 'running'
            && Number.isFinite(animation.effect.getComputedTiming().endTime));
        await Promise.race([Promise.allSettled(finite.map(animation => animation.finished)),
            new Promise(resolve => setTimeout(resolve, 800))]);
    })()`);
}

async function uiStill(context, name) {
    if (!uiScreenshots) return;
    await uiWaitForQuiescence(context);
    const { data } = await context.cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    await writeFile(join(uiScreenshots, `${name}.png`), Buffer.from(data, 'base64'), { flag: 'wx' });
}

// Side-by-side pre/post evidence for the T-0012 visual change. The comparison is
// only meaningful when both runs use the same profile generation, so the caller
// names the phase explicitly. It reports measured differences; it never decides
// that a difference is acceptable.
async function uiPhaseCapture(context, name, progress) {
    // One shared wall-clock instant for every ring, at the same phase in both runs.
    await context.cdp.eval(`(async () => {
        const animations = document.getAnimations().filter(animation => animation.animationName === 'radar-ripple');
        for (const animation of animations) {
            animation.pause();
            animation.currentTime = animation.effect.getComputedTiming().duration * ${progress};
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    })()`);
    try {
        const read = await context.cdp.eval(`(() => {
            const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
            const vmax = Math.max(innerWidth, innerHeight);
            return rings.map(ring => {
                const style = getComputedStyle(ring);
                const scale = Number(style.scale.split(' ')[0]) || 1;
                const box = ring.getBoundingClientRect();
                return {
                    opacity: Number(style.opacity),
                    diameter: Math.round(box.width * 100) / 100,
                    diameterFraction: Math.round((box.width / (0.92 * vmax)) * 1000) / 1000,
                    sourceBorder: parseFloat(style.borderTopWidth),
                    renderedStroke: Math.round(parseFloat(style.borderTopWidth) * scale * 1000) / 1000,
                };
            });
        })()`);
        if (uiScreenshots) {
            const { data } = await context.cdp.send('Page.captureScreenshot',
                { format: 'png', fromSurface: true, captureBeyondViewport: false });
            await writeFile(join(uiScreenshots, `${name}.png`), Buffer.from(data, 'base64'), { flag: 'wx' });
        }
        const run = options.uiBaseline ? 'baseline' : 'candidate';
        const border = [...new Set(read.map(ring => ring.sourceBorder))];
        const stroke = [Math.min(...read.map(ring => ring.renderedStroke)), Math.max(...read.map(ring => ring.renderedStroke))];
        console.log(`RADAR PHASE ${run} ${name} @${progress}: source border ${JSON.stringify(border)}, `
            + `rendered stroke ${stroke[0]}–${stroke[1]} px, `
            + `diameter fractions ${JSON.stringify(read.map(ring => ring.diameterFraction))}, `
            + `opacities ${JSON.stringify(read.map(ring => ring.opacity))}`);
        return read;
    } finally {
        await uiRadarResume(context);
    }
}

async function uiKey(context, key, vk, modifiers = 0) {
    const event = { key, code: key, windowsVirtualKeyCode: vk, modifiers };
    await context.cdp.send('Input.dispatchKeyEvent', key === 'Enter' ? { type: 'keyDown', text: '\r', ...event } : { type: 'rawKeyDown', ...event });
    await context.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
}

async function uiClick(context, selector) {
    await context.cdp.eval(`document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })`);
    await clickByMouse(context, selector);
}

async function uiClearToastForEvidence(context) {
    if (uiScreenshots) await context.cdp.eval(`document.querySelector('#toast[show] .icon-button')?.click()`);
}

async function uiOpenToolsIfNeeded(context, selector) {
    if (await context.cdp.eval(`(() => {
        const target = document.querySelector(${JSON.stringify(selector)});
        const expand = document.querySelector('#expand[aria-expanded="false"]');
        return !!(expand && expand.checkVisibility() && target?.closest('#site-options'));
    })()`)) await uiClick(context, '#expand');
}

async function uiCloseTools(context) {
    if (await context.cdp.eval(visible('#expand[aria-expanded="true"]'))) await uiClick(context, '#expand');
    await context.cdp.eval(`scrollTo({ top: 0, behavior: 'instant' })`);
}

async function uiTheme(context, theme, checkKeyboard = false) {
    const { cdp } = context;
    const button = `#theme-${theme}`;
    if (options.uiBaseline) {
        // The original hover-only menu could hide the action on narrow viewports.
        await cdp.eval(`document.querySelector('${button}').click()`);
    } else {
        const summary = '#theme-wrapper > summary';
        await uiOpenToolsIfNeeded(context, summary);
        // The compact menu is display:none until #expand flips it; focusing the summary in
        // that same frame is a no-op, so wait for it to be rendered first.
        await waitFor('theme summary rendered in the open tools menu', () => cdp.eval(
            `document.querySelector('${summary}').checkVisibility({ opacityProperty: true, visibilityProperty: true })`));
        if (checkKeyboard) {
            await waitFor('theme summary holds focus', () => cdp.eval(`(() => {
                const summary = document.querySelector('${summary}');
                summary.focus();
                return document.activeElement === summary;
            })()`));
            await uiKey(context, 'Enter', 13);
        } else {
            await uiClick(context, summary);
        }
        await waitFor('theme details opens', () => cdp.eval(`document.querySelector('details#theme-wrapper').open === true`));
        if (checkKeyboard) {
            await uiKey(context, 'Tab', 9);
            assert(await cdp.eval(`document.activeElement?.matches('#theme-wrapper button:focus-visible')`),
                'Tab from theme summary must visibly focus a theme action');
        }
        await uiClick(context, button);
        if (await cdp.eval(`document.querySelector('details#theme-wrapper').open`)) await uiClick(context, summary);
        await uiCloseTools(context);
        assert.equal(await cdp.eval(`document.documentElement.getAttribute('data-theme')`), theme === 'auto' ? null : theme);
        if (theme !== 'auto') assert.equal(await cdp.eval('getComputedStyle(document.documentElement).colorScheme'), theme);
    }
    assert.equal(await cdp.eval(`localStorage.getItem('theme')`), theme === 'auto' ? null : theme);
    if (theme !== 'auto' || options.ui) {
        await waitFor(`${theme} theme selection indicator`, () => cdp.eval(`document.querySelector('${button}').matches('.selected, [aria-pressed="true"]')`));
    }
}

async function uiLocale(context, locale, keepEvidence = false) {
    const { cdp } = context;
    if (options.uiBaseline) {
        await cdp.eval(`document.querySelector('#language-selector').click()`);
    } else {
        await uiOpenToolsIfNeeded(context, '#language-selector');
        await uiClick(context, '#language-selector');
    }
    await waitFor('language dialog open', () => cdp.eval(visible(`${uiLanguages}[show] x-paper`)));
    if (options.ui) assert.equal(await cdp.eval(`document.querySelectorAll('${uiLanguages} button.current, ${uiLanguages} button[aria-current="true"]').length`), 1,
        'one language choice must be visibly current');
    if (keepEvidence) {
        await uiModal(context, uiLanguages, 'single-390-en-dark-language', []);
        await uiKey(context, 'Escape', 27);
        await waitFor('Escape closes language dialog', () => cdp.eval(`!document.querySelector('${uiLanguages}[show]')`));
        if (options.ui) await uiClick(context, '#language-selector');
        else await cdp.eval(`document.querySelector('#language-selector').click()`);
    }
    const choice = locale ? `button[value="${locale}"]` : 'button:first-child';
    const target = `${uiLanguages} .language-buttons ${choice}`;
    if (options.uiBaseline) {
        await cdp.eval(`document.querySelector('${target}').click()`);
    } else {
        await cdp.eval(`document.querySelector('${target}').focus()`);
        assert(await cdp.eval(`document.activeElement.matches('${target}')`), 'language choice can receive focus');
        await uiKey(context, 'Enter', 13);
    }
    await waitFor(`language dialog closes after choosing ${locale || 'system'}`, () => cdp.eval(`!document.querySelector('${uiLanguages}[show]')
        && document.documentElement.lang === ${JSON.stringify(locale || 'en')}`));
    if (options.ui) await uiCloseTools(context);
}

async function uiHome(context, state, width, locale, theme, capture) {
    const { cdp } = context;
    const label = `${state}-${width}-${locale}-${theme}`;
    const observed = await cdp.eval(`(() => {
        const $ = selector => document.querySelector(selector);
        const root = document.documentElement;
        const box = element => element?.getBoundingClientRect().toJSON();
        const badge = $('#nat-type');
        const panel = $('footer .discovery-wrapper');
        const [caption, scopes] = panel.children;
        const visible = element => !!element?.checkVisibility({ opacityProperty: true, visibilityProperty: true });
        const boxes = Object.fromEntries(['#site-tools', '.hero', '.discovery-stage', '#display-name', 'x-peer', 'x-no-peers']
            .filter(selector => visible($(selector))).map(selector => [selector, box($(selector))]));
        const extraPeers = [...document.querySelectorAll('x-peer')].slice(1).map(box);
        const overflow = Math.max(root.scrollWidth, document.body.scrollWidth) - root.clientWidth;
        // A visibility:hidden native control can still contribute to scrollable overflow.
        const overflowing = overflow ? [...document.querySelectorAll('body *')].flatMap(element => {
            const { left, right } = box(element);
            return left < -1 || right > root.clientWidth + 1 ? [[element.localName, element.id || element.getAttribute('class'), left, right]] : [];
        }).slice(0, 12) : [];
        return { direction: getComputedStyle(root).direction, lang: root.lang, theme: localStorage.getItem('theme'), width: root.clientWidth,
            overflow, overflowing,
            badge: box(badge), panel: box(panel), inside: panel.contains(badge), boxes, extraPeers, peers: document.querySelectorAll('x-peer').length,
            empty: visible($('x-no-peers')), axis: box(caption).bottom <= box(scopes).top + 1 || box(scopes).bottom <= box(caption).top + 1 ? 'column' : 'row' };
    })()`);
    const peerCount = { empty: 0, single: 1, multi: 2 }[state];
    assert.equal(observed.peers, peerCount, label);
    assert.equal(observed.lang, locale, label);
    assert.equal(observed.direction, locale === 'ar' ? 'rtl' : 'ltr', label);
    assert.equal(observed.theme, theme, label);
    if (capture || (options.ui && observed.overflow)) await uiStill(context, label);
    if (options.ui) {
        const { badge, panel, boxes, direction } = observed;
        assert.equal(observed.overflow, 0, `${label}: horizontal document overflow; out-of-bounds boxes ${JSON.stringify(observed.overflowing)}`);
        assert.equal(observed.empty, !peerCount, `${label}: empty state must only appear without peers`);
        assert.equal(observed.inside, false, `${label}: NAT must be outside the discovery panel`);
        assert(direction === 'rtl' ? badge.left >= panel.right - 1 : badge.right <= panel.left + 1,
            `${label}: NAT badge must sit on the inline-start side of panel`);
        assert(Math.abs((badge.top + badge.bottom - panel.top - panel.bottom) / 2) <= 1,
            `${label}: NAT badge and discovery panel must share a midline`);
        for (const selector of ['#site-tools', '.hero', '.discovery-stage', '#display-name', peerCount ? 'x-peer' : 'x-no-peers']) {
            assert(boxes[selector], `${label}: ${selector} must be visible`);
        }
        const viewportBoxes = Object.entries({ ...boxes, '#nat-type': badge, '.discovery-wrapper': panel });
        for (const [index, peer] of observed.extraPeers.entries()) viewportBoxes.push([`peer ${index + 2}`, peer]);
        for (const [selector, rect] of viewportBoxes) {
            assert(rect.width > 0 && rect.left >= -1 && rect.right <= observed.width + 1,
                `${label}: ${selector} must fit the viewport horizontally (${rect.left}…${rect.right} of ${observed.width})`);
        }
    }
    return observed.axis;
}

async function uiModal(context, selector, evidence, actions) {
    const { cdp } = context;
    const paperSelector = `${selector}[show] x-paper`;
    await waitFor(`${selector} open`, () => cdp.eval(visible(paperSelector)));
    await uiStill(context, evidence);
    if (!options.ui) return;
    const invalid = await cdp.eval(`(() => {
        const paper = document.querySelector('${paperSelector}');
        const modal = paper.closest('x-dialog');
        const viewportWidth = document.documentElement.clientWidth;
        const box = paper.getBoundingClientRect();
        const issues = [];
        const header = paper.firstElementChild;
        const title = header?.querySelector(':scope > h2.dialog-title');
        const row = paper.lastElementChild;
        if (!header?.matches('.dialog-header') || !title || title.id !== paper.getAttribute('aria-labelledby')
            || getComputedStyle(title).textAlign !== 'center' || !parseFloat(getComputedStyle(header).borderBottomWidth)) {
            issues.push('missing centred, labelled, divided header');
        }
        if (!row?.matches('.dialog-actions') || !parseFloat(getComputedStyle(row).borderTopWidth)) {
            issues.push('missing divided action row');
        } else {
            // Verify the rendered inline end, not just the last node or an assumed LTR direction.
            const primary = row.querySelector('button.btn-primary:not([hidden])');
            if (primary) {
                const rtl = getComputedStyle(row).direction === 'rtl';
                const edge = rtl ? 'left' : 'right';
                if (Math.abs(row.getBoundingClientRect()[edge] - primary.getBoundingClientRect()[edge]) > 1) {
                    issues.push('the primary action must reach the logical inline end');
                }
            }
        }
        if (box.width <= 0 || box.left < -1 || box.right > viewportWidth + 1 || paper.scrollWidth > paper.clientWidth + 1
            || modal.scrollWidth > viewportWidth + 1 || document.documentElement.scrollWidth > viewportWidth + 1) issues.push('horizontal overflow');
        const inputs = [...paper.querySelectorAll('.input-key-container input')].map(input => input.getBoundingClientRect());
        if (inputs.some((input, i) => input.left < box.left - 1 || input.right > box.right + 1 || (i && input.left < inputs[i - 1].right - 1))) {
            issues.push('code fields must fit the dialog left-to-right');
        }
        const rects = [];
        for (const selector of ${JSON.stringify(actions)}) {
            const action = paper.querySelector(selector);
            if (!action?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) { issues.push(selector + ' hidden/missing'); continue; }
            action.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
            const rect = action.getBoundingClientRect();
            const relativeRect = { left: rect.left, right: rect.right, top: rect.top - paper.getBoundingClientRect().top, bottom: rect.bottom - paper.getBoundingClientRect().top };
            if (rect.left < box.left - 1 || rect.right > box.right + 1 || rect.top < -1 || rect.bottom > innerHeight + 1) issues.push(selector + ' outside the dialog or viewport');
            if (rects.some(other => relativeRect.left < other.right - 1 && relativeRect.right > other.left + 1
                && relativeRect.top < other.bottom - 1 && relativeRect.bottom > other.top + 1)) issues.push(selector + ' overlaps another action');
            if (!action.disabled && !action.contains(document.elementFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2))) {
                issues.push(selector + ' is covered or inert');
            }
            rects.push(relativeRect);
        }
        paper.closest('x-background').scrollTop = 0;
        return issues;
    })()`);
    assert.deepEqual(invalid, [], `${evidence}: ${invalid.join('; ')}`);
}

async function uiRadarKeyframes(context) {
    // Read the shipped @keyframes instead of trusting a duplicated fixture value.
    return context.cdp.eval(`(() => {
        const frames = [];
        for (const sheet of document.styleSheets) {
            let rules;
            try { rules = sheet.cssRules; } catch { continue; }
            for (const rule of rules) {
                if (rule.type !== CSSRule.KEYFRAMES_RULE || rule.name !== 'radar-ripple') continue;
                for (const frame of rule.cssRules) {
                    frames.push({ key: frame.keyText, inlineSize: frame.style.inlineSize, opacity: frame.style.opacity,
                        scale: frame.style.scale, width: frame.style.width, height: frame.style.height,
                        top: frame.style.top, left: frame.style.left, margin: frame.style.margin,
                        padding: frame.style.padding });
                }
            }
        }
        return frames;
    })()`);
}

async function uiRadarRead(context) {
    // Every wave reads its own RENDERED box. With the composited scale (T-0012
    // REQ-003) the computed width stays at 92vmax for all eight rings, so only the
    // rendered box shows the real diameter the viewer sees.
    return context.cdp.eval(`(() => {
        const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
        return {
            rings: rings.map(ring => {
                const style = getComputedStyle(ring);
                const box = ring.getBoundingClientRect();
                const scale = Number(style.scale.split(' ')[0]) || 1;
                return { opacity: Number(style.opacity), size: box.width, layout: parseFloat(style.width),
                    scale, stroke: parseFloat(style.borderTopWidth) * scale, rendered: box.width,
                    animation: style.animationName, delay: style.animationDelay, display: style.display };
            }),
            vmax: Math.max(innerWidth, innerHeight),
            haloSize: 0.92 * Math.max(innerWidth, innerHeight),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
    })()`);
}

async function uiRadarFreeze(context, progress) {
    // Pause the real CSSAnimation objects and seek every one of them to the same
    // wall-clock instant. The negative per-ring delays then expose five different
    // phases: with a shared document time, progress = (time - delay) / duration.
    // Copying one frame into all five rings would freeze them in the same phase,
    // which is exactly the defect this still has to rule out.
    const frozen = await context.cdp.eval(`(async () => {
        const animations = document.getAnimations().filter(animation => animation.animationName === 'radar-ripple');
        for (const animation of animations) {
            animation.pause();
            animation.currentTime = animation.effect.getComputedTiming().duration * ${progress};
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return { count: animations.length };
    })()`);
    if (frozen.count < 8) throw new Error(`Web Animations API exposed ${frozen.count} radar animations; expected the eight waves`);
    return uiRadarRead(context);
}

async function uiRadarResume(context) {
    await context.cdp.eval(`(() => {
        for (const animation of document.getAnimations()) {
            if (animation.animationName === 'radar-ripple') animation.play();
        }
    })()`);
}

// Negative control for the settle above: prove the guard really distinguishes a stale anchor from
// a correct one. Without this, runs that report "0 frames" carry no evidence that the retry path
// exists or that it can ever reject a mismatch. It only reads and restores the product's own inline
// custom properties; it never forces a resize, a sleep, or a relaxed tolerance.
async function uiRadarSettleSelfCheck(context) {
    const health = await context.cdp.eval(`(() => {
        const root = document.documentElement;
        const box = document.querySelector('.radar-core').getBoundingClientRect();
        return {
            halo: [root.style.getPropertyValue('--radar-halo-x'), root.style.getPropertyValue('--radar-halo-y')],
            centre: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)],
        };
    })()`);
    const settledBefore = await uiRadarSettle(context, 'self-check: healthy anchor');
    assert.equal(settledBefore.settled, true,
        `the settle guard must accept the live anchor (${JSON.stringify(settledBefore)})`);

    // Push the anchor far outside the ±2px tolerance at whatever viewport this profile uses.
    const stale = [health.centre[0] + 180, health.centre[1] + 120];
    await context.cdp.eval(`(() => {
        const root = document.documentElement;
        root.style.setProperty('--radar-halo-x', '${stale[0]}px');
        root.style.setProperty('--radar-halo-y', '${stale[1]}px');
    })()`);
    const settledStale = await uiRadarSettle(context, 'self-check: forced stale anchor');
    assert.equal(settledStale.settled, false,
        `the settle guard must reject a stale anchor instead of silently passing (${JSON.stringify(settledStale)})`);
    assert(settledStale.frames > 1,
        `a stale anchor must consume more than one probe before the guard reports failure (${JSON.stringify(settledStale)})`);
    assert(Array.isArray(settledStale.lastFrames) && settledStale.lastFrames.length >= 1,
        'a failed settle must keep the sampled frames for diagnosis');

    // Restore exactly what the product had, then confirm the guard accepts the live anchor again.
    await context.cdp.eval(`(() => {
        const root = document.documentElement;
        root.style.setProperty('--radar-halo-x', ${JSON.stringify(health.halo[0])});
        root.style.setProperty('--radar-halo-y', ${JSON.stringify(health.halo[1])});
    })()`);
    const settledAfter = await uiRadarSettle(context, 'self-check: restored anchor');
    assert.equal(settledAfter.settled, true,
        `restoring the product anchor must settle again (${JSON.stringify(settledAfter)})`);
    console.log(`PASS: R-013 settle self-check: live anchor accepted (${settledBefore.frames} frame(s)); `
        + `forced stale ${stale.join('/')} rejected after ${settledStale.frames} frame(s) with first/last samples kept; `
        + `restore ${health.halo.join('/')} accepted again`);
}

async function uiRadarPortion(context, width, theme) {
    const { cdp } = context;
    // Scroll first: the waves are position:fixed and the anchor is rewritten from the
    // core's viewport rect, so sampling before the scroll settles would compare two frames.
    await cdp.eval(`scrollTo({ top: 0, behavior: 'instant' })`);
    await cdp.eval(`document.fonts?.ready ? document.fonts.ready.then(() => true) : true`);
    // Then wait for the real reflow work (bounded, frame-driven). Keep what it saw so a
    // genuine mismatch can report the pre-settle geometry instead of only final numbers.
    const settle = await uiRadarSettle(context, `${width}-${theme} radar anchor`);
    assertRadarConcentric(settle, `${width}-${theme}`);
    const radar = await cdp.eval(`(() => {
        const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
        const element = document.querySelector('.radar');
        const hero = document.querySelector('.hero h1');
        const tools = document.querySelector('#site-tools');
        const box = element.getBoundingClientRect();
        const hit = target => {
            const targetBox = target.getBoundingClientRect();
            return target.contains(document.elementFromPoint(targetBox.left + targetBox.width / 2, targetBox.top + targetBox.height / 2));
        };
        const styles = rings.map(ring => getComputedStyle(ring));
        const token = getComputedStyle(document.documentElement).getPropertyValue('--radar-wave').trim();
        return {
            count: rings.length,
            ringElements: rings.every(ring => ring.localName === 'span' && ring.classList.contains('radar-ripple')),
            positions: [...new Set(styles.map(style => style.position))],
            pointerEvents: [...new Set(styles.map(style => style.pointerEvents))],
            zIndexes: [...new Set(styles.map(style => style.zIndex))],
            borderWidths: [...new Set(styles.map(style => style.borderTopWidth))],
            borderStyles: [...new Set(styles.map(style => style.borderTopStyle))],
            borderColors: [...new Set(styles.map(style => style.borderTopColor))],
            radiuses: [...new Set(styles.map(style => style.borderTopLeftRadius))],
            translates: [...new Set(styles.map(style => style.translate))],
            // The visual diameter comes from the rendered box, because the animated
            // scale (T-0012 REQ-003) shrinks the box without changing its layout
            // width. The pre-T-0012 baseline grows the layout box instead, so there
            // both numbers are equal; keeping both lets each branch assert its own
            // contract without weakening the other.
            renderedSizes: rings.map(ring => ring.getBoundingClientRect().width),
            sizes: styles.map(style => parseFloat(style.width)),
            layoutSizes: styles.map(style => parseFloat(style.width)),
            scales: styles.map(style => Number(style.scale.split(' ')[0])),
            borderRenderedPx: rings.map(ring => parseFloat(getComputedStyle(ring).borderTopWidth)
                * (Number(getComputedStyle(ring).scale.split(' ')[0]) || 1)),
            animations: styles.map(style => style.animationName),
            durations: [...new Set(styles.map(style => style.animationDuration))],
            iterations: [...new Set(styles.map(style => style.animationIterationCount))],
            timings: [...new Set(styles.map(style => style.animationTimingFunction))],
            delays: styles.map(style => style.animationDelay),
            // The decorative layer must show several rings mid-flight, not one frozen array.
            visibleRings: styles.filter(style => Number(style.opacity) > 0.05 && style.display !== 'none').length,
            radarPointer: getComputedStyle(element).pointerEvents,
            visible: element.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
            vmax: Math.max(innerWidth, innerHeight), width: innerWidth, height: innerHeight,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            heroHit: hit(hero), toolsHit: hit(tools),
            haloX: document.documentElement.style.getPropertyValue('--radar-halo-x').trim(),
            haloY: document.documentElement.style.getPropertyValue('--radar-halo-y').trim(),
            waveToken: token,
            scrollable: document.documentElement.scrollHeight - innerHeight,
            paused: element.hasAttribute('data-paused'),
        };
    })()`);
    const settleNote = settle.settled
        ? `rendered centres match after ${settle.frames} frame(s)/${settle.waitedMs} ms (worst ${settle.tolerance.toFixed(2)} px)`
        : `rendered centres diverged by ${settle?.tolerance ?? 'n/a'} px after ${settle?.frames ?? 0} frame(s)`;

    // Eight real elements, not a pseudo-element pair: the v1.11.5 train needs a ring
    // everywhere along the outward path so the flow reads as continuous.
    assert.equal(radar.count, 8, `${width}-${theme}: expected the eight decorative rings (${radar.count})`);
    assert.equal(radar.ringElements, true, `${width}-${theme}: every wave must be a .radar-ripple element`);
    assert.deepEqual(radar.positions, ['fixed'], `${width}-${theme}: the waves must stay viewport-fixed, not grow the document`);
    assert.deepEqual(radar.pointerEvents, ['none'], `${width}-${theme}: the waves must never take pointer events`);
    assert.deepEqual(radar.zIndexes, ['-1'], `${width}-${theme}: the decoration paints behind all content`);
    if (options.ui) {
        // T-0012 REQ-003 contract: the composited scale shrinks the stroke, so the
        // animated train carries a 4px source. The pre-T-0012 baseline keeps 2px.
        assert.deepEqual(radar.borderWidths, ['4px'],
            `${width}-${theme}: the animated train carries the 4px stroke that the scale shrinks (lead ruling B)`);
    } else {
        assert.deepEqual(radar.borderWidths, ['2px'], `${width}-${theme}: the waves must be clearly visible (2px)`);
    }
    assert.deepEqual(radar.borderStyles, ['solid']);
    assert.deepEqual(radar.radiuses, ['50%'], `${width}-${theme}: every wave is a true circle`);
    assert.deepEqual(radar.translates, ['-50% -50%'], `${width}-${theme}: every wave shares the radar centre`);
    assert.equal(radar.paused, false, `${width}-${theme}: the decoration must never be paused by peer/offline state`);
    assert(radar.visibleRings >= 6,
        `${width}-${theme}: the continuous train must keep most rings visible (${radar.visibleRings})`);
    assert.equal(radar.visible, true, `${width}-${theme}: the decorative radar must be visible in the empty state`);
    assert.equal(radar.radarPointer, 'none', `${width}-${theme}: the radar box must stay decorative`);

    // The stronger token is used by the shipped rules, not just declared in :root.
    const rgbOf = hex => {
        const value = hex.replace('#', '');
        return `rgb(${[0, 2, 4].map(index => parseInt(value.slice(index, index + 2), 16)).join(', ')})`;
    };
    assert.deepEqual(radar.borderColors, [rgbOf(radar.waveToken)],
        `${width}-${theme}: the waves must use --radar-wave (${radar.waveToken}), not the quiet --radar-line`);

    assert.equal(radar.overflow, 0, `${width}-${theme}: the full-screen waves must not create horizontal overflow`);
    // 92vmax is the outer diameter; the rendered box is the layout box times the
    // animated scale, which is the diameter a viewer actually sees.
    const haloSize = 0.92 * radar.vmax;
    assert(radar.renderedSizes.every(size => size >= haloSize * 0.03 * 0.9 && size <= haloSize * 1.05),
        `${width}-${theme}: the rings must stay between the newborn and full diameter (${JSON.stringify(radar.renderedSizes)} of ${haloSize})`);
    // Equal spacing at any instant: the eight rings are one eighth of the travel apart.
    const sortedSizes = [...radar.renderedSizes].sort((a, b) => a - b);
    const sizeGaps = sortedSizes.slice(1).map((size, index) => size - sortedSizes[index]);
    assert(Math.max(...sizeGaps) - Math.min(...sizeGaps) <= Math.max(6, haloSize * 0.02),
        `${width}-${theme}: the train must keep equal radial gaps (${JSON.stringify(sizeGaps)})`);
    assert(Math.min(...sizeGaps) > haloSize * 0.08,
        `${width}-${theme}: the gaps must be a real fraction of the travel (${JSON.stringify(sizeGaps)})`);
    if (options.ui) {
        // T-0012 REQ-003 only: the layout box stays at the full 92vmax diameter and
        // only the composited scale moves. The pre-T-0012 baseline grows the box
        // itself, so this invariant is asserted on the candidate only.
        assert(radar.layoutSizes.every(size => Math.abs(size - haloSize) <= 5),
            `${width}-${theme}: the ring layout box must stay at the 92vmax diameter (${JSON.stringify(radar.layoutSizes)} of ${haloSize})`);
        // The newborn ring is 3 % of the travel and sits entirely behind the opaque
        // core (fraction 0.039), so its sub-pixel stroke is not observable. The real
        // contract: every ring that can be seen (outside the core) keeps >= 0.5px.
        const strokes = radar.renderedSizes.map((size, index) => ({
            stroke: radar.borderRenderedPx[index],
            fraction: size / haloSize,
        }));
        const visible = strokes.filter(entry => entry.fraction >= 0.2);
        assert(visible.length >= 6, `${width}-${theme}: most rings must be outside the core (${JSON.stringify(strokes)})`);
        assert(visible.every(entry => entry.stroke >= 0.5),
            `${width}-${theme}: every on-screen ring must render a visible stroke (${JSON.stringify(visible)})`);
        console.log(`RADAR STROKE ${width}-${theme}: source ${JSON.stringify(radar.borderWidths)}, rendered `
            + `${JSON.stringify(strokes.map(entry => [Math.round(entry.fraction * 1000) / 1000, Math.round(entry.stroke * 1000) / 1000]))} `
            + `as [diameterFraction, strokePx]`);
    }
    // The custom properties fall back to left/top:50% (viewport centre) when the inline
    // properties are missing, e.g. a stale shell or a hydrate that never ran.
    assert.match(radar.haloX, /^-?\d+px$/, `${width}-${theme}: the radar halo x anchor must be written by the UI (${JSON.stringify(radar.haloX)})`);
    assert.match(radar.haloY, /^-?\d+px$/, `${width}-${theme}: the radar halo y anchor must be written by the UI (${JSON.stringify(radar.haloY)})`);

    if (radar.scrollable > 40) {
        // The anchor is rewritten on scroll; a stale scroll offset would show up here and only here.
        await cdp.eval(`scrollTo({ top: Math.min(400, Math.round((document.documentElement.scrollHeight - innerHeight) * 0.6)), behavior: 'instant' })`);
        const scrollSettle = await uiRadarSettle(context, `${width}-${theme} scrolled anchor`);
        assertRadarConcentric(scrollSettle, `${width}-${theme} scrolled`);
        const scrolled = await cdp.eval(`({
            scrollY,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        })`);
        assert(scrolled.scrollY > 0, `${width}-${theme}: the document must actually scroll for the anchor test (${JSON.stringify(scrolled)})`);
        assert.equal(scrolled.overflow, 0, `${width}-${theme}: scrolling must not introduce horizontal overflow`);
        await cdp.eval(`scrollTo({ top: 0, behavior: 'instant' })`);
        await uiRadarSettle(context, `${width}-${theme} anchor after scrolling back`);
    }
    assert.equal(radar.heroHit, true, `${width}-${theme}: the hero must stay hit-testable above the decorative waves`);
    assert.equal(radar.toolsHit, true, `${width}-${theme}: the header tools must stay hit-testable above the decorative waves`);

    // The waves must be real animations with real staggered phases, not a CSS substitute.
    assert.deepEqual(radar.animations, Array(8).fill('radar-ripple'),
        `${width}-${theme}: every wave must run the real radar-ripple animation (${JSON.stringify(radar.animations)})`);
    assert.deepEqual(radar.durations, ['16s'], `${width}-${theme}: the waves share one 16s cycle (${radar.durations})`);
    assert.deepEqual(radar.iterations, ['infinite'], `${width}-${theme}: the waves keep running`);
    assert.deepEqual(radar.timings, ['linear'],
        `${width}-${theme}: linear timing keeps a constant outward speed (${radar.timings})`);
    const delaySeconds = radar.delays.map(delay => Number.parseFloat(delay));
    assert.equal(new Set(delaySeconds).size, 8, `${width}-${theme}: every wave must start at a different phase (${radar.delays})`);
    assert(delaySeconds.every((delay, index) => index === 0 || Math.abs((delaySeconds[0] - delay) - index * 2) < 1e-9),
        `${width}-${theme}: the delays must be exactly one ring gap (2s of 16s) apart (${radar.delays})`);

    // The shipped keyframes animate the composited scale linearly with a single fade
    // slope (T-0012 REQ-003), so the train dims continuously and a frame costs no
    // layout. The endpoints keep the same newborn (3 %) and rim (100 %) diameters.
    const frames = await uiRadarKeyframes(context);
    const frame = key => frames.find(entry => entry.key === key);
    assert(frame('0%'), `${width}-${theme}: @keyframes radar-ripple must define a 0% frame`);
    assert(frame('100%'), `${width}-${theme}: @keyframes radar-ripple must define a 100% frame`);
    if (options.ui) {
        // T-0012 REQ-003 contract: the endpoints move the composited scale, so the
        // diameter a viewer sees is unchanged while no frame relayouts.
        assert.equal(Number(frame('0%').scale), 0.03,
            `${width}-${theme}: a newborn ring must start at 3 % and appear from behind the core (${frame('0%').scale})`);
        assert.equal(Number(frame('0%').opacity), 0.32, `${width}-${theme}: the newborn ring must be visible (${frame('0%').opacity})`);
        assert.equal(Number(frame('100%').scale), 1,
            `${width}-${theme}: the ring must reach the full 92vmax diameter (${frame('100%').scale})`);
        assert.equal(Number(frame('100%').opacity), 0, `${width}-${theme}: the ring must fade out at the rim`);
        // A layout property in the keyframes is the exact regression T-0012 removes:
        // eight 92vmax boxes would relayout and repaint on every frame.
        for (const entry of frames) {
            for (const property of ['inlineSize', 'width', 'height', 'top', 'left', 'margin', 'padding']) {
                assert(!entry[property], `${width}-${theme}: ${entry.key} must not animate ${property} (${JSON.stringify(entry)})`);
            }
        }
    } else {
        // The pre-T-0012 baseline grows its own layout box; this is the contract the
        // candidate is compared against, so it is asserted unchanged.
        assert.match(frame('0%').inlineSize.replace(/\s+/g, ''), /^calc\(var\(--radar-halo-size\)\*0?\.?0?3\)$/,
            `${width}-${theme}: a newborn ring must start inside the core (${frame('0%').inlineSize})`);
        assert.equal(Number(frame('0%').opacity), 0.32, `${width}-${theme}: the newborn ring must be visible (${frame('0%').opacity})`);
        assert.match(frame('100%').inlineSize.replace(/\s+/g, ''), /^var\(--radar-halo-size\)$/,
            `${width}-${theme}: the ring must reach the full 92vmax diameter (${frame('100%').inlineSize})`);
        assert.equal(Number(frame('100%').opacity), 0, `${width}-${theme}: the ring must fade out at the rim`);
    }
    assert.equal(frames.length, 2, `${width}-${theme}: exactly the two endpoint frames may ship (${JSON.stringify(frames)})`);

    // Freeze the real CSSAnimation objects at one shared wall-clock instant. The negative
    // delays then expose eight different phases, which is exactly what the stills must show.
    const frozen = await uiRadarFreeze(context, 0.2);
    try {
        const sizes = frozen.rings.map(ring => ring.size);
        const opacities = frozen.rings.map(ring => ring.opacity);
        const visible = frozen.rings.filter(ring => ring.opacity > 0.05);
        const spread = visible.map(ring => ring.size);
        assert.equal(frozen.rings.length, 8, `${width}-${theme}: the still must show all eight rings`);
        assert(visible.length >= 6,
            `${width}-${theme}: most rings must be visible in the still (${JSON.stringify(opacities)})`);
        assert(new Set(spread.map(size => size.toFixed(1))).size >= 6,
            `${width}-${theme}: the visible rings must be out of phase, not one frozen frame (${JSON.stringify(spread)})`);
        // The dimmest ring nearest the rim has already faded below the visibility floor,
        // so the visible set spans a newborn ring and most of the travel, never one frame.
        assert(Math.min(...spread) <= haloSize * 0.4 && Math.max(...spread) >= haloSize * 0.75,
            `${width}-${theme}: the visible rings must span a newborn and a wide diameter (${JSON.stringify(spread)} of ${haloSize})`);
        const stillGaps = [...sizes].sort((a, b) => a - b).slice(1)
            .map((size, index, sorted) => size - [...sizes].sort((a, b) => a - b)[index]);
        assert(Math.max(...stillGaps) - Math.min(...stillGaps) <= Math.max(6, haloSize * 0.02),
            `${width}-${theme}: the frozen train must keep equal radial gaps (${JSON.stringify(stillGaps)})`);
        // The stroke is transformed with the ring, so the scaled stroke is what the
        // viewer sees. Lead ruling (B) allows the 4px source only while every phase
        // still renders a visibly stroked circle; the baseline keeps its literal 2px.
        const strokes = frozen.rings.map((ring, index) => ({
            stroke: ring.stroke, fraction: sizes[index] / haloSize,
        }));
        if (options.ui) {
            // The newborn ring sits behind the core, so only the on-screen rings owe a
            // real stroke; every ring must still keep a positive hairline.
            assert(strokes.every(entry => entry.stroke > 0.25),
                `${width}-${theme}: every frozen ring must keep a positive stroke (${JSON.stringify(strokes)} px)`);
            const onScreen = strokes.filter(entry => entry.fraction >= 0.2);
            assert(onScreen.length >= 6, `${width}-${theme}: most frozen rings must be outside the core (${JSON.stringify(strokes)})`);
            assert(onScreen.every(entry => entry.stroke >= 0.5),
                `${width}-${theme}: every on-screen frozen ring must render a visible stroke (${JSON.stringify(onScreen)} px)`);
        } else {
            assert(strokes.every(entry => Math.abs(entry.stroke - 2) <= 0.01),
                `${width}-${theme}: the baseline rings must keep the literal 2px stroke (${JSON.stringify(strokes)} px)`);
        }
        assert.equal(frozen.overflow, 0, `${width}-${theme}: the frozen frame must not add horizontal overflow`);
        await uiStill(context, `radar-${width}-${theme}`);
    } finally {
        await uiRadarResume(context);
    }

    // Real motion across wall-clock time: the train must advance, not hold one snapshot.
    const motion = await uiRadarMotion(context, `${width}-${theme} empty state`);
    assertRadarMoving(motion, `${width}-${theme} empty state`);
    console.log(`PASS: eight continuous radar rings at ${width}px ${theme}: fixed 92vmax train, ${settleNote}, `
        + `decorative for hit-testing, phases ${JSON.stringify(frozen.rings.map(ring => Math.round(ring.size)))} `
        + `(opacity ${JSON.stringify(frozen.rings.map(ring => ring.opacity))}), progress +${Math.round(motion.elapsed)} ms`);
}

// The GitHub entries are asserted, never followed: no click here may navigate off-loopback.
const repositoryUrl = 'https://github.com/Vikrant-Aleph/WispDrop';

async function uiRepoLinksPortion(context) {
    phase = 'UI repository entry points, shared GitHub icon and no off-site navigation';
    const { cdp } = context;
    const read = () => cdp.eval(`(() => {
        const describe = (selector, iconSelector) => {
            const link = document.querySelector(selector);
            if (!link) return { missing: selector };
            const box = link.getBoundingClientRect();
            const svg = iconSelector ? link.querySelector(iconSelector) : null;
            const use = svg?.querySelector('use');
            const symbol = use ? document.querySelector(use.getAttribute('href')) : null;
            const svgBox = svg?.getBoundingClientRect();
            const useBox = use?.getBoundingClientRect();
            return {
                href: link.getAttribute('href'),
                rel: link.getAttribute('rel'),
                target: link.getAttribute('target'),
                // The compact entry is icon-only: the accessible name must be explicit,
                // because the SVG itself is correctly decorative (aria-hidden).
                ariaLabel: link.getAttribute('aria-label'),
                i18nKey: link.getAttribute('data-i18n-key'),
                name: (link.getAttribute('aria-label') || link.innerText || '').trim(),
                text: link.innerText.replace(/\s+/g, ' ').trim(),
                hidden: !!link.closest('[hidden]') || !link.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
                // Reaching the link must not require opening the overflow menu or About.
                inFooter: !!link.closest('footer'),
                inAbout: !!link.closest('#about'),
                inTools: !!link.closest('#site-options'),
                box: { top: box.top + scrollY, left: box.left, right: box.right, width: box.width, height: box.height },
                viewportWidth: document.documentElement.clientWidth,
                // An unclipped mark: the square .icon box itself is inside the button, its
                // <use> paints inside that box, and the symbol is a square 24×24 viewBox.
                svg: svgBox && { width: svgBox.width, height: svgBox.height },
                use: useBox && { width: useBox.width, height: useBox.height },
                viewBox: symbol?.getAttribute('viewBox') ?? null,
                symbolId: symbol?.id ?? null,
                overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            };
        };
        return {
            home: describe('#repo-link', 'svg.icon'),
            about: describe('#about-github-link', 'svg.icon'),
            faq: describe('#about [data-i18n-key="about.faq"]', null),
            aboutOpen: document.querySelector('#about')?.matches(':target') ?? false,
        };
    })()`);

    await uiViewport(context, 1440);
    await uiTheme(context, 'light');
    // The locale/theme helper above leaves the page scrollable and may open the tools shelf.
    // Start these geometry reads from a settled top-of-page state.
    await uiCloseTools(context);
    const home = await read();
    assert.equal(home.home.missing, undefined, 'the home page must expose #repo-link');
    assert.equal(home.home.href, repositoryUrl, `the home entry must point at the repository (${home.home.href})`);
    assert.equal(home.home.target, '_blank', 'the repository entry opens outside the app shell');
    assert.match(home.home.rel ?? '', /\bnoopener\b/, 'the repository entry must sever window.opener');
    assert.match(home.home.rel ?? '', /\bnoreferrer\b/, 'the repository entry must not leak the referrer');
    assert.equal(home.home.name.length > 0, true, 'the home entry needs an accessible name');
    assert.equal(home.home.ariaLabel, 'GitHub', `the compact home entry must name itself (${home.home.ariaLabel})`);
    assert.equal(home.home.i18nKey, 'about.github', 'the home entry reuses the shipped tooltip key');
    assert.equal(home.home.text, '', 'the compact entry must not reintroduce a visible text row');
    assert.equal(home.home.hidden, false, 'the home entry must be rendered, not hidden');
    assert.equal(home.home.inFooter, true, 'the home entry lives in the existing footer');
    assert.equal(home.home.inTools, false, 'the home entry must be reachable without opening the overflow menu');
    assert.equal(home.home.inAbout, false, 'the home entry must not require opening About');
    assert.equal(home.home.overflow, 0, `the footer entry must not add horizontal overflow (${JSON.stringify(home.home.box)})`);
    assert(home.home.box.left >= -1 && home.home.box.right <= home.home.viewportWidth + 1,
        `the footer entry must fit the viewport horizontally (${JSON.stringify(home.home.box)})`);
    assert(home.home.box.width >= 32 && home.home.box.height >= 32,
        `the compact entry must still be a real touch target (${JSON.stringify(home.home.box)})`);

    // One shared symbol, not a fresh inline drawing per entry: the same #github mark.
    assert.equal(home.home.symbolId, 'github', 'the home entry must reuse the shared GitHub symbol');
    assert.equal(home.home.viewBox, '0 0 24 24', `the GitHub symbol needs a square viewBox (${home.home.viewBox})`);
    assert.equal(home.home.symbolId, home.about.symbolId, 'both entries must share one GitHub symbol');
    for (const [label, entry] of [['home', home.home], ['about', home.about]]) {
        assert(entry.svg, `${label}: the GitHub entry must paint an <svg class="icon">`);
        assert(Math.abs(entry.svg.width - entry.svg.height) <= 1,
            `${label}: the icon box must stay square (${JSON.stringify(entry.svg)})`);
        assert(entry.svg.width >= 16, `${label}: the icon must not collapse (${JSON.stringify(entry.svg)})`);
        if (entry.use) {
            assert(entry.use.width > 0 && entry.use.height > 0, `${label}: the <use> must paint (${JSON.stringify(entry.use)})`);
            assert(entry.use.width <= entry.svg.width + 1 && entry.use.height <= entry.svg.height + 1,
                `${label}: the mark must stay inside its icon box instead of being clipped (use ${JSON.stringify(entry.use)} of ${JSON.stringify(entry.svg)})`);
        }
    }

    // About page: the repository entry and the FAQ entry are distinct, both real hrefs.
    await cdp.eval(`location.hash = 'about'`);
    await waitFor('About page opens for the repository entry check', () => cdp.eval(visible('#about:target')));
    await delay(60);
    const about = await read();
    assert.equal(about.about.missing, undefined, 'the About page must expose #about-github-link');
    assert.equal(about.about.href, repositoryUrl, `the About entry must point at the repository (${about.about.href})`);
    assert.equal(about.about.name.length > 0, true, 'the About repository entry needs an accessible name');
    assert.equal(about.about.hidden, false, 'the About repository entry must be rendered with About open');
    assert.equal(about.about.inAbout, true, 'the About repository entry lives on the About page');
    assert.equal(about.about.viewBox, '0 0 24 24', `the About entry needs the square viewBox (${about.about.viewBox})`);
    assert.equal(about.faq.missing, undefined, 'the About page keeps its FAQ entry');
    assert.match(about.faq.href ?? '', /\/blob\/master\/docs\/faq\.md$/, `the FAQ entry keeps its own target (${about.faq.href})`);
    assert.equal(about.about.href === about.faq.href, false, 'the two About entries must not both be the repository root');
    assert.equal(await cdp.eval(`location.port`), new URL(context.pageUrl).port,
        'asserting the entries must never navigate off the loopback app');
    await uiStill(context, 'about-repository-1440-light');
    await cdp.eval(`location.hash = '#'`);
    await waitFor('About page closes after the repository entry check', () => cdp.eval(`!document.querySelector('#about').matches(':target')`));

    // A 320 px page must still reach the footer entry by scrolling, with no menu or dialog.
    for (const width of [320, 390]) {
        await uiViewport(context, width);
        const reach = await cdp.eval(`(() => {
            const link = document.querySelector('#repo-link');
            link.scrollIntoView({ block: 'center', behavior: 'instant' });
            const box = link.getBoundingClientRect();
            return {
                scrollY,
                visible: link.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
                hit: link.contains(document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2)),
                above: box.top >= -1 && box.bottom <= innerHeight + 1,
                overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                expandOpen: document.querySelector('#expand')?.getAttribute('aria-expanded') === 'true',
            };
        })()`);
        assert.equal(reach.visible, true, `${width}px: the footer repository entry must be reachable`);
        assert.equal(reach.hit, true, `${width}px: the footer repository entry must be clickable, not covered`);
        assert.equal(reach.above, true, `${width}px: scrolling to the entry must actually bring it on screen`);
        assert.equal(reach.overflow, 0, `${width}px: the repository entry must not create horizontal overflow`);
        assert.equal(reach.expandOpen, false, `${width}px: reaching the entry must not require opening the overflow menu`);
        await uiStill(context, `repo-link-${width}-light`);
        await cdp.eval(`scrollTo({ top: 0, behavior: 'instant' })`);
    }
    // Restore a desktop viewport before touching the header tools: at 390 px #expand is
    // visible and the tools shelf is a popup, which would make this reset order-sensitive.
    await uiViewport(context, 1440);
    await waitFor('desktop viewport after the narrow entry checks', () => cdp.eval(`innerWidth === 1440`));
    await uiTheme(context, 'auto');
    await uiViewport(context);
    console.log(`PASS: home #repo-link and About #about-github-link both target ${repositoryUrl} with an accessible name, `
        + 'one shared square 0 0 24 24 GitHub symbol, reachable at 320/390/1440 without opening tools, no off-site navigation');
}

// A synthetic BeforeInstallPromptEvent stand-in: the platform event cannot be constructed
// from script, so the page receives an event object with the documented prompt()/userChoice
// surface. Both stay pending until this fixture settles them, which is what lets the pending
// state be observed without racing the promise. The click is a real CDP mouse click.
function installPromptStub() {
    window.__installProbe = { events: [] };
    window.__installPrompt = (outcome = 'accepted') => {
        const event = new Event('beforeinstallprompt', { cancelable: true });
        const state = { outcome, promptCalls: 0, activation: [] };
        let resolveChoice;
        const choice = new Promise(resolve => { resolveChoice = resolve; });
        state.event = event;
        state.settle = value => resolveChoice(value ?? { outcome: state.outcome, platform: 'web' });
        // The documented surface: prompt() may resolve with the same choice object, and
        // userChoice eventually resolves with it. Both are pending until the fixture settles.
        event.userChoice = choice;
        event.prompt = () => {
            state.promptCalls += 1;
            state.activation.push({
                active: navigator.userActivation?.isActive ?? null,
                hasBeenActive: navigator.userActivation?.hasBeenActive ?? null,
            });
            return choice;
        };
        window.__installProbe.events.push(state);
        return state;
    };
    window.__installProbeState = index => {
        const state = window.__installProbe.events[index];
        return { promptCalls: state.promptCalls, activation: state.activation, defaultPrevented: state.event.defaultPrevented };
    };
}

async function uiInstallPortion(context) {
    phase = 'UI install affordance against a synthetic beforeinstallprompt event';
    const { cdp } = context;
    await uiViewport(context, 1440);
    await uiTheme(context, 'light');
    await cdp.eval(`(${installPromptStub})()`);
    const install = '#install';
    const buttonState = () => cdp.eval(`(() => {
        const button = document.querySelector('${install}');
        const controller = pairDrop?.pwaInstall;
        return {
            exists: !!button,
            hidden: button ? !!button.closest('[hidden]') || button.hasAttribute('hidden') : null,
            title: button?.getAttribute('title') ?? null,
            label: (button?.getAttribute('aria-label') || button?.innerText || '').trim(),
            // The shipped controller keeps its state on the instance; the names are read
            // here instead of guessed, and a missing controller is reported as such.
            hasController: !!controller,
            installed: controller?.installed ?? null,
            pending: controller?.pending ?? null,
            retainedEvent: !!controller?.event,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
    })()`);

    // The shipped page owns the affordance only once the browser offers a prompt.
    // Headless Chromium can genuinely fire beforeinstallprompt for a loopback PWA, so
    // record what arrived instead of assuming a silent start; either way the button
    // exists in the markup and the page is not installed.
    const initial = await buttonState();
    assert(initial.exists, 'the header must keep an install button');
    assert.equal(initial.hasController, true, 'the shipped install controller must be wired');
    assert.equal(initial.installed, false, 'a first load is not installed');
    assert.equal(initial.pending, false, 'no prompt may be in flight on a fresh load');
    assert.equal(initial.overflow, 0, 'the header install button must not create horizontal overflow');
    if (initial.hidden) {
        assert.equal(initial.retainedEvent, false, 'a hidden affordance must not hold a prompt event');
    } else {
        // A real event already offered the affordance: that is a genuine installability
        // signal from this Chromium, and every later assertion still uses the stub.
        assert.equal(initial.retainedEvent, true,
            `a visible affordance must be backed by a real prompt event (${JSON.stringify(initial)})`);
        console.log('install probe: the local Chromium fired a real beforeinstallprompt before any fixture event');
    }

    // The prompt is deferred until the page chooses, so the event must be cancelled but kept.
    const dispatchStub = outcome => cdp.eval(`(() => {
        const state = window.__installPrompt(${JSON.stringify(outcome)});
        dispatchEvent(state.event);
        return window.__installProbe.events.length - 1;
    })()`);
    // Settle by index, never through a "current event" variable: a queued event must not be
    // the one whose promise ends the in-flight prompt.
    const settleStub = ({index, outcome}) => cdp.eval(`window.__installProbe.events[${index}].settle({ outcome: ${JSON.stringify(outcome)}, platform: 'web' })`);
    const stubState = index => cdp.eval(`window.__installProbeState(${index})`);
    // Prompt once through a real mouse click, with the tools shelf open so the control
    // is genuinely hit-testable (otherwise clickByMouse would only time out).
    const clickInstall = async () => {
        await uiOpenToolsIfNeeded(context, install);
        assert(await cdp.eval(`(${visible(install)})`), 'the install control must be rendered and hit-testable before a click');
        await clickByMouse(context, install);
    };

    const stubIndex = await dispatchStub('accepted');
    const offered = await buttonState();
    const offeredStub = await stubState(stubIndex);
    assert.equal(offeredStub.defaultPrevented, true, 'the app-owned button must replace the browser mini-infobar');
    assert.equal(offered.hidden, false, 'an unconsumed event must show the install action');
    assert.equal(offered.retainedEvent, true, 'the newest event must be retained for a user click');
    await uiOpenToolsIfNeeded(context, install);
    await uiStill(context, 'install-1440-light');

    // A real trusted click must call prompt() synchronously exactly once. The shipped
    // controller hides the entry while the prompt is pending, so a visible button can
    // never look like a hang; that is a state change, not a claim of installation.
    await clickInstall();
    const clicked = await stubState(stubIndex);
    assert.equal(clicked.promptCalls, 1, 'the click must call the retained prompt() exactly once');
    const during = await buttonState();
    assert.equal(during.pending, true, 'the prompt is in flight right after the click');
    assert.equal(during.hidden, true, 'the entry hides while the prompt is pending');
    assert.equal(during.installed, false, 'clicking must not be reported as installed');
    // The click is an Input.dispatchMouseEvent, so Chromium reports it as a user gesture.
    assert.equal(clicked.activation[0]?.active, true,
        `prompt() must run inside an active user gesture (${JSON.stringify(clicked.activation)})`);
    console.log(`install probe: userActivation at prompt() = ${JSON.stringify(clicked.activation)}; `
        + `title=${JSON.stringify(during.title)}`);

    // Accepting is a choice, not completion: the entry stays collapsed, the page must
    // not claim the app is installed and the label must stay the install label.
    await settleStub({index: stubIndex, outcome: 'accepted'});
    const accepted = await waitFor('install entry collapsed after the accepted choice',
        async () => await buttonState().then(state => state.pending ? null : state));
    assert.equal(accepted.hidden, true, 'accepted stops offering the prompt');
    assert.equal(accepted.installed, false, 'accepted must not be reported as installed (appinstalled is the page signal)');
    assert.equal(accepted.retainedEvent, false, 'a consumed event cannot be prompted again');
    assert.equal(accepted.title, initial.title, `the affordance must keep the install label, not claim a state (${accepted.title})`);
    const localePack = JSON.parse(await readFile(join(root, 'public', 'lang', 'en.json'), 'utf8'));
    assert.equal(accepted.title, localePack.header.install_title, 'the install label still comes from the shipped pack');

    // Dismissed: the entry ends, and a new event from the browser makes it retryable.
    const retryIndex = await dispatchStub('dismissed');
    const retried = await waitFor('install entry offered again after a new event',
        async () => await buttonState().then(state => state.hidden ? null : state));
    assert.equal(retried.installed, false, 'a new event is not an installation');
    await clickInstall();
    assert.equal((await stubState(retryIndex)).promptCalls, 1, 'the retry must prompt the new event');
    await settleStub({index: retryIndex, outcome: 'dismissed'});
    const dismissed = await waitFor('install entry collapsed after dismissal',
        async () => await buttonState().then(state => state.pending ? null : state));
    assert.equal(dismissed.hidden, true, 'a dismissed prompt leaves no dead button');
    assert.equal(dismissed.installed, false, 'a dismissed prompt is not an installation');
    assert.equal(dismissed.retainedEvent, false, 'the consumed event must not linger');

    // Two clicks cannot open two prompts; the second is ignored while one is pending.
    const concurrentIndex = await dispatchStub('dismissed');
    await clickInstall();
    await uiOpenToolsIfNeeded(context, install);
    await cdp.eval(`document.querySelector(${JSON.stringify(install)}).click()`);
    assert.equal((await stubState(concurrentIndex)).promptCalls, 1,
        'a repeated click while a prompt is pending must not prompt again');
    // A newer event that arrives mid-prompt waits instead of replacing the in-flight one.
    const queuedIndex = await dispatchStub('accepted');
    assert.equal((await stubState(queuedIndex)).defaultPrevented, true, 'the mid-prompt event is still suppressed');
    assert.equal((await buttonState()).hidden, true, 'a queued event must not stack a second affordance');
    await settleStub({index: concurrentIndex, outcome: 'dismissed'});
    const queued = await waitFor('queued event becomes the affordance',
        async () => await buttonState().then(state => state.hidden ? null : state));
    assert.equal(queued.retainedEvent, true, 'the newer event must be retryable without another page load');
    await clickInstall();
    assert.equal((await stubState(queuedIndex)).promptCalls, 1, 'the queued event can be prompted once');
    await settleStub({index: queuedIndex, outcome: 'accepted'});
    await waitFor('queued event consumed', async () => await buttonState().then(state => state.pending ? null : state));
    const final = await buttonState();
    assert.equal(final.installed, false, 'the synthetic flow never installs anything');
    assert.equal(final.hidden, true, 'no affordance may linger after the last event is consumed');
    assert.equal(final.overflow, 0, 'the install flow must not leave horizontal overflow');

    // Narrow screens keep #install inside the collapsed #site-options menu. The menu is
    // one step away, so the page now owns the event (preventDefault only suppresses the
    // automatic promo, never the browser's own Install menu) and must expose the real
    // control after #expand. With no event the same menu offers a help disclosure.
    const helpState = () => cdp.eval(`(() => {
        const help = document.querySelector('#install-help');
        const button = document.querySelector('#install');
        return {
            exists: !!help,
            inMenu: !!help?.closest('#site-options'),
            hidden: !help || !!help.closest('[hidden]') || help.hasAttribute('hidden'),
            rendered: help ? help.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : null,
            summary: help?.querySelector('summary span')?.textContent?.trim() ?? null,
            instructions: help?.querySelector('p')?.textContent?.trim() ?? null,
            installHidden: button ? button.hasAttribute('hidden') : null,
            installRendered: button ? button.getClientRects().length > 0 : null,
            installed: pairDrop?.pwaInstall?.installed ?? null,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
    })()`);
    await uiCloseTools(context);
    for (const width of [320, 390]) {
        await uiCloseTools(context);
        await uiViewport(context, width);
        await waitFor(`${width}px compact toolbar`, () => cdp.eval(`innerWidth === ${width} && getComputedStyle(document.querySelector('#site-options')).display === 'none'`));

        // No event: the menu must offer the real help disclosure, never a dead install button.
        const idle = await helpState();
        assert.equal(idle.exists, true, `${width}px: the install help disclosure is missing`);
        assert.equal(idle.inMenu, true, `${width}px: the help must live in the collapsed overflow menu`);
        assert.equal(idle.installHidden, true, `${width}px: no install event means no install button`);
        assert.equal(idle.installed, false, `${width}px: no fresh load is installed`);
        await uiClick(context, '#expand');
        await waitFor(`${width}px overflow menu opens`, () => cdp.eval(`getComputedStyle(document.querySelector('#site-options')).display === 'flex'`));
        const helpShown = await helpState();
        assert.equal(helpShown.rendered, true, `${width}px: the install help must be reachable in the open menu`);
        assert.equal(helpShown.summary, localePack.interface['install-help'],
            `${width}px: the help summary must render its shipped label`);
        assert.equal(helpShown.instructions, localePack.interface['install-instructions'],
            `${width}px: the help must explain the browser menu/share path`);
        assert.doesNotMatch(helpShown.instructions ?? '', /\binstalled\b|已安装|已安裝/,
            `${width}px: the help must not claim a completed install`);
        await uiStill(context, `install-help-${width}-light`);

        // The menu is a reachable entry, so a new event must be retained rather than handed
        // to the automatic promo; opening #expand then reveals the real button.
        await uiCloseTools(context);
        await waitFor(`${width}px overflow menu closes again`, () => cdp.eval(
            `getComputedStyle(document.querySelector('#site-options')).display === 'none'`));
        const index = await dispatchStub('accepted');
        const collapsed = await stubState(index);
        assert.equal(collapsed.defaultPrevented, true,
            `${width}px: a reachable entry must keep the event instead of the automatic promo`);
        const offered = await buttonState();
        assert.equal(offered.retainedEvent, true, `${width}px: the event must stay promptable after expanding`);
        assert.equal(offered.installed, false, `${width}px: the event itself is not an installation`);
        assert.equal(await cdp.eval(`document.querySelector('#install').getClientRects().length`), 0,
            `${width}px: the button is still inside the collapsed menu`);
        assert.equal((await helpState()).hidden, true, `${width}px: the help yields to a real install entry`);

        await uiClick(context, '#expand');
        await waitFor(`${width}px install control after expanding`, () => cdp.eval(`(${visible(install)})`));
        await clickByMouse(context, install);
        const clicked = await stubState(index);
        assert.equal(clicked.promptCalls, 1, `${width}px: one trusted click must prompt exactly once`);
        assert.equal(clicked.activation[0]?.active, true, `${width}px: prompt() must run inside the user gesture`);
        await settleStub({index, outcome: 'accepted'});
        await waitFor(`${width}px install entry settled`,
            async () => await buttonState().then(state => state.pending ? null : state));
        const settled = await helpState();
        assert.equal(settled.installed, false, `${width}px: accepting a prompt is not an installation`);
        assert.equal(settled.installHidden, true, `${width}px: the consumed entry must be hidden`);
        assert.equal(settled.rendered, true, `${width}px: the help returns once no event is left`);
        assert.equal(settled.overflow, 0, `${width}px: the open menu must not overflow horizontally`);
        await uiStill(context, `install-${width}-light`);
        console.log(`PASS: ${width}px install menu: no event shows the "Install help" disclosure; a dispatched event is `
            + `retained (defaultPrevented, menu still collapsed) and one trusted click after #expand calls prompt() once; `
            + `accepting leaves the app not installed and the help back without overflow`);

        // The page must stay usable: the menu still toggles and the main action is clickable.
        await uiClick(context, '#expand');
        await waitFor(`${width}px menu closes after the install flow`, () => cdp.eval(
            `document.querySelector('#expand').getAttribute('aria-expanded') === 'false'`));
        assert.equal(await cdp.eval(`(() => {
            const button = document.querySelector('#pair-device');
            const box = button.getBoundingClientRect();
            return button.checkVisibility({ opacityProperty: true, visibilityProperty: true })
                && button.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
        })()`), true, `${width}px: the page must stay interactive after the install flow`);
    }
    await uiViewport(context, 1440);
    // Metrics update before the application's MediaQueryList change listener runs.
    await waitFor('desktop viewport restored and compact install help hidden', async () =>
        await cdp.eval('innerWidth === 1440') && (await helpState()).hidden);

    // Manifest / installability through CDP: recorded, and never claimed as a system install.
    const manifest = await cdp.send('Page.getAppManifest');
    const installability = await cdp.send('Page.getInstallabilityErrors').catch(error => ({ unresolved: error.message }));
    assert(manifest?.data, 'the page must expose a parseable web app manifest');
    const manifestData = JSON.parse(manifest.data);
    assert.equal(manifestData.name, 'WispDrop', `the manifest name must stay stable (${manifestData.name})`);
    assert.equal(manifestData.display, 'standalone', 'the manifest keeps its standalone display mode');
    const start = new URL(manifestData.start_url, manifest.url);
    assert.equal(start.origin, new URL(manifest.url).origin, `start_url must stay same-origin (${start.href})`);
    assert.equal(new URL(manifest.url).origin, new URL(context.pageUrl).origin, 'the manifest belongs to this page origin');
    // The share target action is document-relative so a subpath deployment keeps it inside
    // the manifest scope; on the root deployment it resolves to the same "/" as before.
    assert.equal(manifestData.share_target?.action, './', 'the share target must stay document-relative');
    assert.equal(new URL(manifestData.share_target.action, manifest.url).pathname, new URL(manifestData.scope ?? './', manifest.url).pathname,
        'the share target must resolve inside the manifest scope');
    assert.equal(manifestData.icons?.length, 4, 'the manifest keeps its four icons');
    for (const icon of manifestData.icons) {
        assert(await cdp.eval(`fetch(${JSON.stringify(icon.src)}, { cache: 'no-store' }).then(response => response.ok)`),
            `${icon.src} must resolve from the local server`);
    }
    const errorIds = (installability.installabilityErrors ?? []).map(entry => entry.errorId);
    if (installability.unresolved) {
        console.log(`installability probe unavailable in this Chromium: ${installability.unresolved}`);
    } else {
        assert(Array.isArray(installability.installabilityErrors),
            `Page.getInstallabilityErrors answered with ${JSON.stringify(installability)}`);
        if (errorIds.length) {
            console.log(`NOTE: local Chromium installability errors (recorded, not resolved here): ${errorIds.join(', ')}`);
        }
    }
    // Not an Android WebAPK/OS installation: the synthetic event and CDP report are the
    // only evidence, and the page still reports the app as not installed.
    assert.equal((await buttonState()).installed, false, 'nothing here may claim a completed installation');
    await uiCloseTools(context);
    await uiTheme(context, 'auto');
    await uiViewport(context);
    console.log(`PASS: install affordance: hidden before an event, prompt() once per trusted click, `
        + `accepted/dismissed settle without claiming an install, concurrent click ignored, `
        + `manifest ${manifestData.name}/${manifestData.display} same-origin start_url, `
        + `installability errors ${JSON.stringify(errorIds)} (synthetic event + CDP only; no OS/WebAPK install)`);
}


async function uiGlassHeaderPortion(context) {
    phase = 'UI sticky glass header and real document scroll';
    const { cdp } = context;
    await uiViewportExact(context, 1024, 370);
    await uiLocale(context, 'zh-CN');
    for (const theme of uiThemes) {
        await uiTheme(context, theme);
        const scrolled = await cdp.eval(`(() => {
            const header = document.querySelector('.site-header');
            const heading = document.querySelector('.hero h1');
            const root = document.documentElement;
            scrollTo(0, 0);
            const rect = heading.getBoundingClientRect();
            scrollTo(0, Math.round(rect.top + rect.height / 2 - header.offsetHeight * 0.78));
            const top = header.getBoundingClientRect();
            const title = heading.getBoundingClientRect();
            const css = getComputedStyle(header);
            return {scrollY, width: root.clientWidth, scrollWidth: root.scrollWidth,
                headerWidth: top.width, headerTop: top.top, headerBottom: top.bottom,
                titleTop: title.top, titleBottom: title.bottom, filter: css.backdropFilter,
                tags: [...document.querySelectorAll('.hero-features li')].map(item => item.textContent.trim())};
        })()`);
        assert(scrolled.scrollY > 0, 'the short viewport must scroll the real page');
        assert.equal(scrolled.scrollWidth, scrolled.width, 'a vertical scrollbar must not produce horizontal overflow');
        assert.equal(scrolled.headerWidth, scrolled.width, 'the glass bar spans the visible width');
        assert.equal(scrolled.headerTop, 0, 'the bar remains sticky');
        assert(scrolled.titleTop < scrolled.headerBottom && scrolled.titleBottom > scrolled.headerBottom,
            `the heading must actually pass behind the bar: ${JSON.stringify(scrolled)}`);
        assert.match(scrolled.filter, /blur\(/, 'Chromium applies a real backdrop blur to the bar');
        assert.deepEqual(scrolled.tags, ['无需安装', 'WebRTC 互传', '跨平台']);
        assertRadarConcentric(await uiRadarSettle(context, 'behind the sticky glass bar'), 'behind the sticky glass bar');
        await uiStill(context, `glass-header-scrolled-${theme}-zh-CN`);
    }
    await cdp.eval('scrollTo(0, 0)');
    await uiViewport(context);
    await uiLocale(context, 'en');
    await uiTheme(context, 'auto');
    console.log('PASS: sticky glass spans a real scrolling viewport in both themes, without overflow or radar drift; Chinese feature tags are translated');
}

async function uiEmptyPortion(context) {
    phase = 'UI empty state in an isolated profile before its first peer connects';
    await waitFor('empty app shell ready', () => context.cdp.eval(`typeof pairDrop !== 'undefined' && !!navigator.serviceWorker.controller
        && pairDrop.server?._socket?.readyState === WebSocket.OPEN && ${visible('x-no-peers')}`));
    // Item 1: the frames before this point are the ones a settled-state assertion
    // cannot see. Sample them first, while the record is still complete.
    if (options.ui) await uiRadarBootFrames(context, 'first profile: navigation to the first interactive screen');
    if (options.ui) await uiGlassHeaderPortion(context);
    if (options.ui) await uiRadarFrameWindowSelfCheck(context);
    if (options.ui) await uiRadarSettleSelfCheck(context);
    if (options.ui) await uiRepoLinksPortion(context);
    if (options.ui) await uiInstallPortion(context);
    for (const width of uiEvidenceWidths) {
        await uiViewport(context, width);
        for (const theme of uiThemes) {
            await uiTheme(context, theme, options.ui && width === 390 && theme === 'light');
            await uiHome(context, 'empty', width, 'en', theme, true);
            if (options.ui) await uiRadarPortion(context, width, theme);
            // Lead request: same viewport, theme and 0.2 phase in both runs, so the
            // 4px stroke change is measured and reported, never asserted away.
            await uiPhaseCapture(context, `radar-phase-${width}-${theme}`, 0.2);
        }
    }
    await uiTheme(context, 'auto');
    if (options.ui) {
        const { cdp } = context;
        await uiViewport(context, 320);
        for (const scheme of uiThemes) {
            await cdp.send('Emulation.setEmulatedMedia', { features: [
                { name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' },
            ] });
            assert.equal(await cdp.eval('getComputedStyle(document.documentElement).colorScheme'), scheme, 'system appearance follows the selected media preference');
            // Reduced motion keeps a still, faint ring set. It is decoration, present without
            // moving, and it must be the same set with or without peers so it cannot read as
            // a live discovery or connectivity state.
            const reduced = await cdp.eval(`(() => {
                const element = document.querySelector('.radar');
                const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
                const vmax = Math.max(innerWidth, innerHeight);
                return {
                    count: rings.length,
                    animations: rings.map(ring => getComputedStyle(ring).animationName),
                    displays: [...new Set(rings.map(ring => getComputedStyle(ring).display))],
                    opacities: rings.map(ring => Number(getComputedStyle(ring).opacity)),
                    widths: rings.map(ring => parseFloat(getComputedStyle(ring).width)),
                    // Lead ruling (B): the stills are the pre-T-0012 look, so they keep
                    // the literal 2px outline instead of the animated train's 4px.
                    borders: rings.map(ring => getComputedStyle(ring).borderTopWidth),
                    scales: rings.map(ring => getComputedStyle(ring).scale),
                    vmax,
                    webAnimations: document.getAnimations().filter(animation => animation.animationName === 'radar-ripple').length,
                    pointer: getComputedStyle(element).pointerEvents,
                    visible: element.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
                    coreVisible: document.querySelector('.radar-core').checkVisibility({ opacityProperty: true, visibilityProperty: true }),
                    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                };
            })()`);
            assert.equal(reduced.count, 8, 'the reduced-motion page keeps the eight rings in the DOM');
            assert.equal(reduced.displays.includes('none'), false, `reduced motion must keep a static ring set: ${JSON.stringify(reduced)}`);
            assert.deepEqual(reduced.animations, Array(8).fill('none'), 'reduced motion must not animate the waves');
            assert.deepEqual(reduced.opacities, Array(8).fill(0.14), 'the still rings keep one faint constant opacity');
            const stillSizes = reduced.widths.map(width => width / (0.92 * reduced.vmax));
            assert.deepEqual(stillSizes.map(size => Math.round(size * 100) / 100),
                [.13, .25, .38, .5, .63, .75, .88, 1], `the still set must be evenly spaced radii: ${JSON.stringify(stillSizes)}`);
            // Lead ruling (B): the static frame must look exactly like the pre-T-0012 one,
            // so every still ring keeps the literal 2px outline and no scale transform.
            assert.deepEqual(reduced.borders, Array(8).fill('2px'),
                `the reduced-motion stills must keep the literal 2px outline (${JSON.stringify(reduced.borders)})`);
            assert.deepEqual(reduced.scales, Array(8).fill('1'),
                `the reduced-motion stills must not be scaled (${JSON.stringify(reduced.scales)})`);
            assert.equal(reduced.webAnimations, 0, 'reduced motion must not start radar animations');
            assert.equal(reduced.pointer, 'none', 'the reduced-motion radar must stay decorative');
            assert.equal(reduced.visible, true, 'the radar itself remains the visible decoration');
            assert.equal(reduced.coreVisible, true, 'the centred core stays visible with the still rings');
            assert.equal(reduced.overflow, 0, 'reduced motion at 320px must not introduce horizontal overflow');
            radarStillSignature = stillSizes.map(size => Math.round(size * 1000) / 1000);
            await uiStill(context, `radar-320-${scheme}-reduced-motion`);
        }
        // Keep one large and one narrow still as evidence that the still decoration remains.
        for (const width of [390, 1440]) {
            await uiViewport(context, width);
            await cdp.send('Emulation.setEmulatedMedia', { features: [
                { name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' },
            ] });
            const reduced = await cdp.eval(`(() => {
                scrollTo({ top: 0, behavior: 'instant' });
                const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
                return {
                    animations: rings.map(ring => getComputedStyle(ring).animationName),
                    displays: [...new Set(rings.map(ring => getComputedStyle(ring).display))],
                    core: document.querySelector('.radar-core')?.getBoundingClientRect().width,
                    coreRadius: getComputedStyle(document.querySelector('.radar-core')).borderTopLeftRadius,
                    pointer: getComputedStyle(document.querySelector('.radar')).pointerEvents,
                    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                };
            })()`);
            assert.deepEqual(reduced.animations, Array(8).fill('none'), `${width}px reduced motion must not animate the waves`);
            assert.equal(reduced.displays.includes('none'), false, `${width}px reduced motion must keep the still rings`);
            assert(reduced.core > 0 && reduced.coreRadius === '50%', `${width}px reduced motion keeps the circular core: ${JSON.stringify(reduced)}`);
            assert.equal(reduced.pointer, 'none', `${width}px reduced motion keeps the radar decorative`);
            assert.equal(reduced.overflow, 0, `${width}px reduced motion must not add horizontal overflow`);
            await uiStill(context, `radar-${width}-light-reduced-motion`);
        }
        await cdp.send('Emulation.setEmulatedMedia', { features: [] });

        phase = 'UI continuous decoration while the isolated profile reports offline (no peers yet)';
        // Offline is simulated as a page-level hint in this still-peerless profile: the real
        // signaling socket is never closed, so the later discovery phase is unaffected.
        await uiViewport(context, 390);
        await uiTheme(context, 'light');
        assert.equal(await cdp.eval(`(() => {
            Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
            window.dispatchEvent(new Event('offline'));
            return !navigator.onLine;
        })()`), true, 'the offline hint must be visible to the page');
        const offlineMotion = await uiRadarMotion(context, '390 offline, no peers');
        assertRadarMoving(offlineMotion, '390 offline, no peers');
        assert.equal(await cdp.eval(`document.querySelector('.radar').hasAttribute('data-paused')`), false,
            'the decoration must not pause while offline');
        assert.equal(await cdp.eval(`pairDrop.server._socket?.readyState === WebSocket.OPEN`), true,
            'the offline hint must not close the real signaling socket');
        await uiStill(context, 'radar-390-light-offline');
        await cdp.eval(`(() => { delete navigator.onLine; })()`);

        // Keep the cost sample at 390×800, and only sample an idle page: the wait is
        // the same one screenshots use, so both modes measure the same state (R-002).
        await uiWaitForQuiescence(context);
        await uiRadarLayoutCost(context);
        await uiViewportExact(context, 390, 980);
        const opened = await uiRadarSettle(context, '390 just after opening the page');
        assertRadarConcentric(opened, '390 just after opening the page');
        await delay(500);
        const early = await uiRadarSettle(context, '390 about half a second after opening');
        assertRadarConcentric(early, '390 about half a second after opening');
        radarPeerBaseline = early;
        // Keep sampling frames in this same window while the second profile launches, so the
        // first real peer must not produce a single off-centre frame either.
        if (options.ui) await uiRadarFrameWindowStart(context);
        console.log(`PASS: offline decoration keeps moving (${Math.round(offlineMotion.elapsed)} ms of real progress); `
            + `390px anchor holds at page open and 0.5 s later`);
    } else {
        await uiViewport(context);
    }
    console.log('PASS: UI empty state before opening the second browser profile (mobile and desktop widths, light and dark)');
}

async function uiSinglePortion(context) {
    phase = 'UI responsive one-peer geometry and language/theme actions';
    const axisByWidth = new Map();
    for (const locale of uiLocales) {
        for (const theme of uiThemes) {
            await uiViewport(context, 390);
            await uiTheme(context, theme);
            for (const width of uiWidths) {
                await uiViewport(context, width);
                const axis = await uiHome(context, 'single', width, locale, theme,
                    locale === 'en' && uiEvidenceWidths.includes(width) || locale !== 'en' && theme === 'dark' && width === 390);
                if (!axisByWidth.has(width)) axisByWidth.set(width, new Set());
                axisByWidth.get(width).add(axis);
            }
        }
        if (locale === 'en') {
            await uiViewport(context, 390);
            await uiLocale(context, 'zh-CN', true);
        } else if (locale === 'zh-CN') {
            await uiLocale(context, 'ar');
        } else {
            await uiLocale(context, null);
        }
    }
    const modes = [...axisByWidth].map(([width, axes]) => `${width}:${[...axes].join('/')}`).join(' ');
    console.log(`PASS: UI one real peer across ${uiWidths.length} widths × ${uiLocales.length} locales × ${uiThemes.length} themes; measured NAT panel contents ${modes}`);

    if (options.ui) {
        // REVIEW-002 R-007: these two fixes must not rest on source-shape regexes only.
        // Read the real computed styles of a connected card and of the printed heading.
        phase = 'UI computed card and print styles for the review fixes';
        await uiViewport(context, 1440);
        await uiTheme(context, 'light');
        const card = await context.cdp.eval(`(() => {
            const tile = document.querySelector('x-peer');
            if (!tile) return null;
            const own = getComputedStyle(tile);
            const lift = getComputedStyle(tile, '::before');
            return { transition: own.transitionProperty, liftTransition: lift.transitionProperty,
                liftOpacity: lift.opacity, liftZ: lift.zIndex };
        })()`);
        assert.ok(card, 'the card-state assertions need a real connected peer card');
        assert.doesNotMatch(card.transition, /box-shadow/,
            `the card must not transition box-shadow (${card.transition})`);
        assert.equal(card.liftTransition, 'opacity', 'the elevation layer animates opacity only');
        assert.equal(card.liftOpacity, '0', 'the elevation layer starts hidden');
        assert.equal(card.liftZ, '-1', 'the elevation paints behind the card content');

        await context.cdp.send('Emulation.setEmulatedMedia', { media: 'print' });
        const printed = await context.cdp.eval(`(() => {
            const style = getComputedStyle(document.querySelector('.hero h1'));
            return { color: style.color, backgroundImage: style.backgroundImage, clip: style.backgroundClip };
        })()`);
        await context.cdp.send('Emulation.setEmulatedMedia', { media: '', features: [] });
        assert.equal(printed.backgroundImage, 'none', 'printing must drop the clipped gradient');
        assert.equal(printed.clip, 'border-box', 'printing must not clip the title background to the glyphs');
        assert.notEqual(printed.color, 'rgba(0, 0, 0, 0)', 'printing must keep the heading readable');
        console.log(`PASS: computed styles: card transition "${card.transition}" without box-shadow, `
            + `elevation layer opacity-only; printed title ${printed.color} with no background image`);
    }

    if (options.ui) {
        phase = 'UI share approval and clipboard dialog actions';
        await uiViewport(context, 390);
        await context.cdp.eval(`Events.fire('share-text-dialog', 'WispDrop UI test')`);
        await uiModal(context, '#share-text-dialog', 'single-390-share-text-actions', ['button[type=submit]']);
        await uiClick(context, '#share-text-dialog[show] button[type=submit]:enabled');
        await waitFor('approve opens share mode', () => context.cdp.eval(visible('.shr-panel .cancel-btn')));
        await uiClick(context, '.shr-panel .cancel-btn');
        await waitFor('share mode cancelled', () => context.cdp.eval(`!${visible('.shr-panel .cancel-btn')}`));

        assert(await context.cdp.eval(`typeof navigator.clipboard?.readText === 'function'`),
            'the secure loopback page exposes the clipboard entry');
        await context.cdp.eval(`pairDrop.base64Dialog.evaluateBase64Text('paste', '')`);
        await uiModal(context, '#base64-paste-dialog', 'single-390-clipboard-actions', ['#base64-paste-btn', '[close]']);
        // Do not access the host clipboard; verify the real dialog and secondary action instead.
        await uiClick(context, '#base64-paste-dialog[show] [close]');
        await waitFor('clipboard dialog dismissed', () => context.cdp.eval(`!document.querySelector('#base64-paste-dialog[show]')`));
        console.log('PASS: share approval enters share mode; clipboard entry and close action fit the common action row');
    }

    phase = 'UI pairing and public room modal geometry';
    await uiViewport(context, 390);
    await uiClick(context, '#pair-device');
    await waitFor('local pairing code and QR', () => context.cdp.eval(`(/^\\d{3} \\d{3}$/).test(document.querySelector('#pair-device-dialog[show] .key')?.innerText)
        && !!document.querySelector('#pair-device-dialog .key-qr-code svg')`));
    await uiModal(context, '#pair-device-dialog', 'single-390-en-dark-pair', ['button[type=submit]', '[close]']);
    if (options.ui) {
        const qr = '#pair-device-dialog .key-qr-code';
        await context.cdp.eval(`document.querySelector('${qr}').focus()`);
        await uiKey(context, 'Tab', 9, 8); // Shift
        assert(await context.cdp.eval(`document.activeElement.matches('#pair-device-dialog [close]')`), 'Shift+Tab wraps to the last modal control');
        await uiKey(context, 'Tab', 9);
        assert(await context.cdp.eval(`document.activeElement.matches('${qr}')`), 'Tab wraps to the first modal control');
    }
    await uiClick(context, '#pair-device-dialog[show] [close]');
    await waitFor('pair dialog close/cancel', () => context.cdp.eval(`!document.querySelector('#pair-device-dialog[show]')`));
    if (options.ui) {
        const { cdp } = context;
        let choice;
        cdp.on('Page.fileChooserOpened', event => { choice = event; });
        await cdp.send('Page.setInterceptFileChooserDialog', { enabled: true });
        await cdp.eval(`document.querySelector('x-peer > label').focus()`);
        try {
            await uiKey(context, 'Enter', 13);
            await waitFor('keyboard opens the native file chooser route', () => choice);
            assert.equal(choice.mode, 'selectMultiple');
        } finally {
            await cdp.send('Page.setInterceptFileChooserDialog', { enabled: false });
        }
        console.log('PASS: desk keyboard wraps modal Tab focus and reaches the peer’s native multiple-file chooser (dialog intercepted for automation)');
    }

    await uiViewport(context, 1440);
    await uiTheme(context, 'light');
    await uiClick(context, '#join-public-room');
    await waitFor('local public room code and QR', () => context.cdp.eval(`(/^[A-Z]{5}$/).test(document.querySelector('#public-room-dialog[show] .key')?.innerText)
        && !!document.querySelector('#public-room-dialog .key-qr-code svg')`));
    await uiModal(context, '#public-room-dialog', 'single-1440-en-light-room', ['button[type=submit]', '.leave-room', '[close]']);
    await uiClick(context, '#public-room-dialog[show] .leave-room');
    await waitFor('local public room left', () => context.cdp.eval(`!document.querySelector('#public-room-dialog[show]') && !sessionStorage.getItem('public_room_id')`));
    await uiTheme(context, 'auto');
    await uiViewport(context);
    console.log('PASS: UI generated real local pairing and public-room QR/code dialogs, then cancelled pairing and left the created room');
}

async function uiViewportExact(context, width, height) {
    await context.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await waitFor(`CSS viewport ${width} × ${height}`, () => context.cdp.eval(`innerWidth === ${width} && innerHeight === ${height}`));
}

const localeText = (translations, key) => key.split('.').reduce((value, part) => value?.[part], translations);

async function uiLocalePack(locale) {
    return JSON.parse(await readFile(join(root, 'public', 'lang', `${locale}.json`), 'utf8'));
}

async function uiText(context, selector) {
    return context.cdp.eval(`document.querySelector(${JSON.stringify(selector)})?.textContent.trim()`);
}

async function uiLocaleCoveragePortion(context) {
    phase = 'UI German and Traditional Chinese compact-width text plus the existing English fallback';
    const { cdp } = context;
    const packs = {
        en: await uiLocalePack('en'),
        de: await uiLocalePack('de'),
        'zh-TW': await uiLocalePack('zh-TW'),
        fr: await uiLocalePack('fr'),
    };
    const localized = [
        ['interface.title', '.hero h1'],
        ['interface.subtitle', '.hero p'],
        ['interface.pair', '.quick-actions > button:first-child span'],
        ['interface.room', '.quick-actions > button:nth-of-type(2) span'],
        ['interface.devices', '#discovery-label'],
    ];

    await uiViewport(context, 390);
    await uiTheme(context, 'light');
    for (const locale of ['de', 'zh-TW']) {
        await uiLocale(context, locale);
        await uiViewport(context, 320);
        await uiClearToastForEvidence(context);
        await uiHome(context, 'single', 320, locale, 'light', true);
        for (const [key, selector] of localized) {
            const expected = localeText(packs[locale], key);
            assert(expected, `${locale} must translate ${key} in its own pack for this assertion to be meaningful`);
            assert.equal(await uiText(context, selector), expected, `${locale}: ${key} must render from its own pack`);
        }
        assert.equal(await cdp.eval(`document.documentElement.scrollWidth - document.documentElement.clientWidth`), 0,
            `${locale}: the compact layout must not overflow horizontally`);
    }

    // French has no interface bundle at all, so these keys exercise the pre-existing en fallback instead of a new translation.
    phase = 'UI existing English fallback for a locale without the new interface keys';
    await uiLocale(context, 'fr');
    await uiViewport(context, 320);
    assert.equal(await cdp.eval(`document.documentElement.lang`), 'fr', 'the fallback page keeps its requested language');
    for (const [key, selector] of [localized[0], localized[1], localized[4], ['interface.searching', 'x-no-peers h2']]) {
        assert.equal(await uiText(context, selector), localeText(packs.en, key),
            `fr ${key} must reuse the existing English fallback`);
    }
    assert.equal(await cdp.eval(`document.body.innerText.includes('interface.')`), false,
        'the English fallback must not expose raw dictionary keys');

    phase = 'UI short-viewport language dialog opening at its title';
    await uiLocale(context, 'zh-TW');
    await uiViewportExact(context, 320, 360);
    await uiOpenToolsIfNeeded(context, '#language-selector');
    await uiClick(context, '#language-selector');
    await waitFor('short-viewport language dialog open', () => cdp.eval(visible(`${uiLanguages}[show] x-paper`)));
    const language = await cdp.eval(`(() => {
        const dialog = document.querySelector('${uiLanguages}[show]');
        const paper = dialog.querySelector('x-paper');
        const title = dialog.querySelector('#language-select-dialog-title');
        const box = title.getBoundingClientRect();
        return {
            top: box.top, bottom: box.bottom, paperTop: paper.getBoundingClientRect().top,
            backgroundScrollTop: paper.closest('x-background').scrollTop,
            spilledLabels: [...dialog.querySelectorAll('.language-buttons > button > span')].filter(label => {
                const bounds = label.getBoundingClientRect();
                const row = label.parentElement.getBoundingClientRect();
                return bounds.height > 0 && (bounds.top < row.top + 1 || bounds.bottom > row.bottom - 1);
            }).map(label => label.textContent.trim()),
            current: !!dialog.querySelector('button.current, button[aria-current="true"]'),
            viewport: innerHeight,
        };
    })()`);
    assert.equal(language.current, true, 'the selected language must still be visibly current');
    assert.deepEqual(language.spilledLabels, [], 'multi-line labels must stay inside their own buttons');
    assert(language.top >= -1 && language.top < language.viewport && language.bottom <= language.viewport + 1,
        `a short viewport must open the language dialog at its title: ${JSON.stringify(language)}`);
    await uiStill(context, 'language-short-320-zh-TW');
    await uiKey(context, 'Escape', 27);
    await waitFor('short-viewport language dialog closed', () => cdp.eval(`!document.querySelector('${uiLanguages}[show]')`));
    assert.equal(await cdp.eval(`document.activeElement?.id`), 'language-selector',
        'closing the language dialog must return focus to its opener');

    await uiLocale(context, null);
    await uiViewport(context);
    console.log('PASS: German and zh-TW render their own compact-width text; fr keeps the English fallback; '
        + 'a 320 × 360 language dialog opens at its title and focus returns to the header opener '
        + '(desktop Chrome viewport simulation, no assistive technology run)');
}

async function uiAxSnapshot(context) {
    await context.cdp.send('Accessibility.enable');
    const { nodes } = await context.cdp.send('Accessibility.getFullAXTree');
    return { has: (role, name) => nodes.some(node => !node.ignored && node.role?.value === role && node.name?.value === name) };
}

async function uiDialogAccessibilityPortion(context) {
    phase = 'UI dialog focus return, background Tab/AX isolation and trusted keyboard activation';
    const { cdp } = context;
    await uiViewport(context, 1440);
    await uiTheme(context, 'light');
    const openerNames = await cdp.eval(`Object.fromEntries(['#pair-device', '#join-public-room', '#language-selector']
        .map(selector => [selector, document.querySelector(selector).getAttribute('title')]))`);
    const keyboardFocusInBackground = `(() => {
        const active = document.activeElement;
        return !!active?.closest('body > header, body > main, body > footer');
    })()`;

    const open = async (selector, dialog) => {
        await uiClick(context, selector);
        await waitFor(`${dialog} open for accessibility checks`, () => cdp.eval(visible(`${dialog}[show] x-paper`)));
        await delay(50);
        const ax = await uiAxSnapshot(context);
        for (const [opener, name] of Object.entries(openerNames)) {
            assert.equal(ax.has('button', name), false,
                `${dialog}: the background action ${opener} (${name}) must leave the accessibility tree while the modal is open`);
        }
        assert(ax.has('dialog', await uiText(context, `${dialog} .dialog-title`)), `${dialog}: the open dialog must be exposed as a named dialog`);
        return ax;
    };

    await open('#pair-device', '#pair-device-dialog');
    // Tab/Shift+Tab must wrap between the first and last modal control, and no key may focus the inert background.
    await cdp.eval(`document.querySelector('#pair-device-dialog .key-qr-code').focus()`);
    await uiKey(context, 'Tab', 9, 8);
    assert(await cdp.eval(`document.activeElement.matches('#pair-device-dialog [close]')`), 'Shift+Tab wraps to the last pair-dialog control');
    await uiKey(context, 'Tab', 9);
    assert(await cdp.eval(`document.activeElement.matches('#pair-device-dialog .key-qr-code')`), 'Tab wraps to the first pair-dialog control');
    for (const [key, vk, modifiers] of [['Tab', 9, 0], ['Tab', 9, 0], ['Tab', 9, 8], ['Tab', 9, 8], ['Tab', 9, 8]]) {
        await uiKey(context, key, vk, modifiers);
        assert.equal(await cdp.eval(keyboardFocusInBackground), false, 'Tab/Shift+Tab must not focus the inert background');
        assert(await cdp.eval(`document.querySelector('#pair-device-dialog[show] x-paper').contains(document.activeElement)`),
            'Tab/Shift+Tab must keep focus inside the open dialog');
    }
    await uiClick(context, '#pair-device-dialog[show] [close]');
    await waitFor('pair dialog really closed', () => cdp.eval(`!document.querySelector('#pair-device-dialog[show]')`));
    assert.equal(await cdp.eval(`document.activeElement.id`), 'pair-device', 'a real close must restore focus to the pair-device opener');
    await delay(50);
    assert((await uiAxSnapshot(context)).has('button', openerNames['#pair-device']), 'the background returns to the accessibility tree after close');

    await open('#join-public-room', '#public-room-dialog');
    await uiClick(context, '#public-room-dialog[show] [close]');
    await waitFor('room dialog really closed', () => cdp.eval(`!document.querySelector('#public-room-dialog[show]')`));
    assert.equal(await cdp.eval(`document.activeElement.id`), 'join-public-room', 'a real close must restore focus to the room opener');

    await open('#language-selector', '#language-select-dialog');
    await uiKey(context, 'Escape', 27);
    await waitFor('language dialog closed by Escape', () => cdp.eval(`!document.querySelector('#language-select-dialog[show]')`));
    assert.equal(await cdp.eval(`document.activeElement.id`), 'language-selector', 'Escape must restore focus to the language opener');

    phase = 'UI Shift+F10 text dialog and Space file chooser on the peer card';
    const label = `x-peer > label`;
    await cdp.eval(`document.querySelector(${JSON.stringify(label)}).focus()`);
    assert(await cdp.eval(`document.activeElement === document.querySelector(${JSON.stringify(label)})`), 'the peer card must accept focus');
    await uiKey(context, 'F10', 121, 8); // Shift+F10
    await waitFor('Shift+F10 opens the text dialog', () => cdp.eval(visible('#send-text-dialog[show] .textarea')));
    assert((await uiAxSnapshot(context)).has('dialog', await uiText(context, '#send-text-dialog .dialog-title')),
        'Shift+F10 must expose the text dialog as a named modal');
    assert(await cdp.eval(`document.querySelector('#send-text-dialog[show] .textarea').contains(document.activeElement)
        || document.activeElement.matches('#send-text-dialog[show] .textarea')`), 'the text dialog must take focus into its message field');
    await uiClick(context, '#send-text-dialog[show] [close]');
    await waitFor('text dialog closed', () => cdp.eval(`!document.querySelector('#send-text-dialog[show]')`));
    assert(await cdp.eval(`document.activeElement === document.querySelector(${JSON.stringify(label)})`),
        'closing the text dialog must restore focus to the peer card that opened it');

    let chooser;
    cdp.on('Page.fileChooserOpened', event => { chooser = event; });
    await cdp.send('Page.setInterceptFileChooserDialog', { enabled: true });
    try {
        await uiKey(context, ' ', 32);
        await waitFor('Space opens the native file chooser route', () => chooser);
        assert.equal(chooser.mode, 'selectMultiple', 'Space on the peer card must request a multiple-file chooser');
    } finally {
        await cdp.send('Page.setInterceptFileChooserDialog', { enabled: false });
    }

    await uiTheme(context, 'auto');
    await uiViewport(context);
    console.log('PASS: modal Tab/Shift+Tab stays inside, a real close restores focus to the opener, background leaves the Tab order and CDP AX tree, '
        + 'and Shift+F10/Space reach the text dialog and multiple-file chooser (desktop Chrome keyboard simulation; no screen reader run)');
}

async function uiAboutIncomingPortion(a, b) {
    phase = 'UI incoming transfer while the About page is open (real file, paint order and recovery)';
    const aboutClose = '#about .close';
    const fixture = await generateFixture('wispdrop-about-incoming.bin', 64 * 1024);
    await uiViewport(b, 390);
    await uiTheme(b, 'dark');
    await b.cdp.eval(`location.hash = 'about'`);
    await waitFor('About page is the target', () => b.cdp.eval(visible('#about:target')));
    assert.equal(await b.cdp.eval(`document.querySelector('#about').matches(':target')`), true,
        'the About page must stay open before the incoming request');

    let layering;
    await sendFiles(a, b, [fixture.path], {
        dialogSelector: resultSelector,
        beforeAccept: async () => {
            await waitFor('incoming request dialog over the About page', () => b.cdp.eval(visible(acceptSelector)));
            // Paint order, not hit testing: both #about and x-dialog are fixed children of
            // body in the same stacking context, so the computed z-index is the paint order.
            // elementFromPoint cannot answer this because an inert #about is skipped by hit
            // testing, which makes a covered dialog look clickable (the R-011 false positive).
            layering = await b.cdp.eval(`(() => {
                const about = document.querySelector('#about');
                const dialogs = [...document.querySelectorAll('x-dialog[show] x-background')];
                const top = dialogs[dialogs.length - 1];
                const toast = document.querySelector('.toast-container');
                const accept = document.querySelector('#accept-request');
                const box = accept.getBoundingClientRect();
                const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
                return {
                    aboutTarget: about.matches(':target'),
                    aboutVisible: about.checkVisibility({opacityProperty: true, visibilityProperty: true}),
                    aboutZ: Number(getComputedStyle(about).zIndex),
                    aboutInert: about.hasAttribute('inert'),
                    aboutAriaHidden: about.getAttribute('aria-hidden'),
                    dialogCount: dialogs.length,
                    dialogZ: top ? Number(getComputedStyle(top).zIndex) : null,
                    toastZ: Number(getComputedStyle(toast).zIndex),
                    acceptVisible: accept.checkVisibility({opacityProperty: true, visibilityProperty: true}),
                    acceptHitTest: accept.contains(hit),
                };
            })()`);
            await uiStill(b, 'about-with-incoming-request-390-dark');
            assert.equal(layering.aboutTarget, true, 'the About page must remain the :target while the request is open');
            assert.equal(layering.aboutVisible, true, 'the About page must stay rendered behind the request');
            assert.equal(layering.aboutInert, true, 'the inert modal isolation must still cover the About page');
            assert.equal(layering.aboutAriaHidden, 'true', 'the About page must stay hidden from assistive tech while the modal is open');
            assert.equal(layering.acceptVisible, true, 'the incoming request action must be rendered');
            assert(layering.dialogCount >= 1, 'the incoming request dialog must be open');
            assert(layering.dialogZ > layering.aboutZ,
                `the top modal must paint above the About page: dialog ${layering.dialogZ} vs About ${layering.aboutZ}`);
            assert(layering.toastZ > layering.dialogZ,
                `the toast layer must stay above the modal: toast ${layering.toastZ} vs dialog ${layering.dialogZ}`);
            // Hit testing still has to find the action (it is the accepted file flow); it is
            // recorded as interaction evidence only, never as proof that the action is visible.
            console.log(`R-011 layering: About z=${layering.aboutZ} (target=${layering.aboutTarget}, inert=${layering.aboutInert}); `
                + `top dialog z=${layering.dialogZ}; toast z=${layering.toastZ}; accept hit-test=${layering.acceptHitTest}`);
        },
    });

    const path = await waitForDownload(b, name => name === fixture.name);
    const received = await readFile(path);
    assert.equal(received.length, fixture.size);
    assert.equal(sha256(received), fixture.hash, 'the accepted file must arrive complete while the About page was open');

    phase = 'UI About page operability after the incoming transfer';
    await closeFileDialog(b, { trusted: true });
    await waitFor('file result hidden after the About-page transfer', () => b.cdp.eval(`!document.querySelector('#receive-file-dialog[show]')`));
    const restored = await b.cdp.eval(`(() => {
        const about = document.querySelector('#about');
        const close = about.querySelector('.close');
        const box = close.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return {
            target: about.matches(':target'),
            inert: about.hasAttribute('inert'),
            ariaHidden: about.getAttribute('aria-hidden'),
            closeVisible: close.checkVisibility({opacityProperty: true, visibilityProperty: true}),
            closeHit: close.contains(hit),
        };
    })()`);
    assert.equal(restored.target, true, 'the About page must still be open after the request closed');
    assert.equal(restored.inert, false, 'closing the modal must restore the About page from inert');
    assert.equal(restored.ariaHidden, null, 'closing the modal must restore the About page accessibility state');
    assert.equal(restored.closeVisible, true, 'the About page must be rendered again after the modal closes');
    assert.equal(restored.closeHit, true, 'the About page close control must be operable after the modal closes');

    await clickByMouse(b, aboutClose);
    await waitFor('About page closed from its own control', () => b.cdp.eval(`!document.querySelector('#about').matches(':target')`));
    const afterClose = await b.cdp.eval(`({
        hash: location.hash,
        aboutVisible: document.querySelector('#about').checkVisibility({opacityProperty: true, visibilityProperty: true}),
        leftoverInert: [...document.querySelectorAll('body > *[inert]')].length,
        toolsVisible: document.querySelector('#site-tools').checkVisibility({opacityProperty: true, visibilityProperty: true}),
    })`);
    assert.equal(afterClose.aboutVisible, false, 'closing About must hide the layer');
    assert.equal(afterClose.leftoverInert, 0, 'no background element may stay inert after the dialogs closed');
    assert.equal(afterClose.toolsVisible, true, 'the shell must be interactive again after closing About');

    await uiTheme(b, 'auto');
    await uiViewport(b);
    console.log('PASS: a real 64 KiB transfer accepted while About stayed open; the top modal paints above About, '
        + `under the toast (${layering.dialogZ} > ${layering.aboutZ}, < ${layering.toastZ}); download verified by SHA-256; `
        + 'About recovered and closed from its own control (desktop Chrome CSS viewport, no screen reader run)');
}

async function enterUiCode(context, dialog, code) {
    await waitFor('enabled code inputs', () => context.cdp.eval(visible(`${dialog}[show] .input-key-container input:enabled`)));
    await uiClick(context, `${dialog}[show] .input-key-container input:first-child`);
    // Use Chromium's text input for all characters; the production UI advances focus and submits.
    for (const text of code) await context.cdp.send('Input.insertText', { text });
}

async function uiRoomPortion(a, b) {
    phase = 'UI actual pairing and public room join between existing profiles';
    await uiViewport(a, 1440);
    await uiTheme(a, 'dark');
    const beforeMode = await uiHome(a, 'single', 1440, 'en', 'dark', false);
    const pair = '#pair-device-dialog';
    const room = '#public-room-dialog';
    await uiClick(a, '#pair-device');
    const code = await waitFor('generated six-digit pair code', () => a.cdp.eval(`document.querySelector('${pair}[show] .key')?.innerText.replaceAll(' ', '')`));
    assert.match(code, /^\d{6}$/);
    await uiClick(b, '#pair-device');
    await enterUiCode(b, pair, code);
    for (const context of [a, b]) await waitFor('actual paired-device badge', () => context.cdp.eval(`!document.querySelector('${pair}[show]') && ${visible('footer .badge-room-secret')}`));

    await uiClick(a, '#join-public-room');
    const roomCode = await waitFor('generated five-character room code', () => a.cdp.eval(`document.querySelector('${room}[show] .key')?.innerText.toLowerCase()`));
    assert.match(roomCode, /^[a-z]{5}$/);
    await uiClick(b, '#join-public-room');
    await enterUiCode(b, room, roomCode);
    for (const context of [a, b]) await waitFor('actual shared public room', () => context.cdp.eval(`!document.querySelector('${room}[show]')
        && sessionStorage.getItem('public_room_id') === ${JSON.stringify(roomCode)} && ${visible('footer .badge-room-public-id')}`));

    const wideMode = await uiHome(a, 'single', 1440, 'en', 'dark', false);
    await uiViewport(a, 320);
    await uiClearToastForEvidence(a);
    const showFooter = () => a.cdp.eval(`document.querySelector('footer').scrollIntoView({ block: 'end', behavior: 'instant' })`);
    await showFooter();
    const narrowMode = await uiHome(a, 'single', 320, 'en', 'dark', false);
    await uiStill(a, 'single-320-en-dark-room-badges');
    await uiLocale(a, 'ar');
    await showFooter();
    const rtlMode = await uiHome(a, 'single', 320, 'ar', 'dark', false);
    await uiStill(a, 'single-320-ar-dark-room-badges');
    if (options.ui) {
        const name = '#display-name';
        const savedName = await a.cdp.eval(`document.querySelector('${name}').innerText`);
        const setName = async value => {
            await uiClick(a, name);
            await a.cdp.eval(`(() => {
                window.getSelection().selectAllChildren(document.querySelector('${name}'));
                window.__loopbackProbe.editedName = new Promise(resolve => addEventListener('self-display-name-changed', e => resolve(e.detail), { once: true }));
            })()`);
            if (value) await a.cdp.send('Input.insertText', { text: value });
            else await uiKey(a, 'Backspace', 8);
            await uiKey(a, 'Enter', 13);
            assert.equal(await a.cdp.eval('window.__loopbackProbe.editedName'), value, 'local identity edit committed');
        };
        for (const value of ['Visual Fixture', `VisualFixture-${'W'.repeat(64)}`]) {
            await setName(value);
            const geometry = await a.cdp.eval(`(() => {
                const name = document.querySelector('${name}');
                const pen = document.querySelector('.edit-pen').getBoundingClientRect();
                const editor = name.getBoundingClientRect();
                const style = getComputedStyle(name);
                const firstLetter = document.createRange();
                firstLetter.setStart(name.firstChild, 0);
                firstLetter.setEnd(name.firstChild, 1);
                return { penLeft: pen.left, penRight: pen.right, editorLeft: editor.left, editorRight: editor.right,
                    textLeft: firstLetter.getBoundingClientRect().left, scrollLeft: name.scrollLeft,
                    nameDirection: style.direction, editorOverflow: style.overflowX, width: document.documentElement.clientWidth,
                    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
            })()`);
            assert.equal(geometry.nameDirection, 'ltr', 'Latin identity remains LTR within the Arabic page');
            assert.equal(geometry.overflow, 0, 'Arabic identity must not cause horizontal document overflow');
            assert.equal(geometry.editorOverflow, 'hidden', 'long names must be clipped inside the editor');
            assert(geometry.scrollLeft === 0 && geometry.textLeft >= geometry.editorLeft && geometry.textLeft < geometry.editorRight,
                `the unfocused identity editor must show the beginning of the name: ${JSON.stringify(geometry)}`);
            assert(geometry.penLeft >= 0 && geometry.penRight < geometry.editorLeft && geometry.editorRight <= geometry.width,
                `Arabic-page edit pen and editor must fit side by side without overlap: ${JSON.stringify(geometry)}`);
        }
        await uiClearToastForEvidence(a);
        await showFooter();
        await uiStill(a, 'single-320-ar-dark-long-local-name');
        await setName(savedName);
        await uiClearToastForEvidence(a);
        console.log('PASS: 320px Arabic local identity reserves a nonoverlapping edit-pen gutter for short and long Latin names');
        await uiClick(a, '#join-public-room');
        await uiModal(a, room, 'single-320-ar-dark-room-actions', ['button[type=submit]', '.leave-room', '[close]']);
        await uiClick(a, `${room}[show] [close]`);
        assert(await a.cdp.eval('!!sessionStorage.getItem("public_room_id")'), 'closing must not leave the joined room');
        console.log('PASS: 320px RTL room dialog keeps Join at the logical end and Close leaves membership intact');
    }
    await uiLocale(a, null);
    if (options.ui) assert.deepEqual([beforeMode, wideMode, narrowMode, rtlMode], ['row', 'column', 'column', 'column'],
        'The actual NAT panel switches row → column after real room badges appear and stays stacked in compact LTR/RTL');
    console.log(`PASS: paired/public room badges present after real join; NAT panel contents 1440:${beforeMode}→${wideMode}, 320:${narrowMode} (LTR)/${rtlMode} (RTL)`);

    const manage = '#edit-paired-devices-dialog';
    await uiOpenToolsIfNeeded(a, '#edit-paired-devices');
    await uiClick(a, '#edit-paired-devices');
    await waitFor('paired device in management dialog', () => a.cdp.eval(visible(`${manage}[show] .paired-device button`)));
    await uiModal(a, manage, 'single-320-en-dark-pair-management', ['.paired-device button', '[close]']);
    await uiClick(a, `${manage}[show] .paired-device button`);
    await uiClick(a, `${manage}[show] [close]`);
    await waitFor('unpair dialog closed and badge removed', () => a.cdp.eval(`!document.querySelector('${manage}[show]') && !${visible('footer .badge-room-secret')}`));
    await uiCloseTools(a);
    for (const context of [a, b]) {
        await uiClick(context, '#join-public-room');
        await uiClick(context, `${room}[show] .leave-room`);
        await waitFor('left joined room', () => context.cdp.eval(`!document.querySelector('${room}[show]') && !sessionStorage.getItem('public_room_id')`));
    }
    await waitFor('unpair propagated to other profile', () => b.cdp.eval(`!${visible('footer .badge-room-secret')}`));
    await uiTheme(a, 'auto');
    await uiViewport(a);
    console.log('PASS: paired-device management and unpair in browser; both profiles left the public room');
}

async function uiMultiPortion(a, b, port, proxyPort) {
    phase = 'UI multiple real peers and cleanup';
    const c = await openBrowser('ui-third', port, proxyPort, 'en-US');
    const channels = count => `document.querySelectorAll('x-peer').length === ${count} && [...document.querySelectorAll('x-peer')]
        .every(tile => pairDrop.peers.peers[tile.id]?._channel?.readyState === 'open')`;
    await Promise.all([a, b, c].map(context => waitFor('two actual visible peers with open channels', () => context.cdp.eval(channels(2)))));
    // Exercise a long, unbroken display name via the actual editor and peer update path.
    const longName = `VisualFixture-${'W'.repeat(64)}`;
    await uiClick(c, '#display-name');
    await c.cdp.send('Input.insertText', { text: longName });
    await uiKey(c, 'Enter', 13);
    await waitFor('long display name propagated over the host DataChannel', () => a.cdp.eval(`document.querySelector('x-peers').textContent.includes('${longName}')`));
    await uiViewport(a, 320);
    await uiTheme(a, 'light');
    await uiClearToastForEvidence(a);
    await uiHome(a, 'multi', 320, 'en', 'light', true);
    if (options.ui) {
        // Two real peers: the train must still move, stay concentric, and the reduced-motion
        // set must be identical to the peerless one -- otherwise it could read as state.
        const multiMotion = await uiRadarMotion(a, '320 two real peers');
        assertRadarMoving(multiMotion, '320 two real peers');
        const multiSettle = await uiRadarSettle(a, '320 two real peers');
        assertRadarConcentric(multiSettle, '320 two real peers');
        await uiStill(a, 'radar-peer-320-light');
        const { cdp } = a;
        await cdp.send('Emulation.setEmulatedMedia', { features: [
            { name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' },
        ] });
        const still = await cdp.eval(`(() => {
            const rings = [...document.querySelectorAll('.radar > .radar-ripple')];
            const vmax = Math.max(innerWidth, innerHeight);
            return {
                animations: document.getAnimations().filter(animation => animation.animationName === 'radar-ripple').length,
                opacities: rings.map(ring => Number(getComputedStyle(ring).opacity)),
                sizes: rings.map(ring => parseFloat(getComputedStyle(ring).width) / (0.92 * vmax)),
            };
        })()`);
        assert.equal(still.animations, 0, 'two peers must not start the reduced-motion rings');
        assert.deepEqual(still.opacities, Array(8).fill(0.14), 'the still rings keep their faint constant opacity with peers');
        const signature = still.sizes.map(size => Math.round(size * 1000) / 1000);
        assert.deepEqual(signature, radarStillSignature,
            `the reduced-motion decoration must not change with peers (${JSON.stringify(signature)} vs ${JSON.stringify(radarStillSignature)})`);
        await uiStill(a, 'radar-320-light-reduced-motion-with-peers');
        await cdp.send('Emulation.setEmulatedMedia', { features: [] });
        console.log('PASS: two real peers: rings still move, stay concentric, and the reduced-motion still set is unchanged');
    }
    if (options.ui) {
        for (const position of [1, 2]) {
            const selector = `x-peer:nth-of-type(${position}) label`;
            await a.cdp.eval(`document.querySelector('${selector}').scrollIntoView({ block: 'center', behavior: 'instant' })`);
            assert(await a.cdp.eval(`(() => {
                const label = document.querySelector('${selector}');
                const { x, y, width, height } = label.getBoundingClientRect();
                return label.contains(document.elementFromPoint(x + width / 2, y + height / 2));
            })()`), `peer label ${position} must remain reachable after scrolling`);
        }

        phase = 'UI ten-card document scroll with two real peers and eight layout-only clones';
        const fixture = await a.cdp.eval(`(() => {
            const list = document.querySelector('x-peers');
            const template = list.firstElementChild;
            for (let index = 0; index < 8; index++) {
                const clone = template.cloneNode(true);
                clone.removeAttribute('id');
                clone.setAttribute('data-layout-fixture', '');
                clone.setAttribute('aria-hidden', 'true');
                clone.querySelector('label')?.setAttribute('tabindex', '-1');
                list.append(clone);
            }
            return { peers: document.querySelectorAll('x-peer').length, connected: Object.keys(pairDrop.peers.peers).length };
        })()`);
        assert.deepEqual([fixture.peers, fixture.connected], [10, 2],
            'the layout fixture must render ten cards while keeping exactly the two real connections');
        try {
            for (const width of [320, 768, 1440]) {
                await uiViewport(a, width);
                const measured = await a.cdp.eval(`(() => {
                    scrollTo({ top: 0, behavior: 'instant' });
                    const list = document.querySelector('x-peers');
                    const tiles = [...document.querySelectorAll('x-peer')];
                    const boxes = tiles.map(tile => tile.getBoundingClientRect());
                    return {
                        width: document.documentElement.clientWidth,
                        viewport: innerHeight,
                        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                        documentHeight: document.documentElement.scrollHeight,
                        listScroll: list.scrollHeight - list.clientHeight,
                        fixtures: document.querySelectorAll('x-peer[data-layout-fixture]').length,
                        real: tiles.filter(tile => tile.id).length,
                        realChannelsOpen: tiles.filter(tile => tile.id).every(tile => pairDrop.peers.peers[tile.id]?._channel?.readyState === 'open'),
                        connected: Object.keys(pairDrop.peers.peers).length,
                        overlap: boxes.some((box, index) => boxes.slice(index + 1).some(other =>
                            box.left < other.right - 1 && box.right > other.left + 1 && box.top < other.bottom - 1 && box.bottom > other.top + 1)),
                        out: boxes.filter(box => box.width <= 0 || box.left < -1 || box.right > document.documentElement.clientWidth + 1),
                        reach: (() => {
                            const go = selector => {
                                const element = document.querySelector(selector);
                                element.scrollIntoView({ block: 'center', behavior: 'instant' });
                                const box = element.getBoundingClientRect();
                                const x = (box.left + box.right) / 2;
                                const y = Math.max(1, Math.min(innerHeight - 1, (box.top + box.bottom) / 2));
                                return { reachable: element.contains(document.elementFromPoint(x, y)), top: box.top, bottom: box.bottom };
                            };
                            const last = go('x-peer:last-of-type > label');
                            const lastScroll = scrollY;
                            const footer = go('#display-name');
                            return { last, lastScroll, footer, top: scrollY };
                        })(),
                    };
                })()`);
                assert.equal(measured.fixtures, 8, `${width}px: eight cards must be marked as layout-only clones`);
                assert.equal(measured.real, 2, `${width}px: exactly two cards must be real peers`);
                assert.equal(measured.connected, 2, `${width}px: clones must not create connections`);
                assert.equal(measured.realChannelsOpen, true, `${width}px: both real DataChannels must stay open`);
                assert.equal(measured.overflow, 0, `${width}px: ten cards must not overflow horizontally; ${JSON.stringify(measured.out)}`);
                assert.equal(measured.overlap, false, `${width}px: device cards must not overlap each other`);
                assert(measured.listScroll <= 1, `${width}px: ten cards must use document scrolling, not an inner card scroller`);
                assert.equal(measured.reach.last.reachable, true, `${width}px: the tenth card must stay reachable after scrolling`);
                assert.equal(measured.reach.footer.reachable, true, `${width}px: the page footer must stay reachable after scrolling`);
                if (width === 320) {
                    assert(measured.documentHeight > measured.viewport && measured.reach.lastScroll > 0,
                        `320px: ten cards must require real document scrolling (${JSON.stringify(measured.reach)})`);
                    // The decorative waves are position:fixed and re-anchored on scroll; a stale
                    // offset would park every ring over the device cards instead of the core.
                    // Measure the rendered boxes after the scroll has settled.
                    await a.cdp.eval(`scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * 0.6), behavior: 'instant' })`);
                    const scrollSettle = await uiRadarSettle(a, '320 scrolled ten-card page');
                    assertRadarConcentric(scrollSettle, '320 scrolled ten-card page');
                    assert.equal(await a.cdp.eval(`scrollY > 0`), true, '320px: the anchor check needs a scrolled document');
                    assert.equal(await a.cdp.eval(`document.documentElement.scrollWidth - document.documentElement.clientWidth`), 0,
                        '320px: the scrolled ten-card page must still avoid horizontal overflow');
                    assert.match(await a.cdp.eval(`document.documentElement.style.getPropertyValue('--radar-halo-y').trim()`),
                        /^-?\d+px$/, '320px: the halo y anchor must stay a written pixel value while scrolling');
                    await a.cdp.eval(`scrollTo({ top: 0, behavior: 'instant' })`);
                }
                console.log(`PASS: ten rendered cards (two real peers + eight layout-only clones) keep natural document scroll, `
                    + `horizontal fit and reachable last card/footer at ${width}px`);
            }
        } finally {
            await a.cdp.eval(`document.querySelectorAll('x-peer[data-layout-fixture]').forEach(tile => tile.remove());
                scrollTo({ top: 0, behavior: 'instant' })`);
            const restored = await a.cdp.eval(`({
                peers: document.querySelectorAll('x-peer').length,
                connected: Object.keys(pairDrop.peers.peers).length,
            })`);
            assert.deepEqual(restored, { peers: 2, connected: 2 }, 'the layout fixture must be removed without touching the two real peers');
        }
    }
    // Item 1 + 3: a device leaving is the same in-place reflow as one arriving.
    // Sample every frame of the two-peer -> one-peer swap, not only its settled end.
    // The window starts only after the ten-card scroll fixture has been restored and
    // the page is back at the top: otherwise a programmatic scrollTo would be
    // measured as part of the departure.
    if (options.ui) {
        await uiRadarScrollFrames(a, 'pre-departure quiescence check');
        const backToTop = await uiRadarSettle(a, 'anchor settled after restoring scroll');
        assertRadarConcentric(backToTop, 'anchor settled after restoring scroll');
        await delay(120);
        await uiRadarFrameWindowStart(a);
    }
    await c.cdp.send('Browser.close');
    await Promise.all([a, b].map(context => waitFor('return to a single peer after third profile closes', () => context.cdp.eval(channels(1)))));
    if (options.ui) {
        const departure = await uiRadarFrameWindowStop(a);
        const departureSummary = assertRadarFrameWindow(departure, 'peer departure from two peers to one',
            { transition: { before: 2, after: 1 } });
        console.log(`PASS: peer departure: ${departureSummary.samples} frame(s) sampled across the two -> one peer swap, `
            + `worst ring-to-core offset ${departureSummary.worst?.toFixed(2)} px (${RADAR_FRAME_TOLERANCE} px allowed, `
            + `${departureSummary.broken.length} offending frame(s))`);
    }
    await uiTheme(a, 'auto');
    await uiViewport(a);
    console.log('PASS: UI with two distinct real peers and open channels; closing the temporary third profile removes its tiles');
}

async function normalPortion(a, b, port, proxyPort) {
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
    if (options.ui) {
        // The window opened at the end of the empty state: every frame of the first
        // real peer arriving had to stay concentric too, not only the settled one.
        phase = 'UI first real peer: every rendered frame stays on the core';
        const arrival = await uiRadarFrameWindowStop(a);
        const arrivalSummary = assertRadarFrameWindow(arrival, 'first real peer arrival',
            { transition: { before: 0, after: 1 } });
        console.log(`PASS: first real peer arrival: ${arrivalSummary.samples} frame(s) sampled across the empty -> one-peer `
            + `swap, worst ring-to-core offset ${arrivalSummary.worst?.toFixed(2)} px `
            + `(${RADAR_FRAME_TOLERANCE} px allowed, ${arrivalSummary.broken.length} offending frame(s))`);
        // The second profile has its own boot; it is a real first screen too.
        await uiRadarBootFrames(b, 'second profile: navigation to the first interactive screen');
    }

    if (uiEnabled && radarPeerBaseline) {
        // R-001: the same 390px window that measured the empty state must stay
        // concentric once the first real peer swaps x-no-peers for x-peers. This is
        // the in-place reflow a #center-only ResizeObserver misses.
        phase = 'UI first real peer in the same 390px window: rendered rings stay on the core';
        const arrived = await uiRadarSettle(a, '390 first real peer');
        assertRadarConcentric(arrived, '390 first real peer');
        const before = radarPeerBaseline.sample;
        const after = arrived.sample;
        assert.equal(after.rings.length, before.rings.length, 'a peer must not add or remove decorative rings');
        assert(Math.abs(after.core[1] - before.core[1]) > 5,
            `the peer list must actually move the radar core between the samples `
            + `(before ${before.core[1]}, after ${after.core[1]})`);
        const shift = Math.round((after.core[1] - before.core[1]) * 10) / 10;
        const peerMotion = await uiRadarMotion(a, '390 first real peer');
        assertRadarMoving(peerMotion, '390 first real peer');
        await uiStill(a, 'radar-peer-390-light');

        await uiViewport(a, 1440);
        const wide = await uiRadarSettle(a, '1440 first real peer');
        assertRadarConcentric(wide, '1440 first real peer');
        const wideMotion = await uiRadarMotion(a, '1440 first real peer');
        assertRadarMoving(wideMotion, '1440 first real peer');
        await uiStill(a, 'radar-peer-1440-light');
        await uiViewport(a);
        await uiTheme(a, 'auto');
        radarPeerBaseline = null;
        console.log(`PASS: first real peer moved the radar core by ${shift} px at 390px; every rendered ring stayed `
            + `on the core (worst ${arrived.tolerance.toFixed(2)} px) and at 1440px (worst ${wide.tolerance.toFixed(2)} px); `
            + `progress kept advancing (${Math.round(peerMotion.elapsed)} ms / ${Math.round(wideMotion.elapsed)} ms)`);
    }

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
    if (uiEnabled) {
        // Undo the legacy geometry fixture. UI evidence then starts with real discovery state.
        await a.cdp.eval(`for (const selector of ['.badge-room-secret', '.badge-room-public-id']) {
            document.querySelector('footer ' + selector).hidden = true;
        }`);
        await uiSinglePortion(a);
        if (options.ui) await uiLocaleCoveragePortion(a);
        await uiRoomPortion(a, b);
        if (options.ui) await uiDialogAccessibilityPortion(a);
        if (options.ui) await uiAboutIncomingPortion(a, b);
        await uiMultiPortion(a, b, port, proxyPort);
    }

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
    if (uiEnabled) {
        await uiViewport(b, 390);
        await uiTheme(b, 'dark');
    }
    await sendFiles(a, b, [outgoing], { beforeAccept: uiEnabled ? () => uiModal(b, '#receive-request-dialog',
        'single-390-en-dark-file-request', ['#accept-request', '#decline-request']) : undefined });
    const path = await waitForDownload(b, name => name === fileName);
    const received = await readFile(path);
    assert.equal(received.length, bytes.length);
    assert.equal(sha256(received), sha256(bytes));
    console.log(`PASS: accepted file transfer downloaded ${received.length} B, SHA-256 ${sha256(received)}`);
    if (uiEnabled) {
        phase = 'UI actual file result and close';
        await uiModal(b, '#receive-file-dialog', 'single-390-en-dark-file-result', ['#download-btn', '[close]']);
        // The stream regression expects this exact result slot open at entry.
        if (!options.stream) {
            await closeFileDialog(b, { trusted: true });
            await waitFor('file result hidden', () => b.cdp.eval(`!document.querySelector('#receive-file-dialog[show]')`));
            await uiTheme(b, 'auto');
        }
        await uiViewport(b);
    }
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

async function sendFiles(sender, receiver, files, { timeout = 15_000, waitForDialog = true, dialogSelector = downloadSelector, beforeAccept } = {}) {
    const { root } = await sender.cdp.send('DOM.getDocument');
    const { nodeId } = await sender.cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'x-peer input[type=file]' });
    assert(nodeId, 'Peer file input not found');
    await sender.cdp.send('DOM.setFileInputFiles', { nodeId, files });
    if (beforeAccept) await beforeAccept();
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
    assert.deepEqual(initial.names, ['pairdrop-cache-v1.12.4-wispdrop.3'], 'only the current app cache generation remains');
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
    assert.match(zipDownload.suggestedFilename, /^WispDrop_files_\d{8}_\d{4}\.zip$/,
        'multi-file ZIP keeps the current WispDrop download name');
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
    if (options.uiScreenshots) {
        uiScreenshots = await createUiEvidenceDirectory();
        console.log(`UI ${options.uiBaseline ? 'baseline' : 'candidate'} PNGs: ${uiScreenshots}`);
    }
    phase = 'launch fresh browser profiles';
    const a = await openBrowser('normal-gb', port, proxyPort, 'en-GB');
    if (uiEnabled) console.log(`UI evidence source: ${process.version}; ${a.version}; root ${root}; CSS viewport at 1× device scale`);
    if (uiEnabled) await uiEmptyPortion(a);
    phase = 'launch second fresh browser profile';
    const b = await openBrowser('normal-us', port, proxyPort, 'en-US');
    console.log(`Loopback browser smoke: ${process.version}; ${a.version}; app http://${loopback}:${port}/; root ${root}`);
    await normalPortion(a, b, port, proxyPort);
    let downloadProbe;
    if (options.stream || options.resume || options.downloadLifecycle || options.downloadFallback) {
        phase = 'attach CDP to receiver app Service Worker and observe native downloads';
        downloadProbe = await observeOpfsDownloads(b);
    }
    if (options.stream) {
        await streamPortion(a, b, downloadProbe);
        if (uiEnabled) await uiTheme(b, 'auto');
    }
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
