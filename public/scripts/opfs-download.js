// The Worker reports source EOF, not successful saving by the browser's download manager.
class OpfsDownload {
    static async start(output, name, signal, onRequest) {
        const workers = navigator.serviceWorker;
        const worker = workers?.controller;
        if (!worker || typeof MessageChannel !== 'function' || !output?.downloadSource) return 'unsupported';

        let source;
        try { source = await output.downloadSource(); }
        catch (_) { return 'unsupported'; }
        if (signal.aborted) return 'canceled';
        if (!source) return 'unsupported';
        if (workers.controller !== worker) return 'failed';
        const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
        const url = new URL(`__wispdrop_download/${token}`, worker.scriptURL).href;
        const channel = new MessageChannel();

        return new Promise(resolve => {
            let frame;
            let receivedReady = false;
            let receivedStart = false;
            let settled = false;
            let setupTimer;
            const finish = (result, notifyWorker = false) => {
                if (settled) return;
                settled = true;
                clearTimeout(setupTimer);
                if (notifyWorker) {
                    try { channel.port1.postMessage({type: 'cancel'}); }
                    catch (_) { /* A terminated worker already lost the registration. */ }
                }
                channel.port1.close();
                workers.removeEventListener('controllerchange', workerChanged);
                worker.removeEventListener('statechange', workerStateChanged);
                signal.removeEventListener('abort', cancel);
                frame?.remove();
                resolve(result);
            };
            const cancel = () => finish('canceled', true);
            const workerChanged = () => { if (workers.controller !== worker) finish('failed', true); };
            const workerStateChanged = () => { if (worker.state === 'redundant') finish('failed', true); };
            channel.port1.onmessageerror = () => finish('failed', true);
            channel.port1.onmessage = ({data}) => {
                if (settled) return;
                if (data?.type === 'ready' && !receivedReady) {
                    receivedReady = true;
                    clearTimeout(setupTimer);
                    try {
                        // An attachment navigation enters the native download manager. Do not
                        // use a download attribute here: some browsers bypass the SW for it.
                        frame = document.createElement('iframe');
                        frame.hidden = true;
                        frame.src = url;
                        document.body.appendChild(frame);
                        onRequest();
                    } catch (_) { finish('failed', true); }
                } else if (data?.type === 'started' && receivedReady) receivedStart = true;
                else if (data?.type === 'drained' && receivedStart) finish('drained');
                else if (data?.type === 'unsupported' && !receivedReady) finish('unsupported');
                else if (data?.type === 'failed') finish('failed');
            };
            workers.addEventListener('controllerchange', workerChanged);
            worker.addEventListener('statechange', workerStateChanged);
            signal.addEventListener('abort', cancel, {once: true});
            // Bound only the capability handshake (e.g. an old controlling worker).
            // Once a download starts, no time limit is used as a release signal.
            setupTimer = setTimeout(() => finish('unsupported', true), 5000);
            try {
                worker.postMessage({type: 'wispdrop-download', token, source, name,
                    size: output.file.size, lastModified: output.file.lastModified}, [channel.port2]);
            } catch (_) {
                channel.port2.close();
                finish('unsupported');
            }
        });
    }
}
