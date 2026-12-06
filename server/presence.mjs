// "N people are reading Exodus right now": each open reader says which book it is on every 30 seconds.
// Kept in this server's memory only (no names, no accounts, nothing stored): a reader counts while it keeps saying so.
export function createPresence({ now = () => Date.now(), ttl = 75_000, max = 50_000 } = {}) {
  const seen = new Map(); // reader id -> { book, at }
  let lastPrune = 0;
  const prune = () => {
    const t = now();
    if (t - lastPrune < 10_000 && seen.size < max) return;
    lastPrune = t;
    for (const [id, s] of seen) if (t - s.at > ttl) seen.delete(id);
  };
  const count = (book) => {
    const t = now();
    let n = 0;
    for (const s of seen.values()) if (s.book === book && t - s.at <= ttl) n++;
    return n;
  };
  return {
    /** This reader is on `book` (or left, when book is null). Returns how many are reading that book now, this reader included. */
    beat(id, book) {
      prune();
      if (!book) {
        seen.delete(id);
        return 0;
      }
      if (seen.size >= max && !seen.has(id)) return count(book);
      seen.set(id, { book, at: now() });
      return count(book);
    },
    count,
  };
}
