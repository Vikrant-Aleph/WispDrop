let handle;
let offset = 0;

self.onmessage = async ({ data }) => {
    try {
        switch (data.type) {
            case 'open': {
                const root = await navigator.storage.getDirectory();
                const directory = await root.getDirectoryHandle(data.directory);
                const file = await directory.getFileHandle(data.name);
                if (typeof file.createSyncAccessHandle !== 'function') {
                    throw new DOMException('Synchronous OPFS access is unavailable', 'NotSupportedError');
                }
                handle = await file.createSyncAccessHandle();
                break;
            }
            case 'write': {
                const bytes = new Uint8Array(data.bytes);
                let start = 0;
                while (start < bytes.byteLength) {
                    const written = handle.write(bytes.subarray(start), { at: offset });
                    if (written <= 0 || written > bytes.byteLength - start) {
                        throw new DOMException('Incomplete OPFS write', 'QuotaExceededError');
                    }
                    start += written;
                    offset += written;
                }
                break;
            }
            case 'close':
                try {
                    await handle.flush();
                } finally {
                    await handle.close();
                    handle = null;
                }
                break;
            case 'abort':
                await handle?.close();
                handle = null;
                break;
            default:
                throw new TypeError('Unknown OPFS command');
        }
        self.postMessage({});
    } catch (error) {
        self.postMessage({ error: error.name || 'Error' });
    }
};
