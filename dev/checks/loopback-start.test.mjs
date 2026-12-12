import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, readFile, writeFile, rm, rmdir} from 'node:fs/promises';
import {createConnection, createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {WebSocket} from 'ws';

const cwd = fileURLToPath(new URL('../../', import.meta.url));

// A Host value that Node's HTTP client would refuse to send has to be written as
// raw bytes, so the server-side handling of a malformed Host stays covered.
function rawRequest(port, requestText) {
    return new Promise((resolve, reject) => {
        const socket = createConnection({host: '127.0.0.1', port}, () => socket.write(requestText));
        let data = '';
        const timer = setTimeout(() => { socket.destroy(); reject(new Error('raw HTTP probe timed out')); }, 2000);
        socket.on('data', chunk => { data += chunk.toString('latin1'); });
        socket.on('error', error => { clearTimeout(timer); reject(error); });
        socket.on('close', () => { clearTimeout(timer); resolve(data); });
    });
}

async function expectRtcConfig(t, path, rtcConfig) {
    // The synthetic WS client only inspects the payload; no ICE server is contacted.
    const probe = createServer();
    probe.listen(0, '127.0.0.1');
    await once(probe, 'listening');
    const {port} = probe.address();
    const released = once(probe, 'close');
    probe.close();
    await released;

    const child = spawn(process.execPath, ['server/index.js', '--localhost-only'], {
        cwd,
        env: {
            ...process.env, PORT: String(port), RTC_CONFIG: path, WS_FALLBACK: 'false',
            SIGNALING_SERVER: 'false', DEBUG_MODE: 'false', RATE_LIMIT: 'false', TRUST_PROXY: 'false',
            IPV6_LOCALIZE: 'false'
        },
        stdio: 'ignore'
    });
    const stopped = once(child, 'exit');
    t.after(async () => { if (child.exitCode === null && child.signalCode === null) child.kill(); await stopped; });

    const base = `http://127.0.0.1:${port}`;
    let config;
    for (let i = 0; i < 50; i++) {
        assert.equal(child.exitCode, null, 'application exited during startup');
        try {
            config = await fetch(`${base}/config`, {signal: AbortSignal.timeout(300)});
            break;
        } catch (_) {
            await delay(100);
        }
    }
    assert.equal(config?.status, 200);
    assert.equal((await config.json()).signalingServer, false);
    const page = await fetch(base, {signal: AbortSignal.timeout(2000)});
    assert.equal(page.status, 200);
    const pageHtml = await page.text();
    assert.match(pageHtml, /<title>WispDrop/);
    // The shell names this deployment, not the public default: canonical, og:url and the
    // JSON-LD url come from the same origin as the sitemap and robots.txt.
    assert.match(pageHtml, new RegExp(`<link rel="canonical" href="http:\\/\\/127\\.0\\.0\\.1:${port}\\/" \\/>`));
    assert.match(pageHtml, new RegExp(`<meta property="og:url" content="http:\\/\\/127\\.0\\.0\\.1:${port}\\/">`));
    assert.doesNotMatch(pageHtml, /wispdrop\.109601\.xyz/);
    const diagnostic = await fetch(`${base}/ice-probe.html`, {redirect: 'error', signal: AbortSignal.timeout(2000)});
    assert.equal(diagnostic.status, 200);
    assert.match(await diagnostic.text(), /<script src="scripts\/ice-probe\.js" defer><\/script>/);
    const sitemap = await fetch(`${base}/sitemap.xml`, {redirect: 'error', signal: AbortSignal.timeout(2000)});
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers.get('content-type') ?? '', /^application\/xml; charset=utf-8$/);
    const sitemapXml = await sitemap.text();
    assert.match(sitemapXml, new RegExp(`<loc>http:\\/\\/127\\.0\\.0\\.1:${port}\\/<\\/loc>`));
    assert.match(sitemapXml, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    // Crawlers only learn about the sitemap through robots.txt here, so the
    // advertised URL has to be reachable and absolute.
    const robots = await fetch(`${base}/robots.txt`, {redirect: 'error', signal: AbortSignal.timeout(2000)});
    assert.equal(robots.status, 200);
    assert.match(robots.headers.get('content-type') ?? '', /^text\/plain; charset=utf-8$/i);
    const robotsTxt = await robots.text();
    assert.match(robotsTxt, /^User-agent: \*$/m);
    assert.match(robotsTxt, /^Disallow:$/m);
    assert.match(robotsTxt, new RegExp(`^Sitemap: http:\\/\\/127\\.0\\.0\\.1:${port}\\/sitemap\\.xml$`, 'm'));

    // robots.txt decides whether the whole site may be crawled, so an unusable
    // Host must still get 200 and the policy lines: a 4xx/5xx answer would
    // change site-wide crawl semantics. Only the advertised sitemap is dropped.
    const badHostRobots = await rawRequest(port,
        'GET /robots.txt HTTP/1.1\r\nHost: bad host\r\nConnection: close\r\n\r\n');
    assert.match(badHostRobots, /^HTTP\/1\.1 200 /);
    const badHostBody = badHostRobots.split('\r\n\r\n').slice(1).join('\r\n\r\n');
    assert.match(badHostBody, /^User-agent: \*$/m);
    assert.match(badHostBody, /^Disallow:$/m);
    assert.doesNotMatch(badHostBody, /^Sitemap:/m);
    // The sitemap keeps its own stricter contract for the same request.
    const badHostSitemap = await rawRequest(port,
        'GET /sitemap.xml HTTP/1.1\r\nHost: bad host\r\nConnection: close\r\n\r\n');
    assert.match(badHostSitemap, /^HTTP\/1\.1 400 /);

    // A named deployment gets its own canonical, while an unusable Host still gets the
    // page with the file's default origin instead of an error.
    const namedHostPage = await rawRequest(port,
        'GET / HTTP/1.1\r\nHost: files.example.com\r\nConnection: close\r\n\r\n');
    assert.match(namedHostPage, /^HTTP\/1\.1 200 /);
    assert.match(namedHostPage, /<link rel="canonical" href="http:\/\/files\.example\.com\/" \/>/);
    assert.doesNotMatch(namedHostPage, /wispdrop\.109601\.xyz/);
    const badHostPage = await rawRequest(port,
        'GET / HTTP/1.1\r\nHost: bad host\r\nConnection: close\r\n\r\n');
    assert.match(badHostPage, /^HTTP\/1\.1 200 /);
    assert.match(badHostPage, /<link rel="canonical" href="https:\/\/wispdrop\.109601\.xyz\/" \/>/);

    await new Promise((resolve, reject) => {
        const socket = new WebSocket(`ws://127.0.0.1:${port}/server`);
        let configReceived = false;
        let pings = 0;
        const timer = setTimeout(() => { socket.terminate(); reject(new Error('WS startup timed out')); }, 4500);
        socket.on('error', error => { clearTimeout(timer); reject(error); });
        socket.on('close', () => { clearTimeout(timer); if (pings < 2) reject(new Error('WS closed early')); });
        socket.on('message', data => {
            try {
                const message = JSON.parse(data);
                if (message.type === 'ws-config') {
                    assert.deepEqual(message.wsConfig, {rtcConfig, wsFallback: false});
                    configReceived = true;
                }
                if (message.type === 'ping') {
                    socket.send(JSON.stringify({type: 'pong'}));
                    if (++pings === 2) {
                        assert.equal(configReceived, true);
                        clearTimeout(timer);
                        socket.close();
                        resolve();
                    }
                }
            } catch (error) {
                clearTimeout(timer);
                socket.terminate();
                reject(error);
            }
        });
    });
}

test('product entry serves a local RTC_CONFIG file and keeps WS heartbeats', {timeout: 15000}, async t => {
    const temp = await mkdtemp(join(tmpdir(), 'wispdrop-loopback-'));
    const path = join(temp, 'rtc_config.json');
    const rtcConfig = {iceServers: [{urls: ['stun:primary.invalid:3478', 'stun:secondary.invalid:3478']}]};
    await writeFile(path, JSON.stringify(rtcConfig));
    t.after(async () => { await rm(path, {force: true}); await rmdir(temp); });
    await expectRtcConfig(t, path, rtcConfig);
});

test('product entry serves the shipped default RTC file verbatim with no WS fallback', {timeout: 15000}, async t => {
    const path = fileURLToPath(new URL('../../rtc_config.default.json', import.meta.url));
    const config = JSON.parse(await readFile(path, 'utf8'));
    await expectRtcConfig(t, path, config);
});

test('RTC_CONFIG=false retains the upstream Node default', {timeout: 15000}, t =>
    expectRtcConfig(t, 'false', {sdpSemantics: 'unified-plan', iceServers: [{urls: 'stun:stun.l.google.com:19302'}]}));
