import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const networkSource = read('public/scripts/network.js');
const rtcConfig = JSON.parse(read('rtc_config.default.json'));
const urls = [
    'stun:stun.miwifi.com:3478',
    'stun:stun.chat.bilibili.com:3478',
    'stun:stun.cloudflare.com:3478',
    'stun:stun.l.google.com:19302',
];

function signalingFixture() {
    const listeners = new Map();
    const logs = [];
    const sent = [];
    const connections = [];
    const Events = {
        on(type, handler) { listeners.set(type, [...(listeners.get(type) ?? []), handler]); },
        fire(type, detail) { for (const handler of listeners.get(type) ?? []) handler({detail}); },
    };
    const log = (...values) => logs.push(values);
    class RTCPeerConnection {
        constructor(config) {
            this.config = config;
            this.signalingState = 'stable';
            connections.push(this);
        }
        createDataChannel() { return {}; }
        createOffer() { return Promise.resolve({type: 'offer', sdp: 'fixture'}); }
        setLocalDescription() { return Promise.resolve(); }
        close() { this.signalingState = 'closed'; }
    }
    const {server, manager} = runInNewContext(`${networkSource}\n(() => {
        const server = Object.create(ServerConnection.prototype);
        server._socket = socket;
        return {server, manager: new PeersManager(server)};
    })()`, {
        Events, RTCPeerConnection,
        RTCIceCandidate: class { constructor(init) { this.candidate = init.candidate; } },
        window: {isRtcSupported: true},
        BrowserTabsConnector: {peerIsSameBrowser: () => false},
        socket: {OPEN: 1, readyState: 1, send: msg => sent.push(JSON.parse(msg))},
        console: {log, error: log, warn: log},
        // This normal negotiation does not require any application-level STUN timer.
        setTimeout() { throw new Error('Unexpected timer in ICE configuration or negotiation'); },
    });
    const receive = message => server._onMessage(JSON.stringify(message));
    const configure = () => receive({type: 'ws-config', wsConfig: {rtcConfig, wsFallback: false}});
    const discover = () => receive({type: 'peers', roomType: 'ip', roomId: 'fixture-room', peers: [{id: 'test-peer', rtcSupported: true}]});
    return {server, manager, receive, configure, discover, logs, sent, connections};
}

const turn = () => new Promise(resolve => setImmediate(resolve));

test('the shipped default selects all four public STUN URLs with no credentials or fallback', () => {
    assert.deepEqual(rtcConfig, {iceServers: [{urls}]});
    const docker = read('Dockerfile');
    assert.match(docker, /^ENV RTC_CONFIG=\/home\/node\/app\/rtc_config\.default\.json\r?$/m);
    assert.match(docker, /^ENV WS_FALLBACK=false\r?$/m);
});

test('ws-config reaches the browser in full on first and recreated peer connections without rotation', async () => {
    const f = signalingFixture();
    f.configure();
    f.discover();
    await turn();
    assert.equal(f.connections.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(f.connections[0].config)), rtcConfig);

    // An existing closed connection is recreated by the normal peer refresh path.
    f.connections[0].close();
    f.configure();
    f.discover();
    await turn();
    assert.equal(f.connections.length, 2);
    assert.deepEqual(JSON.parse(JSON.stringify(f.connections[1].config)), rtcConfig);
    assert.equal(f.sent.filter(frame => frame.type === 'signal' && frame.sdp?.type === 'offer').length, 2);
});

test('ICE addresses and pairing data travel through the normal protocol without being printed by the app', async () => {
    const f = signalingFixture();
    f.configure();
    f.discover();
    await turn();
    const fixtureAddress = '203.0.113.55';
    const fixtureSecret = 'test-only-pairing-secret';
    const connection = f.connections[0];
    connection.addIceCandidate = candidate => Promise.reject(new Error(candidate.candidate));
    connection.onicecandidate({candidate: {candidate: `candidate: fixture ${fixtureAddress}`}});
    connection.onicecandidateerror({address: fixtureAddress, url: `stun:${fixtureAddress}`, errorText: fixtureSecret});
    f.server.send({type: 'room-secrets', roomSecrets: [fixtureSecret]});
    f.receive({type: 'unknown-test-frame', address: fixtureAddress, credential: fixtureSecret});
    f.receive({type: 'signal', sender: {id: 'test-peer'}, ice: {candidate: fixtureAddress}});
    await turn();
    assert.ok(JSON.stringify(f.sent).includes(fixtureAddress), 'normal signal data still sent');
    assert.ok(JSON.stringify(f.sent).includes(fixtureSecret), 'normal pairing data still sent');
    assert.doesNotMatch(JSON.stringify(f.logs), new RegExp(`${fixtureAddress.replaceAll('.', '\\.')}|${fixtureSecret}`));
    assert.deepEqual(f.logs.slice(-3), [
        ['RTC:', 'ICE candidate gathering error'],
        ['WS receive: unknown message type'],
        ['RTC:', 'Could not add the remote ICE candidate'],
    ]);
});
