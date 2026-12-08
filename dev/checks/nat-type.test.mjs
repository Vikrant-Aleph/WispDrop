import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createContext, runInContext} from 'node:vm';

const source = readFileSync(new URL('../../public/scripts/nat-type.js', import.meta.url), 'utf8');
const networkSource = readFileSync(new URL('../../public/scripts/network.js', import.meta.url), 'utf8');

function fixture() {
    const fired = [];
    const context = createContext({
        Events: {fire: (type, detail) => fired.push([type, detail])},
        console: {log() {}, warn() {}, error() {}},
    });
    runInContext(`${source}\nglobalThis.NatType = NatType;`, context);
    return {NatType: context.NatType, fired};
}

const srflx = (url, address, port) => ({type: 'srflx', url, address, port});
const plain = value => JSON.parse(JSON.stringify(value));

test('two different STUN URLs with two mapped endpoints are NAT4-like', () => {
    const {NatType} = fixture();
    assert.equal(NatType.evaluate([
        srflx('stun:a.test:3478', '203.0.113.10', 50001),
        srflx('stun:b.test:3478', '203.0.113.20', 50002),
    ]), 'nat4-like');
});

test('one mapping, one URL, or missing fields stay unknown and never claim cone-like', () => {
    const {NatType} = fixture();
    assert.equal(NatType.evaluate([srflx('stun:a.test:3478', '203.0.113.10', 50001)]), 'unknown');
    assert.equal(NatType.evaluate([
        srflx('stun:a.test:3478', '203.0.113.10', 50001),
        srflx('stun:a.test:3478', '203.0.113.20', 50002),
    ]), 'unknown');
    assert.equal(NatType.evaluate([{type: 'srflx', url: 'stun:a.test:3478'}]), 'unknown');
    assert.equal(NatType.evaluate([
        srflx('stun:a.test:3478', '203.0.113.10', 50001),
        srflx('stun:b.test:3478', '203.0.113.10', 50001),
    ]), 'unknown');
    for (const entries of [[], [{type: 'srflx'}], [srflx(undefined, '203.0.113.10', 1)]]) {
        assert.notEqual(NatType.evaluate(entries), 'cone-like');
    }
});

test('host-only means STUN blocked; empty means unknown', () => {
    const {NatType} = fixture();
    assert.equal(NatType.evaluate([{type: 'host', protocol: 'udp'}]), 'stun-blocked');
    assert.equal(NatType.evaluate([{type: 'relay'}]), 'unknown');
    assert.equal(NatType.evaluate([]), 'unknown');
});

test('fromStats keeps only local candidates and their redacted fields', () => {
    const {NatType} = fixture();
    const stats = new Map([
        ['candidate-1', {type: 'local-candidate', candidateType: 'srflx', url: 'stun:a.test:3478', address: '203.0.113.10', port: 50001, relatedAddress: '10.0.0.2'}],
        ['pair-1', {type: 'candidate-pair', state: 'failed'}],
        ['candidate-2', {type: 'local-candidate', candidateType: 'host', address: '10.0.0.2', port: 5002}],
    ]);
    assert.deepEqual(plain(NatType.fromStats(stats)), [
        {type: 'srflx', url: 'stun:a.test:3478', address: '203.0.113.10', port: 50001},
        {type: 'host', address: '10.0.0.2', port: 5002},
    ]);
    assert.deepEqual(plain(NatType.fromStats(null)), []);
    assert.deepEqual(plain(NatType.fromStats({forEach: null})), []);
});

test('publish fires only when the type changes and only emits allowed values', () => {
    const {NatType, fired} = fixture();
    NatType.publish('unknown');
    assert.deepEqual(plain(fired), [], 'the default value is not re-announced');
    NatType.publish('nat4-like');
    NatType.publish('nat4-like');
    NatType.publish('cone-like');
    NatType.publish('stun-blocked');
    assert.deepEqual(plain(fired), [
        ['nat-type', {type: 'nat4-like'}],
        ['nat-type', {type: 'unknown'}],
        ['nat-type', {type: 'stun-blocked'}],
    ]);
    assert.ok(fired.every(([, detail]) => ['nat4-like', 'stun-blocked', 'unknown'].includes(detail.type)));
});
test('a failed RTC peer publishes one redacted failure event before disconnecting', () => {
    const fired = [];
    const context = createContext({
        console: {log() {}, warn() {}, error() {}},
        Events: {fire: (type, detail) => fired.push([type, detail])},
        RTCPeerConnection: class {},
        RTCIceCandidate: class {},
        window: {isRtcSupported: true},
    });
    runInContext(`${networkSource}\nglobalThis.RTCPeer = RTCPeer;`, context);
    const peer = Object.create(context.RTCPeer.prototype);
    Object.assign(peer, {
        _peerId: 'fixture-peer',
        _conn: {connectionState: 'failed'},
        _server: {_isConnected: () => true},
        _hasRelay: false,
        _natType: 'nat4-like',
        _onError: () => {},
    });
    peer._onConnectionStateChange();
    assert.deepEqual(plain(fired.map(([type]) => type)), ['peer-connection-failed', 'peer-disconnected']);
    assert.deepEqual(plain(fired[0][1]), {
        peerId: 'fixture-peer',
        natType: 'nat4-like',
        relay: false,
        signalingStable: true,
    });
    assert.equal(fired[1][1], 'fixture-peer');
});
