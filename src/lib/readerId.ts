// A random id for this browser, so a like counts once and a reader is counted once in "reading now".
// It names no one: it is made here, never linked to an email, and the server keeps only a hash of it for likes.
const KEY = 'app.readerId';
let cached = '';

export function readerId(): string {
  if (cached) return cached;
  try {
    cached = localStorage.getItem(KEY) || '';
  } catch {
    /* storage blocked: a new id each visit */
  }
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(cached)) {
    const bytes = crypto.getRandomValues(new Uint8Array(18));
    cached = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    try {
      localStorage.setItem(KEY, cached);
    } catch {
      /* fine */
    }
  }
  return cached;
}
