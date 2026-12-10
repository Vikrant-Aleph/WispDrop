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
    const tabRemovals = [];
    const session = new Map();
    let timerId = 0;
    let now = 0;
    const timers = new Map();
    class WebSocket {
        CONNECTING = 0;
        OPEN = 1;
        readyState = this.CONNECTING;
        sent = [];
        closeCalls = 0;
        constructor(url) { this.url = url; sockets.push(this); }
        open() { this.readyState = this.OPEN; this.onopen?.(); }
        message(data) { this.onmessage?.({data}); }
        close(code = 1006) { this.closeCalls++; this.readyState = 3; this.onclose?.({code}); }
        send(data) { this.sent.push(data); }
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
    const document = {hidden: false, visibilityState: 'visible'};
    const context = createContext({
        Events, navigator, document, WebSocket, XMLHttpRequest, URL,
        window: {isRtcSupported: true},
        location: new URL('https://wispdrop.test/'),
        sessionStorage: {
            getItem: key => session.has(key) ? session.get(key) : null,
            setItem: (key, value) => session.set(key, value),
        },
        BrowserTabsConnector: {removePeerIdFromLocalStorage: async peerId => { tabRemovals.push(peerId); }},
        Localization: {getTranslation: key => key},
        console: quietConsole,
        setTimeout(fn, ms) { timers.set(++timerId, {fn, due: now + ms}); return timerId; },
        clearTimeout(id) { timers.delete(id); },
    });
    Events.on('notify-user', ({detail}) => notices.push(detail.message ?? detail));
    runInContext(publicFile('scripts/nat-type.js') + '\n' + publicFile('scripts/network.js') + '\n' + publicFile('scripts/ui.js') + '\nnew NetworkStatusUI(); new ServerConnection();', context);
    return {
        Events, sockets, notices, requests, navigator, document, tabRemovals, session,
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

test('a connection change during the handshake keeps the socket, peer id and tab list', async () => {
    const f = connectionFixture();
    f.session.set('peer_id', 'fixture-peer');
    await f.configReady();
    assert.equal(f.sockets.length, 1);
    assert.equal(f.sockets[0].readyState, f.sockets[0].CONNECTING);

    f.Events.fire('connection-change');
    assert.equal(f.sockets[0].closeCalls, 0, 'the in-progress handshake must not be closed');
    assert.deepEqual(f.sockets[0].sent, [], 'no disconnect may be sent before the socket opened');
    assert.equal(f.tabRemovals.length, 0, 'the peer id must stay in the tab list');
    assert.equal(f.sockets.length, 1, 'no duplicate socket is created');

    f.sockets[0].open();
    assert.equal(f.sockets[0].readyState, f.sockets[0].OPEN);
});

test('a connection change on a live socket waits for the server heartbeat before reconnecting', async () => {
    const f = connectionFixture();
    await f.configReady();
    f.sockets[0].open();

    f.Events.fire('connection-change');
    f.advance(1000);
    assert.equal(f.sockets.length, 1, 'the socket stays until the liveness deadline');
    f.sockets[0].message('{"type":"ping"}');
    f.advance(3000);
    assert.equal(f.sockets.length, 1, 'a heartbeat proves the socket is alive');
    assert.equal(f.sockets[0].closeCalls, 0);
});

test('a silent live socket is softly replaced without sending disconnect or dropping the peer id', async () => {
    const f = connectionFixture();
    f.session.set('peer_id', 'fixture-peer');
    f.session.set('peer_id_hash', 'fixture-hash');
    await f.configReady();
    f.sockets[0].open();

    f.Events.fire('connection-change');
    f.advance(3000);
    assert.equal(f.sockets.length, 2, 'a silent socket is replaced');
    assert.equal(f.sockets[0].closeCalls, 1);
    assert.deepEqual(f.sockets[0].sent, [], 'soft reconnect must not send disconnect');
    assert.equal(f.tabRemovals.length, 0, 'soft reconnect must keep the peer id in the tab list');
    assert.match(f.sockets[1].url, /peer_id=fixture-peer/, 'the new socket keeps the same peer id');
    assert.equal(f.session.get('peer_id'), 'fixture-peer');
});

test('pagehide still performs the hard disconnect with cleanup', async () => {
    const f = connectionFixture();
    f.session.set('peer_id', 'fixture-peer');
    await f.configReady();
    f.sockets[0].open();

    f.Events.fire('pagehide');
    assert.equal(f.sockets[0].closeCalls, 1);
    assert.deepEqual(f.sockets[0].sent, ['{"type":"disconnect"}']);
    assert.equal(f.tabRemovals.length, 1);
    f.advance(3000);
    assert.equal(f.sockets.length, 1, 'a hidden page must not reconnect');
});

test('removing a missing peer id from the tab list does not throw', async () => {
    const store = new Map();
    const context = createContext({
        localStorage: {
            getItem: key => store.has(key) ? store.get(key) : null,
            setItem: (key, value) => store.set(key, value),
        },
        console: quietConsole,
        window: {},
        document: {},
    });
    runInContext(`${publicFile('scripts/browser-tabs-connector.js')}
globalThis.__removals = (async () => {
    const removed = [
        await BrowserTabsConnector.removePeerIdFromLocalStorage(null),
        await BrowserTabsConnector.removePeerIdFromLocalStorage('missing'),
    ];
    localStorage.setItem('peer_ids_browser', JSON.stringify(['kept']));
    removed.push(await BrowserTabsConnector.removePeerIdFromLocalStorage('another'));
    return {removed, kept: JSON.parse(localStorage.getItem('peer_ids_browser'))};
})();`, context);
    const {removed, kept} = await context.__removals;
    assert.deepEqual([...removed], [null, 'missing', 'another']);
    assert.deepEqual([...kept], ['kept']);
});

test('direct-connection failure notice fires once per peer and respects relay, signaling and visibility', async () => {
    const f = connectionFixture();
    f.Events.fire('peer-connection-failed', {peerId: 'peer-one', natType: 'nat4-like', relay: false, signalingStable: true});
    assert.deepEqual(f.notices, ['notifications.nat4-failure']);
    f.Events.fire('peer-connection-failed', {peerId: 'peer-one', natType: 'nat4-like', relay: false, signalingStable: true});
    assert.deepEqual(f.notices, ['notifications.nat4-failure'], 'the same peer is not notified twice');
    f.Events.fire('peer-connection-failed', {peerId: 'peer-two', natType: 'stun-blocked', relay: false, signalingStable: true});
    f.Events.fire('peer-connection-failed', {peerId: 'peer-three', natType: 'unknown', relay: false, signalingStable: true});
    f.Events.fire('peer-connection-failed', {peerId: 'peer-four', natType: 'nat4-like', relay: true, signalingStable: true});
    f.Events.fire('peer-connection-failed', {peerId: 'peer-five', natType: 'nat4-like', relay: false, signalingStable: false});
    f.document.visibilityState = 'hidden';
    f.Events.fire('peer-connection-failed', {peerId: 'peer-six', natType: 'nat4-like', relay: false, signalingStable: true});
    assert.deepEqual(f.notices, ['notifications.nat4-failure', 'notifications.stun-blocked', 'notifications.direct-connection-failed']);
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

test('a language pack that cannot be fetched falls back to the default locale instead of failing startup', async () => {
    const pack = JSON.parse(publicFile('lang/en.json'));
    const root = new Map();
    const requested = [];
    const localizationContext = fetchImpl => createContext({
        Events: eventBus(), console: quietConsole,
        // A German browser whose pack is missing offline: the default bundle is the fallback.
        navigator: {languages: ['de-DE']}, localStorage: {getItem: () => null},
        document: {
            querySelector: () => ({
                setAttribute: (key, value) => root.set(key, value),
                removeAttribute: key => root.delete(key),
            }),
            querySelectorAll: () => [],
            createElement: () => ({get innerHTML() { return this.innerText; }}),
        },
        fetch: async path => {
            requested.push(path);
            return fetchImpl(path.slice(5, path.indexOf('.json')), path);
        },
    });

    const offline = localizationContext((locale, path) => {
        if (locale !== 'en') throw new TypeError('Failed to fetch');
        return {status: 200, json: async () => pack};
    });
    await runInContext(publicFile('scripts/localization.js') + '\nnew Localization().setInitialTranslation();', offline);

    assert.deepEqual([...requested], ['lang/en.json', 'lang/de.json', 'lang/en.json'],
        'the missing pack is followed by a retry of the cached default bundle');
    assert.equal(await runInContext('Localization.getLocale()', offline), 'en',
        'startup completes on the default locale');
    assert.equal(root.get('lang'), 'en', 'the document language follows the fallback');
    assert.equal(await runInContext('Localization.translations.about.summary', offline), pack.about.summary,
        'the default strings are the active bundle');
    assert.equal(await runInContext('Localization.getTranslation("about.summary")', offline),
        await runInContext(`Localization.escapeHTML(${JSON.stringify(pack.about.summary)})`, offline),
        'lookups resolve through the default bundle');

    // Nothing is cached at all: initialization must still settle, and a missing key must
    // degrade to an empty string rather than throwing through the caller's awaits.
    const empty = localizationContext(() => { throw new TypeError('Failed to fetch'); });
    await runInContext(publicFile('scripts/localization.js') + '\nnew Localization().setInitialTranslation();', empty);
    assert.equal(await runInContext('Localization.getLocale()', empty), 'en');
    assert.equal(await runInContext('Localization.getTranslation("about.summary")', empty), '');
});

test('the footer NAT badge follows nat-type events and replays on translation-loaded', () => {
    const pack = JSON.parse(publicFile('lang/en.json'));
    const translate = key => key.split('.').reduce((value, part) => value?.[part], pack) ?? key;
    const badge = {innerText: '', title: '', dataset: {}};
    const displayName = {addEventListener() {}, setAttribute() {}};
    const wrapper = {classList: {remove() {}, add() {}}};
    const listeners = new Map();
    const window = {
        addEventListener(type, handler) { listeners.set(type, [...(listeners.get(type) ?? []), handler]); },
        removeEventListener() {},
        dispatchEvent(event) {
            for (const handler of listeners.get(event.type) ?? []) handler(event);
            return true;
        },
    };
    const Events = {
        fire(type, detail = {}) { window.dispatchEvent({type, detail}); },
    };
    const context = createContext({
        Events, console: quietConsole,
        CustomEvent: class { constructor(type, {detail}) { this.type = type; this.detail = detail; } },
        document: {
            getElementById: id => id === 'nat-type' ? badge : id === 'display-name' ? displayName : null,
            querySelector: () => wrapper,
            createElement: () => ({dataset: {}}),
        },
        Localization: {getTranslation: translate},
        navigator: {languages: ['en']},
        window,
        localStorage: {getItem: () => null},
    });
    runInContext(`${publicFile('scripts/ui-main.js')}\nglobalThis.FooterUI = FooterUI;`, context);
    const footer = new context.FooterUI();

    footer._setNatBadge('unknown');
    assert.equal(badge.innerText, translate('footer.nat-type_unknown'));
    assert.match(badge.title, /heuristic/i, 'the title discloses the heuristic');

    Events.fire('nat-type', {type: 'nat4-like'});
    assert.equal(footer._natType, 'nat4-like', 'the event updates the stored type');
    assert.equal(badge.innerText, translate('footer.nat-type_nat4-like'), 'the event updates the badge text');

    Events.fire('translation-loaded');
    assert.equal(badge.innerText, translate('footer.nat-type_nat4-like'), 'a translation reload replays the current type');

    Events.fire('nat-type', {type: 'stun-blocked'});
    assert.equal(badge.innerText, translate('footer.nat-type_stun-blocked'));

    Events.fire('nat-type', {type: 'cone-like'});
    assert.equal(footer._natType, 'unknown', 'an unsupported value is normalised');
    assert.equal(badge.innerText, translate('footer.nat-type_unknown'));
});

test('the NAT badge sits outside the discovery panel, on its left', () => {
    const footer = /<footer[\s\S]*?<\/footer>/.exec(publicFile('index.html'))[0];
    const wrapper = /<div class="discovery-wrapper[\s\S]*?<\/div>\s*<\/div>/.exec(footer);
    assert.ok(wrapper, 'the discovery panel is present');
    assert.doesNotMatch(wrapper[0], /id="nat-type"/, 'the NAT badge must not be inside the discovery panel');
    const natIndex = footer.indexOf('id="nat-type"');
    const panelIndex = footer.indexOf('class="discovery-wrapper');
    assert.ok(natIndex !== -1 && panelIndex !== -1, 'both the badge and the panel exist');
    assert.ok(natIndex < panelIndex, 'the NAT badge renders to the left of the discovery panel');
    assert.match(footer, /<div class="row center wrap discovery-row">\s*<span id="nat-type"[\s\S]*?<div class="discovery-wrapper/,
        'the badge and the panel share one row with the badge first');
    const css = publicFile('styles/styles-main.css');
    assert.match(css, /\.badge-nat-type\s*\{[^}]*--badge-color:\s*var\(--nat-type-color\)/,
        'the NAT badge keeps its own colour variable');
    assert.match(css, /--nat-type-color:/, 'the colour variable is defined');
});
