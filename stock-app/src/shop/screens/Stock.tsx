import { useMemo, useState } from 'react';
import { Boxes, Plus, Search } from 'lucide-react';
import { derive, fmtMoney, fmtQty, useShop } from '../store';
import { Button, Chip, Empty, Input, ProductBadge, Select, StatusDot } from '../ui';

type Sort = 'name' | 'qty' | 'value' | 'recent';

export default function Stock({ onOpen, onAdd, isOwner, initialStatus = 'all' }: { onOpen: (id: string) => void; onAdd: () => void; isOwner: boolean; initialStatus?: 'all' | 'low' | 'out' }) {
  const s = useShop();
  const d = derive(s);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [place, setPlace] = useState('all');
  const [status, setStatus] = useState<'all' | 'low' | 'out'>(initialStatus);
  const [sort, setSort] = useState<Sort>('name');
  const lastMove = useMemo(() => { const m = new Map<string, number>(); for (const x of s.movements) m.set(x.productId, x.at); return m; }, [s.movements]);

  const qtyIn = (id: string) => (place === 'all' ? d.total(id) : d.stock.get(id)?.get(place) || 0);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const r = d.products.filter((p) => {
      if (cat !== 'all' && p.category !== cat) return false;
      if (place !== 'all' && !d.stock.get(p.id)?.get(place)) return false;
      const st = d.status(p);
      if (status === 'low' && st === 'ok') return false;
      if (status === 'out' && st !== 'out') return false;
      return !t || p.name.toLowerCase().includes(t) || p.sku?.toLowerCase().includes(t) || p.barcode?.includes(t) || p.notes?.toLowerCase().includes(t);
    });
    const by: Record<Sort, (a: typeof r[0], b: typeof r[0]) => number> = {
      name: (a, b) => a.name.localeCompare(b.name),
      qty: (a, b) => qtyIn(a.id) - qtyIn(b.id),
      value: (a, b) => qtyIn(b.id) * b.cost - qtyIn(a.id) * a.cost,
      recent: (a, b) => (lastMove.get(b.id) || b.updatedAt) - (lastMove.get(a.id) || a.updatedAt),
    };
    return r.sort(by[sort]);
  }, [d, q, cat, place, status, sort, lastMove]);
  const units = rows.reduce((n, p) => n + Math.max(0, qtyIn(p.id)), 0);
  const value = rows.reduce((n, p) => n + Math.max(0, qtyIn(p.id)) * p.cost, 0);
  const low = d.products.filter((p) => d.status(p) !== 'ok').length;

  if (!d.products.length) return <Empty icon={<Boxes className="h-7 w-7" />} title="No products yet">Add what you sell, how many you have and where it's kept.<div className="mt-3"><Button onClick={onAdd} data-testid="add-first">Add your first product</Button></div></Empty>;

  return (
    <div className="space-y-3 pb-24">
      <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, code, barcode, notes" className="pl-10" aria-label="Search stock" data-testid="stock-search" /></div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        <Chip active={status === 'all'} onClick={() => setStatus('all')}>All</Chip>
        <Chip active={status === 'low'} onClick={() => setStatus('low')}>Low{low ? ` (${low})` : ''}</Chip>
        <Chip active={status === 'out'} onClick={() => setStatus('out')}>Out</Chip>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Select value={cat} onChange={(e) => setCat(e.target.value)} className="h-10 text-sm" aria-label="Category"><option value="all">All categories</option>{d.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select value={place} onChange={(e) => setPlace(e.target.value)} className="h-10 text-sm" aria-label="Place"><option value="all">All places</option>{d.places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-10 text-sm" aria-label="Sort"><option value="name">A–Z</option><option value="qty">Fewest first</option><option value="value">Most value</option><option value="recent">Recently changed</option></Select>
      </div>
      <p className="text-xs text-on-surface-variant" data-testid="stock-summary">{rows.length} product{rows.length === 1 ? '' : 's'} · {Number(units.toFixed(2))} units · worth {fmtMoney(value)} at cost</p>
      <ul className="divide-y divide-outline-variant overflow-hidden rounded-3xl bg-white shadow-sm" data-testid="stock-list">
        {rows.map((p) => {
          const where = [...(d.stock.get(p.id) || new Map()).entries()].filter(([, n]) => n !== 0).map(([pl, n]) => `${d.placeName(pl)} ${fmtQty(n, p.unit)}`).join(' · ');
          return (
            <li key={p.id}>
              <button type="button" onClick={() => onOpen(p.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-variant/60">
                <ProductBadge name={p.name} emoji={p.emoji} color={p.color} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-on-surface-variant">{where || 'None anywhere'} · {fmtMoney(p.price)}</span>
                </span>
                <span className="flex items-center gap-2 font-bold tabular-nums"><StatusDot s={d.status(p)} />{fmtQty(qtyIn(p.id), p.unit)}</span>
              </button>
            </li>
          );
        })}
        {!rows.length && <li className="p-8 text-center text-sm text-outline">Nothing matches.</li>}
      </ul>
      {isOwner && <button type="button" onClick={onAdd} className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 items-center gap-2 rounded-2xl bg-primary px-5 font-semibold text-white shadow-xl md:bottom-6" data-testid="add-product"><Plus className="h-5 w-5" /> Product</button>}
    </div>
  );
}
