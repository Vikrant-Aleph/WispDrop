import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {setImmediate as settle} from 'node:timers/promises';
import {runInNewContext} from 'node:vm';

const readPublic = path => readFileSync(new URL(`../../public/${path}`, import.meta.url), 'utf8');
const origin = 'https://wispdrop.test';
const testInputs = ['fixture-cache-query', 'fixture-cache-fragment'];
const ordinaryUrl = `${origin}/?variant=${testInputs[0]}#${testInputs[1]}`;
const sensitiveQueries = [
    '?pair_key=fixture-pair', '?room_id', '?base64text=fixture-text', '?base64zip=fixture-zip',
    '?share_target=text&title=fixture-title&text=fixture-text&url=fixture-url',
    '?ordinary=1&%70air%5Fkey=&pair_key=fixture-duplicate',
];
const missLog = 'Service Worker: cache miss or read failure; fetching from network';
const fetchErrorLog = 'Service Worker: network fetch failed';
const updatedLog = 'Service Worker: cache updated';
const updateErrorLog = 'Service Worker: cache update failed';

function captureLogs() {
    const calls = [];
    const write = (...args) => calls.push(args);
    return {calls, console: {log: write, warn: write, error: write, debug: write, info: write}};
}

function workerFixture({url = ordinaryUrl, scopePath = '/', mode = 'cors', cached = new Map(),
    cacheReadFails = false, networkFails = false, networkStatus = 200, networkRedirects = false, updateFails} = {}) {
    const listeners = new Map();
    const registration = {scope: `${origin}${scopePath}`};
    const location = new URL('service-worker.js', registration.scope);
    const {calls, console} = captureLogs();
    const matches = [];
    const matchOptions = [];
    const fetches = [];
    const puts = [];
    const rawError = () => new Error(`Test-only unredacted URL: ${url}`);
    let cacheOpens = 0;
    runInNewContext(readPublic('service-worker.js'), {
        self: {location, registration, addEventListener: (type, cb) => listeners.set(type, cb)},
        location, URL, Response, console,
        importScripts() {}, opfsDownload: {register() {}, route() { return false; }},
        setTimeout: () => 1, clearTimeout() {},
        caches: {
            async open() {
                if (++cacheOpens === 2 && updateFails === 'open') throw rawError();
                return {
                    async match(request, options) {
                        const key = typeof request === 'string' ? request : request.url;
                        matches.push(key);
                        matchOptions.push(options);
                        if (cacheReadFails) throw rawError();
                        return cached.get(key);
                    },
                    async put(request) {
                        puts.push(request.url);
                        if (updateFails === 'put') throw rawError();
                    },
                };
            },
        },
        async fetch(request, options) {
            fetches.push(request.url);
            assert.equal(options?.cache, 'no-store');
            if (networkFails || (updateFails === 'fetch' && fetches.length === 2)) throw rawError();
            const response = new Response('from network', {status: networkStatus});
            if (networkRedirects) Object.defineProperty(response, 'redirected', {value: true});
            return response;
        },
    });
    let response;
    listeners.get('fetch')({request: {url, method: 'GET', mode}, respondWith(promise) { response = promise; }});
    return {response, calls, matches, matchOptions, fetches, puts, get cacheOpens() { return cacheOpens; }};
}

function checkWorkerLogs(calls, expected) {
    assert.ok(calls.every(args => args.length === 1 && typeof args[0] === 'string'
        && !/https?:|pair_key|room_id|base64text|base64zip|share_target|fixture-/.test(args[0])
        && !testInputs.some(value => args[0].includes(value))), 'worker logs must not contain a request URL, query, fragment or error object');
    assert.deepEqual(calls.flat(), expected);
}

test('Service Worker does not log query or fragment on cache miss and update success', async () => {
    const f = workerFixture();
    assert.equal(await (await f.response).text(), 'from network');
    await settle();
    checkWorkerLogs(f.calls, [missLog, updatedLog]);
    assert.deepEqual(f.matches, [ordinaryUrl]);
    assert.deepEqual(f.fetches, [ordinaryUrl, ordinaryUrl]);
    assert.deepEqual(f.puts, [ordinaryUrl]);
});

test('Service Worker reports cache read and network failures without logging URLs or raw errors', async () => {
    const f = workerFixture({cacheReadFails: true, networkFails: true});
    await assert.rejects(f.response);
    await settle();
    checkWorkerLogs(f.calls, [missLog, fetchErrorLog]);
    assert.deepEqual(f.fetches, [ordinaryUrl]);
    assert.deepEqual(f.puts, []);
});

test('Service Worker cache open, fetch and write failures are handled without logging raw errors', async t => {
    for (const stage of ['open', 'fetch', 'put']) {
        await t.test(stage, async () => {
            const f = workerFixture({updateFails: stage});
            assert.equal(await (await f.response).text(), 'from network');
            await settle();
            checkWorkerLogs(f.calls, [missLog, updateErrorLog]);
        });
    }
});

function assertSensitiveFetch(f, url, expectedCacheReads = []) {
    assert.ok(f.fetches.length === 1 && f.fetches[0] === url, 'fetch once with the original sensitive URL');
    assert.ok(f.puts.length === 0, 'never put a sensitive response under any key');
    assert.ok(f.cacheOpens === expectedCacheReads.length, 'only open Cache Storage for an allowed shell read');
    assert.ok(f.matches.length === expectedCacheReads.length && f.matches.every((url, i) => url === expectedCacheReads[i])
        && f.matchOptions.every(options => !options?.ignoreSearch), 'only look up the allowed shell by its exact key');
}

test('each sensitive app query bypasses runtime cache reads and writes when online', async () => {
    for (const [index, query] of sensitiveQueries.entries()) {
        const url = `${origin}/${index === 0 ? '' : 'manifest.json'}${query}`;
        const cached = new Map([[url, new Response('must not use a stale sensitive cache entry')]]);
        const f = workerFixture({url, cached, mode: index === 0 ? 'navigate' : 'cors'});
        assert.equal(await (await f.response).text() === 'from network', true, 'return the fresh response');
        await settle();
        assertSensitiveFetch(f, url);
        checkWorkerLogs(f.calls, []);
    }
});

test('case variants and standalone share companion names keep their distinct ordinary cache keys', async () => {
    const first = `${origin}/manifest.json?PAIR_KEY=ordinary&title=one&text=one&url=one`;
    const second = `${origin}/manifest.json?PAIR_KEY=ordinary&title=two&text=two&url=two`;
    const cached = new Map([[first, new Response('first variant')]]);
    const hit = workerFixture({url: first, cached});
    assert.equal(await (await hit.response).text(), 'first variant');
    assert.deepEqual(hit.fetches, []);
    assert.deepEqual(hit.matches, [first]);
    const miss = workerFixture({url: second, cached});
    assert.equal(await (await miss.response).text(), 'from network');
    await settle();
    assert.deepEqual(miss.matches, [second]);
    assert.deepEqual(miss.puts, [second]);
});

test('failed sensitive navigation may only read its exact queryless pre-cached shell', async () => {
    for (const scopePath of ['/', '/mounted/app/']) {
        for (const shell of ['', 'index.html']) {
            const fallback = `${origin}${scopePath}${shell}`;
            const url = `${fallback}${sensitiveQueries[4]}&variant=other#fixture-fragment`;
            const cached = new Map([[fallback, new Response('pre-cached shell')]]);
            const f = workerFixture({url, scopePath, mode: 'navigate', cached, networkFails: true});
            const response = await f.response.catch(() => null);
            assert.equal(await response?.text(), 'pre-cached shell');
            await settle();
            assertSensitiveFetch(f, url, [fallback]);
            checkWorkerLogs(f.calls, [fetchErrorLog]);
        }
    }
});

test('non-shell requests never fall back and missing/read-failed shell entries do not mask network errors', async () => {
    const scopePath = '/mounted/app/';
    for (const [path, mode, shell, cacheReadFails] of [
        [`${scopePath}ice-probe.html`, 'navigate', false, false],
        ['/outside/index.html', 'navigate', false, false],
        [`${scopePath}i%6Edex.html`, 'navigate', false, false],
        [`${scopePath}index.html`, 'cors', false, false],
        [scopePath, 'navigate', true, false],
        [scopePath, 'navigate', true, true],
    ]) {
        const url = `${origin}${path}${sensitiveQueries[0]}`;
        const f = workerFixture({url, scopePath, mode, networkFails: true, cacheReadFails});
        await assert.rejects(f.response);
        await settle();
        assertSensitiveFetch(f, url, shell ? [`${origin}${path}`] : []);
        checkWorkerLogs(f.calls, [fetchErrorLog]);
    }
});

test('an HTTP error response from a sensitive shell navigation is not replaced with a cached shell', async () => {
    const url = `${origin}/${sensitiveQueries[0]}`;
    const f = workerFixture({url, mode: 'navigate', networkStatus: 404});
    assert.equal((await f.response).status, 404);
    await settle();
    assertSensitiveFetch(f, url);
    checkWorkerLogs(f.calls, []);
});

test('a redirected sensitive shell navigation is rejected without substituting the cached shell', async () => {
    const url = `${origin}/${sensitiveQueries[0]}`;
    const cached = new Map([[`${origin}/`, new Response('pre-cached shell')]]);
    const f = workerFixture({url, mode: 'navigate', cached, networkRedirects: true});
    await assert.rejects(f.response);
    await settle();
    assertSensitiveFetch(f, url, []);
    checkWorkerLogs(f.calls, [fetchErrorLog]);
});

test('opening a file still shares it without logging the launch object or file name', async () => {
    const {calls, console} = captureLogs();
    const file = {name: 'fixture-private-filename.txt'};
    const launchParams = {targetURL: `${origin}/${sensitiveQueries[0]}`, files: [{name: file.name, async getFile() { return file; }}]};
    const received = [];
    let consume;
    const launchQueue = {setConsumer(handler) { consume = handler; }};
    await runInNewContext(`${readPublic('scripts/ui.js')}\nnew WebFileHandlersUI().evaluateLaunchQueue()`, {
        window: {launchQueue}, launchQueue, console,
        Events: {fire(type, detail) { received.push([type, detail.files[0]]); }},
    });
    await consume(launchParams);
    assert.deepEqual(received, [['activate-share-mode', file]]);
    assert.ok(!JSON.stringify(calls).includes(file.name) && !JSON.stringify(calls).includes('pair_key'), 'file handler must not log the launch parameters');
});

test('loading a saved display name still updates the UI without logging the name', async () => {
    const {calls, console} = captureLogs();
    const name = 'fixture-private-display-name';
    const received = [];
    await runInNewContext(`${readPublic('scripts/ui-main.js')}\nFooterUI.prototype._loadSavedDisplayName.call({_getSavedDisplayName: async () => savedName})`, {
        savedName: name, console,
        window: {dispatchEvent(event) { received.push([event.type, event.detail]); }},
        CustomEvent: class { constructor(type, {detail}) { this.type = type; this.detail = detail; } },
    });
    assert.deepEqual(received, [['self-display-name-changed', name]]);
    assert.ok(!JSON.stringify(calls).includes(name), 'display name must not be logged');
});

test('writing, reading and removing settings keeps local keys and values out of logs', async () => {
    const {calls, console} = captureLogs();
    const key = 'fixture-private-setting-key';
    const value = 'fixture-private-setting-value';
    const db = new Map();
    function request(result) {
        const op = {result};
        queueMicrotask(() => op.onsuccess({target: op}));
        return op;
    }
    const objectStore = {
        put(value, key) { db.set(key, value); return request(key); },
        get(key) { return request(db.get(key)); },
        delete(key) { db.delete(key); return request(undefined); },
    };
    const Storage = runInNewContext(`${readPublic('scripts/persistent-storage.js')}\nPersistentStorage`, {
        window: {indexedDB: {open: () => request({transaction: () => ({objectStore: () => objectStore})})}}, console,
    });
    assert.equal(await Storage.set(key, value), value);
    assert.equal(await Storage.get(key), value);
    await Storage.delete(key);
    assert.equal(await Storage.get(key), undefined);
    assert.ok(!JSON.stringify(calls).includes(key) && !JSON.stringify(calls).includes(value), 'local setting keys and values must not be logged');
});

function localization(logs, {translations = {}, defaultTranslations = {}} = {}) {
    return runInNewContext(`${readPublic('scripts/localization.js')}
Localization.locale = 'en';
Localization.defaultLocale = 'en';
Localization.translations = fixtureTranslations;
Localization.translationsDefaultLocale = fixtureDefaultTranslations;
Localization`, {
        fixtureTranslations: translations,
        fixtureDefaultTranslations: defaultTranslations,
        document: {createElement: () => ({set innerText(text) { this._text = String(text); }, get innerHTML() { return this._text ?? ''; }})},
        console: {log: (...args) => logs.push(args), warn: (...args) => logs.push(args), error: (...args) => logs.push(args)},
    });
}

test('missing or broken translations log keys and placeholders, never their values', () => {
    const secrets = {
        'notifications.pairing-key-invalidated': 'fixture-private-pair-key',
        'notifications.link-received': 'fixture-private-display-name',
        'notifications.request-title': 'fixture-private-request-name',
    };
    const cases = [
        ['notifications.pairing-key-invalidated', {key: secrets['notifications.pairing-key-invalidated']}, {}],
        ['notifications.link-received', {name: secrets['notifications.link-received']}, {}],
        ['notifications.request-title', {
            name: secrets['notifications.request-title'], count: 2, descriptor: 'files',
        }, {notifications: {'request-title': '{{name}} wants to send files'}}],
    ];
    for (const [key, data, translations] of cases) {
        const logs = [];
        const L = localization(logs, {translations});
        assert.equal(L.getTranslation(key, null, data), '', 'a broken key falls back to an empty string');
        const text = JSON.stringify(logs);
        for (const [name, value] of Object.entries(data)) {
            if (typeof value === 'string' && value.startsWith('fixture-private-')) assert.ok(!text.includes(value), `${key}: data value ${name} must not be logged`);
        }
        assert.ok(logs.some(args => args.join(' ').includes(key)), `${key} must still be identifiable in the warning`);
        assert.match(text, /Contribute WispDrop translations: https:\/\/github\.com\/Vikrant-Aleph\/WispDrop\/blob\/master\/CONTRIBUTING\.md/);
        assert.doesNotMatch(text, /Translate this string here:/);
        assert.ok(!text.includes('"fixture-private-'), `${key}: no synthetic private value may reach any log`);
    }
});

test('logging a broken translation does not change a successful interpolation', () => {
    const logs = [];
    const L = localization(logs, {
        translations: {notifications: {'pairing-key-invalidated': 'Pairing code {{key}} is now invalid'}},
    });
    assert.equal(L.getTranslation('notifications.pairing-key-invalidated', null, {key: '123456'}), 'Pairing code 123456 is now invalid');
    assert.deepEqual(logs, [], 'a valid translation logs nothing');
});
