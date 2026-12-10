import { useMemo, useState } from 'react';
import { Download, Receipt as ReceiptIcon, Search } from 'lucide-react';
import { fmtMoney, useShop, voidSale } from '../store';
import type { PayMethod, Sale } from '../types';
import { Button, Chip, Empty, Input, cx, useToast } from '../ui';
import { Receipt } from './Sell';

export function download(name: string, text: string, type = 'text/csv') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const csv = (rows: unknown[][]) => rows.map((r) => r.map((x) => { const v = String(x ?? ''); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(',')).join('\n');

export default function Sales({ isOwner }: { isOwner: boolean }) {
  const s = useShop();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [method, setMethod] = useState<PayMethod | 'all'>('all');
  const [open, setOpen] = useState<Sale | null>(null);
  const [reason, setReason] = useState('');
  const days = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = [...s.sales].reverse().filter((x) => (method === 'all' || x.method === method) && (!t || x.no.toLowerCase().includes(t) || x.lines.some((l) => l.name.toLowerCase().includes(t))));
    const g = new Map<string, Sale[]>();
    for (const x of list) { const k = new Date(x.at).toDateString(); g.set(k, [...(g.get(k) || []), x]); }
    return [...g.entries()].slice(0, 60);
  }, [s.sales, q, method]);

  const exportCsv = () => download(`sales-${new Date().toISOString().slice(0, 10)}.csv`, csv([
    ['Sale', 'Date', 'By', 'Product', 'Qty', 'Price', 'Cost', 'Line total', 'Discount', 'Tax', 'Sale total', 'Method', 'Voided'],
    ...s.sales.flatMap((x) => x.lines.map((l, i) => [x.no, new Date(x.at).toISOString(), x.by, l.name, l.qty, l.price, l.cost, (l.qty * l.price).toFixed(2), i ? '' : x.discount, i ? '' : x.tax, i ? '' : x.total, x.method, x.voided ? x.voided.reason : ''])),
  ]));

  if (!s.sales.length) return <Empty icon={<ReceiptIcon className="h-7 w-7" />} title="No sales yet">Sales you make on the till appear here with their receipts.</Empty>;
  return (
    <div className="space-y-3 pb-24">
      <div className="flex gap-2"><div className="relative flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sale number or product" className="pl-10" aria-label="Search sales" /></div><Button variant="outline" className="h-12" onClick={exportCsv}><Download className="h-4 w-4" /> CSV</Button></div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">{(['all', 'cash', 'card', 'mobile', 'other'] as const).map((m) => <Chip key={m} active={method === m} onClick={() => setMethod(m)}>{m === 'all' ? 'All' : m === 'mobile' ? 'Mobile money' : m[0].toUpperCase() + m.slice(1)}</Chip>)}</div>
      {days.map(([day, list]) => (
        <section key={day} className="overflow-hidden rounded-3xl bg-white shadow-sm" data-testid="sales-day">
          <header className="flex justify-between bg-surface-variant/70 px-4 py-2 text-sm font-semibold"><span>{new Date(day).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</span><span className="tabular-nums">{fmtMoney(list.filter((x) => !x.voided).reduce((n, x) => n + x.total, 0))}</span></header>
          <ul className="divide-y divide-outline-variant">
            {list.map((x) => (
              <li key={x.id}><button type="button" onClick={() => setOpen(x)} className={cx('flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-variant/50', x.voided && 'opacity-50')}>
                <span className="w-12 text-sm tabular-nums text-on-surface-variant">{new Date(x.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
                <span className="min-w-0 flex-1"><span className={cx('block truncate text-sm', x.voided && 'line-through')}>{x.lines.map((l) => `${l.qty}× ${l.name}`).join(', ')}</span><span className="text-xs text-outline">{x.no} · {x.method} · {x.by}</span></span>
                <span className={cx('font-semibold tabular-nums', x.voided && 'line-through')}>{fmtMoney(x.total)}</span>
              </button></li>
            ))}
          </ul>
        </section>
      ))}
      {open && (
        <Receipt sale={s.sales.find((x) => x.id === open.id) || open} onClose={() => { setOpen(null); setReason(''); }} footer={isOwner && !open.voided ? (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!reason.trim()) return; voidSale(open.id, reason.trim()); toast(`Voided sale ${open.no}; stock put back`); setOpen(null); setReason(''); }}>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason to void (e.g. returned)" aria-label="Reason" />
            <Button type="submit" variant="danger" disabled={!reason.trim()} data-testid="void">Void</Button>
          </form>
        ) : <div />} />
      )}
    </div>
  );
}
