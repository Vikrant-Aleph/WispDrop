import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as nextTurn} from 'node:timers/promises';
import vm from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../../public/scripts/network.js', import.meta.url), 'utf8');
function setup(storage = {}) {
    const events = [];
    const {Peer, RTCPeer} = vm.runInNewContext(`${source}\n;({Peer, RTCPeer})`, {
        AbortController, ArrayBuffer, clearTimeout, setTimeout,
        TransferStorage: {limit: 50 * 1024 * 1024, modeFor: () => 'memory', ...storage},
        Localization: {getTranslation: key => key},
        Events: {fire: (type, detail) => events.push({type, detail})}
    });
    return {Peer, RTCPeer, events};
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
