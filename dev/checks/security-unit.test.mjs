import assert from 'node:assert/strict';
import test from 'node:test';

import {getClientIp, getRateLimitKey} from '../../server/client-ip.js';
import {isValidPairKey, isValidPublicRoomId, isValidRoomSecret, isValidRoomType, randomizer} from '../../server/helper.js';
import {AttemptLimiter} from '../../server/rate-limiter.js';
import PairKeyStore from '../../server/pair-key-store.js';
import RoomRegistry from '../../server/room-registry.js';

const request = (remoteAddress, headers = {}) => ({socket: {remoteAddress}, headers});

test('trusted source ignores forwarded headers unless proxy hops are configured', () => {
    const forwarded = request('::ffff:203.0.113.9', {
        'x-forwarded-for': '198.51.100.1',
        'cf-connecting-ip': '198.51.100.2',
    });
    assert.equal(getClientIp(forwarded, 0), '203.0.113.9');
    assert.equal(getClientIp(forwarded), '203.0.113.9');
    assert.equal(getClientIp(forwarded, 1), '198.51.100.1');
});

test('trusted source takes the proxy-written rightmost hop and rejects forged or malformed hops', () => {
    assert.equal(getClientIp(request('127.0.0.1', {'x-forwarded-for': '192.0.2.7'}), 1), '192.0.2.7');
    // Client-supplied left values must not become the identity when the proxy appends.
    assert.equal(getClientIp(request('127.0.0.1', {'x-forwarded-for': '192.0.2.99, 198.51.100.7'}), 1),
        '198.51.100.7');
    assert.equal(getClientIp(request('127.0.0.1', {'x-forwarded-for': '192.0.2.99, 198.51.100.7, 10.0.0.2'}), 2),
        '198.51.100.7');
    // Not enough hops, private or invalid values, and header arrays.
    assert.equal(getClientIp(request('127.0.0.1', {'x-forwarded-for': '198.51.100.7'}), 2), '127.0.0.1');
    assert.equal(getClientIp(request('127.0.0.1', {'x-forwarded-for': '198.51.100.7:443'}), 1), '127.0.0.1');
    assert.equal(getClientIp(request('127.0.0.1', {'x-forwarded-for': 'not-an-ip'}), 1), '127.0.0.1');
    assert.equal(getClientIp(request('127.0.0.1', {'x-forwarded-for': ['198.51.100.7']}), 1), '198.51.100.7');
    assert.equal(getClientIp(request('::1', {'x-forwarded-for': '[2001:db8::7]'}), 1), '2001:db8::7');
    assert.equal(getClientIp(request('::ffff:203.0.113.9')), '203.0.113.9');
    // N must match the actual proxy chain. Overestimating an append-style
    // chain selects a client-supplied left value; this is a deployment error,
    // not a supported trust configuration.
    assert.equal(getClientIp(request('127.0.0.1', {'x-forwarded-for': '192.0.2.99, 198.51.100.7'}), 2), '192.0.2.99');
});

test('rate-limit keys keep IPv4 and aggregate IPv6 sources to /64', () => {
    assert.equal(getRateLimitKey('203.0.113.9'), '203.0.113.9');
    assert.equal(getRateLimitKey('::ffff:203.0.113.9'), '203.0.113.9');
    assert.equal(getRateLimitKey('2001:db8:1:2:aaaa::1'), '2001:0db8:0001:0002::/64');
    assert.equal(getRateLimitKey('2001:0db8:0001:0002:bbbb:cccc:dddd:eeee'), '2001:0db8:0001:0002::/64');
    assert.equal(getRateLimitKey('2001:db8:1:2::192.0.2.1'), '2001:0db8:0001:0002::/64');
    assert.notEqual(getRateLimitKey('2001:db8:1:3::1'), getRateLimitKey('2001:db8:1:2::1'));
    assert.equal(getRateLimitKey('not-an-ip'), 'not-an-ip');
});

test('IPv4-mapped IPv6 text is normalized without breaking other IPv6', () => {
    assert.equal(getClientIp(request('::ffff:192.0.2.1')), '192.0.2.1');
    assert.equal(getClientIp(request('::ffff:c000:201')), '192.0.2.1');
    assert.equal(getClientIp(request('0:0:0:0:0:ffff:c000:201')), '192.0.2.1');
    assert.equal(getClientIp(request('::ffff:7f00:1')), '127.0.0.1');
    assert.equal(getClientIp(request('::ffff:2001:db8:1:2')), '::ffff:2001:db8:1:2');
    assert.equal(getClientIp(request('fe80::1%eth0')), 'fe80::1%eth0');
    assert.equal(getRateLimitKey('::ffff:c000:201'), '192.0.2.1');
});

test('room, secret and pair identifiers are validated by exact format', () => {
    const generatedSecret = randomizer.getRandomString(256);
    assert.equal(generatedSecret.length, 256);
    assert.ok(isValidRoomSecret(generatedSecret));
    assert.ok(isValidRoomSecret(randomizer.getRandomString(64)));
    assert.ok(!isValidRoomSecret(randomizer.getRandomString(63)));
    assert.ok(!isValidRoomSecret(randomizer.getRandomString(257)));
    assert.ok(!isValidRoomSecret('__proto__'));
    assert.ok(!isValidRoomSecret('a'.repeat(63) + ' '));
    assert.ok(!isValidRoomSecret(42));

    assert.ok(isValidPublicRoomId('abcde'));
    assert.ok(!isValidPublicRoomId('ABCDE'));
    assert.ok(!isValidPublicRoomId('abcd'));
    assert.ok(!isValidPublicRoomId('abcdef'));
    assert.ok(!isValidPublicRoomId('__proto__'));
    assert.ok(!isValidPublicRoomId(12345));

    assert.ok(isValidPairKey('012345'));
    assert.ok(!isValidPairKey('12345'));
    assert.ok(!isValidPairKey('1234567'));
    assert.ok(!isValidPairKey('abcdef'));
    assert.ok(!isValidPairKey(123456));

    assert.ok(isValidRoomType('ip'));
    assert.ok(isValidRoomType('secret'));
    assert.ok(isValidRoomType('public-id'));
    assert.ok(!isValidRoomType('constructor'));
});

test('attempt limiter shares a fixed window per key and stays bounded', () => {
    const limiter = new AttemptLimiter({limit: 2, windowMs: 1000, maxKeys: 2});
    assert.deepEqual(limiter.take('source-a', 0), {allowed: true, retryAfterMs: 0});
    assert.deepEqual(limiter.take('source-a', 10), {allowed: true, retryAfterMs: 0});
    assert.deepEqual(limiter.take('source-a', 20), {allowed: false, retryAfterMs: 980});
    assert.equal(limiter.take('source-b', 20).allowed, true);
    assert.equal(limiter.take('source-c', 20).allowed, true);
    assert.ok(limiter.size <= 2);
    assert.equal(limiter.take('source-a', 1000).allowed, true);
});

test('pair keys are single-use, expire, clear creator state and respect the pending cap', () => {
    let clock = 1000;
    const store = new PairKeyStore({ttlMs: 100, maxPending: 1, now: () => clock});
    const creator = {pairKey: null};
    const secret = 's'.repeat(64);

    assert.ok(store.create('012345', secret, creator));
    assert.equal(creator.pairKey, '012345');
    assert.equal(store.create('012345', secret, creator), false);
    assert.equal(store.create('654321', secret, creator), false);

    clock += 99;
    assert.equal(store.get('012345').roomSecret, secret);
    clock += 1;
    assert.equal(store.get('012345'), null);
    assert.equal(creator.pairKey, null);
    assert.equal(store.size, 0);

    creator.pairKey = null;
    assert.ok(store.create('000001', secret, creator));
    const consumed = store.consume('000001');
    assert.equal(consumed.roomSecret, secret);
    assert.equal(creator.pairKey, null);
    assert.equal(store.consume('000001'), null);

    assert.ok(store.create('000002', secret, creator));
    assert.equal(store.remove('000002').roomSecret, secret);
    assert.equal(creator.pairKey, null);
});

test('pair key expiration is collectable without leaving the entry behind', () => {
    let clock = 0;
    const store = new PairKeyStore({ttlMs: 50, now: () => clock});
    const creator = {pairKey: null};
    store.create('123456', 'x'.repeat(64), creator);
    clock = 50;
    const expired = store.prune();
    assert.equal(expired.length, 1);
    assert.equal(expired[0].pairKey, '123456');
    assert.equal(creator.pairKey, null);
    assert.equal(store.size, 0);
});

test('pair key store can count pending keys for a source', () => {
    const store = new PairKeyStore({maxPending: 10});
    const first = {pairKey: null, rateLimitKey: '2001:0db8:0001:0002::/64'};
    const second = {pairKey: null, rateLimitKey: '198.51.100.7'};
    store.create('000001', 'x'.repeat(64), first);
    store.create('000002', 'y'.repeat(64), second);
    assert.equal(store.countFor(entry => entry.creator.rateLimitKey === first.rateLimitKey), 1);
    assert.equal(store.countFor(entry => entry.creator.rateLimitKey === second.rateLimitKey), 1);
    assert.equal(store.countFor(() => false), 0);
});

test('room registry separates room types and cannot reach inherited properties', () => {
    const registry = new RoomRegistry();
    const publicPeer = {id: 'peer-a'};
    const secretPeer = {id: 'peer-b'};

    assert.ok(registry.add('public-id', '__proto__', publicPeer));
    assert.equal(registry.getPeer('public-id', '__proto__', 'peer-a'), publicPeer);
    assert.equal(({}).peerA, undefined);
    assert.equal(Object.getPrototypeOf({}), Object.prototype);
    assert.equal(registry.getPeer('public-id', 'constructor', 'peer-a'), undefined);

    assert.ok(registry.add('secret', '__proto__', secretPeer));
    assert.equal(registry.getPeer('secret', '__proto__', 'peer-b'), secretPeer);
    assert.equal(registry.getPeer('public-id', '__proto__', 'peer-b'), undefined);
    assert.ok(registry.isMember('public-id', '__proto__', publicPeer));
    assert.ok(!registry.isMember('public-id', '__proto__', {id: 'peer-a'}));

    assert.ok(registry.delete('public-id', '__proto__', 'peer-a'));
    assert.equal(registry.get('public-id', '__proto__'), undefined);
    assert.ok(registry.get('secret', '__proto__'));
    assert.ok(registry.delete('secret', '__proto__', 'peer-b'));
    assert.equal(registry.get('secret', '__proto__'), undefined);
    assert.ok(!registry.add('public-id', '', publicPeer));
});