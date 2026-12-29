import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  MessageCircle,
  Pencil,
  QrCode,
  ClipboardList,
  Trash2,
  ZoomIn,
  X,
} from 'lucide-react';
import {
  FULFILLMENT_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type Order,
  type OrderFilter,
  type PaymentEntry,
  type PaymentMethod,
} from '../types';
import { db, createEntityId } from '../db/database';
import {
  buildWhatsAppUrl,
  calculatePaidBs,
  calculateSaldoBs,
  derivePaymentStatus,
  extractIsoDatePart,
  filterOrdersByTab,
  formatBs,
  formatDateShort,
  getLocalDateString,
  getNextFulfillmentStatus,
  roundMoney,
} from '../utils/logic';
import { Modal } from './Modal';

interface OrdersViewProps {
  orders: Order[];
  onEditOrder: (order: Order) => void;
  onNotify: (message: string) => void;
}

const FILTERS: { id: OrderFilter; label: string }[] = [
  { id: 'activas', label: 'Activas' },
  { id: 'hoy', label: 'Hoy' },
  { id: 'pagadas', label: 'Pagadas' },
  { id: 'entregadas', label: 'Entregadas' },
];

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  onEditOrder,
  onNotify,
}) => {
  const [filter, setFilter] = useState<OrderFilter>('activas');
  const todayStr = getLocalDateString();

  // Payment / Abono modal
  const [payingOrder, setPayingOrder] = useState<Order | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('efectivo');
  const [cashReceived, setCashReceived] = useState('');
  const [payDate, setPayDate] = useState(todayStr);
  const [payError, setPayError] = useState('');
  const [saving, setSaving] = useState(false);
  const [zoomQrOpen, setZoomQrOpen] = useState(false);

  // Delete confirm modal
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);

  const visibleOrders = useMemo(
    () => filterOrdersByTab(orders, filter, todayStr),
    [orders, filter, todayStr]
  );

  const counts = useMemo(
    () => ({
      activas: filterOrdersByTab(orders, 'activas', todayStr).length,
      hoy: filterOrdersByTab(orders, 'hoy', todayStr).length,
      pagadas: filterOrdersByTab(orders, 'pagadas', todayStr).length,
      entregadas: filterOrdersByTab(orders, 'entregadas', todayStr).length,
    }),
    [orders, todayStr]
  );

  const openPaymentModal = (order: Order) => {
    const saldo = calculateSaldoBs(order.totalBs, order.paidBs);
    setPayingOrder(order);
    const saldoStr = saldo > 0 ? String(saldo) : '';
    setPayAmount(saldoStr);
    setCashReceived(saldoStr);
    setPayMethod('efectivo');
    setPayDate(getLocalDateString());
    setPayError('');
  };

  const numericPay = Number.parseFloat(payAmount.replace(',', '.')) || 0;
  const numericCash = Number.parseFloat(cashReceived.replace(',', '.')) || 0;
  const changeBs = roundMoney(numericCash - numericPay);

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingOrder || saving) return;
    const val = Number.parseFloat(payAmount.replace(',', '.'));
    const saldo = calculateSaldoBs(payingOrder.totalBs, payingOrder.paidBs);

    if (!Number.isFinite(val) || val <= 0) {
      setPayError('Ingresa un monto mayor a 0 Bs.');
      return;
    }
    if (val > saldo + 0.001) {
      setPayError(`El monto no puede superar el saldo pendiente (${formatBs(saldo)}).`);
      return;
    }
    if (payMethod === 'efectivo' && (!Number.isFinite(numericCash) || numericCash < val)) {
      setPayError('El efectivo recibido es menor al monto a cobrar.');
      return;
    }

    setSaving(true);
    try {
      // Anchor paidAt to selected date with current time-of-day
      const now = new Date();
      const [y, m, d] = payDate.split('-').map(Number);
      const paidDate = new Date(
        y,
        m - 1,
        d,
        now.getHours(),
        now.getMinutes(),
        now.getSeconds()
      );

      const newEntry: PaymentEntry = {
        id: createEntityId('pay'),
        amountBs: roundMoney(val),
        method: payMethod,
        paidAt: paidDate.toISOString(),
      };
      const updatedPayments = [...payingOrder.payments, newEntry];
      const newPaidBs = calculatePaidBs(updatedPayments);
      const newStatus = derivePaymentStatus(payingOrder.totalBs, newPaidBs);

      await db.orders.update(payingOrder.id, {
        payments: updatedPayments,
        paidBs: newPaidBs,
        paymentStatus: newStatus,
        updatedAt: new Date().toISOString(),
      });

      setPayingOrder(null);
      onNotify(
        newStatus === 'paid'
          ? `Orden ${payingOrder.code} liquidada (${formatBs(newEntry.amountBs)}).`
          : `Abono registrado en ${payingOrder.code} (${formatBs(newEntry.amountBs)}).`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAdvanceFulfillment = async (order: Order) => {
    if (order.fulfillmentStatus === 'delivered') return;
    const nextStatus = getNextFulfillmentStatus(order.fulfillmentStatus);
    await db.orders.update(order.id, {
      fulfillmentStatus: nextStatus,
      updatedAt: new Date().toISOString(),
    });
    onNotify(`Orden ${order.code}: ${FULFILLMENT_STATUS_LABELS[nextStatus]}.`);
  };

  const handleDeleteOrder = async () => {
    if (!deletingOrder) return;
    await db.orders.delete(deletingOrder.id);
    const code = deletingOrder.code;
    setDeletingOrder(null);
    onNotify(`Orden ${code} eliminada.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#593D26] leading-tight">
            Órdenes y encargos
          </h1>
          <p className="text-sm text-[#6E5847] mt-0.5">
            Prioriza entregas vencidas o de hoy, luego mostrador sin cobrar.
          </p>
        </div>

        {/* Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filtrar órdenes"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap -mx-4 px-4 sm:mx-0 sm:px-0 w-full sm:w-auto pb-1"
        >
          {FILTERS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                filter === tab.id
                  ? 'bg-[#B8522A] text-[#FFFBF8]'
                  : 'bg-[#FFFBF8] text-[#593D26] border border-[#E5D2C4] hover:border-[#C9AA92]'
              }`}
            >
              {tab.label} ({counts[tab.id]})
            </button>
          ))}
        </div>
      </div>

      {visibleOrders.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-12 text-center space-y-2">
          <ClipboardList className="w-9 h-9 mx-auto text-[#D6BFA9]" aria-hidden="true" />
          <p className="font-display text-2xl font-semibold text-[#593D26]">
            No hay órdenes en esta vista
          </p>
          <p className="text-sm text-[#6E5847]">
            Las ventas al paso y encargos aparecerán aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleOrders.map((order) => {
            const saldo = calculateSaldoBs(order.totalBs, order.paidBs);
            const duePart = extractIsoDatePart(order.dueDate);
            const isOverdue = Boolean(
              duePart && duePart < todayStr && order.fulfillmentStatus !== 'delivered'
            );
            const isDueToday = duePart === todayStr;
            const waUrl = buildWhatsAppUrl(order);

            return (
              <article
                key={order.id}
                className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-4 flex flex-col gap-3"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#EFE1D5]">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-mono text-sm font-semibold text-[#B8522A] tabular-nums">
                        {order.code}
                      </span>
                      <h3 className="font-display text-xl font-semibold text-[#3A291C] truncate">
                        {order.customerName || 'Mostrador'}
                      </h3>
                    </div>
                    <div className="text-xs text-[#6E5847] mt-0.5 flex items-center gap-1.5 flex-wrap">
                      {duePart ? (
                        <span
                          className={
                            isOverdue
                              ? 'font-semibold text-[#9D2F2E]'
                              : isDueToday
                                ? 'font-semibold text-[#B8522A]'
                                : 'text-[#6E5847]'
                          }
                        >
                          Entrega {isDueToday ? 'hoy' : formatDateShort(duePart)}
                          {isOverdue ? ' (atrasada)' : ''}
                        </span>
                      ) : (
                        <span>Al paso · {formatDateShort(order.createdAt)}</span>
                      )}
                    </div>
                  </div>

                  {/* Independent Payment & Fulfillment Text Status */}
                  <div className="text-right text-xs leading-snug shrink-0">
                    <p
                      className={`font-semibold ${
                        order.paymentStatus === 'paid'
                          ? 'text-[#1E6E64]'
                          : order.paymentStatus === 'partial'
                            ? 'text-[#9A5A12]'
                            : 'text-[#9D2F2E]'
                      }`}
                    >
                      {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                    </p>
                    <p
                      className={
                        order.fulfillmentStatus === 'delivered'
                          ? 'text-[#1E6E64]'
                          : order.fulfillmentStatus === 'ready'
                            ? 'font-medium text-[#1E6E64]'
                            : 'text-[#6E5847]'
                      }
                    >
                      {FULFILLMENT_STATUS_LABELS[order.fulfillmentStatus]}
                    </p>
                  </div>
                </div>

                {/* Items Summary */}
                <ul className="space-y-1 text-sm text-[#3A291C] flex-1">
                  {order.items.map((item, idx) => (
                    <li key={`${item.productId}-${idx}`} className="flex justify-between gap-2">
                      <span className="min-w-0 truncate">
                        <span className="font-semibold tabular-nums">{item.quantity}×</span>{' '}
                        {item.nameSnapshot}
                        {(item.selectedModifier || item.note) && (
                          <span className="text-xs text-[#6E5847]">
                            {' '}({[item.selectedModifier, item.note].filter(Boolean).join(', ')})
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-[#6E5847] tabular-nums shrink-0 pt-0.5">
                        {formatBs(item.unitPriceSnapshot * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.note && (
                  <p className="text-xs text-[#6E5847] bg-[#FDF5EE] rounded-lg px-3 py-2">
                    {order.note}
                  </p>
                )}

                {/* Totals */}
                <div className="pt-2.5 border-t border-[#EFE1D5] flex items-end justify-between gap-2 tabular-nums">
                  <div className="text-xs text-[#6E5847] space-y-0.5">
                    <p>Total: <span className="font-semibold text-[#3A291C]">{formatBs(order.totalBs)}</span></p>
                    <p>Pagado: <span className="font-medium text-[#1E6E64]">{formatBs(order.paidBs)}</span></p>
                  </div>
                  {saldo > 0 ? (
                    <div className="text-right">
                      <p className="text-[11px] font-medium text-[#9D2F2E]">Saldo pendiente</p>
                      <p className="font-display text-2xl font-bold text-[#9D2F2E] leading-none">
                        {formatBs(saldo)}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-[#1E6E64]">Cuenta saldada</p>
                  )}
                </div>

                {/* Direct Actions */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {saldo > 0 && (
                    <button
                      type="button"
                      onClick={() => openPaymentModal(order)}
                      className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#B8522A] text-[#FFFBF8] text-xs font-semibold hover:bg-[#9A411F] transition-colors whitespace-nowrap"
                    >
                      Registrar pago
                    </button>
                  )}

                  {order.fulfillmentStatus !== 'delivered' && (
                    <button
                      type="button"
                      onClick={() => handleAdvanceFulfillment(order)}
                      className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#1E6E64]/40 bg-[#1E6E64]/8 text-[#1E6E64] text-xs font-semibold hover:bg-[#1E6E64]/15 transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <span>
                        {order.fulfillmentStatus === 'preparing' ? 'Marcar listo' : 'Entregar'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#EFE1D5]">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditOrder(order)}
                      aria-label={`Editar orden ${order.code}`}
                      className="min-h-[38px] px-2.5 rounded-lg text-xs font-medium text-[#593D26] hover:bg-[#F9EBE1] inline-flex items-center gap-1.5"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Editar</span>
                    </button>

                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Enviar WhatsApp de orden ${order.code}`}
                        className="min-h-[38px] px-2.5 rounded-lg text-xs font-medium text-[#1E6E64] hover:bg-[#1E6E64]/10 inline-flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>WhatsApp</span>
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeletingOrder(order)}
                    aria-label={`Eliminar orden ${order.code}`}
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#8E7766] hover:text-[#9D2F2E] hover:bg-[#9D2F2E]/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Payment / Abono Modal */}
      <Modal
        open={Boolean(payingOrder)}
        onClose={() => setPayingOrder(null)}
        title={payingOrder ? `Registrar pago · ${payingOrder.code}` : 'Registrar pago'}
        subtitle={
          payingOrder
            ? `Saldo actual: ${formatBs(calculateSaldoBs(payingOrder.totalBs, payingOrder.paidBs))}`
            : undefined
        }
        size="sm"
      >
        {payingOrder && (
          <form onSubmit={handleConfirmPayment} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="abono-amount" className="block text-xs font-semibold text-[#593D26]">
                Monto a cobrar (Bs)
              </label>
              <input
                id="abono-amount"
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0.5"
                value={payAmount}
                onChange={(e) => {
                  setPayAmount(e.target.value);
                  if (payError) setPayError('');
                }}
                className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-lg font-semibold text-[#3A291C] tabular-nums focus:border-[#B8522A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPayMethod('efectivo')}
                className={`min-h-[46px] rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 ${
                  payMethod === 'efectivo'
                    ? 'border-[#B8522A] bg-[#B8522A] text-[#FFFBF8]'
                    : 'border-[#E5D2C4] bg-[#FFFBF8] text-[#593D26]'
                }`}
              >
                <Banknote className="w-4 h-4" aria-hidden="true" />
                <span>Efectivo</span>
              </button>
              <button
                type="button"
                onClick={() => setPayMethod('qr')}
                className={`min-h-[46px] rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 ${
                  payMethod === 'qr'
                    ? 'border-[#B8522A] bg-[#B8522A] text-[#FFFBF8]'
                    : 'border-[#E5D2C4] bg-[#FFFBF8] text-[#593D26]'
                }`}
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>QR Simple</span>
              </button>
            </div>

            {payMethod === 'efectivo' ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="abono-cash" className="block text-xs font-semibold text-[#593D26]">
                    Efectivo recibido (Bs)
                  </label>
                  <input
                    id="abono-cash"
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-lg font-semibold text-[#3A291C] tabular-nums focus:border-[#B8522A]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[numericPay, 20, 50, 100, 200]
                    .filter((val, idx, arr) => val >= numericPay && arr.indexOf(val) === idx)
                    .map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setCashReceived(String(val))}
                        className="min-h-[38px] px-3 rounded-lg border border-[#D6BFA9] bg-[#FFFBF8] text-xs font-semibold text-[#593D26] hover:bg-[#F9EBE1] tabular-nums"
                      >
                        {val === numericPay ? `Exacto (${val})` : `${val} Bs`}
                      </button>
                    ))}
                </div>

                <div className="flex items-baseline justify-between px-4 py-3 rounded-xl bg-[#FDF5EE] border border-[#EFE1D5]">
                  <span className="text-sm font-medium text-[#6E5847]">
                    {changeBs < 0 ? 'Falta' : 'Vuelto'}
                  </span>
                  <span
                    data-testid="payment-change"
                    className={`font-display text-3xl font-bold tabular-nums leading-none ${
                      changeBs < 0 ? 'text-[#9D2F2E]' : 'text-[#1E6E64]'
                    }`}
                  >
                    {formatBs(Math.abs(changeBs))}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-center">
                <div className="p-3 bg-[#FDF5EE] border border-[#EFE1D5] rounded-xl">
                  {(() => {
                    const savedQr = typeof window !== 'undefined' ? localStorage.getItem('dulza_payment_qr_image') : null;
                    if (savedQr) {
                      return (
                        <div className="space-y-2">
                          <div
                            onClick={() => setZoomQrOpen(true)}
                            className="group relative mx-auto max-w-[220px] max-h-[220px] rounded-xl border border-[#D6BFA9] bg-white p-2 shadow-sm flex items-center justify-center overflow-hidden cursor-zoom-in"
                            title="Haz clic para ver en pantalla completa"
                          >
                            <img src={savedQr} alt="QR de cobro" className="max-h-40 mx-auto object-contain transition-transform group-hover:scale-105" />
                            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                              <ZoomIn className="w-6 h-6 drop-shadow" />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setZoomQrOpen(true)}
                            className="min-h-[36px] px-3 rounded-lg border border-[#D6BFA9] bg-[#FFFBF8] text-xs font-semibold text-[#593D26] hover:bg-[#F9EBE1] inline-flex items-center gap-1.5"
                          >
                            <ZoomIn className="w-3.5 h-3.5 text-[#B8522A]" aria-hidden="true" />
                            <span>Mostrar en pantalla completa</span>
                          </button>
                        </div>
                      );
                    }
                    return (
                      <p className="text-xs text-[#6E5847] py-2">
                        No hay imagen de QR configurada en la sección de Caja.
                      </p>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Fullscreen QR Lightbox Modal */}
            {zoomQrOpen && (
              <div
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm cursor-zoom-out"
                onClick={() => setZoomQrOpen(false)}
              >
                <div className="relative max-w-2xl max-h-[90dvh] bg-white rounded-3xl p-4 shadow-2xl flex items-center justify-center overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setZoomQrOpen(false)}
                    className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black"
                    aria-label="Cerrar zoom"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <img
                    src={localStorage.getItem('dulza_payment_qr_image') || ''}
                    alt="QR de cobro en pantalla completa"
                    className="max-h-[82dvh] max-w-full object-contain rounded-2xl"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="abono-date" className="block text-xs font-semibold text-[#593D26]">
                Fecha real del pago
              </label>
              <input
                id="abono-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] tabular-nums focus:border-[#B8522A]"
              />
              <p className="text-[11px] text-[#8E7766]">
                Este ingreso se contabilizará en la caja del día elegido.
              </p>
            </div>

            {payError && <p className="text-xs font-medium text-[#9D2F2E]">{payError}</p>}

            <button
              type="submit"
              disabled={
                saving ||
                (payMethod === 'efectivo' && (!Number.isFinite(numericCash) || numericCash < numericPay))
              }
              className="w-full min-h-[48px] rounded-xl bg-[#1E6E64] text-[#FFFBF8] text-sm font-semibold hover:bg-[#175850] disabled:opacity-40 transition-colors"
            >
              {saving ? 'Guardando...' : 'Confirmar pago'}
            </button>
          </form>
        )}
      </Modal>

      {/* Delete Order Confirm Modal */}
      <Modal
        open={Boolean(deletingOrder)}
        onClose={() => setDeletingOrder(null)}
        title={`Eliminar ${deletingOrder?.code ?? ''}`}
        size="sm"
      >
        <div className="space-y-4 text-sm text-[#6E5847]">
          <p>
            ¿Seguro que quieres eliminar la orden{' '}
            <strong className="text-[#3A291C]">{deletingOrder?.code}</strong>? Esta acción quitará también sus pagos registrados de la contabilidad local.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDeletingOrder(null)}
              className="flex-1 min-h-[44px] rounded-xl border border-[#D6BFA9] text-[#593D26] font-medium hover:bg-[#FDF5EE]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleDeleteOrder}
              className="flex-1 min-h-[44px] rounded-xl bg-[#9D2F2E] text-white font-semibold hover:bg-[#7F2423]"
            >
              Eliminar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
