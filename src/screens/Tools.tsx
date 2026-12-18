import { ArrowLeft, ArrowRight, Wrench } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { TOOL_CATALOG, age, convert, countdown, isToolId, password, percentage, tip, wordCount, type PercentageMode, type UnitType, UNIT_OPTIONS } from '../lib/tools.ts';
import { link } from '../lib/router.ts';
import { IconLink, PrimaryButton, TopBar } from '../components/ui.tsx';

const fieldClass =
  'mt-1 h-12 w-full rounded-2xl border-2 border-line bg-page px-4 text-base text-ink outline-none transition-colors focus:border-accent';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

function Result({ children }: { children: ReactNode }) {
  return <section aria-live="polite" className="mt-5 rounded-3xl bg-tonal p-5 text-on-tonal">{children}</section>;
}

function ToolFrame({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <TopBar
        left={
          <IconLink href={link('/tools/')} label="Back to tools">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="text-sm font-semibold">Tools</span>}
      />
      <main className="mx-auto max-w-xl px-4 pb-12 pt-5 sm:px-5 lg:pt-10">
        <nav aria-label="Breadcrumb" className="mb-5 text-sm text-subtle">
          <a className="hover:text-accent" href={link('/')}>Home</a>
          <span aria-hidden="true"> / </span>
          <a className="hover:text-accent" href={link('/tools/')}>Tools</a>
        </nav>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-subtle">{description}</p>
        <div className="mt-6 rounded-3xl bg-card p-5 sm:p-6">{children}</div>
      </main>
    </div>
  );
}

export function ToolsDirectory() {
  return (
    <div className="min-h-dvh">
      <TopBar
        left={
          <IconLink href={link('/')} label="Back to home">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<h1 className="text-base font-semibold">Everyday tools</h1>}
      />
      <main className="mx-auto max-w-3xl px-4 pb-12 pt-5 sm:px-5 lg:pt-10">
        <p className="mb-6 text-subtle">Simple, free tools for everyday calculations. No account needed.</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {TOOL_CATALOG.map((tool) => (
            <li key={tool.id}>
              <a
                href={link(`/tools/${tool.id}/`)}
                className="flex min-h-28 items-center gap-4 rounded-3xl bg-card p-5 transition hover:bg-tonal active:scale-[0.99]"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tonal text-accent">
                  <Wrench size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{tool.name}</span>
                  <span className="mt-1 block text-sm text-subtle">{tool.description}</span>
                </span>
                <ArrowRight size={18} className="shrink-0 text-subtle" />
              </a>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

function WordCounter() {
  const [text, setText] = useState('');
  const count = wordCount(text);
  const stats = [
    ['Words', count.words],
    ['Characters', count.characters],
    ['Characters without spaces', count.charactersNoSpaces],
    ['Sentences', count.sentences],
    ['Paragraphs', count.paragraphs],
    ['Reading time', `${count.readingTimeMinutes} min`],
  ];
  return (
    <ToolFrame title="Word counter" description={TOOL_CATALOG[0].description}>
      <label className="block text-sm font-medium" htmlFor="word-text">Your text</label>
      <textarea
        id="word-text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={8}
        placeholder="Type or paste your text here…"
        className="mt-2 w-full resize-y rounded-2xl border-2 border-line bg-page p-4 text-base text-ink outline-none transition-colors focus:border-accent"
      />
      <dl className="mt-5 grid grid-cols-2 gap-3">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-page p-4">
            <dt className="text-xs font-medium text-subtle">{label}</dt>
            <dd className="mt-1 text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </ToolFrame>
  );
}

function UnitConverter() {
  const [type, setType] = useState<UnitType>('length');
  const [value, setValue] = useState('1');
  const [from, setFrom] = useState('m');
  const [to, setTo] = useState('km');
  const [result, setResult] = useState<number | null>(null);
  const [error, setError] = useState('');
  const units = UNIT_OPTIONS[type];
  const changeType = (next: UnitType) => {
    setType(next);
    setFrom(UNIT_OPTIONS[next][0]);
    setTo(UNIT_OPTIONS[next][1] ?? UNIT_OPTIONS[next][0]);
    setResult(null);
    setError('');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    try {
      setResult(convert(type, Number(value), from, to));
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not convert these units.');
      setResult(null);
    }
  };
  return (
    <ToolFrame title="Unit converter" description={TOOL_CATALOG[1].description}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Measurement type">
          <select className={fieldClass} value={type} onChange={(event) => changeType(event.target.value as UnitType)}>
            <option value="length">Length</option>
            <option value="weight">Weight</option>
            <option value="volume">Volume</option>
            <option value="temperature">Temperature</option>
          </select>
        </Field>
        <Field label="Value">
          <input className={fieldClass} type="number" step="any" value={value} onChange={(event) => setValue(event.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From">
            <select className={fieldClass} value={from} onChange={(event) => setFrom(event.target.value)}>
              {units.map((unit) => <option key={unit} value={unit}>{unit.toUpperCase()}</option>)}
            </select>
          </Field>
          <Field label="To">
            <select className={fieldClass} value={to} onChange={(event) => setTo(event.target.value)}>
              {units.map((unit) => <option key={unit} value={unit}>{unit.toUpperCase()}</option>)}
            </select>
          </Field>
        </div>
        <PrimaryButton type="submit">Convert</PrimaryButton>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-subtle">{error}</p>}
      {result !== null && <Result><p className="text-sm">Result</p><p className="mt-1 break-words text-2xl font-semibold">{result.toLocaleString(undefined, { maximumSignificantDigits: 10 })} {to.toUpperCase()}</p></Result>}
    </ToolFrame>
  );
}

function PercentageCalculator() {
  const [mode, setMode] = useState<PercentageMode>('of');
  const [a, setA] = useState('15');
  const [b, setB] = useState('200');
  const [result, setResult] = useState<number | null>(null);
  const [error, setError] = useState('');
  const labels = mode === 'of' ? ['Percentage', 'Number'] : mode === 'is' ? ['Value', 'Total'] : ['Starting value', 'New value'];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    try {
      setResult(percentage(mode, Number(a), Number(b)));
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not calculate this percentage.');
      setResult(null);
    }
  };
  return (
    <ToolFrame title="Percentage calculator" description={TOOL_CATALOG[2].description}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Calculation">
          <select className={fieldClass} value={mode} onChange={(event) => { setMode(event.target.value as PercentageMode); setResult(null); setError(''); }}>
            <option value="of">What is A% of B?</option>
            <option value="is">A is what percent of B?</option>
            <option value="change">Percentage change from A to B</option>
          </select>
        </Field>
        <Field label={labels[0]}>
          <input className={fieldClass} type="number" step="any" value={a} onChange={(event) => setA(event.target.value)} />
        </Field>
        <Field label={labels[1]}>
          <input className={fieldClass} type="number" step="any" value={b} onChange={(event) => setB(event.target.value)} />
        </Field>
        <PrimaryButton type="submit">Calculate</PrimaryButton>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-subtle">{error}</p>}
      {result !== null && <Result><p className="text-sm">Result</p><p className="mt-1 text-2xl font-semibold">{result.toLocaleString(undefined, { maximumFractionDigits: 6 })}{mode === 'of' ? '' : '%'}</p></Result>}
    </ToolFrame>
  );
}

function TipCalculator() {
  const [bill, setBill] = useState('50');
  const [percent, setPercent] = useState('15');
  const [people, setPeople] = useState('1');
  const [result, setResult] = useState<ReturnType<typeof tip> | null>(null);
  const [error, setError] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    try {
      setResult(tip(Number(bill), Number(percent), Number(people)));
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not calculate this tip.');
      setResult(null);
    }
  };
  return (
    <ToolFrame title="Tip calculator" description={TOOL_CATALOG[3].description}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Bill amount">
          <input className={fieldClass} type="number" min="0" step="0.01" value={bill} onChange={(event) => setBill(event.target.value)} />
        </Field>
        <Field label="Tip percentage">
          <input className={fieldClass} type="number" min="0" step="any" value={percent} onChange={(event) => setPercent(event.target.value)} />
        </Field>
        <Field label="Split between people">
          <input className={fieldClass} type="number" min="1" step="1" value={people} onChange={(event) => setPeople(event.target.value)} />
        </Field>
        <PrimaryButton type="submit">Calculate tip</PrimaryButton>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-subtle">{error}</p>}
      {result && <Result><dl className="grid grid-cols-2 gap-3">
        <div><dt className="text-sm">Tip</dt><dd className="mt-1 text-xl font-semibold">{result.tip.toFixed(2)}</dd></div>
        <div><dt className="text-sm">Total</dt><dd className="mt-1 text-xl font-semibold">{result.total.toFixed(2)}</dd></div>
        <div className="col-span-2"><dt className="text-sm">Each person pays</dt><dd className="mt-1 text-2xl font-semibold">{result.perPerson.toFixed(2)}</dd></div>
      </dl></Result>}
    </ToolFrame>
  );
}

function PasswordGenerator() {
  const [length, setLength] = useState('16');
  const [uppercase, setUppercase] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [generated, setGenerated] = useState('');
  const [error, setError] = useState('');
  const generate = (event: FormEvent) => {
    event.preventDefault();
    try {
      setGenerated(password(Number(length), { uppercase, numbers, symbols }));
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not generate a password.');
      setGenerated('');
    }
  };
  return (
    <ToolFrame title="Password generator" description={TOOL_CATALOG[4].description}>
      <form onSubmit={generate} className="space-y-4">
        <Field label="Password length">
          <input className={fieldClass} type="number" min="4" max="128" step="1" value={length} onChange={(event) => setLength(event.target.value)} />
        </Field>
        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-medium">Include character types</legend>
          {([
            ['Uppercase letters', uppercase, setUppercase],
            ['Numbers', numbers, setNumbers],
            ['Symbols', symbols, setSymbols],
          ] as const).map(([label, checked, onChange]) => (
            <label key={label} className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
              {label}
            </label>
          ))}
        </fieldset>
        <PrimaryButton type="submit">Generate password</PrimaryButton>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-subtle">{error}</p>}
      {generated && <Result><p className="text-sm">Your password</p><output className="mt-2 block break-all font-mono text-lg font-semibold">{generated}</output></Result>}
      <p className="mt-4 text-xs text-subtle">Generated securely in your browser. Your password is not sent or saved.</p>
    </ToolFrame>
  );
}

function AgeCalculator() {
  const [dob, setDob] = useState('');
  const [result, setResult] = useState<ReturnType<typeof age> | null>(null);
  const [error, setError] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    try {
      setResult(age(dob));
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not calculate this age.');
      setResult(null);
    }
  };
  return (
    <ToolFrame title="Age calculator" description={TOOL_CATALOG[5].description}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Date of birth">
          <input className={fieldClass} type="date" required value={dob} onChange={(event) => setDob(event.target.value)} />
        </Field>
        <PrimaryButton type="submit">Calculate age</PrimaryButton>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-subtle">{error}</p>}
      {result && <Result><p className="text-2xl font-semibold">{result.years} years, {result.months} months, {result.days} days</p><p className="mt-3 text-sm">{result.totalDays.toLocaleString()} days old</p><p className="mt-1 text-sm">{result.daysToNextBirthday} days until your next birthday</p></Result>}
    </ToolFrame>
  );
}

function DateCountdown() {
  const [date, setDate] = useState('');
  const [result, setResult] = useState<ReturnType<typeof countdown> | null>(null);
  const [error, setError] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    try {
      setResult(countdown(date));
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not calculate this countdown.');
      setResult(null);
    }
  };
  return (
    <ToolFrame title="Date countdown" description={TOOL_CATALOG[6].description}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Choose a date">
          <input className={fieldClass} type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <PrimaryButton type="submit">Calculate countdown</PrimaryButton>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-subtle">{error}</p>}
      {result && <Result><p className="font-semibold">{result.passed ? 'Time since this date' : 'Time until this date'}</p><p className="mt-2 text-2xl font-semibold">{result.days} days, {result.hours} hours, {result.minutes} minutes, {result.seconds} seconds</p></Result>}
    </ToolFrame>
  );
}

export function ToolPage({ id }: { id: string }) {
  if (!isToolId(id)) return <ToolsDirectory />;
  switch (id) {
    case 'word-counter': return <WordCounter />;
    case 'unit-converter': return <UnitConverter />;
    case 'percentage-calculator': return <PercentageCalculator />;
    case 'tip-calculator': return <TipCalculator />;
    case 'password-generator': return <PasswordGenerator />;
    case 'age-calculator': return <AgeCalculator />;
    case 'countdown': return <DateCountdown />;
    default: return <ToolsDirectory />;
  }
}
