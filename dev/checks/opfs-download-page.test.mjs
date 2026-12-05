import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const source = await readFile(new URL('../../public/scripts/opfs-download.js', import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

function fixture() {
    const timers = new Map();
    let timerId = 0;
    const messages = [], frames = [], workerMessages = [];
    let workerPort;
    class Channel {
        constructor() {
            const port = other => ({
                postMessage(data) { queueMicrotask(() => { if (!other().closed) other().onmessage?.({data}); }); },
                close() { this.closed = true; }
            });
            this.port1 = port(() => this.port2);
            this.port2 = port(() => this.port1);
        }
    }
    const workers = new EventTarget();
    const worker = Object.assign(new EventTarget(), {
        scriptURL: 'https://example.test/app/service-worker.js',
        state: 'activated',
        postMessage(data, [port]) {
            messages.push(data);
            workerPort = port;
            workerPort.onmessage = ({data}) => workerMessages.push(data);
        }
    });
    workers.controller = worker;
    const OpfsDownload = runInNewContext(`${source}\nOpfsDownload`, {
        navigator: {serviceWorker: workers}, MessageChannel: Channel, Uint8Array, URL, crypto: webcrypto,
        document: {
            createElement(tag) { assert.equal(tag, 'iframe'); return {remove() { this.removed = true; }}; },
            body: {appendChild(frame) { frames.push(frame); }}
        },
        setTimeout(run) { timers.set(++timerId, run); return timerId; },
        clearTimeout(id) { timers.delete(id); }
    });
    const control = new AbortController();
    const output = {file: {size: 20, lastModified: 123}, downloadSource: async () => ({
        directory: '.wispdrop-transfer-resume-v1', entry: 'a'.repeat(64) + '.part'
    })};
    let requested = 0;
    return {OpfsDownload, output, control, workers, messages, frames, workerMessages, timers,
        send: type => workerPort.postMessage({type}), requested: () => requested,
        start: (file = output) => OpfsDownload.start(file, '中文文件.bin', control.signal, () => requested++)};
}

test('only ready starts a scoped attachment navigation and only started + drained completes', async () => {
    const h = fixture();
    let outcome;
    const pending = h.start().then(result => { outcome = result; });
    await tick();
    assert.equal(h.messages.length, 1);
    const [request] = h.messages;
    assert.equal(request.type, 'wispdrop-download');
    assert.match(request.token, /^[a-f0-9]{32}$/);
    assert.equal(request.name, '中文文件.bin');
    assert.equal(request.lastModified, 123);
    h.send('drained');
    await tick();
    assert.equal(outcome, undefined);
    assert.equal(h.frames.length, 0);
    h.send('ready');
    await tick();
    assert.equal(h.frames.length, 1);
    assert.equal(h.frames[0].src, `https://example.test/app/__wispdrop_download/${request.token}`);
    assert.equal(h.requested(), 1);
    assert.equal(h.timers.size, 0, 'no active timer may stand in for EOF');
    h.send('ready');
    h.send('started');
    h.send('drained');
    await pending;
    assert.equal(h.frames.length, 1);
    assert.equal(h.frames[0].removed, true);
    assert.equal(outcome, 'drained');
});

test('setup expiry and unsupported worker responses fall back without starting a scoped download', async () => {
    const h = fixture();
    const first = h.start();
    await tick();
    for (const run of h.timers.values()) run();
    assert.equal(await first, 'unsupported');
    await tick();
    assert.equal(h.workerMessages[0]?.type, 'cancel');
    const second = h.start();
    await tick();
    h.send('unsupported');
    assert.equal(await second, 'unsupported');
    assert.equal(h.frames.length, 0);
    assert.equal(await h.start({}), 'unsupported');
});

test('abort after a ready registration and controlling worker replacement cannot report drained', async () => {
    for (const changeWorker of [false, true]) {
        const h = fixture();
        const pending = h.start();
        await tick();
        h.send('ready');
        h.send('started');
        await tick();
        if (changeWorker) {
            h.workers.controller = null;
            h.workers.dispatchEvent(new Event('controllerchange'));
        } else h.control.abort();
        assert.equal(await pending, changeWorker ? 'failed' : 'canceled');
        await tick();
        assert.equal(h.workerMessages[0]?.type, 'cancel');
        assert.equal(h.frames[0].removed, true);
    }
});
