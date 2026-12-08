// Throwaway feasibility probe (not product code, not a CI test).
// Question: with several STUN servers in one RTCPeerConnection, what does Chromium's
// getStats() expose for server-reflexive candidates, and can identical mappings be counted?
// Local-only: loopback HTTP page, loopback UDP STUN responders, deny proxy, no external DNS.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createSocket } from 'node:dgram';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const chrome = process.env.BROWSER_BIN || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sockets = [];

// Minimal STUN Binding responder reporting a fixed XOR-MAPPED-ADDRESS, so the harness can
// emulate "same mapping" and "different mapping" without any real NAT or internet access.
function stunResponder(address, port) {
    const socket = createSocket('udp4');
    sockets.push(socket);
    socket.on('message', (message, remote) => {
        if (message.length < 20 || message.readUInt16BE(0) !== 0x0001 || message.readUInt32BE(4) !== 0x2112a442) return;
        const header = Buffer.alloc(20);
        header.writeUInt16BE(0x0101, 0);
        header.writeUInt16BE(12, 2);
        header.writeUInt32BE(0x2112a442, 4);
        message.copy(header, 8, 8, 20);
        const attribute = Buffer.alloc(12);
        attribute.writeUInt16BE(0x0020, 0);
        attribute.writeUInt16BE(8, 2);
        attribute.writeUInt8(0x01, 5);
        attribute.writeUInt16BE(port ^ 0x2112, 6);
        const octets = address.split('.').map(Number);
        const magic = [0x21, 0x12, 0xa4, 0x42];
        for (let i = 0; i < 4; i++) attribute[8 + i] = octets[i] ^ magic[i];
        socket.send(Buffer.concat([header, attribute]), remote.port, remote.address);
    });
    return socket;
}

async function listen(socket) {
    socket.bind(0, '127.0.0.1');
    await once(socket, 'listening');
    return socket.address().port;
}

const page = `<!doctype html><meta charset="utf-8"><title>probe</title><script>
window.__result = null;
(async () => {
  const pc = new RTCPeerConnection({iceServers: [{urls: window.__servers}]});
  pc.createDataChannel('probe');
  window.__candidateEvents = 0; window.__nullEvents = 0; window.__errorEvents = [];
  pc.onicecandidate = e => { window.__candidateEvents++; if (!e.candidate) window.__nullEvents++; else candidates.push(e.candidate.candidate); };
  pc.onicecandidateerror = e => { window.__errorEvents.push(String(e.errorText || e.errorCode).slice(0, 80)); };
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise(resolve => {
    const deadline = setTimeout(resolve, 8000);
    const done = () => { clearTimeout(deadline); resolve(); };
    if (pc.iceGatheringState === 'complete') done();
    pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') done(); };
  });
  const entries = [];
  const candidates = [];
  (await pc.getStats()).forEach(report => {
    if (report.type !== 'local-candidate') return;
    entries.push({type: report.candidateType, protocol: report.protocol, url: report.url,
      address: report.address, port: report.port, relatedAddress: report.relatedAddress,
      relatedPort: report.relatedPort});
  });
  pc.close();
  window.__result = {gatheringState: pc.iceGatheringState, entries, candidates, candidateEvents: window.__candidateEvents, nullEvents: window.__nullEvents, errorEvents: window.__errorEvents};
})();
</script>`;

const profile = await mkdtemp(join(tmpdir(), 'wispdrop-nat-stats-'));
const http = createServer((request, response) => {
    if (new URL(request.url, 'http://127.0.0.1').pathname !== '/') { response.writeHead(404); response.end(); return; }
    response.writeHead(200, {'content-type': 'text/html; charset=utf-8'});
    response.end(page);
});
http.listen(0, '127.0.0.1');
await once(http, 'listening');
const pagePort = http.address().port;
const deny = createServer(socket => socket.destroy());
deny.listen(0, '127.0.0.1');
await once(deny, 'listening');

const child = spawn(chrome, [
    '--headless', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-component-update', '--disable-sync',
    '--disable-crash-reporter', '--disable-quic', '--allow-loopback-in-peer-connection',
    ...(process.env.EXPLICIT_LOCAL_IPS === '1' ? ['--disable-features=WebRtcHideLocalIpsWithMdns'] : []),
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    `--proxy-server=http://127.0.0.1:${deny.address().port}`, 'about:blank',
], {stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true});
let output = '';
child.stdout.on('data', chunk => { output += chunk; });
child.stderr.on('data', chunk => { output += chunk; });
const closed = new Promise(resolve => child.once('close', resolve));

async function waitFor(description, probe, timeout = 20000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
        const value = await probe().catch(() => null);
        if (value) return value;
        await delay(75);
    }
    throw new Error(`Timed out waiting for ${description}\n${output.slice(-1500)}`);
}

const debuggerPort = await waitFor('DevTools port', async () =>
    (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0]);
const targets = await (await fetch(`http://127.0.0.1:${debuggerPort}/json/list`)).json();
const pageTarget = targets.find(target => target.type === 'page');
const socket = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let nextId = 0;
const pending = new Map();
socket.onmessage = event => {
    const reply = JSON.parse(event.data);
    const handler = pending.get(reply.id);
    if (!handler) return;
    pending.delete(reply.id);
    reply.error ? handler.reject(new Error(reply.error.message)) : handler.resolve(reply.result);
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, {resolve, reject});
    socket.send(JSON.stringify({id, method, params}));
});
const evaluate = async expression => {
    const reply = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
    if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.text);
    return reply.result.value;
};
await send('Page.enable');
await send('Runtime.enable');

const scenarios = {};
async function collect(name, servers) {
    await send('Page.addScriptToEvaluateOnNewDocument', {source: `window.__servers = ${JSON.stringify(servers)};`});
    await send('Page.navigate', {url: `http://127.0.0.1:${pagePort}/`});
    await waitFor('document', () => evaluate('document.readyState === "complete"'), 5000);
    const result = await waitFor('probe result', async () => {
        const value = await evaluate('window.__result');
        return value ? value : null;
    });
    const reflexive = result.entries.filter(entry => entry.type === 'srflx');
    scenarios[name] = {
        configuredServers: servers.length,
        srflxCount: reflexive.length,
        distinctMapped: [...new Set(reflexive.map(entry => `${entry.address}:${entry.port}`))],
        distinctLocalBases: [...new Set(reflexive.map(entry => `${entry.relatedAddress}:${entry.relatedPort}`))],
        srflx: reflexive,
        hostCount: result.entries.filter(entry => entry.type === 'host').length,
        candidateEvents: result.candidateEvents, nullEvents: result.nullEvents, errorEvents: result.errorEvents,
        candidatesCount: result.candidates.length, candidatesSample: result.candidates.slice(0, 3).map(line => line.slice(0, 160)),
        hostAddresses: result.entries.filter(entry => entry.type === 'host').map(entry => `${entry.protocol}:${entry.address}:${entry.port}`),
        srflxCandidates: result.candidates.filter(line => / srflx /.test(line)).map(line => {
            const parts = line.split(' ');
            return {address: parts[4], port: parts[5], raddr: parts[parts.indexOf('raddr') + 1], rport: parts[parts.indexOf('rport') + 1], raw: line.slice(0, 24)};
        }),
    };
}

try {
    const identicalA = await listen(stunResponder('203.0.113.10', 40001));
    const identicalB = await listen(stunResponder('203.0.113.10', 40001));
    const symmetricA = await listen(stunResponder('203.0.113.10', 50001));
    const symmetricB = await listen(stunResponder('203.0.113.20', 50002));
    const mixedA = await listen(stunResponder('203.0.113.10', 40001));
    const mixedB = await listen(stunResponder('203.0.113.10', 40001));
    const mixedC = await listen(stunResponder('203.0.113.10', 40002));
    const single = await listen(stunResponder('203.0.113.10', 60001));

    if (false) await collect('two-identical-mappings', [`stun:127.0.0.1:${identicalA}`, `stun:127.0.0.1:${identicalB}`]);
    await collect('two-different-mappings', [`stun:127.0.0.1:${symmetricA}`, `stun:127.0.0.1:${symmetricB}`]);
    if (false) await collect('three-two-identical-one-different', [`stun:127.0.0.1:${mixedA}`, `stun:127.0.0.1:${mixedB}`, `stun:127.0.0.1:${mixedC}`]);
    if (false) await collect('single-server', [`stun:127.0.0.1:${single}`]);
    console.log(JSON.stringify(scenarios, null, 2));
} finally {
    socket.close();
    child.kill();
    await closed.catch(() => {});
    await new Promise(resolve => http.close(resolve));
    await new Promise(resolve => deny.close(resolve));
    for (const udp of sockets) { try { udp.close(); } catch { /* already closed */ } }
    await rm(profile, {recursive: true, force: true, maxRetries: 10, retryDelay: 150});
}