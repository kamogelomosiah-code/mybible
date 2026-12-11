// Everything that depends on the date: greeting and verse of the day.
/** 1 for 1 January ... 365 (366 in a leap year), in the user's own time zone. */
export function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((today - start) / 86_400_000);
}

/** Morning before 12:00, afternoon before 18:00, evening after. */
export function greeting(date: Date, name: string): string {
  const h = date.getHours();
  const word = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const first = name.trim().split(/\s+/)[0]; // the greeting uses the first name only
  return first ? `${word}, ${first}` : word;
}

/** Same item for everyone on the same day. The 366th day of a leap year repeats the first item. */
export function pickForDay<T>(items: T[], date: Date): T {
  return items[(dayOfYear(date) - 1) % items.length];
}

/** A verse that carries on into the next one ends with a comma, colon or dash: show that it continues instead of stopping dead. */
export function tidyVerse(text: string): string {
  const t = text.trim();
  return /[,;:—–-]$/.test(t) ? `${t.replace(/[\s,;:—–-]+$/, '')}…` : t;
}
