class TransferResume {
    static _dbName = 'pairdrop_resume_store';
    static _store = 'checkpoints';
    static _directory = '.wispdrop-transfer-resume-v1';
    static _fingerprint = /^[a-f0-9]{64}$/;
    static _version = 1;
    static _hashVersion = 'js-sha256-0.11.1-bytes-v1';
    static _step = 5 * 1024 * 1024;
    static _ttl = 24 * 60 * 60 * 1000;
    static _wordFields = ['h0', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7'];

    static available() {
        // The synchronous access handle is only exposed in the worker. Opening that
        // handle in prepare(), not these preliminary checks, establishes support.
        return typeof globalThis.indexedDB?.open === 'function' && typeof Worker === 'function' &&
            typeof navigator.storage?.getDirectory === 'function' && typeof navigator.locks?.request === 'function' &&
            typeof globalThis.sha256?.create === 'function';
    }

    static _checkSignal(signal) {
        if (signal?.aborted) throw signal.reason ?? new DOMException('Transfer aborted', 'AbortError');
    }

    static async fingerprint(file, signal) {
        const { digest } = await this.hashPrefix(file, Math.min(file.size, 1024 * 1024), signal);
        const tuple = JSON.stringify([file.name, file.size, file.lastModified, digest]);
        return sha256.create().update(new TextEncoder().encode(tuple)).hex();
    }

    static async hashPrefix(file, offset, signal) {
        if (!Number.isSafeInteger(offset) || offset < 0 || offset > file.size) throw new RangeError('Invalid prefix length');
        const hash = sha256.create();
        for (let start = 0; start < offset; start += 64 * 1024) {
            this._checkSignal(signal);
            const end = Math.min(start + 64 * 1024, offset);
            const bytes = await file.slice(start, end).arrayBuffer();
            if (bytes.byteLength !== end - start) throw new Error('Incomplete prefix');
            hash.update(new Uint8Array(bytes));
        }
        this._checkSignal(signal);
        const snapshot = this._snapshot(hash);
        return { hash, digest: this._restore(snapshot, offset).hex() };
    }

    static _snapshot(hash) {
        if (!hash || (hash.is224 !== undefined && hash.is224 !== false) || hash.finalized !== false) {
            throw new Error('Invalid SHA-256 state');
        }
        return {
            version: this._hashVersion,
            words: this._wordFields.map((field) => hash[field]),
            blocks: hash.blocks.slice(0, 17),
            first: hash.first, hashed: hash.hashed, start: hash.start, block: hash.block,
            bytes: hash.bytes, hBytes: hash.hBytes, lastByteIndex: hash.lastByteIndex ?? 0
        };
    }

    static _restore(snapshot, offset) {
        const word = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff;
        const words = (values, length) => Array.isArray(values) && values.length === length &&
            Array.from(values).every(word);
        const partial = offset % 64;
        const boundary = offset !== 0 && partial === 0;
        if (!snapshot || snapshot.version !== this._hashVersion || !words(snapshot.words, 8) ||
            !words(snapshot.blocks, 17) || snapshot.first !== (offset < 64) || snapshot.hashed !== boundary ||
            snapshot.start !== partial || snapshot.block !== 0 || snapshot.lastByteIndex !== (boundary ? 64 : partial) ||
            snapshot.bytes !== offset % 0x100000000 || snapshot.hBytes !== Math.floor(offset / 0x100000000)) {
            throw new Error('Invalid SHA-256 checkpoint');
        }
        // v0.11.1 re-derives the expanded schedule; only the initial block words are needed.
        const hash = sha256.create();
        this._wordFields.forEach((field, index) => { hash[field] = snapshot.words[index]; });
        for (const field of ['first', 'hashed', 'start', 'block', 'bytes', 'hBytes', 'lastByteIndex']) {
            hash[field] = snapshot[field];
        }
        hash.blocks = snapshot.blocks.slice();
        return hash;
    }

    static async prepare(meta, { restart = false, signal, discardOnAbort } = {}) {
        this._checkSignal(signal);
        if (!this.available() || typeof meta.fingerprint !== 'string' || !this._fingerprint.test(meta.fingerprint) ||
            typeof meta.name !== 'string' || !Number.isSafeInteger(meta.size) || meta.size <= 0 ||
            (meta.mime != null && typeof meta.mime !== 'string')) return null;
        meta = { fingerprint: meta.fingerprint, name: meta.name, size: meta.size, mime: meta.mime || '' };
        let unlock, db, directory, writable;
        let created = false;
        let record;
        const fileName = this._fileName(meta.fingerprint);
        try {
            unlock = await this._claim(meta.fingerprint);
            if (!unlock) return null;
            // A user cancel may arrive while acquiring ownership. Once owned, read
            // the record before unwinding so we can discard only this file's data.
            if (!(signal?.aborted && discardOnAbort?.())) this._checkSignal(signal);
            db = await this._openDb();
            const root = await navigator.storage.getDirectory();
            directory = await root.getDirectoryHandle(this._directory, { create: true });
            record = await this._transaction(db, 'readonly', store => store.get(meta.fingerprint));
            this._checkSignal(signal);
            const restored = !restart && record ? await this._readCheckpoint(directory, meta, record, signal) : null;
            this._checkSignal(signal);
            let handle;
            if (restored) {
                handle = restored.handle;
            } else {
                if (record) {
                    // Reset invalid checkpoints (or an explicit restart) only under ownership.
                    await this._transaction(db, 'readwrite', store => store.delete(meta.fingerprint));
                    await this._remove(directory, fileName);
                } else {
                    // Without a checkpoint this may be a completed blob download source.
                    // Leave expiry to the janitor and use generic OPFS for this transfer.
                    const existing = await directory.getFileHandle(fileName).catch(error => {
                        if (error.name !== 'NotFoundError') throw error;
                        return null;
                    });
                    if (existing) {
                        db.close();
                        await unlock();
                        this._checkSignal(signal);
                        return null;
                    }
                }
                this._checkSignal(signal);
                handle = await directory.getFileHandle(fileName, { create: true });
                created = true;
            }
            writable = await TransferStorage._openWorker(this._directory, fileName, restored ? record.offset : 0);
            this._checkSignal(signal);
            return this._session(meta, restored, record, { db, directory, handle, writable, unlock });
        } catch {
            if (writable) await writable.abort().catch(() => {});
            const discardRecord = signal?.aborted && discardOnAbort?.() && record?.fileName === fileName &&
                record.fingerprint === meta.fingerprint && record.name === meta.name && record.size === meta.size;
            if (discardRecord) await this._transaction(db, 'readwrite', store => store.delete(meta.fingerprint)).catch(() => {});
            if (created || discardRecord) await this._remove(directory, fileName).catch(() => {});
            if (db) db.close();
            if (unlock) await unlock();
            this._checkSignal(signal);
            return null;
        }
    }

    static async _readCheckpoint(directory, meta, record, signal) {
        if (record.version !== this._version || record.fingerprint !== meta.fingerprint || record.name !== meta.name ||
            record.mime !== meta.mime || record.size !== meta.size || record.fileName !== this._fileName(meta.fingerprint) ||
            !Number.isSafeInteger(record.offset) || record.offset <= 0 || record.offset >= meta.size ||
            !this._current(record.updatedAt) || typeof record.prefix !== 'string' ||
            !this._fingerprint.test(record.prefix)) return null;
        let hash;
        try {
            hash = this._restore(record.context, record.offset);
            if (this._restore(record.context, record.offset).hex() !== record.prefix) return null;
        } catch {
            return null;
        }
        let handle, file;
        try {
            handle = await directory.getFileHandle(record.fileName);
            file = await handle.getFile();
        } catch (error) {
            if (error.name === 'NotFoundError') return null;
            throw error;
        }
        if (file.size < record.offset) return null;
        const disk = await this.hashPrefix(file, record.offset, signal);
        if (!this._current(record.updatedAt) || disk.digest !== record.prefix ||
            JSON.stringify(this._snapshot(disk.hash)) !== JSON.stringify(this._snapshot(hash))) return null;
        return { hash, handle };
    }

    static _current(updatedAt) {
        const now = Date.now();
        return Number.isSafeInteger(updatedAt) && updatedAt <= now && now - updatedAt < this._ttl;
    }

    static _session(meta, restored, record, { db, directory, handle, writable, unlock }) {
        const fileName = this._fileName(meta.fingerprint);
        const offset = restored ? record.offset : 0;
        let durable = offset;
        let written = offset;
        let writing = false;
        let closing = false;
        let checkpointing;
        let stopping;
        let keep = false;
        let recordRemoved = false;
        const lease = TransferStorage._outputLease(navigator.locks, this._lockName(meta.fingerprint),
            this._directory, fileName, unlock, () => this._remove(directory, fileName));
        const deleteRecord = () => this._transaction(db, 'readwrite', store => store.delete(meta.fingerprint));
        const writer = TransferStorage._writer('opfs', meta, {
            write: bytes => writable.write(bytes),
            async close() {
                await writable.close();
                const stored = await handle.getFile();
                if (stored.size !== meta.size) throw new Error('Incomplete resume output');
                const file = new File([stored], meta.name, { type: meta.mime, lastModified: stored.lastModified });
                await deleteRecord();
                recordRemoved = true;
                durable = 0;
                db.close();
                return { file, ...lease };
            },
            abort: () => writable.abort()
        }, async () => {
            try {
                if (checkpointing) await checkpointing.catch(() => {});
                if (!keep || !durable) {
                    // Attempt both removals even if one of the two storage APIs has failed.
                    try { if (!recordRemoved) await deleteRecord(); }
                    finally { await lease.release(); }
                } else {
                    await unlock();
                }
            } finally {
                db.close();
            }
        }, offset);
        const stop = retain => {
            if (!stopping) {
                keep = retain;
                stopping = writer.abort();
            }
            return stopping;
        };
        return {
            offset, prefix: restored ? record.prefix : null, hash: restored ? restored.hash : null,
            writer: {
                async write(chunk) {
                    if (checkpointing || writing || closing || stopping) throw new Error('Resume writer is not ready');
                    writing = true;
                    try {
                        await writer.write(chunk);
                        written += chunk.byteLength;
                    } finally {
                        writing = false;
                    }
                },
                async close() {
                    if (checkpointing || writing || closing || stopping) throw new Error('Resume writer is not ready');
                    closing = true;
                    return writer.close();
                },
                abort: () => stop(false)
            },
            checkpoint: async (next, hash) => {
                if (checkpointing || writing || closing || stopping) throw new Error('Resume writer is not ready');
                if (next !== written) throw new RangeError('Checkpoint must match written bytes');
                if (next === meta.size || next - durable < this._step) return;
                const context = this._snapshot(hash);
                const prefix = this._restore(context, next).hex();
                checkpointing = (async () => {
                    await writable.flush();
                    if (stopping) return;
                    await this._transaction(db, 'readwrite', store => store.put({
                        ...meta, fileName, version: this._version, offset: next, prefix, context, updatedAt: Date.now()
                    }));
                    durable = next;
                })();
                try { await checkpointing; }
                finally { checkpointing = null; }
            },
            keep: () => stop(true)
        };
    }

    static _fileName(fingerprint) {
        return `${fingerprint}.part`;
    }

    static async _remove(directory, name) {
        try { await directory.removeEntry(name); }
        catch (error) { if (error.name !== 'NotFoundError') throw error; }
    }

    static _lockName(fingerprint) {
        return `wispdrop:${this._directory}:${fingerprint}`;
    }

    static _claim(fingerprint) {
        return TransferStorage._holdLock(navigator.locks, this._lockName(fingerprint), { ifAvailable: true });
    }

    static _openDb() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this._dbName, 1);
            let blocked = false;
            request.onupgradeneeded = () => {
                if (!blocked) request.result.createObjectStore(this._store, { keyPath: 'fingerprint' });
                else request.transaction.abort();
            };
            request.onblocked = () => {
                blocked = true;
                reject(new Error('Resume database is blocked'));
            };
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const db = request.result;
                if (blocked) db.close();
                else {
                    db.onversionchange = () => db.close();
                    resolve(db);
                }
            };
        });
    }

    static _transaction(db, mode, operation) {
        return new Promise((resolve, reject) => {
            const tx = mode === 'readwrite'
                ? db.transaction(this._store, mode, { durability: 'strict' })
                : db.transaction(this._store, mode);
            tx.onabort = () => reject(tx.error ?? new Error('Resume transaction aborted'));
            const request = operation(tx.objectStore(this._store));
            tx.oncomplete = () => resolve(request.result);
        });
    }

    static async cleanup() {
        if (!this.available()) return;
        let db;
        try {
            db = await this._openDb();
            const root = await navigator.storage.getDirectory();
            let directory;
            try { directory = await root.getDirectoryHandle(this._directory); }
            catch (error) { if (error.name !== 'NotFoundError') throw error; }
            const cutoff = Date.now() - this._ttl;
            const keys = await this._transaction(db, 'readonly', store => store.getAllKeys());
            for (const key of keys) {
                if (typeof key !== 'string' || !this._fingerprint.test(key)) continue;
                await this._cleanLocked(key, async () => {
                    const record = await this._transaction(db, 'readonly', store => store.get(key));
                    if (!record || !Number.isSafeInteger(record.updatedAt) || record.updatedAt > cutoff) return;
                    await this._transaction(db, 'readwrite', store => store.delete(key));
                    if (directory) await this._remove(directory, this._fileName(key));
                });
            }
            if (!directory) return;
            for await (const [name, handle] of directory.entries()) {
                const key = /^([a-f0-9]{64})\.part$/.exec(name)?.[1];
                if (!key || handle.kind !== 'file') continue;
                await this._cleanLocked(key, async () => {
                    const record = await this._transaction(db, 'readonly', store => store.get(key));
                    if (!record && (await handle.getFile()).lastModified <= cutoff) await this._remove(directory, name);
                });
            }
        } catch {
            // Don't collect when access or ownership cannot be established.
        } finally {
            if (db) db.close();
        }
    }

    static async _cleanLocked(key, callback) {
        let unlock;
        try {
            unlock = await this._claim(key);
            if (unlock) await callback();
        } catch {
            // Continue sweeping independent entries; retry this one at the next startup.
        } finally {
            if (unlock) await unlock();
        }
    }
}
