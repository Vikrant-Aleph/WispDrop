// Temporary diagnostic: does requestAnimationFrame keep firing in this headless
// profile from DOMContentLoaded onwards? Deleted after the diagnosis.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const browser = process.env.BROWSER_BIN;
const profile = await mkdtemp(join(tmpdir(), 'rafprobe-'));
const child = spawn(browser, ['--headless', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
let port, path;
for (let i = 0; i < 100; i++) {
    try {
        const text = await readFile(join(profile, 'DevToolsActivePort'), 'utf8');
        [port, path] = text.split(/\r?\n/);
        if (Number(port)) break;
    } catch {}
    await delay(100);
}
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await once(ws, 'open');
let id = 0;
const pending = new Map();
ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise(r => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const evalIn = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.__t = { frames: 0, starts: 0, last: 0, log: [] };
        window.__t.t0 = performance.now();
        const tick = () => { window.__t.frames++; window.__t.last = performance.now();
            if (window.__t.frames < 400) requestAnimationFrame(tick); };
        document.addEventListener('DOMContentLoaded', () => { window.__t.starts++;
            window.__t.dcl = performance.now(); requestAnimationFrame(tick); }, { once: true });`,
});
await send('Page.navigate', { url: 'https://example.invalid/' });
await delay(3000);
console.log(JSON.stringify(await evalIn('window.__t')));

// Now the same after a data: page (no network) to isolate network stalls.
await send('Page.navigate', { url: 'data:text/html,<div>hi</div>' });
await delay(2000);
console.log('data-uri:', JSON.stringify(await evalIn('window.__t')));

ws.close();
child.kill();
await once(child, 'close').catch(() => {});
await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
