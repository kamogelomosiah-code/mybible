import { useMemo, useState } from 'react';
import { ArrowRightLeft, ClipboardCheck, PackagePlus, Pencil, ScanLine, Trash2, TriangleAlert } from 'lucide-react';
import { countStock, deleteProduct, derive, fmtMoney, fmtQty, moveStock, receive, saveCategory, saveProduct, useShop, writeOff } from '../store';
import { UNITS, type MoveKind, type Product, type Unit } from '../types';
import { Button, COLORS, Field, Input, ProductBadge, Select, Sheet, StatusDot, cx, useToast } from '../ui';
import Scanner from '../Scanner';

const KIND: Record<MoveKind, string> = { opening: 'Opening stock', receive: 'Received', sale: 'Sold', void: 'Sale voided', count: 'Counted', move: 'Moved', writeoff: 'Written off' };
const when = (t: number) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

type Action = 'receive' | 'count' | 'move' | 'writeoff' | null;

/** Everything about one product: where it is, what happened to it, and what you can do. */
export function ProductSheet({ id, onClose, isOwner }: { id: string | null; onClose: () => void; isOwner: boolean }) {
  const s = useShop();
  const d = derive(s);
  const toast = useToast();
  const p = s.products.find((x) => x.id === id && !x.deleted);
  const [action, setAction] = useState<Action>(null);
  const [editing, setEditing] = useState(false);
  const history = useMemo(() => s.movements.filter((m) => m.productId === id).slice(-60).reverse(), [s.movements, id]);
  if (!p) return null;
  const byPlace = d.stock.get(p.id) || new Map<string, number>();
  const total = d.total(p.id);
  const status = d.status(p);
  const margin = p.price ? ((p.price - p.cost) / p.price) * 100 : 0;

  return (
    <>
      <Sheet open={!!id && !editing} onClose={() => { setAction(null); onClose(); }} title={p.name} wide>
        <div className="flex items-center gap-3">
          <ProductBadge name={p.name} emoji={p.emoji} color={p.color} size={56} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-on-surface-variant">{d.categoryName(p.category)}{p.sku ? ` · ${p.sku}` : ''}{p.barcode ? ` · ${p.barcode}` : ''}</p>
            <p className="mt-0.5 flex items-center gap-2 text-2xl font-bold tabular-nums"><StatusDot s={status} /> {fmtQty(total, p.unit)} <span className="text-sm font-normal text-on-surface-variant">in stock</span></p>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[['Price', fmtMoney(p.price)], ['Cost', fmtMoney(p.cost)], ['Margin', `${margin.toFixed(0)}%`]].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-surface-variant p-3"><dt className="text-xs text-on-surface-variant">{k}</dt><dd className="font-bold tabular-nums">{v}</dd></div>
          ))}
        </dl>
        {status !== 'ok' && <p className="mt-3 flex items-center gap-2 rounded-xl bg-secondary-container p-3 text-sm text-on-secondary-container"><TriangleAlert className="h-4 w-4" />{status === 'out' ? 'Out of stock.' : 'Running low.'} Reorder level {fmtQty(p.reorderAt, p.unit)}; suggested order {fmtQty(p.reorderQty, p.unit)}.</p>}

        <h3 className="mb-2 mt-5 text-sm font-bold">Where it is</h3>
        <ul className="divide-y divide-outline-variant rounded-2xl border border-outline-variant" data-testid="where">
          {d.places.map((pl) => (
            <li key={pl.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <span>{pl.name}{s.settings.sellPlace === pl.id && <span className="ml-2 rounded-full bg-primary-container px-2 py-0.5 text-xs text-on-primary-container">till</span>}</span>
              <span className={cx('font-semibold tabular-nums', (byPlace.get(pl.id) || 0) < 0 && 'text-red-600')}>{fmtQty(byPlace.get(pl.id) || 0, p.unit)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Button variant="tonal" onClick={() => setAction('receive')} data-testid="act-receive"><PackagePlus className="h-4 w-4" /> Receive</Button>
          <Button variant="tonal" onClick={() => setAction('count')} data-testid="act-count"><ClipboardCheck className="h-4 w-4" /> Count</Button>
          <Button variant="tonal" onClick={() => setAction('move')} disabled={d.places.length < 2} data-testid="act-move"><ArrowRightLeft className="h-4 w-4" /> Move</Button>
          <Button variant="tonal" onClick={() => setAction('writeoff')} data-testid="act-writeoff"><TriangleAlert className="h-4 w-4" /> Write off</Button>
        </div>
        {action && <StockAction key={action} kind={action} product={p} onDone={(msg) => { setAction(null); toast(msg); }} onCancel={() => setAction(null)} />}

        <h3 className="mb-2 mt-5 text-sm font-bold">History</h3>
        {history.length ? (
          <ul className="space-y-1 text-sm" data-testid="history">
            {history.map((m) => (
              <li key={m.id} className="flex items-baseline gap-2 rounded-xl px-2 py-1.5 odd:bg-surface-variant/60">
                <span className={cx('w-16 shrink-0 text-right font-semibold tabular-nums', m.qty < 0 ? 'text-red-600' : 'text-emerald-700')}>{m.qty > 0 ? '+' : ''}{fmtQty(m.qty, p.unit)}</span>
                <span className="min-w-0 flex-1">{KIND[m.kind]} · {d.placeName(m.placeId)}{m.note ? ` · ${m.note}` : ''}</span>
                <span className="shrink-0 text-xs text-outline">{when(m.at)} · {m.by}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-outline">Nothing yet.</p>}

        {isOwner && (
          <div className="mt-6 flex gap-2">
            <Button variant="outline" onClick={() => setEditing(true)} data-testid="edit-product"><Pencil className="h-4 w-4" /> Edit</Button>
            <Button variant="ghost" className="text-red-600" onClick={() => { if (confirm(`Delete ${p.name}? Its history stays in past sales.`)) { deleteProduct(p.id); toast(`Deleted ${p.name}`); onClose(); } }}><Trash2 className="h-4 w-4" /> Delete</Button>
          </div>
        )}
      </Sheet>
      {editing && <ProductForm product={p} onClose={() => setEditing(false)} />}
    </>
  );
}

function StockAction({ kind, product: p, onDone, onCancel }: { kind: Exclude<Action, null>; product: Product; onDone: (msg: string) => void; onCancel: () => void }) {
  const s = useShop();
  const d = derive(s);
  const till = s.settings.sellPlace || d.places[0]?.id;
  // Receive into the storeroom; move from wherever most is kept (not the till) to the till's shelf.
  const fullest = [...(d.stock.get(p.id) || new Map<string, number>()).entries()].filter(([id, n]) => id !== till && n > 0 && d.places.some((x) => x.id === id)).sort((a, b) => b[1] - a[1])[0]?.[0];
  const firstPlace = kind === 'receive' ? (d.places.find((x) => /store|back/i.test(x.name)) || d.places[0])?.id : kind === 'move' ? fullest || d.places.find((x) => x.id !== till)?.id : till;
  const [place, setPlace] = useState(firstPlace || '');
  const [to, setTo] = useState(kind === 'move' && firstPlace !== till ? till : d.places.find((x) => x.id !== firstPlace)?.id || '');
  const [qty, setQty] = useState(kind === 'count' ? String(d.stock.get(p.id)?.get(firstPlace || '') || 0) : '');
  const [cost, setCost] = useState(String(p.cost));
  const [note, setNote] = useState(kind === 'writeoff' ? 'Damaged' : '');
  const n = Number(qty);
  const valid = qty !== '' && Number.isFinite(n) && (kind === 'count' ? n >= 0 : n > 0) && (kind !== 'move' || (to && to !== place));
  const go = () => {
    const name = d.placeName(place);
    if (kind === 'receive') { receive(p.id, place, n, Number(cost) >= 0 ? Number(cost) : undefined, note || undefined); onDone(`Received ${fmtQty(n, p.unit)} × ${p.name} into ${name}`); }
    if (kind === 'count') { const diff = countStock(p.id, place, n, note || undefined); onDone(diff ? `${name}: ${p.name} set to ${fmtQty(n, p.unit)} (${diff > 0 ? '+' : ''}${diff})` : 'Count matches: nothing changed'); }
    if (kind === 'move') { moveStock(p.id, place, to, n); onDone(`Moved ${fmtQty(n, p.unit)} from ${name} to ${d.placeName(to)}`); }
    if (kind === 'writeoff') { writeOff(p.id, place, n, note || 'Written off'); onDone(`Wrote off ${fmtQty(n, p.unit)} × ${p.name}`); }
  };
  const title = { receive: 'Receive a delivery', count: 'Count what is really there', move: 'Move stock', writeoff: 'Write off (damaged, expired, lost)' }[kind];
  return (
    <form className="mt-3 space-y-3 rounded-2xl border border-primary/30 bg-primary-container/40 p-4" onSubmit={(e) => { e.preventDefault(); if (valid) go(); }} data-testid="stock-action">
      <p className="text-sm font-bold">{title}</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label={kind === 'move' ? 'From' : 'Place'}><Select value={place} onChange={(e) => { setPlace(e.target.value); if (kind === 'count') setQty(String(d.stock.get(p.id)?.get(e.target.value) || 0)); }}>{d.places.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
        {kind === 'move' ? <Field label="To"><Select value={to} onChange={(e) => setTo(e.target.value)}>{d.places.filter((x) => x.id !== place).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
          : <Field label={kind === 'count' ? `Counted (${p.unit})` : `Quantity (${p.unit})`}><Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus aria-label="Quantity" /></Field>}
        {kind === 'move' && <Field label={`Quantity (${p.unit})`}><Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus aria-label="Quantity" /></Field>}
        {kind === 'receive' && <Field label="Cost per unit"><Input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>}
        {kind !== 'move' && <Field label={kind === 'writeoff' ? 'Reason' : 'Note (optional)'} className="col-span-2"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === 'receive' ? 'Supplier, invoice number…' : ''} /></Field>}
      </div>
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={!valid} data-testid="action-save">Save</Button></div>
    </form>
  );
}

/** Add or edit a product. */
export function ProductForm({ product, onClose, barcode }: { product?: Product; onClose: () => void; barcode?: string }) {
  const s = useShop();
  const d = derive(s);
  const toast = useToast();
  const [f, setF] = useState({
    name: product?.name || '', category: product?.category || d.categories[0]?.id || '', newCategory: '',
    price: product ? String(product.price) : '', cost: product ? String(product.cost) : '', unit: (product?.unit || 'each') as Unit,
    reorderAt: String(product?.reorderAt ?? 5), reorderQty: String(product?.reorderQty ?? 12),
    sku: product?.sku || '', barcode: product?.barcode || barcode || '', emoji: product?.emoji || '', color: product?.color || '', notes: product?.notes || '',
    openQty: '', openPlace: s.settings.sellPlace || d.places[0]?.id || '',
  });
  const [scan, setScan] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const dupe = f.barcode && d.products.find((x) => x.barcode === f.barcode && x.id !== product?.id);
  const valid = f.name.trim() && Number(f.price) >= 0 && f.price !== '' && !dupe;
  const save = () => {
    let category = f.category;
    if (category === '__new' && f.newCategory.trim()) category = saveCategory(f.newCategory).id;
    const saved = saveProduct({
      id: product?.id, name: f.name.trim(), category, price: Number(f.price) || 0, cost: Number(f.cost) || 0, unit: f.unit,
      reorderAt: Number(f.reorderAt) || 0, reorderQty: Number(f.reorderQty) || 0, sku: f.sku.trim() || undefined, barcode: f.barcode.trim() || undefined,
      emoji: f.emoji.trim() || undefined, color: f.color || undefined, notes: f.notes.trim() || undefined,
    }, !product && Number(f.openQty) > 0 ? { qty: Number(f.openQty), placeId: f.openPlace } : undefined);
    toast(product ? `Saved ${saved.name}` : `Added ${saved.name}`);
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={product ? `Edit ${product.name}` : 'New product'} wide footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={!valid} data-testid="save-product">{product ? 'Save' : 'Add product'}</Button></div>}>
      <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); if (valid) save(); }}>
        <Field label="Name" className="col-span-2"><Input value={f.name} onChange={set('name')} autoFocus placeholder="e.g. Coca-Cola 2L" data-testid="f-name" /></Field>
        <Field label="Selling price"><Input inputMode="decimal" value={f.price} onChange={set('price')} placeholder="0.00" data-testid="f-price" /></Field>
        <Field label="Cost price" hint="What one costs you"><Input inputMode="decimal" value={f.cost} onChange={set('cost')} placeholder="0.00" data-testid="f-cost" /></Field>
        <Field label="Category">
          <Select value={f.category} onChange={set('category')}>{d.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="__new">+ New category…</option></Select>
        </Field>
        <Field label="Sold per"><Select value={f.unit} onChange={set('unit')}>{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</Select></Field>
        {f.category === '__new' && <Field label="New category name" className="col-span-2"><Input value={f.newCategory} onChange={set('newCategory')} /></Field>}
        <Field label="Low stock at" hint="Warn at or below"><Input inputMode="decimal" value={f.reorderAt} onChange={set('reorderAt')} /></Field>
        <Field label="Usual order" hint="For the reorder list"><Input inputMode="decimal" value={f.reorderQty} onChange={set('reorderQty')} /></Field>
        <Field label="Barcode" className="col-span-2">
          <div className="flex gap-2"><Input value={f.barcode} onChange={set('barcode')} inputMode="numeric" placeholder="Scan or type" data-testid="f-barcode" /><Button variant="outline" onClick={() => setScan(true)} aria-label="Scan barcode"><ScanLine className="h-4 w-4" /></Button></div>
          {dupe && <span className="mt-1 block text-xs text-red-600">{dupe.name} already has this barcode.</span>}
        </Field>
        <Field label="SKU / code (optional)"><Input value={f.sku} onChange={set('sku')} /></Field>
        <Field label="Emoji for the till (optional)"><Input value={f.emoji} onChange={set('emoji')} maxLength={4} placeholder="🥤" /></Field>
        <div className="col-span-2">
          <span className="mb-1 block text-xs font-semibold text-on-surface-variant">Colour</span>
          <div className="flex flex-wrap gap-2">{['', ...COLORS].map((c) => <button key={c || 'auto'} type="button" onClick={() => setF((x) => ({ ...x, color: c }))} className={cx('h-9 w-9 rounded-full border-2', f.color === c ? 'border-on-surface' : 'border-transparent')} style={{ background: c || 'conic-gradient(#2E7D32,#1565C0,#C62828,#EF6C00,#2E7D32)' }} aria-label={c || 'Automatic colour'} />)}</div>
        </div>
        {!product && (
          <>
            <Field label="Opening stock (optional)"><Input inputMode="decimal" value={f.openQty} onChange={set('openQty')} placeholder="0" data-testid="f-open" /></Field>
            <Field label="Kept at"><Select value={f.openPlace} onChange={set('openPlace')}>{d.places.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
          </>
        )}
        <Field label="Notes" className="col-span-2"><Input value={f.notes} onChange={set('notes')} placeholder="Supplier, size, where to find it…" /></Field>
        <button type="submit" hidden />
      </form>
      <Scanner open={scan} onClose={() => setScan(false)} onCode={(c) => { setF((x) => ({ ...x, barcode: c })); setScan(false); }} />
    </Sheet>
  );
}
