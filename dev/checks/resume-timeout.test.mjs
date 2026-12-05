import assert from 'node:assert/strict';
import { File } from 'node:buffer';
import { webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { test } from 'node:test';
import vm from 'node:vm';

const app = (await Promise.all(['vendor/sha256.js', 'stream-writer.js', 'resume-manager.js', 'network.js']
    .map(path => readFile(new URL(`../../public/scripts/${path}`, import.meta.url), 'utf8')))).join('\n');

function gate() {
    let open;
    const promise = new Promise(resolve => { open = resolve; });
    return { promise, open };
}

function clock() {
    let now = 0;
    let sequence = 0;
    const timers = new Map();
    return {
        setTimeout(fn, ms) {
            const id = ++sequence;
            timers.set(id, { due: now + ms, fn });
            return id;
        },
        clearTimeout(id) { timers.delete(id); },
        async advanceTo(target, pendingInAnotherBrowser) {
            for (;;) {
                const next = [...timers.entries()]
                    .filter(([id, { due }]) => id !== pendingInAnotherBrowser && due <= target)
                    .sort((a, b) => a[1].due - b[1].due)[0];
                if (!next) break;
                const [id, { due, fn }] = next;
                now = Math.max(now, due);
                timers.delete(id);
                fn();
                await nextTurn();
            }
            now = target;
            await nextTurn();
        }
    };
}

async function setup() {
    const timer = clock();
    const frames = [];
    const outputs = [];
    const context = vm.createContext({
        AbortController, ArrayBuffer, Uint8Array, DOMException, File, TextEncoder, crypto: webcrypto,
        setTimeout: timer.setTimeout, clearTimeout: timer.clearTimeout,
        Events: { fire: (type, detail) => { if (type === 'files-received') outputs.push(detail); } },
        Localization: { getTranslation: key => key }
    });
    context.window = context;
    const { Peer, TransferResume: resume, TransferStorage: storage, sha256 } =
        vm.runInContext(`${app}\n({ Peer, TransferResume, TransferStorage, sha256 })`, context);

    const bytes = Uint8Array.from({ length: 280 }, (_, index) => (index * 71) & 255);
    const offset = 77;
    const mime = 'application/octet-stream';
    const file = new File([bytes], 'sample.bin', { type: mime, lastModified: 42 });
    const fingerprint = await resume.fingerprint(file);
    const checkpoint = Object.freeze({
        fingerprint, offset, version: resume._version, size: file.size, name: file.name, mime,
        fileName: resume._fileName(fingerprint), updatedAt: Date.now(),
        prefix: sha256.create().update(bytes.subarray(0, offset)).hex(),
        context: resume._snapshot(sha256.create().update(bytes.subarray(0, offset)))
    });
    const originalPart = bytes.slice(0, offset);
    let record = checkpoint;
    let part = originalPart.slice();
    let claimed = false;
    const diskRead = gate();
    const senderRead = gate();
    const enteredDiskRead = gate();
    const enteredSenderRead = gate();
    const handle = {
        async getFile() {
            const saved = new File([part], checkpoint.fileName, { type: mime });
            // Gate only the persisted prefix read, not the delivered output's getFile().
            if (part.length === file.size) return saved;
            return { size: saved.size, slice: (start, end) => ({ async arrayBuffer() {
                enteredDiskRead.open();
                await diskRead.promise;
                return saved.slice(start, end).arrayBuffer();
            } }) };
        }
    };
    const directory = {
        async getFileHandle(name) { assert.equal(name, checkpoint.fileName); return handle; },
        async removeEntry(name) { assert.equal(name, checkpoint.fileName); part = null; }
    };
    context.navigator = { storage: { getDirectory: async () => ({ getDirectoryHandle: async () => directory }) } };
    // Model the storage APIs, not the session, hash, snapshot, timeout, or cleanup logic.
    resume.available = () => true;
    resume._claim = async () => {
        assert.equal(claimed, false);
        claimed = true;
        return async () => { claimed = false; };
    };
    resume._openDb = async () => ({ close() {} });
    resume._transaction = async (_db, _mode, action) => action({
        get: key => { assert.equal(key, fingerprint); return record; },
        delete: key => { assert.equal(key, fingerprint); record = null; }
    });
    storage.modeFor = () => 'opfs';
    storage._openWorker = async (_directory, name, resumeOffset) => {
        assert.equal(name, checkpoint.fileName);
        assert.equal(resumeOffset, offset);
        return {
            async write(chunk) { part = Uint8Array.from([...part, ...chunk]); },
            async close() {}, async abort() {}
        };
    };

    function makePeer(side) {
        const peer = Object.create(Peer.prototype);
        return Object.assign(peer, { _peerId: side, rtcSupported: true });
    }
    const sender = makePeer('sender');
    const receiver = makePeer('receiver');
    function send(message, peer, side) {
        if (typeof message === 'string') frames.push({ side, ...JSON.parse(message) });
        queueMicrotask(() => peer._onMessage(message));
    }
    sender._send = message => send(message, receiver, 'sender');
    receiver._send = message => send(message, sender, 'receiver');
    const source = {
        name: file.name, type: file.type, size: file.size, lastModified: file.lastModified,
        slice(start, end) {
            const blob = file.slice(start, end);
            if (start !== 0 || end !== offset) return blob;
            return { async arrayBuffer() {
                enteredSenderRead.open();
                await senderRead.promise;
                return blob.arrayBuffer();
            } };
        }
    };
    await sender.requestFileTransfer([source]);
    await receiver._respondToFileTransferRequest(true);
    await enteredDiskRead.promise;
    return {
        timer, frames, outputs, source, sender, receiver, diskRead, senderRead, enteredSenderRead, offset,
        async expectRetained() {
            await nextTurn();
            for (let turn = 0; claimed && turn < 10; turn++) await nextTurn();
            assert.equal(claimed, false, 'aborted attempt must release checkpoint ownership');
            assert.deepEqual(record, checkpoint, 'unchanged IDB checkpoint');
            assert.deepEqual(part, originalPart, 'unchanged OPFS prefix');
        }
    };
}

function assertStoppedWithoutHeader({ sender, receiver, frames, outputs }, failingSide) {
    assert.equal(sender._fileTransfer, null);
    assert.equal(receiver._fileTransfer, null);
    const failures = frames.filter(frame => frame.type === 'files-transfer-response' && frame.accepted === false);
    assert.equal(failures.length, 1);
    assert.equal(failures[0].side, failingSide);
    assert.equal(frames.some(frame => frame.type === 'header'), false);
    assert.deepEqual(outputs, []);
}

test('timeout while the receiver is rehashing OPFS leaves the unadopted checkpoint intact', async () => {
    const fixture = await setup();
    await fixture.timer.advanceTo(119_999);
    assert.equal(fixture.receiver._fileTransfer.phase, 'accepted');
    assert.equal(fixture.receiver._fileTransfer.writer, undefined);
    await fixture.timer.advanceTo(120_000);
    assertStoppedWithoutHeader(fixture, 'sender');
    fixture.diskRead.open();
    await fixture.expectRetained();
});

for (const mode of ['receiver', 'sender']) {
    test(`${mode} timeout during source-prefix alignment preserves the adopted checkpoint`, async () => {
        const fixture = await setup();
        const diskDone = mode === 'receiver' ? 70_000 : 5_000;
        await fixture.timer.advanceTo(diskDone);
        fixture.diskRead.open();
        await fixture.enteredSenderRead.promise;
        assert.equal(fixture.receiver._fileTransfer.phase, 'resume-ready');
        assert.equal(fixture.sender._fileTransfer.phase, 'aligning');
        assert.equal(fixture.receiver._fileTransfer.resume.offset, fixture.offset);

        if (mode === 'receiver') {
            // The receiver's original offer deadline covers both reads; the sender's
            // own alignment deadline is still 70 seconds away when this fires.
            await fixture.timer.advanceTo(119_999);
            assert(fixture.receiver._fileTransfer);
            await fixture.timer.advanceTo(120_000);
        } else {
            // A due timer in another tab need not execute before an incoming frame.
            // Deliver the sender's real timer-generated rejection first.
            const receiverDeadline = fixture.receiver._fileTransfer.timeout;
            await fixture.timer.advanceTo(diskDone + 120_000, receiverDeadline);
        }
        assertStoppedWithoutHeader(fixture, mode);
        fixture.senderRead.open();
        await fixture.expectRetained();
    });
}

test('prefix reads that finish immediately before the receiver deadline still verify and resume', async () => {
    const fixture = await setup();
    await fixture.timer.advanceTo(70_000);
    fixture.diskRead.open();
    await fixture.enteredSenderRead.promise;
    await fixture.timer.advanceTo(119_999);
    fixture.senderRead.open();
    await nextTurn();
    assert.equal(fixture.frames.find(frame => frame.type === 'header')?.offset, fixture.offset);
    assert.equal(fixture.outputs[0]?.integrityVerified, true);
    assert.equal(fixture.outputs[0]?.files[0].size, fixture.source.size);
    await fixture.outputs[0].release();
});
