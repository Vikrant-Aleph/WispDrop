import assert from 'node:assert/strict';
import { openAsBlob } from 'node:fs';
import { mkdtemp, open, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const uiSource = await readFile(new URL('../../public/scripts/ui.js', import.meta.url), 'utf8');
const zipSource = await readFile(new URL('../../public/scripts/libs/zip.min.js', import.meta.url), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

function loadZip() {
    const exports = {};
    runInNewContext(zipSource, {exports, module: {exports}, Blob, Response, TextEncoder, TextDecoder,
        WritableStream, ReadableStream, TransformStream, Uint8Array, Uint16Array, Uint32Array, DataView,
        setTimeout, clearTimeout, AbortController}, {filename: 'zip.min.js'});
    return exports;
}

function fixtures({storage = {}, navigator = {}, window = {}, download} = {}) {
    let now = 0, timerId = 0;
    const timers = new Map();
    function advance(ms) {
        const end = now + ms;
        while (true) {
            const next = [...timers.entries()].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
            if (!next) break;
            const [id, timer] = next;
            timers.delete(id);
            now = timer.at;
            timer.run();
        }
        now = end;
    }

    const attempts = [], urls = new Map(), revoked = [], items = new Map(), listeners = new Map();
    class Element {
        attributes = {};
        children = [];
        classList = {add() {}, remove() {}};
        dataset = {};
        named = new Map();
        selectedIndex = 0;
        events = new Map();
        constructor(tag) { this.tag = tag; }
        setAttribute(name, value) { this.attributes[name] = value; }
        removeAttribute(name) { delete this.attributes[name]; }
        addEventListener(type, callback) { this.events.set(type, callback); }
        querySelector(selector) {
            if (!this.named.has(selector)) this.named.set(selector, new Element(selector));
            return this.named.get(selector);
        }
        querySelectorAll() { return []; }
        appendChild(child) { child.parent = this; this.children.push(child); }
        remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); }
        focus() {}
        set innerHTML(value) { assert.equal(value, ''); this.children.length = 0; }
        click(isTrusted = false) {
            if ('disabled' in this.attributes) return;
            if (this.tag === 'a') attempts.push({name: this.download, url: this.href});
            this.events.get('click')?.({isTrusted});
            return this.onclick?.({isTrusted});
        }
    }
    for (const id of ['receive-file-dialog', 'receive-request-dialog']) items.set(id, new Element('x-dialog'));
    items.get('receive-file-dialog').querySelector('#download-btn').setAttribute('disabled', true);
    items.get('receive-file-dialog').querySelector('#plain-download-btn').setAttribute('hidden', true);
    const Events = {
        on(type, handler) {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(handler);
        },
        fire(type, detail) { for (const handler of listeners.get(type) ?? []) handler({detail}); },
    };
    const zip = loadZip();
    const classes = runInNewContext(uiSource + '\n({ReceiveFileDialog, ReceiveRequestDialog, ReceivedFilesBatch, NoSleepUI, Notifications})', {
        $: id => items.get(id),
        document: {createElement: tag => new Element(tag), activeElement: {blur() {}}},
        window: {blur() {}, ...window}, navigator, Events, zip, WritableStream, AbortController, console,
        OpfsDownload: download,
        changeFavicon() {}, Localization: {getTranslation: key => key, getPageTitle: () => 'WispDrop'},
        TransferStorage: {limit: 50 * 1024 * 1024, modeFor: request => request.mode, ...storage},
        URL: {
            createObjectURL(blob) { const url = `blob:fake-${urls.size + revoked.length}`; urls.set(url, blob); return url; },
            revokeObjectURL(url) { revoked.push(url); urls.delete(url); },
        },
        setTimeout(run, ms) { timers.set(++timerId, {run, at: now + ms}); return timerId; },
    }, {filename: 'ui.js'});
    classes.NoSleepUI.enable = () => {};
    function peer(id) {
        items.set(id, {ui: {_displayName: () => id, _connectionHash: 'hash', _badgeClassName: () => 'badge-room-ip'}});
    }
    return {...classes, peer, items, advance, Events, attempts, urls, revoked, zip};
}

const requestOf = mode => ({mode, header: [{name: 'incoming.bin'}], imagesOnly: false, totalSize: 10});
const batchOf = (files, release, storageMode = 'opfs') => ({peerId: 'peer', files, release, storageMode,
    imagesOnly: files.every(file => file.type === 'image/png'), totalSize: files.reduce((size, file) => size + file.size, 0)});

test('only trusted Accept delivers activation; direct prompts remain pending after synthetic clicks', () => {
    const env = fixtures();
    const dialog = new env.ReceiveRequestDialog();
    env.peer('peer');
    const replies = [];
    env.Events.on('respond-to-files-transfer-request', e => replies.push(e.detail));
    const direct = requestOf('direct');
    env.Events.fire('files-transfer-request', {peerId: 'peer', request: direct});
    dialog.$acceptRequestBtn.click();
    assert.equal(replies[0].request, direct);
    assert.equal(replies[0].userGesture, false);
    assert.equal(dialog.isShown(), true);
    dialog.$acceptRequestBtn.click(true);
    assert.equal(replies[1].request, direct);
    assert.equal(replies[1].userGesture, true);
    assert.equal(dialog.isShown(), false);

    for (const mode of ['memory', 'opfs']) {
        const request = requestOf(mode);
        env.Events.fire('files-transfer-request', {peerId: 'peer', request});
        env.advance(300);
        dialog.$acceptRequestBtn.click();
        assert.equal(replies.at(-1).request, request);
        assert.equal(replies.at(-1).accepted, true);
        assert.equal(replies.at(-1).userGesture, false);
        assert.equal(dialog.isShown(), false);
    }
    env.Events.fire('files-transfer-request', {peerId: 'peer', request: direct});
    env.advance(300);
    dialog._onKeyDown({code: 'Escape', isTrusted: true});
    assert.equal(replies.at(-1).accepted, false);
    assert.equal(replies.at(-1).userGesture, false);
});

test('stale queued requests do not affect an active or new-generation request', () => {
    const env = fixtures();
    const dialog = new env.ReceiveRequestDialog();
    for (const id of ['peer', 'old', 'ended', 'next']) env.peer(id);
    const show = (peerId, request) => env.Events.fire('files-transfer-request', {peerId, request});
    const end = (peerId, request) => env.Events.fire('file-transfer-request-ended', {peerId, request});
    const active = requestOf('memory'), ended = requestOf('memory'), next = requestOf('opfs');
    show('peer', active);
    show('old', requestOf('direct'));
    env.peer('old'); // replaced before dequeuing, same peer ID
    show('ended', ended);
    show('next', next);
    end('ended', ended);
    end('peer', requestOf('memory'));
    assert.equal(dialog.isShown(), true);
    end('peer', active);
    env.advance(300);
    assert.equal(dialog._activeRequest.request, next);
    env.Events.fire('peer-disconnected', 'next');
    assert.equal(dialog.isShown(), false);
});

test('unsupported OPFS fallback retains the file and blob URL after dialog close', async () => {
    const env = fixtures();
    const dialog = new env.ReceiveFileDialog();
    const file = new File(['payload'], 'image.png', {type: 'image/png'});
    let released = 0;
    env.Events.fire('files-received', batchOf([file], async () => released++));
    assert.equal(dialog.$displayName.innerText, 'dialogs.unknown-sender');
    assert.equal(dialog.$previewBox.children.length, 0);
    env.advance(500);
    assert.equal(env.attempts.length, 1); // mock browser only records the attempt
    env.advance(65_000);
    assert.equal(released, 0);
    dialog.$downloadBtn.click(true);
    assert.equal(env.attempts.length, 2);
    assert.deepEqual(env.attempts[0], env.attempts[1]);
    dialog.hide();
    env.advance(120_000);
    await flush();
    assert.equal(released, 0);
    assert.deepEqual(env.revoked, []);
});

test('a failed attachment download offers a trusted regular download without reopening the stream', async () => {
    let streams = 0, released = 0;
    const env = fixtures({download: {async start() { streams++; return 'failed'; }}});
    const dialog = new env.ReceiveFileDialog();
    const plain = dialog.$el.querySelector('#plain-download-btn');
    const file = new File(['verified bytes'], 'fallback.bin');
    env.Events.fire('files-received', batchOf([file], async () => released++));
    await flush();
    assert.equal(streams, 1);
    assert.equal(env.attempts.length, 0, 'a failure must not launch a duplicate download automatically');
    assert(!('hidden' in plain.attributes), 'the result must offer a different download path');
    plain.click();
    assert.equal(env.attempts.length, 0, 'synthetic clicks must not invoke the manual alternative');
    plain.click(true);
    assert.equal(streams, 1);
    assert.equal(env.attempts.at(-1)?.name, file.name);
    assert.equal(env.urls.get(env.attempts.at(-1)?.url), file, 'use the existing File, not a materialized copy');
    dialog.hide();
    env.advance(120_000);
    await flush();
    assert.equal(released, 0);
    assert.deepEqual(env.revoked, []);
    assert('hidden' in plain.attributes);
});

test('regular download can supersede a stalled stream; its late drain cannot release the OPFS source', async () => {
    let finish, aborted = 0, released = 0;
    const env = fixtures({download: {start(_output, _name, signal) {
        signal.addEventListener('abort', () => aborted++, {once: true});
        return new Promise(resolve => { finish = resolve; });
    }}});
    const dialog = new env.ReceiveFileDialog();
    const plain = dialog.$el.querySelector('#plain-download-btn');
    const handoffs = [];
    env.Events.on('notify-user', event => handoffs.push(event.detail));
    env.Events.fire('files-received', batchOf([new File(['bytes'], 'a.bin')], async () => released++));
    plain.click(true);
    assert.equal(aborted, 1);
    assert.equal(env.attempts.length, 1, 'the native request starts synchronously in the trusted click');
    finish('drained');
    await flush();
    assert(!handoffs.includes('notifications.file-download-data-handed-off'));
    dialog.hide();
    env.advance(120_000);
    await flush();
    assert.equal(released, 0);
    assert.deepEqual(env.revoked, []);
});

test('regular download uses the prepared ZIP, while a queued in-memory result has no alternative button', async () => {
    const archive = new File(['archived bytes'], 'archive.zip', {type: 'application/zip'});
    const env = fixtures({download: {start: () => Promise.resolve('failed')}});
    const dialog = new env.ReceiveFileDialog();
    dialog._createZip = async () => archive;
    const plain = dialog.$el.querySelector('#plain-download-btn');
    env.Events.fire('files-received', batchOf([new File(['a'], 'a.bin'), new File(['b'], 'b.bin')]));
    env.Events.fire('files-received', batchOf([new File(['small'], 'small.bin')], undefined, 'memory'));
    await flush();
    assert.equal(env.attempts.length, 0);
    plain.click(true);
    assert.match(env.attempts.at(-1)?.name, /\.zip$/);
    assert.equal(env.urls.get(env.attempts.at(-1)?.url), archive);
    const stale = plain.onclick;
    dialog.hide();
    env.advance(300);
    assert('hidden' in plain.attributes);
    stale({isTrusted: true});
    assert.equal(env.attempts.length, 1);
});

test('multi-file ZIP download uses the WispDrop shell name for OPFS and the saved download', async () => {
    const openedNames = [], downloads = [];
    const env = fixtures({
        storage: {async open(mode, meta) {
            assert.equal(mode, 'opfs');
            openedNames.push(meta.name);
            const file = new File([], meta.name, {type: 'application/zip'});
            return {
                async write() {},
                async close() { return {file, release() {}}; },
                async abort() {},
            };
        }},
        download: {start(_output, name) { downloads.push(name); return Promise.resolve('unsupported'); }},
    });
    new env.ReceiveFileDialog();
    env.Events.fire('files-received', batchOf([new File(['a'], 'a.bin'), new File(['b'], 'b.bin')]));
    for (let i = 0; i < 100 && !env.attempts.length; i++) await flush();
    const name = env.attempts.at(-1)?.name;
    assert.match(name, /^WispDrop_files_\d{8}_\d{4}\.zip$/);
    assert.deepEqual(openedNames, [name], 'the disk-backed ZIP is written under the download name');
    assert.deepEqual(downloads, [name], 'the OPFS handoff receives the same name');
});

test('single-file downloads keep the sender file name instead of the ZIP shell name', async () => {
    const opened = [], downloads = [];
    const env = fixtures({
        storage: {async open(mode, meta) { opened.push(meta.name); throw new Error('single files need no ZIP storage'); }},
        download: {start(_output, name) { downloads.push(name); return Promise.resolve('unsupported'); }},
    });
    new env.ReceiveFileDialog();
    env.Events.fire('files-received', batchOf([new File(['payload'], 'single.bin')]));
    for (let i = 0; i < 20 && !env.attempts.length; i++) await flush();
    assert.deepEqual(opened, [], 'a single file must not open the ZIP writer');
    assert.deepEqual(downloads, ['single.bin']);
    assert.equal(env.attempts.at(-1)?.name, 'single.bin');
});

test('an OPFS stream keeps the source past 60 seconds and releases it only after drain', async () => {
    let finish, releases = 0;
    const env = fixtures({download: {start(_output, _name, _signal, onRequest) {
        onRequest();
        return new Promise(resolve => { finish = resolve; });
    }}});
    const dialog = new env.ReceiveFileDialog();
    const file = new File(['payload'], 'large.bin');
    env.Events.fire('files-received', {...batchOf([file], async () => releases++), outputs: [{file}]});
    dialog.hide();
    env.advance(70_000);
    await flush();
    assert.equal(releases, 0);
    assert.equal(env.attempts.length, 0);
    finish('drained');
    await flush();
    assert.equal(releases, 1);
    assert.equal(env.attempts.length, 0);
});

test('a failed source stream after dismiss reopens the result without automatically retrying', async () => {
    let finish, attempts = 0, releases = 0;
    const env = fixtures({download: {start() {
        attempts++;
        return new Promise(resolve => { finish = resolve; });
    }}});
    const dialog = new env.ReceiveFileDialog();
    const file = new File(['payload'], 'large.bin');
    env.Events.fire('files-received', {...batchOf([file], async () => releases++), outputs: [{file}]});
    dialog.hide();
    env.advance(300);
    assert.equal(dialog.isShown(), false);
    finish('failed');
    await flush();
    assert.equal(dialog.isShown(), true);
    assert.equal(attempts, 1);
    assert.equal(env.attempts.length, 0);
    assert.equal(releases, 0);
    dialog.$downloadBtn.click(true);
    assert.equal(attempts, 2);
    finish('drained');
    await flush();
    assert.equal(releases, 1);
    assert.equal(dialog.$downloadBtn.innerText, 'dialogs.download-data-handed-off');
});

test('active shares outlive dialog close and queued batches wait for the display slot', async () => {
    let finishShare;
    const downloads = [];
    const env = fixtures({window: {android: true}, navigator: {canShare: ({files}) => files[0].name === 'zero.bin',
        share: () => new Promise(resolve => { finishShare = resolve; })},
        download: {start: () => new Promise(resolve => { downloads.push(resolve); })}});
    const dialog = new env.ReceiveFileDialog();
    const file = new File([], 'zero.bin');
    let released = 0;
    env.Events.fire('files-received', batchOf([file], async () => released++));
    env.Events.fire('files-received', batchOf([new File([], 'next.bin')], async () => released++));
    dialog.$shareBtn.click(true);
    dialog.hide();
    env.advance(70_000);
    await flush();
    assert.equal(released, 0);
    assert.equal(dialog.$fileStem.innerText, 'next');
    assert.equal(dialog.isShown(), true);
    downloads[0]('drained');
    await flush();
    assert.equal(released, 0, 'stream drain must not delete bytes still used by sharing');
    finishShare();
    await flush();
    assert.equal(released, 1);
});

test('bundled zip.js streams a ZIP to the disk writer and retains it for cleanup', async t => {
    const directory = await mkdtemp(join(tmpdir(), 'wispdrop-zip-'));
    t.after(() => rm(directory, {recursive: true, force: true}));
    const path = join(directory, 'zip-output');
    const size = 2 * 1024 * 1024;
    let maxChunk = 0, writes = 0, active = 0, completed = false;
    const release = () => rm(path);
    const env = fixtures({storage: {async open(mode, meta) {
        assert.equal(mode, 'opfs');
        assert.equal(meta.name, 'out.zip');
        assert.equal(meta.mime, 'application/zip');
        const handle = await open(path, 'wx');
        return {
            async write(bytes) {
                assert.equal(active++, 0);
                maxChunk = Math.max(maxChunk, bytes.byteLength);
                await flush();
                assert.equal((await handle.write(bytes)).bytesWritten, bytes.byteLength);
                active--;
                writes++;
            },
            async close() {
                assert.equal(active, 0);
                await handle.close();
                completed = true;
                return {file: await openAsBlob(path, {type: 'application/zip'}), release};
            },
            async abort() { await handle.close(); },
        };
    }}});
    const dialog = new env.ReceiveFileDialog();
    const batch = new env.ReceivedFilesBatch(batchOf([new File([new Uint8Array(size).fill(37)], '../sample.bin'),
        new File(['small'], '../sample.bin')]));
    const BlobWriter = env.zip.BlobWriter;
    env.zip.BlobWriter = class { constructor() { throw new Error('Unexpected Blob fallback'); } };
    const archive = await dialog._createZip(batch, 'out.zip', new AbortController().signal);
    assert.ok(completed);
    assert.equal(batch.releases[0], release);
    assert.ok(writes > 4);
    assert.ok(maxChunk < size);
    const reader = new env.zip.ZipReader(new env.zip.BlobReader(archive));
    const entries = await reader.getEntries();
    assert.deepEqual(Array.from(entries, entry => entry.filename), ['.._sample.bin', '2_.._sample.bin']);
    assert.equal(entries[0].uncompressedSize, size);
    const original = await entries[0].getData(new BlobWriter(), {checkSignature: true});
    assert.deepEqual(new Uint8Array(await original.arrayBuffer()), new Uint8Array(size).fill(37));
    assert.equal(await (await entries[1].getData(new BlobWriter(), {checkSignature: true})).text(), 'small');
    await reader.close();
    await release();
});

test('small batches keep using a ZIP Blob without opening disk storage', async () => {
    const env = fixtures({storage: {async open() { assert.fail('Small ZIP opened disk storage'); }}});
    const dialog = new env.ReceiveFileDialog();
    const batch = new env.ReceivedFilesBatch(batchOf([new File([], 'empty.bin'), new File(['b'], 'b.bin')], undefined, 'memory'));
    const archive = await dialog._createZip(batch, 'out.zip', new AbortController().signal);
    const reader = new env.zip.ZipReader(new env.zip.BlobReader(archive));
    const entries = await reader.getEntries();
    assert.deepEqual(Array.from(entries, entry => [entry.filename, entry.uncompressedSize]), [['empty.bin', 0], ['b.bin', 1]]);
    await reader.close();
});

test('dismissing a ZIP holds the inputs until its writer aborts before showing the next batch', async () => {
    let ready, aborted = 0, released = 0;
    const env = fixtures({storage: {open: () => new Promise(resolve => { ready = resolve; })}});
    const dialog = new env.ReceiveFileDialog();
    env.Events.fire('files-received', batchOf([new File(['a'], 'a.bin'), new File(['b'], 'b.bin')], async () => released++));
    env.Events.fire('files-received', batchOf([new File([], 'next.bin')]));
    dialog.hide();
    env.advance(70_000);
    await flush();
    assert.equal(dialog.isShown(), false);
    assert.equal(released, 0);
    ready({async write() { assert.fail('A dismissed ZIP wrote data'); }, async abort() { aborted++; }});
    await flush();
    assert.equal(aborted, 1);
    assert.equal(dialog.isShown(), true);
    assert.equal(dialog.$fileStem.innerText, 'next');
    assert.equal(released, 1, 'unused OPFS source is safe to release once ZIP abort has settled');
});

test('ZIP write failure aborts temporary output and offers manual individual downloads', async () => {
    let failures = 0, aborted = 0;
    const env = fixtures({storage: {async open() {
        return {async write() { failures++; throw new Error('quota'); }, async abort() {aborted++;}};
    }}});
    const dialog = new env.ReceiveFileDialog();
    env.Events.fire('files-received', batchOf([new File(['a'], 'a.bin'), new File(['b'], 'b.bin')]));
    for (let i = 0; !aborted && i < 10; i++) await flush();
    await flush();
    assert.equal(failures, 1);
    assert.equal(aborted, 1);
    assert.equal(dialog.$previewBox.children[0].textContent, 'dialogs.zip-creation-failed');
    env.advance(10_000);
    assert.equal(env.attempts.length, 0);
    dialog.$previewBox.children[1].selectedIndex = 1;
    dialog.$downloadBtn.click(true);
    assert.equal(env.attempts[0].name, 'b.bin');
    dialog.$previewBox.children[1].selectedIndex = 0;
    dialog.$el.querySelector('#plain-download-btn').click(true);
    assert.equal(env.attempts[1].name, 'a.bin');
});
