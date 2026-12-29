import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  Clock,
  Check,
  X,
  Image as ImageIcon,
  ZoomIn,
} from 'lucide-react';
import {
  CATEGORIES,
  type CategoryId,
  type Order,
  type OrderItem,
  type PaymentEntry,
  type PaymentMethod,
  type Product,
} from '../types';
import { db, createEntityId, generateNextOrderCode } from '../db/database';
import {
  calculateItemSubtotal,
  calculateOrderTotal,
  calculateSaldoBs,
  derivePaymentStatus,
  filterProducts,
  formatBs,
  getLocalDateString,
  isOrderActive,
  roundMoney,
  sortProductsByMenuOrder,
} from '../utils/logic';
import { CategoryTabs } from './CategoryTabs';
import { Modal } from './Modal';
import { PaymentQRModal } from './PaymentQRModal';

interface CajaViewProps {
  products: Product[];
  orders: Order[];
  editingOrder: Order | null;
  onCancelEdit: () => void;
  onOrderSaved: (message: string, goToOrders?: boolean) => void;
}

export const CajaView: React.FC<CajaViewProps> = ({
  products,
  orders,
  editingOrder,
  onCancelEdit,
  onOrderSaved,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<OrderItem[]>(() =>
    editingOrder ? editingOrder.items.map((i) => ({ ...i })) : []
  );
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const favoriteProducts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of orders) {
      for (const item of o.items) {
        counts.set(item.productId, (counts.get(item.productId) ?? 0) + item.quantity);
      }
    }
    const sorted = [...products.filter((p) => p.enabled && !p.isArchived)].sort((a, b) => {
      const cA = counts.get(a.id) ?? 0;
      const cB = counts.get(b.id) ?? 0;
      if (cA !== cB) return cB - cA;
      return a.name.localeCompare(b.name, 'es');
    });
    return sorted.slice(0, 5);
  }, [products, orders]);

  const activePendingCount = useMemo(
    () => orders.filter((o) => isOrderActive(o)).length,
    [orders]
  );

  // Sync items when entering or exiting edit mode via key prop in parent,
  // or defensive check handled by parent keying CajaView by editingOrder?.id

  // Product options modal (modifiers / requiresNote)
  const [configuringProduct, setConfiguringProduct] = useState<Product | null>(null);
  const [selectedModifier, setSelectedModifier] = useState<string>('');
  const [itemNote, setItemNote] = useState<string>('');
  const [itemQty, setItemQty] = useState<number>(1);
  const [itemOptionError, setItemOptionError] = useState<string>('');

  // Quick charge modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('efectivo');
  const [cashReceived, setCashReceived] = useState<string>('');
  const [quickCustomerName, setQuickCustomerName] = useState('');
  const [saving, setSaving] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [zoomQrOpen, setZoomQrOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Pending / pre-order modal
  const [pendingModalOpen, setPendingModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState(editingOrder?.customerName ?? '');
  const [customerPhone, setCustomerPhone] = useState(editingOrder?.customerPhone ?? '');
  const [dueDate, setDueDate] = useState(editingOrder?.dueDate ?? '');
  const [orderNote, setOrderNote] = useState(editingOrder?.note ?? '');
  const [depositAmount, setDepositAmount] = useState<string>('');
  const [depositMethod, setDepositMethod] = useState<PaymentMethod>('efectivo');
  const [pendingError, setPendingError] = useState('');

  // Brief confirmation flash on direct tap
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const activeProducts = useMemo(
    () => products.filter((p) => p.enabled && !p.isArchived),
    [products]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryId | 'all', number> = {
      all: activeProducts.length,
      salados: 0,
      dulces: 0,
      calientes: 0,
      frios: 0,
      pasteleria: 0,
    };
    for (const p of activeProducts) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [activeProducts]);

  const filteredProducts = useMemo(
    () =>
      sortProductsByMenuOrder(
        filterProducts(products, {
          category: selectedCategory,
          search,
          onlyEnabled: true,
        })
      ),
    [products, selectedCategory, search]
  );

  const groupedSections = useMemo(() => {
    if (selectedCategory !== 'all' || search.trim()) {
      const catMeta =
        selectedCategory !== 'all'
          ? CATEGORIES.find((c) => c.id === selectedCategory)
          : undefined;
      return [
        {
          id: selectedCategory,
          title: catMeta?.menuTitle ?? 'Resultados',
          subtitle: catMeta?.subtitle,
          items: filteredProducts,
        },
      ];
    }
    return CATEGORIES.map((cat) => ({
      id: cat.id,
      title: cat.menuTitle,
      subtitle: cat.subtitle,
      items: filteredProducts.filter((p) => p.category === cat.id),
    })).filter((s) => s.items.length > 0);
  }, [filteredProducts, selectedCategory, search]);

  const itemCountInCartByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
    }
    return map;
  }, [items]);

  const totalBs = useMemo(() => calculateOrderTotal(items), [items]);
  const totalQty = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const addLineItem = (
    product: Product,
    qty = 1,
    modifier?: string,
    note?: string
  ) => {
    const cleanMod = modifier?.trim() || undefined;
    const cleanNote = note?.trim() || undefined;
    setItems((prev) => {
      const idx = prev.findIndex(
        (i) =>
          i.productId === product.id &&
          (i.selectedModifier || undefined) === cleanMod &&
          (i.note || undefined) === cleanNote
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          nameSnapshot: product.name,
          unitPriceSnapshot: product.priceBs,
          quantity: qty,
          selectedModifier: cleanMod,
          note: cleanNote,
        },
      ];
    });
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 350);
  };

  const handleProductTap = (product: Product) => {
    if ((product.modifiers && product.modifiers.length > 0) || product.requiresNote) {
      setConfiguringProduct(product);
      setSelectedModifier(product.modifiers?.[0] ?? '');
      setItemNote('');
      setItemQty(1);
      setItemOptionError('');
      return;
    }
    addLineItem(product, 1);
  };

  const handleConfirmProductOptions = (e: React.FormEvent) => {
    e.preventDefault();
    if (!configuringProduct) return;
    if (configuringProduct.requiresNote && !itemNote.trim()) {
      setItemOptionError('Indica el sabor o detalle solicitado.');
      return;
    }
    addLineItem(
      configuringProduct,
      itemQty,
      configuringProduct.modifiers?.length ? selectedModifier : undefined,
      itemNote
    );
    setConfiguringProduct(null);
  };

  const updateItemQty = (index: number, delta: number) => {
    setItems((prev) => {
      const next = [...prev];
      const newQty = next[index].quantity + delta;
      if (newQty <= 0) {
        next.splice(index, 1);
      } else {
        next[index] = { ...next[index], quantity: newQty };
      }
      return next;
    });
  };

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const clearCart = () => {
    setItems([]);
    setMobileCartOpen(false);
  };

  const openPayModal = () => {
    if (items.length === 0) return;
    setPayMethod('efectivo');
    setCashReceived(String(totalBs));
    setQuickCustomerName(editingOrder?.customerName ?? '');
    setPayModalOpen(true);
  };

  const openPendingModal = () => {
    if (items.length === 0) return;
    setCustomerName(editingOrder?.customerName ?? '');
    setCustomerPhone(editingOrder?.customerPhone ?? '');
    setDueDate(editingOrder?.dueDate ?? '');
    setOrderNote(editingOrder?.note ?? '');
    setDepositAmount('');
    setDepositMethod('efectivo');
    setPendingError('');
    setPendingModalOpen(true);
  };

  const numericCash = Number.parseFloat(cashReceived.replace(',', '.'));
  const changeBs = Number.isFinite(numericCash)
    ? roundMoney(numericCash - totalBs)
    : 0;
  const saldoIfEditing = editingOrder
    ? calculateSaldoBs(totalBs, editingOrder.paidBs)
    : totalBs;

  const handleConfirmQuickCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || saving) return;
    if (payMethod === 'efectivo' && (!Number.isFinite(numericCash) || numericCash < totalBs)) {
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const payment: PaymentEntry = {
        id: createEntityId('pay'),
        amountBs: totalBs,
        method: payMethod,
        paidAt: now,
      };
      const code = await generateNextOrderCode();
      const order: Order = {
        id: createEntityId('ord'),
        code,
        customerName: quickCustomerName.trim() || undefined,
        items,
        totalBs,
        payments: [payment],
        paidBs: totalBs,
        paymentStatus: 'paid',
        fulfillmentStatus: 'preparing',
        createdAt: now,
        updatedAt: now,
      };
      await db.orders.put(order);
      setItems([]);
      setPayModalOpen(false);
      setMobileCartOpen(false);
      onOrderSaved(`Orden ${code} cobrada (${formatBs(totalBs)} · ${payMethod === 'qr' ? 'QR' : 'Efectivo'}).`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEditedOrder = async () => {
    if (!editingOrder || items.length === 0 || saving) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const newTotal = calculateOrderTotal(items);
      const newPaymentStatus = derivePaymentStatus(newTotal, editingOrder.paidBs);
      await db.orders.update(editingOrder.id, {
        items,
        totalBs: newTotal,
        paymentStatus: newPaymentStatus,
        customerName: customerName.trim() || editingOrder.customerName,
        customerPhone: customerPhone.trim() || editingOrder.customerPhone,
        dueDate: dueDate || editingOrder.dueDate,
        note: orderNote.trim() || editingOrder.note,
        updatedAt: now,
      });
      onOrderSaved(`Orden ${editingOrder.code} actualizada (${formatBs(newTotal)}).`, true);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePendingOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || saving) return;

    const depositVal = depositAmount.trim()
      ? Number.parseFloat(depositAmount.replace(',', '.'))
      : 0;

    if (depositAmount.trim() && (!Number.isFinite(depositVal) || depositVal < 0)) {
      setPendingError('Ingresa un monto de seña válido.');
      return;
    }
    if (depositVal > totalBs) {
      setPendingError(`La seña no puede superar el total (${formatBs(totalBs)}).`);
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const payments: PaymentEntry[] =
        depositVal > 0
          ? [
              {
                id: createEntityId('pay'),
                amountBs: roundMoney(depositVal),
                method: depositMethod,
                paidAt: now,
              },
            ]
          : [];
      const paidBs = depositVal > 0 ? roundMoney(depositVal) : 0;
      const code = await generateNextOrderCode();
      const order: Order = {
        id: createEntityId('ord'),
        code,
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        dueDate: dueDate || undefined,
        items,
        totalBs,
        payments,
        paidBs,
        paymentStatus: derivePaymentStatus(totalBs, paidBs),
        fulfillmentStatus: 'preparing',
        note: orderNote.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      await db.orders.put(order);
      setItems([]);
      setPendingModalOpen(false);
      setMobileCartOpen(false);
      const saldo = calculateSaldoBs(totalBs, paidBs);
      onOrderSaved(
        `Orden ${code} guardada como ${paidBs > 0 ? 'seña' : 'pendiente'}${saldo > 0 ? ` · Saldo ${formatBs(saldo)}` : ''}.`,
        true
      );
    } finally {
      setSaving(false);
    }
  };

  const renderCartContent = (compact = false) => (
    <div className="flex flex-col h-full">
      {!compact && (
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFE1D5]">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#593D26] leading-none">
              {editingOrder ? `Editando ${editingOrder.code}` : 'Orden actual'}
            </h2>
            <p className="text-xs text-[#6E5847] mt-1 tabular-nums">
              {totalQty === 0
                ? 'Toca un producto para agregar'
                : `${totalQty} ${totalQty === 1 ? 'unidad' : 'unidades'}`}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {editingOrder && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#593D26] border border-[#D6BFA9] hover:bg-[#F9EBE1] transition-colors whitespace-nowrap"
              >
                Cancelar orden
              </button>
            )}
            {items.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#9D2F2E] bg-[#9D2F2E]/10 hover:bg-[#9D2F2E]/15 transition-colors whitespace-nowrap"
              >
                {editingOrder ? 'Cancelar cambios' : 'Cancelar orden'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Items List */}
      <div className={`flex-1 overflow-y-auto divide-y divide-[#EFE1D5] ${compact ? 'max-h-[45dvh]' : 'py-1'}`}>
        {items.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <ShoppingBag className="w-8 h-8 mx-auto text-[#D6BFA9]" aria-hidden="true" />
            <p className="text-sm text-[#6E5847]">Tu orden está vacía.</p>
            <p className="text-xs text-[#8E7766]">
              Selecciona croissants, bebidas o pastelería del menú.
            </p>
          </div>
        ) : (
          items.map((item, idx) => (
            <div key={`${item.productId}-${item.selectedModifier ?? ''}-${item.note ?? ''}-${idx}`} className="py-3 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#3A291C] leading-snug">
                    {item.nameSnapshot}
                  </p>
                  {(item.selectedModifier || item.note) && (
                    <p className="text-xs text-[#6E5847] mt-0.5 leading-snug">
                      {[item.selectedModifier, item.note].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <p className="text-xs text-[#8E7766] mt-0.5 tabular-nums">
                    {formatBs(item.unitPriceSnapshot)} c/u
                  </p>
                </div>
                <p className="text-sm font-semibold text-[#593D26] tabular-nums shrink-0">
                  {formatBs(calculateItemSubtotal(item))}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center rounded-lg border border-[#E5D2C4] bg-[#FDF5EE]">
                  <button
                    type="button"
                    onClick={() => updateItemQty(idx, -1)}
                    aria-label={`Quitar una unidad de ${item.nameSnapshot}`}
                    className="min-w-[40px] min-h-[38px] flex items-center justify-center text-[#593D26] hover:bg-[#EFE1D5] rounded-l-lg transition-colors"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="min-w-[30px] text-center text-sm font-semibold text-[#3A291C] tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateItemQty(idx, 1)}
                    aria-label={`Agregar una unidad de ${item.nameSnapshot}`}
                    className="min-w-[40px] min-h-[38px] flex items-center justify-center text-[#593D26] hover:bg-[#EFE1D5] rounded-r-lg transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  aria-label={`Eliminar ${item.nameSnapshot}`}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#8E7766] hover:text-[#9D2F2E] hover:bg-[#9D2F2E]/10 transition-colors"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Totals & Actions */}
      <div className="pt-3 mt-auto border-t border-[#E5D2C4] space-y-3">
        <div className="space-y-1">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-[#6E5847]">Total</span>
            <span
              data-testid="cart-total"
              className="font-display text-3xl font-bold text-[#593D26] tabular-nums leading-none"
            >
              {formatBs(totalBs)}
            </span>
          </div>
          {editingOrder && (
            <div className="flex items-center justify-between text-xs text-[#6E5847] tabular-nums">
              <span>Pagado: {formatBs(editingOrder.paidBs)}</span>
              <span className={saldoIfEditing > 0 ? 'font-semibold text-[#9D2F2E]' : 'font-semibold text-[#1E6E64]'}>
                Saldo: {formatBs(saldoIfEditing)}
              </span>
            </div>
          )}
        </div>

        {editingOrder ? (
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              disabled={items.length === 0 || saving}
              onClick={handleSaveEditedOrder}
              className="w-full min-h-[46px] rounded-xl bg-[#B8522A] text-[#FFFBF8] text-sm font-semibold hover:bg-[#9A411F] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
            <button
              type="button"
              onClick={onCancelEdit}
              className="w-full min-h-[42px] rounded-xl border border-[#D6BFA9] bg-[#FFFBF8] text-[#593D26] text-sm font-medium hover:bg-[#FDF5EE] transition-colors"
            >
              Cancelar edición
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              disabled={items.length === 0}
              onClick={openPayModal}
              className="w-full min-h-[48px] rounded-xl bg-[#B8522A] text-[#FFFBF8] text-sm font-semibold hover:bg-[#9A411F] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              <Banknote className="w-4 h-4" aria-hidden="true" />
              <span>Cobrar ahora</span>
            </button>
            <button
              type="button"
              disabled={items.length === 0}
              onClick={openPendingModal}
              className="w-full min-h-[44px] rounded-xl border border-[#D6BFA9] bg-[#FFFBF8] text-[#593D26] text-sm font-medium hover:bg-[#FDF5EE] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>Guardar como pendiente</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Left: Catalog */}
      <div className="flex-1 w-full min-w-0 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {editingOrder && (
              <div className="text-sm">
                <span className="font-semibold text-[#593D26]">
                  Editando orden {editingOrder.code}
                </span>
                <span className="text-[#6E5847]">
                  {' '}· {editingOrder.customerName || 'Mostrador'}
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#D6BFA9] bg-[#FFFBF8] text-xs font-semibold text-[#593D26] hover:bg-[#FDF5EE] inline-flex items-center gap-1.5 shadow-sm"
            >
              <ImageIcon className="w-4 h-4 text-[#B8522A]" aria-hidden="true" />
              <span>QR de cobro</span>
            </button>
            {editingOrder && (
              <>
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-[#9D2F2E] hover:bg-[#9D2F2E]/10 transition-colors"
                >
                  Cancelar orden
                </button>
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-[#593D26] hover:bg-[#F9EBE1]"
                >
                  Salir
                </button>
              </>
            )}
          </div>
        </div>

        {activePendingCount > 0 && !editingOrder && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-xs text-[#593D26]">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-[#B8522A] animate-pulse" />
              <span>Tienes <strong>{activePendingCount}</strong> {activePendingCount === 1 ? 'orden activa pendiente' : 'órdenes activas pendientes'} de entrega o cobro.</span>
            </span>
          </div>
        )}

        {favoriteProducts.length > 0 && !search.trim() && selectedCategory === 'all' && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#8E7766] uppercase tracking-wider">
              ⭐ Favoritos rápidos de mostrador
            </p>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {favoriteProducts.map((prod) => (
                <button
                  key={`fav-${prod.id}`}
                  type="button"
                  onClick={() => handleProductTap(prod)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FFFBF8] border border-[#E5D2C4] hover:border-[#B8522A] text-left shrink-0 transition-all active:scale-95 flex items-center gap-2"
                >
                  <span className="text-xs font-semibold text-[#3A291C] truncate max-w-[120px]">
                    {prod.name}
                  </span>
                  <span className="text-xs font-bold text-[#B8522A] tabular-nums shrink-0">
                    {prod.priceBs} Bs
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <CategoryTabs
          selected={selectedCategory}
          onSelect={setSelectedCategory}
          search={search}
          onSearchChange={setSearch}
          counts={categoryCounts}
        />

        {groupedSections.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-10 text-center space-y-2">
            <p className="font-display text-2xl font-semibold text-[#593D26]">
              Sin resultados
            </p>
            <p className="text-sm text-[#6E5847]">
              No se encontraron productos disponibles con ese criterio.
            </p>
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="mt-2 min-h-[40px] px-4 rounded-lg border border-[#D6BFA9] text-sm font-medium text-[#593D26] hover:bg-[#F9EBE1]"
              >
                Limpiar búsqueda
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-7">
            {groupedSections.map((section) => (
              <section key={section.id} className="space-y-3">
                <div className="text-center sm:text-left">
                  <h2 className="font-display text-2xl sm:text-[26px] font-semibold tracking-wide text-[#B8522A] inline-block border-b border-[#B8522A] pb-0.5 leading-tight">
                    {section.title}
                  </h2>
                  {section.subtitle && (
                    <p className="text-xs text-[#9D2F2E] mt-1 font-medium">
                      ({section.subtitle})
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {section.items.map((product) => {
                    const qtyInCart = itemCountInCartByProduct.get(product.id) ?? 0;
                    const isFlash = justAddedId === product.id;
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => handleProductTap(product)}
                        className={`text-left min-h-[88px] rounded-xl bg-[#FFFBF8] border p-4 flex flex-col justify-between gap-2 transition-all active:scale-[0.985] ${
                          isFlash
                            ? 'border-[#B8522A] bg-[#FDF5EE]'
                            : qtyInCart > 0
                              ? 'border-[#B8522A]/60'
                              : 'border-[#E5D2C4] hover:border-[#C9AA92]'
                        }`}
                      >
                        <div className="w-full flex items-baseline">
                          <span className="font-display text-[21px] font-semibold text-[#3A291C] leading-snug shrink-0 max-w-[68%] truncate">
                            {product.name}
                          </span>
                          <span className="menu-dot-leader" aria-hidden="true" />
                          <span className="font-display text-[20px] font-bold text-[#593D26] tabular-nums whitespace-nowrap shrink-0">
                            {product.priceBs} Bs
                          </span>
                        </div>

                        {product.description && (
                          <p className="text-xs text-[#6E5847] leading-relaxed line-clamp-2">
                            {product.description}
                          </p>
                        )}

                        <div className="w-full flex items-center justify-between gap-2 text-[11px] pt-0.5">
                          <span className="text-[#8E7766] truncate">
                            {product.modifiers?.length
                              ? 'Opciones disponibles'
                              : product.requiresNote
                                ? 'Especificar sabor o detalle'
                                : 'Agregar rápido'}
                          </span>
                          {qtyInCart > 0 ? (
                            <span className="font-semibold text-[#B8522A] tabular-nums inline-flex items-center gap-1 shrink-0">
                              <Check className="w-3 h-3" aria-hidden="true" />
                              {qtyInCart} en orden
                            </span>
                          ) : (
                            <span className="text-[#B8522A] font-medium shrink-0">+</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Mobile/Tablet Inline Floating Cart Bar (appears when items exist) */}
        {items.length > 0 && (
          <div className="lg:hidden sticky bottom-[72px] z-20 pt-2">
            <button
              type="button"
              onClick={() => setMobileCartOpen(true)}
              className="w-full min-h-[52px] px-4 rounded-xl bg-[#593D26] text-[#FFFBF8] shadow-lg flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
            >
              <span className="inline-flex items-center gap-2 text-sm font-medium tabular-nums">
                <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {editingOrder ? `Editando ${editingOrder.code}` : 'Ver orden'} · {totalQty}{' '}
                  {totalQty === 1 ? 'item' : 'items'}
                </span>
              </span>
              <span className="font-display text-xl font-bold tabular-nums">
                {formatBs(totalBs)}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Desktop Right Sidebar Cart */}
      <aside className="hidden lg:flex flex-col w-[360px] xl:w-[380px] shrink-0 sticky top-[76px] max-h-[calc(100dvh-96px)] rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-5">
        {renderCartContent(false)}
      </aside>

      {/* Mobile/Tablet Cart Bottom Sheet */}
      <Modal
        open={mobileCartOpen}
        onClose={() => setMobileCartOpen(false)}
        title={editingOrder ? `Editando ${editingOrder.code}` : 'Orden actual'}
        subtitle={`${totalQty} ${totalQty === 1 ? 'unidad' : 'unidades'}`}
        size="md"
      >
        {renderCartContent(true)}
      </Modal>

      {/* Product Options Modal (Modifiers / Required Note) */}
      <Modal
        open={Boolean(configuringProduct)}
        onClose={() => setConfiguringProduct(null)}
        title={configuringProduct?.name ?? ''}
        subtitle={configuringProduct ? formatBs(configuringProduct.priceBs) : undefined}
        size="sm"
      >
        {configuringProduct && (
          <form onSubmit={handleConfirmProductOptions} className="space-y-4">
            {configuringProduct.description && (
              <p className="text-sm text-[#6E5847] leading-relaxed">
                {configuringProduct.description}
              </p>
            )}

            {configuringProduct.modifiers && configuringProduct.modifiers.length > 0 && (
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-[#593D26]">
                  Elige una opción
                </legend>
                <div className="grid grid-cols-1 gap-2">
                  {configuringProduct.modifiers.map((mod) => (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => setSelectedModifier(mod)}
                      className={`w-full min-h-[44px] px-3.5 rounded-xl border text-left text-sm font-medium transition-colors flex items-center justify-between ${
                        selectedModifier === mod
                          ? 'border-[#B8522A] bg-[#B8522A]/10 text-[#593D26]'
                          : 'border-[#E5D2C4] bg-[#FFFBF8] text-[#6E5847] hover:border-[#C9AA92]'
                      }`}
                    >
                      <span>{mod}</span>
                      {selectedModifier === mod && (
                        <Check className="w-4 h-4 text-[#B8522A]" aria-hidden="true" />
                      )}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="product-option-note"
                className="block text-xs font-semibold text-[#593D26]"
              >
                {configuringProduct.requiresNote ? 'Sabor o detalle (obligatorio)' : 'Nota (opcional)'}
              </label>
              <input
                id="product-option-note"
                type="text"
                value={itemNote}
                onChange={(e) => {
                  setItemNote(e.target.value);
                  if (itemOptionError) setItemOptionError('');
                }}
                placeholder={
                  configuringProduct.requiresNote
                    ? 'Ej: Frutilla, maracuyá, mango...'
                    : 'Ej: Sin hielo, poco azúcar...'
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] focus:border-[#B8522A]"
              />
              {itemOptionError && (
                <p className="text-xs font-medium text-[#9D2F2E]">{itemOptionError}</p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-sm font-medium text-[#593D26]">Cantidad</span>
              <div className="inline-flex items-center rounded-xl border border-[#E5D2C4] bg-[#FDF5EE]">
                <button
                  type="button"
                  onClick={() => setItemQty((q) => Math.max(1, q - 1))}
                  aria-label="Disminuir cantidad"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#593D26]"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="min-w-[32px] text-center text-sm font-semibold tabular-nums">
                  {itemQty}
                </span>
                <button
                  type="button"
                  onClick={() => setItemQty((q) => q + 1)}
                  aria-label="Aumentar cantidad"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#593D26]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#B8522A] text-[#FFFBF8] text-sm font-semibold hover:bg-[#9A411F] transition-colors tabular-nums"
            >
              Agregar · {formatBs(configuringProduct.priceBs * itemQty)}
            </button>
          </form>
        )}
      </Modal>

      {/* Quick Charge Modal (Cobrar ahora) */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title="Cobrar orden"
        subtitle={`Total a cobrar: ${formatBs(totalBs)}`}
        size="sm"
      >
        <form onSubmit={handleConfirmQuickCharge} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPayMethod('efectivo')}
              className={`min-h-[50px] rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                payMethod === 'efectivo'
                  ? 'border-[#B8522A] bg-[#B8522A] text-[#FFFBF8]'
                  : 'border-[#E5D2C4] bg-[#FFFBF8] text-[#593D26] hover:bg-[#FDF5EE]'
              }`}
            >
              <Banknote className="w-4 h-4" aria-hidden="true" />
              <span>Efectivo</span>
            </button>
            <button
              type="button"
              onClick={() => setPayMethod('qr')}
              className={`min-h-[50px] rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                payMethod === 'qr'
                  ? 'border-[#B8522A] bg-[#B8522A] text-[#FFFBF8]'
                  : 'border-[#E5D2C4] bg-[#FFFBF8] text-[#593D26] hover:bg-[#FDF5EE]'
              }`}
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              <span>QR Simple</span>
            </button>
          </div>

          {payMethod === 'efectivo' ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="cash-received" className="block text-xs font-semibold text-[#593D26]">
                  Monto recibido (Bs)
                </label>
                <input
                  id="cash-received"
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
                {[totalBs, 20, 50, 100, 200]
                  .filter((val, idx, arr) => val >= totalBs && arr.indexOf(val) === idx)
                  .map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCashReceived(String(val))}
                      className="min-h-[38px] px-3 rounded-lg border border-[#D6BFA9] bg-[#FFFBF8] text-xs font-semibold text-[#593D26] hover:bg-[#F9EBE1] tabular-nums"
                    >
                      {val === totalBs ? `Exacto (${val})` : `${val} Bs`}
                    </button>
                  ))}
              </div>

              <div className="flex items-baseline justify-between px-4 py-3 rounded-xl bg-[#FDF5EE] border border-[#EFE1D5]">
                <span className="text-sm font-medium text-[#6E5847]">
                  {changeBs < 0 ? 'Falta' : 'Vuelto'}
                </span>
                <span
                  data-testid="cash-change"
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
                          className="group relative mx-auto max-w-[240px] max-h-[240px] rounded-xl border border-[#D6BFA9] bg-white p-2 shadow-sm flex items-center justify-center overflow-hidden cursor-zoom-in"
                          title="Haz clic para ver en pantalla completa"
                        >
                          <img src={savedQr} alt="QR de cobro" className="max-h-48 mx-auto object-contain transition-transform group-hover:scale-105" />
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
                    <div className="py-4 space-y-2">
                      <p className="text-xs text-[#6E5847]">No has configurado una imagen de QR aún.</p>
                      <button
                        type="button"
                        onClick={() => setQrModalOpen(true)}
                        className="min-h-[38px] px-3 rounded-lg bg-[#B8522A] text-white text-xs font-semibold"
                      >
                        Subir QR ahora
                      </button>
                    </div>
                  );
                })()}
              </div>
              <p className="text-xs text-[#6E5847]">
                Verifica la confirmación del pago por QR en tu app bancaria antes de registrar la venta.
              </p>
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
            <label htmlFor="quick-customer" className="block text-xs font-semibold text-[#593D26]">
              Cliente o referencia (opcional)
            </label>
            <input
              id="quick-customer"
              type="text"
              value={quickCustomerName}
              onChange={(e) => setQuickCustomerName(e.target.value)}
              placeholder="Mostrador"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] focus:border-[#B8522A]"
            />
          </div>

          <button
            type="submit"
            disabled={
              saving ||
              (payMethod === 'efectivo' && (!Number.isFinite(numericCash) || numericCash < totalBs))
            }
            className="w-full min-h-[48px] rounded-xl bg-[#1E6E64] text-[#FFFBF8] text-sm font-semibold hover:bg-[#175850] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? 'Registrando...' : `Confirmar cobro · ${formatBs(totalBs)}`}
          </button>
        </form>
      </Modal>

      {/* Pending / Pre-Order Modal */}
      <Modal
        open={pendingModalOpen}
        onClose={() => setPendingModalOpen(false)}
        title="Guardar como pendiente"
        subtitle={`Total de la orden: ${formatBs(totalBs)}`}
        size="md"
      >
        <form onSubmit={handleSavePendingOrder} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="pending-customer" className="block text-xs font-semibold text-[#593D26]">
                Cliente / referencia
              </label>
              <input
                id="pending-customer"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ej: Ana Pérez"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] focus:border-[#B8522A]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pending-phone" className="block text-xs font-semibold text-[#593D26]">
                Teléfono WhatsApp (opcional)
              </label>
              <input
                id="pending-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Ej: 76224096"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] tabular-nums focus:border-[#B8522A]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pending-due" className="block text-xs font-semibold text-[#593D26]">
              Fecha de entrega (para encargos)
            </label>
            <div className="flex gap-2">
              <input
                id="pending-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] tabular-nums focus:border-[#B8522A]"
              />
              <button
                type="button"
                onClick={() => setDueDate(getLocalDateString())}
                className="min-h-[44px] px-3 rounded-xl border border-[#D6BFA9] text-xs font-medium text-[#593D26] hover:bg-[#F9EBE1] whitespace-nowrap"
              >
                Hoy
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[#EFE1D5]">
            <div className="space-y-1.5">
              <label htmlFor="pending-deposit" className="block text-xs font-semibold text-[#593D26]">
                Seña abonada hoy (Bs, opcional)
              </label>
              <input
                id="pending-deposit"
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                max={totalBs}
                value={depositAmount}
                onChange={(e) => {
                  setDepositAmount(e.target.value);
                  if (pendingError) setPendingError('');
                }}
                placeholder="0"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] tabular-nums focus:border-[#B8522A]"
              />
            </div>
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#593D26]">Método de la seña</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDepositMethod('efectivo')}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                    depositMethod === 'efectivo'
                      ? 'border-[#B8522A] bg-[#B8522A] text-[#FFFBF8]'
                      : 'border-[#E5D2C4] bg-[#FFFBF8] text-[#593D26]'
                  }`}
                >
                  Efectivo
                </button>
                <button
                  type="button"
                  onClick={() => setDepositMethod('qr')}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                    depositMethod === 'qr'
                      ? 'border-[#B8522A] bg-[#B8522A] text-[#FFFBF8]'
                      : 'border-[#E5D2C4] bg-[#FFFBF8] text-[#593D26]'
                  }`}
                >
                  QR Simple
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pending-note" className="block text-xs font-semibold text-[#593D26]">
              Nota del pedido (opcional)
            </label>
            <textarea
              id="pending-note"
              rows={2}
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="Ej: Retira 17:30, sin bolsas plásticas..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] focus:border-[#B8522A]"
            />
          </div>

          {pendingError && (
            <p className="text-xs font-medium text-[#9D2F2E]">{pendingError}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#B8522A] text-[#FFFBF8] text-sm font-semibold hover:bg-[#9A411F] disabled:opacity-40 transition-colors"
          >
            {saving ? 'Guardando...' : 'Guardar orden'}
          </button>
        </form>
      </Modal>
      <PaymentQRModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onNotify={(msg) => setToastMsg(msg)}
      />

      {toastMsg && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#3A291C] text-white text-xs px-3.5 py-2 rounded-xl shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
};
