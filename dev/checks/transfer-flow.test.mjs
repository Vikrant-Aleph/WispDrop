import assert from 'node:assert/strict';
import {createHash, webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setImmediate as nextTurn} from 'node:timers/promises';
import vm from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../../public/scripts/network.js', import.meta.url), 'utf8');
function setup(storage = {}, resume) {
    const events = [];
    const context = vm.createContext({
        AbortController, ArrayBuffer, Uint8Array, clearTimeout, setTimeout,
        crypto: {getRandomValues: (...args) => webcrypto.getRandomValues(...args)},
        TransferStorage: {limit: 50 * 1024 * 1024, modeFor: () => 'memory', ...storage},
        TransferResume: resume,
        Localization: {getTranslation: key => key},
        Events: {fire: (type, detail) => events.push({type, detail})}
    });
    context.window = context;
    vm.runInContext(readFileSync(new URL('../../public/scripts/vendor/sha256.js', import.meta.url), 'utf8'), context);
    const {Peer, RTCPeer} = vm.runInContext(`${source}\n;({Peer, RTCPeer})`, context);
    return {Peer, RTCPeer, events, context, sha256: context.sha256};
}

function mockPeer(t, prototype) {
    const out = [];
    const peer = Object.assign(Object.create(prototype), {
        _peerId: 'fixture', _send: message => out.push(typeof message === 'string' ? JSON.parse(message) : message)
    });
    t.after(() => peer._failFileTransfer(peer._fileTransfer, false, undefined, false));
    return {peer, out};
}

function gated() {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return {resolve, promise};
}

test('HEIC and HEIF files are sent unchanged even though the browser does not generate a thumbnail', async t => {
    const {Peer, context} = setup();
    Object.assign(context, {navigator: {userAgent: '', clipboard: {}}, document: {}});
    vm.runInContext(readFileSync(new URL('../../public/scripts/util.js', import.meta.url), 'utf8'), context);
    for (const extension of ['heic', 'heif']) {
        const {peer, out} = mockPeer(t, Peer.prototype);
        const original = new Uint8Array([9, 2, 7, 0]);
        const file = new File([original], `photo.${extension}`, {type: `image/${extension}`});
        await assert.rejects(context.getThumbnailAsDataUrl(file), /HEIC\/HEIF/);
        await peer.requestFileTransfer([file]);
        assert.equal(out[0].thumbnailDataUrl, '');
        assert.deepEqual(out[0].header, [{name: file.name, size: original.length, mime: file.type}]);
        peer._onMessage('{"type":"files-transfer-response","accepted":true}');
        await nextTurn();
        assert.deepEqual(new Uint8Array(out[2]), original);
        assert.equal(peer._fileTransfer.phase, 'sent');
    }
});

class TestChannel extends EventTarget {
    readyState = 'open';
    bufferedAmount = 1024 * 1024;
    handlers = new Map();

    addEventListener(type, listener, options) {
        this.handlers.set(type, listener);
        super.addEventListener(type, listener, options);
    }

    removeEventListener(type, listener, options) {
        this.handlers.delete(type);
        super.removeEventListener(type, listener, options);
    }
}

test('RTC waits before reading, resumes only at low water, and cleans listeners on abort', async t => {
    const {RTCPeer} = setup();
    const {peer, out} = mockPeer(t, RTCPeer.prototype);
    const channel = new TestChannel();
    peer._channel = channel;
    peer._conn = {sctp: {maxMessageSize: 32 * 1024}};
    const blob = new Blob([new Uint8Array(64 * 1024)]);
    const reads = [];
    const file = {size: blob.size, slice: (from, to) => { reads.push([from, to]); return blob.slice(from, to); }};
    const state = peer._beginFileTransfer('send', {files: [file], offset: 0});
    const transfer = peer._sendPartition(state);
    await nextTurn();
    assert.deepEqual(reads, []);
    assert(channel.handlers.has('bufferedamountlow'));
    channel.bufferedAmount = 256 * 1024 + 1;
    channel.dispatchEvent(new Event('bufferedamountlow'));
    await nextTurn();
    assert.deepEqual(reads, []);
    channel.bufferedAmount--;
    channel.dispatchEvent(new Event('bufferedamountlow'));
    await transfer;
    assert.deepEqual(reads, [[0, 32768], [32768, 65536]]);
    assert.equal(out.length, 2);
    assert.equal(channel.handlers.size, 0);

    channel.bufferedAmount = 1024 * 1024;
    state.offset = 0;
    const aborted = peer._sendPartition(state);
    channel.readyState = 'closed';
    channel.dispatchEvent(new Event('close'));
    await aborted;
    assert.deepEqual(reads, [[0, 32768], [32768, 65536]]);
    assert.equal(channel.handlers.size, 0);
    assert.equal(peer._fileTransfer, null);
});

test('partition acknowledgement is sent only after queued writes settle; commit follows expected length', async t => {
    const first = gated();
    const writes = [];
    const file = {size: 5, name: 'file.bin'};
    const {Peer, events} = setup({open: async () => ({
        async write(chunk) { writes.push(chunk.byteLength); if (writes.length === 1) await first.promise; },
        async close() { assert.deepEqual(writes, [3, 2]); return {file}; },
        async abort() {}
    })});
    const {peer, out} = mockPeer(t, Peer.prototype);
    const header = {name: file.name, size: file.size, mime: 'application/octet-stream'};
    peer._onMessage(JSON.stringify({type: 'request', header: [header], totalSize: 5}));
    await peer._respondToFileTransferRequest(true);
    peer._onMessage(JSON.stringify({type: 'header', ...header}));
    peer._onMessage(new ArrayBuffer(3));
    peer._onMessage('{"type":"partition","offset":3}');
    await nextTurn();
    assert.deepEqual(writes, [3]);
    assert(!out.some(frame => frame.type === 'partition-received'));
    first.resolve();
    await peer._fileTransfer.queue;
    assert.deepEqual(out.find(frame => frame.type === 'partition-received'), {type: 'partition-received', offset: 3});
    peer._onMessage(new ArrayBuffer(2));
    await peer._fileTransfer.queue;
    assert.equal(peer._fileTransfer, null);
    assert(out.some(frame => frame.type === 'file-transfer-complete'));
    assert(events.some(event => event.type === 'files-received' && event.detail.files[0] === file));
});

test('direct picker starts in the accept stack and rejecting it never opens a target', async t => {
    const choice = gated();
    let calls = 0;
    const {Peer, events} = setup({modeFor: () => 'direct', pick: () => { calls++; return choice.promise.then(() => {
        const error = new Error('User canceled'); error.name = 'AbortError'; throw error;
    }); }, open: () => assert.fail('must not open a destination')});
    const {peer, out} = mockPeer(t, Peer.prototype);
    const header = {name: 'test.bin', size: 55 * 1024 * 1024, mime: ''};
    peer._onMessage(JSON.stringify({type: 'request', header: [header], totalSize: header.size}));
    await peer._respondToFileTransferRequest(true, false);
    assert.equal(calls, 0);
    const accept = peer._respondToFileTransferRequest(true, true);
    assert.equal(calls, 1);
    assert.deepEqual(out, []);
    choice.resolve();
    await accept;
    assert.equal(out[0].accepted, false);
    assert(events.some(event => event.detail === 'notifications.file-save-canceled'));
});

test('an accepted empty file can complete without a binary frame', async t => {
    const file = {name: 'empty.txt', size: 0};
    const {Peer, events} = setup({open: async () => ({
        write: () => assert.fail('must not write empty content'),
        async close() { return {file}; },
        async abort() {}
    })});
    const {peer, out} = mockPeer(t, Peer.prototype);
    peer._onMessage(JSON.stringify({type: 'request', header: [file], totalSize: 0}));
    await peer._respondToFileTransferRequest(true);
    peer._onMessage(JSON.stringify({type: 'header', ...file}));
    await peer._fileTransfer.queue;
    assert(out.some(frame => frame.type === 'file-transfer-complete'));
    assert(events.some(event => event.type === 'files-received' && event.detail.files[0] === file));
});

test('new sender accepts the legacy nested partition acknowledgement', async t => {
    const {Peer} = setup();
    const {peer, out} = mockPeer(t, Peer.prototype);
    const file = new File([new Uint8Array((1024 * 1024) + 1)], 'fixture.bin');
    await peer.requestFileTransfer([file]);
    peer._onMessage('{"type":"files-transfer-response","accepted":true}');
    while (peer._fileTransfer.phase === 'sending') await nextTurn();
    const partition = out.find(frame => frame.type === 'partition');
    assert.equal(partition.offset, 1024 * 1024);
    peer._onMessage(JSON.stringify({type: 'partition-received', offset: partition}));
    while (peer._fileTransfer.phase === 'sending') await nextTurn();
    assert.equal(peer._fileTransfer.phase, 'sent');
    assert.equal(out.findLast(frame => frame instanceof ArrayBuffer).byteLength, 1);
});

test('the bundled browser SHA-256 matches independently calculated vectors and varied block boundaries', () => {
    const {sha256} = setup();
    const data = Uint8Array.from({length: 4097}, (_, i) => (29 * i) & 255);
    for (const size of [0, 1, 55, 56, 63, 64, 65, 127, data.length]) {
        const hasher = sha256.create();
        for (let offset = 0; offset < size; offset += 31) hasher.update(data.subarray(offset, Math.min(offset + 31, size)));
        assert.equal(hasher.hex(), createHash('sha256').update(data.subarray(0, size)).digest('hex'));
    }
});

test('negotiated SHA-256 verifies both empty and nonempty files before handing the batch to the UI', async t => {
    const chunks = [], outputs = [], releases = [];
    const {Peer, events} = setup({modeFor: () => 'opfs', open: async (_mode, expected) => ({
        async write(chunk) { chunks.push(chunk); },
        async close() {
            const output = {
                file: new File(chunks.splice(0), expected.name),
                async release() { releases.push(expected.name); },
                preserve() { assert.fail('the transfer must not preserve completed output'); },
                async downloadSource() { assert.fail('only the UI may request a source'); }
            };
            outputs.push(output);
            return output;
        },
        async abort() { assert.fail('a valid stream should not abort'); }
    })});
    const {peer: sender} = mockPeer(t, Peer.prototype);
    const {peer: receiver} = mockPeer(t, Peer.prototype);
    sender.rtcSupported = receiver.rtcSupported = true;
    const sent = [];
    sender._send = message => {
        if (typeof message === 'string') sent.push(JSON.parse(message));
        queueMicrotask(() => receiver._onMessage(message));
    };
    receiver._send = message => queueMicrotask(() => sender._onMessage(message));
    await sender.requestFileTransfer([new File([], 'empty.txt'), new File(['测试\n'], 'complete.txt')]);
    await receiver._respondToFileTransferRequest(true);
    for (let i = 0; sender._busy && i < 20; i++) await nextTurn();
    assert.equal(sender._busy, false);
    const done = sent.filter(frame => frame.type === 'file-transfer-done');
    assert.equal(done.length, 2);
    assert.notEqual(done[0].fileId, done[1].fileId);
    assert.equal(done[0].sha256, createHash('sha256').digest('hex'));
    assert.equal(done[1].sha256, createHash('sha256').update('测试\n').digest('hex'));
    const result = events.find(event => event.type === 'files-received');
    assert.equal(result.detail.integrityVerified, true);
    assert.equal(result.detail.storageMode, 'opfs');
    assert.deepEqual(Array.from(result.detail.outputs), outputs);
    assert.deepEqual(Array.from(result.detail.files), outputs.map(output => output.file));
    assert.deepEqual(events.filter(event => event.type === 'file-received').map(event => event.detail),
        outputs.map(output => output.file), 'the Android event still receives the File');
    assert.equal(await result.detail.files[1].text(), '测试\n');
    await result.detail.release();
    assert.deepEqual(releases, ['empty.txt', 'complete.txt']);
});

test('a bad digest or byte count never commits a direct writer and reports the failure', async t => {
    for (const invalid of ['sha256', 'totalBytes', 'fileId']) {
        let writes = 0, aborted = 0;
        const {Peer, events} = setup({modeFor: () => 'direct', pick: async () => ({}), open: async () => ({
            async write() { writes++; },
            async close() { assert.fail('must not commit an unverified direct writer'); },
            async abort() { aborted++; }
        })});
        const {peer, out} = mockPeer(t, Peer.prototype);
        peer.rtcSupported = true;
        const header = {name: 'checksum.bin', size: 1, mime: ''};
        const transferId = '1'.repeat(32);
        const fileId = `${transferId}:0`;
        peer._onMessage(JSON.stringify({type: 'request', header: [header], totalSize: 1, integrity: 'sha256-v1', transferId}));
        await peer._respondToFileTransferRequest(true, true);
        peer._onMessage(JSON.stringify({type: 'header', ...header, fileId}));
        peer._onMessage(Uint8Array.of(2).buffer);
        const frame = {type: 'file-transfer-done', fileId, totalBytes: 1, sha256: createHash('sha256').update(Uint8Array.of(2)).digest('hex')};
        if (invalid === 'sha256') frame.sha256 = createHash('sha256').update(Uint8Array.of(1)).digest('hex');
        if (invalid === 'totalBytes') frame.totalBytes = 2;
        if (invalid === 'fileId') frame.fileId = `${transferId}:1`;
        peer._onMessage(JSON.stringify(frame));
        await peer._fileTransfer.queue;
        await nextTurn();
        assert.equal(writes, 1);
        assert.equal(aborted, 1);
        assert(!events.some(event => event.type === 'files-received'));
        assert(events.some(event => event.detail === 'notifications.file-integrity-failed'));
        assert(!out.some(frame => frame.type === 'file-transfer-complete'));
        assert(out.some(frame => frame.reason === 'file-integrity-failed'));
    }
});

test('an invalid OPFS digest aborts the unchecked writer and releases earlier batch outputs', async t => {
    const completed = { name: 'verified.bin', size: 0, mime: '' };
    const pending = { name: 'unchecked.bin', size: 1, mime: '' };
    const cleaned = [];
    const {Peer, events} = setup({modeFor: () => 'opfs', open: async (_mode, header) => ({
        async write() {},
        async close() {
            assert.equal(header.name, completed.name, 'a bad digest cannot commit');
            return {
                file: new File([], completed.name),
                async release() { cleaned.push('released'); },
                async downloadSource() { assert.fail('a failed batch cannot request a source'); }
            };
        },
        async abort() { cleaned.push(`aborted:${header.name}`); }
    })});
    const {peer} = mockPeer(t, Peer.prototype);
    peer.rtcSupported = true;
    const transferId = '2'.repeat(32);
    peer._onMessage(JSON.stringify({type: 'request', header: [completed, pending], totalSize: 1, integrity: 'sha256-v1', transferId}));
    await peer._respondToFileTransferRequest(true);
    const transfer = peer._fileTransfer;
    const emptyDigest = createHash('sha256').digest('hex');
    peer._onMessage(JSON.stringify({type: 'header', ...completed, fileId: `${transferId}:0`}));
    peer._onMessage(JSON.stringify({type: 'file-transfer-done', fileId: `${transferId}:0`, totalBytes: 0, sha256: emptyDigest}));
    await transfer.queue;
    assert.equal(transfer.outputs.length, 1);
    peer._onMessage(JSON.stringify({type: 'header', ...pending, fileId: `${transferId}:1`}));
    peer._onMessage(Uint8Array.of(1).buffer);
    peer._onMessage(JSON.stringify({type: 'file-transfer-done', fileId: `${transferId}:1`, totalBytes: 1, sha256: emptyDigest}));
    await transfer.queue;
    await nextTurn();
    assert(!events.some(event => event.type === 'files-received'));
    assert.deepEqual(cleaned, ['aborted:unchecked.bin', 'released']);
});

test('old RTC peers receive the original response shape and the upgraded receiver warns about no verification', async t => {
    const {Peer, events} = setup({open: async () => ({close: async () => ({file: new File([], 'empty.bin')}), async abort() {}})});
    const {peer, out} = mockPeer(t, Peer.prototype);
    peer.rtcSupported = true;
    const header = {name: 'empty.bin', size: 0};
    peer._onMessage(JSON.stringify({type: 'request', header: [header], totalSize: 0}));
    await peer._respondToFileTransferRequest(true);
    peer._onMessage(JSON.stringify({type: 'header', ...header}));
    await peer._fileTransfer.queue;
    assert.deepEqual(out, [{type: 'files-transfer-response', accepted: true}, {type: 'file-transfer-complete'}]);
    assert(events.some(event => event.detail === 'notifications.file-integrity-unsupported'));
    assert.equal(events.find(event => event.type === 'files-received').detail.integrityVerified, false);
});

for (const kind of ['authentic prefix', 'different prefix', 'invalid offset']) {
    test(`resumable RTC negotiates a ${kind} without reusing unverified bytes`, async t => {
        const fingerprint = 'f'.repeat(64);
        const data = Uint8Array.of(11, 22, 33, 44, 55);
        const prefix = kind === 'different prefix' ? Uint8Array.of(12, 22) : data.slice(0, 2);
        const offers = [], accepts = [], sentLengths = [], checkpoints = [];
        let discarded = 0;
        const resume = {
            available: () => true,
            fingerprint: async () => fingerprint,
            async hashPrefix(file, offset) {
                const bytes = new Uint8Array(await file.slice(0, offset).arrayBuffer());
                return {hash: env.sha256.create().update(bytes), digest: createHash('sha256').update(bytes).digest('hex')};
            },
            async prepare(meta, {restart}) {
                assert.equal(meta.fingerprint, fingerprint);
                const parts = restart ? [] : [prefix];
                return {
                    offset: restart ? 0 : prefix.length,
                    prefix: restart ? null : createHash('sha256').update(prefix).digest('hex'),
                    hash: restart ? null : env.sha256.create().update(prefix),
                    writer: {
                        async write(chunk) { parts.push(chunk); },
                        async close() { return {file: new File(parts, 'sample.bin')}; },
                        async abort() { discarded++; }
                    },
                    async checkpoint(offset) { checkpoints.push(offset); },
                    async keep() { assert.fail('completed transfers should not hold a checkpoint'); }
                };
            }
        };
        const env = setup({modeFor: () => 'opfs'}, resume);
        const {peer: sender} = mockPeer(t, env.Peer.prototype);
        const {peer: receiver} = mockPeer(t, env.Peer.prototype);
        sender.rtcSupported = receiver.rtcSupported = true;
        receiver._peerId = 'receiver';
        sender._fileChunkSize = () => 2;
        sender._send = message => {
            if (typeof message !== 'string') sentLengths.push(message.byteLength);
            else {
                const frame = JSON.parse(message);
                if (frame.type === 'file-offer') offers.push(frame);
            }
            queueMicrotask(() => receiver._onMessage(message));
        };
        receiver._send = message => {
            const frame = JSON.parse(message);
            if (frame.type === 'file-accept') {
                accepts.push(frame);
                if (kind === 'invalid offset' && accepts.length === 1) message = JSON.stringify({...frame, offset: 9999});
            }
            queueMicrotask(() => sender._onMessage(message));
        };
        await sender.requestFileTransfer([new File([data], 'sample.bin', {lastModified: 42})]);
        assert.equal(offers.length, 0, 'no file offer before consent');
        await receiver._respondToFileTransferRequest(true);
        for (let i = 0; sender._busy && i < 30; i++) await nextTurn();
        assert.equal(sender._busy, false);
        const valid = kind === 'authentic prefix';
        assert.equal(discarded, valid ? 0 : 1);
        assert.deepEqual(offers.map(offer => offer.restart), valid ? [false] : [false, true]);
        assert.deepEqual(accepts.map(frame => frame.offset), valid ? [2] : [2, 0]);
        assert.deepEqual(sentLengths, valid ? [2, 1] : [2, 2, 1]);
        assert.deepEqual(checkpoints, valid ? [4, 5] : [2, 4, 5]);
        const progress = env.events.filter(({type, detail}) => type === 'set-progress' &&
            detail.peerId === 'receiver' && detail.status === 'transfer').map(({detail}) => detail.progress);
        assert.deepEqual(progress, [0.4, 0.8, 1], 'unaccepted offsets never contribute to receive progress');
        const received = env.events.find(event => event.type === 'files-received')?.detail;
        assert.equal(received?.integrityVerified, true);
        assert.deepEqual(new Uint8Array(await received.files[0].arrayBuffer()), data);
    });
}

test('explicit receive cancellation is scoped to the current accepted request and discards its writer', async t => {
    let discarded = 0;
    const {Peer, events} = setup({open: async () => ({async abort() { discarded++; }})});
    const {peer, out} = mockPeer(t, Peer.prototype);
    const request = {type: 'request', header: [{name: 'sample.bin', size: 9}], totalSize: 9};
    peer._onFilesTransferRequest(request);
    peer._cancelReceivingTransfer(request);
    assert.equal(peer._fileTransfer.phase, 'pending');
    await peer._respondToFileTransferRequest(true);
    peer._cancelReceivingTransfer({...request});
    assert.equal(peer._fileTransfer.phase, 'accepted');
    peer._cancelReceivingTransfer(request);
    peer._cancelReceivingTransfer(request);
    await nextTurn();
    assert.equal(peer._fileTransfer, null);
    assert.equal(discarded, 1);
    assert.deepEqual(out, [
        {type: 'files-transfer-response', accepted: true},
        {type: 'files-transfer-response', accepted: false, reason: 'file-transfer-canceled'}
    ]);
    assert.deepEqual(events.filter(event => event.type === 'receive-transfer-active').map(event => event.detail.active), [true, false]);
});

test('only the local cancel action may discard an unadopted checkpoint during offer validation', async t => {
    for (const local of [true, false]) {
        const entered = gated();
        let observed;
        const resume = {
            available: () => true,
            prepare(_meta, {signal, discardOnAbort}) {
                entered.resolve();
                return new Promise(resolve => signal.addEventListener('abort', () => {
                    observed = Boolean(discardOnAbort());
                    resolve(null);
                }, {once: true}));
            }
        };
        const {Peer} = setup({modeFor: () => 'opfs'}, resume);
        const {peer} = mockPeer(t, Peer.prototype);
        peer.rtcSupported = true;
        const transferId = '4'.repeat(32);
        const meta = {name: 'test.bin', size: 20, mime: ''};
        const request = {type: 'request', header: [meta], totalSize: meta.size,
            integrity: 'sha256-v1', transferId, resume: 'opfs-resume-v1'};
        peer._onFilesTransferRequest(request);
        await peer._respondToFileTransferRequest(true);
        peer._onMessage(JSON.stringify({type: 'file-offer', ...meta, fileId: `${transferId}:0`, fileFingerprint: '5'.repeat(64)}));
        await entered.promise;
        const transfer = peer._fileTransfer;
        if (local) peer._cancelReceivingTransfer(request);
        else peer._onFileTransferRequestResponded({accepted: false, reason: 'file-transfer-canceled'});
        await transfer.queue;
        assert.equal(observed, local);
    }
});

test('transport interruption retains a durable session, while explicit failure discards it', async t => {
    for (const preserve of [false, true]) {
        let kept = 0, deleted = 0;
        const resume = {
            available: () => true,
            async prepare() { return {offset: 0, writer: {async abort() { deleted++; }}, async keep() { kept++; }}; }
        };
        const {Peer, RTCPeer} = setup({modeFor: () => 'opfs'}, resume);
        const {peer} = mockPeer(t, preserve ? RTCPeer.prototype : Peer.prototype);
        peer.rtcSupported = true;
        const transferId = '4'.repeat(32);
        const meta = {name: 'test.bin', size: 20, mime: ''};
        peer._onMessage(JSON.stringify({type: 'request', header: [meta], totalSize: meta.size,
            integrity: 'sha256-v1', transferId, resume: 'opfs-resume-v1'}));
        await peer._respondToFileTransferRequest(true);
        peer._onMessage(JSON.stringify({type: 'file-offer', ...meta, fileId: `${transferId}:0`, fileFingerprint: '5'.repeat(64)}));
        await peer._fileTransfer.queue;
        if (preserve) peer._disconnect();
        else peer._failFileTransfer(peer._fileTransfer, true);
        await nextTurn();
        assert.equal(kept, preserve ? 1 : 0);
        assert.equal(deleted, preserve ? 0 : 1);
    }
});
