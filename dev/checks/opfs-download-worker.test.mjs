import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

const swSource = await readFile(new URL('../../public/service-worker.js', import.meta.url), 'utf8');
const downloadSource = await readFile(new URL('../../public/scripts/worker/opfs-download.js', import.meta.url), 'utf8');
const tempDir = '.wispdrop-transfer-tmp-v1';
const tempEntry = `locked-1700000000000-${'f'.repeat(32)}.tmp`;
const resumeDir = '.wispdrop-transfer-resume-v1';
const resumeHash = 'ab'.repeat(32);
const lastModified = 1700000000000;
const chunk = 64 * 1024;
const source = { directory: tempDir, entry: tempEntry };
const tempLock = `wispdrop:${tempDir}:${tempEntry}`;
const resumeLock = `wispdrop:${resumeDir}:${resumeHash}`;
const tokenFor = index => index.toString(16).padStart(32, 'a');
const flush = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => {
    let resolve;
    let reject;
    const promise = new Promise((accept, fail) => { resolve = accept; reject = fail; });
    return { promise, resolve, reject };
};

function fixture({ size = 9, getFile, getDirectory, readChunk, unlock, missing, pathname = '/pairdrop/' } = {}) {
    const scope = `https://wispdrop.test${pathname}`;
    const endpoint = `${scope}__wispdrop_download/`;
    const owner = { id: 'owner', type: 'window', url: `${scope}?share_target=files` };
    const calls = { network: [], caches: [], imports: [], storage: [], locks: [], reads: [], delete: [] };
    const timers = new Map();
    let now = lastModified;
    let nextTimer = 0;
    const workerLeases = new Map();
    const pageLeases = new Map();
    const file = {
        size, lastModified,
        slice(start, end) {
            assert.ok(workerLeases.size, 'every slice must run under the worker lease');
            assert.ok(end > start && end <= size && end - start <= chunk);
            calls.reads.push([start, end]);
            return { arrayBuffer: () => readChunk ? readChunk(start, end) : new ArrayBuffer(end - start) };
        },
        arrayBuffer() { assert.fail('whole-file read'); },
        stream() { assert.fail('unbounded underlying stream'); }
    };
    const directory = {
        async getFileHandle(entry, options) {
            assert.ok(workerLeases.size);
            calls.storage.push(entry);
            assert.equal(options?.create, undefined);
            return {
                async getFile() {
                    assert.ok(workerLeases.size);
                    calls.storage.push('getFile');
                    return getFile ? getFile(file) : file;
                }
            };
        },
        async removeEntry(entry) { calls.delete.push(entry); }
    };
    const root = {
        async getDirectoryHandle(name, options) {
            assert.ok(workerLeases.size);
            calls.storage.push(name);
            assert.equal(options?.create, undefined);
            return directory;
        },
        async removeEntry(entry) { calls.delete.push(entry); }
    };
    const listeners = new Map();
    const location = new URL('service-worker.js', scope);
    const context = createContext({
        self: {
            registration: { scope }, location,
            addEventListener: (name, cb) => {
                assert.equal(listeners.has(name), false);
                listeners.set(name, cb);
            },
            skipWaiting: () => { calls.skipWaiting = true; }
        },
        location, URL, ReadableStream: missing === 'stream' ? undefined : ReadableStream, Response, Uint8Array,
        console: { log() {}, error() {} },
        Date: class extends Date { static now() { return now; } },
        setTimeout: (cb, ms) => {
            timers.set(++nextTimer, { cb, at: now + ms });
            return nextTimer;
        },
        clearTimeout: id => { timers.delete(id); },
        importScripts: url => {
            calls.imports.push(new URL(url, location).href);
            assert.equal(url, 'scripts/worker/opfs-download.js');
            runInContext(downloadSource, context);
        },
        fetch: async request => {
            calls.network.push(request.url);
            return new Response('network');
        },
        caches: {
            async open(name) {
                calls.caches.push(['open', name]);
                return {
                    async addAll(paths) { calls.caches.push(['addAll', Array.from(paths)]); },
                    async match(request) {
                        calls.caches.push(['match', request.url]);
                        return new Response('cached');
                    }
                };
            }
        },
        navigator: {
            storage: missing === 'storage' ? undefined : {
                async getDirectory() {
                    assert.ok(workerLeases.size);
                    calls.storage.push('root');
                    return getDirectory ? getDirectory(root) : root;
                }
            },
            locks: missing === 'locks' ? undefined : {
                async request(name, { mode, ifAvailable }, callback) {
                    calls.locks.push([name, mode, ifAvailable]);
                    if (pageLeases.get(name) === 'exclusive') return callback(null);
                    workerLeases.set(name, (workerLeases.get(name) || 0) + 1);
                    try {
                        return await callback({ name });
                    } finally {
                        if (unlock) await unlock;
                        const remaining = workerLeases.get(name) - 1;
                        if (remaining) workerLeases.set(name, remaining);
                        else workerLeases.delete(name);
                    }
                }
            }
        }
    });
    runInContext(swSource, context);

    function dispatch(type, fields = {}) {
        const waits = [];
        let response;
        const event = {
            ...fields,
            waitUntil: promise => { waits.push(promise); },
            respondWith: value => {
                assert.equal(response, undefined);
                response = Promise.resolve(value);
            }
        };
        listeners.get(type)(event);
        return { waits, outcome: Promise.all(waits), response };
    }
    function register({ message, client = owner, index = 1 } = {}) {
        const token = tokenFor(index);
        const states = [];
        const leaseCountAt = [];
        const port = {
            postMessage({ type }) {
                states.push(type);
                leaseCountAt.push(workerLeases.get(message?.source?.directory === resumeDir ? resumeLock : tempLock) || 0);
            },
            close() { this.closed = true; }
        };
        const registration = dispatch('message', { source: client, ports: [port], data: {
            type: 'wispdrop-download', token, source, name: 'file.bin', size, lastModified, ...message
        } });
        return { ...registration, token, states, leaseCountAt, port, cancel: () => port.onmessage?.({ data: { type: 'cancel' } }) };
    }
    function request(path = tokenFor(1), { clientId = owner.id, url, ...options } = {}) {
        return dispatch('fetch', { clientId, request: new Request(url || endpoint + path, options) });
    }
    function advance(ms, fireTimers = true) {
        now += ms;
        if (!fireTimers) return;
        for (const [id, timer] of timers) {
            if (timer.at <= now) {
                timers.delete(id);
                timer.cb();
            }
        }
    }
    const assertLocalOnly = () => {
        assert.deepEqual(calls.network, []);
        assert.deepEqual(calls.caches, []);
        assert.deepEqual(calls.delete, []);
    };
    return { scope, calls, endpoint, owner, dispatch, register, request, advance, timers, workerLeases, pageLeases, assertLocalOnly };
}

async function status(routed, expected) {
    const res = await routed.response;
    assert.equal(res.status, expected);
    assert.equal(res.headers.get('cache-control'), 'private, no-store');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    return res;
}

function observe(promise) {
    const result = { done: false };
    promise.then(() => { result.done = true; });
    return result;
}

test('worker is imported and precached under the registration subpath; ordinary routes still use their existing cache', async () => {
    const f = fixture();
    assert.deepEqual(f.calls.imports, [`${f.scope}scripts/worker/opfs-download.js`]);
    await f.dispatch('install').outcome;
    assert.deepEqual(f.calls.caches[0], ['open', 'pairdrop-cache-v1.11.5-wispdrop.24']);
    const [kind, paths] = f.calls.caches[1];
    assert.equal(kind, 'addAll');
    assert.ok(paths.includes('images/wispdrop.svg'));
    assert.ok(paths.includes('images/favicon-96x96.png'));
    assert.ok(paths.includes('images/favicon-96x96-notification.png'));
    assert.ok(!paths.includes('scripts/libs/heic2any.min.js'));
    // UI shell assets carry the generation token; the download worker and media do not,
    // because their URLs are fixed by the page and by importScripts.
    assert.ok(paths.includes('scripts/opfs-download.js?g=1.11.5-wispdrop.24'));
    assert.ok(!paths.includes('scripts/opfs-download.js'));
    assert.ok(paths.includes('scripts/worker/opfs-download.js'));
    assert.ok(paths.includes('scripts/worker/opfs-writer.js'));
    assert.ok(paths.includes('manifest.json'));
    assert.ok(paths.includes('index.html'));
    assert.ok(paths.every(path => !path.includes('__wispdrop_download')));
    assert.equal(f.calls.skipWaiting, true);
    const normal = await f.request('', { url: `${f.scope}index.html` }).response;
    assert.equal(await normal.text(), 'cached');
    assert.deepEqual(f.calls.caches.at(-1), ['match', `${f.scope}index.html`]);
});

test('invalid capabilities, wrong owners, non-GET/HEAD, and Range fail closed without consuming a valid token', async () => {
    const f = fixture();
    const registration = f.register({ message: { name: '数据"\r\n.bin' } });
    await flush();
    assert.deepEqual(registration.states, ['ready']);
    const { token } = registration;
    for (const path of ['', `${token}/`, `${token}?`, `${token}?x=1`, `${token}%20`, token.toUpperCase(), tokenFor(2)]) {
        await status(f.request(path), 404);
    }
    await status(f.request('', { url: f.endpoint.slice(0, -1) }), 404);
    await status(f.request(token, { clientId: 'other-tab' }), 404);
    for (const method of ['HEAD', 'POST', 'PUT']) {
        const response = await status(f.request(token, { method }), 405);
        assert.equal(response.headers.get('allow'), 'GET');
        assert.equal(response.body, null);
    }
    await status(f.request(token, { headers: { Range: 'bytes=0-0' } }), 416);
    await status(f.request(token, { headers: { Range: '' } }), 416);
    assert.deepEqual(registration.states, ['ready']);
    const accepted = f.request(token);
    const response = await status(accepted, 200);
    assert.equal(accepted.waits.length, 1);
    assert.equal(response.headers.get('content-length'), '9');
    assert.equal(response.headers.get('content-type'), 'application/octet-stream');
    assert.match(response.headers.get('content-disposition'), /^attachment; filename="_____\.bin"; filename\*=UTF-8''%E6%95%B0%E6%8D%AE%22__\.bin$/);
    await status(f.request(token), 404);
    assert.equal((await response.arrayBuffer()).byteLength, 9);
    await accepted.outcome;
    await status(f.request(token), 404);
    assert.deepEqual(registration.states, ['ready', 'started', 'drained']);
    assert.deepEqual(registration.leaseCountAt, [1, 1, 0]);
    f.assertLocalOnly();
});

test('registration rejects unscoped clients, unsupported entries and malformed metadata before touching OPFS', async () => {
    const f = fixture();
    for (const client of [null, { ...f.owner, type: 'worker' }, { ...f.owner, id: '' },
        { ...f.owner, url: 'https://different.test/pairdrop/' }, { ...f.owner, url: 'https://wispdrop.test/pairdrop-other/' }]) {
        assert.deepEqual(f.register({ client }).states, ['failed']);
    }
    for (const message of [
        { source: { directory: '.another-app', entry: tempEntry } },
        { source: { directory: tempDir, entry: `../${tempEntry}` } },
        { source: { directory: `${tempDir}/`, entry: tempEntry } },
        { source: { directory: tempDir, entry: `${tempEntry}\n` } },
        { source: { directory: resumeDir, entry: `${resumeHash.toUpperCase()}.part` } },
        { source: { directory: tempDir, entry: `${resumeHash}.part` } },
        { token: tokenFor(1).toUpperCase() }, { size: '9' }, { size: Number.MAX_SAFE_INTEGER + 1 },
        { size: -1 }, { lastModified: NaN }, { name: '' }
    ]) {
        assert.deepEqual(f.register({ message }).states, ['failed']);
    }
    assert.deepEqual(f.calls.storage, []);
    assert.deepEqual(f.calls.locks, []);
    await status(f.request(), 404); // Also the fail-closed response after a worker restart.
    f.assertLocalOnly();
});

test('only a valid registration on a worker missing a required API reports unsupported', async () => {
    for (const missing of ['storage', 'locks', 'stream']) {
        const f = fixture({ missing });
        assert.deepEqual(f.register({ message: { token: 'invalid' } }).states, ['failed']);
        const registration = f.register();
        assert.deepEqual(registration.states, ['unsupported']);
        assert.equal(registration.port.closed, true);
        assert.deepEqual(f.calls.storage, []);
        await status(f.request(), 404);
        f.assertLocalOnly();
    }
});

test('a resume entry uses the fingerprint shared lock and native downloads may omit clientId, including zero bytes', async () => {
    const f = fixture({ size: 0, pathname: '/' });
    f.pageLeases.set(resumeLock, 'shared');
    const reg = f.register({ message: { source: { directory: resumeDir, entry: `${resumeHash}.part` } } });
    await flush();
    assert.deepEqual(reg.states, ['ready']);
    assert.deepEqual(f.calls.locks, [[resumeLock, 'shared', true]]);
    assert.deepEqual(f.calls.storage, ['root', resumeDir, `${resumeHash}.part`, 'getFile']);
    const accepted = f.request(reg.token, { clientId: '' });
    const response = await status(accepted, 200);
    assert.equal(response.headers.get('content-length'), '0');
    assert.equal(response.body, null);
    await accepted.outcome;
    assert.deepEqual(f.calls.reads, []);
    assert.deepEqual(reg.states, ['ready', 'started', 'drained']);
    assert.deepEqual(reg.leaseCountAt, [1, 1, 0]);
    assert.equal(f.pageLeases.get(resumeLock), 'shared');
    f.assertLocalOnly();
});

test('an exclusive owner, missing file, changed snapshot, and metadata errors never become ready', async () => {
    const blocked = fixture();
    blocked.pageLeases.set(tempLock, 'exclusive');
    const rejected = blocked.register();
    await rejected.outcome;
    assert.deepEqual(blocked.calls.storage, []);
    assert.deepEqual(rejected.states, ['failed']);
    for (const getFile of [
        file => ({ ...file, size: file.size + 1 }),
        file => ({ ...file, lastModified: file.lastModified + 1 }),
        () => { throw new DOMException('Missing', 'NotFoundError'); }
    ]) {
        const f = fixture({ getFile });
        const reg = f.register();
        await reg.outcome;
        assert.deepEqual(reg.states, ['failed']);
        assert.deepEqual(reg.leaseCountAt, [0]);
        await status(f.request(), 404);
        f.assertLocalOnly();
    }
    blocked.assertLocalOnly();
});

test('a slow consumer pulls only bounded slices and retains the shared lease without an active timer', async () => {
    const first = deferred();
    const next = deferred();
    const unlock = deferred();
    const f = fixture({ size: chunk + 7, readChunk: start => start === 0 ? first.promise : next.promise, unlock: unlock.promise });
    f.pageLeases.set(tempLock, 'shared');
    const registration = f.register();
    await flush();
    assert.deepEqual(f.calls.locks, [[tempLock, 'shared', true]]);
    const accepted = f.request();
    const fetchLife = observe(accepted.outcome);
    const response = await status(accepted, 200);
    await registration.outcome;
    const duplicate = f.register();
    assert.deepEqual(duplicate.states, ['failed']);
    const reader = response.body.getReader();
    await flush();
    assert.equal(f.timers.size, 0);
    assert.deepEqual(f.calls.reads, []);
    const initial = reader.read();
    await flush();
    assert.deepEqual(f.calls.reads, [[0, chunk]]);
    assert.equal(f.workerLeases.get(tempLock), 1);
    f.advance(70_000);
    first.resolve(new Uint8Array(chunk).fill(101).buffer);
    assert.deepEqual((await initial).value, new Uint8Array(chunk).fill(101));
    await flush();
    assert.deepEqual(f.calls.reads, [[0, chunk]]);
    assert.equal(f.workerLeases.get(tempLock), 1);
    assert.equal(fetchLife.done, false);
    assert.deepEqual(registration.states, ['ready', 'started']);
    const rest = reader.read();
    await flush();
    assert.deepEqual(f.calls.reads, [[0, chunk], [chunk, chunk + 7]]);
    next.resolve(new Uint8Array(7).fill(202).buffer);
    assert.deepEqual((await rest).value, new Uint8Array(7).fill(202));
    assert.equal((await reader.read()).done, true);
    assert.equal(fetchLife.done, false, 'drained must await actual unlock, not just resolver invocation');
    assert.deepEqual(registration.states, ['ready', 'started']);
    unlock.resolve();
    await accepted.outcome;
    assert.deepEqual(registration.leaseCountAt, [1, 1, 0]);
    assert.deepEqual(registration.states, ['ready', 'started', 'drained']);
    assert.equal(f.pageLeases.get(tempLock), 'shared');
    f.assertLocalOnly();
});

test('pending registrations are bounded and expire by 20s; a late timer cannot permit an expired GET', async () => {
    const f = fixture();
    const pending = Array.from({ length: 16 }, (_, i) => f.register({ index: i }));
    await flush();
    assert.ok(pending.every(reg => reg.states.join() === 'ready'));
    assert.deepEqual(f.register({ index: 16 }).states, ['failed']);
    f.advance(19_999);
    await flush();
    assert.ok(pending.every(reg => reg.states.join() === 'ready'));
    f.advance(1);
    await Promise.all(pending.map(reg => reg.outcome));
    assert.ok(pending.every(reg => reg.states.join() === 'ready,failed' && reg.port.closed));
    assert.equal(f.workerLeases.size, 0);
    const fresh = f.register({ index: 16 });
    await flush();
    assert.deepEqual(fresh.states, ['ready']);
    f.advance(20_001, false);
    await status(f.request(fresh.token), 404);
    await fresh.outcome;
    assert.deepEqual(fresh.states, ['ready', 'failed']);
    f.assertLocalOnly();
});

test('pending cancellation and expiry release the lease even when a metadata operation has not returned', async () => {
    for (const cancel of [true, false]) {
        const root = deferred();
        const f = fixture({ getDirectory: handle => root.promise.then(() => handle) });
        const reg = f.register();
        await flush();
        assert.equal(f.workerLeases.get(tempLock), 1);
        assert.deepEqual(f.calls.storage, ['root']);
        if (cancel) reg.cancel();
        else f.advance(20_000);
        await reg.outcome;
        assert.deepEqual(reg.states, ['failed']);
        assert.deepEqual(reg.leaseCountAt, [0]);
        root.resolve();
        await flush();
        assert.deepEqual(f.calls.storage, ['root']);
        await status(f.request(), 404);
        f.assertLocalOnly();
    }
});

test('reader and port cancellation finish the fetch and preserve OPFS, even with a pending slice', async () => {
    for (const cancelByPort of [false, true]) {
        const bytes = deferred();
        const f = fixture({ size: chunk + 1, readChunk: () => bytes.promise });
        const reg = f.register();
        await flush();
        const accepted = f.request();
        const response = await status(accepted, 200);
        const reader = response.body.getReader();
        const read = reader.read();
        const readResult = cancelByPort ? assert.rejects(read, /interrupted/) : read;
        await flush();
        assert.deepEqual(f.calls.reads, [[0, chunk]]);
        if (cancelByPort) reg.cancel();
        else await reader.cancel();
        await readResult;
        await accepted.outcome;
        assert.deepEqual(reg.states, ['ready', 'started', 'failed']);
        assert.deepEqual(reg.leaseCountAt, [1, 1, 0]);
        bytes.resolve(new ArrayBuffer(chunk));
        await flush();
        assert.deepEqual(f.calls.reads, [[0, chunk]]);
        assert.deepEqual(reg.states, ['ready', 'started', 'failed']);
        await status(f.request(), 404);
        f.assertLocalOnly();
    }
});

test('an already-aborted GET or a later abort with no pulls cannot strand fetch waitUntil', async () => {
    for (const abortBefore of [true, false]) {
        const f = fixture();
        const abort = new AbortController();
        const reg = f.register();
        await flush();
        if (abortBefore) abort.abort();
        const accepted = f.request(reg.token, { signal: abort.signal });
        const response = await status(accepted, abortBefore ? 404 : 200);
        if (!abortBefore) {
            abort.abort();
            await assert.rejects(response.body.getReader().read(), /interrupted/);
        }
        await accepted.outcome;
        assert.deepEqual(reg.states, abortBefore ? ['ready', 'failed'] : ['ready', 'started', 'failed']);
        assert.deepEqual(f.calls.reads, []);
        f.assertLocalOnly();
    }
});

test('slice failures and short reads error the response body, never report drained, and retain data', async () => {
    for (const readChunk of [async () => { throw new Error('read error'); }, () => new ArrayBuffer(0)]) {
        const f = fixture({ readChunk });
        const reg = f.register();
        await flush();
        const accepted = f.request();
        const response = await status(accepted, 200);
        await assert.rejects(response.body.getReader().read(), /interrupted/);
        await accepted.outcome;
        assert.deepEqual(reg.states, ['ready', 'started', 'failed']);
        assert.deepEqual(reg.leaseCountAt, [1, 1, 0]);
        f.assertLocalOnly();
    }
});
