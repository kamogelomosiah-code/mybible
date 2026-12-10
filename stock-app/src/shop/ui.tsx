import { createContext, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type ComponentProps, type ReactNode, type SelectHTMLAttributes } from 'react';
import { X } from 'lucide-react';

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

export function Button({ variant = 'primary', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'tonal' | 'outline' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        'inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
        size === 'sm' ? 'h-9 px-3 text-sm' : size === 'lg' ? 'h-14 px-6 text-base' : 'h-11 px-5 text-sm',
        variant === 'primary' && 'bg-primary text-white shadow-sm hover:brightness-110',
        variant === 'tonal' && 'bg-primary-container text-on-primary-container hover:brightness-95',
        variant === 'outline' && 'border border-outline-variant bg-white text-on-surface hover:bg-surface-variant',
        variant === 'ghost' && 'text-on-surface-variant hover:bg-surface-variant',
        variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700',
        className,
      )}
    />
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1 block text-xs font-semibold text-on-surface-variant">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-outline">{hint}</span>}
    </label>
  );
}
const inputCls = 'h-12 w-full rounded-xl border border-outline-variant bg-white px-3 text-base text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20';
export const Input = ({ className, ...p }: ComponentProps<'input'>) => <input {...p} className={cx(inputCls, className)} />;
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(inputCls, 'appearance-auto', className)} />;

/** A panel that slides up from the bottom on phones and sits centred on wide screens. */
export function Sheet({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    const o = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = o; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px] animate-[fade_.15s_ease-out]" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className={cx('relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-white shadow-2xl outline-none animate-[up_.2s_ease-out] sm:rounded-3xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-outline-variant sm:hidden" />
        <div className="flex items-center gap-2 px-5 pb-2 pt-3">
          <h2 className="min-w-0 flex-1 truncate text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface-variant" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <div className="border-t border-outline-variant px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-full bg-primary-container text-primary">{icon}</div>
      <p className="text-base font-semibold">{title}</p>
      {children && <div className="text-sm text-on-surface-variant">{children}</div>}
    </div>
  );
}

export function Stepper({ value, onChange, min = 0, step = 1 }: { value: number; onChange: (n: number) => void; min?: number; step?: number }) {
  return (
    <div className="flex items-center rounded-full border border-outline-variant">
      <button type="button" className="grid h-10 w-10 place-items-center rounded-full text-xl hover:bg-surface-variant" onClick={() => onChange(Math.max(min, +(value - step).toFixed(3)))} aria-label="Less">−</button>
      <input inputMode="decimal" className="w-12 bg-transparent text-center font-semibold tabular-nums outline-none" value={value} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) onChange(Math.max(min, n)); }} aria-label="Quantity" />
      <button type="button" className="grid h-10 w-10 place-items-center rounded-full text-xl hover:bg-surface-variant" onClick={() => onChange(+(value + step).toFixed(3))} aria-label="More">+</button>
    </div>
  );
}

export const Chip = ({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) => (
  <button type="button" onClick={onClick} aria-pressed={active} className={cx('h-9 shrink-0 rounded-full border px-4 text-sm font-medium transition', active ? 'border-primary bg-primary text-white' : 'border-outline-variant bg-white text-on-surface-variant hover:bg-surface-variant')}>{children}</button>
);

export const StatusDot = ({ s }: { s: 'ok' | 'low' | 'out' }) => <span className={cx('inline-block h-2.5 w-2.5 shrink-0 rounded-full', s === 'ok' ? 'bg-emerald-500' : s === 'low' ? 'bg-amber-500' : 'bg-red-500')} aria-label={s === 'ok' ? 'In stock' : s === 'low' ? 'Low stock' : 'Out of stock'} />;

// ---- Toasts ----
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msgs, setMsgs] = useState<{ id: number; text: string }[]>([]);
  const show = (text: string) => {
    const id = Date.now() + Math.random();
    setMsgs((m) => [...m.slice(-1), { id, text }]);
    setTimeout(() => setMsgs((m) => m.filter((x) => x.id !== id)), 2600);
  };
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-16 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {msgs.map((m) => <div key={m.id} className="rounded-2xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-xl animate-[up_.2s_ease-out]">{m.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

/** Product badge for the till and lists: emoji or initials on the product's colour. */
export function ProductBadge({ name, emoji, color, size = 44 }: { name: string; emoji?: string; color?: string; size?: number }) {
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <span className="grid shrink-0 place-items-center rounded-2xl font-bold text-white" style={{ width: size, height: size, background: color || colorFor(name), fontSize: emoji ? size * 0.5 : size * 0.36 }} aria-hidden>
      {emoji || initials}
    </span>
  );
}
export const COLORS = ['#2E7D32', '#1565C0', '#6A1B9A', '#C62828', '#EF6C00', '#00838F', '#4E342E', '#AD1457', '#558B2F', '#37474F'];
export const colorFor = (s: string) => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
