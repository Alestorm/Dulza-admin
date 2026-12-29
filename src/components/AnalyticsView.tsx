import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Clock,
  DollarSign,
  PackageX,
  TrendingDown,
  TrendingUp,
  BarChart2,
} from 'lucide-react';
import type { Expense, Order, Product } from '../types';
import {
  calculateItemSubtotal,
  formatBs,
  getLocalDateString,
  getMonthString,
} from '../utils/logic';

interface AnalyticsViewProps {
  products: Product[];
  orders: Order[];
  expenses: Expense[];
}

type AnalyticsTab = 'dia' | 'semana' | 'mes' | 'productos';

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  products,
  orders,
  expenses,
}) => {
  const [tab, setTab] = useState<AnalyticsTab>('dia');
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateString());
  const [selectedMonth, setSelectedMonth] = useState(() => getMonthString());

  // Compute stats across products
  const productStats = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        category: string;
        priceBs: number;
        enabled: boolean;
        isArchived: boolean;
        soldCount: number;
        revenueBs: number;
      }
    >();

    for (const p of products) {
      if (!p.isArchived) {
        map.set(p.id, {
          id: p.id,
          name: p.name,
          category: p.category,
          priceBs: p.priceBs,
          enabled: p.enabled,
          isArchived: p.isArchived,
          soldCount: 0,
          revenueBs: 0,
        });
      }
    }

    for (const order of orders) {
      for (const item of order.items) {
        let entry = map.get(item.productId);
        if (!entry) {
          entry = {
            id: item.productId,
            name: item.nameSnapshot,
            category: 'otros',
            priceBs: item.unitPriceSnapshot,
            enabled: true,
            isArchived: false,
            soldCount: 0,
            revenueBs: 0,
          };
          map.set(item.productId, entry);
        }
        entry.soldCount += item.quantity;
        entry.revenueBs = Math.round((entry.revenueBs + calculateItemSubtotal(item)) * 100) / 100;
      }
    }

    const all = Array.from(map.values());
    const bestSellers = [...all].sort((a, b) => b.soldCount - a.soldCount || b.revenueBs - a.revenueBs);
    const zeroSellers = all.filter((p) => p.soldCount === 0);

    return { bestSellers, zeroSellers };
  }, [products, orders]);

  // Day stats
  const dayStats = useMemo(() => {
    let income = 0;
    let cash = 0;
    let qr = 0;
    let countOrders = 0;

    for (const o of orders) {
      for (const p of o.payments) {
        if (getLocalDateString(p.paidAt) === selectedDate) {
          if (p.method === 'efectivo') cash += p.amountBs;
          else qr += p.amountBs;
          income += p.amountBs;
        }
      }
      if (getLocalDateString(o.createdAt) === selectedDate) {
        countOrders += 1;
      }
    }

    let exp = 0;
    for (const e of expenses) {
      if (e.date === selectedDate) exp += e.amountBs;
    }

    return {
      income: Math.round(income * 100) / 100,
      cash: Math.round(cash * 100) / 100,
      qr: Math.round(qr * 100) / 100,
      expense: Math.round(exp * 100) / 100,
      net: Math.round((income - exp) * 100) / 100,
      ordersCount: countOrders,
    };
  }, [orders, expenses, selectedDate]);

  // Week stats (past 7 days ending on selectedDate)
  const weekStats = useMemo(() => {
    const [y, m, dNum] = selectedDate.split('-').map(Number);
    let totalIncome = 0;
    let totalExpense = 0;
    let totalOrders = 0;
    const dailyBreakdown: { date: string; income: number; expense: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(y, m - 1, dNum - i);
      const dStr = getLocalDateString(d);

      let dayInc = 0;
      for (const o of orders) {
        for (const p of o.payments) {
          if (getLocalDateString(p.paidAt) === dStr) dayInc += p.amountBs;
        }
        if (getLocalDateString(o.createdAt) === dStr) totalOrders += 1;
      }

      let dayExp = 0;
      for (const e of expenses) {
        if (e.date === dStr) dayExp += e.amountBs;
      }

      totalIncome += dayInc;
      totalExpense += dayExp;
      dailyBreakdown.push({ date: dStr, income: dayInc, expense: dayExp });
    }

    return {
      totalIncome: Math.round(totalIncome * 100) / 100,
      totalExpense: Math.round(totalExpense * 100) / 100,
      net: Math.round((totalIncome - totalExpense) * 100) / 100,
      totalOrders,
      dailyBreakdown,
    };
  }, [orders, expenses, selectedDate]);

  // Month stats
  const monthStats = useMemo(() => {
    let income = 0;
    let exp = 0;
    let countOrders = 0;

    for (const o of orders) {
      for (const p of o.payments) {
        if (getLocalDateString(p.paidAt).startsWith(`${selectedMonth}-`)) {
          income += p.amountBs;
        }
      }
      if (getLocalDateString(o.createdAt).startsWith(`${selectedMonth}-`)) {
        countOrders += 1;
      }
    }

    for (const e of expenses) {
      if (e.date.startsWith(`${selectedMonth}-`)) {
        exp += e.amountBs;
      }
    }

    return {
      income: Math.round(income * 100) / 100,
      expense: Math.round(exp * 100) / 100,
      net: Math.round((income - exp) * 100) / 100,
      ordersCount: countOrders,
    };
  }, [orders, expenses, selectedMonth]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#593D26] leading-tight">
            Estadísticas y rendimiento
          </h1>
          <p className="text-sm text-[#6E5847] mt-0.5">
            Análisis de productos más/menos vendidos y comparativas por día, semana y mes.
          </p>
        </div>

        {/* Tab Selector */}
        <div
          role="tablist"
          aria-label="Sección de estadísticas"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar bg-[#FFFBF8] border border-[#E5D2C4] p-1 rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'dia'}
            onClick={() => setTab('dia')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === 'dia' ? 'bg-[#B8522A] text-white' : 'text-[#593D26] hover:bg-[#FDF5EE]'
            }`}
          >
            Por Día
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'semana'}
            onClick={() => setTab('semana')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === 'semana' ? 'bg-[#B8522A] text-white' : 'text-[#593D26] hover:bg-[#FDF5EE]'
            }`}
          >
            Semanal (7 días)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'mes'}
            onClick={() => setTab('mes')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === 'mes' ? 'bg-[#B8522A] text-white' : 'text-[#593D26] hover:bg-[#FDF5EE]'
            }`}
          >
            Mensual
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'productos'}
            onClick={() => setTab('productos')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === 'productos' ? 'bg-[#B8522A] text-white' : 'text-[#593D26] hover:bg-[#FDF5EE]'
            }`}
          >
            Más / No vendidos
          </button>
        </div>
      </div>

      {/* TAB: DIA */}
      {tab === 'dia' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 bg-[#FFFBF8] border border-[#E5D2C4] p-4 rounded-2xl">
            <span className="text-sm font-semibold text-[#593D26]">Fecha seleccionada:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Ingresos del día</p>
              <p className="font-display text-3xl font-bold text-[#1E6E64] tabular-nums">
                {formatBs(dayStats.income)}
              </p>
              <p className="text-xs text-[#6E5847]">
                Ef: {formatBs(dayStats.cash)} · QR: {formatBs(dayStats.qr)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Gastos del día</p>
              <p className="font-display text-3xl font-bold text-[#9D2F2E] tabular-nums">
                {formatBs(dayStats.expense)}
              </p>
              <p className="text-xs text-[#6E5847]">Egresos registrados</p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Neto del día</p>
              <p
                className={`font-display text-3xl font-bold tabular-nums ${
                  dayStats.net < 0 ? 'text-[#9D2F2E]' : 'text-[#593D26]'
                }`}
              >
                {formatBs(dayStats.net)}
              </p>
              <p className="text-xs text-[#6E5847]">Ingresos − Gastos</p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Órdenes creadas</p>
              <p className="font-display text-3xl font-bold text-[#593D26] tabular-nums">
                {dayStats.ordersCount}
              </p>
              <p className="text-xs text-[#6E5847]">En esta fecha</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SEMANA */}
      {tab === 'semana' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 bg-[#FFFBF8] border border-[#E5D2C4] p-4 rounded-2xl">
            <span className="text-sm font-semibold text-[#593D26]">Fin de semana (últimos 7 días hasta):</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm tabular-nums"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Total cobrado (7 días)</p>
              <p className="font-display text-3xl font-bold text-[#1E6E64] tabular-nums">
                {formatBs(weekStats.totalIncome)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Total gastos (7 días)</p>
              <p className="font-display text-3xl font-bold text-[#9D2F2E] tabular-nums">
                {formatBs(weekStats.totalExpense)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Neto de la semana</p>
              <p className="font-display text-3xl font-bold text-[#593D26] tabular-nums">
                {formatBs(weekStats.net)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-5 space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#593D26]">Desglose diario (últimos 7 días)</h2>
            <div className="space-y-2">
              {weekStats.dailyBreakdown.map((d) => (
                <div key={d.date} className="flex items-center justify-between text-sm py-2 border-b border-[#EFE1D5]">
                  <span className="font-mono text-xs text-[#6E5847]">{d.date}</span>
                  <div className="flex gap-4 tabular-nums">
                    <span className="text-[#1E6E64]">Ingresos: {formatBs(d.income)}</span>
                    <span className="text-[#9D2F2E]">Gastos: {formatBs(d.expense)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: MES */}
      {tab === 'mes' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 bg-[#FFFBF8] border border-[#E5D2C4] p-4 rounded-2xl">
            <span className="text-sm font-semibold text-[#593D26]">Mes seleccionado:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Cobrado en el mes</p>
              <p className="font-display text-3xl font-bold text-[#1E6E64] tabular-nums">
                {formatBs(monthStats.income)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Gastos del mes</p>
              <p className="font-display text-3xl font-bold text-[#9D2F2E] tabular-nums">
                {formatBs(monthStats.expense)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Neto operativo</p>
              <p className="font-display text-3xl font-bold text-[#593D26] tabular-nums">
                {formatBs(monthStats.net)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Órdenes creadas</p>
              <p className="font-display text-3xl font-bold text-[#593D26] tabular-nums">
                {monthStats.ordersCount}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB: PRODUCTOS MÁS / NO VENDIDOS */}
      {tab === 'productos' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Top Sellers */}
          <section className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#EFE1D5] pb-2">
              <Award className="w-5 h-5 text-[#B8522A]" aria-hidden="true" />
              <h2 className="font-display text-2xl font-semibold text-[#593D26]">
                Productos más vendidos
              </h2>
            </div>
            <ul className="divide-y divide-[#EFE1D5]">
              {productStats.bestSellers
                .filter((p) => p.soldCount > 0)
                .slice(0, 10)
                .map((item, idx) => (
                  <li key={item.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-[#3A291C] truncate">
                        <span className="font-mono text-xs text-[#B8522A] mr-2">#{idx + 1}</span>
                        {item.name}
                      </p>
                      <p className="text-xs text-[#6E5847]">{item.category}</p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="font-semibold text-[#593D26]">{item.soldCount} unidades</p>
                      <p className="text-xs text-[#1E6E64]">{formatBs(item.revenueBs)}</p>
                    </div>
                  </li>
                ))}
              {productStats.bestSellers.filter((p) => p.soldCount > 0).length === 0 && (
                <p className="text-sm text-[#6E5847] py-6 text-center">
                  Aún no hay ventas registradas para generar ranking.
                </p>
              )}
            </ul>
          </section>

          {/* Zero Sellers (No vendidos) */}
          <section className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#EFE1D5] pb-2">
              <PackageX className="w-5 h-5 text-[#9D2F2E]" aria-hidden="true" />
              <h2 className="font-display text-2xl font-semibold text-[#593D26]">
                Productos sin ventas (0 unidades)
              </h2>
            </div>
            <p className="text-xs text-[#6E5847]">
              Productos activos que aún no registran salida en el historial. Considera pausarlos o promocionarlos.
            </p>
            <ul className="divide-y divide-[#EFE1D5] max-h-[380px] overflow-y-auto">
              {productStats.zeroSellers.map((item) => (
                <li key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <span className="text-[#3A291C] truncate">{item.name}</span>
                  <span className="text-xs text-[#8E7766] tabular-nums shrink-0">
                    {formatBs(item.priceBs)}
                  </span>
                </li>
              ))}
              {productStats.zeroSellers.length === 0 && (
                <p className="text-sm text-[#1E6E64] py-6 text-center font-medium">
                  ¡Excelente! Todos los productos del menú han registrado ventas.
                </p>
              )}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
};
