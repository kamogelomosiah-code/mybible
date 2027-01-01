import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { IconLink, TopBar } from '../components/ui.tsx';
import { link } from '../lib/router.ts';

export function ToolsScreen() {
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    let cleanup: (() => void) | undefined;
    import('../lib/tools.js').then(async ({ mountTools }) => {
      const element = root.current;
      if (!live || !element) return;
      const unmount = await mountTools(element, { featured: ['words', 'qr', 'password'] });
      if (live) cleanup = unmount;
      else unmount();
    }).catch(() => live && setError('The tools could not load. Check your connection and try again.'));
    return () => {
      live = false;
      cleanup?.();
    };
  }, [retry]);

  return (
    <div className="min-h-dvh">
      <TopBar left={<IconLink href={link('/explore')} label="Explore"><ArrowLeft size={22} /></IconLink>} title={<span className="text-base font-semibold">Tools</span>} />
      <main className="mx-auto max-w-4xl px-4 py-5 sm:px-6 sm:py-8">
        <h1 className="px-4 font-serif text-3xl">Handy tools</h1>
        <p className="px-4 pt-2 text-sm text-subtle">Small utilities that run in your browser. Your notes stay on this device.</p>
        {error && <div role="alert" className="m-4 rounded-2xl bg-card p-4 text-sm text-subtle"><p>{error}</p><button type="button" onClick={() => { setError(''); setRetry((value) => value + 1); }} className="mt-3 rounded-full bg-tonal px-4 py-2 font-medium text-on-tonal">Try again</button></div>}
        <div id="tools" ref={root} />
      </main>
    </div>
  );
}
