// The shop's data on this device: saved in the browser first (works offline), shared through the
// server when it can, and merged record by record so nothing done on another phone is lost.
import { useSyncExternalStore } from 'react';
import type { Category, Movement, MoveKind, PayMethod, Place, Product, Sale, SaleLine, Settings, ShopState } from './types';
import { isShopState, mergeStates } from './merge';
import { authFetch } from '../lib/api';

const KEY = 'shop_v2';
const DIRTY = 'shop_v2_dirty';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const now = () => Date.now();

// ---------- Start-up data ----------

function freshState(): ShopState {
  const t = now();
  const places: Place[] = [
    { id: 'shop', name: 'Shop floor', updatedAt: t },
    { id: 'store', name: 'Storeroom', updatedAt: t },
  ];
  const categories: Category[] = ['Drinks', 'Snacks', 'Groceries', 'Household', 'Other'].map((name) => ({ id: slug(name), name, updatedAt: t }));
  return { v: 2, products: [], places, categories, movements: [], sales: [], settings: { shopName: 'My Shop', currency: 'ZAR', taxMode: 'none', taxRate: 15, receiptNote: 'Thank you for shopping with us!', sellPlace: 'shop', updatedAt: 0 } };
}
const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || uid();

/** The old cafeteria app's stock becomes products with an opening stock at their old location. */
function fromOldApp(): ShopState | null {
  let items: any[] | null = null;
  try { items = JSON.parse(localStorage.getItem('functionhead_inventory') || 'null'); } catch { /* none */ }
  if (!Array.isArray(items) || !items.length) return null;
  return convertOld(items, localStorage.getItem('uj_currency') || 'ZAR');
}
export function convertOld(items: any[], currency = 'ZAR'): ShopState {
  const s = freshState();
  const t = now();
  s.settings = { ...s.settings, currency, shopName: 'UJ Cafeteria', updatedAt: 1 };
  const place = (name: string) => {
    const n = String(name || 'Storeroom').trim();
    let p = s.places.find((x) => x.name.toLowerCase() === n.toLowerCase());
    if (!p) s.places.push((p = { id: slug(n), name: n, updatedAt: t }));
    return p.id;
  };
  const cat = (name: string) => {
    const n = String(name || 'Other').trim();
    let c = s.categories.find((x) => x.name.toLowerCase() === n.toLowerCase());
    if (!c) s.categories.push((c = { id: slug(n), name: n, updatedAt: t }));
    return c.id;
  };
  for (const it of items) {
    const id = `old-${it.id}`;
    s.products.push({ id, name: String(it.name || 'Item'), category: cat(it.category), price: Number(it.retailPrice ?? it.price) || 0, cost: Number(it.costPrice) || 0, unit: 'each', reorderAt: Number(it.lowStockThreshold ?? it.minThreshold) || 0, reorderQty: Math.max(1, (Number(it.minThreshold) || 5) * 2), sku: it.sku || undefined, createdAt: t, updatedAt: t });
    const q = Number(it.quantity) || 0;
    if (q) s.movements.push({ id: `old-open-${it.id}`, productId: id, placeId: place(it.location), qty: q, kind: 'opening', at: t, by: 'Import', updatedAt: t });
  }
  return s;
}

function load(): ShopState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (isShopState(s)) return s;
  } catch { /* broken copy */ }
  return fromOldApp() || freshState();
}

// ---------- The store ----------

let state: ShopState = load();
let derivedCache: Derived | null = null;
const listeners = new Set<() => void>();
const emit = () => { derivedCache = null; listeners.forEach((l) => l()); };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full */ } };

export function useShop(): ShopState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
}
export const getState = () => state;

let me = 'Someone';
export const setActor = (name: string) => { me = name; };

function commit(next: ShopState) {
  state = next;
  save();
  try { localStorage.setItem(DIRTY, '1'); } catch { /* ignore */ }
  emit();
  schedulePush();
}

// ---------- Worked-out numbers ----------

export interface Derived {
  /** product id → place id → quantity */
  stock: Map<string, Map<string, number>>;
  total: (productId: string) => number;
  products: Product[]; // not deleted, sorted by name
  places: Place[];
  categories: Category[];
  placeName: (id: string) => string;
  categoryName: (id: string) => string;
  status: (p: Product) => 'ok' | 'low' | 'out';
}

export function derive(s: ShopState = state): Derived {
  if (s === state && derivedCache) return derivedCache;
  const stock = new Map<string, Map<string, number>>();
  for (const m of s.movements) {
    const byPlace = stock.get(m.productId) || new Map<string, number>();
    byPlace.set(m.placeId, round((byPlace.get(m.placeId) || 0) + m.qty));
    stock.set(m.productId, byPlace);
  }
  const total = (id: string) => round([...(stock.get(id)?.values() || [])].reduce((a, b) => a + b, 0));
  const places = s.places.filter((p) => !p.deleted);
  const categories = s.categories.filter((c) => !c.deleted).sort((a, b) => a.name.localeCompare(b.name));
  const pn = new Map(s.places.map((p) => [p.id, p.name]));
  const cn = new Map(s.categories.map((c) => [c.id, c.name]));
  const d: Derived = {
    stock, total,
    products: s.products.filter((p) => !p.deleted).sort((a, b) => a.name.localeCompare(b.name)),
    places, categories,
    placeName: (id) => pn.get(id) || 'Unknown place',
    categoryName: (id) => cn.get(id) || 'Other',
    status: (p) => { const q = total(p.id); return q <= 0 ? 'out' : q <= p.reorderAt ? 'low' : 'ok'; },
  };
  if (s === state) derivedCache = d;
  return d;
}
const round = (n: number) => Math.round(n * 1000) / 1000;

// ---------- Changes ----------

const move = (productId: string, placeId: string, qty: number, kind: MoveKind, extra: Partial<Movement> = {}): Movement =>
  ({ id: uid(), productId, placeId, qty: round(qty), kind, at: now(), by: me, updatedAt: now(), ...extra });

export function saveProduct(p: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }, opening?: { qty: number; placeId: string }) {
  const t = now();
  const existing = p.id ? state.products.find((x) => x.id === p.id) : undefined;
  const product: Product = { ...existing, ...p, id: p.id || uid(), createdAt: existing?.createdAt || t, updatedAt: t } as Product;
  const movements = opening && opening.qty ? [...state.movements, move(product.id, opening.placeId, opening.qty, 'opening', { unitCost: product.cost })] : state.movements;
  commit({ ...state, products: [...state.products.filter((x) => x.id !== product.id), product], movements });
  return product;
}
export function deleteProduct(id: string) {
  commit({ ...state, products: state.products.map((p) => (p.id === id ? { ...p, deleted: true, updatedAt: now() } : p)) });
}

export function receive(productId: string, placeId: string, qty: number, unitCost?: number, note?: string) {
  let products = state.products;
  if (unitCost !== undefined && unitCost >= 0) products = products.map((p) => (p.id === productId && p.cost !== unitCost ? { ...p, cost: unitCost, updatedAt: now() } : p));
  commit({ ...state, products, movements: [...state.movements, move(productId, placeId, qty, 'receive', { unitCost, note })] });
}
/** Sets the real number on a shelf (records the difference). */
export function countStock(productId: string, placeId: string, counted: number, note?: string) {
  const have = derive().stock.get(productId)?.get(placeId) || 0;
  const diff = round(counted - have);
  if (!diff) return 0;
  commit({ ...state, movements: [...state.movements, move(productId, placeId, diff, 'count', { note: note || `Counted ${counted}` })] });
  return diff;
}
export function moveStock(productId: string, from: string, to: string, qty: number) {
  const id = uid();
  commit({ ...state, movements: [...state.movements, move(productId, from, -qty, 'move', { note: `To ${derive().placeName(to)}`, id: id + 'a' }), move(productId, to, qty, 'move', { note: `From ${derive().placeName(from)}`, id: id + 'b' })] });
}
export function writeOff(productId: string, placeId: string, qty: number, reason: string) {
  commit({ ...state, movements: [...state.movements, move(productId, placeId, -qty, 'writeoff', { note: reason })] });
}

export interface CartLine { productId: string; qty: number; price: number }
export function totals(lines: CartLine[], discount: { kind: 'amount' | 'percent'; value: number }, s: Settings = state.settings) {
  const subtotal = money(lines.reduce((t, l) => t + l.qty * l.price, 0));
  const disc = money(Math.min(subtotal, discount.kind === 'percent' ? (subtotal * Math.max(0, discount.value)) / 100 : Math.max(0, discount.value)));
  const after = subtotal - disc;
  const rate = s.taxRate / 100;
  const tax = s.taxMode === 'added' ? money(after * rate) : s.taxMode === 'included' ? money(after - after / (1 + rate)) : 0;
  const total = money(s.taxMode === 'added' ? after + tax : after);
  return { subtotal, discount: disc, tax, total };
}
const money = (n: number) => Math.round(n * 100) / 100;

export function checkout(lines: CartLine[], discount: { kind: 'amount' | 'percent'; value: number }, method: PayMethod, paid: number): Sale {
  const d = derive();
  const t = now();
  const placeId = state.settings.sellPlace && d.places.some((p) => p.id === state.settings.sellPlace) ? state.settings.sellPlace : d.places[0]?.id || 'shop';
  const sum = totals(lines, discount);
  const saleLines: SaleLine[] = lines.map((l) => {
    const p = state.products.find((x) => x.id === l.productId)!;
    return { productId: l.productId, name: p?.name || 'Item', qty: l.qty, price: l.price, cost: p?.cost || 0, unit: p?.unit || 'each' };
  });
  const id = uid();
  const sale: Sale = {
    id, no: saleNumber(t), at: t, by: me, placeId, lines: saleLines, ...sum, method,
    paid: method === 'cash' ? Math.max(paid, sum.total) : sum.total,
    change: method === 'cash' ? money(Math.max(0, paid - sum.total)) : 0,
    updatedAt: t,
  };
  const out = saleLines.map((l) => move(l.productId, placeId, -l.qty, 'sale', { saleId: id }));
  commit({ ...state, sales: [...state.sales, sale], movements: [...state.movements, ...out] });
  return sale;
}
const saleNumber = (t: number) => {
  const d = new Date(t);
  return `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
};

export function voidSale(id: string, reason: string) {
  const sale = state.sales.find((s) => s.id === id);
  if (!sale || sale.voided) return;
  const back = sale.lines.map((l) => move(l.productId, sale.placeId, l.qty, 'void', { saleId: id, note: reason }));
  commit({ ...state, sales: state.sales.map((s) => (s.id === id ? { ...s, voided: { at: now(), by: me, reason }, updatedAt: now() } : s)), movements: [...state.movements, ...back] });
}

export function savePlace(name: string, id?: string) {
  const t = now();
  const place: Place = { id: id || slug(name) + '-' + uid().slice(-4), name: name.trim(), updatedAt: t };
  commit({ ...state, places: [...state.places.filter((p) => p.id !== place.id), place] });
  return place;
}
export function deletePlace(id: string) { commit({ ...state, places: state.places.map((p) => (p.id === id ? { ...p, deleted: true, updatedAt: now() } : p)) }); }
export function saveCategory(name: string, id?: string) {
  const c: Category = { id: id || slug(name) + '-' + uid().slice(-4), name: name.trim(), updatedAt: now() };
  commit({ ...state, categories: [...state.categories.filter((x) => x.id !== c.id), c] });
  return c;
}
export function deleteCategory(id: string) { commit({ ...state, categories: state.categories.map((c) => (c.id === id ? { ...c, deleted: true, updatedAt: now() } : c)) }); }
export function saveSettings(patch: Partial<Settings>) { commit({ ...state, settings: { ...state.settings, ...patch, updatedAt: now() } }); }

export function importBackup(data: unknown) {
  if (isShopState(data)) return commit(mergeStates(state, data));
  if (Array.isArray(data)) return commit(mergeStates(state, convertOld(data)));
  throw new Error("That file isn't a backup from this app.");
}

// ---------- Sharing between devices ----------

export type SyncStatus = 'local' | 'waiting' | 'syncing' | 'synced';
let sync: SyncStatus = 'local';
let shared = true;
const syncListeners = new Set<() => void>();
const setSync = (s: SyncStatus) => { sync = s; syncListeners.forEach((l) => l()); };
export const useSync = () => useSyncExternalStore((l) => { syncListeners.add(l); return () => syncListeners.delete(l); }, () => sync);

let timer: ReturnType<typeof setTimeout> | undefined;
let busy = false;
function schedulePush() {
  if (!shared) return;
  setSync('waiting');
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), 700);
}

function adopt(remote: unknown) {
  if (!remote) return;
  let incoming: ShopState | null = isShopState(remote) ? remote : null;
  if (!incoming && Array.isArray((remote as any)?.items) && (remote as any).items.length) incoming = convertOld((remote as any).items, (remote as any).currency);
  if (!incoming) return;
  const merged = mergeStates(state, incoming);
  if (JSON.stringify(merged) !== JSON.stringify(state)) { state = merged; save(); emit(); }
}

/** Pull the shared copy, merge, and send ours back (the server merges too). */
export async function syncNow(): Promise<void> {
  if (!shared || busy) return;
  busy = true;
  setSync('syncing');
  try {
    const r = await authFetch('api/state');
    if (r.status === 503) { shared = false; setSync('local'); return; }
    if (!r.ok) throw new Error();
    const remote = (await r.json()).state;
    adopt(remote);
    // Send ours when something changed here, or when nothing is shared yet (or it is still the old format).
    const dirty = localStorage.getItem(DIRTY) === '1' || !isShopState(remote);
    if (dirty) {
      const p = await authFetch('api/state', { method: 'PUT', body: JSON.stringify({ state, at: now() }) });
      if (!p.ok) throw new Error();
      const body = await p.json().catch(() => ({}));
      if (body.state) adopt(body.state);
      localStorage.removeItem(DIRTY);
    }
    setSync('synced');
  } catch {
    setSync('waiting');
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 10_000);
  } finally {
    busy = false;
  }
}
export function startSync() {
  void syncNow();
  const iv = setInterval(() => void syncNow(), 30_000);
  const onFocus = () => void syncNow();
  window.addEventListener('focus', onFocus);
  window.addEventListener('online', onFocus);
  return () => { clearInterval(iv); window.removeEventListener('focus', onFocus); window.removeEventListener('online', onFocus); };
}

// ---------- Formatting ----------

export function fmtMoney(n: number, currency = state.settings.currency) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2 }).format(n); } catch { return `${currency} ${n.toFixed(2)}`; }
}
export const fmtQty = (n: number, unit: string) => `${Number.isInteger(n) ? n : n.toFixed(2)}${unit === 'each' ? '' : ' ' + unit}`;
