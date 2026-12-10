import { useCallback, useEffect, useState } from 'react';
import { Boxes, Home as HomeIcon, Lock, Menu, Receipt, ScanLine, ShoppingCart } from 'lucide-react';
import { authFetch, getToken, login, logout, type LoginUser } from '../lib/api';
import { derive, setActor, startSync, useShop, useSync } from './store';
import { Button, Field, Input, ToastProvider, cx, useToast } from './ui';
import Home from './screens/Home';
import Sell from './screens/Sell';
import Stock from './screens/Stock';
import Sales from './screens/Sales';
import More, { type MorePage } from './screens/More';
import { ProductForm, ProductSheet } from './screens/Product';
import Scanner from './Scanner';

type Tab = 'home' | 'sell' | 'stock' | 'sales' | 'more';
const TABS: Array<{ id: Tab; label: string; icon: typeof HomeIcon }> = [
  { id: 'home', label: 'Home', icon: HomeIcon }, { id: 'stock', label: 'Stock', icon: Boxes }, { id: 'sell', label: 'Sell', icon: ShoppingCart },
  { id: 'sales', label: 'Sales', icon: Receipt }, { id: 'more', label: 'More', icon: Menu },
];

export default function App() {
  return <ToastProvider><Gate /></ToastProvider>;
}

function Gate() {
  const [user, setUser] = useState<LoginUser | null>(() => { try { return getToken() ? JSON.parse(localStorage.getItem('uj_user') || 'null') : null; } catch { return null; } });
  useEffect(() => {
    const out = () => { logout(); setUser(null); };
    window.addEventListener('uj_unauthorized', out);
    return () => window.removeEventListener('uj_unauthorized', out);
  }, []);
  useEffect(() => { if (user) authFetch('api/me').catch(() => {}); }, [user]);
  if (!user) return <SignIn onIn={(u) => { localStorage.setItem('uj_user', JSON.stringify(u)); setUser(u); }} />;
  return <Shell user={user} onSignOut={() => { logout(); setUser(null); }} />;
}

function SignIn({ onIn }: { onIn: (u: LoginUser) => void }) {
  const [role, setRole] = useState<'Admin' | 'Staff'>('Staff');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <div className="grid min-h-dvh place-items-center bg-gradient-to-b from-primary to-[#1B5E20] p-4">
      <form className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-2xl" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { onIn(await login(role, code)); } catch (x: any) { setErr(x.message); } finally { setBusy(false); } }}>
        <div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary text-white"><ShoppingCart className="h-6 w-6" /></div><div><h1 className="text-xl font-bold">Stock & Sell</h1><p className="text-sm text-on-surface-variant">Sign in to your shop</p></div></div>
        <div className="grid grid-cols-2 gap-2 rounded-full bg-surface-variant p-1">
          {(['Staff', 'Admin'] as const).map((r) => <button key={r} type="button" onClick={() => setRole(r)} className={cx('h-10 rounded-full text-sm font-semibold', role === r ? 'bg-white shadow' : 'text-on-surface-variant')} data-testid={`role-${r}`}>{r === 'Admin' ? 'Owner' : 'Staff'}</button>)}
        </div>
        <p className="text-xs text-on-surface-variant">{role === 'Admin' ? 'Full access: products, prices, settings and voids.' : 'Sell, look up stock, receive and count.'}</p>
        <Field label="Passcode"><Input type="password" value={code} onChange={(e) => setCode(e.target.value)} autoFocus autoComplete="current-password" data-testid="passcode" /></Field>
        {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={!code || busy} data-testid="sign-in"><Lock className="h-4 w-4" /> {busy ? 'Signing in…' : 'Sign in'}</Button>
      </form>
    </div>
  );
}

function Shell({ user, onSignOut }: { user: LoginUser; onSignOut: () => void }) {
  const s = useShop();
  const sync = useSync();
  const toast = useToast();
  const isOwner = user.role === 'Admin';
  const name = isOwner ? 'Owner' : 'Staff';
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('tab') as Tab) || 'sell');
  const [morePage, setMorePage] = useState<MorePage>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ barcode?: string } | null>(null);
  const [scan, setScan] = useState(false);
  useEffect(() => { setActor(name); }, [name]);
  useEffect(() => startSync(), []);
  useEffect(() => { try { sessionStorage.setItem('tab', tab); } catch { /* ignore */ } window.scrollTo(0, 0); }, [tab]);
  const go = (t: Tab) => { setTab(t); setMorePage(null); };
  const onCode = useCallback((code: string) => {
    setScan(false);
    const p = derive().products.find((x) => x.barcode === code || x.sku?.toLowerCase() === code.toLowerCase());
    if (p) setOpenId(p.id);
    else if (isOwner) { toast(`New barcode ${code}: add the product`); setAdding({ barcode: code }); }
    else toast(`No product with barcode ${code}`);
  }, [isOwner, toast]);
  const syncText = { local: 'Saved on this device', waiting: 'Waiting to share', syncing: 'Sharing…', synced: 'Shared with your devices' }[sync];
  const low = derive(s).products.filter((p) => derive(s).status(p) !== 'ok').length;

  return (
    <div className="min-h-dvh md:pl-24">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-outline-variant/60 bg-neutral-100/95 px-4 backdrop-blur">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold leading-tight" data-testid="shop-title">{s.settings.shopName}</p>
          <p className="flex items-center gap-1.5 text-[11px] text-on-surface-variant" data-testid="sync"><span className={cx('h-2 w-2 rounded-full', sync === 'synced' ? 'bg-emerald-500' : sync === 'local' ? 'bg-outline' : 'bg-amber-500')} />{syncText} · {name}</p>
        </div>
        <button type="button" onClick={() => setScan(true)} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm" aria-label="Scan a barcode" data-testid="scan"><ScanLine className="h-5 w-5" /></button>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-3">
        {tab === 'home' && <Home go={(t) => (t === 'reorder' ? (setTab('more'), setMorePage('reorder')) : go(t))} onOpen={setOpenId} onAdd={() => setAdding({})} />}
        {tab === 'sell' && <Sell onAddProduct={(barcode) => (isOwner ? setAdding({ barcode }) : toast('Ask the owner to add this product'))} />}
        {tab === 'stock' && <Stock onOpen={setOpenId} onAdd={() => setAdding({})} isOwner={isOwner} />}
        {tab === 'sales' && <Sales isOwner={isOwner} />}
        {tab === 'more' && <More page={morePage} setPage={setMorePage} isOwner={isOwner} userName={name} onSignOut={onSignOut} onOpen={setOpenId} />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-outline-variant bg-white pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:left-0 md:right-auto md:w-24 md:border-r md:border-t-0 md:pt-20" aria-label="Main">
        <ul className="grid grid-cols-5 md:grid-cols-1 md:gap-2">
          {TABS.map((t) => {
            const on = tab === t.id;
            const sell = t.id === 'sell';
            return (
              <li key={t.id}>
                <button type="button" onClick={() => go(t.id)} aria-current={on ? 'page' : undefined} className="relative flex h-[4.5rem] w-full flex-col items-center justify-center gap-1 text-xs font-semibold" data-testid={`tab-${t.id}`}>
                  <span className={cx('grid h-8 w-14 place-items-center rounded-full transition', sell ? (on ? 'bg-primary text-white' : 'bg-primary/90 text-white') : on ? 'bg-primary-container text-on-primary-container' : 'text-on-surface-variant')}><t.icon className="h-5 w-5" /></span>
                  <span className={on ? 'text-on-surface' : 'text-on-surface-variant'}>{t.label}</span>
                  {t.id === 'stock' && low > 0 && <span className="absolute right-[calc(50%-1.6rem)] top-2 h-2.5 w-2.5 rounded-full bg-amber-500" aria-label={`${low} low`} />}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <ProductSheet id={openId} onClose={() => setOpenId(null)} isOwner={isOwner} />
      {adding && <ProductForm barcode={adding.barcode} onClose={() => setAdding(null)} />}
      <Scanner open={scan} onClose={() => setScan(false)} onCode={onCode} title="Find a product" />
    </div>
  );
}
