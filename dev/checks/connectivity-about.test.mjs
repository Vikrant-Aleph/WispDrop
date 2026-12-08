import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createContext, runInContext} from 'node:vm';

const publicFile = path => readFileSync(new URL(`../../public/${path}`, import.meta.url), 'utf8');
const quietConsole = {log() {}, warn() {}, error() {}};

function eventBus() {
    const listeners = new Map();
    return {
        on(type, listener) {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(listener);
        },
        fire(type, detail) {
            for (const listener of listeners.get(type) ?? []) listener({detail, persisted: detail?.persisted});
        },
    };
}

function connectionFixture(online = true) {
    const Events = eventBus();
    const sockets = [];
    const requests = [];
    const notices = [];
    let timerId = 0;
    let now = 0;
    const timers = new Map();
    class WebSocket {
        CONNECTING = 0;
        OPEN = 1;
        readyState = this.CONNECTING;
        constructor(url) { this.url = url; sockets.push(this); }
        open() { this.readyState = this.OPEN; this.onopen?.(); }
        close(code = 1006) { this.readyState = 3; this.onclose?.({code}); }
        send() {}
    }
    class XMLHttpRequest {
        listeners = new Map();
        addEventListener(type, fn) { this.listeners.set(type, fn); }
        open(method, url) { assert.equal(method, 'GET'); assert.equal(url, 'config'); }
        send() { requests.push(this); }
        fail() { this.listeners.get('error')(); }
        respond(status, body) {
            this.status = status;
            this.responseText = body;
            this.listeners.get('load')();
        }
    }
    const navigator = {onLine: online, connection: {addEventListener(type, fn) { Events.on(`connection-${type}`, fn); }}};
    const document = {hidden: false};
    const context = createContext({
        Events, navigator, document, WebSocket, XMLHttpRequest, URL,
        window: {isRtcSupported: true},
        location: new URL('https://wispdrop.test/'),
        sessionStorage: {getItem: () => null},
        BrowserTabsConnector: {removePeerIdFromLocalStorage: async () => {}},
        Localization: {getTranslation: key => key},
        console: quietConsole,
        setTimeout(fn, ms) { timers.set(++timerId, {fn, due: now + ms}); return timerId; },
        clearTimeout(id) { timers.delete(id); },
    });
    Events.on('notify-user', ({detail}) => notices.push(detail.message ?? detail));
    runInContext(publicFile('scripts/network.js') + '\n' + publicFile('scripts/ui.js') + '\nnew NetworkStatusUI(); new ServerConnection();', context);
    return {
        Events, sockets, notices, requests, navigator, document,
        async configReady() {
            requests.at(-1).respond(200, '{"signalingServer":false}');
            await Promise.resolve();
        },
        advance(ms) {
            const until = now + ms;
            while (true) {
                const timer = [...timers].filter(([, t]) => t.due <= until).sort((a, b) => a[1].due - b[1].due)[0];
                if (!timer) break;
                timers.delete(timer[0]);
                now = timer[1].due;
                timer[1].fn();
            }
            now = until;
        },
    };
}

test('cached page still starts signaling with a false browser online hint and clears the offline notice on open', async () => {
    const f = connectionFixture(false);
    assert.equal(f.notices.at(-1), 'notifications.offline');
    await f.configReady();
    assert.equal(f.sockets.length, 1, 'reachable signaling should be attempted despite the offline hint');
    f.navigator.onLine = true;
    f.Events.fire('online');
    assert.equal(f.notices.at(-1), 'notifications.offline', 'browser online event alone does not establish signaling');
    f.navigator.onLine = false;
    f.sockets[0].open();
    assert.deepEqual(f.notices, ['notifications.offline', 'notifications.connected']);
    const noticeCount = f.notices.length;
    f.Events.fire('offline');
    assert.equal(f.notices.length, noticeCount, 'do not say offline while signaling remains open');
});

test('loss of signaling retries despite a stale online hint, without needing an online event', async () => {
    const f = connectionFixture();
    await f.configReady();
    f.sockets[0].open();
    f.navigator.onLine = false;
    f.sockets[0].close();
    f.advance(1500);
    assert.equal(f.sockets.length, 2);
    f.sockets[1].close();
    f.advance(1500);
    assert.equal(f.sockets.length, 3);
    f.sockets[2].open();
    assert.equal(f.notices.at(-1), 'notifications.connected');
    f.advance(5000);
    assert.equal(f.sockets.length, 3);
});

test('signaling recovery after a browser offline event emits one connected notice without an online event', async () => {
    const f = connectionFixture();
    await f.configReady();
    f.sockets[0].open();
    assert.deepEqual(f.notices, [], 'normal first connection stays quiet');

    f.sockets[0].close();
    f.navigator.onLine = false;
    f.Events.fire('offline');
    f.advance(1500);
    assert.equal(f.sockets.length, 2);
    f.sockets[1].open();
    assert.deepEqual(f.notices, ['notifications.offline', 'notifications.connecting', 'notifications.connected']);
});

test('a change or browser online event does not dial before endpoint configuration is available', async () => {
    const f = connectionFixture();
    f.Events.fire('connection-change');
    f.Events.fire('online');
    f.Events.fire('visibilitychange');
    assert.equal(f.sockets.length, 0);
    await f.configReady();
    assert.deepEqual(f.sockets.map(socket => socket.url), ['wss://wispdrop.test/server?webrtc_supported=true']);
});

test('config retries after a transient HTML response or unexpected status', async () => {
    const f = connectionFixture();
    f.requests[0].fail();
    f.advance(1500);
    f.requests[1].respond(200, '<html>temporary intermediary page</html>');
    f.advance(1500);
    f.requests[2].respond(204, '');
    f.advance(1500);
    f.requests[3].respond(200, 'null');
    f.advance(1500);
    assert.equal(f.sockets.length, 0);
    assert.equal(f.requests.length, 5);
    await f.configReady();
    assert.equal(f.sockets.length, 1);
});

test('foreground retry replaces the pending retry; pagehide cancels retry until a restored page is shown', async () => {
    const f = connectionFixture();
    await f.configReady();
    f.sockets[0].open();
    f.sockets[0].close();
    f.document.hidden = true;
    f.Events.fire('visibilitychange');
    assert.equal(f.sockets.length, 1, 'a hidden visibility event does not dial');
    f.document.hidden = false;
    f.Events.fire('visibilitychange');
    assert.equal(f.sockets.length, 2, 'foreground visibility accelerates recovery');
    f.sockets[1].open();
    f.advance(1500);
    assert.equal(f.sockets.length, 2, 'no stale retry after recovery');
    f.sockets[1].close();
    f.Events.fire('pagehide');
    f.advance(1500);
    f.Events.fire('connection-change');
    assert.equal(f.sockets.length, 2, 'do not reopen a socket after pagehide');
    f.Events.fire('pageshow', {persisted: true});
    assert.equal(f.sockets.length, 3);
});

test('a browser online event during recovery cannot publish a stale disconnected state', async () => {
    const f = connectionFixture();
    await f.configReady();
    f.sockets[0].open();
    const states = [];
    f.Events.on('ws-disconnected', () => states.push('closed'));
    f.Events.on('ws-connected', () => states.push('opened'));
    f.sockets[0].close();
    f.Events.fire('online');
    f.sockets[1].open();
    f.advance(1500);
    assert.deepEqual(states, ['closed', 'opened']);
    assert.equal(f.sockets.length, 2);
});

test('pairing policy close preserves its notice during automatic recovery', async () => {
    const f = connectionFixture();
    await f.configReady();
    f.sockets[0].open();
    f.sockets[0].close(4008);
    f.advance(1500);
    assert.equal(f.sockets.length, 2);
    f.sockets[1].open();
    assert.deepEqual(f.notices, ['notifications.pairing-too-many-misses']);

    f.sockets[1].close();
    f.advance(1500);
    f.sockets[2].open();
    assert.deepEqual(f.notices, ['notifications.pairing-too-many-misses', 'notifications.connecting', 'notifications.connected']);
});

test('about-page prose follows the selected language and uses the default for untranslated keys', async () => {
    const about = /<x-about id="about"[^>]*>([\s\S]*?)<\/x-about>/.exec(publicFile('index.html'))[1];
    const elements = [...about.matchAll(/data-i18n-key="(about\.(?:baseline|attribution|summary))" data-i18n-attrs="text"[^>]*>([^<]*)</g)]
        .map(([, key, text]) => ({key, innerText: text, getAttribute: attr => attr === 'data-i18n-key' ? key : 'text'}));
    assert.equal(elements.length, 3, 'all about prose uses localization');
    const root = new Map();
    const packs = Object.fromEntries(['en', 'zh-CN', 'zh-HK', 'zh-TW', 'fr'].map(locale => [locale, JSON.parse(publicFile(`lang/${locale}.json`))]));
    const aboutKey = element => element.key.slice('about.'.length);
    for (const element of elements) assert.equal(element.innerText, packs.en.about[aboutKey(element)]);
    const context = createContext({
        Events: eventBus(), console: quietConsole,
        navigator: {languages: ['en']}, localStorage: {getItem: () => null},
        document: {
            querySelector: () => ({setAttribute: (key, value) => root.set(key, value), removeAttribute: key => root.delete(key)}),
            querySelectorAll: () => elements,
            createElement: () => ({get innerHTML() { return this.innerText; }}),
        },
        fetch: async path => ({status: 200, json: async () => packs[path.slice(5, -5)]}),
    });
    await runInContext(publicFile('scripts/localization.js') + '\nnew Localization().setInitialTranslation();', context);
    for (const locale of ['en', 'zh-CN', 'zh-HK', 'zh-TW', 'fr']) {
        await runInContext(`Localization.setTranslation(${JSON.stringify(locale)})`, context);
        assert.equal(root.get('lang'), locale);
        for (const element of elements) {
            const key = aboutKey(element);
            const expected = packs[locale === 'fr' ? 'en' : locale].about[key];
            assert.ok(expected, `${locale}: ${key}`);
            assert.equal(element.innerText, expected);
        }
    }
    assert.match(packs.en.about.attribution, /PairDrop.*GPL-3\.0/);
    assert.match(packs['zh-CN'].about.attribution, /PairDrop.*GPL-3\.0/);
});
