import catalog from '../data/tools.json' with { type: 'json' };

export const TOOL_CATALOG = catalog;
export type ToolId = (typeof TOOL_CATALOG)[number]['id'];

export function isToolId(value: string): value is ToolId {
  return TOOL_CATALOG.some(({ id }) => id === value);
}

export function wordCount(text: string) {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  return {
    words,
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, '').length,
    sentences: (trimmed.match(/[^.!?]+[.!?]+/g) || []).length,
    paragraphs: trimmed ? trimmed.split(/\n\s*\n/).length : 0,
    readingTimeMinutes: words ? Math.max(1, Math.ceil(words / 200)) : 0,
  };
}

const UNIT_TABLES = {
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 },
  weight: { mg: 0.000001, g: 0.001, kg: 1, lb: 0.45359237, oz: 0.0283495 },
  volume: { ml: 0.001, l: 1, tsp: 0.00492892, tbsp: 0.0147868, cup: 0.236588, gal: 3.78541 },
} as const;

export type UnitType = keyof typeof UNIT_TABLES | 'temperature';

export const UNIT_OPTIONS: Record<UnitType, string[]> = {
  length: Object.keys(UNIT_TABLES.length),
  weight: Object.keys(UNIT_TABLES.weight),
  volume: Object.keys(UNIT_TABLES.volume),
  temperature: ['c', 'f', 'k'],
};

export function convert(type: UnitType, value: number, from: string, to: string): number {
  if (!Number.isFinite(value)) throw new Error('Value must be a number.');
  if (type === 'temperature') {
    const toCelsius: Record<string, (n: number) => number> = {
      c: (n) => n,
      f: (n) => ((n - 32) * 5) / 9,
      k: (n) => n - 273.15,
    };
    const fromCelsius: Record<string, (n: number) => number> = {
      c: (n) => n,
      f: (n) => (n * 9) / 5 + 32,
      k: (n) => n + 273.15,
    };
    if (!toCelsius[from] || !fromCelsius[to]) throw new Error('Choose a valid temperature unit.');
    return fromCelsius[to](toCelsius[from](value));
  }

  const table = UNIT_TABLES[type];
  if (!(from in table) || !(to in table)) throw new Error('Choose valid units.');
  return (value * table[from as keyof typeof table]) / table[to as keyof typeof table];
}

export type PercentageMode = 'of' | 'is' | 'change';

export function percentage(mode: PercentageMode, a: number, b: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error('Enter valid numbers.');
  if (mode === 'of') return (a / 100) * b;
  if (mode === 'is') {
    if (b === 0) throw new Error('The second number cannot be zero.');
    return (a / b) * 100;
  }
  if (mode === 'change') {
    if (a === 0) throw new Error('The starting number cannot be zero.');
    return ((b - a) / Math.abs(a)) * 100;
  }
  throw new Error('Choose a percentage calculation.');
}

export function tip(bill: number, percent = 10, people = 1) {
  if (![bill, percent, people].every(Number.isFinite) || bill < 0 || percent < 0 || people < 1) {
    throw new Error('Enter a non-negative bill and tip, and at least one person.');
  }
  const count = Math.floor(people);
  if (count < 1) throw new Error('Enter at least one person.');
  const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const tipAmount = (bill * percent) / 100;
  const total = bill + tipAmount;
  return { tip: round(tipAmount), total: round(total), perPerson: round(total / count) };
}

export interface PasswordOptions {
  uppercase?: boolean;
  numbers?: boolean;
  symbols?: boolean;
}

export function password(length: number, options: PasswordOptions = {}): string {
  const size = Math.floor(length);
  if (!Number.isFinite(size) || size < 4 || size > 128) throw new Error('Password length must be between 4 and 128.');
  const sets = ['abcdefghijklmnopqrstuvwxyz'];
  if (options.uppercase ?? true) sets.push('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  if (options.numbers ?? true) sets.push('0123456789');
  if (options.symbols ?? true) sets.push('!@#$%^&*()-_=+[]{};:,.?');

  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) throw new Error('Secure random numbers are unavailable in this browser.');

  const randomIndex = (limit: number) => {
    const buffer = new Uint32Array(1);
    const max = Math.floor(0x100000000 / limit) * limit;
    do {
      cryptoApi.getRandomValues(buffer);
    } while (buffer[0] >= max);
    return buffer[0] % limit;
  };

  const all = sets.join('');
  const characters = sets.map((set) => set[randomIndex(set.length)]);
  while (characters.length < size) characters.push(all[randomIndex(all.length)]);
  for (let i = characters.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [characters[i], characters[j]] = [characters[j], characters[i]];
  }
  return characters.slice(0, size).join('');
}

function parseLocalDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error('Choose a valid date.');
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const result = new Date(year, month - 1, day);
  if (result.getFullYear() !== year || result.getMonth() !== month - 1 || result.getDate() !== day) {
    throw new Error('Choose a valid date.');
  }
  return result;
}

const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;

function addMonthsClamped(date: Date, count: number): Date {
  const total = date.getFullYear() * 12 + date.getMonth() + count;
  const year = Math.floor(total / 12);
  const month = total % 12;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(date.getDate(), lastDay));
}

export function age(dateOfBirth: string, now = new Date()) {
  const dob = parseLocalDate(dateOfBirth);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (dob > today) throw new Error('Date of birth cannot be in the future.');

  let years = today.getFullYear() - dob.getFullYear();
  if (addMonthsClamped(dob, years * 12) > today) years--;
  const anniversary = addMonthsClamped(dob, years * 12);
  let months = (today.getFullYear() - anniversary.getFullYear()) * 12 + today.getMonth() - anniversary.getMonth();
  let monthDate = addMonthsClamped(anniversary, months);
  if (monthDate > today) {
    months--;
    monthDate = addMonthsClamped(anniversary, months);
  }
  const days = dayNumber(today) - dayNumber(monthDate);
  if (months < 0) {
    years--;
    months += 12;
  }

  let nextBirthday = addMonthsClamped(dob, (today.getFullYear() - dob.getFullYear()) * 12);
  if (nextBirthday < today) nextBirthday = addMonthsClamped(dob, (today.getFullYear() + 1 - dob.getFullYear()) * 12);
  return {
    years,
    months,
    days,
    totalDays: dayNumber(today) - dayNumber(dob),
    daysToNextBirthday: dayNumber(nextBirthday) - dayNumber(today),
  };
}

export function countdown(date: string, now = new Date()) {
  const target = parseLocalDate(date);
  const milliseconds = target.getTime() - now.getTime();
  const absolute = Math.abs(milliseconds);
  return {
    passed: milliseconds < 0,
    days: Math.floor(absolute / 86400000),
    hours: Math.floor((absolute % 86400000) / 3600000),
    minutes: Math.floor((absolute % 3600000) / 60000),
    seconds: Math.floor((absolute % 60000) / 1000),
  };
}
