import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Calculator,
  Check,
  CheckCircle2,
  Coins,
  Download,
  FileSpreadsheet,
  Minus,
  Plus,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import type { BackupPayload, Expense, Order, PaymentMethod } from '../types';
import {
  createEntityId,
  db,
  exportFullBackup,
  importBackupPayload,
} from '../db/database';
import {
  buildExpensesCsv,
  buildOrdersCsv,
  computeDailySummary,
  computeMonthlySummary,
  downloadTextFile,
  formatBs,
  formatDateShort,
  formatMonthLabel,
  getLocalDateString,
  getMonthString,
  roundMoney,
  validateBackupPayload,
} from '../utils/logic';
import { Modal } from './Modal';
import { PWAInstallButton } from './PWAControls';

interface AccountingViewProps {
  orders: Order[];
  expenses: Expense[];
  onNotify: (message: string) => void;
}

const BILL_DENOMINATIONS = [
  { value: 200, label: '200 Bs', accent: 'border-blue-300 bg-blue-50/70 text-blue-900' },
  { value: 100, label: '100 Bs', accent: 'border-red-300 bg-red-50/70 text-red-900' },
  { value: 50, label: '50 Bs', accent: 'border-purple-300 bg-purple-50/70 text-purple-900' },
  { value: 20, label: '20 Bs', accent: 'border-amber-300 bg-amber-50/70 text-amber-900' },
  { value: 10, label: '10 Bs', accent: 'border-teal-300 bg-teal-50/70 text-teal-900' },
];

const COIN_DENOMINATIONS = [
  { value: 5, label: '5 Bs', accent: 'border-yellow-300 bg-yellow-50/70 text-yellow-900' },
  { value: 2, label: '2 Bs', accent: 'border-stone-300 bg-stone-100/70 text-stone-900' },
  { value: 1, label: '1 Bs', accent: 'border-stone-300 bg-stone-100/70 text-stone-900' },
  { value: 0.5, label: '0.50 Bs', accent: 'border-stone-300 bg-stone-100/70 text-stone-900' },
];

export const AccountingView: React.FC<AccountingViewProps> = ({
  orders,
  expenses,
  onNotify,
}) => {
  const [period, setPeriod] = useState<'dia' | 'mes'>('dia');
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateString());
  const [selectedMonth, setSelectedMonth] = useState(() => getMonthString());

  // Expense form
  const [expDate, setExpDate] = useState(() => getLocalDateString());
  const [expConcept, setExpConcept] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expMethod, setExpMethod] = useState<PaymentMethod>('efectivo');
  const [expError, setExpError] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  // Import JSON backup modal
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [importError, setImportError] = useState('');

  // Arqueo de caja state
  const [arqueoOpen, setArqueoOpen] = useState(false);
  const [countMode, setCountMode] = useState<'assistant' | 'direct'>('assistant');
  const [denomCounts, setDenomCounts] = useState<Record<number, number>>({});
  const [physicalCash, setPhysicalCash] = useState('');
  const [expenseFromDrawer, setExpenseFromDrawer] = useState(true);
  const [hasInitialBase, setHasInitialBase] = useState(false);
  const [initialBaseCash, setInitialBaseCash] = useState('');
  const [qrVerified, setQrVerified] = useState(false);

  const dailySummary = useMemo(
    () => computeDailySummary(orders, expenses, selectedDate),
    [orders, expenses, selectedDate]
  );

  const monthlySummary = useMemo(
    () => computeMonthlySummary(orders, expenses, selectedMonth),
    [orders, expenses, selectedMonth]
  );

  const expensesForDay = useMemo(
    () =>
      expenses
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [expenses, selectedDate]
  );

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const concept = expConcept.trim();
    const amount = Number.parseFloat(expAmount.replace(',', '.'));
    if (!concept) {
      setExpError('Escribe el concepto del gasto.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setExpError('Ingresa un monto mayor a 0 Bs.');
      return;
    }
    if (!expDate) {
      setExpError('Elige una fecha válida.');
      return;
    }

    setSavingExp(true);
    try {
      const entry: Expense = {
        id: createEntityId('exp'),
        concept,
        amountBs: roundMoney(amount),
        method: expMethod,
        date: expDate,
        createdAt: new Date().toISOString(),
      };
      await db.expenses.put(entry);
      setExpConcept('');
      setExpAmount('');
      setExpError('');
      setSelectedDate(expDate);
      setSelectedMonth(expDate.slice(0, 7));
      onNotify(`Gasto registrado: ${concept} (${formatBs(entry.amountBs)}).`);
    } finally {
      setSavingExp(false);
    }
  };

  const handleDeleteExpense = async (expense: Expense) => {
    await db.expenses.delete(expense.id);
    onNotify(`Gasto "${expense.concept}" eliminado.`);
  };

  const handleExportJson = async () => {
    const payload = await exportFullBackup();
    const dateStamp = getLocalDateString();
    downloadTextFile(
      JSON.stringify(payload, null, 2),
      `dulza-respaldo-${dateStamp}.json`,
      'application/json'
    );
    onNotify('Respaldo JSON descargado.');
  };

  const handleExportOrdersCsv = () => {
    const csv = buildOrdersCsv(orders);
    downloadTextFile(csv, `dulza-ordenes-${getLocalDateString()}.csv`, 'text/csv;charset=utf-8;');
    onNotify('Archivo ordenes.csv descargado.');
  };

  const handleExportExpensesCsv = () => {
    const csv = buildExpensesCsv(expenses);
    downloadTextFile(csv, `dulza-gastos-${getLocalDateString()}.csv`, 'text/csv;charset=utf-8;');
    onNotify('Archivo gastos.csv descargado.');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const valid = validateBackupPayload(parsed);
      if (!valid) {
        setImportError('El archivo no tiene un formato de respaldo válido de Dulza Ops.');
        return;
      }
      setPendingBackup(valid);
    } catch {
      setImportError('No se pudo leer el archivo JSON. Verifica que no esté dañado.');
    }
  };

  const handleConfirmImport = async (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    const result = await importBackupPayload(pendingBackup, mode);
    setPendingBackup(null);
    onNotify(
      mode === 'replace'
        ? `Respaldo restaurado (${result.products} productos, ${result.orders} órdenes, ${result.expenses} gastos).`
        : `Respaldo fusionado (${result.orders} órdenes totales).`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Period Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#593D26] leading-tight">
            Contabilidad y respaldo
          </h1>
          <p className="text-sm text-[#6E5847] mt-0.5">
            Los ingresos se cuentan en la fecha real en que se cobra cada pago o seña.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            role="tablist"
            aria-label="Periodo contable"
            className="inline-flex rounded-xl border border-[#E5D2C4] bg-[#FFFBF8] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={period === 'dia'}
              onClick={() => setPeriod('dia')}
              className={`min-h-[36px] px-4 rounded-lg text-sm font-medium transition-colors ${
                period === 'dia'
                  ? 'bg-[#B8522A] text-[#FFFBF8]'
                  : 'text-[#593D26] hover:bg-[#FDF5EE]'
              }`}
            >
              Día
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={period === 'mes'}
              onClick={() => setPeriod('mes')}
              className={`min-h-[36px] px-4 rounded-lg text-sm font-medium transition-colors ${
                period === 'mes'
                  ? 'bg-[#B8522A] text-[#FFFBF8]'
                  : 'text-[#593D26] hover:bg-[#FDF5EE]'
              }`}
            >
              Mes
            </button>
          </div>

          {period === 'dia' ? (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Seleccionar fecha"
                className="min-h-[44px] px-3 rounded-xl bg-[#FFFBF8] border border-[#E5D2C4] text-sm text-[#3A291C] tabular-nums"
              />
              <button
                type="button"
                onClick={() => {
                  setCountMode('assistant');
                  setDenomCounts({});
                  setPhysicalCash('');
                  setExpenseFromDrawer(true);
                  setHasInitialBase(false);
                  setInitialBaseCash('');
                  setQrVerified(false);
                  setArqueoOpen(true);
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#1E6E64] text-[#FFFBF8] text-xs font-semibold hover:bg-[#175850] transition-colors whitespace-nowrap shadow-sm"
              >
                Arqueo de caja
              </button>
            </div>
          ) : (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Seleccionar mes"
              className="min-h-[44px] px-3 rounded-xl bg-[#FFFBF8] border border-[#E5D2C4] text-sm text-[#3A291C] tabular-nums"
            />
          )}
        </div>
      </div>

      {/* Period Summary KPIs */}
      {period === 'dia' ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Cobrado en el día</p>
              <p className="font-display text-3xl font-bold text-[#1E6E64] tabular-nums leading-tight">
                {formatBs(dailySummary.totalCollectedBs)}
              </p>
              <p className="text-xs text-[#6E5847] tabular-nums">
                Ef: {formatBs(dailySummary.cashCollectedBs)} · QR: {formatBs(dailySummary.qrCollectedBs)}
              </p>
            </div>

            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Saldo por cobrar</p>
              <p className="font-display text-3xl font-bold text-[#9A5A12] tabular-nums leading-tight">
                {formatBs(dailySummary.pendingBalanceBs)}
              </p>
              <p className="text-xs text-[#6E5847]">Órdenes activas del día</p>
            </div>

            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Gastos del día</p>
              <p className="font-display text-3xl font-bold text-[#9D2F2E] tabular-nums leading-tight">
                {formatBs(dailySummary.totalExpensesBs)}
              </p>
              <p className="text-xs text-[#6E5847] tabular-nums">
                {expensesForDay.length} {expensesForDay.length === 1 ? 'registro' : 'registros'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Neto de caja</p>
              <p
                className={`font-display text-3xl font-bold tabular-nums leading-tight ${
                  dailySummary.netCashBs < 0 ? 'text-[#9D2F2E]' : 'text-[#593D26]'
                }`}
              >
                {formatBs(dailySummary.netCashBs)}
              </p>
              <p className="text-xs text-[#6E5847]">Cobrado − Gastos</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Ranking Top Products */}
            <section className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-5 space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#593D26] border-b border-[#EFE1D5] pb-2">
                Más vendidos ({formatDateShort(selectedDate)})
              </h2>
              {dailySummary.topProducts.length === 0 ? (
                <p className="text-sm text-[#6E5847] py-4">
                  Aún no hay productos registrados para esta fecha.
                </p>
              ) : (
                <ul className="divide-y divide-[#EFE1D5]">
                  {dailySummary.topProducts.slice(0, 8).map((item, idx) => (
                    <li
                      key={item.productId}
                      className="py-2.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="min-w-0 truncate text-[#3A291C]">
                        <span className="text-xs font-mono text-[#8E7766] mr-2 tabular-nums">
                          {idx + 1}.
                        </span>
                        {item.name}
                      </span>
                      <span className="text-xs text-[#6E5847] tabular-nums whitespace-nowrap shrink-0">
                        <strong className="text-[#593D26]">{item.quantity} u.</strong> ·{' '}
                        {formatBs(item.revenueBs)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Day Expenses List */}
            <section className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-5 space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#593D26] border-b border-[#EFE1D5] pb-2">
                Gastos ({formatDateShort(selectedDate)})
              </h2>
              {expensesForDay.length === 0 ? (
                <p className="text-sm text-[#6E5847] py-4">
                  Sin gastos registrados en esta fecha.
                </p>
              ) : (
                <ul className="divide-y divide-[#EFE1D5]">
                  {expensesForDay.map((expense) => (
                    <li
                      key={expense.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="text-[#3A291C] font-medium truncate">{expense.concept}</p>
                        <p className="text-xs text-[#6E5847]">
                          {expense.method === 'qr' ? 'QR Simple' : 'Efectivo'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-semibold text-[#9D2F2E] tabular-nums">
                          {formatBs(expense.amountBs)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(expense)}
                          aria-label={`Eliminar gasto ${expense.concept}`}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#8E7766] hover:text-[#9D2F2E] hover:bg-[#9D2F2E]/10"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Cobrado en el mes</p>
              <p className="font-display text-3xl font-bold text-[#1E6E64] tabular-nums leading-tight">
                {formatBs(monthlySummary.totalCollectedBs)}
              </p>
              <p className="text-xs text-[#6E5847]">{formatMonthLabel(selectedMonth)}</p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Efectivo / QR</p>
              <p className="font-display text-2xl font-bold text-[#593D26] tabular-nums leading-tight">
                {formatBs(monthlySummary.cashCollectedBs)}
              </p>
              <p className="text-xs text-[#6E5847] tabular-nums">
                QR Simple: {formatBs(monthlySummary.qrCollectedBs)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Gastos del mes</p>
              <p className="font-display text-3xl font-bold text-[#9D2F2E] tabular-nums leading-tight">
                {formatBs(monthlySummary.totalExpensesBs)}
              </p>
              <p className="text-xs text-[#6E5847]">Total egresos</p>
            </div>
            <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 space-y-1">
              <p className="text-xs font-medium text-[#6E5847]">Neto operativo</p>
              <p
                className={`font-display text-3xl font-bold tabular-nums leading-tight ${
                  monthlySummary.netOperatingBs < 0 ? 'text-[#9D2F2E]' : 'text-[#593D26]'
                }`}
              >
                {formatBs(monthlySummary.netOperatingBs)}
              </p>
              <p className="text-xs text-[#6E5847]">Ingresos − Gastos</p>
            </div>
          </div>

          <section className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-5 space-y-3">
            <h2 className="font-display text-2xl font-semibold text-[#593D26] border-b border-[#EFE1D5] pb-2">
              Detalle diario · {formatMonthLabel(selectedMonth)}
            </h2>
            {monthlySummary.dailyRows.length === 0 ? (
              <p className="text-sm text-[#6E5847] py-4">
                No hay movimientos registrados en este mes.
              </p>
            ) : (
              <div className="overflow-x-auto -mx-2 px-2">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5D2C4] text-xs font-semibold text-[#6E5847]">
                      <th className="py-2 pr-3">Fecha</th>
                      <th className="py-2 px-3 text-right">Efectivo</th>
                      <th className="py-2 px-3 text-right">QR</th>
                      <th className="py-2 px-3 text-right">Ingresos</th>
                      <th className="py-2 px-3 text-right">Gastos</th>
                      <th className="py-2 pl-3 text-right">Neto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE1D5] tabular-nums">
                    {monthlySummary.dailyRows.map((row) => (
                      <tr key={row.date} className="hover:bg-[#FDF5EE]/70">
                        <td className="py-2.5 pr-3 whitespace-nowrap text-[#3A291C] font-medium">
                          {formatDateShort(row.date)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#6E5847]">
                          {formatBs(row.cashBs)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#6E5847]">
                          {formatBs(row.qrBs)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#1E6E64] font-medium">
                          {formatBs(row.incomeBs)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#9D2F2E]">
                          {formatBs(row.expenseBs)}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-semibold text-[#593D26]">
                          {formatBs(row.netBs)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Register Expense Form & Manual Backup */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-5 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#593D26] border-b border-[#EFE1D5] pb-2">
            Registrar gasto
          </h2>
          <form onSubmit={handleAddExpense} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="exp-date" className="block text-xs font-semibold text-[#593D26]">
                  Fecha
                </label>
                <input
                  id="exp-date"
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="exp-amount" className="block text-xs font-semibold text-[#593D26]">
                  Monto (Bs)
                </label>
                <input
                  id="exp-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="0.5"
                  value={expAmount}
                  onChange={(e) => {
                    setExpAmount(e.target.value);
                    if (expError) setExpError('');
                  }}
                  placeholder="35"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="exp-concept" className="block text-xs font-semibold text-[#593D26]">
                Concepto
              </label>
              <input
                id="exp-concept"
                type="text"
                value={expConcept}
                onChange={(e) => {
                  setExpConcept(e.target.value);
                  if (expError) setExpError('');
                }}
                placeholder="Ej: Compra de frutillas y leche"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExpMethod('efectivo')}
                className={`flex-1 min-h-[42px] rounded-xl border text-xs font-semibold ${
                  expMethod === 'efectivo'
                    ? 'border-[#B8522A] bg-[#B8522A] text-[#FFFBF8]'
                    : 'border-[#E5D2C4] bg-[#FFFBF8] text-[#593D26]'
                }`}
              >
                Efectivo
              </button>
              <button
                type="button"
                onClick={() => setExpMethod('qr')}
                className={`flex-1 min-h-[42px] rounded-xl border text-xs font-semibold ${
                  expMethod === 'qr'
                    ? 'border-[#B8522A] bg-[#B8522A] text-[#FFFBF8]'
                    : 'border-[#E5D2C4] bg-[#FFFBF8] text-[#593D26]'
                }`}
              >
                QR Simple
              </button>
            </div>

            {expError && <p className="text-xs font-medium text-[#9D2F2E]">{expError}</p>}

            <button
              type="submit"
              disabled={savingExp}
              className="w-full min-h-[46px] rounded-xl bg-[#B8522A] text-[#FFFBF8] text-sm font-semibold hover:bg-[#9A411F] disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{savingExp ? 'Guardando...' : 'Agregar gasto'}</span>
            </button>
          </form>
        </section>

        <section className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-5 space-y-4">
          <div className="border-b border-[#EFE1D5] pb-2">
            <h2 className="font-display text-2xl font-semibold text-[#593D26]">
              Respaldo manual
            </h2>
            <p className="text-xs text-[#6E5847] mt-0.5">
              Los datos viven en este dispositivo. Descarga un respaldo periódico para proteger tu historial.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="min-h-[46px] px-4 rounded-xl bg-[#593D26] text-[#FFFBF8] text-sm font-medium hover:bg-[#3A291C] inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Exportar JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[46px] px-4 rounded-xl border border-[#D6BFA9] bg-[#FFFBF8] text-[#593D26] text-sm font-medium hover:bg-[#FDF5EE] inline-flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Importar JSON</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleFileSelected}
            />

            <button
              type="button"
              onClick={handleExportOrdersCsv}
              className="min-h-[44px] px-4 rounded-xl border border-[#E5D2C4] bg-[#FDF5EE] text-[#593D26] text-xs font-semibold hover:bg-[#EFE1D5] inline-flex items-center justify-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>Exportar ordenes.csv</span>
            </button>

            <button
              type="button"
              onClick={handleExportExpensesCsv}
              className="min-h-[44px] px-4 rounded-xl border border-[#E5D2C4] bg-[#FDF5EE] text-[#593D26] text-xs font-semibold hover:bg-[#EFE1D5] inline-flex items-center justify-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>Exportar gastos.csv</span>
            </button>
          </div>

          <div className="pt-3.5 border-t border-[#EFE1D5] flex items-center justify-between gap-3 flex-wrap">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-[#593D26] block">
                Aplicación PWA & Funcionamiento Offline
              </span>
              <p className="text-[11px] text-[#6E5847]">
                Instala Dulza Ops en tu celular, tablet o PC para abrirla en pantalla completa sin internet.
              </p>
            </div>
            <PWAInstallButton />
          </div>

          {importError && (
            <p className="text-xs font-medium text-[#9D2F2E] bg-[#9D2F2E]/10 rounded-lg px-3 py-2">
              {importError}
            </p>
          )}
        </section>
      </div>

      {/* Confirm JSON Import Modal */}
      <Modal
        open={Boolean(pendingBackup)}
        onClose={() => setPendingBackup(null)}
        title="Importar respaldo JSON"
        size="sm"
      >
        {pendingBackup && (
          <div className="space-y-4 text-sm text-[#6E5847]">
            <p>
              Archivo válido con{' '}
              <strong className="text-[#3A291C]">{pendingBackup.products.length}</strong> productos,{' '}
              <strong className="text-[#3A291C]">{pendingBackup.orders.length}</strong> órdenes y{' '}
              <strong className="text-[#3A291C]">{pendingBackup.expenses.length}</strong> gastos.
            </p>
            <p className="text-xs">
              Elige si deseas fusionar con tus datos actuales (mantiene el registro más reciente por ID) o reemplazar todo el contenido local.
            </p>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleConfirmImport('merge')}
                className="w-full min-h-[46px] rounded-xl bg-[#B8522A] text-[#FFFBF8] font-semibold hover:bg-[#9A411F]"
              >
                Fusionar con datos actuales
              </button>
              <button
                type="button"
                onClick={() => handleConfirmImport('replace')}
                className="w-full min-h-[44px] rounded-xl border border-[#9D2F2E]/40 text-[#9D2F2E] font-medium hover:bg-[#9D2F2E]/10"
              >
                Reemplazar todos los datos
              </button>
            </div>
          </div>
        )}
      </Modal>
      {/* Arqueo de Caja Modal */}
      <Modal
        open={arqueoOpen}
        onClose={() => setArqueoOpen(false)}
        title={`Arqueo de Caja · ${formatDateShort(selectedDate)}`}
        subtitle="Verificación limpia y sencilla del dinero del día"
        size="md"
      >
        {(() => {
          const cashCollected = dailySummary.cashCollectedBs;
          const qrCollected = dailySummary.qrCollectedBs;
          const cashExpenses = dailySummary.cashExpensesBs;
          const baseFund = hasInitialBase ? (Number.parseFloat(initialBaseCash.replace(',', '.')) || 0) : 0;
          const effectiveCashExpenses = expenseFromDrawer ? cashExpenses : 0;
          const expectedInDrawer = roundMoney(Math.max(0, baseFund + cashCollected - effectiveCashExpenses));

          const totalBillsCounted = BILL_DENOMINATIONS.reduce(
            (sum, d) => sum + (denomCounts[d.value] ?? 0) * d.value,
            0
          );
          const totalCoinsCounted = COIN_DENOMINATIONS.reduce(
            (sum, d) => sum + (denomCounts[d.value] ?? 0) * d.value,
            0
          );
          const assistantTotal = roundMoney(totalBillsCounted + totalCoinsCounted);

          const counted = countMode === 'assistant'
            ? assistantTotal
            : (Number.parseFloat(physicalCash.replace(',', '.')) || 0);

          const hasCountedInput = countMode === 'assistant'
            ? Object.values(denomCounts).some((c) => c > 0)
            : physicalCash.trim() !== '';

          const diff = roundMoney(counted - expectedInDrawer);

          const updateDenom = (val: number, delta: number) => {
            setDenomCounts((prev) => {
              const current = prev[val] ?? 0;
              const nextVal = Math.max(0, current + delta);
              if (nextVal === 0) {
                const copy = { ...prev };
                delete copy[val];
                return copy;
              }
              return { ...prev, [val]: nextVal };
            });
          };

          const resetCalculator = () => {
            setDenomCounts({});
            setPhysicalCash('');
          };

          return (
            <div className="space-y-4">
              {/* Tarjeta 1: Efectivo que debe haber en la gaveta */}
              <div className="p-4 rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] space-y-3">
                <div className="flex items-center justify-between border-b border-[#EFE1D5] pb-2">
                  <span className="text-xs font-bold text-[#593D26] uppercase tracking-wider flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-[#B8522A]" />
                    <span>Efectivo en gaveta física</span>
                  </span>
                  <span className="text-xs text-[#8E7766]">Tienda</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[#3A291C]">
                    <span>Ventas en efectivo registradas hoy:</span>
                    <strong className="text-sm font-bold tabular-nums text-[#3A291C]">
                      {formatBs(cashCollected)}
                    </strong>
                  </div>

                  {/* Gastos en efectivo si los hubo (ej. leche de 30 Bs) */}
                  {cashExpenses > 0 && (
                    <div className="p-2.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] space-y-2">
                      <div className="flex items-center justify-between text-[#9D2F2E]">
                        <span>- Gastos pagados en efectivo:</span>
                        <strong className="text-sm font-bold tabular-nums">
                          -{formatBs(cashExpenses)}
                        </strong>
                      </div>
                      <label className="flex items-start gap-2 cursor-pointer text-[11px] text-[#6E5847] pt-1 border-t border-[#EFE1D5]">
                        <input
                          type="checkbox"
                          checked={expenseFromDrawer}
                          onChange={(e) => setExpenseFromDrawer(e.target.checked)}
                          className="mt-0.5 rounded text-[#B8522A] focus:ring-[#B8522A]"
                        />
                        <span>
                          ¿Este gasto se pagó con dinero de la gaveta?{' '}
                          <strong className="text-[#3A291C]">
                            {expenseFromDrawer ? '(Sí, se descuenta de la gaveta)' : '(No, se pagó aparte)'}
                          </strong>
                        </span>
                      </label>
                    </div>
                  )}

                  {/* Fondo inicial opcional (para dar cambio) */}
                  {hasInitialBase ? (
                    <div className="p-2.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] flex items-center justify-between gap-2">
                      <div className="text-xs">
                        <span className="font-semibold text-[#593D26] block">Fondo de cambio inicial:</span>
                        <span className="text-[10px] text-[#8E7766]">Dinero con el que abrió la caja</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="1"
                          value={initialBaseCash}
                          onChange={(e) => setInitialBaseCash(e.target.value)}
                          placeholder="0"
                          className="w-20 px-2 py-1 text-right text-xs rounded-lg border border-[#D6BFA9] bg-white font-bold tabular-nums"
                        />
                        <span className="text-xs text-[#6E5847]">Bs</span>
                        <button
                          type="button"
                          onClick={() => {
                            setHasInitialBase(false);
                            setInitialBaseCash('');
                          }}
                          className="text-[10px] text-[#9D2F2E] hover:underline ml-1"
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setHasInitialBase(true)}
                      className="text-[11px] text-[#8E7766] hover:text-[#593D26] underline transition-colors"
                    >
                      + ¿Empezaste el día con fondo base de cambio? (Opcional)
                    </button>
                  )}

                  {/* Resultado esperado */}
                  <div className="pt-2 border-t border-[#EFE1D5] flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-[#593D26] block">
                        Debe haber en tu gaveta:
                      </span>
                      <span className="text-[10px] text-[#8E7766]">
                        {expenseFromDrawer && cashExpenses > 0
                          ? `Ventas (${formatBs(cashCollected)}) - Gastos (${formatBs(cashExpenses)})`
                          : `Ventas en efectivo (${formatBs(cashCollected)})`}
                        {hasInitialBase && baseFund > 0 ? ` + Base (${formatBs(baseFund)})` : ''}
                      </span>
                    </div>
                    <span className="font-display text-2xl font-bold text-[#B8522A] tabular-nums">
                      {formatBs(expectedInDrawer)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Tarjeta 2: Conteo de Dinero Físico (Asistente ultra simple) */}
              <div className="p-4 rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-[#3A291C] flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-[#B8522A]" />
                    <span>¿Cuánto dinero tienes en mano?</span>
                  </h3>

                  {/* Selector de modo */}
                  <div className="inline-flex rounded-lg border border-[#E5D2C4] bg-[#FDF5EE] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setCountMode('assistant')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        countMode === 'assistant'
                          ? 'bg-white text-[#B8522A] shadow-xs font-semibold'
                          : 'text-[#6E5847] hover:text-[#3A291C]'
                      }`}
                    >
                      Billetes y monedas
                    </button>
                    <button
                      type="button"
                      onClick={() => setCountMode('direct')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        countMode === 'direct'
                          ? 'bg-white text-[#B8522A] shadow-xs font-semibold'
                          : 'text-[#6E5847] hover:text-[#3A291C]'
                      }`}
                    >
                      Monto directo
                    </button>
                  </div>
                </div>

                {countMode === 'assistant' ? (
                  <div className="space-y-3">
                    {/* Visualizador del total contado */}
                    <div className="p-3 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-[#8E7766] block">Total que vas contando:</span>
                        <span className="font-display text-2xl font-bold text-[#3A291C] tabular-nums">
                          {formatBs(assistantTotal)}
                        </span>
                        <span className="text-[10px] text-[#6E5847] block tabular-nums">
                          Billetes: {formatBs(totalBillsCounted)} · Monedas: {formatBs(totalCoinsCounted)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {assistantTotal > 0 && (
                          <button
                            type="button"
                            onClick={resetCalculator}
                            className="min-h-[36px] px-2.5 rounded-lg border border-[#E5D2C4] bg-white text-xs text-[#9D2F2E] hover:bg-[#FDF2F2] inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Borrar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setPhysicalCash(String(expectedInDrawer));
                            setCountMode('direct');
                          }}
                          className="min-h-[36px] px-2.5 rounded-lg border border-[#D6BFA9] bg-white text-xs font-semibold text-[#593D26] hover:bg-[#FDF5EE]"
                        >
                          Poner exacto ({expectedInDrawer})
                        </button>
                      </div>
                    </div>

                    {/* Billetes */}
                    <div>
                      <p className="text-[11px] font-bold text-[#8E7766] uppercase tracking-wider mb-1.5">
                        💵 Billetes de Bolivia (Toca + para sumar)
                      </p>
                      <div className="grid grid-cols-5 gap-1.5">
                        {BILL_DENOMINATIONS.map((denom) => {
                          const count = denomCounts[denom.value] ?? 0;
                          return (
                            <div
                              key={denom.value}
                              className={`p-1.5 rounded-xl border text-center transition-all ${
                                count > 0
                                  ? `${denom.accent} ring-2 ring-[#B8522A]/30 shadow-xs`
                                  : 'border-[#E5D2C4] bg-white text-[#593D26]'
                              }`}
                            >
                              <span className="text-xs font-bold block">{denom.label}</span>
                              <div className="flex items-center justify-center gap-1 my-1">
                                <button
                                  type="button"
                                  disabled={count === 0}
                                  onClick={() => updateDenom(denom.value, -1)}
                                  className="w-6 h-6 rounded-md bg-[#EFE1D5] hover:bg-[#D6BFA9] disabled:opacity-20 flex items-center justify-center text-[#593D26]"
                                  aria-label={`Restar ${denom.label}`}
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-4 text-center text-xs font-bold tabular-nums">
                                  {count}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateDenom(denom.value, 1)}
                                  className="w-6 h-6 rounded-md bg-[#B8522A] hover:bg-[#9A411F] text-white flex items-center justify-center shadow-xs"
                                  aria-label={`Sumar ${denom.label}`}
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <span className="text-[10px] text-[#8E7766] block tabular-nums truncate">
                                {count > 0 ? `${count * denom.value} Bs` : '0'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Monedas */}
                    <div>
                      <p className="text-[11px] font-bold text-[#8E7766] uppercase tracking-wider mb-1.5">
                        🪙 Monedas (Toca + para sumar)
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {COIN_DENOMINATIONS.map((denom) => {
                          const count = denomCounts[denom.value] ?? 0;
                          return (
                            <div
                              key={denom.value}
                              className={`p-1.5 rounded-xl border text-center transition-all ${
                                count > 0
                                  ? `${denom.accent} ring-2 ring-[#B8522A]/30 shadow-xs`
                                  : 'border-[#E5D2C4] bg-white text-[#593D26]'
                              }`}
                            >
                              <span className="text-xs font-bold block">{denom.label}</span>
                              <div className="flex items-center justify-center gap-1 my-1">
                                <button
                                  type="button"
                                  disabled={count === 0}
                                  onClick={() => updateDenom(denom.value, -1)}
                                  className="w-6 h-6 rounded-md bg-[#EFE1D5] hover:bg-[#D6BFA9] disabled:opacity-20 flex items-center justify-center text-[#593D26]"
                                  aria-label={`Restar ${denom.label}`}
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-4 text-center text-xs font-bold tabular-nums">
                                  {count}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateDenom(denom.value, 1)}
                                  className="w-6 h-6 rounded-md bg-[#593D26] hover:bg-[#3A291C] text-white flex items-center justify-center shadow-xs"
                                  aria-label={`Sumar ${denom.label}`}
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <span className="text-[10px] text-[#8E7766] block tabular-nums truncate">
                                {count > 0 ? `${formatBs(count * denom.value)}` : '0'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Modo Entrada Directa */
                  <div className="space-y-2">
                    <label htmlFor="physical-cash" className="block text-xs font-medium text-[#6E5847]">
                      Escribe el total de dinero físico que contaste (Bs):
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="physical-cash"
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        value={physicalCash}
                        onChange={(e) => setPhysicalCash(e.target.value)}
                        placeholder={`Ej: ${expectedInDrawer}`}
                        className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-xl font-bold text-[#3A291C] tabular-nums focus:border-[#B8522A]"
                      />
                      <button
                        type="button"
                        onClick={() => setPhysicalCash(String(expectedInDrawer))}
                        className="px-3 min-h-[46px] rounded-xl border border-[#D6BFA9] bg-[#FFFBF8] text-xs font-semibold text-[#593D26] hover:bg-[#F9EBE1] whitespace-nowrap"
                      >
                        Poner exacto ({expectedInDrawer})
                      </button>
                    </div>
                  </div>
                )}

                {/* Tarjeta 3: Resultado del Cuadre (Limpio, reconfortante, comprensible) */}
                {hasCountedInput && (
                  <div
                    className={`p-3.5 rounded-xl border transition-all ${
                      diff === 0
                        ? 'bg-[#1E6E64]/10 border-[#1E6E64]/30 text-[#1E6E64]'
                        : diff > 0
                          ? 'bg-[#9A5A12]/10 border-[#9A5A12]/30 text-[#9A5A12]'
                          : 'bg-[#B8522A]/10 border-[#B8522A]/30 text-[#B8522A]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {diff === 0 ? (
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                      ) : (
                        <AlertCircle className="w-5 h-5 shrink-0" />
                      )}
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider">
                          {diff === 0
                            ? '✓ Caja cuadrada a la perfección'
                            : diff > 0
                              ? `Sobrante en gaveta: +${formatBs(diff)}`
                              : `Diferencia en gaveta: -${formatBs(Math.abs(diff))}`}
                        </p>
                        <p className="text-xs mt-0.5 leading-relaxed text-[#3A291C]">
                          {diff === 0 && (
                            <span>
                              Tienes exactamente <strong>{formatBs(counted)}</strong> en la gaveta, igual a lo esperado por el sistema.
                            </span>
                          )}
                          {diff > 0 && (
                            <span>
                              Tienes <strong>{formatBs(counted)}</strong> en mano ({formatBs(diff)} más de los {formatBs(expectedInDrawer)} esperados).{' '}
                              {cashExpenses > 0 && expenseFromDrawer
                                ? `¿El gasto de ${formatBs(cashExpenses)} de leche no se sacó de la gaveta? Si fue pagado aparte, desmarca la casilla del gasto arriba para cuadrarlo.`
                                : 'Puede deberse a propinas de clientes o dinero personal en la gaveta.'}
                            </span>
                          )}
                          {diff < 0 && (
                            <span>
                              Tienes <strong>{formatBs(counted)}</strong> en mano ({formatBs(Math.abs(diff))} menos de los {formatBs(expectedInDrawer)} esperados).{' '}
                              Revisa si pagaste algún delivery o ingrediente rápido en efectivo sin registrarlo en el sistema.
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Tarjeta 4: Dinero por QR Simple (Separado para que nadie lo busque en la caja) */}
              <div className="p-3.5 rounded-xl bg-[#1E6E64]/6 border border-[#1E6E64]/20 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1E6E64] flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4" />
                    <span>Cobros digitales por QR Simple (Banco)</span>
                  </span>
                  <span className="font-display text-lg font-bold text-[#1E6E64] tabular-nums">
                    {formatBs(qrCollected)}
                  </span>
                </div>
                <p className="text-[11px] text-[#593D26] leading-tight">
                  Este dinero ingresó directamente a tu cuenta bancaria. <strong>No debe buscarse en la gaveta física.</strong>
                </p>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-[#1E6E64] pt-1">
                  <input
                    type="checkbox"
                    checked={qrVerified}
                    onChange={(e) => setQrVerified(e.target.checked)}
                    className="rounded text-[#1E6E64] focus:ring-[#1E6E64]"
                  />
                  <span>Verificado en el extracto / app del banco</span>
                </label>
              </div>

              {/* Tarjeta 5: Resumen Consolidado del Día (Efectivo + QR) */}
              <div className="p-3.5 rounded-2xl bg-[#FDF5EE] border border-[#E5D2C4] space-y-2 text-xs">
                <div className="flex items-center justify-between border-b border-[#EFE1D5] pb-2">
                  <span className="font-bold text-[#593D26] uppercase tracking-wider text-[11px]">
                    Total consolidado del día
                  </span>
                  <span className="font-bold text-[#1E6E64] text-xs tabular-nums">
                    Efectivo + QR
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center pt-0.5 tabular-nums">
                  <div className="p-2 rounded-xl bg-white border border-[#E5D2C4]">
                    <span className="text-[10px] text-[#8E7766] block font-medium">Ventas totales</span>
                    <span className="font-bold text-[#3A291C] text-xs">
                      {formatBs(dailySummary.totalCollectedBs)}
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-[#E5D2C4]">
                    <span className="text-[10px] text-[#8E7766] block font-medium">Gastos totales</span>
                    <span className="font-bold text-[#9D2F2E] text-xs">
                      -{formatBs(dailySummary.totalExpensesBs)}
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-[#1E6E64]/10 border border-[#1E6E64]/30">
                    <span className="text-[10px] text-[#1E6E64] font-semibold block">Ganancia neta</span>
                    <span className="font-bold text-[#1E6E64] text-xs">
                      {formatBs(dailySummary.netCashBs)}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[#6E5847] text-center pt-1 leading-tight">
                  Dinero total ingresado hoy: <strong>{formatBs(dailySummary.netCashBs)}</strong> ({formatBs(counted || expectedInDrawer)} en gaveta + {formatBs(qrCollected)} en banco)
                </p>
              </div>

              {/* Botón de Cierre */}
              <button
                type="button"
                onClick={() => {
                  setArqueoOpen(false);
                  onNotify(
                    `Arqueo guardado · ${hasCountedInput && diff === 0 ? 'Caja cuadrada al 100%' : `Efectivo en gaveta: ${formatBs(counted)}`}.`
                  );
                }}
                className="w-full min-h-[48px] rounded-xl bg-[#1E6E64] text-[#FFFBF8] text-sm font-semibold hover:bg-[#175850] transition-colors shadow-sm"
              >
                Guardar cierre de caja
              </button>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
