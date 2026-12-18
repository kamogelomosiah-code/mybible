import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

const base =
  'inline-flex min-h-12 min-w-0 w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-center text-base font-medium leading-snug tracking-normal whitespace-normal break-words transition active:scale-[0.98] disabled:opacity-50 sm:w-auto sm:min-w-56 sm:px-6 sm:tracking-wide';

/** The one main action on a screen. */
export function PrimaryButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`${base} bg-accent text-on-accent shadow-sm hover:shadow-md hover:brightness-110 ${className}`} />;
}

/** A link that looks like a button, for moving between screens. */
export function LinkButton({ variant = 'primary', className = '', ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: 'primary' | 'secondary' }) {
  const look = variant === 'primary' ? 'bg-accent text-on-accent shadow-sm hover:shadow-md hover:brightness-110' : 'bg-tonal text-on-tonal hover:brightness-95';
  return <a {...props} className={`${base} ${look} ${className}`} />;
}

export function SecondaryButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`${base} bg-tonal text-on-tonal hover:brightness-95 ${className}`} />;
}

/** Top bar used on every screen except home: a back/home button on the left, the title in the middle. */
export function TopBar({ left, title, right }: { left?: ReactNode; title: ReactNode; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 bg-card/90 shadow-[0_1px_3px_rgb(0_0_0/0.08)] backdrop-blur" data-topbar>
      <div className="mx-auto grid h-14 max-w-6xl grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] items-center px-1 sm:px-2 lg:h-16 lg:grid-cols-[1fr_auto_1fr] lg:px-6">
        <div className="flex min-w-0 justify-start">{left}</div>
        <div className="min-w-0 text-center">{title}</div>
        <div className="flex min-w-0 justify-end">{right}</div>
      </div>
    </header>
  );
}

export function IconLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <a href={href} aria-label={label} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-tonal active:bg-tonal">
      {children}
    </a>
  );
}
