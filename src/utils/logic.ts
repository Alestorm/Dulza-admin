import type {
  BackupPayload,
  CategoryId,
  Expense,
  FulfillmentStatus,
  Order,
  OrderFilter,
  OrderItem,
  PaymentEntry,
  PaymentStatus,
  Product,
} from '../types';
import { FULFILLMENT_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '../types';

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function formatOrderCode(num: number): string {
  return `#${String(num).padStart(3, '0')}`;
}

export function formatBs(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded} Bs` : `${rounded.toFixed(2)} Bs`;
}

export function roundMoney(amount: number): number {
  return Math.round((Number.isFinite(amount) ? amount : 0) * 100) / 100;
}

export function getLocalDateString(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    const fallback = new Date();
    const y = fallback.getFullYear();
    const m = String(fallback.getMonth() + 1).padStart(2, '0');
    const d = String(fallback.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthString(dateInput: Date | string = new Date()): string {
  return getLocalDateString(dateInput).slice(0, 7);
}

export function extractIsoDatePart(isoOrDate?: string): string | null {
  if (!isoOrDate) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
  return getLocalDateString(isoOrDate);
}

export function formatDateShort(dateStr: string): string {
  const part = extractIsoDatePart(dateStr);
  if (!part) return '';
  const [y, m, d] = part.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('es-BO', {
    day: '2-digit',
    month: 'short',
  });
}

export function formatMonthLabel(monthStr: string): string {
  const [y, m] = monthStr.split('-').map(Number);
  if (!y || !m) return monthStr;
  const dt = new Date(y, m - 1, 1);
  const label = dt.toLocaleDateString('es-BO', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function filterProducts(
  products: Product[],
  options: {
    category?: CategoryId | 'all';
    search?: string;
    onlyEnabled?: boolean;
    includeArchived?: boolean;
  }
): Product[] {
  const rawQuery = (options.search ?? '').trim();
  const query = normalizeText(rawQuery);
  return products.filter((p) => {
    if (!options.includeArchived && p.isArchived) return false;
    if (options.onlyEnabled && !p.enabled) return false;
    if (options.category && options.category !== 'all' && p.category !== options.category) {
      return false;
    }
    if (query) {
      const terms = query.split(/\s+/).filter(Boolean);
      const searchableText = normalizeText(
        `${p.name} ${p.description ?? ''} ${p.modifiers?.join(' ') ?? ''} ${p.category}`
      );
      const matchesAllTerms = terms.every((term) => searchableText.includes(term));
      if (!matchesAllTerms) return false;
    }
    return true;
  });
}

const PDF_CATEGORY_ORDER: Record<CategoryId, number> = {
  salados: 0,
  dulces: 1,
  calientes: 2,
  frios: 3,
  pasteleria: 4,
};

const PDF_PRODUCT_ORDER: string[] = [
  'sal-tradicional', 'sal-clasico', 'sal-avocada', 'sal-chick', 'sal-bbq-crush', 'sal-beefy',
  'dul-choco-berry', 'dul-monkey-chips', 'dul-royal-berry', 'dul-mango-tropical',
  'cal-te', 'cal-americano', 'cal-capuchino', 'cal-latte', 'cal-latte-moca', 'cal-latte-dulce',
  'fri-cafe-frio', 'fri-jugo-agua', 'fri-jugo-leche', 'fri-smoothie-durazno',
  'fri-smoothie-frutilla', 'fri-smoothie-manzana', 'fri-smoothie-arandanos',
  'pas-pan-chocolate', 'pas-cupcakes', 'pas-hojarasca', 'pas-queque-choclo', 'pas-tres-leches',
];

const PDF_PRODUCT_RANK = new Map(PDF_PRODUCT_ORDER.map((id, index) => [id, index]));

export function sortProductsByMenuOrder(products: Product[]): Product[] {
  return [...products].sort((a, b) => {
    const catDiff = (PDF_CATEGORY_ORDER[a.category] ?? 99) - (PDF_CATEGORY_ORDER[b.category] ?? 99);
    if (catDiff !== 0) return catDiff;
    const rankA = PDF_PRODUCT_RANK.get(a.id) ?? 999;
    const rankB = PDF_PRODUCT_RANK.get(b.id) ?? 999;
    if (rankA !== rankB) return rankA - rankB;
    return a.name.localeCompare(b.name, 'es');
  });
}

export function calculateItemSubtotal(item: Pick<OrderItem, 'unitPriceSnapshot' | 'quantity'>): number {
  return roundMoney(item.unitPriceSnapshot * item.quantity);
}

export function calculateOrderTotal(items: OrderItem[]): number {
  return roundMoney(items.reduce((sum, item) => sum + calculateItemSubtotal(item), 0));
}

export function calculatePaidBs(payments: PaymentEntry[]): number {
  return roundMoney(payments.reduce((sum, p) => sum + roundMoney(p.amountBs), 0));
}

export function calculateSaldoBs(totalBs: number, paidBs: number): number {
  return roundMoney(Math.max(0, totalBs - paidBs));
}

export function derivePaymentStatus(totalBs: number, paidBs: number): PaymentStatus {
  if (paidBs <= 0) return 'pending';
  if (paidBs + 0.001 >= totalBs) return 'paid';
  return 'partial';
}

export function recalculateOrderFinancials(
  order: Order,
  overrides?: Partial<Pick<Order, 'items' | 'payments'>>
): Pick<Order, 'totalBs' | 'paidBs' | 'paymentStatus'> {
  const items = overrides?.items ?? order.items;
  const payments = overrides?.payments ?? order.payments;
  const totalBs = calculateOrderTotal(items);
  const paidBs = calculatePaidBs(payments);
  const paymentStatus = derivePaymentStatus(totalBs, paidBs);
  return { totalBs, paidBs, paymentStatus };
}

export function getNextFulfillmentStatus(current: FulfillmentStatus): FulfillmentStatus {
  if (current === 'preparing') return 'ready';
  if (current === 'ready') return 'delivered';
  return 'delivered';
}

export function isOrderActive(order: Order): boolean {
  return !(order.paymentStatus === 'paid' && order.fulfillmentStatus === 'delivered');
}

export function isOrderForDate(order: Order, dateStr: string): boolean {
  const due = extractIsoDatePart(order.dueDate);
  if (due) return due === dateStr;
  return getLocalDateString(order.createdAt) === dateStr;
}

function getOrderPriorityRank(order: Order, todayStr: string): number {
  const due = extractIsoDatePart(order.dueDate);
  if (due && due <= todayStr) return 0; // overdue or due today
  if (!due && order.paymentStatus !== 'paid') return 1; // unpaid counter order
  if (!due) return 2; // paid counter order still preparing/ready
  return 3; // future pre-order
}

export function sortOrders(orders: Order[], todayStr = getLocalDateString()): Order[] {
  return [...orders].sort((a, b) => {
    const rankA = getOrderPriorityRank(a, todayStr);
    const rankB = getOrderPriorityRank(b, todayStr);
    if (rankA !== rankB) return rankA - rankB;

    if (rankA === 0 || rankA === 3) {
      const dueA = extractIsoDatePart(a.dueDate) ?? '';
      const dueB = extractIsoDatePart(b.dueDate) ?? '';
      if (dueA !== dueB) return dueA.localeCompare(dueB);
    }

    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function filterOrdersByTab(
  orders: Order[],
  filter: OrderFilter,
  todayStr = getLocalDateString()
): Order[] {
  const filtered = orders.filter((order) => {
    switch (filter) {
      case 'activas':
        return isOrderActive(order);
      case 'hoy':
        return isOrderForDate(order, todayStr);
      case 'pagadas':
        return order.paymentStatus === 'paid';
      case 'entregadas':
        return order.fulfillmentStatus === 'delivered';
      default:
        return true;
    }
  });
  return sortOrders(filtered, todayStr);
}

export interface ProductRankingEntry {
  productId: string;
  name: string;
  quantity: number;
  revenueBs: number;
}

export interface DailySummary {
  date: string;
  cashCollectedBs: number;
  qrCollectedBs: number;
  totalCollectedBs: number;
  pendingBalanceBs: number;
  totalExpensesBs: number;
  cashExpensesBs: number;
  qrExpensesBs: number;
  expectedCashInDrawerBs: number;
  netCashBs: number;
  paymentsCount: number;
  ordersCountForDay: number;
  topProducts: ProductRankingEntry[];
}

export function computeDailySummary(
  orders: Order[],
  expenses: Expense[],
  dateStr: string
): DailySummary {
  let cashCollectedBs = 0;
  let qrCollectedBs = 0;
  let paymentsCount = 0;
  let pendingBalanceBs = 0;
  let ordersCountForDay = 0;
  const productMap = new Map<string, ProductRankingEntry>();

  for (const order of orders) {
    // Cash inflows strictly by each PaymentEntry.paidAt date
    for (const payment of order.payments) {
      if (getLocalDateString(payment.paidAt) === dateStr) {
        if (payment.method === 'efectivo') {
          cashCollectedBs += payment.amountBs;
        } else {
          qrCollectedBs += payment.amountBs;
        }
        paymentsCount += 1;
      }
    }

    if (isOrderForDate(order, dateStr)) {
      ordersCountForDay += 1;
      if (isOrderActive(order)) {
        pendingBalanceBs += calculateSaldoBs(order.totalBs, order.paidBs);
      }
      for (const item of order.items) {
        const key = item.productId || item.nameSnapshot;
        const existing = productMap.get(key);
        const subtotal = calculateItemSubtotal(item);
        if (existing) {
          existing.quantity += item.quantity;
          existing.revenueBs = roundMoney(existing.revenueBs + subtotal);
        } else {
          productMap.set(key, {
            productId: key,
            name: item.nameSnapshot,
            quantity: item.quantity,
            revenueBs: subtotal,
          });
        }
      }
    }
  }

  let totalExpensesBs = 0;
  let cashExpensesBs = 0;
  let qrExpensesBs = 0;
  for (const expense of expenses) {
    if (expense.date === dateStr) {
      totalExpensesBs += expense.amountBs;
      if (expense.method === 'qr') {
        qrExpensesBs += expense.amountBs;
      } else {
        cashExpensesBs += expense.amountBs;
      }
    }
  }

  cashCollectedBs = roundMoney(cashCollectedBs);
  qrCollectedBs = roundMoney(qrCollectedBs);
  const totalCollectedBs = roundMoney(cashCollectedBs + qrCollectedBs);
  totalExpensesBs = roundMoney(totalExpensesBs);
  cashExpensesBs = roundMoney(cashExpensesBs);
  qrExpensesBs = roundMoney(qrExpensesBs);
  const expectedCashInDrawerBs = roundMoney(Math.max(0, cashCollectedBs - cashExpensesBs));
  pendingBalanceBs = roundMoney(pendingBalanceBs);
  const netCashBs = roundMoney(totalCollectedBs - totalExpensesBs);

  const topProducts = Array.from(productMap.values()).sort(
    (a, b) => b.quantity - a.quantity || b.revenueBs - a.revenueBs
  );

  return {
    date: dateStr,
    cashCollectedBs,
    qrCollectedBs,
    totalCollectedBs,
    pendingBalanceBs,
    totalExpensesBs,
    cashExpensesBs,
    qrExpensesBs,
    expectedCashInDrawerBs,
    netCashBs,
    paymentsCount,
    ordersCountForDay,
    topProducts,
  };
}

export interface MonthlyDayRow {
  date: string;
  cashBs: number;
  qrBs: number;
  incomeBs: number;
  expenseBs: number;
  netBs: number;
}

export interface MonthlySummary {
  month: string;
  cashCollectedBs: number;
  qrCollectedBs: number;
  totalCollectedBs: number;
  totalExpensesBs: number;
  netOperatingBs: number;
  dailyRows: MonthlyDayRow[];
}

export function computeMonthlySummary(
  orders: Order[],
  expenses: Expense[],
  monthStr: string
): MonthlySummary {
  const days = new Map<string, MonthlyDayRow>();

  const getRow = (date: string): MonthlyDayRow => {
    let row = days.get(date);
    if (!row) {
      row = { date, cashBs: 0, qrBs: 0, incomeBs: 0, expenseBs: 0, netBs: 0 };
      days.set(date, row);
    }
    return row;
  };

  let cashCollectedBs = 0;
  let qrCollectedBs = 0;

  for (const order of orders) {
    for (const payment of order.payments) {
      const pDate = getLocalDateString(payment.paidAt);
      if (pDate.startsWith(`${monthStr}-`)) {
        const row = getRow(pDate);
        if (payment.method === 'efectivo') {
          row.cashBs = roundMoney(row.cashBs + payment.amountBs);
          cashCollectedBs += payment.amountBs;
        } else {
          row.qrBs = roundMoney(row.qrBs + payment.amountBs);
          qrCollectedBs += payment.amountBs;
        }
        row.incomeBs = roundMoney(row.cashBs + row.qrBs);
      }
    }
  }

  let totalExpensesBs = 0;
  for (const expense of expenses) {
    if (expense.date.startsWith(`${monthStr}-`)) {
      const row = getRow(expense.date);
      row.expenseBs = roundMoney(row.expenseBs + expense.amountBs);
      totalExpensesBs += expense.amountBs;
    }
  }

  const dailyRows = Array.from(days.values())
    .map((row) => ({
      ...row,
      netBs: roundMoney(row.incomeBs - row.expenseBs),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  cashCollectedBs = roundMoney(cashCollectedBs);
  qrCollectedBs = roundMoney(qrCollectedBs);
  const totalCollectedBs = roundMoney(cashCollectedBs + qrCollectedBs);
  totalExpensesBs = roundMoney(totalExpensesBs);
  const netOperatingBs = roundMoney(totalCollectedBs - totalExpensesBs);

  return {
    month: monthStr,
    cashCollectedBs,
    qrCollectedBs,
    totalCollectedBs,
    totalExpensesBs,
    netOperatingBs,
    dailyRows,
  };
}

export function buildWhatsAppUrl(order: Order): string | null {
  if (!order.customerPhone) return null;
  let digits = order.customerPhone.replace(/\D/g, '');
  if (!digits) return null;
  // Default Bolivia country code if user typed an 8-digit local mobile number
  if (digits.length === 8) {
    digits = `591${digits}`;
  }
  const saldo = calculateSaldoBs(order.totalBs, order.paidBs);
  const itemsText = order.items
    .map((item) => {
      const extra = [item.selectedModifier, item.note].filter(Boolean).join(', ');
      return `• ${item.quantity}x ${item.nameSnapshot}${extra ? ` (${extra})` : ''}`;
    })
    .join('\n');

  const lines = [
    `Hola${order.customerName ? ` ${order.customerName}` : ''}! Te escribimos de Dulza - Alma Pastelera sobre tu pedido ${order.code}.`,
    '',
    itemsText,
    '',
    `Total: ${formatBs(order.totalBs)}`,
    `Pagado: ${formatBs(order.paidBs)} (${PAYMENT_STATUS_LABELS[order.paymentStatus]})`,
  ];

  if (saldo > 0) {
    lines.push(`Saldo pendiente: ${formatBs(saldo)}`);
  }
  lines.push(`Estado de entrega: ${FULFILLMENT_STATUS_LABELS[order.fulfillmentStatus]}`);
  if (order.dueDate) {
    lines.push(`Fecha de entrega: ${formatDateShort(order.dueDate)}`);
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function csvEscape(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildOrdersCsv(orders: Order[]): string {
  const header = [
    'Codigo',
    'FechaCreacion',
    'FechaEntrega',
    'Cliente',
    'Telefono',
    'Items',
    'TotalBs',
    'PagadoBs',
    'SaldoBs',
    'EstadoPago',
    'EstadoEntrega',
    'Nota',
  ];

  const rows = orders.map((o) => {
    const itemsSummary = o.items
      .map((i) => {
        const extra = [i.selectedModifier, i.note].filter(Boolean).join(' - ');
        return `${i.quantity}x ${i.nameSnapshot}${extra ? ` (${extra})` : ''}`;
      })
      .join(' | ');
    const saldo = calculateSaldoBs(o.totalBs, o.paidBs);
    return [
      o.code,
      getLocalDateString(o.createdAt),
      o.dueDate ? extractIsoDatePart(o.dueDate) ?? '' : '',
      o.customerName ?? 'Mostrador',
      o.customerPhone ?? '',
      itemsSummary,
      o.totalBs,
      o.paidBs,
      saldo,
      PAYMENT_STATUS_LABELS[o.paymentStatus],
      FULFILLMENT_STATUS_LABELS[o.fulfillmentStatus],
      o.note ?? '',
    ]
      .map(csvEscape)
      .join(',');
  });

  return `\uFEFF${[header.join(','), ...rows].join('\r\n')}`;
}

export function buildExpensesCsv(expenses: Expense[]): string {
  const header = ['Fecha', 'Concepto', 'Metodo', 'MontoBs'];
  const rows = expenses.map((e) =>
    [e.date, e.concept, e.method === 'qr' ? 'QR Simple' : 'Efectivo', e.amountBs]
      .map(csvEscape)
      .join(',')
  );
  return `\uFEFF${[header.join(','), ...rows].join('\r\n')}`;
}

export function validateBackupPayload(raw: unknown): BackupPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  if (
    !Array.isArray(candidate.products) ||
    !Array.isArray(candidate.orders) ||
    !Array.isArray(candidate.expenses)
  ) {
    return null;
  }

  const validProducts = candidate.products.every(
    (p) =>
      p &&
      typeof p === 'object' &&
      typeof (p as Product).id === 'string' &&
      typeof (p as Product).name === 'string' &&
      typeof (p as Product).priceBs === 'number'
  );
  const validOrders = candidate.orders.every(
    (o) =>
      o &&
      typeof o === 'object' &&
      typeof (o as Order).id === 'string' &&
      Array.isArray((o as Order).items) &&
      Array.isArray((o as Order).payments)
  );
  const validExpenses = candidate.expenses.every(
    (e) =>
      e &&
      typeof e === 'object' &&
      typeof (e as Expense).id === 'string' &&
      typeof (e as Expense).amountBs === 'number' &&
      typeof (e as Expense).date === 'string'
  );

  if (!validProducts || !validOrders || !validExpenses) return null;

  return {
    version: typeof candidate.version === 'number' ? candidate.version : 2,
    exportedAt:
      typeof candidate.exportedAt === 'string'
        ? candidate.exportedAt
        : new Date().toISOString(),
    app: 'dulza-ops',
    products: candidate.products as Product[],
    orders: candidate.orders as Order[],
    expenses: candidate.expenses as Expense[],
  };
}

export function mergeBackupRecords<T extends { id: string; updatedAt?: string; createdAt?: string }>(
  existing: T[],
  incoming: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of existing) map.set(item.id, item);
  for (const item of incoming) {
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
    } else {
      const prevTime = new Date(prev.updatedAt ?? prev.createdAt ?? 0).getTime();
      const nextTime = new Date(item.updatedAt ?? item.createdAt ?? 0).getTime();
      if (nextTime >= prevTime) {
        map.set(item.id, item);
      }
    }
  }
  return Array.from(map.values());
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
