// Fixed-window attempt limiter with bounded memory. Keys are deliberately
// generic so callers can combine a trusted source with an operation name.
export class AttemptLimiter {

    constructor({limit = 10, windowMs = 10_000, maxKeys = 10_000} = {}) {
        this._limit = limit;
        this._windowMs = windowMs;
        this._maxKeys = maxKeys;
        this._windows = new Map(); // key -> { count, resetAt }
    }

    take(key, now = Date.now()) {
        const normalizedKey = key || "unknown";

        if (this._windows.size > this._maxKeys) this._prune(now);

        const window = this._windows.get(normalizedKey);
        if (!window || now >= window.resetAt) {
            if (this._windows.size >= this._maxKeys) this._prune(now);
            if (this._windows.size >= this._maxKeys) this._evictOldest();
            this._windows.set(normalizedKey, {count: 1, resetAt: now + this._windowMs});
            return {allowed: true, retryAfterMs: 0};
        }

        if (window.count >= this._limit) {
            return {allowed: false, retryAfterMs: window.resetAt - now};
        }

        window.count += 1;
        return {allowed: true, retryAfterMs: 0};
    }

    get size() {
        return this._windows.size;
    }

    _prune(now) {
        for (const [key, window] of this._windows) {
            if (now >= window.resetAt) this._windows.delete(key);
        }
    }

    _evictOldest() {
        const oldestKey = this._windows.keys().next().value;
        if (oldestKey !== undefined) this._windows.delete(oldestKey);
    }
}