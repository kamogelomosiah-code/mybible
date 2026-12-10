// Merging two copies of the shop (this phone's and the shared one): every record is kept, and when
// both have the same record the newer change wins. Used by the phones and by the server.
import type { ShopState } from './types';

type Rec = { id: string; updatedAt: number };
function union<T extends Rec>(a: T[] = [], b: T[] = []): T[] {
  const m = new Map<string, T>();
  for (const x of a) if (x && x.id) m.set(x.id, x);
  for (const x of b) {
    if (!x || !x.id) continue;
    const had = m.get(x.id);
    if (!had || (x.updatedAt || 0) > (had.updatedAt || 0)) m.set(x.id, x);
  }
  return [...m.values()];
}

export function isShopState(s: any): s is ShopState {
  return !!s && s.v === 2 && Array.isArray(s.products) && Array.isArray(s.movements) && !!s.settings;
}

export function mergeStates(a: ShopState, b: ShopState): ShopState {
  return {
    v: 2,
    products: union(a.products, b.products),
    places: union(a.places, b.places),
    categories: union(a.categories, b.categories),
    movements: union(a.movements, b.movements).sort((x, y) => x.at - y.at),
    sales: union(a.sales, b.sales).sort((x, y) => x.at - y.at),
    settings: (b.settings?.updatedAt || 0) > (a.settings?.updatedAt || 0) ? b.settings : a.settings,
  };
}
