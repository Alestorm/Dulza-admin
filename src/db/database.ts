import Dexie, { type Table } from 'dexie';
import type { BackupPayload, Expense, Order, Product } from '../types';
import { createSeedMenu } from '../data/seedMenu';
import { formatOrderCode, mergeBackupRecords } from '../utils/logic';

class DulzaOpsDB extends Dexie {
  products!: Table<Product, string>;
  orders!: Table<Order, string>;
  expenses!: Table<Expense, string>;

  constructor() {
    super('dulza_ops_db_v2');
    this.version(1).stores({
      products: 'id, category, enabled, isArchived, name',
      orders: 'id, code, paymentStatus, fulfillmentStatus, dueDate, createdAt',
      expenses: 'id, date, method, createdAt',
    });
  }
}

export const db = new DulzaOpsDB();

let initPromise: Promise<void> | null = null;

export function initializeDatabase(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
          await navigator.storage.persist();
        }
      } catch {
        // Storage persistence request may fail in private browsing; continue normally.
      }

      const count = await db.products.count();
      if (count === 0) {
        const seedProducts = createSeedMenu();
        await db.products.bulkPut(seedProducts);
      }
    })();
  }
  return initPromise;
}

export async function generateNextOrderCode(): Promise<string> {
  const existing = await db.orders.toArray();
  let maxNumber = 0;
  for (const order of existing) {
    const numeric = Number.parseInt(order.code.replace(/[^0-9]/g, ''), 10);
    if (!Number.isNaN(numeric) && numeric > maxNumber) {
      maxNumber = numeric;
    }
  }
  return formatOrderCode(maxNumber + 1);
}

export async function exportFullBackup(): Promise<BackupPayload> {
  const [products, orders, expenses] = await Promise.all([
    db.products.toArray(),
    db.orders.toArray(),
    db.expenses.toArray(),
  ]);
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    app: 'dulza-ops',
    products,
    orders,
    expenses,
  };
}

export async function importBackupPayload(
  payload: BackupPayload,
  mode: 'replace' | 'merge'
): Promise<{ products: number; orders: number; expenses: number }> {
  if (mode === 'replace') {
    await db.transaction('rw', db.products, db.orders, db.expenses, async () => {
      await db.products.clear();
      await db.orders.clear();
      await db.expenses.clear();
      if (payload.products.length > 0) await db.products.bulkPut(payload.products);
      if (payload.orders.length > 0) await db.orders.bulkPut(payload.orders);
      if (payload.expenses.length > 0) await db.expenses.bulkPut(payload.expenses);
    });
    return {
      products: payload.products.length,
      orders: payload.orders.length,
      expenses: payload.expenses.length,
    };
  }

  const [currProducts, currOrders, currExpenses] = await Promise.all([
    db.products.toArray(),
    db.orders.toArray(),
    db.expenses.toArray(),
  ]);

  const mergedProducts = mergeBackupRecords(currProducts, payload.products);
  const mergedOrders = mergeBackupRecords(currOrders, payload.orders);
  const mergedExpenses = mergeBackupRecords(currExpenses, payload.expenses);

  await db.transaction('rw', db.products, db.orders, db.expenses, async () => {
    await db.products.bulkPut(mergedProducts);
    await db.orders.bulkPut(mergedOrders);
    await db.expenses.bulkPut(mergedExpenses);
  });

  return {
    products: mergedProducts.length,
    orders: mergedOrders.length,
    expenses: mergedExpenses.length,
  };
}

export function createEntityId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
