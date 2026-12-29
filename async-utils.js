// @zporskie/starforge by ZporSkie
// Cache TTL, mutex, dan queue berbasis Promise.

export const createMutex = () => {
    let tail = Promise.resolve();
    let pending = 0;
    const runExclusive = (task) => {
        pending++;
        const run = tail.then(async () => {
            try {
                return await task();
            }
            finally {
                pending--;
            }
        });
        tail = run.then(() => undefined, () => undefined);
        return run;
    };
    return { runExclusive, isLocked: () => pending > 0 };
};

export const createQueue = (concurrency = 1) => {
    const limit = Math.max(1, concurrency);
    const pending = [];
    let active = 0;
    const next = () => {
        if (active >= limit || pending.length === 0) {
            return;
        }
        active++;
        const { fn, resolve, reject } = pending.shift();
        fn().then(resolve, reject).finally(() => {
            active--;
            next();
        });
    };
    const add = (fn) => new Promise((resolve, reject) => {
        pending.push({ fn, resolve, reject });
        next();
    });
    return {
        add,
        size: () => pending.length + active,
        pending: () => pending.length
    };
};

export const createCache = (opts = {}) => {
    const ttl = (opts.ttl ?? 60) * 1000;
    const max = typeof opts.max === 'number' && opts.max > 0 ? Math.floor(opts.max) : 0;
    const dispose = typeof opts.dispose === 'function' ? opts.dispose : null;
    const store = new Map();
    let closed = false;
    const isExpired = (entry) => ttl > 0 && Date.now() - entry.at > ttl;
    const drop = (key, entry) => {
        store.delete(key);
        if (dispose) {
            try {
                dispose(entry.value, key);
            }
            catch { }
        }
    };
    const sweepOne = (key, entry) => {
        if (isExpired(entry)) {
            drop(key, entry);
            return true;
        }
        return false;
    };
    const evictOverflow = () => {
        if (max > 0) {
            while (store.size > max) {
                const oldest = store.keys().next();
                if (oldest.done) {
                    break;
                }
                const key = oldest.value;
                const entry = store.get(key);
                if (entry !== undefined) {
                    drop(key, entry);
                }
                else {
                    store.delete(key);
                }
            }
        }
    };
    return {
        get(key) {
            const entry = store.get(key);
            if (!entry) {
                return undefined;
            }
            if (sweepOne(key, entry)) {
                return undefined;
            }
            // refresh urutan recency untuk semantik LRU
            store.delete(key);
            store.set(key, entry);
            return entry.value;
        },
        has(key) {
            const entry = store.get(key);
            if (!entry) {
                return false;
            }
            return !sweepOne(key, entry);
        },
        set(key, value) {
            if (closed) {
                return value;
            }
            const existing = store.get(key);
            if (existing !== undefined) {
                drop(key, existing);
            }
            store.set(key, { value, at: Date.now() });
            evictOverflow();
            return value;
        },
        delete(key) {
            const entry = store.get(key);
            if (entry === undefined) {
                return false;
            }
            drop(key, entry);
            return true;
        },
        del(key) {
            const entry = store.get(key);
            if (entry === undefined) {
                return false;
            }
            drop(key, entry);
            return true;
        },
        clear() {
            for (const [key, entry] of [...store.entries()]) {
                drop(key, entry);
            }
            store.clear();
        },
        close() {
            if (closed) {
                return;
            }
            closed = true;
            this.clear();
        },
        flushAll() {
            this.clear();
        },
        get size() {
            return store.size;
        },
        keys() {
            return [...store.keys()];
        }
    };
};
