// The shop's data. Every record has an id and a change time (updatedAt, ms) so copies from
// different phones can be merged record by record. Stock quantities are never stored: they are
// the sum of the movements, so sales made on two phones at once simply add up.

export type Unit = 'each' | 'kg' | 'g' | 'l' | 'ml' | 'pack' | 'box' | 'm';
export const UNITS: Unit[] = ['each', 'pack', 'box', 'kg', 'g', 'l', 'ml', 'm'];

export interface Product {
  id: string;
  name: string;
  category: string; // category id
  price: number; // selling price
  cost: number; // what one unit costs the shop
  unit: Unit;
  reorderAt: number; // low stock at or below this
  reorderQty: number; // suggested amount to order
  sku?: string;
  barcode?: string;
  color?: string;
  emoji?: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
}

export interface Place { id: string; name: string; updatedAt: number; deleted?: boolean }
export interface Category { id: string; name: string; updatedAt: number; deleted?: boolean }

export type MoveKind = 'opening' | 'receive' | 'sale' | 'void' | 'count' | 'move' | 'writeoff';
export interface Movement {
  id: string;
  productId: string;
  placeId: string;
  qty: number; // + in, − out
  kind: MoveKind;
  at: number;
  by: string;
  note?: string;
  saleId?: string;
  unitCost?: number;
  updatedAt: number;
}

export type PayMethod = 'cash' | 'card' | 'mobile' | 'other';
export interface SaleLine { productId: string; name: string; qty: number; price: number; cost: number; unit: Unit }
export interface Sale {
  id: string;
  no: string;
  at: number;
  by: string;
  placeId: string;
  lines: SaleLine[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  method: PayMethod;
  paid: number;
  change: number;
  voided?: { at: number; by: string; reason: string };
  updatedAt: number;
}

export type TaxMode = 'none' | 'included' | 'added';
export interface Settings {
  shopName: string;
  currency: string;
  taxMode: TaxMode;
  taxRate: number; // percent
  receiptNote: string;
  sellPlace: string; // place id that the till sells from
  updatedAt: number;
}

export interface ShopState {
  v: 2;
  products: Product[];
  places: Place[];
  categories: Category[];
  movements: Movement[];
  sales: Sale[];
  settings: Settings;
}
