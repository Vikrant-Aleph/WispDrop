import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const readScript = name => readFileSync(new URL(`../../public/scripts/${name}.js`, import.meta.url), 'utf8');

function observe() {
    const logs = [];
    const events = [];
    const listeners = new Map();
    return {
        logs, events,
        console: {log: (...args) => logs.push(args)},
        Events: {
            on(type, handler) { listeners.set(type, handler); },
            fire(type, detail) {
                events.push([type, detail]);
                listeners.get(type)?.({detail});
            },
        },
    };
}

test('tab broadcast still carries edited display names without printing its data', () => {
    const {logs, events, console, Events} = observe();
    const displayName = 'fixture-edited-display-name';
    const message = {type: 'self-display-name-changed', detail: displayName};
    let receive;
    const sent = [];
    const BroadcastChannel = class {
        addEventListener(type, handler) { assert.equal(type, 'message'); receive = handler; }
        postMessage(value) { sent.push(value); }
    };
    runInNewContext(`${readScript('browser-tabs-connector')}\nnew BrowserTabsConnector()`, {
        window: {BroadcastChannel}, BroadcastChannel, console, Events,
    });
    Events.fire('broadcast-send', message);
    assert.deepEqual(sent, [message]);
    receive({data: message});
    assert.deepEqual(events.at(-1), ['self-display-name-changed', displayName]);
    assert.ok(!JSON.stringify(logs).includes(displayName), 'broadcast data must not be logged');
});

test('RTC and signaling continue using peer IDs without printing them', () => {
    const {logs, events, console, Events} = observe();
    const peerId = 'fixture-private-peer-id';
    const {RTCPeer, PeersManager} = runInNewContext(`${readScript('network')}\n({RTCPeer, PeersManager})`, {console, Events});
    const rtc = Object.assign(Object.create(RTCPeer.prototype), {
        _peerId: peerId, _isCaller: false, getConnectionHash: () => 'fixture-hash',
    });
    const channel = {};
    rtc._onChannelOpened({channel});
    channel.onclose();
    assert.equal(events[0][0], 'peer-connected');
    assert.equal(events[0][1].peerId, peerId);
    assert.equal(events[0][1].connectionHash, 'fixture-hash');
    assert.deepEqual(events[1], ['peer-disconnected', peerId]);

    const disconnects = [];
    const manager = Object.assign(Object.create(PeersManager.prototype), {
        peers: {[peerId]: {rtcSupported: true}},
        _disconnectOrRemoveRoomTypeByPeerId: (...args) => disconnects.push(args),
    });
    manager._onPeerLeft({peerId, roomType: 'ip', disconnect: true});
    assert.deepEqual(disconnects, [[peerId, 'ip']]);
    assert.ok(!JSON.stringify(logs).includes(peerId), 'peer IDs must not be logged');
});
