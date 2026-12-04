import assert from 'node:assert/strict';
import {once} from 'node:events';
import test from 'node:test';
import {WebSocket} from 'ws';

import PairDropServer from '../../server/server.js';
import PairDropWsServer from '../../server/ws-server.js';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

class TestClient {
    constructor(port, headers = {}) {
        this.messages = [];
        this.waiters = [];
        this.id = null;
        this.socket = new WebSocket(`ws://127.0.0.1:${port}/server`, {headers});
        this.socket.on('message', data => this._onMessage(JSON.parse(data.toString())));
        this.socket.on('error', () => {});
        this.opened = new Promise((resolve, reject) => {
            this.socket.once('open', resolve);
            this.socket.once('error', reject);
        });
    }

    _onMessage(message) {
        const index = this.waiters.findIndex(waiter => waiter.predicate(message));
        if (index === -1) {
            this.messages.push(message);
            return;
        }
        const [waiter] = this.waiters.splice(index, 1);
        clearTimeout(waiter.timer);
        waiter.resolve(message);
    }

    waitFor(predicate, timeout = 2000) {
        const index = this.messages.findIndex(predicate);
        if (index !== -1) return Promise.resolve(this.messages.splice(index, 1)[0]);

        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                const waiterIndex = this.waiters.findIndex(waiter => waiter.timer === timer);
                if (waiterIndex !== -1) this.waiters.splice(waiterIndex, 1);
                reject(new Error(`timed out; received: ${this.messages.map(message => message.type).join(',')}`));
            }, timeout);
            this.waiters.push({predicate, resolve, reject, timer});
        });
    }

    async getId() {
        if (!this.id) this.id = (await this.waitFor(message => message.type === 'display-name')).peerId;
        return this.id;
    }

    send(message) {
        this.socket.send(JSON.stringify(message));
    }

    clearMessages() {
        this.messages = [];
    }

    async close() {
        for (const waiter of this.waiters.splice(0)) {
            clearTimeout(waiter.timer);
            waiter.reject(new Error('client closed'));
        }
        if (this.socket.readyState === WebSocket.OPEN) {
            try {
                this.socket.send(JSON.stringify({type: 'disconnect'}));
            } catch (e) {
                // the server may have already terminated the socket
            }
            this.socket.close();
        }
        await delay(20);
    }
}

async function startServer(overrides = {}) {
    const conf = {
        port: 0,
        localhostOnly: true,
        debugMode: false,
        rateLimit: false,
        trustProxy: 0,
        wsFallback: false,
        ipv6Localize: false,
        rtcConfig: {sdpSemantics: 'unified-plan', iceServers: []},
        ...overrides,
    };
    const pairDropServer = new PairDropServer(conf);
    const wsServer = new PairDropWsServer(pairDropServer.server, conf);
    if (!pairDropServer.server.listening) await once(pairDropServer.server, 'listening');

    const {port} = pairDropServer.server.address();
    const clients = [];
    return {
        port,
        wsServer,
        client(headers) {
            const client = new TestClient(port, headers);
            clients.push(client);
            return client;
        },
        async close() {
            for (const client of clients) await client.close();
            await new Promise(resolve => wsServer._wss.close(resolve));
            await new Promise(resolve => pairDropServer.server.close(resolve));
        },
    };
}

async function joinPublicRoom(client, roomId, createIfInvalid = true) {
    client.send({type: 'join-public-room', publicRoomId: roomId, createIfInvalid});
    return client.waitFor(message => message.type === 'peers' && message.roomType === 'public-id' &&
        message.roomId === roomId);
}

test('SEC-01 rejects invalid room identifiers and isolates public room members', {timeout: 15000}, async t => {
    const server = await startServer();
    t.after(() => server.close());

    const a = server.client();
    const aId = await a.getId();

    a.send({type: 'join-public-room', publicRoomId: '__proto__', createIfInvalid: true});
    const invalid = await a.waitFor(message => message.type === 'public-room-id-invalid');
    assert.equal(invalid.publicRoomId, '__proto__');
    assert.equal(({}).peerA, undefined);
    assert.equal(Object.getPrototypeOf({}), Object.prototype);

    for (const bad of ['ABCDE', 'abcd', 'abcdef', 'abcd1', 'constructor', 'prototype', 12345, null]) {
        a.send({type: 'join-public-room', publicRoomId: bad, createIfInvalid: true});
        const invalidShape = await a.waitFor(message => message.type === 'public-room-id-invalid');
        assert.equal(invalidShape.publicRoomId, bad);
    }

    a.socket.send('null');
    a.socket.send('[]');
    a.socket.send('{"type":1}');
    await delay(50);
    const aPeers = await joinPublicRoom(a, 'abcde');
    assert.deepEqual(aPeers.peers, []);

    const b = server.client();
    const bId = await b.getId();
    const bPeers = await joinPublicRoom(b, 'abcde', false);
    assert.deepEqual(bPeers.peers.map(peer => peer.id), [aId]);
    await a.waitFor(message => message.type === 'peer-joined' && message.peer.id === bId);

    const c = server.client();
    await c.getId();
    const cPeers = await joinPublicRoom(c, 'vwxyz');
    assert.deepEqual(cPeers.peers, []);
    await delay(80);
    assert.ok(!c.messages.some(message => message.type === 'peer-joined'));
});

test('SEC-01 processes more than 100 valid room secrets in one message', {timeout: 20000}, async t => {
    const server = await startServer();
    t.after(() => server.close());

    const a = server.client();
    await a.getId();
    const secrets = Array.from({length: 101}, (_, index) => String(index).padStart(3, '0') + 'a'.repeat(253));
    a.send({type: 'room-secrets', roomSecrets: secrets});

    const joined = [];
    for (let i = 0; i < secrets.length; i++) {
        const message = await a.waitFor(m => m.type === 'peers' && m.roomType === 'secret');
        joined.push(message.roomId);
    }
    assert.equal(new Set(joined).size, 101);
    assert.deepEqual(new Set(joined), new Set(secrets));
});

test('SEC-02 bounds pending pair keys per trusted source', {timeout: 15000}, async t => {
    const server = await startServer({
        trustProxy: 1,
        security: {
            maxPendingPairKeys: 10,
            maxPendingPairKeysPerSource: 1,
        }
    });
    t.after(() => server.close());

    const a = server.client();
    await a.getId();
    a.send({type: 'pair-device-initiate'});
    await a.waitFor(message => message.type === 'pair-device-initiated');

    const b = server.client();
    await b.getId();
    b.send({type: 'pair-device-initiate'});
    await b.waitFor(message => message.type === 'join-key-rate-limit');

    const c = server.client({'x-forwarded-for': '198.51.100.30'});
    await c.getId();
    c.send({type: 'pair-device-initiate'});
    await c.waitFor(message => message.type === 'pair-device-initiated');
});

test('SEC-02 consumes a pair key once and makes it unusable after its TTL', {timeout: 15000}, async t => {
    const server = await startServer();
    t.after(() => server.close());

    const a = server.client();
    const aId = await a.getId();
    a.send({type: 'pair-device-initiate'});
    const initiated = await a.waitFor(message => message.type === 'pair-device-initiated');
    assert.match(initiated.pairKey, /^\d{6}$/);
    assert.equal(initiated.roomSecret.length, 256);

    const b = server.client();
    const bId = await b.getId();
    a.send({type: 'pair-device-join', pairKey: initiated.pairKey});
    await a.waitFor(message => message.type === 'pair-device-join-key-invalid');
    b.send({type: 'pair-device-join', pairKey: initiated.pairKey});
    const bJoined = await b.waitFor(message => message.type === 'pair-device-joined');
    assert.equal(bJoined.roomSecret, initiated.roomSecret);
    assert.equal(bJoined.peerId, aId);
    const aJoined = await a.waitFor(message => message.type === 'pair-device-joined' && message.peerId === bId);
    assert.equal(aJoined.roomSecret, initiated.roomSecret);
    await a.waitFor(message => message.type === 'peer-joined' && message.roomType === 'secret' && message.peer.id === bId);

    b.send({type: 'pair-device-join', pairKey: initiated.pairKey});
    await b.waitFor(message => message.type === 'pair-device-join-key-invalid');
    b.send({type: 'pair-device-join', pairKey: '__proto__'});
    await b.waitFor(message => message.type === 'pair-device-join-key-invalid');

    const expiring = await startServer({security: {pairKeyTtlMs: 30}});
    t.after(() => expiring.close());
    const c = expiring.client();
    const cId = await c.getId();
    c.send({type: 'pair-device-initiate'});
    const expiringKey = await c.waitFor(message => message.type === 'pair-device-initiated');
    await delay(60);
    const d = expiring.client();
    await d.getId();
    d.send({type: 'pair-device-join', pairKey: expiringKey.pairKey});
    await d.waitFor(message => message.type === 'pair-device-join-key-invalid');
    assert.equal(cId.length, 36);
});

test('five pair misses close only the offending connection and revoke its pending code', {timeout: 10000}, async t => {
    const server = await startServer({security: {pairJoin: {limit: 50, windowMs: 60_000}}});
    t.after(() => server.close());
    const sender = server.client();
    const other = server.client();
    for (const client of [sender, other]) {
        await client.getId();
        client.send({type: 'pair-device-initiate'});
    }
    const senderCode = await sender.waitFor(m => m.type === 'pair-device-initiated');
    const otherCode = await other.waitFor(m => m.type === 'pair-device-initiated');
    const miss = ['000000', '000001', '000002'].find(key => ![senderCode.pairKey, otherCode.pairKey].includes(key));
    const invalid = async (client, pairKey) => {
        client.send({type: 'pair-device-join', pairKey});
        await client.waitFor(m => m.type === 'pair-device-join-key-invalid');
    };
    await invalid(sender, '000');
    await invalid(sender, senderCode.pairKey);
    for (let i = 0; i < 4; i++) await invalid(sender, miss);
    assert.equal(sender.socket.readyState, WebSocket.OPEN);
    const close = once(sender.socket, 'close', {signal: AbortSignal.timeout(1500)});
    sender.send({type: 'pair-device-join', pairKey: miss});
    assert.equal((await close)[0], 4008);
    assert.equal(server.wsServer._rooms.get('secret', senderCode.roomSecret), undefined);

    const next = server.client();
    await next.getId();
    await invalid(next, senderCode.pairKey);
    next.send({type: 'pair-device-join', pairKey: otherCode.pairKey});
    await next.waitFor(m => m.type === 'pair-device-joined');
    await other.waitFor(m => m.type === 'pair-device-joined');
    for (let i = 0; i < 4; i++) await invalid(next, miss);
    assert.equal(next.socket.readyState, WebSocket.OPEN);
    const nextClose = once(next.socket, 'close', {signal: AbortSignal.timeout(1500)});
    next.send({type: 'pair-device-join', pairKey: miss});
    assert.equal((await nextClose)[0], 4008);
    assert.equal(server.wsServer._rooms.get('secret', otherCode.roomSecret)?.size, 1);
});

test('SEC-02 shares the source budget across reconnects and ignores forged source headers', {timeout: 15000}, async t => {
    const server = await startServer({security: {pairJoin: {limit: 2, windowMs: 60_000}}});
    t.after(() => server.close());

    const first = server.client({'x-forwarded-for': '198.51.100.10'});
    await first.getId();
    first.send({type: 'pair-device-join', pairKey: '000000'});
    await first.waitFor(message => message.type === 'pair-device-join-key-invalid');
    await first.close();

    const second = server.client({'x-forwarded-for': '198.51.100.11'});
    await second.getId();
    second.send({type: 'pair-device-join', pairKey: '000000'});
    await second.waitFor(message => message.type === 'pair-device-join-key-invalid');
    await second.close();

    const third = server.client({'x-forwarded-for': '198.51.100.12'});
    await third.getId();
    third.send({type: 'pair-device-join', pairKey: '000000'});
    await third.waitFor(message => message.type === 'join-key-rate-limit');

    const trusted = await startServer({trustProxy: 1, security: {pairJoin: {limit: 1, windowMs: 60_000}}});
    t.after(() => trusted.close());
    const trustedFirst = trusted.client({'x-forwarded-for': '198.51.100.10'});
    await trustedFirst.getId();
    trustedFirst.send({type: 'pair-device-join', pairKey: '000000'});
    await trustedFirst.waitFor(message => message.type === 'pair-device-join-key-invalid');

    const otherSource = trusted.client({'x-forwarded-for': '198.51.100.11'});
    await otherSource.getId();
    otherSource.send({type: 'pair-device-join', pairKey: '000000'});
    await otherSource.waitFor(message => message.type === 'pair-device-join-key-invalid');

    const sameSource = trusted.client({'x-forwarded-for': '198.51.100.10'});
    await sameSource.getId();
    sameSource.send({type: 'pair-device-join', pairKey: '000000'});
    await sameSource.waitFor(message => message.type === 'join-key-rate-limit');
});

test('SEC-02 bounds pair creation rate and pending count', {timeout: 15000}, async t => {
    const server = await startServer({
        security: {
            maxPendingPairKeys: 1,
            pairInitiate: {limit: 1, windowMs: 60_000},
        }
    });
    t.after(() => server.close());

    const a = server.client();
    await a.getId();
    a.send({type: 'pair-device-initiate'});
    await a.waitFor(message => message.type === 'pair-device-initiated');
    a.send({type: 'pair-device-initiate'});
    await a.waitFor(message => message.type === 'join-key-rate-limit');

    const b = server.client();
    await b.getId();
    b.send({type: 'pair-device-initiate'});
    await b.waitFor(message => message.type === 'join-key-rate-limit');
});

test('SEC-03 resolves the same trusted source for HTTP and WS upgrade requests', {timeout: 15000}, async t => {
    const ignored = await startServer();
    t.after(() => ignored.close());

    const a = ignored.client({'x-forwarded-for': '198.51.100.10'});
    await a.getId();
    a.send({type: 'join-ip-room'});
    await a.waitFor(message => message.type === 'peers' && message.roomType === 'ip');
    const b = ignored.client({'x-forwarded-for': '198.51.100.11'});
    await b.getId();
    b.send({type: 'join-ip-room'});
    const bPeers = await b.waitFor(message => message.type === 'peers' && message.roomType === 'ip');
    assert.equal(bPeers.peers.length, 1);
    await ignored.close();

    const trusted = await startServer({
        trustProxy: 1,
        security: {pairJoin: {limit: 1, windowMs: 60_000}},
    });
    t.after(() => trusted.close());

    const c = trusted.client({'x-forwarded-for': '198.51.100.10'});
    await c.getId();
    c.send({type: 'join-ip-room'});
    await c.waitFor(message => message.type === 'peers' && message.roomType === 'ip');

    const d = trusted.client({'x-forwarded-for': '198.51.100.11'});
    await d.getId();
    d.send({type: 'join-ip-room'});
    const dPeers = await d.waitFor(message => message.type === 'peers' && message.roomType === 'ip');
    assert.deepEqual(dPeers.peers, []);

    const e = trusted.client({'x-forwarded-for': '198.51.100.10'});
    const cId = c.id;
    await e.getId();
    e.send({type: 'join-ip-room'});
    const ePeers = await e.waitFor(message => message.type === 'peers' && message.roomType === 'ip');
    assert.deepEqual(ePeers.peers.map(peer => peer.id), [cId]);

    // Private forwarded addresses are coalesced for discovery but keep their
    // own rate-limit budget.
    const privateA = trusted.client({'x-forwarded-for': '10.1.1.1'});
    const privateAId = await privateA.getId();
    privateA.send({type: 'join-ip-room'});
    await privateA.waitFor(message => message.type === 'peers' && message.roomType === 'ip');
    const privateB = trusted.client({'x-forwarded-for': '10.1.1.2'});
    await privateB.getId();
    privateB.send({type: 'join-ip-room'});
    const privateBPeers = await privateB.waitFor(message => message.type === 'peers' && message.roomType === 'ip');
    assert.ok(privateBPeers.peers.some(peer => peer.id === privateAId));
    privateA.send({type: 'pair-device-join', pairKey: '000000'});
    await privateA.waitFor(message => message.type === 'pair-device-join-key-invalid');
    privateB.send({type: 'pair-device-join', pairKey: '000000'});
    await privateB.waitFor(message => message.type === 'pair-device-join-key-invalid');

    const ipv6A = trusted.client({'x-forwarded-for': '2001:db8:1:2::1'});
    await ipv6A.getId();
    ipv6A.send({type: 'pair-device-join', pairKey: '000000'});
    await ipv6A.waitFor(message => message.type === 'pair-device-join-key-invalid');
    const ipv6B = trusted.client({'x-forwarded-for': '2001:db8:1:2::2'});
    await ipv6B.getId();
    ipv6B.send({type: 'pair-device-join', pairKey: '000000'});
    await ipv6B.waitFor(message => message.type === 'join-key-rate-limit');
    const ipv6C = trusted.client({'x-forwarded-for': '2001:db8:1:3::1'});
    await ipv6C.getId();
    ipv6C.send({type: 'pair-device-join', pairKey: '000000'});
    await ipv6C.waitFor(message => message.type === 'pair-device-join-key-invalid');

    const ipServer = await startServer({trustProxy: 1, rateLimit: true, debugMode: true});
    t.after(() => ipServer.close());
    const ipResponse = await fetch(`http://127.0.0.1:${ipServer.port}/ip`, {
        headers: {'x-forwarded-for': '198.51.100.10'}
    });
    assert.equal(await ipResponse.text(), '198.51.100.10');

    const ignoredHttp = await startServer({rateLimit: true, debugMode: true});
    t.after(() => ignoredHttp.close());
    const ignoredIpResponse = await fetch(`http://127.0.0.1:${ignoredHttp.port}/ip`, {
        headers: {'x-forwarded-for': '198.51.100.10'}
    });
    assert.equal(await ignoredIpResponse.text(), '127.0.0.1');
});

test('SEC-04 limits relayed signal frames per source', {timeout: 15000}, async t => {
    const server = await startServer({security: {signal: {limit: 1, windowMs: 60_000}}});
    t.after(() => server.close());

    const a = server.client();
    await a.getId();
    await joinPublicRoom(a, 'abcde');
    const b = server.client();
    const bId = await b.getId();
    await joinPublicRoom(b, 'abcde', false);
    await a.waitFor(message => message.type === 'peer-joined' && message.peer.id === bId);

    b.clearMessages();
    a.send({type: 'signal', to: bId, roomType: 'public-id', roomId: 'abcde', connected: true});
    await b.waitFor(message => message.type === 'signal' && message.connected === true);
    a.send({type: 'signal', to: bId, roomType: 'public-id', roomId: 'abcde', connected: false});
    await delay(100);
    assert.ok(!b.messages.some(message => message.type === 'signal'));
});

test('SEC-04 authorizes relay, deletion and rotation by actual room membership', {timeout: 20000}, async t => {
    const server = await startServer();
    t.after(() => server.close());

    const a = server.client();
    const aId = await a.getId();
    await joinPublicRoom(a, 'abcde');
    const b = server.client();
    const bId = await b.getId();
    await joinPublicRoom(b, 'abcde', false);
    await a.waitFor(message => message.type === 'peer-joined' && message.peer.id === bId);
    const c = server.client();
    await c.getId();
    await joinPublicRoom(c, 'vwxyz');

    b.clearMessages();
    c.send({
        type: 'signal', to: bId, roomType: 'public-id', roomId: 'abcde',
        sdp: {type: 'offer', sdp: 'v=0\r\n'}
    });
    await delay(100);
    assert.ok(!b.messages.some(message => message.type === 'signal'));

    a.send({
        type: 'signal', to: bId, roomType: 'public-id', roomId: 'abcde', evil: 'ignored',
        sdp: {type: 'offer', sdp: 'v=0\r\n', extra: 'ignored'}
    });
    const signal = await b.waitFor(message => message.type === 'signal');
    assert.deepEqual(Object.keys(signal).sort(), ['roomId', 'roomType', 'sdp', 'sender', 'type']);
    assert.deepEqual(signal.sdp, {type: 'offer', sdp: 'v=0\r\n'});
    assert.equal(signal.sender.id, aId);

    a.send({
        type: 'signal', to: bId, roomType: 'public-id', roomId: 'abcde',
        ice: {
            candidate: 'candidate:1 1 UDP 1 127.0.0.1 1 typ host',
            sdpMid: '0', sdpMLineIndex: 0, usernameFragment: 'u', extra: 'ignored'
        }
    });
    const iceSignal = await b.waitFor(message => message.type === 'signal' && message.ice);
    assert.deepEqual(iceSignal.ice, {
        candidate: 'candidate:1 1 UDP 1 127.0.0.1 1 typ host',
        sdpMid: '0', sdpMLineIndex: 0, usernameFragment: 'u'
    });
    assert.equal(iceSignal.sender.id, aId);

    a.send({type: 'signal', to: bId, roomType: 'public-id', roomId: 'abcde', connected: true});
    const connected = await b.waitFor(message => message.type === 'signal' && message.connected === true);
    assert.equal(connected.sender.id, aId);

    b.clearMessages();
    a.send({
        type: 'signal', to: bId, roomType: 'public-id', roomId: 'abcde',
        sdp: {type: 'offer', sdp: 'x'.repeat(64 * 1024 + 1)}
    });
    await delay(100);
    assert.ok(!b.messages.some(message => message.type === 'signal'));

    for (const ice of [
        {candidate: 'candidate:1', usernameFragment: 'u'.repeat(1024 * 1024)},
        {candidate: 'candidate:1', sdpMid: 'm'.repeat(257)},
        {candidate: 'candidate:1', sdpMLineIndex: 65536},
    ]) {
        b.clearMessages();
        a.send({type: 'signal', to: bId, roomType: 'public-id', roomId: 'abcde', ice: ice});
        await delay(100);
        assert.ok(!b.messages.some(message => message.type === 'signal'));
    }

    a.send({type: 'signal', to: bId, roomType: 'public-id', roomId: 'abcde'});
    await delay(100);
    assert.ok(!b.messages.some(message => message.type === 'signal'));

    c.clearMessages();
    a.send({type: 'signal', to: bId, roomType: 'public-id', roomId: 'abcde', connected: false});
    await b.waitFor(message => message.type === 'signal' && message.connected === false);
    await delay(100);
    assert.ok(!c.messages.some(message => message.type === 'signal'));

    await joinPublicRoom(a, 'abcde');
    await joinPublicRoom(b, 'abcde');
    a.send({type: 'join-ip-room'});
    await a.waitFor(message => message.type === 'peers' && message.roomType === 'ip');
    b.send({type: 'join-ip-room'});
    await b.waitFor(message => message.type === 'peers' && message.roomType === 'ip');
    a.send({type: 'signal', to: bId, roomType: 'ip', roomId: 'ignored', connected: true});
    const ipSignal = await b.waitFor(message => message.type === 'signal' && message.connected === true);
    assert.equal(ipSignal.roomType, 'ip');
    assert.equal(ipSignal.roomId, '127.0.0.1');

    const secret = 's'.repeat(256);
    a.send({type: 'room-secrets', roomSecrets: [secret]});
    await a.waitFor(message => message.type === 'peers' && message.roomType === 'secret' && message.roomId === secret);
    b.send({type: 'room-secrets', roomSecrets: [secret]});
    await b.waitFor(message => message.type === 'peers' && message.roomType === 'secret' && message.roomId === secret);
    await a.waitFor(message => message.type === 'peer-joined' && message.roomType === 'secret' && message.peer.id === bId);

    a.clearMessages();
    c.send({type: 'room-secrets-deleted', roomSecrets: [secret]});
    await delay(100);
    assert.ok(!a.messages.some(message => message.type === 'secret-room-deleted'));

    a.clearMessages();
    c.send({type: 'regenerate-room-secret', roomSecret: secret});
    await delay(100);
    assert.ok(!a.messages.some(message => message.type === 'room-secret-regenerated'));

    a.send({type: 'regenerate-room-secret', roomSecret: secret});
    const regenerated = await b.waitFor(message => message.type === 'room-secret-regenerated');
    assert.equal(regenerated.oldRoomSecret, secret);
    assert.equal(regenerated.newRoomSecret.length, 256);

    const deletableSecret = 'd'.repeat(256);
    a.send({type: 'room-secrets', roomSecrets: [deletableSecret]});
    await a.waitFor(message => message.type === 'peers' && message.roomType === 'secret' && message.roomId === deletableSecret);
    b.send({type: 'room-secrets', roomSecrets: [deletableSecret]});
    await b.waitFor(message => message.type === 'peers' && message.roomType === 'secret' && message.roomId === deletableSecret);
    a.send({type: 'room-secrets-deleted', roomSecrets: [deletableSecret]});
    await b.waitFor(message => message.type === 'secret-room-deleted' && message.roomSecret === deletableSecret);

    b.clearMessages();
    a.send({type: 'text', text: 'aGk=', to: bId, roomType: 'public-id', roomId: 'abcde'});
    await delay(100);
    assert.ok(!b.messages.some(message => message.type === 'text'));

    c.send({type: 'room-secrets', roomSecrets: secret});
    c.send({type: 'room-secrets-deleted', roomSecrets: secret});
    c.send({type: 'pair-device-join', pairKey: {}});
    await delay(50);
    await joinPublicRoom(c, 'lmnoq');
});