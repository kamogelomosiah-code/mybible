import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Banknote, CreditCard, Printer, ScanLine, Search, Share2, ShoppingCart, Smartphone, Trash2, Wallet } from 'lucide-react';
import { checkout, derive, fmtMoney, fmtQty, totals, useShop, type CartLine } from '../store';
import type { PayMethod, Sale } from '../types';
import { Button, Chip, Empty, Input, ProductBadge, Sheet, Stepper, cx, useToast } from '../ui';
import Scanner from '../Scanner';

const METHODS: Array<{ id: PayMethod; label: string; icon: typeof Banknote }> = [
  { id: 'cash', label: 'Cash', icon: Banknote }, { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'mobile', label: 'Mobile money', icon: Smartphone }, { id: 'other', label: 'Other', icon: Wallet },
];

export default function Sell({ onAddProduct }: { onAddProduct: (barcode?: string) => void }) {
  const s = useShop();
  const d = derive(s);
  const toast = useToast();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState<{ kind: 'amount' | 'percent'; value: number }>({ kind: 'amount', value: 0 });
  const [cartOpen, setCartOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [scan, setScan] = useState(false);
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const search = useRef<HTMLInputElement>(null);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return d.products.filter((p) => (cat === 'all' || p.category === cat) && (!t || p.name.toLowerCase().includes(t) || p.sku?.toLowerCase().includes(t) || p.barcode === t));
  }, [d.products, q, cat]);
  const usedCats = d.categories.filter((c) => d.products.some((p) => p.category === c.id));
  const sum = totals(cart, discount, s.settings);
  const count = cart.reduce((n, l) => n + l.qty, 0);
  const inCart = (id: string) => cart.find((l) => l.productId === id)?.qty || 0;

  const add = (id: string, n = 1) => {
    const p = d.products.find((x) => x.id === id);
    if (!p) return;
    setCart((c) => (c.some((l) => l.productId === id) ? c.map((l) => (l.productId === id ? { ...l, qty: +(l.qty + n).toFixed(3) } : l)) : [...c, { productId: id, qty: n, price: p.price }]));
    navigator.vibrate?.(15);
    if (d.total(id) - inCart(id) - n < 0) toast(`${p.name}: stock shows none left. The sale still goes through. Count it later.`);
  };
  const setQty = (id: string, qty: number) => setCart((c) => (qty <= 0 ? c.filter((l) => l.productId !== id) : c.map((l) => (l.productId === id ? { ...l, qty } : l))));
  const byCode = (code: string) => {
    const p = d.products.find((x) => x.barcode === code || x.sku?.toLowerCase() === code.toLowerCase());
    if (p) { add(p.id); toast(`Added ${p.name}`); return true; }
    return false;
  };

  const done = (sale: Sale) => {
    setPaying(false); setCartOpen(false); setCart([]); setDiscount({ kind: 'amount', value: 0 }); setReceipt(sale);
  };

  const cartBody = (testid: string) => (
    <div className="space-y-3" data-testid={testid}>
      {cart.length === 0 ? <p className="py-8 text-center text-sm text-outline">Tap products to add them.</p> : (
        <ul className="divide-y divide-outline-variant">
          {cart.map((l) => {
            const p = d.products.find((x) => x.id === l.productId);
            return (
              <li key={l.productId} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{p?.name}</p><p className="text-xs text-on-surface-variant">{fmtMoney(l.price)} {p?.unit !== 'each' ? `per ${p?.unit}` : 'each'}</p></div>
                <Stepper value={l.qty} onChange={(n) => setQty(l.productId, n)} step={p?.unit === 'kg' || p?.unit === 'l' ? 0.5 : 1} />
                <span className="w-20 text-right font-semibold tabular-nums">{fmtMoney(l.qty * l.price)}</span>
              </li>
            );
          })}
        </ul>
      )}
      {cart.length > 0 && (
        <>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-on-surface-variant">Discount</span>
            <Input inputMode="decimal" className="h-10 w-24" value={discount.value || ''} placeholder="0" onChange={(e) => setDiscount((x) => ({ ...x, value: Number(e.target.value) || 0 }))} aria-label="Discount" />
            <Chip active={discount.kind === 'amount'} onClick={() => setDiscount((x) => ({ ...x, kind: 'amount' }))}>{s.settings.currency}</Chip>
            <Chip active={discount.kind === 'percent'} onClick={() => setDiscount((x) => ({ ...x, kind: 'percent' }))}>%</Chip>
            <button type="button" className="ml-auto grid h-10 w-10 place-items-center rounded-full text-red-600 hover:bg-red-50" onClick={() => setCart([])} aria-label="Clear the sale"><Trash2 className="h-4 w-4" /></button>
          </div>
          <Totals sum={sum} />
        </>
      )}
    </div>
  );

  return (
    <div className="md:grid md:grid-cols-[1fr_380px] md:gap-5">
      <div className="pb-28 md:pb-4">
        <div className="sticky top-14 z-10 -mx-4 space-y-2 bg-neutral-100/95 px-4 pb-2 pt-1 backdrop-blur">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim() && byCode(q.trim())) setQ(''); else if (list.length === 1) { add(list[0].id); setQ(''); } }}>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline" />
              <Input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or scan" className="pl-10" aria-label="Search products" data-testid="sell-search" />
            </div>
            <Button variant="outline" className="h-12 w-12 px-0" onClick={() => setScan(true)} aria-label="Scan a barcode"><ScanLine className="h-5 w-5" /></Button>
          </form>
          {usedCats.length > 1 && <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4"><Chip active={cat === 'all'} onClick={() => setCat('all')}>All</Chip>{usedCats.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</Chip>)}</div>}
        </div>
        {d.products.length === 0 ? (
          <Empty icon={<ShoppingCart className="h-7 w-7" />} title="Nothing to sell yet">Add your products first. <div className="mt-3"><Button onClick={() => onAddProduct()}>Add a product</Button></div></Empty>
        ) : list.length === 0 ? <p className="py-10 text-center text-sm text-outline">Nothing matches “{q}”.</p> : (
          <ul className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4" data-testid="sell-grid">
            {list.map((p) => {
              const left = d.total(p.id) - inCart(p.id);
              const n = inCart(p.id);
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => add(p.id)} className={cx('relative flex h-full w-full flex-col items-start gap-2 rounded-2xl border bg-white p-3 text-left shadow-sm transition active:scale-[0.97]', n ? 'border-primary ring-2 ring-primary/30' : 'border-transparent')} aria-label={`Add ${p.name}`}>
                    <ProductBadge name={p.name} emoji={p.emoji} color={p.color} size={40} />
                    <span className="line-clamp-2 text-sm font-semibold leading-tight">{p.name}</span>
                    <span className="mt-auto flex w-full items-baseline justify-between gap-1">
                      <span className="font-bold tabular-nums">{fmtMoney(p.price)}</span>
                      <span className={cx('text-xs tabular-nums', left <= 0 ? 'font-semibold text-red-600' : left <= p.reorderAt ? 'text-amber-700' : 'text-outline')}>{left <= 0 ? 'none left' : `${fmtQty(left, p.unit)} left`}</span>
                    </span>
                    {n > 0 && <span className="absolute right-2 top-2 grid h-7 min-w-7 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-white">{n}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Wide screens: the sale beside the products */}
      <aside className="sticky top-20 hidden h-[calc(100dvh-6rem)] flex-col rounded-3xl bg-white p-4 shadow-sm md:flex">
        <h2 className="mb-2 text-lg font-bold">Current sale</h2>
        <div className="flex-1 overflow-y-auto">{cartBody('cart-wide')}</div>
        <Button size="lg" className="mt-3 w-full" disabled={!cart.length} onClick={() => setPaying(true)} data-testid="charge-wide">Charge {fmtMoney(sum.total)}</Button>
      </aside>

      {/* Phones: a bar above the tabs */}
      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 px-3 md:hidden">
          <div className="flex items-center gap-2 rounded-2xl bg-neutral-900 p-2 pl-4 text-white shadow-2xl">
            <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setCartOpen(true)} data-testid="open-cart">
              <ShoppingCart className="h-5 w-5" /><span className="truncate text-sm">{Number(count.toFixed(2))} item{count === 1 ? '' : 's'} · <b className="tabular-nums">{fmtMoney(sum.total)}</b></span>
            </button>
            <Button onClick={() => setPaying(true)} data-testid="charge">Charge</Button>
          </div>
        </div>
      )}

      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} title="Current sale" footer={<Button size="lg" className="w-full" disabled={!cart.length} onClick={() => setPaying(true)}>Charge {fmtMoney(sum.total)}</Button>}>{cartBody('cart')}</Sheet>
      {paying && <Pay total={sum.total} onCancel={() => setPaying(false)} onPaid={(method, paid) => done(checkout(cart, discount, method, paid))} />}
      {receipt && <Receipt sale={receipt} onClose={() => { setReceipt(null); search.current?.focus(); }} />}
      <Scanner open={scan} onClose={() => setScan(false)} onCode={(c) => { setScan(false); if (!byCode(c)) { toast(`No product with barcode ${c}`); onAddProduct(c); } }} />
    </div>
  );
}

function Totals({ sum }: { sum: ReturnType<typeof totals> }) {
  const s = useShop().settings;
  return (
    <dl className="space-y-1 rounded-2xl bg-surface-variant p-3 text-sm tabular-nums">
      <div className="flex justify-between"><dt>Subtotal</dt><dd>{fmtMoney(sum.subtotal)}</dd></div>
      {sum.discount > 0 && <div className="flex justify-between text-emerald-700"><dt>Discount</dt><dd>−{fmtMoney(sum.discount)}</dd></div>}
      {s.taxMode !== 'none' && <div className="flex justify-between text-on-surface-variant"><dt>Tax {s.taxRate}%{s.taxMode === 'included' ? ' (included)' : ''}</dt><dd>{fmtMoney(sum.tax)}</dd></div>}
      <div className="flex justify-between pt-1 text-lg font-bold"><dt>Total</dt><dd data-testid="total">{fmtMoney(sum.total)}</dd></div>
    </dl>
  );
}

function Pay({ total, onCancel, onPaid }: { total: number; onCancel: () => void; onPaid: (m: PayMethod, paid: number) => void }) {
  const [method, setMethod] = useState<PayMethod>('cash');
  const [given, setGiven] = useState('');
  const paid = Number(given) || 0;
  const quick = [...new Set([total, ...[10, 20, 50, 100, 200, 500].map((b) => Math.ceil(total / b) * b)])].filter((x) => x >= total).slice(0, 5);
  const ok = method !== 'cash' || paid >= total - 0.001;
  return (
    <Sheet open onClose={onCancel} title={`Charge ${fmtMoney(total)}`} footer={<Button size="lg" className="w-full" disabled={!ok} onClick={() => onPaid(method, method === 'cash' ? paid : total)} data-testid="complete-sale">{method === 'cash' && paid > total ? `Give ${fmtMoney(paid - total)} change · Done` : 'Complete sale'}</Button>}>
      <div className="grid grid-cols-2 gap-2">
        {METHODS.map((m) => (
          <button key={m.id} type="button" onClick={() => setMethod(m.id)} className={cx('flex h-16 items-center gap-3 rounded-2xl border-2 px-4 font-semibold', method === m.id ? 'border-primary bg-primary-container text-on-primary-container' : 'border-outline-variant')} data-testid={`pay-${m.id}`}>
            <m.icon className="h-5 w-5" />{m.label}
          </button>
        ))}
      </div>
      {method === 'cash' && (
        <div className="mt-4 space-y-3">
          <Input inputMode="decimal" value={given} onChange={(e) => setGiven(e.target.value)} placeholder="Cash received" className="h-14 text-xl font-bold" autoFocus aria-label="Cash received" data-testid="cash-given" />
          <div className="flex flex-wrap gap-2">{quick.map((v) => <Chip key={v} active={paid === v} onClick={() => setGiven(String(v))}>{v === total ? 'Exact' : fmtMoney(v)}</Chip>)}</div>
          {paid > 0 && <p className={cx('rounded-2xl p-4 text-center text-lg font-bold', paid >= total ? 'bg-primary-container text-on-primary-container' : 'bg-red-50 text-red-700')} data-testid="change">{paid >= total ? `Change: ${fmtMoney(paid - total)}` : `${fmtMoney(total - paid)} still to pay`}</p>}
        </div>
      )}
    </Sheet>
  );
}

export function receiptText(sale: Sale, shop: string, note: string) {
  const lines = sale.lines.map((l) => `${l.qty} × ${l.name}  ${fmtMoney(l.qty * l.price)}`);
  return [shop, new Date(sale.at).toLocaleString(), `Sale ${sale.no}`, '', ...lines, '', sale.discount ? `Discount −${fmtMoney(sale.discount)}` : '', sale.tax ? `Tax ${fmtMoney(sale.tax)}` : '', `TOTAL ${fmtMoney(sale.total)}`, `Paid (${sale.method}) ${fmtMoney(sale.paid)}`, sale.change ? `Change ${fmtMoney(sale.change)}` : '', '', note].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
}

export function Receipt({ sale, onClose, footer }: { sale: Sale; onClose: () => void; footer?: ReactNode }) {
  const s = useShop().settings;
  const toast = useToast();
  const text = receiptText(sale, s.shopName, s.receiptNote);
  const share = async () => {
    try { if (navigator.share) await navigator.share({ title: `Receipt ${sale.no}`, text }); else { await navigator.clipboard.writeText(text); toast('Receipt copied'); } } catch { /* cancelled */ }
  };
  const print = () => {
    const w = window.open('', '_blank', 'width=380,height=600');
    if (!w) return;
    w.document.write(`<pre style="font:14px/1.4 ui-monospace,monospace;white-space:pre-wrap">${text.replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'))}</pre>`);
    w.document.close(); w.print();
  };
  return (
    <Sheet open onClose={onClose} title={sale.voided ? `Sale ${sale.no} (voided)` : 'Sale complete'} footer={footer ?? <div className="grid grid-cols-3 gap-2"><Button variant="outline" onClick={share}><Share2 className="h-4 w-4" /> Share</Button><Button variant="outline" onClick={print}><Printer className="h-4 w-4" /> Print</Button><Button onClick={onClose} data-testid="new-sale">New sale</Button></div>}>
      <div className={cx('rounded-2xl border border-dashed border-outline p-4 font-mono text-sm', sale.voided && 'opacity-60')} data-testid="receipt">
        <p className="text-center font-bold">{s.shopName}</p>
        <p className="text-center text-xs text-on-surface-variant">{new Date(sale.at).toLocaleString()} · {sale.no} · {sale.by}</p>
        <ul className="my-3 space-y-1">{sale.lines.map((l, i) => <li key={i} className="flex justify-between gap-2"><span>{l.qty} × {l.name}</span><span className="tabular-nums">{fmtMoney(l.qty * l.price)}</span></li>)}</ul>
        <div className="space-y-0.5 border-t border-dashed border-outline pt-2 tabular-nums">
          {sale.discount > 0 && <p className="flex justify-between"><span>Discount</span><span>−{fmtMoney(sale.discount)}</span></p>}
          {sale.tax > 0 && <p className="flex justify-between"><span>Tax</span><span>{fmtMoney(sale.tax)}</span></p>}
          <p className="flex justify-between text-base font-bold"><span>Total</span><span>{fmtMoney(sale.total)}</span></p>
          <p className="flex justify-between"><span>Paid · {sale.method}</span><span>{fmtMoney(sale.paid)}</span></p>
          {sale.change > 0 && <p className="flex justify-between font-bold"><span>Change</span><span>{fmtMoney(sale.change)}</span></p>}
        </div>
        {sale.voided && <p className="mt-2 text-center font-bold text-red-600">VOIDED: {sale.voided.reason}</p>}
        {s.receiptNote && <p className="mt-3 text-center text-xs">{s.receiptNote}</p>}
      </div>
    </Sheet>
  );
}
