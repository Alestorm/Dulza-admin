import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExpensesCsv,
  buildOrdersCsv,
  buildWhatsAppUrl,
  calculateOrderTotal,
  calculatePaidBs,
  calculateSaldoBs,
  computeDailySummary,
  computeMonthlySummary,
  derivePaymentStatus,
  filterOrdersByTab,
  filterProducts,
  getNextFulfillmentStatus,
  sortOrders,
  sortProductsByMenuOrder,
  validateBackupPayload,
} from './logic';
import { createSeedMenu } from '../data/seedMenu';
import type { Expense, Order } from '../types';

test('seed menu contains all 28 products across 5 fixed categories', () => {
  const menu = createSeedMenu('2026-12-28T12:00:00.000Z');
  assert.equal(menu.length, 28);
  assert.equal(filterProducts(menu, { category: 'salados', onlyEnabled: true }).length, 6);
  assert.equal(filterProducts(menu, { category: 'dulces', onlyEnabled: true }).length, 4);
  assert.equal(filterProducts(menu, { category: 'calientes', onlyEnabled: true }).length, 6);
  assert.equal(filterProducts(menu, { category: 'frios', onlyEnabled: true }).length, 7);
  assert.equal(filterProducts(menu, { category: 'pasteleria', onlyEnabled: true }).length, 5);
});

test('quick search filters products case- and accent-insensitively and hides disabled/archived', () => {
  const menu = createSeedMenu('2026-12-28T12:00:00.000Z');
  menu[1].enabled = false; // Clásico disabled
  menu[0].isArchived = true; // Tradicional archived

  assert.equal(filterProducts(menu, { search: 'clasico', onlyEnabled: true }).length, 0);
  assert.equal(filterProducts(menu, { search: 'tradicional', onlyEnabled: true }).length, 0);
  assert.equal(filterProducts(menu, { search: 'smoothie arandanos', onlyEnabled: true }).length, 1);
  assert.equal(filterProducts(menu, { search: 'americano', onlyEnabled: true }).length, 1);
});

test('order totals, saldo and paymentStatus derive accurately', () => {
  const items = [
    { productId: 'sal-clasico', nameSnapshot: 'Clásico', unitPriceSnapshot: 20, quantity: 2 },
    { productId: 'cal-latte', nameSnapshot: 'Latte', unitPriceSnapshot: 22, quantity: 1 },
  ];
  const total = calculateOrderTotal(items);
  assert.equal(total, 62);
  assert.equal(derivePaymentStatus(total, 0), 'pending');
  assert.equal(derivePaymentStatus(total, 20), 'partial');
  assert.equal(calculateSaldoBs(total, 20), 42);
  assert.equal(derivePaymentStatus(total, 62), 'paid');
  assert.equal(calculateSaldoBs(total, 62), 0);
  assert.equal(calculateSaldoBs(total, 70), 0);
  assert.equal(calculatePaidBs([{ id: '1', amountBs: 20, method: 'qr', paidAt: '2026-12-28T10:00:00Z' }, { id: '2', amountBs: 42, method: 'efectivo', paidAt: '2026-12-29T10:00:00Z' }]), 62);
});

test('fulfillment transitions follow preparing -> ready -> delivered', () => {
  assert.equal(getNextFulfillmentStatus('preparing'), 'ready');
  assert.equal(getNextFulfillmentStatus('ready'), 'delivered');
  assert.equal(getNextFulfillmentStatus('delivered'), 'delivered');
});

test('sortOrders puts overdue/today dueDate first, then unpaid counter, then future', () => {
  const base = { items: [], totalBs: 20, payments: [], paidBs: 0, updatedAt: '2026-12-28T10:00:00Z' };
  const orders: Order[] = [
    { ...base, id: 'future', code: '#001', dueDate: '2026-12-30', paymentStatus: 'partial', fulfillmentStatus: 'preparing', createdAt: '2026-12-28T09:00:00Z' },
    { ...base, id: 'paid-counter', code: '#002', paymentStatus: 'paid', paidBs: 20, fulfillmentStatus: 'preparing', createdAt: '2026-12-28T10:00:00Z' },
    { ...base, id: 'unpaid-counter', code: '#003', paymentStatus: 'pending', fulfillmentStatus: 'preparing', createdAt: '2026-12-28T11:00:00Z' },
    { ...base, id: 'today-due', code: '#004', dueDate: '2026-12-28', paymentStatus: 'partial', fulfillmentStatus: 'ready', createdAt: '2026-12-27T12:00:00Z' },
    { ...base, id: 'overdue', code: '#005', dueDate: '2026-12-26', paymentStatus: 'pending', fulfillmentStatus: 'preparing', createdAt: '2026-12-25T12:00:00Z' },
  ];

  const sorted = sortOrders(orders, '2026-12-28');
  assert.deepEqual(
    sorted.map((o) => o.id),
    ['overdue', 'today-due', 'unpaid-counter', 'paid-counter', 'future']
  );

  // Activas excludes paid + delivered
  orders.push({
    ...base,
    id: 'done',
    code: '#006',
    paymentStatus: 'paid',
    paidBs: 20,
    fulfillmentStatus: 'delivered',
    createdAt: '2026-12-28T08:00:00Z',
  });
  assert.equal(filterOrdersByTab(orders, 'activas', '2026-12-28').length, 5);
  assert.equal(filterOrdersByTab(orders, 'entregadas', '2026-12-28').length, 1);
});

test('daily and monthly accounting count payments strictly by paidAt date', () => {
  const orders: Order[] = [
    {
      id: 'o1',
      code: '#001',
      dueDate: '2026-12-29',
      items: [{ productId: 'dul-choco-berry', nameSnapshot: 'Choco Berry', unitPriceSnapshot: 22, quantity: 2 }],
      totalBs: 44,
      payments: [
        { id: 'p1', amountBs: 20, method: 'qr', paidAt: '2026-12-28T15:00:00.000Z' },
        { id: 'p2', amountBs: 24, method: 'efectivo', paidAt: '2026-12-29T15:00:00.000Z' },
      ],
      paidBs: 44,
      paymentStatus: 'paid',
      fulfillmentStatus: 'delivered',
      createdAt: '2026-12-28T15:00:00.000Z',
      updatedAt: '2026-12-29T15:00:00.000Z',
    },
    {
      id: 'o2',
      code: '#002',
      items: [{ productId: 'sal-beefy', nameSnapshot: 'Beefy', unitPriceSnapshot: 28, quantity: 1 }],
      totalBs: 28,
      payments: [{ id: 'p3', amountBs: 10, method: 'efectivo', paidAt: '2026-12-28T16:00:00.000Z' }],
      paidBs: 10,
      paymentStatus: 'partial',
      fulfillmentStatus: 'preparing',
      createdAt: '2026-12-28T16:00:00.000Z',
      updatedAt: '2026-12-28T16:00:00.000Z',
    },
  ];
  const expenses: Expense[] = [
    { id: 'e1', concept: 'Frutillas', amountBs: 15, method: 'efectivo', date: '2026-12-28', createdAt: '2026-12-28T12:00:00.000Z' },
  ];

  const dec28 = computeDailySummary(orders, expenses, '2026-12-28');
  assert.equal(dec28.qrCollectedBs, 20);
  assert.equal(dec28.cashCollectedBs, 10);
  assert.equal(dec28.totalCollectedBs, 30);
  assert.equal(dec28.totalExpensesBs, 15);
  assert.equal(dec28.netCashBs, 15);
  assert.equal(dec28.pendingBalanceBs, 18);
  assert.equal(dec28.topProducts[0].name, 'Beefy');

  const monthly = computeMonthlySummary(orders, expenses, '2026-12');
  assert.equal(monthly.totalCollectedBs, 54);
  assert.equal(monthly.totalExpensesBs, 15);
  assert.equal(monthly.netOperatingBs, 39);
  assert.equal(monthly.dailyRows.length, 2);
});

test('WhatsApp URL prepends Bolivia 591 code for 8-digit phone numbers and CSV escapes correctly', () => {
  const order: Order = {
    id: 'o1',
    code: '#007',
    customerName: 'Ana, Pérez',
    customerPhone: '76224096',
    items: [{ productId: 'fri-jugo-agua', nameSnapshot: 'Jugo de Fruta (Agua)', unitPriceSnapshot: 15, quantity: 1, note: 'Maracuyá' }],
    totalBs: 15,
    payments: [],
    paidBs: 0,
    paymentStatus: 'pending',
    fulfillmentStatus: 'preparing',
    createdAt: '2026-12-28T12:00:00.000Z',
    updatedAt: '2026-12-28T12:00:00.000Z',
  };

  const url = buildWhatsAppUrl(order);
  assert.ok(url?.startsWith('https://wa.me/59176224096?text='));

  const ordersCsv = buildOrdersCsv([order]);
  assert.ok(ordersCsv.startsWith('\uFEFFCodigo,'));
  assert.ok(ordersCsv.includes('"Ana, Pérez"'));

  const expensesCsv = buildExpensesCsv([
    { id: 'e1', concept: 'Leche, crema', amountBs: 30, method: 'qr', date: '2026-12-28', createdAt: '2026-12-28T12:00:00.000Z' },
  ]);
  assert.ok(expensesCsv.includes('"Leche, crema"'));
});

test('validateBackupPayload rejects malformed JSON and accepts valid backup structure', () => {
  assert.equal(validateBackupPayload({ foo: 'bar' }), null);
  assert.equal(validateBackupPayload(null), null);
  const valid = validateBackupPayload({
    version: 2,
    exportedAt: '2026-12-28T00:00:00.000Z',
    products: createSeedMenu('2026-12-28T00:00:00.000Z'),
    orders: [],
    expenses: [],
  });
  assert.ok(valid);
  assert.equal(valid.products.length, 28);
});

test('sortProductsByMenuOrder preserves canonical PDF menu order across categories', () => {
  const reversed = createSeedMenu('2026-12-28T00:00:00.000Z').reverse();
  const sorted = sortProductsByMenuOrder(reversed);
  assert.equal(sorted[0].name, 'Tradicional');
  assert.equal(sorted[1].name, 'Clásico');
  assert.equal(sorted[2].name, 'La Avocada');
  assert.equal(sorted[5].name, 'Beefy');
  assert.equal(sorted[6].name, 'Choco Berry');
  assert.equal(sorted[10].name, 'Té');
  assert.equal(sorted[27].name, 'Torta Tres Leches');
});
