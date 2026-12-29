import type { Expense, Order, Product } from '../../types';
import {
  calculateItemSubtotal,
  calculateSaldoBs,
  extractIsoDatePart,
  getLocalDateString,
  roundMoney,
} from '../../utils/logic';

export interface DayStatItem {
  date: string;
  label: string;
  incomeBs: number;
  expenseBs: number;
  netBs: number;
  cashBs: number;
  qrBs: number;
  ordersCount: number;
}

export interface StatsSummary {
  collectedBs: number;
  cashBs: number;
  qrBs: number;
  expenseBs: number;
  netBs: number;
  pendingBs: number;
  days: DayStatItem[];
  topProducts: {
    id: string;
    name: string;
    quantity: number;
    revenueBs: number;
  }[];
  zeroProducts: {
    id: string;
    name: string;
    priceBs: number;
  }[];
}

export function computeStatsSummary(
  orders: Order[],
  expenses: Expense[],
  products: Product[],
  mode: 'dia' | 'mes',
  dateOrMonth: string
): StatsSummary {
  const daysMap = new Map<string, DayStatItem>();

  const getDayItem = (date: string): DayStatItem => {
    let item = daysMap.get(date);
    if (!item) {
      const [y, m, d] = date.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const label = isNaN(dt.getTime())
        ? date
        : dt.toLocaleDateString('es-BO', { day: '2-digit', month: 'short' });
      item = {
        date,
        label,
        incomeBs: 0,
        expenseBs: 0,
        netBs: 0,
        cashBs: 0,
        qrBs: 0,
        ordersCount: 0,
      };
      daysMap.set(date, item);
    }
    return item;
  };

  let collectedBs = 0;
  let cashBs = 0;
  let qrBs = 0;
  let pendingBs = 0;

  // Pending balance across all active orders
  for (const o of orders) {
    if (o.paymentStatus !== 'paid') {
      pendingBs += calculateSaldoBs(o.totalBs, o.paidBs);
    }
  }

  // Payments
  for (const o of orders) {
    for (const pay of o.payments) {
      const pDate = getLocalDateString(pay.paidAt);
      const match =
        mode === 'dia' ? pDate === dateOrMonth : pDate.startsWith(`${dateOrMonth}-`);
      if (match) {
        const dItem = getDayItem(pDate);
        if (pay.method === 'efectivo') {
          dItem.cashBs = roundMoney(dItem.cashBs + pay.amountBs);
          cashBs += pay.amountBs;
        } else {
          dItem.qrBs = roundMoney(dItem.qrBs + pay.amountBs);
          qrBs += pay.amountBs;
        }
        dItem.incomeBs = roundMoney(dItem.cashBs + dItem.qrBs);
        collectedBs += pay.amountBs;
      }
    }
  }

  // Expenses
  let expenseBs = 0;
  for (const exp of expenses) {
    const match =
      mode === 'dia' ? exp.date === dateOrMonth : exp.date.startsWith(`${dateOrMonth}-`);
    if (match) {
      const dItem = getDayItem(exp.date);
      dItem.expenseBs = roundMoney(dItem.expenseBs + exp.amountBs);
      expenseBs += exp.amountBs;
    }
  }

  // Calculate net for each day
  for (const dItem of daysMap.values()) {
    dItem.netBs = roundMoney(dItem.incomeBs - dItem.expenseBs);
  }

  // If in 'dia' mode and no days in map, ensure at least the selected day exists
  if (mode === 'dia' && daysMap.size === 0) {
    getDayItem(dateOrMonth);
  }

  // If in 'mes' mode, fill out all days of the month or active days
  const days = Array.from(daysMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  collectedBs = roundMoney(collectedBs);
  cashBs = roundMoney(cashBs);
  qrBs = roundMoney(qrBs);
  expenseBs = roundMoney(expenseBs);
  const netBs = roundMoney(collectedBs - expenseBs);
  pendingBs = roundMoney(pendingBs);

  // Top products & zero products
  const productMap = new Map<string, { id: string; name: string; quantity: number; revenueBs: number }>();
  for (const p of products) {
    if (!p.isArchived) {
      productMap.set(p.id, { id: p.id, name: p.name, quantity: 0, revenueBs: 0 });
    }
  }

  for (const o of orders) {
    const match =
      mode === 'dia'
        ? extractIsoDatePart(o.createdAt) === dateOrMonth
        : getLocalDateString(o.createdAt).startsWith(`${dateOrMonth}-`);
    if (match) {
      for (const item of o.items) {
        const key = item.productId || item.nameSnapshot;
        let entry = productMap.get(key);
        if (!entry) {
          entry = { id: key, name: item.nameSnapshot, quantity: 0, revenueBs: 0 };
          productMap.set(key, entry);
        }
        entry.quantity += item.quantity;
        entry.revenueBs = roundMoney(entry.revenueBs + calculateItemSubtotal(item));
      }
    }
  }

  const allProds = Array.from(productMap.values());
  const topProducts = [...allProds].sort((a, b) => b.quantity - a.quantity || b.revenueBs - a.revenueBs).slice(0, 5);
  const zeroProducts = products
    .filter((p) => !p.isArchived && (!productMap.has(p.id) || productMap.get(p.id)?.quantity === 0))
    .map((p) => ({ id: p.id, name: p.name, priceBs: p.priceBs }));

  return {
    collectedBs,
    cashBs,
    qrBs,
    expenseBs,
    netBs,
    pendingBs,
    days,
    topProducts,
    zeroProducts,
  };
}
