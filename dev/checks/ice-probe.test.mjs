import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';
import {setImmediate as settle} from 'node:timers/promises';
import {runInNewContext} from 'node:vm';

const publicFile = path => readFileSync(new URL(`../../public/${path}`, import.meta.url), 'utf8');
const html = publicFile('ice-probe.html');
const script = publicFile('scripts/ice-probe.js');
const natSource = publicFile('scripts/nat-type.js');
const a = 'stun:alpha.invalid:3478';
const b = 'stun:bravo.invalid:19302';
const c = 'stun:charlie.invalid:3478';
const d = 'stun:delta.invalid';
const disconnect = '{"type":"disconnect"}';

function deferred() {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return {promise, resolve, reject};
}

function fixture(options = {}) {
    const sockets = [];
    const peers = [];
    const clipboard = [];
    const timers = new Map();
    let now = 0;
    let nextId = 0;
    const forbidden = () => assert.fail('unexpected network, storage, logging, or data access');
    class Element {
        events = new Map();
        children = [];
        disabled = false;
        hidden = false;
        text = '';
        value = '';
        get textContent() { return this.text + this.children.map(child => child.textContent).join(''); }
        set textContent(text) { this.text = text; this.children = []; }
        set innerHTML(_) { forbidden(); }
        addEventListener(type, listener) { this.events.set(type, listener); }
        appendChild(child) { this.children.push(child); }
        focus() { this.focused = true; }
        select() { this.selected = true; }
        fire(type) { return this.events.get(type)?.(); }
        click() { if (!this.disabled) return this.fire('click'); }
    }
    const el = Object.fromEntries([...html.matchAll(/<\w+ id="([\w-]+)"([^>]*)>([^<]*)/g)].map(([, id, attrs, text]) => {
        const node = new Element();
        node.disabled = attrs.includes(' disabled');
        node.hidden = attrs.includes(' hidden');
        node.textContent = text.trim();
        return [id, node];
    }));
    class WebSocket {
        static OPEN = 1;
        static CLOSING = 2;
        readyState = 0;
        sends = [];
        closeCalls = 0;
        constructor(url) {
            if (options.socketConstructorError) throw Error('private config error');
            this.url = url;
            sockets.push(this);
        }
        open() { this.readyState = WebSocket.OPEN; }
        close() { this.closeCalls++; this.drop(); }
        drop() { this.readyState = 3; this.onclose?.({reason: 'private close reason'}); }
        send(text) {
            assert.equal(text, disconnect);
            assert.equal(this.readyState, WebSocket.OPEN);
            this.sends.push(text);
            if (options.disconnectError) throw Error('private disconnect error');
        }
        message(data) { this.onmessage?.({data}); }
        config(iceServers) {
            this.message(JSON.stringify({type: 'ws-config', wsConfig: {
                rtcConfig: {iceServers, iceCandidatePoolSize: 10, iceTransportPolicy: 'relay'},
                wsFallback: true,
                signalingServer: 'private-signaling.invalid',
            }}));
        }
    }
    class RTCPeerConnection {
        closeCalls = 0;
        iceGatheringState = 'new';
        descriptions = [];
        constructor(config) {
            this.config = JSON.parse(JSON.stringify(config));
            this.isNat = Array.isArray(this.config.iceServers[0].urls);
            this.url = this.config.iceServers[0].urls;
            this.behavior = this.isNat ? null : options.probes?.[this.url];
            if (this.behavior === 'construct') throw Error('private constructor error');
            peers.push(this);
        }
        createDataChannel(label) { this.channel = {label, send: forbidden}; return this.channel; }
        createOffer() {
            this.offer = {type: 'offer', sdp: 'private offer 192.0.2.10'};
            if (this.behavior === 'offer') return Promise.reject(Error('private offer error'));
            return this.behavior?.promise ?? Promise.resolve(this.offer);
        }
        setLocalDescription(offer) {
            this.descriptions.push(offer);
            if (this.behavior === 'description') return Promise.reject(Error('private description error'));
            this.iceGatheringState = 'gathering';
            return Promise.resolve();
        }
        setRemoteDescription() { forbidden(); }
        addIceCandidate() { forbidden(); }
        getStats() {
            if (!this.isNat) forbidden();
            const urls = this.config.iceServers[0].urls;
            return Promise.resolve(new Map((options.natEntries ?? [
                {type: 'local-candidate', candidateType: 'srflx', url: urls[0], address: '203.0.113.10', port: 50001},
                {type: 'local-candidate', candidateType: 'srflx', url: urls[1] ?? urls[0], address: '203.0.113.20', port: 50002},
                {type: 'local-candidate', candidateType: 'host', address: '10.0.0.2', port: 5000},
            ]).map((report, index) => [`report-${index}`, report])));
        }
        close() { this.closeCalls++; }
        candidate(type) {
            this.onicecandidate?.({candidate: {
                type, get candidate() { forbidden(); }, get address() { forbidden(); }, get relatedAddress() { forbidden(); },
            }});
        }
        complete() { this.onicecandidate?.({candidate: null}); }
        completeByState() { this.iceGatheringState = 'complete'; this.onicegatheringstatechange?.(); }
    }
    const window = new Element();
    const context = {
        document: {getElementById: id => el[id], createElement: () => new Element()}, window,
        navigator: {clipboard: {writeText(text) {
            clipboard.push(text);
            return options.copy ? options.copy() : Promise.resolve();
        }}},
        WebSocket, RTCPeerConnection: options.noRtc ? undefined : RTCPeerConnection,
        location: new URL(options.location ?? 'https://private-app.invalid/mount/ice-probe.html?peer_id=private-id#anchor'), URL,
        console: {log: forbidden, error: forbidden, warn: forbidden},
        fetch: forbidden, XMLHttpRequest: forbidden,
        setTimeout(fn, delay) { timers.set(++nextId, {fn, at: now + delay}); return nextId; },
        clearTimeout(id) { timers.delete(id); },
    };
    for (const key of ['localStorage', 'sessionStorage', 'indexedDB']) {
        Object.defineProperty(context, key, {get: forbidden});
    }
    runInNewContext(`${natSource}\n${script}`, context);
    return {
        el, window, sockets, peers, clipboard, timers,
        start() { el.start.click(); return sockets.at(-1); },
        startNat() { el['start-nat'].click(); return sockets.at(-1); },
        config(servers) { const socket = this.start(); socket.open(); socket.config(servers); return socket; },
        advance(ms) {
            const end = now + ms;
            const ordered = () => [...timers].sort(([, a], [, b]) => a.at - b.at);
            for (let next; (next = ordered()[0]) && next[1].at <= end;) {
                const [id, {fn, at}] = next;
                now = at;
                timers.delete(id);
                fn();
            }
            now = end;
        },
        text: () => [el.status, el.results, el.summary, el['copy-status'], el['nat-status'], el['nat-summary']].map(node => node.textContent).join('\n'),
    };
}

test('explicit start uses mounted same-origin WS and gathers every configured URL independently', async () => {
    assert.deepEqual([...html.matchAll(/<script\s+src="([^"]+)"/g)].map(match => match[1]), ['scripts/nat-type.js', 'scripts/ice-probe.js']);
    const links = [...html.matchAll(/<link[^>]+href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(links, ['images/favicon-96x96.png', 'styles/ice-probe.css']);
    for (const path of links) assert.ok(existsSync(new URL(`../../public/${path}`, import.meta.url)), path);
    assert.doesNotMatch(html, /<(?:form|input)\b/);
    const f = fixture();
    assert.equal(f.sockets.length, 0);
    assert.equal(f.timers.size, 0);
    const socket = f.start();
    f.el.start.fire('click');
    assert.deepEqual(f.sockets.map(ws => ws.url), ['wss://private-app.invalid/mount/server']);
    socket.open();
    socket.message('malformed <img> private input');
    socket.message({not: 'a text frame'});
    socket.message('{"type":"display-name","peerId":"private-peer"}');
    socket.message('{"type":"ping"}');
    assert.deepEqual(socket.sends, []);
    assert.equal(f.peers.length, 0);
    socket.config([{urls: [a, b, c]}, {urls: d}]);
    assert.equal(socket.closeCalls, 1);
    assert.deepEqual(socket.sends, [disconnect]);
    assert.deepEqual(f.peers.map(pc => pc.config), [a, b, c, d].map(urls => ({iceServers: [{urls}]})));
    const [first, second, third, fourth] = f.peers;
    assert.ok(f.peers.every(pc => pc.channel.label === 'ice-probe'));
    await settle();
    assert.ok(f.peers.every(pc => pc.descriptions[0] === pc.offer));
    first.candidate('host');
    first.candidate('host');
    first.candidate('srflx');
    first.candidate('prflx');
    first.candidate('__proto__');
    first.complete();
    assert.equal(first.closeCalls, 1);
    assert.equal(second.closeCalls, 0);
    assert.equal(f.el.report.hidden, true);
    second.candidate('host');
    second.completeByState();
    third.candidate('relay');
    third.complete();
    fourth.complete();
    assert.ok(f.peers.every(pc => pc.closeCalls === 1));
    assert.equal(f.timers.size, 0);
    assert.equal(f.el.start.disabled, false);
    assert.equal(f.el.cancel.disabled, true);
    assert.equal(f.el.report.hidden, false);
    assert.match(f.el.summary.textContent, /stun:alpha\.invalid:3478 — 完成，观察到 srflx；host=2，srflx=1，relay=0/);
    assert.match(f.el.summary.textContent, /stun:bravo\.invalid:19302 — 完成，未观察到 srflx；host=1，srflx=0，relay=0/);
    assert.match(f.el.summary.textContent, /stun:charlie\.invalid:3478 — 完成，未观察到 srflx；host=0，srflx=0，relay=1/);
    assert.match(f.el.summary.textContent, /delta\.invalid — 完成，未观察到 srflx；host=0，srflx=0，relay=0/);
    assert.match(f.el.summary.textContent, /不代表 STUN 不可达.*不保证两台设备能直连/);
    assert.doesNotMatch(f.text(), /private|192\.0\.2\.|<img>|prflx/);
    await f.el.copy.click();
    assert.deepEqual(f.clipboard, [f.el.summary.textContent]);
    assert.equal(f.el['copy-status'].textContent, '已复制。');
});

test('rejects credential and non-plain STUN fields without exposing raw inputs', async () => {
    const f = fixture({location: 'http://user:secret@private-app.invalid/ice-probe.html'});
    const socket = f.config([
        {urls: a, username: 'private-user'},
        {urls: a, credential: 'private-password'},
        {urls: a, credentialType: 'password'},
        {urls: [b, 'turn:turn.invalid:3478', 'stuns:tls.invalid', 'stun:me@auth.invalid',
            'stun:query.invalid?transport=udp', 'stun:fragment.invalid#leak', 'stun:path.invalid/foo',
            'stun://slashed.invalid', 'stun:percent%2einvalid', 'stun:port.invalid:0', 'stun:port.invalid:65536',
            'stun:192.0.2.10', 'stun:[2001:db8::1]', 'stun:0xC000020A', 'stun:192.0.0x020A', 'stun:0300.0.2.012',
            'stun:192.0.2.10.', 'stun:bad..invalid', 'stun:-bad.invalid', 'stun:space.invalid\n',
            'stun:<img src=x onerror=evil.invalid>', 42]},
        {urls: []}, null,
        {urls: ['STUN:Charlie.Invalid.:03478', d, d]},
    ]);
    assert.equal(socket.url, 'ws://private-app.invalid/server');
    assert.deepEqual(f.peers.map(pc => pc.url), [b, 'stun:charlie.invalid.:3478', d, d]);
    await settle();
    for (const pc of f.peers) pc.complete();
    assert.match(f.el.summary.textContent, /已跳过 26 个不支持的配置项/);
    assert.doesNotMatch(f.text(), /private|password|192\.0\.2\.|2001:|0xC000020A|evil|turn\.invalid|query\.invalid/i);
});

test('handles socket errors, closed sockets, unsupported APIs, and invalid or empty config', () => {
    for (const scenario of ['constructor', 'error', 'closed', 'bad-config', 'empty', 'unsupported']) {
        const f = fixture({socketConstructorError: scenario === 'constructor', noRtc: scenario === 'unsupported', disconnectError: true});
        const socket = f.start();
        if (socket) socket.open();
        const expectations = {
            constructor: /无法从本站信令连接/, error: /无法从本站信令连接/, closed: /无法从本站信令连接/,
            'bad-config': /未收到有效的 ICE 配置/, empty: /没有可诊断的 STUN 端点/, unsupported: /不支持此诊断/,
        };
        if (scenario === 'error') socket.onerror({message: 'private network error'});
        if (scenario === 'closed') socket.drop();
        if (scenario === 'bad-config') socket.config('invalid');
        if (scenario === 'empty') socket.config([{urls: 'turn:private.invalid'}]);
        if (socket) {
            assert.deepEqual(socket.sends, scenario === 'closed' ? [] : [disconnect]);
            assert.equal(socket.closeCalls, scenario === 'closed' ? 0 : 1);
        }
        assert.equal(f.peers.length, 0);
        assert.equal(f.timers.size, 0);
        assert.equal(f.el.report.hidden, false);
        assert.match(f.el.summary.textContent, expectations[scenario]);
        assert.doesNotMatch(f.text(), /private/);
    }
});

test('setup rejection affects only its own probe; deadline retains partial redacted counts', async () => {
    const lateOffer = deferred();
    const f = fixture({probes: {[a]: 'construct', [b]: 'offer', [c]: 'description', [d]: lateOffer}});
    const socket = f.start();
    socket.open();
    f.advance(4500);
    socket.config([{urls: [a, b, c, d]}]);
    await settle();
    const [offerError, localError, pending] = f.peers;
    assert.equal(offerError.closeCalls, 1);
    assert.equal(localError.closeCalls, 1);
    assert.equal(pending.closeCalls, 0);
    pending.candidate('host');
    f.advance(9999);
    assert.equal(pending.closeCalls, 0);
    f.advance(1);
    assert.equal(pending.closeCalls, 1);
    assert.equal(f.timers.size, 0);
    assert.match(f.el.summary.textContent, /诊断超时/);
    assert.equal([...f.el.summary.textContent.matchAll(/无法采集/g)].length, 3);
    assert.match(f.el.summary.textContent, /delta\.invalid — 超时（计数可能不完整）；host=1，srflx=0，relay=0/);
    const text = f.text();
    lateOffer.resolve(pending.offer);
    await settle();
    assert.deepEqual(pending.descriptions, []);
    assert.equal(f.text(), text);
    assert.doesNotMatch(text, /private/);
});

test('deadline/cancel/pagehide release resources and stale callbacks cannot mutate a repeat run', async () => {
    const lateOffer = deferred();
    const f = fixture({probes: {[a]: lateOffer}});
    const slow = f.start();
    slow.open();
    f.advance(5000);
    assert.deepEqual(slow.sends, [disconnect]);
    assert.equal(slow.closeCalls, 1);
    assert.match(f.el.summary.textContent, /等待本站 ICE 配置超时/);
    const connecting = f.start();
    const oldMessage = connecting.onmessage;
    const oldError = connecting.onerror;
    f.el.cancel.click();
    assert.equal(connecting.closeCalls, 1);
    assert.deepEqual(connecting.sends, []);
    assert.match(f.el.summary.textContent, /诊断已取消/);
    f.config([{urls: a}]);
    const oldPeer = f.peers[0];
    const oldCandidate = oldPeer.onicecandidate;
    const oldTimer = [...f.timers.values()][0].fn;
    oldPeer.candidate('host');
    f.window.fire('pagehide');
    f.window.fire('pagehide');
    assert.equal(oldPeer.closeCalls, 1);
    assert.match(f.el.summary.textContent, /alpha\.invalid:3478 — 已取消.*host=1/);
    assert.equal(f.timers.size, 0);
    f.config([{urls: b}]);
    const nextPeer = f.peers[1];
    const text = f.text();
    oldMessage({data: '{"type":"ws-config","wsConfig":{"rtcConfig":{"iceServers":[{"urls":"stun:stale.invalid"}]}}}'});
    oldError();
    oldCandidate({candidate: {type: 'srflx'}});
    oldCandidate({candidate: null});
    oldTimer();
    lateOffer.resolve(oldPeer.offer);
    await settle();
    assert.equal(f.peers.length, 2);
    assert.deepEqual(oldPeer.descriptions, []);
    assert.equal(nextPeer.closeCalls, 0);
    assert.equal(nextPeer.descriptions.length, 1);
    assert.equal(f.text(), text);
    nextPeer.candidate('srflx');
    nextPeer.complete();
    assert.match(f.el.summary.textContent, /bravo\.invalid:19302 — 完成，观察到 srflx.*srflx=1/);
    assert.doesNotMatch(f.text(), /alpha|stale/);
    assert.equal(f.timers.size, 0);
});


test('NAT section uses one PC with every URL and shows only the redacted heuristic', async () => {
    const f = fixture();
    const socket = f.startNat();
    socket.open();
    socket.config([{urls: [a, b, c, d]}]);
    const natPeers = f.peers.filter(pc => pc.isNat);
    assert.equal(natPeers.length, 1, 'one combined PC');
    assert.deepEqual(natPeers[0].config, {iceServers: [{urls: [a, b, c, d]}]});
    await settle();
    natPeers[0].completeByState();
    await settle();
    assert.equal(natPeers[0].closeCalls, 1, 'the NAT PC is released');
    assert.equal(f.el['nat-report'].hidden, false);
    assert.match(f.el['nat-summary'].value, /NAT4-like/);
    assert.match(f.el['nat-summary'].value, /启发式/);
    assert.doesNotMatch(f.el['nat-summary'].value, /192\.0\.2\.|203\.0\.113\.|50001|50002/);
    assert.equal(f.el['start-nat'].disabled, false);
    assert.equal(f.el.cancel.disabled, true);
    assert.equal(f.timers.size, 0);
});

test('NAT section times out as unknown and releases its PC', async () => {
    const f = fixture();
    const socket = f.startNat();
    socket.open();
    socket.config([{urls: [a, b]}]);
    const natPeer = f.peers.find(pc => pc.isNat);
    await settle();
    f.advance(10000);
    assert.equal(natPeer.closeCalls, 1);
    assert.match(f.el['nat-summary'].value, /unknown/);
    assert.match(f.el['nat-status'].textContent, /超时/);
    assert.equal(f.timers.size, 0);
});

test('clipboard rejection offers manual selection and old clipboard work cannot update a new run', async () => {
    const copy = deferred();
    let calls = 0;
    const f = fixture({copy: () => ++calls === 1 ? Promise.reject(Error('private clipboard error')) : copy.promise});
    f.config([]);
    await f.el.copy.click();
    assert.equal(f.el.summary.focused, true);
    assert.equal(f.el.summary.selected, true);
    assert.match(f.el['copy-status'].textContent, /手动复制/);
    const copying = f.el.copy.click();
    f.config([{urls: b}]);
    copy.resolve();
    await copying;
    assert.equal(f.el['copy-status'].textContent, '');
    assert.doesNotMatch(f.text(), /private/);
    f.peers[0].complete();
});
