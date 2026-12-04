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
                if (data.resumeOffset !== undefined) {
                    try {
                        if (!Number.isSafeInteger(data.resumeOffset) || data.resumeOffset < 0 ||
                            typeof handle.getSize !== 'function' || typeof handle.truncate !== 'function' ||
                            typeof handle.flush !== 'function') {
                            throw new DOMException('Durable OPFS access is unavailable', 'NotSupportedError');
                        }
                        const size = await handle.getSize();
                        if (size < data.resumeOffset) throw new DOMException('Missing resume data', 'DataError');
                        if (size > data.resumeOffset) {
                            await handle.truncate(data.resumeOffset);
                            await handle.flush();
                        }
                        offset = data.resumeOffset;
                    } catch (error) {
                        await handle.close();
                        handle = null;
                        throw error;
                    }
                }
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
            case 'flush':
                await handle.flush();
                break;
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
