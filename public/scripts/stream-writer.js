class TransferStorage {
    static limit = 50 * 1024 * 1024;
    static _writeSize = 64 * 1024;
    // Resumable transfers must use a separate namespace and expiration policy.
    static _tempDirectory = '.wispdrop-transfer-tmp-v1';
    static _staleAge = 24 * 60 * 60 * 1000;

    static modeFor(request) {
        if (request.totalSize < this.limit) return 'memory';
        const mobile = window.isMobile || navigator.userAgentData?.mobile ||
            /Android|iPad|iPhone|iPod|Mobile/.test(navigator.userAgent) ||
            (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        if (request.totalSize > this.limit && request.header.length === 1 && !mobile &&
            typeof window.showSaveFilePicker === 'function') return 'direct';
        return 'opfs';
    }

    static async pick(name) {
        // Call immediately, while the original receive gesture still grants activation.
        return window.showSaveFilePicker({ suggestedName: name });
    }

    static async open(mode, meta, destination) {
        if (meta.size !== undefined && (!Number.isSafeInteger(meta.size) || meta.size < 0)) {
            throw new TypeError('Invalid transfer size');
        }
        if (mode === 'memory') {
            if (meta.size >= this.limit) throw new RangeError('Transfer exceeds memory limit');
            const parts = [];
            return this._writer(mode, meta, {
                write: (bytes) => { parts.push(bytes.slice()); },
                close: () => {
                    const file = new File(parts, meta.name, { type: meta.mime || '' });
                    parts.length = 0;
                    return { file };
                },
                abort: () => { parts.length = 0; }
            });
        }
        if (mode === 'direct') {
            const handle = await destination;
            const writable = await handle.createWritable({ keepExistingData: false });
            return this._writer(mode, meta, {
                write: (bytes) => writable.write(bytes),
                close: async () => {
                    await writable.close();
                    return null;
                },
                abort: () => writable.abort()
            });
        }
        if (mode === 'opfs') return this._openTemporary(meta);
        throw new TypeError('Unknown transfer storage mode');
    }

    static _writer(mode, meta, sink, discard, offset = 0) {
        let state = 'open';
        let writing = false;
        let written = offset;
        let closing;
        let aborting;
        return {
            write: async (input) => {
                if (state !== 'open' || writing) throw new TypeError('Transfer writer is not ready');
                if (!(input instanceof ArrayBuffer) && !(input instanceof Uint8Array)) {
                    throw new TypeError('Expected binary transfer data');
                }
                const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
                const end = written + bytes.byteLength;
                if (!Number.isSafeInteger(end) || (meta.size !== undefined && end > meta.size) ||
                    (mode === 'memory' && end >= this.limit)) {
                    throw new RangeError('Transfer exceeds writer size limit');
                }
                if (bytes.byteLength === 0) return;
                writing = true;
                try {
                    if (mode === 'memory') await sink.write(bytes);
                    else {
                        for (let offset = 0; offset < bytes.byteLength; offset += this._writeSize) {
                            if (state !== 'open') throw new DOMException('Transfer aborted', 'AbortError');
                            await sink.write(bytes.subarray(offset, offset + this._writeSize));
                        }
                    }
                    if (state !== 'open') throw new DOMException('Transfer aborted', 'AbortError');
                    written = end;
                } catch (error) {
                    if (state === 'open') state = 'failed';
                    throw error;
                } finally {
                    writing = false;
                }
            },
            close: async () => {
                if (state !== 'open' || writing) throw new TypeError('Transfer writer is not ready');
                if (meta.size !== undefined && written !== meta.size) throw new RangeError('Incomplete transfer');
                state = 'closing';
                closing = (async () => {
                    try {
                        const result = await sink.close(written);
                        if (state === 'aborted') throw new DOMException('Transfer aborted', 'AbortError');
                        state = 'closed';
                        return result;
                    } catch (error) {
                        if (state !== 'aborted') state = 'failed';
                        throw error;
                    }
                })();
                return closing;
            },
            abort: async () => {
                if (aborting) return aborting;
                // Once handed off, a successful temporary file belongs to its release callback.
                if (state === 'closed') return;
                state = 'aborted';
                aborting = (async () => {
                    try {
                        await sink.abort();
                    } catch {
                        // A failed or already-closing native stream may reject abort.
                    } finally {
                        // A close already submitted to the browser cannot be undone after commit.
                        if (closing) await closing.catch(() => {});
                        if (discard) await discard();
                    }
                })();
                return aborting;
            }
        };
    }

    static async _openTemporary(meta) {
        const root = await navigator.storage.getDirectory();
        const directory = await root.getDirectoryHandle(this._tempDirectory, { create: true });
        const locks = navigator.locks;
        // Without Web Locks the writer still works, but these entries are never swept by another tab.
        const protectedEntry = typeof locks?.request === 'function';
        const random = crypto.getRandomValues(new Uint8Array(16));
        const id = Array.from(random, (byte) => byte.toString(16).padStart(2, '0')).join('');
        const name = `${protectedEntry ? 'locked' : 'local'}-${Date.now()}-${id}.tmp`;
        const lockName = this._lockName(name);
        const unlock = protectedEntry ? await this._holdLock(locks, lockName, { ifAvailable: true }) : () => {};
        if (!unlock) throw new Error('Temporary transfer is in use');
        let owned = false;
        const lease = this._outputLease(protectedEntry ? locks : null, lockName, this._tempDirectory, name, unlock, async () => {
            try {
                if (owned) await directory.removeEntry(name);
            } catch (error) {
                if (error.name !== 'NotFoundError') throw error;
            }
        });

        try {
            try {
                await directory.getFileHandle(name);
                throw new Error('Temporary transfer name already exists');
            } catch (error) {
                if (error.name !== 'NotFoundError') throw error;
            }
            const handle = await directory.getFileHandle(name, { create: true });
            owned = true;
            let writable;
            if (typeof handle.createWritable === 'function') {
                try {
                    writable = await handle.createWritable({ keepExistingData: false });
                } catch (error) {
                    if (error.name !== 'NotSupportedError') throw error;
                }
            }
            writable ||= await this._openWorker(this._tempDirectory, name);
            return this._writer('opfs', meta, {
                write: (bytes) => writable.write(bytes),
                close: async (written) => {
                    await writable.close();
                    const stored = await handle.getFile();
                    if (stored.size !== written) throw new Error('Temporary transfer size mismatch');
                    // A File backed by the OPFS snapshot; do not read its contents into JavaScript.
                    const file = new File([stored], meta.name, { type: meta.mime || '', lastModified: stored.lastModified });
                    return { file, ...lease };
                },
                abort: () => writable.abort()
            }, lease.release);
        } catch (error) {
            await lease.release().catch(() => {});
            throw error;
        }
    }

    static _lockName(name) {
        return `wispdrop:${this._tempDirectory}:${name}`;
    }

    static _holdLock(locks, name, options) {
        return new Promise((resolve, reject) => {
            const task = locks.request(name, options, (lock) => {
                if (!lock) return resolve(null);
                return new Promise((unlock) => {
                    resolve(async () => {
                        unlock();
                        await task;
                    });
                });
            });
            task.catch(reject);
        });
    }

    static _outputLease(locks, lockName, directory, entry, unlock, remove) {
        let shared;
        let disposal;
        const convert = async () => {
            // Queue the shared lock before letting go of the writer's exclusive lock;
            // nonblocking writers and janitors cannot take ownership between them.
            const acquiring = this._holdLock(locks, lockName, { mode: 'shared' }).catch(() => null);
            await unlock().catch(() => {});
            return acquiring;
        };
        const dispose = (removeEntry) => {
            disposal ??= (async () => {
                if (!shared) {
                    try { if (removeEntry) await remove(); }
                    finally { await unlock(); }
                    return;
                }
                const unlockShared = await shared;
                // If conversion failed we no longer have ownership; leave it to the janitor.
                if (!unlockShared) return;
                if (!removeEntry) return unlockShared();
                // Queue exclusive removal before unlocking. A download holding its own
                // shared lease can continue reading until it releases that lease.
                const removing = (async () => locks.request(lockName, { mode: 'exclusive' }, remove))();
                await Promise.all([removing, unlockShared()]);
            })();
            return disposal;
        };
        return {
            release: () => dispose(true),
            preserve: () => dispose(false),
            downloadSource: async () => {
                if (!locks || disposal) return null;
                shared ??= convert();
                const unlockShared = await shared;
                return unlockShared && !disposal ? { directory, entry } : null;
            }
        };
    }

    static async cleanup() {
        try {
            const locks = navigator.locks;
            if (typeof locks?.request !== 'function') return;
            const root = await navigator.storage.getDirectory();
            const directory = await root.getDirectoryHandle(this._tempDirectory);
            const cutoff = Date.now() - this._staleAge;
            for await (const [name, handle] of directory.entries()) {
                const match = /^locked-(\d{13})-[a-f0-9]{32}\.tmp$/.exec(name);
                if (!match || Number(match[1]) > cutoff || handle.kind !== 'file') continue;
                try {
                    await locks.request(this._lockName(name), { ifAvailable: true }, async (lock) => {
                        if (!lock) return;
                        // Check the file after locking so the last modification is not stale evidence.
                        const file = await handle.getFile();
                        if (file.lastModified <= cutoff) await directory.removeEntry(name);
                    });
                } catch {
                    // Keep uncertain entries; retry at a subsequent startup.
                }
            }
        } catch {
            // OPFS unavailable, inaccessible, or the application namespace does not yet exist.
        }
    }

    static async _openWorker(directory, name, resumeOffset) {
        if (typeof Worker !== 'function') throw new Error('Writable browser storage is unavailable');
        const worker = new Worker('scripts/worker/opfs-writer.js');
        let pending;
        let stopped = false;
        const settle = (error) => {
            if (!pending) return;
            const { timer, resolve, reject } = pending;
            pending = null;
            clearTimeout(timer);
            if (error) reject(error);
            else resolve();
        };
        const stop = (error = new Error('OPFS worker stopped')) => {
            if (stopped) return;
            stopped = true;
            worker.terminate();
            settle(error);
        };
        worker.onmessage = ({ data }) => {
            settle(data.error ? new DOMException('OPFS worker operation failed', data.error) : null);
        };
        worker.onerror = worker.onmessageerror = () => stop(new Error('OPFS worker failed'));
        const command = (data, transfer = []) => {
            if (stopped || pending) throw new Error('OPFS worker is not ready');
            let resolve, reject;
            const promise = new Promise((accept, fail) => { resolve = accept; reject = fail; });
            const timer = setTimeout(() => stop(new Error('OPFS worker timed out')), 30000);
            pending = { promise, timer, resolve, reject };
            try {
                worker.postMessage(data, transfer);
            } catch (error) {
                stop(error);
            }
            return promise;
        };
        try {
            await command({ type: 'open', directory, name, resumeOffset });
        } catch (error) {
            stop();
            throw error;
        }
        return {
            flush: () => command({ type: 'flush' }),
            write: (bytes) => {
                // Transfer only this bounded chunk; do not detach the caller's buffer.
                const copy = bytes.slice().buffer;
                return command({ type: 'write', bytes: copy }, [copy]);
            },
            close: async () => {
                try {
                    await command({ type: 'close' });
                } finally {
                    stop();
                }
            },
            abort: async () => {
                try {
                    if (pending) await pending.promise.catch(() => {});
                    if (!stopped) await command({ type: 'abort' });
                } finally {
                    stop();
                }
            }
        };
    }
}
