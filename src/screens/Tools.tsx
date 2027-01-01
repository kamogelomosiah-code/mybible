import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { IconLink, TopBar } from '../components/ui.tsx';
import { link } from '../lib/router.ts';

declare global {
  interface Window {
    MyTools?: {
      mount(target: string, options?: { hidden?: string[]; featured?: string[] }): void;
      unmount(): void;
    };
  }
}

export function ToolsScreen() {
  const [error, setError] = useState('');
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    const mount = () => {
      if (live && root.current && window.MyTools) window.MyTools.mount('#tools', { featured: ['words', 'qr', 'password'] });
    };
    if (window.MyTools) mount();
    else {
      const script = document.createElement('script');
      script.src = `${import.meta.env.BASE_URL}tools.js`;
      script.async = true;
      script.onload = mount;
      script.onerror = () => live && setError('The tools could not load. Check your connection and try again.');
      document.head.append(script);
    }
    return () => {
      live = false;
      window.MyTools?.unmount();
    };
  }, []);

  return (
    <div className="min-h-dvh">
      <TopBar left={<IconLink href={link('/explore')} label="Explore"><ArrowLeft size={22} /></IconLink>} title={<span className="text-base font-semibold">Tools</span>} />
      <main className="mx-auto max-w-4xl px-4 py-5 sm:px-6 sm:py-8">
        <h1 className="px-4 font-serif text-3xl">Handy tools</h1>
        <p className="px-4 pt-2 text-sm text-subtle">Small utilities that run in your browser. Your notes stay on this device.</p>
        {error && <p role="alert" className="m-4 rounded-2xl bg-card p-4 text-sm text-subtle">{error}</p>}
        <div id="tools" ref={root} />
      </main>
    </div>
  );
}
