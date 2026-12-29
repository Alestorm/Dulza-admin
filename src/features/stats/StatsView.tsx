import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  DollarSign,
  PackageX,
  TrendingUp,
} from 'lucide-react';
import type { Expense, Order, Product } from '../../types';
import { getLocalDateString, getMonthString, formatBs } from '../../utils/logic';
import { computeStatsSummary } from './statsUtils';
import { DailyBarsChart } from './DailyBarsChart';
import { PaymentSplitDonut } from './PaymentSplitDonut';
import { TopProductsChart } from './TopProductsChart';

interface StatsViewProps {
  orders: Order[];
  expenses: Expense[];
  products: Product[];
}

export const StatsView: React.FC<StatsViewProps> = ({
  orders,
  expenses,
  products,
}) => {
  const [mode, setMode] = useState<'dia' | 'mes'>('dia');
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateString());
  const [selectedMonth, setSelectedMonth] = useState(() => getMonthString());

  const targetStr = mode === 'dia' ? selectedDate : selectedMonth;
  const summary = useMemo(
    () => computeStatsSummary(orders, expenses, products, mode, targetStr),
    [orders, expenses, products, mode, targetStr]
  );

  return (
    <div className="space-y-6">
      {/* Header & Mode Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#3E3228] leading-tight">
            Estadísticas y rendimiento
          </h1>
          <p className="text-sm text-[#7A6A58] mt-0.5">
            Análisis de ingresos cobrados por fecha de pago, métodos, gastos y top de ventas.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            role="tablist"
            aria-label="Modo de estadística"
            className="inline-flex rounded-xl border border-[#E8DCCE] bg-white p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'dia'}
              onClick={() => setMode('dia')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'dia'
                  ? 'bg-[#8C6239] text-white'
                  : 'text-[#3E3228] hover:bg-[#FAF6F1]'
              }`}
            >
              Por Día
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'mes'}
              onClick={() => setMode('mes')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'mes'
                  ? 'bg-[#8C6239] text-white'
                  : 'text-[#3E3228] hover:bg-[#FAF6F1]'
              }`}
            >
              Por Mes
            </button>
          </div>

          {mode === 'dia' ? (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Seleccionar día"
              className="min-h-[42px] px-3 rounded-xl bg-white border border-[#E8DCCE] text-sm text-[#3E3228] tabular-nums"
            />
          ) : (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Seleccionar mes"
              className="min-h-[42px] px-3 rounded-xl bg-white border border-[#E8DCCE] text-sm text-[#3E3228] tabular-nums"
            />
          )}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-[#E8DCCE] p-4 space-y-1 shadow-sm">
          <p className="text-xs font-medium text-[#7A6A58]">Total cobrado</p>
          <p className="font-display text-3xl font-bold text-[#6B8E6B] tabular-nums leading-tight">
            {formatBs(summary.collectedBs)}
          </p>
          <p className="text-xs text-[#7A6A58] tabular-nums">
            Ef: {formatBs(summary.cashBs)} · QR: {formatBs(summary.qrBs)}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E8DCCE] p-4 space-y-1 shadow-sm">
          <p className="text-xs font-medium text-[#7A6A58]">Total gastos</p>
          <p className="font-display text-3xl font-bold text-[#D97757] tabular-nums leading-tight">
            {formatBs(summary.expenseBs)}
          </p>
          <p className="text-xs text-[#7A6A58]">Egresos del periodo</p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E8DCCE] p-4 space-y-1 shadow-sm">
          <p className="text-xs font-medium text-[#7A6A58]">Neto (Ingresos − Gastos)</p>
          <p
            className={`font-display text-3xl font-bold tabular-nums leading-tight ${
              summary.netBs < 0 ? 'text-[#D97757]' : 'text-[#3E3228]'
            }`}
          >
            {formatBs(summary.netBs)}
          </p>
          <p className="text-xs text-[#7A6A58]">Balance operativo</p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E8DCCE] p-4 space-y-1 shadow-sm">
          <p className="text-xs font-medium text-[#7A6A58]">Por cobrar (Pendiente)</p>
          <p className="font-display text-3xl font-bold text-[#8C6239] tabular-nums leading-tight">
            {formatBs(summary.pendingBs)}
          </p>
          <p className="text-xs text-[#7A6A58]">Saldos en órdenes activas</p>
        </div>
      </div>

      {/* Daily Bars Chart Component */}
      <section className="rounded-2xl bg-white border border-[#E8DCCE] p-5 space-y-4 shadow-sm">
        <h2 className="font-display text-2xl font-semibold text-[#3E3228] border-b border-[#FAF6F1] pb-2">
          Ingresos vs. Gastos ({mode === 'dia' ? 'Día seleccionado' : 'Desglose mensual'})
        </h2>
        <DailyBarsChart days={summary.days} />
      </section>

      {/* Two Columns: Payment Split Donut & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Payment Split Donut */}
        <section className="rounded-2xl bg-white border border-[#E8DCCE] p-5 space-y-4 shadow-sm">
          <h2 className="font-display text-2xl font-semibold text-[#3E3228] border-b border-[#FAF6F1] pb-2">
            Métodos de cobro (Efectivo vs. QR)
          </h2>
          <PaymentSplitDonut cashBs={summary.cashBs} qrBs={summary.qrBs} />
        </section>

        {/* Top 5 Products Chart */}
        <section className="rounded-2xl bg-white border border-[#E8DCCE] p-5 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 border-b border-[#FAF6F1] pb-2">
            <Award className="w-5 h-5 text-[#8C6239]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#3E3228]">
              Top 5 productos más vendidos
            </h2>
          </div>
          <TopProductsChart products={summary.topProducts} />
        </section>
      </div>

      {/* Zero Sellers (No vendidos) */}
      <section className="rounded-2xl bg-white border border-[#E8DCCE] p-5 space-y-3 shadow-sm">
        <div className="flex items-center gap-2 border-b border-[#FAF6F1] pb-2">
          <PackageX className="w-5 h-5 text-[#D97757]" aria-hidden="true" />
          <h2 className="font-display text-2xl font-semibold text-[#3E3228]">
            Productos sin ventas (0 unidades)
          </h2>
        </div>
        <p className="text-xs text-[#7A6A58]">
          Artículos activos en el catálogo que no registran unidades vendidas en este periodo.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-2">
          {summary.zeroProducts.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF6F1] border border-[#E8DCCE] text-xs"
            >
              <span className="font-medium text-[#3E3228] truncate">{p.name}</span>
              <span className="text-[#7A6A58] tabular-nums shrink-0">{formatBs(p.priceBs)}</span>
            </div>
          ))}
          {summary.zeroProducts.length === 0 && (
            <p className="text-sm text-[#6B8E6B] font-medium py-3 col-span-full text-center">
              ¡Excelente! Todos los productos activos han registrado ventas.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
