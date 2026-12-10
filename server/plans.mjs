// Reading plans on the server: the same checks the app makes (src/lib/plan.ts), so a bad plan is never stored.
// Kept as plain JavaScript because the server runs without a build step; plans.test.mjs checks both sides agree.

/** Chapters in each book (66 books, 1,189 chapters). */
export const CHAPTER_COUNT = {"GEN":50,"EXO":40,"LEV":27,"NUM":36,"DEU":34,"JOS":24,"JDG":21,"RUT":4,"1SA":31,"2SA":24,"1KI":22,"2KI":25,"1CH":29,"2CH":36,"EZR":10,"NEH":13,"EST":10,"JOB":42,"PSA":150,"PRO":31,"ECC":12,"SNG":8,"ISA":66,"JER":52,"LAM":5,"EZK":48,"DAN":12,"HOS":14,"JOL":3,"AMO":9,"OBA":1,"JON":4,"MIC":7,"NAM":3,"HAB":3,"ZEP":3,"HAG":2,"ZEC":14,"MAL":4,"MAT":28,"MRK":16,"LUK":24,"JHN":21,"ACT":28,"ROM":16,"1CO":16,"2CO":13,"GAL":6,"EPH":6,"PHP":4,"COL":4,"1TH":5,"2TH":3,"1TI":6,"2TI":4,"TIT":3,"PHM":1,"HEB":13,"JAS":5,"1PE":5,"2PE":3,"1JN":5,"2JN":1,"3JN":1,"JUD":1,"REV":22};

export const PLAN_LIMITS = { title: 80, description: 400, days: 400, readingsPerDay: 30, readings: 1500, dayTitle: 80 };
export const PLAN_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
/** Most plans one account can follow at once. */
export const MAX_FOLLOWED = 50;

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** The days of a plan, or null if anything is off. Unknown fields are dropped. */
export function cleanPlanDays(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > PLAN_LIMITS.days) return null;
  const days = [];
  let total = 0;
  for (const day of input) {
    if (!Array.isArray(day) || day.length < 1 || day.length > PLAN_LIMITS.readingsPerDay) return null;
    total += day.length;
    if (total > PLAN_LIMITS.readings) return null;
    const out = [];
    for (const r of day) {
      if (!r || typeof r !== 'object' || typeof r.book !== 'string' || !has(CHAPTER_COUNT, r.book)) return null;
      if (!Number.isInteger(r.chapter) || r.chapter < 1 || r.chapter > CHAPTER_COUNT[r.book]) return null;
      const reading = { book: r.book, chapter: r.chapter };
      if (r.from !== undefined) {
        if (!Number.isInteger(r.from) || r.from < 1 || r.from > 200) return null;
        reading.from = r.from;
        if (r.to !== undefined) {
          if (!Number.isInteger(r.to) || r.to < r.from || r.to > 200) return null;
          reading.to = r.to;
        }
      }
      out.push(reading);
    }
    days.push(out);
  }
  return days;
}

/**
 * Progress on the plans someone follows, as saved in their profile: { [planId]: { startedAt, at, done: [day numbers] } }.
 * Returns null if anything is off. `time` checks and clamps a timestamp.
 */
export function cleanPlanProgress(input, time) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const entries = Object.entries(input);
  if (entries.length > MAX_FOLLOWED) return null;
  const out = {};
  for (const [id, p] of entries) {
    if (!PLAN_ID_RE.test(id) || !p || typeof p !== 'object' || Array.isArray(p)) return null;
    if (!Array.isArray(p.done) || p.done.length > PLAN_LIMITS.days || !p.done.every((d) => Number.isInteger(d) && d >= 1 && d <= PLAN_LIMITS.days)) return null;
    out[id] = { startedAt: time(p.startedAt), at: time(p.at ?? p.startedAt), done: [...new Set(p.done)].sort((a, b) => a - b) };
  }
  return out;
}

/** Pictures a plan may use (public/illustrations/<name>.svg). plans.test.mjs checks each file exists. */
export const PLAN_PICTURES = [
  'john', 'joseph', 'ruth', 'jonah', 'david', 'easter', 'psalms', 'sermon', 'mark', 'genesis', 'romans', 'proverbs', 'new-testament', 'whole-bible',
  'peace', 'prayer', 'forgiveness', 'love', 'big-story', 'parables', 'moses', 'elijah', 'esther', 'daniel', 'acts', 'philippians', 'james',
];

/** A short title for each day (optional). Returns [] when none were given, or null when they don't fit the days. */
export function cleanDayTitles(input, dayCount) {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input) || input.length > dayCount) return null;
  const out = [];
  for (const t of input) {
    if (typeof t !== 'string') return null;
    out.push(t.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, PLAN_LIMITS.dayTitle));
  }
  return out.some(Boolean) ? out : [];
}
