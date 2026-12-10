import { useRef, useState } from 'react';
import { ChevronRight, Download, LogOut, MapPin, Share2, ShoppingBag, Store, Tags, Trash2, Upload } from 'lucide-react';
import { deleteCategory, deletePlace, derive, fmtMoney, fmtQty, getState, importBackup, saveCategory, savePlace, saveSettings, useShop } from '../store';
import type { TaxMode } from '../types';
import { Button, Field, Input, Select, Sheet, useToast } from '../ui';
import { download } from './Sales';

export type MorePage = 'reorder' | 'places' | 'categories' | 'settings' | null;

export default function More({ page, setPage, isOwner, userName, onSignOut, onOpen }: { page: MorePage; setPage: (p: MorePage) => void; isOwner: boolean; userName: string; onSignOut: () => void; onOpen: (id: string) => void }) {
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const Item = ({ icon: Icon, label, sub, onClick, testid }: { icon: typeof MapPin; label: string; sub?: string; onClick: () => void; testid?: string }) => (
    <li><button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-4 text-left hover:bg-surface-variant/60" data-testid={testid}><Icon className="h-5 w-5 text-primary" /><span className="flex-1"><span className="block font-medium">{label}</span>{sub && <span className="text-xs text-on-surface-variant">{sub}</span>}</span><ChevronRight className="h-5 w-5 text-outline" /></button></li>
  );
  const s = useShop();
  const d = derive(s);
  const low = d.products.filter((p) => d.status(p) !== 'ok').length;
  return (
    <div className="space-y-4 pb-24">
      <ul className="divide-y divide-outline-variant overflow-hidden rounded-3xl bg-white shadow-sm">
        <Item icon={ShoppingBag} label="Reorder list" sub={low ? `${low} product${low === 1 ? '' : 's'} to buy` : 'Nothing to reorder'} onClick={() => setPage('reorder')} testid="more-reorder" />
        <Item icon={MapPin} label="Places" sub={d.places.map((p) => p.name).join(', ')} onClick={() => setPage('places')} testid="more-places" />
        <Item icon={Tags} label="Categories" sub={`${d.categories.length} categories`} onClick={() => setPage('categories')} />
        {isOwner && <Item icon={Store} label="Shop settings" sub={`${s.settings.shopName} · ${s.settings.currency}`} onClick={() => setPage('settings')} testid="more-settings" />}
      </ul>
      <ul className="divide-y divide-outline-variant overflow-hidden rounded-3xl bg-white shadow-sm">
        <Item icon={Download} label="Back up everything" sub="Save a file you can import later" onClick={() => download(`shop-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(getState()), 'application/json')} />
        {isOwner && <Item icon={Upload} label="Import a backup" sub="Adds it to what is here; nothing is removed" onClick={() => file.current?.click()} />}
        <Item icon={Download} label="Stock list (CSV)" onClick={() => download(`stock-${new Date().toISOString().slice(0, 10)}.csv`, [['Product', 'Category', 'SKU', 'Barcode', 'Unit', 'Price', 'Cost', 'Total', ...d.places.map((p) => p.name)].join(','), ...d.products.map((p) => [JSON.stringify(p.name), JSON.stringify(d.categoryName(p.category)), p.sku || '', p.barcode || '', p.unit, p.price, p.cost, d.total(p.id), ...d.places.map((pl) => d.stock.get(p.id)?.get(pl.id) || 0)].join(','))].join('\n'))} />
      </ul>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { importBackup(JSON.parse(await f.text())); toast('Backup imported'); } catch (x: any) { toast(x.message || "Couldn't read that file"); } e.target.value = ''; }} />
      <div className="flex items-center justify-between rounded-3xl bg-white p-4 shadow-sm"><span className="text-sm">Signed in as <b>{userName}</b></span><Button variant="outline" onClick={onSignOut}><LogOut className="h-4 w-4" /> Sign out</Button></div>

      {page === 'reorder' && <Reorder onClose={() => setPage(null)} onOpen={onOpen} />}
      {page === 'places' && <NameList kind="place" onClose={() => setPage(null)} isOwner={isOwner} />}
      {page === 'categories' && <NameList kind="category" onClose={() => setPage(null)} isOwner={isOwner} />}
      {page === 'settings' && <ShopSettings onClose={() => setPage(null)} />}
    </div>
  );
}

function Reorder({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const s = useShop();
  const d = derive(s);
  const toast = useToast();
  const list = d.products.filter((p) => d.status(p) !== 'ok').map((p) => ({ p, have: d.total(p.id), buy: Math.max(p.reorderQty, p.reorderAt - d.total(p.id) + 1) }));
  const cost = list.reduce((n, x) => n + x.buy * x.p.cost, 0);
  const text = `${s.settings.shopName}: shopping list\n` + list.map((x) => `- ${x.p.name}: ${fmtQty(x.buy, x.p.unit)} (have ${fmtQty(x.have, x.p.unit)})`).join('\n') + `\nAbout ${fmtMoney(cost)}`;
  const share = async () => { try { if (navigator.share) await navigator.share({ title: 'Shopping list', text }); else { await navigator.clipboard.writeText(text); toast('List copied'); } } catch { /* cancelled */ } };
  return (
    <Sheet open onClose={onClose} title="Reorder list" footer={list.length ? <Button className="w-full" onClick={share}><Share2 className="h-4 w-4" /> Share list · about {fmtMoney(cost)}</Button> : undefined}>
      {list.length ? (
        <ul className="divide-y divide-outline-variant" data-testid="reorder-list">
          {list.map(({ p, have, buy }) => <li key={p.id}><button type="button" className="flex w-full items-center gap-3 py-3 text-left" onClick={() => onOpen(p.id)}><span className="flex-1"><span className="block font-medium">{p.name}</span><span className="text-xs text-on-surface-variant">Have {fmtQty(have, p.unit)} · low at {fmtQty(p.reorderAt, p.unit)}</span></span><span className="text-right"><span className="block font-bold tabular-nums">Buy {fmtQty(buy, p.unit)}</span><span className="text-xs text-outline">{fmtMoney(buy * p.cost)}</span></span></button></li>)}
        </ul>
      ) : <p className="py-8 text-center text-sm text-outline">Everything is above its low-stock level.</p>}
    </Sheet>
  );
}

function NameList({ kind, onClose, isOwner }: { kind: 'place' | 'category'; onClose: () => void; isOwner: boolean }) {
  const s = useShop();
  const d = derive(s);
  const toast = useToast();
  const [name, setName] = useState('');
  const list = kind === 'place' ? d.places : d.categories;
  const used = (id: string) => (kind === 'place' ? d.products.some((p) => (d.stock.get(p.id)?.get(id) || 0) !== 0) : d.products.some((p) => p.category === id));
  return (
    <Sheet open onClose={onClose} title={kind === 'place' ? 'Places' : 'Categories'}>
      {kind === 'place' && <p className="mb-3 text-sm text-on-surface-variant">Where stock is kept: shelves, storeroom, fridge, a van, another branch. The till sells from the place marked “till”.</p>}
      <ul className="divide-y divide-outline-variant rounded-2xl border border-outline-variant" data-testid={`${kind}-list`}>
        {list.map((x) => (
          <li key={x.id} className="flex items-center gap-2 px-3 py-2">
            <Input defaultValue={x.name} className="h-10 border-transparent" disabled={!isOwner} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== x.name) { kind === 'place' ? savePlace(v, x.id) : saveCategory(v, x.id); toast('Renamed'); } }} aria-label="Name" />
            {kind === 'place' && (s.settings.sellPlace === x.id ? <span className="shrink-0 rounded-full bg-primary-container px-2 py-1 text-xs text-on-primary-container">till</span> : isOwner && <Button size="sm" variant="ghost" onClick={() => { saveSettings({ sellPlace: x.id }); toast(`The till now sells from ${x.name}`); }}>Sell here</Button>)}
            {isOwner && <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-red-600 hover:bg-red-50 disabled:opacity-30" disabled={used(x.id) || s.settings.sellPlace === x.id || list.length <= 1} title={used(x.id) ? 'Still in use' : 'Remove'} onClick={() => { kind === 'place' ? deletePlace(x.id) : deleteCategory(x.id); toast('Removed'); }} aria-label={`Remove ${x.name}`}><Trash2 className="h-4 w-4" /></button>}
          </li>
        ))}
      </ul>
      {isOwner && <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; kind === 'place' ? savePlace(name) : saveCategory(name); toast(`Added ${name.trim()}`); setName(''); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'place' ? 'e.g. Fridge 2' : 'e.g. Bakery'} aria-label="New name" data-testid={`new-${kind}`} /><Button type="submit" disabled={!name.trim()}>Add</Button>
      </form>}
    </Sheet>
  );
}

const CURRENCIES = ['ZAR', 'USD', 'EUR', 'GBP', 'NGN', 'KES', 'GHS', 'BWP', 'NAD', 'ZMW', 'MZN', 'LSL', 'SZL', 'TZS', 'UGX', 'INR', 'AUD', 'CAD'];
function ShopSettings({ onClose }: { onClose: () => void }) {
  const s = useShop().settings;
  const toast = useToast();
  const [f, setF] = useState({ shopName: s.shopName, currency: s.currency, taxMode: s.taxMode, taxRate: String(s.taxRate), receiptNote: s.receiptNote });
  return (
    <Sheet open onClose={onClose} title="Shop settings" footer={<Button className="w-full" onClick={() => { saveSettings({ ...f, taxRate: Number(f.taxRate) || 0 }); toast('Settings saved'); onClose(); }} data-testid="save-settings">Save</Button>}>
      <div className="space-y-3">
        <Field label="Shop name"><Input value={f.shopName} onChange={(e) => setF({ ...f, shopName: e.target.value })} data-testid="shop-name" /></Field>
        <Field label="Currency"><Select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>{[...new Set([f.currency, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tax (VAT)"><Select value={f.taxMode} onChange={(e) => setF({ ...f, taxMode: e.target.value as TaxMode })}><option value="none">No tax</option><option value="included">Included in prices</option><option value="added">Added at the till</option></Select></Field>
          <Field label="Rate %"><Input inputMode="decimal" value={f.taxRate} disabled={f.taxMode === 'none'} onChange={(e) => setF({ ...f, taxRate: e.target.value })} /></Field>
        </div>
        <Field label="Note at the bottom of receipts"><Input value={f.receiptNote} onChange={(e) => setF({ ...f, receiptNote: e.target.value })} /></Field>
      </div>
    </Sheet>
  );
}
