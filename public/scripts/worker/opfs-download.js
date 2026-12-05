// A capability serves one immutable OPFS snapshot. Only the page/janitor may delete the entry.
const opfsDownload = (() => {
    const scope = new URL(self.registration.scope);
    const scopePath = scope.pathname.endsWith('/') ? scope.pathname : `${scope.pathname}/`;
    const endpoint = `${scopePath}__wispdrop_download`;
    const tokenPattern = /^[0-9a-f]{32}$/;
    const tempDir = '.wispdrop-transfer-tmp-v1';
    const resumeDir = '.wispdrop-transfer-resume-v1';
    const chunkSize = 64 * 1024;
    const registrationLifetime = 20_000;
    const maxRegistrations = 16;
    const registrations = new Map();
    const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

    function deferred() {
        let resolve;
        const promise = new Promise(accept => { resolve = accept; });
        return { promise, resolve };
    }

    function lockName(source) {
        if (typeof source?.entry !== 'string') return;
        if (source.directory === tempDir && /^locked-[0-9]{13}-[0-9a-f]{32}\.tmp$/.test(source.entry)) {
            return `wispdrop:${tempDir}:${source.entry}`;
        }
        if (source.directory === resumeDir && /^[0-9a-f]{64}\.part$/.test(source.entry)) {
            return `wispdrop:${resumeDir}:${source.entry.slice(0, -5)}`;
        }
    }

    function scopedWindow(client) {
        if (client?.type !== 'window' || typeof client.id !== 'string' || !client.id) return false;
        try {
            const url = new URL(client.url);
            return url.origin === scope.origin && url.pathname.startsWith(scopePath);
        } catch {
            return false;
        }
    }

    function attachment(name) {
        // The legacy parameter is ASCII only; filename* preserves valid Unicode.
        const safe = name.slice(0, 255).replace(/[\u0000-\u001f\u007f/\\]/g, '_').replace(/[\uD800-\uDFFF]/gu, '\uFFFD');
        const filename = safe === '.' || safe === '..' ? 'download' : safe;
        const ascii = filename.replace(/[^ -~]|["%]/g, '_');
        const encoded = encodeURIComponent(filename).replace(/['()*]/g, ch => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);
        return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
    }

    function post(port, type) {
        try {
            port.postMessage({ type });
            return true;
        } catch {
            return false;
        }
    }

    function closePort(port, type) {
        post(port, type);
        port.onmessage = null;
        port.onmessageerror = null;
        port.close();
    }

    function register(event) {
        const message = event.data;
        if (message?.type !== 'wispdrop-download') return;
        const [port] = event.ports;
        if (!port) return;
        const { token, source, name, size, lastModified } = message;
        const lock = lockName(source);
        if (event.ports.length !== 1 || !scopedWindow(event.source) || !lock ||
            typeof token !== 'string' || !tokenPattern.test(token) || registrations.has(token) ||
            registrations.size >= maxRegistrations || typeof name !== 'string' || !name ||
            !Number.isSafeInteger(size) || size < 0 || !Number.isSafeInteger(lastModified) || lastModified < 0) {
            closePort(port, 'failed');
            return;
        }
        if (typeof navigator.storage?.getDirectory !== 'function' || typeof navigator.locks?.request !== 'function' ||
            typeof ReadableStream !== 'function') {
            closePort(port, 'unsupported');
            return;
        }

        const untilStart = deferred();
        const outcome = deferred();
        const releaseLease = deferred();
        const expires = Date.now() + registrationLifetime;
        let leaseHeld = false;
        let notified = false;
        let drained = false;
        const registration = {
            state: 'preparing', owner: event.source.id, outcome, start
        };
        registrations.set(token, registration);
        const expiryTimer = setTimeout(() => {
            if (registration.state !== 'active') stop(false);
        }, registrationLifetime);
        port.onmessage = event => {
            if (event.data?.type === 'cancel') stop(false);
        };
        port.onmessageerror = () => stop(false);
        event.waitUntil(untilStart.promise);
        acquire();

        function settle() {
            if (notified) return;
            notified = true;
            registrations.delete(token);
            closePort(port, drained ? 'drained' : 'failed');
            untilStart.resolve();
            outcome.resolve();
        }

        function stop(complete) {
            if (registration.state === 'done') return;
            registration.state = 'done';
            drained = complete;
            clearTimeout(expiryTimer);
            registration.removeAbort?.();
            if (!complete) registration.controller?.error(new Error('OPFS download interrupted'));
            registration.controller = null;
            registration.file = null;
            releaseLease.resolve();
            // A pending lock acquisition must not keep a canceled registration alive.
            if (!leaseHeld) settle();
        }

        async function prepare() {
            const root = await navigator.storage.getDirectory();
            if (registration.state !== 'preparing') return;
            const directory = await root.getDirectoryHandle(source.directory);
            if (registration.state !== 'preparing') return;
            const handle = await directory.getFileHandle(source.entry);
            if (registration.state !== 'preparing') return;
            const file = await handle.getFile();
            if (registration.state !== 'preparing') return;
            if (file.size !== size || file.lastModified !== lastModified || Date.now() >= expires) {
                stop(false);
                return;
            }
            registration.file = file;
            registration.state = 'ready';
            if (!post(port, 'ready')) stop(false);
        }

        async function acquire() {
            try {
                await navigator.locks.request(lock, { mode: 'shared', ifAvailable: true }, async held => {
                    if (!held || registration.state !== 'preparing') return;
                    leaseHeld = true;
                    // OPFS metadata operations have no abort signal. Don't hold the lease indefinitely
                    // after cancellation; prepare() checks the state before every subsequent operation.
                    await Promise.race([prepare().catch(() => stop(false)), releaseLease.promise]);
                    await releaseLease.promise;
                });
            } catch {
                // Missing/unavailable locks fail closed.
            }
            if (registration.state !== 'done') stop(false);
            settle(); // The Web Locks request has resolved or rejected; its lease is no longer held.
        }

        function start(signal) {
            if (Date.now() >= expires || signal.aborted) {
                stop(false);
                return unavailable(404);
            }
            registration.state = 'active';
            clearTimeout(expiryTimer);
            untilStart.resolve();
            const abort = () => stop(false);
            signal.addEventListener('abort', abort, { once: true });
            registration.removeAbort = () => signal.removeEventListener('abort', abort);
            let offset = 0;
            try {
                // Native download consumers need not pull a Content-Length: 0 body.
                const body = size === 0 ? null : new ReadableStream({
                    start(controller) { registration.controller = controller; },
                    async pull(controller) {
                        try {
                            const end = offset + Math.min(chunkSize, size - offset);
                            const bytes = new Uint8Array(await registration.file.slice(offset, end).arrayBuffer());
                            if (registration.state !== 'active') return;
                            if (bytes.byteLength !== end - offset) throw new Error('Short OPFS read');
                            controller.enqueue(bytes);
                            offset = end;
                            if (offset === size) {
                                controller.close();
                                stop(true);
                            }
                        } catch {
                            stop(false);
                        }
                    },
                    cancel() { stop(false); }
                }, { highWaterMark: 0 });
                const response = new Response(body, { headers: {
                    ...privateHeaders,
                    'Content-Type': 'application/octet-stream',
                    'Content-Length': String(size),
                    'Content-Disposition': attachment(name)
                } });
                if (!post(port, 'started')) {
                    stop(false);
                    return unavailable(404);
                }
                if (size === 0) stop(true);
                return response;
            } catch {
                stop(false);
                return unavailable(404);
            }
        }
    }

    function unavailable(status, headers = {}) {
        return new Response(null, { status, headers: { ...privateHeaders, ...headers } });
    }

    function route(event) {
        const { request, clientId } = event;
        const url = new URL(request.url);
        if (url.origin !== scope.origin || (url.pathname !== endpoint && !url.pathname.startsWith(`${endpoint}/`))) {
            return false;
        }
        const token = url.pathname.slice(endpoint.length + 1);
        const registration = registrations.get(token);
        let response;
        if (!tokenPattern.test(token) || url.href !== `${scope.origin}${endpoint}/${token}`) {
            response = unavailable(404);
        } else if (request.method !== 'GET') {
            response = unavailable(405, { Allow: 'GET' });
        } else if (request.headers.has('Range')) {
            response = unavailable(416);
        } else if (registration?.state !== 'ready' || (clientId && clientId !== registration.owner)) {
            // Chromium native anchor downloads may not expose a client ID.
            response = unavailable(404);
        } else {
            event.waitUntil(registration.outcome.promise);
            response = registration.start(request.signal);
        }
        event.respondWith(response);
        return true;
    }

    return { register, route };
})();
