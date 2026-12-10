import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, rmSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

// Shell-generation and service-worker handover gate for the PWA.
//
// Run with Node 24 and a locally installed Chromium:
//   node dev/checks/pwa-shell-upgrade.mjs [--old-ref <commit|tag>] [--browser <path>]
//       [--static-only] [--keep]
//
// It serves a real previous release ("old", default the T-0009 baseline commit) and the
// current working tree ("new") from ONE loopback origin, switching the document root to
// imitate a deployment, with a fresh temporary Chromium profile. It checks: a first
// install takes control immediately, an upgrade waits for the windows of the previous
// generation, a document always receives one shell generation (including pair/share
// queries that bypass the cache), the new precache is complete, offline reload works, and
// which rollback shapes are safe. No production host, no user data, no dependency install.
//
// --old-ref accepts a commit or a release tag, so the fixture can upgrade from the shape
// that is actually published:
//   - a pre-T-0009 shell (default): unversioned asset URLs, no data-shell-generation and an
//     unconditional skipWaiting() on install;
//   - a versioned shell (v1.12.0 and later): data-shell-generation in index.html, `?g=<token>`
//     asset URLs, and an install that only skips waiting on a first install.
// Both are exported from git, never read from the working tree, and every byte comparison
// below is derived from the two trees instead of hardcoded to one release.
//
// --static-only stops after the static gate (token, inventory, request policy, release
// delta). The browser phases need a frozen candidate, and a static regression should be
// visible without launching Chromium.
const checkout = fileURLToPath(new URL('../..', import.meta.url));
const options = {oldRef: '32b14bacb7df7667a4e61c646912fb1328ae58d0', browser: process.env.BROWSER_BIN};
for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === '--keep') options.keep = true;
    else if (arg === '--static-only') options.staticOnly = true;
    else if (['--old-ref', '--browser'].includes(arg) && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) {
        options[arg.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = process.argv[++i];
    } else throw new Error(`Unknown or incomplete option: ${arg}`);
}

const loopback = '127.0.0.1';
// Resolved after the release descriptors are known: the static gate must run without a
// browser, so a missing Chromium only fails the phases that launch it.
const findBrowser = () => options.browser ?? [
    ...[process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
        .filter(Boolean).flatMap(base => [
            join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'),
            join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        ]),
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
].find(path => existsSync(path));

// Shell files whose bytes identify a generation. Every file here is compared across the two
// releases; which of them the gate requires to differ is decided by content below, because a
// published previous release may legitimately share untouched language or supporting files
// with the candidate.
const shellFiles = ['index.html', 'manifest.json', 'styles/styles-main.css', 'styles/styles-deferred.css',
    'scripts/main.js', 'scripts/localization.js', 'scripts/ui-main.js', 'scripts/ui.js',
    'scripts/network.js', 'lang/en.json', 'lang/de.json'];

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
// Line endings are a checkout artifact, not a release difference: a Windows worktree can
// carry CRLF while the git tree (and therefore the published image) is LF. The release-delta
// proof below must look at content, or CRLF noise alone would "prove" a delta that does not
// exist. Served-byte identity is still compared with the exact sha256 above, because there
// the question is precisely which bytes the browser received.
const contentSha256 = bytes => sha256(Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n')));
const work = await mkdtemp(join(tmpdir(), 'wispdrop-pwa-shell-'));
const cleanups = [];
const exceptions = [];
const spawned = [];
let cleaned = false;
let phase = 'startup';

// A failed assertion aborts a top-level await before the tail cleanup, so guarantee that
// THIS run's Chromium and THIS run's temporary directory are released (never a host
// browser or user directory). The normal path clears `cleaned` after its own cleanup.
process.on('exit', code => {
    if (cleaned) return;
    if (code !== 0) console.error(`FAIL during phase: ${phase}`);
    for (const child of spawned) {
        try { child.kill(); } catch (_) { /* already gone */ }
    }
    if (spawned.length) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
    if (!options.keep) {
        try { rmSync(work, {recursive: true, force: true, maxRetries: 10, retryDelay: 100}); } catch (_) {}
    }
});

function run(command, args, cwd) {
    const result = spawnSync(command, args, {cwd, encoding: 'buffer', maxBuffer: 64 * 1024 * 1024, windowsHide: true});
    assert.equal(result.status, 0, `${command} ${args.join(' ')} failed: ${result.stderr?.toString() ?? ''}`);
    return result.stdout;
}

// Extract a `git archive` tar in Node: no external tar, no dependency install.
function untar(buffer) {
    const files = new Map();
    let offset = 0;
    while (offset + 512 <= buffer.length) {
        const header = buffer.subarray(offset, offset + 512);
        const name = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
        if (!name) break;
        const size = parseInt(header.subarray(124, 136).toString('utf8').replace(/\0.*$/, '').trim() || '0', 8);
        const type = header.subarray(156, 157).toString('utf8');
        const prefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/, '');
        offset += 512;
        const path = (prefix ? `${prefix}/${name}` : name).replace(/^\.\//, '');
        if (type === '0' || type === '\0' || type === '') files.set(path, buffer.subarray(offset, offset + size));
        offset += Math.ceil(size / 512) * 512;
    }
    return files;
}

async function exportRef(ref) {
    // A commit export, never the workspace: the gate must stay reproducible after the
    // candidate is committed (HEAD would otherwise already contain the new generation).
    // `-c core.autocrlf=false` is required, not cosmetic: git archive would otherwise apply
    // the host's line-ending conversion, so the exported release would not be byte-identical
    // to what was published, and every "old bytes" vs "new bytes" comparison below would be
    // satisfied by CRLF noise alone.
    const files = untar(run('git', ['-c', 'core.autocrlf=false', '-C', checkout, 'archive', '--format=tar', ref, 'public'],
        checkout));
    const target = await mkdtemp(join(work, 'release-old-'));
    for (const [path, body] of files) {
        if (!path.startsWith('public/')) continue;
        const file = join(target, path.slice('public/'.length));
        await mkdir(dirname(file), {recursive: true});
        await writeFile(file, body);
    }
    return target;
}

function resolveCommit(ref) {
    // Resolve to an object id first so a user-supplied ref can never be read as a git
    // archive option (for example "--output=...").
    const result = spawnSync('git',
        ['-C', checkout, 'rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`],
        {encoding: 'utf8', windowsHide: true});
    assert.equal(result.status, 0, `--old-ref must resolve to a commit: ${ref}`);
    const commit = result.stdout.trim();
    assert.match(commit, /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/, `unexpected commit id for ${ref}`);
    return commit;
}

const hashTree = async (root, files) => Object.fromEntries(await Promise.all(
    files.map(async file => [file, sha256(await readFile(join(root, file)))])));
const contentTree = async (root, files) => Object.fromEntries(await Promise.all(
    files.map(async file => [file, contentSha256(await readFile(join(root, file)))])));
const oldCommit = resolveCommit(options.oldRef);
const oldDir = await exportRef(oldCommit);
const newDir = join(checkout, 'public');
const oldHashes = await hashTree(oldDir, shellFiles);
const newHashes = await hashTree(newDir, shellFiles);
const oldContent = await contentTree(oldDir, shellFiles);
const newContent = await contentTree(newDir, shellFiles);

// The gate compares *bytes*, so the release delta has to be proven, not assumed: a release
// that only bumps its token would make every "serves old/new bytes" assertion vacuous.
// Which files changed depends on the release being upgraded from (from the pre-T-0009
// baseline every shell file changes; from v1.12.0 only HTML, one core UI script and one
// core stylesheet do), so the rule is expressed as groups instead of a fixed list: the HTML
// must differ, and at least one core UI script and one core stylesheet must differ. The
// language catalogs and untouched supporting scripts may be identical between the two
// releases, which is exactly what a real minor release looks like.
const coreScripts = ['scripts/main.js', 'scripts/ui.js', 'scripts/ui-main.js', 'scripts/localization.js',
    'scripts/network.js'];
const coreStyles = ['styles/styles-main.css', 'styles/styles-deferred.css'];
const differing = shellFiles.filter(file => oldHashes[file] !== newHashes[file]);
const identical = shellFiles.filter(file => oldHashes[file] === newHashes[file]);
const contentDiffering = shellFiles.filter(file => oldContent[file] !== newContent[file]);
assert.ok(contentDiffering.includes('index.html'),
    `index.html must differ between ${oldCommit} and the candidate in content, not line endings: ` +
    'the release delta is not real');
for (const [group, files] of [['core UI script', coreScripts], ['core stylesheet', coreStyles]]) {
    assert.ok(files.some(file => contentDiffering.includes(file)),
        `at least one ${group} (${files.join(', ')}) must differ between ${oldCommit} and the ` +
        'candidate in content: the release delta is not real');
}
// Where the two trees differ only by line endings, the byte gate below can decide a document
// is "new" from CRLF alone. Reports must therefore name the sampled files by content.
const contentOnly = differing.filter(file => !contentDiffering.includes(file));

// ---- static gate: declared inventory, the token, and the unchanged request policy ----
function parseQuotedArray(source, target) {
    const views = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
    const match = new RegExp(`\\b${target}\\s*=\\s*\\[([\\s\\S]*?)\\]\\s*;`).exec(views);
    assert.ok(match, `expected a literal ${target} array in the service worker`);
    return [...match[1].matchAll(/'([^']+)'/g)].map(item => item[1]);
}

const newSw = await readFile(join(newDir, 'service-worker.js'), 'utf8');
const oldSw = await readFile(join(oldDir, 'service-worker.js'), 'utf8');
const newHtml = await readFile(join(newDir, 'index.html'), 'utf8');
const oldHtml = await readFile(join(oldDir, 'index.html'), 'utf8');
const token = /data-shell-generation="([^"]+)"/.exec(newHtml)?.[1];
assert.ok(token, 'index.html declares data-shell-generation');
assert.match(newSw, new RegExp(`const cacheVersion = 'v${token.replaceAll('.', '\\.')}';`),
    'the shell generation and the cache version are the same release token');

// How the previous release is shaped decides what an "old" document looks like. A versioned
// shell (v1.12.0+) declares a token and `?g=` asset URLs; a pre-T-0009 shell does not.
// Detected from the exported tree, so --old-ref may name either kind of release.
const oldToken = /data-shell-generation="([^"]+)"/.exec(oldHtml)?.[1] ?? null;
const oldIsVersioned = oldToken !== null;
if (oldIsVersioned) {
    // A versioned previous release must agree with its own worker, otherwise the byte
    // expectations for its unversioned and versioned URLs would be meaningless.
    assert.match(oldSw, new RegExp(`const cacheVersion = 'v${oldToken.replaceAll('.', '\\.')}';`),
        `the previous release ${options.oldRef} declares generation ${oldToken} in HTML and worker`);
    assert.notEqual(oldToken, token, 'the previous release and the candidate must be different generations');
}
const declared = parseQuotedArray(newSw, 'relativePathsToCache');
const sharedPrefixes = parseQuotedArray(newSw, 'unversionedPathPrefixes');
const isShared = path => sharedPrefixes.some(prefix => path === prefix || path.startsWith(prefix));
const keyOf = path => isShared(path) ? path : `${path}?g=${token}`;
// Install caches the shell layer only. The default language bundle belongs to it because
// the document preloads it and every translation falls back to it; the other languages are
// filled after activation and on first use. Both layers together still cover the whole
// declared inventory, which the static assertions below keep honest.
const defaultLanguage = /const defaultLanguagePath = '([^']+)';/.exec(newSw)[1];
const isLanguage = path => path.startsWith('lang/');
const expectedPrecache = new Set(declared
    .filter(path => !isLanguage(path) || path === defaultLanguage)
    .map(keyOf));
const deferredPrecache = declared
    .filter(path => isLanguage(path) && path !== defaultLanguage)
    .map(keyOf);
assert.deepEqual(deferredPrecache.filter(path => !path.startsWith('lang/')), [],
    'only language bundles leave the install layer');
assert.equal(expectedPrecache.size + deferredPrecache.length, declared.length,
    'the install and background layers cover the declared inventory exactly once');

// The UI request policy must be untouched: route order, share target, private queries and
// their network-first handling stay exactly what the reviewed candidate shipped.
for (const line of [
    'if (opfsDownload.route(event)) return;',
    'else if (event.request.method === "POST") {',
    'else if (privateQueryKeys.some(key => requestUrl.searchParams.has(key))) {',
    'event.respondWith(fromNetworkForPrivateUrl(event.request, requestUrl));',
    "const privateQueryKeys = ['pair_key', 'room_id', 'base64text', 'base64zip', 'share_target'];",
]) assert.ok(newSw.includes(line), `service worker must keep: ${line}`);

// Only these published lines may disappear from the previous worker: the generation token,
// the two deliberately dropped precache entries (only when this candidate still drops
// them), the unconditional immediate takeover, the inventory line that now feeds the
// versioned precache list, and the install log that now reports the shell layer instead of
// the whole inventory. A versioned predecessor keeps its gate, so no other line is allowed
// to vanish there either.
for (const line of oldSw.split(/\r?\n/).map(value => value.trim())
    .filter(value => value && !newSw.includes(value))) {
    assert.ok([
        /^const cacheVersion = 'v[\d.]+-wispdrop\.\d+';$/,
        /^'scripts\/worker\/canvas-worker\.js',$/,
        /^'fonts\/OpenSans\/static\/OpenSans-Medium\.ttf',$/,
        /^self\.skipWaiting\(\);$/,
        /^\.addAll\(relativePathsToCache\)$/,
        /^console\.log\('All files cached for sw:', cacheVersion\);$/,
    ].some(allowed => allowed.test(line)), `unexpected removal from the service worker: ${line}`);
}

if (options.staticOnly) {
    console.log(`PASS: static gate (old ${options.oldRef} = ${oldIsVersioned ? `versioned ${oldToken}` : 'unversioned'}, ` +
        `new ${token}); content differs in ${JSON.stringify(contentDiffering)}` +
        `; identical ${JSON.stringify(identical)}` +
        (contentOnly.length ? `; line endings only ${JSON.stringify(contentOnly)}` : ''));
    if (options.keep) console.log(`Evidence kept in ${work}`);
    else await rm(work, {recursive: true, force: true, maxRetries: 3}).catch(() => {});
    cleaned = true;
    process.exit(0);
}

// ---- fixtures: one origin, two docroots, a temporary profile ----
const browser = findBrowser();
assert(browser && existsSync(browser), 'Local Chromium binary not found. Supply --browser <path> or BROWSER_BIN.');
const types = new Map([['.html', 'text/html'], ['.js', 'text/javascript'], ['.mjs', 'text/javascript'],
    ['.css', 'text/css'], ['.json', 'application/json'], ['.svg', 'image/svg+xml'], ['.png', 'image/png'],
    ['.mp3', 'audio/mpeg'], ['.ogg', 'audio/ogg'], ['.ttf', 'font/ttf'], ['.txt', 'text/plain']]);
function fixtureHandler(originState) {
    return async (request, response) => {
        originState.requests++;
        try {
            const path = new URL(request.url, `http://${loopback}`).pathname;
            if (path === '/config') {
                response.writeHead(200, {'content-type': 'application/json', 'cache-control': 'no-store'});
                return response.end(JSON.stringify({signalingServer: false, buttons: {}}));
            }
            // Resolve inside the active docroot and reject anything that escapes it, even
            // after percent-decoding: the fixture serves temporary trees, never the host.
            const root = resolve(originState.docroot);
            const decoded = decodeURIComponent(path === '/' ? '/index.html' : path);
            const file = resolve(root, `.${decoded}`);
            const inside = relative(root, file);
            if (!inside || inside.startsWith('..') || isAbsolute(inside)) {
                response.writeHead(404, {'cache-control': 'no-store'});
                return response.end();
            }
            const body = await readFile(file);
            response.writeHead(200, {
                'content-type': types.get(file.slice(file.lastIndexOf('.'))) ?? 'application/octet-stream',
                'cache-control': 'no-store',
            });
            response.end(body);
        } catch {
            response.writeHead(404, {'cache-control': 'no-store'});
            response.end();
        }
    };
}
async function startOrigin(docroot) {
    const originState = {docroot, requests: 0};
    const server = createServer(fixtureHandler(originState));
    server.listen(0, loopback);
    await new Promise(resolve => server.once('listening', resolve));
    cleanups.push(() => new Promise(resolve => server.close(resolve)));
    return {origin: `http://${loopback}:${server.address().port}/`, state: originState, server};
}
const mainOrigin = await startOrigin(oldDir);
const state = mainOrigin.state;
const origin = mainOrigin.origin;

// A loopback sink that destroys every connection: Chromium's non-loopback traffic cannot
// reach an external service even if a fresh profile tries. Loopback is excluded from the
// proxy by Chromium, so the fixture origin stays direct.
const denyProxy = createServer(socket => socket.destroy());
denyProxy.listen(0, loopback);
await new Promise(resolve => denyProxy.once('listening', resolve));
cleanups.push(() => new Promise(resolve => denyProxy.close(resolve)));
const proxyPort = denyProxy.address().port;

function launch(binary, args) {
    const child = spawn(binary, args, {stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true});
    spawned.push(child);
    let output = '';
    for (const pipe of [child.stdout, child.stderr]) pipe.on('data', chunk => { output = (output + chunk).slice(-4000); });
    const closed = new Promise(resolve => child.once('close', resolve));
    cleanups.push(async () => {
        if (child.exitCode === null && child.signalCode === null) child.kill();
        await closed;
    });
    return {child, output: () => output};
}

const profile = join(work, 'profile');
await mkdir(profile, {recursive: true});
launch(browser, ['--headless', '--remote-debugging-port=0', `--remote-debugging-address=${loopback}`,
    `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-component-update', '--disable-sync', '--disable-crash-reporter', '--disable-quic',
    `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${loopback}`,
    `--proxy-server=http://${loopback}:${proxyPort}`, 'about:blank']);

async function waitFor(description, probe, timeout = 25_000) {
    const end = Date.now() + timeout;
    let last;
    do {
        try { const value = await probe(); if (value) return value; } catch (error) { last = error; }
        await delay(75);
    } while (Date.now() < end);
    throw new Error(`Timed out waiting for ${description}${last ? ` (${last.message})` : ''}`);
}

async function connectCdp(url) {
    const socket = new WebSocket(url);
    await Promise.race([
        new Promise((resolve, reject) => {
            socket.addEventListener('open', resolve, {once: true});
            socket.addEventListener('error', () => reject(new Error('CDP websocket failed to open')), {once: true});
        }),
        delay(5000).then(() => { throw new Error('Timed out opening CDP websocket'); }),
    ]);
    cleanups.push(() => { if (socket.readyState < WebSocket.CLOSING) socket.close(); });
    let nextId = 0;
    const pending = new Map();
    const listeners = new Map();
    socket.addEventListener('message', event => {
        const reply = JSON.parse(event.data);
        if (!reply.id) {
            for (const listener of listeners.get(reply.method) ?? []) listener(reply.params, reply.sessionId);
            return;
        }
        const entry = pending.get(reply.id);
        if (!entry) return;
        pending.delete(reply.id);
        if (reply.error) entry.reject(new Error(`${entry.method}: ${reply.error.message}`));
        else entry.resolve(reply.result);
    });
    socket.addEventListener('close', () => {
        for (const entry of pending.values()) entry.reject(new Error(`CDP closed during ${entry.method}`));
    });
    return {
        on(method, listener) {
            if (!listeners.has(method)) listeners.set(method, []);
            listeners.get(method).push(listener);
        },
        async send(method, params = {}, sessionId) {
            const id = ++nextId;
            return new Promise((resolve, reject) => {
                pending.set(id, {method, resolve, reject});
                socket.send(JSON.stringify({id, method, params, sessionId}));
                setTimeout(() => {
                    if (pending.delete(id)) reject(new Error(`CDP timed out: ${method}`));
                }, 15_000);
            });
        },
    };
}

const endpoint = await waitFor('DevTools endpoint', async () => {
    try {
        const [port, path] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/);
        return port && path ? {port: Number(port), path} : null;
    } catch (error) {
        if (error.code === 'ENOENT' || (process.platform === 'win32' && error.code === 'EBUSY')) return null;
        throw error;
    }
});
const cdp = await connectCdp(`ws://${loopback}:${endpoint.port}${endpoint.path}`);
cleanups.push(() => cdp.send('Browser.close').catch(() => {}));
// Browser-level connection only: Page/Network are enabled per attached page target below.
cdp.on('Runtime.exceptionThrown', params => {
    exceptions.push({
        sessionId: params.sessionId,
        text: (params.exceptionDetails?.exception?.description ?? params.exceptionDetails?.text ?? 'exception').split('\n')[0],
    });
});

async function openPage(url) {
    const {targetId} = await cdp.send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await cdp.send('Target.attachToTarget', {targetId, flatten: true});
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Network.enable', {}, sessionId);
    await cdp.send('Page.navigate', {url}, sessionId);
    const page = {
        url, sessionId, targetId,
        exceptions: () => exceptions.filter(entry => entry.sessionId === sessionId).map(entry => entry.text),
        eval: async expression => {
            const result = await cdp.send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true}, sessionId);
            if (result.exceptionDetails) {
                throw new Error(result.exceptionDetails.exception?.description?.split('\n')[0] ?? result.exceptionDetails.text);
            }
            return result.result.value;
        },
        close: async () => {
            await cdp.send('Target.closeTarget', {targetId}).catch(() => {});
        },
        reload: async () => {
            await cdp.send('Page.reload', {ignoreCache: false}, sessionId);
            await waitFor(`${url} reload`, () => page.eval('document.readyState').then(value => value === 'complete'));
        },
        offline: offline => cdp.send('Network.emulateNetworkConditions',
            {offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1}, sessionId),
    };
    await waitFor(`${url} document`, () => page.eval('document.readyState').then(value => value === 'complete'));
    return page;
}

const APP_READY = `(() => {
    try {
        return typeof pairDrop !== 'undefined' && !!pairDrop && !!pairDrop.peers &&
            !!pairDrop.localization && typeof PeersManager === 'function' && typeof AboutUI === 'function';
    } catch (_) { return false; }
})()`;

// A document is classified from the URLs it actually references: a shell file is sampled
// through the exact script/style/language URL in its own DOM, so an unversioned URL must
// return the previous release's bytes and a `?g=<token>` URL the deployed release's bytes.
const reportExpression = `(async () => {
    const token = document.documentElement.dataset.shellGeneration ?? null;
    const digest = async url => {
        const response = await fetch(url);
        return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await response.arrayBuffer()))]
            .map(byte => byte.toString(16).padStart(2, '0')).join('');
    };
    const urls = new Map();
    for (const element of document.querySelectorAll('script[src], link[rel=stylesheet], link[rel=preload][as=fetch]')) {
        const url = new URL(element.src || element.href);
        if (!/^\\/(scripts|styles|lang)\\//.test(url.pathname)) continue;
        urls.set(url.pathname.slice(1), url.pathname + url.search);
    }
    const resources = [];
    for (const [path, url] of urls) resources.push({path, url, hash: await digest(url)});
    const registration = await navigator.serviceWorker.getRegistration();
    let app = false;
    try { app = ${APP_READY}; } catch (_) {}
    return {
        token, resources, app,
        controller: !!navigator.serviceWorker.controller,
        waiting: registration?.waiting?.state ?? null,
        caches: (await caches.keys()).sort(),
        newShell: !!document.querySelector('.site-header'),
        oldShell: !!document.querySelector('header.row-reverse'),
    };
})()`;

const report = page => page.eval(reportExpression);
const waitApp = page => waitFor(`${page.url} app shell`, () => page.eval(APP_READY));
const cacheKeys = page => page.eval('caches.keys().then(keys => keys.sort())');
const deploy = directory => { state.docroot = directory; };
const versionOf = source => /cacheVersion = 'v([^']+)'/.exec(source)[1];
const cacheNameOf = version => `pairdrop-cache-v${version}`;
const oldVersion = versionOf(oldSw);
const newVersion = versionOf(newSw);
const triggerUpdate = page => page.eval(
    'navigator.serviceWorker.getRegistration().then(registration => registration.update()).then(() => true)');
// targetVersion is the generation that is being installed (the new one on an upgrade, the
// previous one on a rollback): an ungated worker replaces the cache under its open window.
const waitWaiting = async (page, targetVersion) => {
    // Settle on either outcome so an ungated build fails with a clear message instead of
    // looking like a fixture timeout.
    const settled = await waitFor('the new worker to finish installing', async () => {
        const value = await report(page);
        return value.waiting === 'installed' || value.caches.join() === cacheNameOf(targetVersion)
            ? value : null;
    });
    assert.equal(settled.waiting, 'installed',
        'the new worker replaced the previous one while its window was still open: ' +
        'a first-install skipWaiting on an upgrade would mix shell generations');
    return settled;
};
// Every shell URL the document references must belong to the generation its own token
// declares: a `?g=<token>` URL has to return the bytes of the release that token names and a
// plain URL the previous release's bytes (a pre-T-0009 predecessor has no token at all). A
// document that mixes two generations (or serves the wrong bytes for either) failed the
// handover. Value: the release the document was rendered from.
function assertSingleGeneration(value, where) {
    const versioned = value.token !== null;
    const problems = [];
    for (const {path, url, hash} of value.resources) {
        const query = url.includes('?') ? url.slice(url.indexOf('?')) : '';
        // A versioned document may render either generation (the previous release is itself
        // versioned from v1.12.0 on); an unversioned document can only be the pre-T-0009 one.
        const expected = versioned && value.token === token ? newHashes : oldHashes;
        if (versioned ? query !== `?g=${value.token}` : query !== '') {
            problems.push(`${path}: unexpected URL ${url}`);
            continue;
        }
        if (!(path in oldHashes)) continue; // Outside the sampled shell set.
        if (hash !== expected[path]) {
            // Line endings only: the file is not in contentDiffering, so the difference
            // between the two releases is CRLF, not the shell. Say so instead of "new".
            const label = contentDiffering.includes(path) ? '' : ' (line endings only)';
            const actual = hash === oldHashes[path] ? 'old' : hash === newHashes[path] ? 'new' : 'unknown';
            problems.push(`${path}: ${query ? 'versioned' : 'plain'} URL returned ${actual} bytes${label}`);
        }
    }
    assert.deepEqual(problems, [], `${where}: mixed shell generations`);
    if (!versioned) return oldIsVersioned ? 'unexpected' : 'old';
    if (value.token === token) return 'new';
    return value.token === oldToken ? 'old' : 'unexpected';
}

// The rendered generation must match the release the phase expects. The token is the
// authoritative signal (the DOM class markers below are shared between releases: v1.12.0
// and the candidate both carry `site-header` and an inner `header.row-reverse`), so a
// mismatched DOM is reported as context instead of being allowed to fake the result.
function assertGeneration(value, expected, where) {
    const generation = assertSingleGeneration(value, where);
    assert.equal(generation, expected,
        `${where}: expected the ${expected} generation, rendered ${generation}` +
        ` (token ${value.token ?? 'none'}, newShell ${value.newShell}, oldShell ${value.oldShell})`);
    return generation;
}

// The DOM markers below are only a secondary signal (the served bytes decide the
// generation): v1.12.0 and the candidate both render `.site-header`, so for that pair the
// marker cannot distinguish the two releases and is not asserted.
const newHasSiteHeader = newHtml.includes('class="site-header');
const oldHasSiteHeader = oldHtml.includes('class="site-header');
function assertShellMarkers(value, expected, where) {
    if (newHasSiteHeader === oldHasSiteHeader) return;
    assert.equal(value.newShell, expected === 'new' ? newHasSiteHeader : oldHasSiteHeader,
        `${where}: the served HTML does not carry the ${expected} release's shell marker`);
}

// ---------------------------------------------------------------------------------------
phase = 'first install takes control immediately';
const firstPage = await openPage(origin);
await waitFor('first controller', () => firstPage.eval('!!navigator.serviceWorker.controller'));
await waitApp(firstPage);
const first = await report(firstPage);
assertGeneration(first, 'old', 'first install');
assertShellMarkers(first, 'old', 'first install');
assert.deepEqual(first.caches, [cacheNameOf(oldVersion)], 'first install caches only its own generation');
assert.equal(first.waiting, null);
console.log(`PASS: first install of ${oldVersion} controls the page immediately and caches one generation ` +
    `(rendered ${oldToken ? `versioned ${oldToken}` : 'the unversioned shell'})`);

// ---------------------------------------------------------------------------------------
phase = 'upgrade waits for the previous generation';
deploy(newDir);
await triggerUpdate(firstPage);
const upgrading = await waitWaiting(firstPage, newVersion);
assertGeneration(upgrading, 'old', 'old window during upgrade');
assert.equal(upgrading.app, true, 'the old window stays usable while the new worker waits');
assert.equal(upgrading.controller, true, 'the old window keeps its controller');
assert.deepEqual(upgrading.caches, [cacheNameOf(oldVersion), cacheNameOf(newVersion)].sort(),
    'the new generation is downloaded while the old one still serves');
const precached = await firstPage.eval(`caches.open(${JSON.stringify(cacheNameOf(newVersion))})
    .then(cache => cache.keys()).then(entries => entries.map(entry => {
        const url = new URL(entry.url);
        return (url.pathname.slice(1) || './') + url.search;
    }))`);
const precachedSet = new Set(precached);
const missing = [...expectedPrecache].filter(path => !precachedSet.has(path));
assert.deepEqual(missing, [], 'the waiting generation precaches its whole install layer');
assert.ok(!precached.some(path => path.includes('?g=') && !path.endsWith(`?g=${token}`)),
    'the waiting cache holds no other generation token');
console.log(`PASS: upgrade waits (installed), old window keeps ${oldVersion}, ` +
    `${precachedSet.size} assets precached for ${newVersion}`);

// ---------------------------------------------------------------------------------------
phase = 'private app queries get one consistent generation';
for (const query of ['?pair_key=123456', '?share_target=text']) {
    const page = await openPage(origin + query);
    await waitApp(page).catch(async error => {
        const value = await report(page).catch(() => null);
        const labels = value?.resources?.map(resource =>
            `${resource.path}=${resource.hash === oldHashes[resource.path] ? 'old' :
                resource.hash === newHashes[resource.path] ? 'new' : 'unknown'}`);
        throw new Error(`${query}: the document did not initialise (${error.message}); ` +
            `token ${value?.token ?? 'none'} with ${JSON.stringify(labels ?? [])}`);
    });
    const value = await report(page);
    assertGeneration(value, 'new', `private query ${query}`);
    assert.equal(value.app, true, `${query}: the app shell initialises`);
    assert.deepEqual(page.exceptions(), [], `${query}: no startup exception`);
    await page.close();
}
console.log(`PASS: pair_key and share_target documents render ${token} with only ${token} assets ` +
    'while an older window is open');

// ---------------------------------------------------------------------------------------
phase = 'releasing the last old window drains the upgrade';
await firstPage.close();
// A waiting worker activates once no client of the previous generation remains. A fresh
// navigation is itself a client, so open, inspect, and let the browser finish before the
// next attempt; this simulates the user reopening the app, not a forced session kill.
async function openSettledPage(expectedCache, where) {
    let last = [];
    for (let attempt = 0; attempt < 40; attempt++) {
        const page = await openPage(origin);
        await delay(150);
        last = await cacheKeys(page);
        if (last.join() === expectedCache) return page;
        await page.close();
        await delay(250);
    }
    throw new Error(`${where}: timed out waiting for activation, cache keys were ${JSON.stringify(last)}`);
}
const upgradedPage = await openSettledPage(cacheNameOf(newVersion), 'after release');
await waitApp(upgradedPage);
const upgraded = await report(upgradedPage);
assertGeneration(upgraded, 'new', 'after release');
assertShellMarkers(upgraded, 'new', 'after release');
assert.deepEqual(upgraded.caches, [cacheNameOf(newVersion)], 'activation deleted the previous cache');
console.log(`PASS: closing the last ${oldVersion} window activates ${newVersion}, ` +
    'removes the old cache and reloads the new shell');

phase = 'offline reload uses the precached shell';
await upgradedPage.offline(true);
try {
    await upgradedPage.reload();
    await waitApp(upgradedPage);
    const offline = await report(upgradedPage);
    assertGeneration(offline, 'new', 'offline reload');
    assertShellMarkers(offline, 'new', 'offline reload');
    // A private query cannot use the network offline, so the worker falls back to its
    // exact pre-cached shell; the versioned assets must still all resolve from the cache.
    await cdp.send('Page.navigate', {url: `${origin}?pair_key=123456`}, upgradedPage.sessionId);
    await waitFor('offline private document', () =>
        upgradedPage.eval('document.readyState').then(value => value === 'complete'));
    await waitApp(upgradedPage);
    const offlinePrivate = await report(upgradedPage);
    assertGeneration(offlinePrivate, 'new', 'offline private query');
    assertShellMarkers(offlinePrivate, 'new', 'offline private query');
} finally {
    await upgradedPage.offline(false);
}
console.log('PASS: the new generation serves its shell offline, including the private-query fallback');

// ---------------------------------------------------------------------------------------
// A rollback is only supported when the target release carries the same install gate: it
// waits for the pages of the generation it replaces, exactly like a forward upgrade. A
// pre-T-0009 release takes over unconditionally, so the gate is added to a copy of it; a
// versioned release (v1.12.0+) already ships the gate and is rolled back as published.
phase = 'supported rollback (same install gate)';
const gate = 'if (!self.registration?.active) self.skipWaiting();';
const oldIsGated = oldSw.includes(gate);
const gatedDir = join(work, 'release-gated');
await cp(oldDir, gatedDir, {recursive: true});
if (!oldIsGated) {
    assert.ok(oldSw.includes('self.skipWaiting();'), 'the previous release takes over unconditionally');
    await writeFile(join(gatedDir, 'service-worker.js'), oldSw.replace('self.skipWaiting();', gate));
}
assert.ok((await readFile(join(gatedDir, 'service-worker.js'), 'utf8')).includes(gate),
    'the rollback worker carries the install gate');
deploy(gatedDir);
await triggerUpdate(upgradedPage);
const rollbackWaiting = await waitWaiting(upgradedPage, oldVersion);
assertGeneration(rollbackWaiting, 'new', 'new window during rollback');
assert.equal(rollbackWaiting.app, true, 'the new-generation window stays usable during the rollback');
await upgradedPage.close();
const rolledBack = await openSettledPage(cacheNameOf(oldVersion), 'after rollback');
await waitApp(rolledBack);
const rolled = await report(rolledBack);
assertGeneration(rolled, 'old', 'after rollback');
assertShellMarkers(rolled, 'old', 'after rollback');
assert.deepEqual(rolled.caches, [cacheNameOf(oldVersion)], 'only the rollback cache remains');
await rolledBack.close();
console.log(`PASS: a gated ${oldVersion} rollback (${oldIsGated ? 'as published' : 'gate added'}) waits, ` +
    `then drains to ${oldVersion} without mixing shell assets`);

// ---------------------------------------------------------------------------------------
// Counter-example, not a supported path: a build WITHOUT the gate takes over open windows
// and drops the cache they are still reading. This is the precondition for the rule that a
// rollback must either carry the gate or release every client before the switch.
// It runs on its own loopback origin and its own page, so no earlier phase's registration,
// update throttling or client can influence the result.
phase = 'ungated build takes over open windows (documents the precondition)';
const isolated = await startOrigin(oldDir);
const ungatedDir = join(work, 'release-ungated');
await cp(newDir, ungatedDir, {recursive: true});
const ungatedSw = newSw.replace(gate, 'self.skipWaiting();');
assert.notEqual(ungatedSw, newSw, 'the counter-example really removes the gate');
await writeFile(join(ungatedDir, 'service-worker.js'), ungatedSw);
const livePage = await openPage(isolated.origin);
await waitFor('isolated first controller', () => livePage.eval('!!navigator.serviceWorker.controller'));
await waitApp(livePage);
assertGeneration(await report(livePage), 'old', 'before an ungated takeover');
await livePage.eval(`(() => {
    window.__takeover = {changes: 0};
    navigator.serviceWorker.addEventListener('controllerchange', () => { window.__takeover.changes++; });
    return true;
})()`);
isolated.state.docroot = ungatedDir;
await triggerUpdate(livePage);
// Wait on the lifecycle events themselves: the ungated worker calls skipWaiting(), so
// activation claims this open window (controllerchange) and then drops the previous cache.
// Polling shell bytes instead would spend most of the budget hashing ten files per
// iteration, so the timeout would measure the fixture's own work rather than the browser.
// Both signals below are single cheap evaluations; a failure reports the observed state.
let observed = null;
const lifecycle = await waitFor('the ungated worker to claim the open window and drop its cache', async () => {
    observed = await livePage.eval(`(async () => ({
        changes: window.__takeover.changes,
        waiting: (await navigator.serviceWorker.getRegistration())?.waiting?.state ?? null,
        active: (await navigator.serviceWorker.getRegistration())?.active?.state ?? null,
        caches: (await caches.keys()).sort(),
    }))()`);
    return observed.changes > 0 && !observed.caches.includes(cacheNameOf(oldVersion)) ? observed : null;
}, 20_000).catch(error => {
    throw new Error(`${error.message}; observed ${JSON.stringify(observed)}`);
});
assert.equal(lifecycle.waiting, null, 'the ungated build never waits');
// One shell sample after the events proves what the still-open document now receives. The
// document keeps the previous generation's own URLs; the ungated worker (now in charge)
// answers them from the new release's precache or the network, so the served bytes must
// switch to the new release. Which shape the old document asks in depends on the release it
// was opened from: plain URLs for a pre-T-0009 shell, `?g=<old token>` from v1.12.0 on.
// Only files whose *content* changed can demonstrate the mixing: a CRLF-only difference
// would read as new bytes without proving anything about the shell.
const takeover = await report(livePage);
// The still-open document must be the previous release's document, and its own asset URLs
// must be the shape that release used.
const tookOver = oldIsVersioned
    ? takeover.token === oldToken
    : takeover.token === null;
assert.ok(tookOver, 'the open window keeps its previous-generation document: ' +
    `token ${takeover.token ?? 'none'} of ${takeover.resources.length} sampled resources`);
const oldDocumentUrl = resource => oldIsVersioned
    ? resource.url.includes(`?g=${oldToken}`) && !resource.url.includes(`?g=${token}`)
    : !resource.url.includes('?');
assert.ok(takeover.resources.some(oldDocumentUrl),
    'the open document still requests its previous-generation URLs');
const changedCoreScripts = coreScripts.filter(file => contentDiffering.includes(file));
const changedCoreStyles = coreStyles.filter(file => contentDiffering.includes(file));
const hasNewBytes = file => takeover.resources.some(resource =>
    oldDocumentUrl(resource) && resource.path === file && resource.hash === newHashes[file]);
assert.ok(changedCoreStyles.some(hasNewBytes),
    'the ungated takeover serves new stylesheet content into the old document: a mixed shell');
assert.ok(changedCoreScripts.some(hasNewBytes),
    'the ungated takeover serves new script content into the old document: a mixed shell');
console.log(`INFO: an ungated build took over with a window open (caches ` +
    `${JSON.stringify(takeover.caches)}) and served new bytes into the old document ` +
    `(${contentDiffering.filter(file => takeover.resources.some(resource =>
        oldDocumentUrl(resource) && resource.path === file)).join(', ')}); ` +
    'precondition: gate the rollback build or release every client first');
await livePage.close();

// ---------------------------------------------------------------------------------------
phase = 'cleanup';
for (const cleanup of cleanups.reverse()) await Promise.resolve().then(cleanup).catch(() => {});
if (options.keep) console.log(`Evidence kept in ${work}`);
else await rm(work, {recursive: true, force: true, maxRetries: 3}).catch(() => {});
cleaned = true;
console.log(`PASS: PWA shell generation gate completed (${state.requests} fixture requests, no external network)`);

// NOTE: local shell/service-worker behaviour only, with a temporary profile. Not an
// installed-PWA lifecycle test: no real install prompt, OS-level offline launch or browser
// UI. It never clears storage and never interrupts an active transfer.
