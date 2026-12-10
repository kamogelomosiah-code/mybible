// Small shared records kept in MasterAPI's key/value store (follows, saves, comments, indexes), with a memory cache and
// one change at a time per key, so two quick taps can't overwrite each other. This server is the only writer, so the
// cache stays true; after a restart each record is read again from MasterAPI the first time it is needed.
export function createKvStore(master, { max = 5000 } = {}) {
  const cache = new Map();
  const queues = new Map();

  async function get(key, empty) {
    if (cache.has(key)) return cache.get(key);
    const saved = await master.kvGet(key).catch(() => null);
    const value = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : empty();
    cache.set(key, value);
    if (cache.size > max) cache.delete(cache.keys().next().value);
    return value;
  }

  /** Changes a record: `change` gets a copy and returns the new value (or undefined to leave it as it is). */
  function update(key, empty, change) {
    const run = (queues.get(key) ?? Promise.resolve()).then(async () => {
      const current = await get(key, empty);
      const next = await change(structuredClone(current));
      if (next === undefined) return current;
      await master.kvPut(key, next);
      cache.set(key, next);
      return next;
    });
    queues.set(key, run.catch(() => {}));
    return run;
  }

  return { get, update };
}
