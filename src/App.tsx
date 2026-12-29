import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { db, initializeDatabase } from './db/database';
import type { AppView, Order } from './types';
import { isOrderActive } from './utils/logic';
import { DulzaLogoMark } from './components/DulzaLogo';
import {
  OfflineIndicator,
  PWAInstallBanner,
  PWAInstallButton,
} from './components/PWAControls';
import { CajaView } from './components/CajaView';
import { OrdersView } from './components/OrdersView';
import { MenuView } from './components/MenuView';
import { AccountingView } from './components/AccountingView';
import { AnalyticsView } from './components/AnalyticsView';

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'caja', label: 'Caja', icon: ShoppingBag },
  { id: 'ordenes', label: 'Órdenes', icon: ClipboardList },
  { id: 'menu', label: 'Menú', icon: BookOpen },
  { id: 'contabilidad', label: 'Contabilidad', icon: BarChart3 },
  { id: 'estadisticas', label: 'Estadísticas', icon: TrendingUp },
];

export default function App() {
  const [view, setView] = useState<AppView>('caja');
  const [ready, setReady] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    initializeDatabase().then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const products = useLiveQuery(() => db.products.toArray(), [], []);
  const orders = useLiveQuery(() => db.orders.toArray(), [], []);
  const expenses = useLiveQuery(() => db.expenses.toArray(), [], []);

  const activeOrdersCount = useMemo(
    () => orders.filter(isOrderActive).length,
    [orders]
  );

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleEditOrder = (order: Order) => {
    setEditingOrder(order);
    setView('caja');
  };

  const handleOrderSaved = (message: string, goToOrders = false) => {
    setEditingOrder(null);
    notify(message);
    if (goToOrders) setView('ordenes');
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#F9EBE1] text-[#3A291C]">
      {/* Top Bar: 3 clean zones on desktop, compact wordmark on mobile */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-[#F9EBE1]/95 backdrop-blur-md border-b border-[#E5D2C4]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex md:grid md:grid-cols-[1fr_auto_1fr] items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('caja')}
            className="inline-flex items-center gap-2 shrink-0 whitespace-nowrap justify-self-start focus-visible:outline-[#B8522A]"
            aria-label="Ir a Caja — Dulza"
          >
            <DulzaLogoMark className="w-7 h-7 shrink-0" />
            <span className="font-display text-2xl sm:text-[26px] font-semibold tracking-wide text-[#593D26] leading-none">
              Dulza
            </span>
          </button>

          {/* Zone 2: Desktop / Tablet Primary Nav */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center justify-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[40px] px-1 border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    isActive
                      ? 'border-[#B8522A] text-[#593D26] font-semibold'
                      : 'border-transparent text-[#6E5847] hover:text-[#3A291C]'
                  }`}
                >
                  {item.label}
                  {item.id === 'ordenes' && activeOrdersCount > 0
                    ? ` (${activeOrdersCount})`
                    : ''}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Install Prompt Action */}
          <div className="flex items-center justify-end gap-2 shrink-0 justify-self-end">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      <PWAInstallBanner />
      <OfflineIndicator />

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:pb-10">
        {!ready ? (
          <div className="py-20 text-center space-y-2">
            <DulzaLogoMark className="w-10 h-10 mx-auto" />
            <p className="font-display text-2xl text-[#593D26]">Cargando menú de Dulza...</p>
          </div>
        ) : (
          <>
            {view === 'caja' && (
              <CajaView
                key={editingOrder ? `edit-${editingOrder.id}` : 'new-order'}
                products={products}
                orders={orders}
                editingOrder={editingOrder}
                onCancelEdit={() => setEditingOrder(null)}
                onOrderSaved={handleOrderSaved}
              />
            )}
            {view === 'ordenes' && (
              <OrdersView
                orders={orders}
                onEditOrder={handleEditOrder}
                onNotify={notify}
              />
            )}
            {view === 'menu' && <MenuView products={products} onNotify={notify} />}
            {view === 'contabilidad' && (
              <AccountingView
                orders={orders}
                expenses={expenses}
                onNotify={notify}
              />
            )}
            {view === 'estadisticas' && (
              <AnalyticsView
                products={products}
                orders={orders}
                expenses={expenses}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#FFFBF8]/95 backdrop-blur-md border-t border-[#E5D2C4] pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  isActive ? 'text-[#B8522A] font-semibold' : 'text-[#6E5847]'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[10px] leading-tight whitespace-nowrap">
                  {item.label}
                  {item.id === 'ordenes' && activeOrdersCount > 0
                    ? ` ${activeOrdersCount}`
                    : ''}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Transient Notification Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-[62px] md:top-[70px] left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-4 py-2 rounded-xl bg-[#3A291C] text-[#FFFBF8] text-sm font-medium shadow-lg text-center whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
