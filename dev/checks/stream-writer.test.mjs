import assert from 'node:assert/strict';
import { File } from 'node:buffer';
import { webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createContext, runInContext, runInNewContext } from 'node:vm';

const writerSource = await readFile(new URL('../../public/scripts/stream-writer.js', import.meta.url), 'utf8');
const workerSource = await readFile(new URL('../../public/scripts/worker/opfs-writer.js', import.meta.url), 'utf8');
const globals = { ArrayBuffer, Uint8Array, File, DOMException, crypto: webcrypto, setTimeout, clearTimeout };
const time = () => {
    let now = 1700000000000;
    return {
        Date: class extends Date { static now() { return now; } },
        now: () => now,
        advance: (amount) => { now += amount; }
    };
};
const day = 24 * 60 * 60 * 1000;
const namespace = '.wispdrop-transfer-tmp-v1';
const notFound = () => new DOMException('No entry', 'NotFoundError');
const meta = { name: '文件.bin', mime: 'application/octet-stream', size: 3 };

function storage({ navigator = {}, window = {}, ...context } = {}) {
    return runInNewContext(`${writerSource}\nTransferStorage`, { ...globals, navigator, window, ...context });
}

function lockManager() {
    const held = new Map();
    const queues = new Map();
    const compatible = (name, mode) => !held.has(name) || (mode === 'shared' &&
        [...held.get(name)].every(lock => lock.mode === 'shared'));
    function drain(name, queue) {
        while (queue.length && compatible(name, queue[0].mode)) {
            const { mode, callback, resolve, reject } = queue.shift();
            const lock = { name, mode };
            if (!held.has(name)) held.set(name, new Set());
            held.get(name).add(lock);
            (async () => {
                try { return await callback(lock); }
                finally {
                    held.get(name).delete(lock);
                    if (!held.get(name).size) held.delete(name);
                    drain(name, queue);
                }
            })().then(resolve, reject);
        }
    }
    return {
        held,
        async request(name, { mode = 'exclusive', ifAvailable }, callback) {
            if (!queues.has(name)) queues.set(name, []);
            const queue = queues.get(name);
            if (ifAvailable && (queue.length || !compatible(name, mode))) return callback(null);
            return new Promise((resolve, reject) => {
                queue.push({ mode, callback, resolve, reject });
                drain(name, queue);
            });
        }
    };
}

function filesystem({ clock = time(), sync = false, asyncMissing = false, asyncError, syncError } = {}) {
    const files = new Map();
    let exists = false;
    const calls = { removed: [], abort: 0, flush: 0, closeSync: 0, syncOffsets: [], accessRoot: 0, writeSizes: [] };
    function fileHandle(name, { content = [], lastModified = clock.now(), ...overrides } = {}) {
        const handle = {
            kind: 'file', content, lastModified,
            async getFile() {
                return new File(this.content, name, { lastModified: this.lastModified });
            },
            createWritable: async (options) => {
                assert.equal(options.keepExistingData, false);
                if (asyncError) throw asyncError;
                const stages = [];
                return {
                    write: async (bytes) => { calls.writeSizes.push(bytes.byteLength); stages.push(bytes.slice()); },
                    close: async () => { handle.content = stages; handle.lastModified = clock.now(); },
                    abort: async () => { ++calls.abort; }
                };
            },
            createSyncAccessHandle: sync ? async () => ({
                write(bytes, { at }) {
                    if (syncError) throw syncError;
                    calls.syncOffsets.push(at);
                    const partial = bytes.subarray(0, Math.ceil(bytes.byteLength / 2));
                    handle.content.push(partial.slice());
                    handle.lastModified = clock.now();
                    return partial.byteLength;
                },
                async flush() { ++calls.flush; },
                async close() { ++calls.closeSync; }
            }) : undefined,
            ...overrides
        };
        if (asyncMissing) delete handle.createWritable;
        return handle;
    }
    const directory = {
        async getFileHandle(name, options) {
            if (!files.has(name)) {
                if (!options?.create) throw notFound();
                files.set(name, fileHandle(name));
            }
            return files.get(name);
        },
        async removeEntry(name) {
            calls.removed.push(name);
            if (!files.delete(name)) throw notFound();
        },
        async *entries() { yield* files; }
    };
    const otherContents = new Map();
    return {
        clock, files, fileHandle, directory, calls, otherContents,
        async getDirectory() {
            ++calls.accessRoot;
            return {
                async getDirectoryHandle(name, options) {
                    assert.equal(name, namespace, 'never access any other namespace');
                    if (options?.create) exists = true;
                    if (!exists) throw notFound();
                    return directory;
                }
            };
        }
    };
}

function workerShim(navigator) {
    const calls = { urls: [], terminate: 0, packetSizes: [] };
    return {
        calls,
        Worker: class {
            constructor(url) {
                calls.urls.push(url);
                this.self = { postMessage: (data) => queueMicrotask(() => {
                    if (!this.terminated) this.onmessage({ data });
                }) };
                runInContext(workerSource, createContext({ ...globals, self: this.self, navigator }));
            }
            postMessage(data, transfer) {
                if (transfer.length) calls.packetSizes.push(transfer[0].byteLength);
                const cloned = structuredClone(data, { transfer });
                queueMicrotask(() => { if (!this.terminated) this.self.onmessage({ data: cloned }); });
            }
            terminate() { this.terminated = true; ++calls.terminate; }
        }
    };
}

const contents = async (file) => Array.from(new Uint8Array(await file.arrayBuffer()));
const deferred = () => {
    let resolve;
    const promise = new Promise((accept) => { resolve = accept; });
    return { promise, resolve };
};

test('the 50 MiB threshold, file count, and desktop picker capability select the writer', () => {
    const picker = () => {};
    const TransferStorage = storage({ window: { showSaveFilePicker: picker } });
    const { limit } = TransferStorage;
    assert.equal(limit, 50 * 1024 * 1024);
    const request = (totalSize, count = 1) => ({ totalSize, header: Array(count).fill({}) });
    assert.equal(TransferStorage.modeFor(request(0)), 'memory');
    assert.equal(TransferStorage.modeFor(request(limit - 1, 2)), 'memory');
    assert.equal(TransferStorage.modeFor(request(limit)), 'opfs');
    assert.equal(TransferStorage.modeFor(request(limit + 1)), 'direct');
    assert.equal(TransferStorage.modeFor(request(limit + 1, 2)), 'opfs');
    assert.equal(storage().modeFor(request(limit + 1)), 'opfs');
    for (const navigator of [{ userAgent: 'iPhone' }, { userAgentData: { mobile: true } },
        { platform: 'MacIntel', maxTouchPoints: 5 }]) {
        assert.equal(storage({ navigator, window: { showSaveFilePicker: picker } }).modeFor(request(limit + 1)), 'opfs');
    }
});

test('pick invokes the browser immediately and direct open propagates cancellation', async () => {
    const cancellation = new DOMException('Cancelled', 'AbortError');
    let activated = true;
    let called = false;
    const window = {
        showSaveFilePicker(options) {
            assert.equal(this, window);
            assert.equal(options.suggestedName, meta.name);
            assert.equal(activated, true);
            called = true;
            throw cancellation;
        }
    };
    const fs = filesystem();
    const TransferStorage = storage({ window, navigator: { storage: fs } });
    const pick = TransferStorage.pick(meta.name);
    assert.equal(called, true);
    activated = false;
    await assert.rejects(TransferStorage.open('direct', meta, pick), cancellation);
    assert.equal(fs.calls.accessRoot, 0);
});

test('memory handles empty files, exact byte lengths and sliced views', async () => {
    const TransferStorage = storage();
    const empty = await TransferStorage.open('memory', { ...meta, size: 0 });
    const emptyResult = await empty.close();
    assert.equal(emptyResult.file.size, 0);
    assert.equal(emptyResult.file.name, meta.name);
    assert.equal(emptyResult.file.type, meta.mime);
    assert.equal(emptyResult.release, undefined);
    const writer = await TransferStorage.open('memory', meta);
    const bytes = Uint8Array.of(8, 1, 2, 3, 9);
    await assert.rejects(writer.write(bytes), { name: 'RangeError' });
    await assert.rejects(writer.close(), { name: 'RangeError' });
    await writer.write(bytes.subarray(1, 4));
    bytes.fill(0);
    const { file } = await writer.close();
    assert.deepEqual(await contents(file), [1, 2, 3]);
    await assert.rejects(writer.write(new ArrayBuffer(0)), { name: 'TypeError' });
    await assert.rejects(TransferStorage.open('memory', { ...meta, size: TransferStorage.limit }), { name: 'RangeError' });
    TransferStorage.limit = 4;
    const unbounded = await TransferStorage.open('memory', { name: 'example.zip' });
    await unbounded.write(Uint8Array.of(1, 2, 3).buffer);
    await assert.rejects(unbounded.write(Uint8Array.of(4)), { name: 'RangeError' });
    await unbounded.abort();
    await unbounded.abort();
    await assert.rejects(unbounded.close(), { name: 'TypeError' });
});

test('direct writes are bounded and only a successful close commits user output', async () => {
    let output = 'prior';
    const sizes = [];
    const slow = deferred();
    let stalled = true;
    const handle = {
        async createWritable(options) {
            assert.equal(options.keepExistingData, false);
            let stage = 0;
            return {
                async write(bytes) {
                    sizes.push(bytes.byteLength);
                    if (stalled) await slow.promise;
                    stage += bytes.byteLength;
                },
                async close() { output = stage; },
                async abort() { slow.resolve(); }
            };
        }
    };
    const view = new Uint8Array(2 * 65536 + 1);
    const TransferStorage = storage();
    const first = await TransferStorage.open('direct', { ...meta, size: view.length }, handle);
    const writing = first.write(view);
    await assert.rejects(first.write(view), { name: 'TypeError' });
    await assert.rejects(first.close(), { name: 'TypeError' });
    await first.abort();
    await assert.rejects(writing, { name: 'AbortError' });
    assert.equal(output, 'prior');
    assert.deepEqual(sizes.splice(0), [65536]);
    stalled = false;
    const second = await TransferStorage.open('direct', { ...meta, size: view.length }, Promise.resolve(handle));
    await second.write(view.buffer);
    assert.equal(output, 'prior');
    assert.equal(await second.close(), null);
    assert.deepEqual(sizes, [65536, 65536, 1]);
    assert.equal(output, view.length);
});

test('OPFS snapshots stay locked after close until the caller releases them', async () => {
    const fs = filesystem();
    const locks = lockManager();
    const navigator = { storage: fs, locks };
    const TransferStorage = storage({ navigator, Date: fs.clock.Date });
    const otherTab = storage({ navigator, Date: fs.clock.Date });
    const writer = await TransferStorage.open('opfs', { ...meta, size: undefined });
    const [name] = fs.files.keys();
    assert.match(name, /^locked-\d{13}-[a-f0-9]{32}\.tmp$/);
    assert.equal(locks.held.size, 1);
    fs.clock.advance(day);
    await otherTab.cleanup();
    assert.equal(fs.files.has(name), true, 'active writer survives startup cleanup');
    await writer.write(Uint8Array.of(1, 2, 3).buffer);
    const { file, release } = await writer.close();
    assert.equal(file.name, meta.name);
    assert.equal(file.type, meta.mime);
    assert.deepEqual(await contents(file), [1, 2, 3]);
    fs.clock.advance(day);
    await writer.abort();
    await otherTab.cleanup();
    assert.equal(fs.files.has(name), true, 'a retained download still owns the entry');
    await Promise.all([release(), release()]);
    assert.deepEqual(fs.calls.removed, [name]);
    assert.equal(locks.held.size, 0);
    assert.equal(fs.files.size, 0);
});

test('completed OPFS output downgrades without a lock gap and queues removal behind the download', async () => {
    const fs = filesystem();
    const locks = lockManager();
    const navigator = { storage: fs, locks };
    const TransferStorage = storage({ navigator, Date: fs.clock.Date });
    const writer = await TransferStorage.open('opfs', { ...meta, size: 0 });
    assert.equal(writer.downloadSource, undefined);
    const [entry] = fs.files.keys();
    const lockName = `wispdrop:${namespace}:${entry}`;
    const output = await writer.close();
    const heldModes = () => [...locks.held.get(lockName)].map(lock => lock.mode);
    assert.deepEqual(heldModes(), ['exclusive']);
    const request = locks.request;
    let sharedRequests = 0;
    locks.request = (key, options, callback) => {
        if (options.mode === 'shared' && ++sharedRequests === 1) assert.deepEqual(heldModes(), ['exclusive']);
        if (options.mode === 'exclusive') assert.deepEqual(heldModes(), ['shared', 'shared']);
        return request(key, options, callback);
    };
    fs.clock.advance(day);
    const source = output.downloadSource();
    const duplicate = output.downloadSource();
    await TransferStorage.cleanup();
    assert.equal(fs.files.has(entry), true, 'janitor cannot race the downgrade');
    for (const descriptor of await Promise.all([source, duplicate])) {
        assert.equal(descriptor.directory, namespace);
        assert.equal(descriptor.entry, entry);
    }
    assert.deepEqual([...locks.held.get(lockName)].map(lock => lock.mode), ['shared']);

    const finished = deferred();
    const ready = deferred();
    const download = locks.request(lockName, { mode: 'shared' }, lock => {
        assert.equal(lock.mode, 'shared');
        ready.resolve();
        return finished.promise;
    });
    await ready.promise;
    const disposal = output.release();
    assert.equal(output.release(), disposal);
    assert.equal(output.preserve(), disposal);
    assert.equal(await output.downloadSource(), null);
    await TransferStorage.cleanup();
    assert.equal(fs.files.has(entry), true, 'an active download blocks exclusive removal');
    assert.deepEqual([...locks.held.get(lockName)].map(lock => lock.mode), ['shared']);
    finished.resolve();
    await Promise.all([download, disposal]);
    assert.deepEqual(fs.calls.removed, [entry]);
    assert.equal(locks.held.size, 0);
});

test('disposal during downgrade never issues a later source and preserve leaves expiry to startup', async () => {
    for (const dispose of ['release', 'preserve']) {
        const fs = filesystem();
        const locks = lockManager();
        const TransferStorage = storage({ navigator: { storage: fs, locks }, Date: fs.clock.Date });
        const output = await (await TransferStorage.open('opfs', { ...meta, size: 0 })).close();
        const source = output.downloadSource();
        const disposal = output[dispose]();
        assert.equal(await source, null);
        await disposal;
        assert.equal(locks.held.size, 0);
        if (dispose === 'release') {
            assert.equal(fs.files.size, 0);
        } else {
            assert.equal(output.release(), disposal, 'preservation is terminal');
            fs.clock.advance(day - 1);
            await TransferStorage.cleanup();
            assert.equal(fs.files.size, 1);
            fs.clock.advance(1);
            await TransferStorage.cleanup();
            assert.equal(fs.files.size, 0);
        }
    }
});

test('lock request failures leave no page lock and final output available for lazy cleanup', async () => {
    for (const failMode of ['shared', 'exclusive']) {
        const fs = filesystem();
        const locks = lockManager();
        const TransferStorage = storage({ navigator: { storage: fs, locks }, Date: fs.clock.Date });
        const output = await (await TransferStorage.open('opfs', { ...meta, size: 0 })).close();
        const request = locks.request;
        locks.request = (key, options, callback) => {
            if (options.mode === failMode) throw new DOMException('Unavailable', 'NotSupportedError');
            return request(key, options, callback);
        };
        const source = await output.downloadSource();
        if (failMode === 'shared') {
            assert.equal(source, null);
            await output.preserve();
        } else {
            assert.ok(source);
            await assert.rejects(output.release(), { name: 'NotSupportedError' });
        }
        assert.equal(locks.held.size, 0);
        assert.equal(fs.files.size, 1);
        assert.equal(await output.downloadSource(), null);
        fs.clock.advance(day);
        await TransferStorage.cleanup();
        assert.equal(fs.files.size, 0);
    }
});

test('startup cleanup removes only recognizable, expired protected files and retries failures', async () => {
    const fs = filesystem();
    const locks = lockManager();
    const TransferStorage = storage({ navigator: { storage: fs, locks }, Date: fs.clock.Date });
    await TransferStorage.cleanup();
    assert.equal(fs.files.size, 0);
    const setup = await TransferStorage.open('opfs', meta);
    await setup.abort();
    const stale = (kind, digit) => `${kind}-${fs.clock.now()}-${digit.repeat(32)}.tmp`;
    const expired = stale('locked', '0');
    const recentlyWritten = stale('locked', '1');
    const local = stale('local', '2');
    const nested = stale('locked', '3');
    const unknown = 'other.tmp';
    const unrelated = stale('locked', '4');
    fs.otherContents.set(unrelated, fs.fileHandle(unrelated));
    fs.files.set(expired, fs.fileHandle(expired));
    fs.files.set(local, fs.fileHandle(local));
    fs.files.set(nested, { kind: 'directory' });
    fs.files.set(unknown, fs.fileHandle(unknown));
    fs.clock.advance(day);
    fs.files.set(recentlyWritten, fs.fileHandle(recentlyWritten));
    const future = stale('locked', '5');
    fs.files.set(future, fs.fileHandle(future));
    const remove = fs.directory.removeEntry;
    fs.directory.removeEntry = async () => { throw new DOMException('Busy', 'InvalidStateError'); };
    await TransferStorage.cleanup();
    assert.equal(fs.files.has(expired), true);
    assert.equal(locks.held.size, 0);
    fs.directory.removeEntry = remove;
    await TransferStorage.cleanup();
    assert.deepEqual([...fs.files.keys()], [local, nested, unknown, recentlyWritten, future]);
    assert.equal(fs.otherContents.has(unrelated), true);
    assert.equal(locks.held.size, 0);
});

test('unprotected entries remain writable and cleanup never sweeps them', async () => {
    const fs = filesystem();
    const TransferStorage = storage({ navigator: { storage: fs }, Date: fs.clock.Date });
    await TransferStorage.cleanup();
    assert.equal(fs.calls.accessRoot, 0);
    const writer = await TransferStorage.open('opfs', { ...meta, size: 0 });
    const [name] = fs.files.keys();
    assert.match(name, /^local-/);
    const output = await writer.close();
    assert.equal(await output.downloadSource(), null);
    await output.preserve();
    fs.clock.advance(day);
    await storage({ navigator: { storage: fs, locks: lockManager() }, Date: fs.clock.Date }).cleanup();
    assert.equal(fs.files.has(name), true);
    await output.release();
    assert.equal(fs.files.has(name), true, 'a no-lock fallback is never auto-deleted');
    const untouched = await (await TransferStorage.open('opfs', { ...meta, size: 0 })).close();
    await untouched.release();
    assert.deepEqual([...fs.files.keys()], [name], 'untouched entries can still be deleted explicitly');
});

test('abort overlapping an OPFS close discards the output after close settles', async () => {
    const fs = filesystem();
    const locks = lockManager();
    const TransferStorage = storage({ navigator: { storage: fs, locks }, Date: fs.clock.Date });
    const writer = await TransferStorage.open('opfs', { ...meta, size: 0 });
    const [handle] = fs.files.values();
    const getFile = handle.getFile.bind(handle);
    const snapshot = deferred();
    handle.getFile = async () => {
        await snapshot.promise;
        return getFile();
    };
    const closing = writer.close();
    const aborting = writer.abort();
    assert.equal(locks.held.size, 1);
    assert.equal(fs.files.size, 1);
    snapshot.resolve();
    await assert.rejects(closing, { name: 'AbortError' });
    await aborting;
    assert.equal(fs.files.size, 0);
    assert.equal(locks.held.size, 0);
});

test('OPFS leaves a failed release eligible for subsequent startup retry', async () => {
    const fs = filesystem();
    const locks = lockManager();
    const TransferStorage = storage({ navigator: { storage: fs, locks }, Date: fs.clock.Date });
    const writer = await TransferStorage.open('opfs', { ...meta, size: 0 });
    const { release } = await writer.close();
    const remove = fs.directory.removeEntry;
    fs.directory.removeEntry = async () => { throw new DOMException('Busy', 'InvalidStateError'); };
    await assert.rejects(release(), { name: 'InvalidStateError' });
    assert.equal(fs.files.size, 1);
    assert.equal(locks.held.size, 0);
    fs.directory.removeEntry = remove;
    fs.clock.advance(day);
    await TransferStorage.cleanup();
    assert.equal(fs.files.size, 0);
});

test('OPFS falls back to a dedicated worker and writes short sync writes at correct offsets', async () => {
    for (const options of [{ asyncMissing: true }, { asyncError: new DOMException('Unavailable', 'NotSupportedError') }]) {
        const fs = filesystem({ ...options, sync: true });
        const locks = lockManager();
        const navigator = { storage: fs, locks };
        const { Worker, calls } = workerShim(navigator);
        const TransferStorage = storage({ navigator, Worker });
        const size = 65537;
        const writer = await TransferStorage.open('opfs', { ...meta, size });
        const parent = new Uint8Array(size + 2).fill(5);
        parent[0] = 0;
        parent[size + 1] = 0;
        await writer.write(parent.subarray(1, size + 1));
        assert.equal(parent.byteLength, size + 2, 'the caller’s input is not detached');
        const { file, release } = await writer.close();
        assert.equal(file.size, size);
        assert.ok((await contents(file)).every((byte) => byte === 5));
        assert.deepEqual(calls.urls, ['scripts/worker/opfs-writer.js']);
        assert.deepEqual(calls.packetSizes, [65536, 1]);
        assert.deepEqual(fs.calls.syncOffsets.slice(0, 3), [0, 32768, 49152]);
        assert.equal(fs.calls.syncOffsets.at(-1), 65536);
        assert.equal(fs.calls.flush, 1);
        assert.equal(fs.calls.closeSync, 1);
        assert.equal(calls.terminate, 1);
        await release();
        assert.equal(fs.files.size, 0);
        assert.equal(locks.held.size, 0);
    }
});

test('OPFS rejects unsupported or quota-exhausted storage without falling back to memory', async () => {
    for (const [options, errorName] of [[{ asyncMissing: true }, 'NotSupportedError'],
        [{ asyncError: new DOMException('Full', 'QuotaExceededError') }, 'QuotaExceededError']]) {
        const fs = filesystem(options);
        const locks = lockManager();
        const navigator = { storage: fs, locks };
        const { Worker, calls } = workerShim(navigator);
        const TransferStorage = storage({ navigator, Worker });
        await assert.rejects(TransferStorage.open('opfs', meta), { name: errorName });
        assert.equal(fs.files.size, 0);
        assert.equal(locks.held.size, 0);
        assert.equal(calls.urls.length, options.asyncMissing ? 1 : 0);
        assert.equal(calls.terminate, calls.urls.length);
    }
    const fs = filesystem({ asyncMissing: true, sync: true, syncError: new DOMException('Full', 'QuotaExceededError') });
    const locks = lockManager();
    const navigator = { storage: fs, locks };
    const { Worker, calls } = workerShim(navigator);
    const writer = await storage({ navigator, Worker }).open('opfs', meta);
    await assert.rejects(writer.write(Uint8Array.of(1, 2, 3)), { name: 'QuotaExceededError' });
    await assert.rejects(writer.close(), { name: 'TypeError' });
    await writer.abort();
    assert.equal(fs.calls.flush, 0);
    assert.equal(fs.calls.closeSync, 1);
    assert.equal(calls.terminate, 1);
    assert.equal(fs.files.size, 0);
    assert.equal(locks.held.size, 0);
});
