import assert from 'node:assert/strict';
import { File } from 'node:buffer';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFile(new URL(`../../public/scripts/${path}`, import.meta.url), 'utf8');
const app = (await Promise.all(['vendor/sha256.js', 'stream-writer.js', 'resume-manager.js'].map(read))).join('\n');
const worker = await read('worker/opfs-writer.js');
const globals = { File, ArrayBuffer, Uint8Array, DOMException, TextEncoder, setTimeout, clearTimeout };
const namespace = '.wispdrop-transfer-resume-v1';
const day = 24 * 60 * 60 * 1000;
const meta = { fingerprint: '1'.repeat(64), name: '报告.bin', mime: 'application/octet-stream', size: 280 };
const partName = `${meta.fingerprint}.part`;
const data = Uint8Array.from({ length: meta.size }, (_, index) => (index * 71) & 255);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const notFound = () => new DOMException('Missing file', 'NotFoundError');
function deferred() {
    let resolve;
    const promise = new Promise(accept => { resolve = accept; });
    return { promise, resolve };
}

function environment() {
    let now = 1700000000000;
    const records = new Map();
    const parts = new Map();
    const held = new Set();
    const events = [];
    const faults = {};
    function attachment(name) {
        return {
            kind: 'file', bytes: new Uint8Array(), changed: now, access: false,
            async getFile() {
                await faults.getFile?.();
                assert.equal(this.access, false, 'no reading the snapshot with a live writer');
                return new File([this.bytes], name, { lastModified: this.changed });
            },
            async createSyncAccessHandle() {
                if (faults.openWorker) throw new DOMException('Unavailable', 'NotSupportedError');
                assert.equal(this.access, false);
                this.access = true;
                return {
                    getSize: () => this.bytes.length,
                    truncate: (length) => { events.push(`truncate:${length}`); this.bytes = this.bytes.slice(0, length); },
                    flush: () => { events.push('flush'); },
                    write: (bytes, { at }) => {
                        const replacement = new Uint8Array(Math.max(this.bytes.length, at + bytes.length));
                        replacement.set(this.bytes);
                        replacement.set(bytes, at);
                        this.bytes = replacement;
                        this.changed = now;
                        return bytes.length;
                    },
                    close: () => { this.access = false; events.push('worker-close'); }
                };
            }
        };
    }
    let directoryCreated = false;
    const directory = {
        async getFileHandle(name, options) {
            if (!parts.has(name)) {
                if (!options?.create) throw notFound();
                parts.set(name, attachment(name));
            }
            return parts.get(name);
        },
        async removeEntry(name) {
            if (!parts.has(name)) throw notFound();
            assert.equal(parts.get(name).access, false, 'worker is closed before removal');
            parts.delete(name);
        },
        async *entries() { yield* parts; }
    };
    const navigator = {
        locks: { async request(key, options, callback) {
            assert.equal(options.ifAvailable, true);
            if (held.has(key)) return callback(null);
            held.add(key);
            try { return await callback({ name: key }); }
            finally { held.delete(key); }
        } },
        storage: { async getDirectory() {
            return { async getDirectoryHandle(name, options) {
                assert.equal(name, namespace);
                directoryCreated ||= Boolean(options?.create);
                if (!directoryCreated) throw notFound();
                return directory;
            } };
        } }
    };
    let dbCreated = false;
    const indexedDB = { open(name, version) {
        assert.equal(name, 'pairdrop_resume_store');
        assert.equal(version, 1);
        if (faults.openDb) throw new DOMException('Not allowed', 'SecurityError');
        const request = {};
        let closed = false;
        const db = {
            createObjectStore(name, options) {
                assert.equal(name, 'checkpoints');
                assert.equal(options.keyPath, 'fingerprint');
                dbCreated = true;
            },
            close() { closed = true; },
            transaction(name, mode, options) {
                assert.equal(closed, false);
                assert.equal(name, 'checkpoints');
                if (mode === 'readwrite') assert.equal(options.durability, 'strict');
                const tx = { objectStore: () => ({
                    get: key => work(() => structuredClone(records.get(key))),
                    getAllKeys: () => work(() => [...records.keys()]),
                    delete: key => work(() => records.delete(key)),
                    put: record => work(async () => {
                        events.push('put-start');
                        await faults.beforeCommit?.();
                        records.set(record.fingerprint, structuredClone(record));
                        events.push('put-commit');
                    })
                }) };
                function work(action) {
                    const req = {};
                    queueMicrotask(async () => {
                        try {
                            req.result = await action();
                            tx.oncomplete();
                        } catch (error) {
                            tx.error = error;
                            tx.onabort();
                        }
                    });
                    return req;
                }
                return tx;
            }
        };
        queueMicrotask(() => {
            request.result = db;
            if (!dbCreated) request.onupgradeneeded();
            request.onsuccess();
        });
        return request;
    } };
    const Worker = class {
        constructor(url) {
            assert.equal(url, 'scripts/worker/opfs-writer.js');
            this.self = { postMessage: data => queueMicrotask(() => {
                if (!this.dead) this.onmessage({ data });
            }) };
            runInNewContext(worker, { ...globals, self: this.self, navigator });
        }
        postMessage(data, transfer) {
            const copy = structuredClone(data, { transfer });
            queueMicrotask(() => { if (!this.dead) this.self.onmessage({ data: copy }); });
        }
        terminate() { this.dead = true; }
    };
    const create = (step = 70) => {
        const browser = { ...globals, indexedDB, navigator, Worker, Date: class extends Date { static now() { return now; } } };
        browser.window = browser;
        const result = runInNewContext(`${app}\n({resume: TransferResume, newHash: () => sha256.create()})`, browser);
        assert.equal(result.resume._step, 5 * 1024 * 1024);
        result.resume._step = step;
        return result;
    };
    return { create, parts, records, held, events, faults, attachment, advance: delta => { now += delta; } };
}

async function write(session, hash, start, end) {
    const bytes = data.subarray(start, end);
    await session.writer.write(bytes);
    hash.update(bytes);
}

async function checkpointFixture(fs, offset = 77) {
    const { resume, newHash } = fs.create();
    const session = await resume.prepare(meta);
    assert.equal(session.offset, 0);
    const hash = newHash();
    await write(session, hash, 0, offset);
    await session.checkpoint(offset, hash);
    return { resume, session, hash };
}

test('fingerprint and prefix reads are bounded and match independent SHA-256 without OPFS', async () => {
    const browser = { ...globals, navigator: {} };
    browser.window = browser;
    const resume = runInNewContext(`${app}\nTransferResume`, browser);
    assert.equal(resume.available(), false);
    const bytes = Uint8Array.from({ length: 1024 * 1024 + 7 }, (_, n) => n & 255);
    const slices = [];
    const file = new File([bytes], '好;name🐈.png', { lastModified: 1690000000123 });
    const input = { name: file.name, lastModified: file.lastModified, size: file.size, slice(start, end) {
        slices.push(end - start);
        return file.slice(start, end);
    } };
    const length = 1024 * 1024;
    const expected = sha(JSON.stringify([file.name, file.size, file.lastModified, sha(bytes.subarray(0, length))]));
    assert.equal(await resume.fingerprint(input), expected);
    assert.equal(slices.length, 16);
    assert.equal(slices.reduce((a, b) => a + b), length);
    assert.ok(slices.every(size => size <= 65536));
    for (const offset of [0, 1, 55, 56, 63, 64, 65, 127, 128, 129]) {
        const { hash, digest } = await resume.hashPrefix(file, offset);
        assert.equal(digest, sha(bytes.subarray(0, offset)));
        hash.update(bytes.subarray(offset, offset + 7));
        assert.equal(hash.hex(), sha(bytes.subarray(0, offset + 7)));
    }
    const control = new AbortController();
    const stopping = { size: file.size, slice(start, end) {
        control.abort();
        return file.slice(start, end);
    } };
    await assert.rejects(resume.hashPrefix(stopping, file.size, control.signal), { name: 'AbortError' });
});

test('checkpoint flushes before IDB commits and keeps only the validated prefix on restart', async () => {
    const fs = environment();
    const { resume, newHash } = fs.create();
    const session = await resume.prepare(meta);
    assert.equal(session.offset, 0);
    const hash = newHash();
    await write(session, hash, 0, 69);
    await session.checkpoint(69, hash);
    assert.equal(fs.records.size, 0);
    await write(session, hash, 69, 127);
    const blocked = deferred();
    const entered = deferred();
    fs.faults.beforeCommit = async () => { entered.resolve(); await blocked.promise; };
    const saving = session.checkpoint(127, hash);
    await entered.promise;
    assert.deepEqual(fs.events, ['flush', 'put-start']);
    assert.equal(fs.records.size, 0);
    assert.equal(await fs.create().resume.prepare(meta), null, 'another tab cannot claim a live checkpoint');
    blocked.resolve();
    await saving;
    assert.equal(fs.records.get(meta.fingerprint).offset, 127);
    await write(session, hash, 127, 151);
    await session.keep();
    assert.equal(fs.held.size, 0);
    assert.equal(fs.parts.get(partName).bytes.length, 151);
    const received = await fs.create().resume.prepare(meta);
    assert.equal(received.offset, 127);
    assert.equal(received.prefix, sha(data.subarray(0, 127)));
    assert.equal(fs.parts.get(partName).bytes.length, 127);
    assert.ok(fs.events.includes('truncate:127'));
    await write(received, received.hash, received.offset, meta.size);
    await received.checkpoint(meta.size, received.hash);
    assert.equal(received.hash.hex(), sha(data));
    const { file, release } = await received.writer.close();
    assert.equal(sha(Buffer.from(await file.arrayBuffer())), sha(data));
    assert.equal(file.name, meta.name);
    assert.equal(fs.records.has(meta.fingerprint), false, 'success clears the record before delivery');
    assert.equal(await fs.create().resume.prepare(meta), null, 'download lease still holds the lock');
    await release();
    assert.equal(fs.parts.size, 0);
    assert.equal(fs.held.size, 0);
});

test('prepare and restart leave a preserved, checkpoint-less completion for the janitor', async () => {
    const fs = environment();
    const { resume, newHash } = fs.create();
    const session = await resume.prepare(meta);
    await write(session, newHash(), 0, meta.size);
    const output = await session.writer.close();
    assert.equal(fs.records.size, 0);
    assert.deepEqual([...fs.held], [`wispdrop:${namespace}:${meta.fingerprint}`]);
    const preserving = output.preserve();
    assert.equal(output.preserve(), preserving);
    assert.equal(output.release(), preserving);
    await preserving;
    assert.equal(fs.held.size, 0);
    assert.equal(await output.downloadSource(), null);
    assert.equal(await fs.create().resume.prepare(meta), null);
    assert.equal(await fs.create().resume.prepare(meta, { restart: true }), null);
    assert.equal(fs.held.size, 0);
    assert.deepEqual(fs.parts.get(partName).bytes, data);
    fs.advance(day);
    await resume.cleanup();
    assert.equal(fs.parts.has(partName), false);
    const fresh = await resume.prepare(meta);
    assert.equal(fresh.offset, 0);
    await fresh.writer.abort();
});

test('explicit cancel cannot leave a checkpoint committed by an overlapping transaction', async () => {
    const fs = environment();
    const { resume, newHash } = fs.create();
    const session = await resume.prepare(meta);
    const hash = newHash();
    await write(session, hash, 0, 128);
    const blocked = deferred();
    const entered = deferred();
    fs.faults.beforeCommit = async () => { entered.resolve(); await blocked.promise; };
    const checkpoint = session.checkpoint(128, hash);
    await entered.promise;
    const cancellation = session.writer.abort();
    assert.equal(await fs.create().resume.prepare(meta), null);
    blocked.resolve();
    await Promise.all([checkpoint, cancellation]);
    assert.deepEqual([fs.records.size, fs.parts.size, fs.held.size], [0, 0, 0]);
});

test('a failed IDB commit does not advertise the flushed but uncommitted suffix', async () => {
    const fs = environment();
    const { session, hash } = await checkpointFixture(fs);
    await write(session, hash, 77, 180);
    fs.faults.beforeCommit = () => { throw new DOMException('Full', 'QuotaExceededError'); };
    await assert.rejects(session.checkpoint(180, hash), { name: 'QuotaExceededError' });
    await session.keep();
    const received = await fs.create().resume.prepare(meta);
    assert.equal(received.offset, 77);
    assert.equal(fs.parts.get(partName).bytes.length, 77);
    await received.writer.abort();
    assert.deepEqual([fs.records.size, fs.parts.size, fs.held.size], [0, 0, 0]);
});

test('corrupt context, digest, metadata, and missing/damaged bytes all restart from zero', async () => {
    for (const corrupt of [
        ({ record }) => { record.context.version = 'future'; },
        ({ record }) => { record.context.hBytes = 3; },
        ({ record }) => { record.context.words[0] ^= 1; },
        ({ record }) => { record.context.blocks[15] = 1; },
        ({ record }) => { record.name = 'other.bin'; },
        ({ record }) => { record.offset = 0; },
        ({ record }) => { record.prefix = '0'.repeat(64); },
        ({ part }) => { part.bytes[10] ^= 1; },
        ({ part }) => { part.bytes = part.bytes.slice(0, 75); },
        ({ fs }) => { fs.parts.delete(partName); }
    ]) {
        const fs = environment();
        const { session } = await checkpointFixture(fs);
        await session.keep();
        corrupt({ fs, record: fs.records.get(meta.fingerprint), part: fs.parts.get(partName) });
        const reset = await fs.create().resume.prepare(meta);
        assert.equal(reset.offset, 0);
        assert.equal(reset.prefix, null);
        assert.equal(reset.hash, null);
        assert.equal(fs.records.size, 0);
        assert.equal(fs.parts.get(partName).bytes.length, 0);
        await reset.keep();
        assert.deepEqual([fs.records.size, fs.parts.size, fs.held.size], [0, 0, 0]);
    }
});

test('explicit restart clears an older checkpoint once it holds the lock', async () => {
    const fs = environment();
    const { session } = await checkpointFixture(fs, 128);
    assert.equal(await fs.create().resume.prepare(meta, { restart: true }), null);
    await session.keep();
    const fresh = await fs.create().resume.prepare(meta, { restart: true });
    assert.equal(fresh.offset, 0);
    assert.equal(fs.records.size, 0);
    await fresh.keep();
    assert.equal(fs.parts.size, 0);
});

test('cleanup respects active locks and expires checkpoints and owned orphans at exactly 24 hours', async () => {
    const fs = environment();
    const { session } = await checkpointFixture(fs, 128);
    const orphan = `${'2'.repeat(64)}.part`;
    fs.parts.set(orphan, fs.attachment(orphan));
    fs.parts.set('unrelated.part', fs.attachment('unrelated.part'));
    fs.advance(day - 1);
    const { resume } = fs.create();
    await resume.cleanup();
    assert.equal(fs.parts.has(orphan), true);
    fs.advance(1);
    await resume.cleanup();
    assert.equal(fs.parts.has(orphan), false);
    assert.equal(fs.records.has(meta.fingerprint), true, 'even expired checkpoints in use survive sweeping');
    await session.keep();
    await resume.cleanup();
    assert.deepEqual([...fs.parts.keys()], ['unrelated.part']);
    assert.equal(fs.records.size, 0);
    assert.equal(fs.held.size, 0);
});

test('prepare refuses exact expiry and cancellation preserves an owned valid checkpoint', async () => {
    const fs = environment();
    const { session } = await checkpointFixture(fs);
    await session.keep();
    fs.advance(day - 1);
    const controller = new AbortController();
    fs.faults.getFile = () => controller.abort();
    const { resume } = fs.create();
    await assert.rejects(resume.prepare(meta, { signal: controller.signal }), { name: 'AbortError' });
    assert.equal(fs.records.get(meta.fingerprint).offset, 77);
    assert.equal(fs.held.size, 0);
    delete fs.faults.getFile;
    const before = await resume.prepare(meta);
    assert.equal(before.offset, 77);
    await before.keep();
    fs.advance(1);
    const after = await resume.prepare(meta);
    assert.equal(after.offset, 0);
    await after.keep();
});

test('explicit cancel during prefix verification discards its owned checkpoint, not other files', async () => {
    const fs = environment();
    const {session} = await checkpointFixture(fs);
    await session.keep();
    const unrelated = `${'b'.repeat(64)}.part`;
    fs.parts.set(unrelated, fs.attachment(unrelated));
    const controller = new AbortController();
    fs.faults.getFile = () => controller.abort();
    const {resume} = fs.create();
    await assert.rejects(resume.prepare(meta, {signal: controller.signal, discardOnAbort: () => true}), {name: 'AbortError'});
    assert.equal(fs.records.has(meta.fingerprint), false);
    assert.deepEqual([...fs.parts.keys()], [unrelated]);
    assert.equal(fs.held.size, 0);
});

test('unavailable IndexedDB or sync worker yields a generic OPFS fallback without leaks', async () => {
    for (const fault of ['openDb', 'openWorker']) {
        const fs = environment();
        fs.faults[fault] = true;
        const { resume } = fs.create();
        assert.equal(resume.available(), true, 'runtime opening performs the definitive capability check');
        assert.equal(await resume.prepare(meta), null);
        assert.deepEqual([fs.records.size, fs.parts.size, fs.held.size], [0, 0, 0]);
    }
});
