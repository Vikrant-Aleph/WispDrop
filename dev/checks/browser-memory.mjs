import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { arch, cpus, platform, release, totalmem, version } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const roles = ['sender', 'receiver'];
const counters = ['workingSetBytes', 'privateWorkingSetBytes', 'privateCommitBytes'];
const heapFields = ['usedSize', 'totalSize', 'embedderHeapUsedSize', 'backingStorageSize'];
const source = 'Win32_PerfRawData_PerfProc_Process';
const errorText = error => error instanceof Error ? error.message : String(error);

// Keep one local PowerShell process so shell/CIM startup is not repeated for each sample.
// Only numeric fields are emitted, and only the two browser trees are written to disk.
function openWindowsSampler() {
    const script = `
$ErrorActionPreference = 'Stop'
while ([Console]::ReadLine() -eq 'sample') {
    try {
        $rows = Get-CimInstance ${source} -Property IDProcess,CreatingProcessID,ElapsedTime,WorkingSet,WorkingSetPrivate,PrivateBytes -OperationTimeoutSec 10
        $records = foreach ($p in $rows) {
            if ($p.IDProcess -gt 0) { "$($p.IDProcess),$($p.CreatingProcessID),$($p.ElapsedTime),$($p.WorkingSet),$($p.WorkingSetPrivate),$($p.PrivateBytes)" }
        }
        [Console]::WriteLine('OK ' + ($records -join ';'))
    } catch { [Console]::WriteLine('ERROR ' + ($_.Exception.Message -replace '[\\r\\n]+', ' ')) }
}`;
    const executable = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const child = spawn(executable, ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
        { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const output = createInterface({ input: child.stdout });
    let pending;
    let failure;
    let stderr = '';
    let closing = false;
    const fail = error => {
        failure ??= error;
        pending?.reject(failure);
    };
    const closed = new Promise(resolve => child.once('close', (code, signal) => {
        if (!closing) fail(new Error(`Windows memory sampler exited (${code ?? signal}): ${stderr.trim()}`));
        resolve();
    }));
    child.on('error', fail);
    child.stdin.on('error', fail);
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr = (stderr + chunk).slice(-1500); });
    output.on('line', line => pending?.resolve(line));

    return {
        async read() {
            if (failure) throw failure;
            assert(!pending && !closing, 'Memory sampler must have one active query at most');
            let timer;
            try {
                const line = await new Promise((resolve, reject) => {
                    pending = { resolve, reject };
                    timer = setTimeout(() => {
                        fail(new Error('Windows memory sampler timed out'));
                        child.kill();
                    }, 20_000);
                    child.stdin.write('sample\n');
                });
                assert(line.startsWith('OK '), `${source}: ${line}`);
                return line.slice(3).split(';').map(record => {
                    const [pid, parentPid, startCounter, ...values] = record.split(',');
                    assert(/^\d+$/.test(startCounter) && values.length === counters.length && values.every(value => /^\d+$/.test(value)),
                        `Malformed ${source} counter record`);
                    return { pid: Number(pid), parentPid: Number(parentPid), startCounter,
                        ...Object.fromEntries(counters.map((key, index) => [key, Number(values[index])])) };
                });
            } finally {
                clearTimeout(timer);
                pending = undefined;
            }
        },
        async close() {
            closing = true;
            output.close();
            child.stdin.end();
            const timer = setTimeout(() => child.kill(), 2000);
            try { await closed; } finally { clearTimeout(timer); }
        },
    };
}

function browserTrees(rows, browsers) {
    const byPid = new Map(rows.map(row => [row.pid, row]));
    const children = new Map();
    for (const row of rows) {
        const parent = byPid.get(row.parentPid);
        // A reused parent PID with a later start cannot be this process's parent.
        if (!parent || row.pid === parent.pid || BigInt(row.startCounter) < BigInt(parent.startCounter)) continue;
        if (!children.has(parent.pid)) children.set(parent.pid, []);
        children.get(parent.pid).push(row);
    }
    const claimed = new Set();
    return Object.fromEntries(browsers.map(browser => {
        const root = byPid.get(browser.pid);
        if (root?.startCounter !== browser.startCounter) return [browser.role, { error: 'Original browser root not found' }];
        const processes = [root];
        for (const row of processes) {
            assert(!claimed.has(row.pid), `Browser trees overlap or contain a cycle at PID ${row.pid}`);
            claimed.add(row.pid);
            processes.push(...children.get(row.pid) ?? []);
        }
        processes.sort((a, b) => a.pid - b.pid);
        return [browser.role, { processes,
            sums: Object.fromEntries(counters.map(key => [key, processes.reduce((sum, row) => sum + row[key], 0)])) }];
    }));
}

function summarize(samples, role) {
    const reading = (row, area, key) => row?.[role]?.[area]?.[key] ?? null;
    const summarizeCounter = (area, key) => {
        let peak;
        for (const row of samples) {
            const value = reading(row, area, key);
            if (value !== null && (!peak || value > peak.valueBytes)) {
                peak = { valueBytes: value, sample: row.index, elapsedMs: row.elapsedMs, phase: row.phase };
            }
        }
        return { baselineBytes: reading(samples[0], area, key), sampledPeak: peak ?? null,
            endBytes: reading(samples.at(-1), area, key) };
    };
    return { ...Object.fromEntries(counters.map(key => [key, summarizeCounter('sums', key)])),
        cdpHeap: Object.fromEntries(heapFields.map(key => [key, summarizeCounter('cdpHeap', key)])) };
}

function cadence(samples) {
    const periodic = samples.filter(row => row.kind === 'periodic');
    const gaps = periodic.slice(1).map((row, index) => row.elapsedMs - periodic[index].elapsedMs).sort((a, b) => a - b);
    const durations = samples.map(row => row.osFinishedMs - row.elapsedMs).sort((a, b) => a - b);
    const stats = numbers => numbers.length ? {
        min: Math.round(numbers[0]), median: Math.round((numbers[Math.floor((numbers.length - 1) / 2)] + numbers[Math.floor(numbers.length / 2)]) / 2),
        max: Math.round(numbers.at(-1)),
    } : null;
    return { periodicSamples: periodic.length, periodicGapMs: stats(gaps), osQueryMs: stats(durations), elapsedMs: samples.at(-1).elapsedMs };
}

function indent(text, spaces) {
    return text.split('\n').map(line => ' '.repeat(spaces) + line).join('\n');
}

// Keep individual snapshots on one row without losing raw per-process values.
function formatRun({ samples, ...header }) {
    return `${JSON.stringify(header, null, 2).slice(0, -2)},\n  "samples": [\n${samples.map(row => `    ${JSON.stringify(row)}`).join(',\n')}\n  ]\n}`;
}

async function writeEvidence(path, json) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, `${json}\n`, { flag: 'wx' });
}

export function createBrowserMemoryMonitor({ outputPath, sampleIntervalMs = 500, getPhase = () => null } = {}) {
    assert(platform() === 'win32', 'Browser memory sampling currently requires Windows (local CIM performance counters)');
    assert(typeof outputPath === 'string' && outputPath.length > 0, 'A browser memory evidence output path is required');
    assert(Number.isInteger(sampleIntervalMs) && sampleIntervalMs > 0, 'Expected positive sample interval in milliseconds');
    const browsers = [];
    const samples = [];
    const marks = [];
    let sampler, epoch, startedAt, timer, active, nextDue;
    let stopping = false;
    const timestamp = () => Math.round((performance.now() - epoch) * 1000) / 1000;
    const probe = async query => {
        const elapsedMs = timestamp();
        try { return { elapsedMs, value: await query(), finishedMs: timestamp() }; }
        catch (error) { return { elapsedMs, error: errorText(error), finishedMs: timestamp() }; }
    };

    async function capture(kind) {
        const phase = getPhase();
        const elapsedMs = timestamp();
        const [osData, pageData] = await Promise.all([
            probe(async () => browserTrees(await sampler.read(), browsers)),
            Promise.all(browsers.map(async ({ session, sampleProgress }) => Promise.all([
                probe(() => session.send('Runtime.getHeapUsage')),
                sampleProgress && probe(sampleProgress),
            ]))),
        ]);
        const row = { index: samples.length, elapsedMs, kind, phase, phaseAtFinish: getPhase(),
            osFinishedMs: osData.finishedMs, ...(osData.error && { osError: osData.error }) };
        for (let i = 0; i < browsers.length; i++) {
            const { role } = browsers[i];
            const [heap, progress] = pageData[i];
            row[role] = { ...osData.value?.[role], cdpHeap: heap.value ?? null,
                cdpHeapMs: [heap.elapsedMs, heap.finishedMs], ...(heap.error && { cdpHeapError: heap.error }),
                ...(progress && { progress: progress.value ?? null, progressMs: [progress.elapsedMs, progress.finishedMs] }),
                ...(progress?.error && { progressError: progress.error }) };
        }
        samples.push(row);
    }

    function schedule() {
        if (stopping) return;
        timer = setTimeout(() => {
            active = capture('periodic').finally(() => {
                active = undefined;
                // No overlapping snapshots or catch-up burst after a slow query.
                do { nextDue += sampleIntervalMs; } while (nextDue <= performance.now());
                schedule();
            });
        }, Math.max(0, nextDue - performance.now()));
    }

    return {
        registerBrowser({ role, pid, browserVersion, session, sampleProgress }) {
            assert(!sampler && roles.includes(role) && !browsers.some(browser => browser.role === role || browser.pid === pid),
                'Register distinct sender and receiver browser roots before sampling');
            assert(Number.isInteger(pid) && pid > 0 && browserVersion && typeof session?.send === 'function',
                'Expected launched browser PID, CDP Browser.getVersion product, and page CDP session');
            browsers.push({ role, pid, browserVersion, session, sampleProgress });
        },
        async start() {
            assert(!sampler && browsers.length === roles.length, 'Expected two registered browser roots and a single run');
            sampler = openWindowsSampler();
            try {
                const warm = await sampler.read();
                for (const browser of browsers) {
                    browser.startCounter = warm.find(row => row.pid === browser.pid)?.startCounter;
                    assert(browser.startCounter, `${browser.role}: spawned browser PID not found in Windows counters`);
                }
                const scope = browserTrees(warm, browsers);
                for (const role of roles) assert(scope[role].processes?.length > 1, `${role}: expected a multiprocess browser tree`);
                startedAt = new Date().toISOString();
                epoch = performance.now();
                await capture('baseline');
                nextDue = performance.now() + sampleIntervalMs;
                schedule();
            } catch (error) {
                epoch = undefined;
                await sampler.close();
                throw error;
            }
        },
        mark(label, data = {}) {
            assert(epoch !== undefined && !stopping, 'Can only add milestones during an active run');
            marks.push({ elapsedMs: timestamp(), phase: getPhase(), label, data });
        },
        async stop(result) {
            if (epoch === undefined || stopping) return;
            stopping = true;
            clearTimeout(timer);
            try {
                await active;
                await capture('end');
            } finally {
                await sampler.close();
            }
            const missingOsSamples = samples.filter(row => roles.some(role => !row[role].sums)).map(row => row.index);
            const missingCdpHeapSamples = Object.fromEntries(roles.map(role =>
                [role, samples.filter(row => !row[role].cdpHeap).map(row => row.index)]));
            const report = {
                format: 'wispdrop-browser-memory-v1', startedAt,
                environment: { os: version(), osRelease: release(), platform: platform(), arch: arch(),
                    logicalCpuCount: cpus().length, cpuModel: cpus()[0]?.model, physicalMemoryBytes: totalmem(), node: process.version },
                methodology: {
                    targetIntervalMs: sampleIntervalMs, source: `Windows CIM ${source}`,
                    scope: 'Two separately spawned Chromium roots with fresh profiles and their live descendants, identified by PID/parent PID and checked against process start counters (ElapsedTime raw). Includes browser, renderer, service and worker hosting processes that remain under each root. Excludes Node/server, sampler, other browser instances and system-wide filesystem cache. Detached processes are not attributed.',
                    primaryMetric: 'privateWorkingSetBytes: resident non-shareable pages summed over each tree (not private commit).',
                    otherOsMetrics: 'workingSetBytes is resident memory including shareable pages; shared pages may be counted in multiple processes. privateCommitBytes is PrivateBytes, not resident memory.',
                    cdp: 'Runtime.getHeapUsage on each role\'s page target, without forced GC. Page isolate only; the receiver isolate may change on reload. Not worker heaps, all native buffers, or process memory. Optional fields are browser-version dependent.',
                    timing: 'Monotonic ms from start of baseline capture after warmup; OS observation is inside [elapsedMs, osFinishedMs], independent of CDP and progress intervals. Periodic samples skip missed slots. Peaks are maximum observed samples, not continuous maxima.',
                },
                browsers: browsers.map(({ role, pid, startCounter, browserVersion }) => ({ role, pid, startCounter, browserVersion })),
                result, quality: { missingOsSamples, missingCdpHeapSamples }, actualCadence: cadence(samples),
                summary: Object.fromEntries(roles.map(role => [role, summarize(samples, role)])), marks, samples,
            };
            await writeEvidence(outputPath, formatRun(report));
            if (result?.passed) {
                assert.deepEqual(missingOsSamples, [], 'Missing browser tree OS counter data; see evidence quality');
                for (const role of roles) {
                    assert(samples[0][role].cdpHeap && samples.at(-1)[role].cdpHeap, `${role}: missing baseline or end CDP heap`);
                }
            }
            return report;
        },
    };
}

function describeTransfer(run) {
    const elapsed = label => {
        const matches = run.marks.filter(mark => mark.label === label);
        assert.equal(matches.length, 1, `Expected exactly one ${label} milestone`);
        return matches[0].elapsedMs;
    };
    const midpoint = elapsed('durable-midpoint');
    const reloaded = elapsed('reloaded-checkpoint');
    const verified = elapsed('verified-download');
    const cleanup = elapsed('lease-cleanup-complete');
    assert(0 < midpoint && midpoint < reloaded && reloaded < verified && verified < cleanup);
    const fixtureBytes = run.result.fixtureBytes;
    const firstBytes = run.marks.find(mark => mark.label === 'durable-midpoint').data.rtcBytesSent;
    const { acceptedOffset, rtcTailBytes } = run.marks.find(mark => mark.label === 'verified-download').data;
    assert.equal(acceptedOffset + rtcTailBytes, fixtureBytes);
    const inWindow = (start, end) => run.samples.filter(row => row.kind === 'periodic' && row.elapsedMs >= start && row.osFinishedMs <= end);
    const inFlight = (start, end, prefixBytes, tailBytes) => {
        const window = inWindow(start, end);
        const progress = (role, key, min, max) => window.flatMap(row => {
            const value = row[role].progress?.[key];
            return value > min && value < max ? [row.index] : [];
        });
        return { periodicSamples: window.length,
            senderIntermediateProgressSampleIndices: progress('sender', 'rtcBytesSentThisAttempt', 0, tailBytes),
            receiverIntermediateProgressSampleIndices: progress('receiver', 'receiverBytesIncludingPrefix', prefixBytes, prefixBytes + tailBytes) };
    };
    const firstAttempt = inFlight(0, midpoint, 0, firstBytes);
    const resumedAttempt = inFlight(reloaded, verified, acceptedOffset, rtcTailBytes);
    assert(firstAttempt.senderIntermediateProgressSampleIndices.length && resumedAttempt.senderIntermediateProgressSampleIndices.length,
        'No in-flight progress samples on one or both attempts; repeat rather than infer an unobserved curve');
    const transferWindow = [run.samples[0], ...inWindow(0, verified)];
    const metrics = Object.fromEntries(roles.map(role => {
        const measured = summarize(transferWindow, role);
        return [role, Object.fromEntries([...counters.map(key => [key, measured[key]]), ['cdpUsedSize', measured.cdpHeap.usedSize]]
            .map(([key, value]) => [key, { ...value, endBytes: key === 'cdpUsedSize' ? run.summary[role].cdpHeap.usedSize.endBytes
                : run.summary[role][key].endBytes, peakMinusBaselineBytes: value.sampledPeak.valueBytes - value.baselineBytes }]))];
    }));
    return { fixtureBytes, firstAttempt, resumedAttempt, verifiedDownloadMs: verified, cleanupCompleteMs: cleanup, metrics };
}

async function compareRuns(smallerPath, largerPath, outputPath) {
    const runs = await Promise.all([smallerPath, largerPath].map(async path => JSON.parse(await readFile(path, 'utf8'))));
    for (const run of runs) {
        assert(run.format === 'wispdrop-browser-memory-v1' && run.result.passed, 'Compare two successful raw memory runs');
        assert.equal(run.quality.missingOsSamples.length, 0, 'Compare only complete process counter traces');
    }
    const [smaller, larger] = runs;
    assert(smaller.result.fixtureBytes < larger.result.fixtureBytes && larger.result.fixtureBytes >= 500_000_000,
        'Pass the smaller OPFS control first and a 500 MB or larger run second');
    assert.deepEqual(smaller.environment, larger.environment, 'Compare runs on the same OS, device class and Node version');
    assert.deepEqual(smaller.methodology, larger.methodology, 'Compare runs with the same sampling methodology');
    assert.deepEqual(smaller.browsers.map(({ role, browserVersion }) => ({ role, browserVersion })),
        larger.browsers.map(({ role, browserVersion }) => ({ role, browserVersion })), 'Compare matching browsers');
    const metadata = {
        format: 'wispdrop-browser-memory-comparison-v1',
        fixtureSizeRatio: larger.result.fixtureBytes / smaller.result.fixtureBytes,
        interpretation: {
            window: 'Active-window peak is the maximum of the forced baseline and periodic OS observation intervals wholly before verified-download; end is the forced sample after the OPFS lease cleanup. Each raw run also reports the all-samples peak.',
            progress: 'Sender bytes are actual RTC binary payload sent in the current attempt (reset on retry); receiver progress is the application receive-state total including an accepted prefix, not a durability counter. IndexedDB/OPFS durability is established independently at marked milestones.',
            limits: 'Compare observed private resident peak minus baseline at the two fixture sizes alongside in-flight progress and page heap. Two runs support an observation in this scenario, not an asymptotic guarantee or a performance threshold. Sampling can miss short spikes; do not apply a renderer-only target to a whole tree. Browser background work, OS memory pressure and file-backed mappings can shift resident values.',
        },
        comparison: runs.map(describeTransfer),
    };
    const json = `${JSON.stringify(metadata, null, 2).slice(0, -2)},\n  "runs": [\n${runs.map(run => indent(formatRun(run), 4)).join(',\n')}\n  ]\n}`;
    await writeEvidence(outputPath, json);
}

// Combine the two unchanged raw reports after separate --resume --memory loopback runs.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const [action, smallerPath, largerPath, outputPath, ...extra] = process.argv.slice(2);
    assert(action === '--compare' && smallerPath && largerPath && outputPath && !extra.length,
        'Usage: node dev/checks/browser-memory.mjs --compare <smaller.json> <larger.json> <comparison.json>');
    await compareRuns(smallerPath, largerPath, outputPath);
}
