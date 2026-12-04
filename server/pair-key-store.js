// Pending pair keys: single-use, short-lived and bounded. The creator is only
// the member of the pending secret room until another peer consumes the key.
export default class PairKeyStore {

    constructor({ttlMs = 5 * 60 * 1000, maxPending = 1000, now = Date.now} = {}) {
        this._ttlMs = ttlMs;
        this._maxPending = maxPending;
        this._now = now;
        this._entries = new Map(); // pairKey -> { pairKey, roomSecret, creator, expiresAt }
    }

    get size() {
        return this._entries.size;
    }

    get maxPending() {
        return this._maxPending;
    }

    has(pairKey) {
        return this._entries.has(pairKey);
    }

    create(pairKey, roomSecret, creator) {
        if (typeof pairKey !== "string" || this._entries.has(pairKey) || this._entries.size >= this._maxPending) {
            return false;
        }
        this._entries.set(pairKey, {
            pairKey: pairKey,
            roomSecret: roomSecret,
            creator: creator,
            expiresAt: this._now() + this._ttlMs,
        });
        creator.pairKey = pairKey;
        return true;
    }

    get(pairKey) {
        const entry = this._entries.get(pairKey);
        if (!entry) return null;
        if (this._now() >= entry.expiresAt) {
            this._delete(entry);
            return null;
        }
        return entry;
    }

    consume(pairKey) {
        const entry = this.get(pairKey);
        if (!entry) return null;
        this._delete(entry);
        return entry;
    }

    remove(pairKey) {
        const entry = this._entries.get(pairKey);
        if (!entry) return null;
        this._delete(entry);
        return entry;
    }

    prune() {
        const expired = [];
        const now = this._now();
        for (const entry of this._entries.values()) {
            if (now >= entry.expiresAt) expired.push(entry);
        }
        for (const entry of expired) this._delete(entry);
        return expired;
    }

    countFor(predicate) {
        let count = 0;
        for (const entry of this._entries.values()) {
            if (predicate(entry)) count += 1;
        }
        return count;
    }

    _delete(entry) {
        this._entries.delete(entry.pairKey);
        if (entry.creator?.pairKey === entry.pairKey) {
            entry.creator.pairKey = null;
        }
    }
}