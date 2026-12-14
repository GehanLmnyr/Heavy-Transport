import { Entry, Equipment } from '../models';

export type PeriodKey = 'month' | 'lastMonth' | 'year' | 'all' | 'custom';
export interface Period {
  from: string | null;
  to: string | null;
}

export function toISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function today(): string {
  return toISO(new Date());
}

export function periodFor(key: PeriodKey, now = new Date()): Period {
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (key) {
    case 'month':
      return { from: toISO(new Date(y, m, 1)), to: toISO(new Date(y, m + 1, 0)) };
    case 'lastMonth':
      return { from: toISO(new Date(y, m - 1, 1)), to: toISO(new Date(y, m, 0)) };
    case 'year':
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    default:
      return { from: null, to: null };
  }
}

export function inPeriod(e: Entry, p: Period): boolean {
  return (!p.from || e.date >= p.from) && (!p.to || e.date <= p.to);
}

export interface Totals {
  /** الدخل الفعلي = اللي اتقبض بس */
  income: number;
  /** المتفق عليه (اللي اتقبض + اللي لسه مستحق) */
  agreed: number;
  /** لسه عند العملاء (مستحق) */
  due: number;
  expense: number;
  /** الصافي الفعلي = اللي اتقبض − المصاريف */
  net: number;
  /** الصافي المتوقع لو العملاء دفعوا الباقي = المتفق عليه − المصاريف */
  expectedNet: number;
  byCategory: Record<string, number>;
  count: number;
}

export function emptyTotals(): Totals {
  return { income: 0, agreed: 0, due: 0, expense: 0, net: 0, expectedNet: 0, byCategory: {}, count: 0 };
}

export function totals(entries: Entry[]): Totals {
  const t = emptyTotals();
  for (const e of entries) {
    t.count++;
    if (e.kind === 'income') {
      t.agreed += e.amount;
      t.income += Math.min(e.paid, e.amount);
    } else {
      t.expense += e.amount;
      const c = e.category ?? 'other';
      t.byCategory[c] = (t.byCategory[c] ?? 0) + e.amount;
    }
  }
  t.due = t.agreed - t.income;
  t.net = t.income - t.expense;
  t.expectedNet = t.agreed - t.expense;
  return t;
}

export function scale(t: Totals, k: number): Totals {
  const byCategory: Record<string, number> = {};
  for (const [c, v] of Object.entries(t.byCategory)) byCategory[c] = v * k;
  return {
    income: t.income * k,
    agreed: t.agreed * k,
    due: t.due * k,
    expense: t.expense * k,
    net: t.net * k,
    expectedNet: t.expectedNet * k,
    byCategory,
    count: t.count,
  };
}

export function add(a: Totals, b: Totals): Totals {
  const byCategory = { ...a.byCategory };
  for (const [c, v] of Object.entries(b.byCategory)) byCategory[c] = (byCategory[c] ?? 0) + v;
  return {
    income: a.income + b.income,
    agreed: a.agreed + b.agreed,
    due: a.due + b.due,
    expense: a.expense + b.expense,
    net: a.net + b.net,
    expectedNet: a.expectedNet + b.expectedNet,
    byCategory,
    count: a.count + b.count,
  };
}

export interface ShareInput {
  equipment_id: string;
  share: number;
}

export interface ShareRow {
  equipment: Equipment;
  share: number;
  full: Totals;
  part: Totals;
}

/** حساب نصيب حد: كل معدة × نسبته فيها */
export function shareReport(lines: ShareInput[], entries: Entry[], equipment: Map<string, Equipment>, period: Period) {
  const rows: ShareRow[] = [];
  let total = emptyTotals();
  for (const line of lines) {
    const eq = equipment.get(line.equipment_id);
    if (!eq || !(line.share > 0)) continue;
    const full = totals(entries.filter((e) => e.equipment_id === eq.id && inPeriod(e, period)));
    const part = scale(full, line.share);
    rows.push({ equipment: eq, share: line.share, full, part });
    total = add(total, part);
  }
  return { rows, total };
}
