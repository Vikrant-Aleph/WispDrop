(() => {
    'use strict';

    const CONFIG_DEADLINE_MS = 5000;
    const GATHER_DEADLINE_MS = 10000;
    const GATHERING = '正在采集';
    const byId = id => document.getElementById(id);
    const startButton = byId('start');
    const cancelButton = byId('cancel');
    const status = byId('status');
    const results = byId('results');
    const report = byId('report');
    const summary = byId('summary');
    const copyStatus = byId('copy-status');
    let activeRun = null;
    let summaryVersion = 0;

    function parseEndpoint(uri) {
        if (typeof uri !== 'string' || uri !== uri.trim()) return null;
        const match = /^stun:([a-z0-9.-]{1,253})(?::([0-9]{1,5}))?$/i.exec(uri);
        if (!match) return null;
        const [, host, port] = match;
        if (!host.replace(/\.$/, '').split('.').every(label =>
            /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) return null;
        if (port && (Number(port) === 0 || Number(port) > 65535)) return null;
        try {
            // Reject IP literals, including shortened, octal and hex IPv4 forms.
            const hostname = new URL(`http://${host}`).hostname;
            if (/^[\d.]+$/.test(hostname)) return null;
            return `stun:${hostname}${port ? `:${Number(port)}` : ''}`;
        } catch (_) {
            return null;
        }
    }

    function readEndpoints(servers) {
        const endpoints = [];
        let skipped = 0;
        for (const server of servers) {
            // Never pass through RTC config (including credentials, policy or a candidate pool).
            if (!server || typeof server !== 'object' || Object.keys(server).some(key => key !== 'urls')) {
                skipped++;
                continue;
            }
            const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
            if (!urls.length) skipped++;
            for (const url of urls) {
                const endpoint = parseEndpoint(url);
                if (endpoint) endpoints.push(endpoint);
                else skipped++;
            }
        }
        return {endpoints, skipped};
    }

    function closeSocket(run) {
        const socket = run.socket;
        if (!socket) return;
        run.socket = null;
        socket.onmessage = socket.onclose = socket.onerror = null;
        if (socket.readyState === WebSocket.OPEN) {
            try { socket.send('{"type":"disconnect"}'); } catch (_) { /* Still close locally. */ }
        }
        if (socket.readyState < WebSocket.CLOSING) socket.close();
    }

    function closeProbe(result) {
        const pc = result.pc;
        if (!pc) return;
        result.pc = null;
        pc.onicecandidate = pc.onicegatheringstatechange = null;
        pc.close(); // Also closes the local data channel.
    }

    function resultLine({url, state, index, counts: {host, srflx, relay}}) {
        return `端点 ${index + 1} · ${url} — ${state}；host=${host}，srflx=${srflx}，relay=${relay}`;
    }

    function finish(run, message, unfinishedState) {
        if (run !== activeRun) return;
        activeRun = null;
        clearTimeout(run.timer);
        closeSocket(run);
        for (const result of run.results) {
            if (result.state === GATHERING) result.state = unfinishedState;
            closeProbe(result);
            result.row.textContent = resultLine(result);
        }
        startButton.disabled = false;
        cancelButton.disabled = true;
        status.textContent = run.skipped ? `${message} 已跳过 ${run.skipped} 个不支持的配置项。` : message;
        summary.textContent = ['WispDrop ICE 诊断', status.textContent,
            ...run.results.map(result => result.row.textContent), byId('caveat').textContent].join('\n');
        report.hidden = false;
    }

    async function gather(run, result) {
        const pending = () => run === activeRun && result.state === GATHERING;
        const end = state => {
            if (!pending()) return;
            result.state = state;
            closeProbe(result);
            result.row.textContent = resultLine(result);
            if (run.results.every(item => item.state !== GATHERING)) finish(run, '诊断结束。');
        };
        const complete = () => end(result.counts.srflx ? '完成，观察到 srflx' : '完成，未观察到 srflx');
        try {
            const pc = result.pc = new RTCPeerConnection({iceServers: [{urls: result.url}]});
            pc.onicecandidate = ({candidate}) => {
                if (!pending()) return;
                if (!candidate) return complete();
                const {type} = candidate;
                if (type === 'host' || type === 'srflx' || type === 'relay') result.counts[type]++;
            };
            pc.onicegatheringstatechange = () => {
                if (pc.iceGatheringState === 'complete') complete();
            };
            pc.createDataChannel('ice-probe');
            const offer = await pc.createOffer();
            if (pending()) await pc.setLocalDescription(offer);
        } catch (_) {
            end('无法采集');
        }
    }

    function receiveConfig(run, socket, data) {
        if (run !== activeRun || socket !== run.socket || typeof data !== 'string') return;
        let message;
        try { message = JSON.parse(data); } catch (_) { return; }
        if (message?.type !== 'ws-config') return;

        closeSocket(run);
        clearTimeout(run.timer);
        const servers = message.wsConfig?.rtcConfig?.iceServers;
        if (!Array.isArray(servers)) return finish(run, '未收到有效的 ICE 配置。');
        const {endpoints, skipped} = readEndpoints(servers);
        run.skipped = skipped;
        if (!endpoints.length) return finish(run, '没有可诊断的 STUN 端点。');

        run.results = endpoints.map((url, index) => {
            const row = document.createElement('li');
            const result = {url, index, row, state: GATHERING, counts: {host: 0, srflx: 0, relay: 0}, pc: null};
            row.textContent = resultLine(result);
            results.appendChild(row);
            return result;
        });
        results.hidden = false;
        status.textContent = '正在采集 ICE 候选…';
        run.timer = setTimeout(() => finish(run, '诊断超时。', '超时（计数可能不完整）'), GATHER_DEADLINE_MS);
        // One isolated local gathering per configured URL, started together without waiting on peers.
        run.results.forEach(result => gather(run, result));
    }

    function start() {
        if (activeRun) return;
        const run = activeRun = {socket: null, results: [], skipped: 0, timer: undefined};
        summaryVersion++;
        startButton.disabled = true;
        cancelButton.disabled = false;
        status.textContent = '正在读取本站 ICE 配置…';
        results.textContent = '';
        results.hidden = true;
        summary.textContent = '';
        copyStatus.textContent = '';
        report.hidden = true;
        if (typeof WebSocket !== 'function' || typeof RTCPeerConnection !== 'function') {
            return finish(run, '当前浏览器不支持此诊断所需的 WebSocket 或 WebRTC。');
        }

        const failed = () => {
            if (run.socket) finish(run, '无法从本站信令连接读取 ICE 配置。');
        };
        try {
            const url = new URL('server', location.origin + location.pathname);
            url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
            const socket = run.socket = new WebSocket(url.href);
            socket.onmessage = ({data}) => receiveConfig(run, socket, data);
            socket.onerror = socket.onclose = failed;
            run.timer = setTimeout(() => finish(run, '等待本站 ICE 配置超时。'), CONFIG_DEADLINE_MS);
        } catch (_) {
            finish(run, '无法从本站信令连接读取 ICE 配置。');
        }
    }

    function cancel() {
        if (activeRun) finish(activeRun, '诊断已取消。', '已取消（计数可能不完整）');
    }

    startButton.addEventListener('click', start);
    cancelButton.addEventListener('click', cancel);
    window.addEventListener('pagehide', cancel);
    byId('copy').addEventListener('click', async () => {
        if (report.hidden) return;
        const version = summaryVersion;
        try {
            await navigator.clipboard.writeText(summary.textContent);
            if (version === summaryVersion) copyStatus.textContent = '已复制。';
        } catch (_) {
            if (version !== summaryVersion) return;
            summary.focus();
            summary.select();
            copyStatus.textContent = '请手动复制选中的摘要。';
        }
    });
})();
