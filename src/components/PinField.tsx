import { Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';
import { PIN_MAX } from '../lib/pin.ts';

interface Props {
  label?: string;
  value: string;
  onChange: (pin: string) => void;
  /** new: choosing a PIN (sign-up, reset); current: typing it to sign in. */
  purpose: 'new' | 'current';
  help?: string;
  /** The background behind the field, to match the form around it. */
  tone?: 'card' | 'page';
  autoFocus?: boolean;
}

/** A PIN: numbers only, hidden as dots unless the eye is tapped. Phones show the number pad. */
export function PinField({ label = 'PIN', value, onChange, purpose, help, tone = 'card', autoFocus }: Props) {
  const [show, setShow] = useState(false);
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <span className="relative block">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={PIN_MAX}
          autoComplete={purpose === 'new' ? 'new-password' : 'current-password'}
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, PIN_MAX))}
          placeholder={'•'.repeat(4)}
          className={`h-12 w-full rounded-2xl border-2 border-line px-4 pr-14 text-xl tracking-[0.5em] outline-none transition-colors placeholder:tracking-[0.5em] placeholder:text-muted focus:border-accent ${tone === 'page' ? 'bg-page' : 'bg-card'}`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide PIN' : 'Show PIN'}
          aria-pressed={show}
          className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-subtle hover:bg-tonal"
        >
          {show ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </span>
      {help && <span className="mt-1.5 block text-sm text-subtle">{help}</span>}
    </div>
  );
}
