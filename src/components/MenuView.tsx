import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  type CategoryId,
  type Product,
} from '../types';
import { db, createEntityId } from '../db/database';
import { filterProducts, formatBs, roundMoney, sortProductsByMenuOrder } from '../utils/logic';
import { CategoryTabs } from './CategoryTabs';
import { Modal } from './Modal';

interface MenuViewProps {
  products: Product[];
  onNotify: (message: string) => void;
}

export const MenuView: React.FC<MenuViewProps> = ({ products, onNotify }) => {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryId>('salados');
  const [priceBs, setPriceBs] = useState('');
  const [description, setDescription] = useState('');
  const [modifiers, setModifiers] = useState<string[]>([]);
  const [modifierDraft, setModifierDraft] = useState('');
  const [requiresNote, setRequiresNote] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const pool = useMemo(
    () => products.filter((p) => (showArchived ? p.isArchived : !p.isArchived)),
    [products, showArchived]
  );

  const archivedCount = useMemo(
    () => products.filter((p) => p.isArchived).length,
    [products]
  );

  const counts = useMemo(() => {
    const map: Record<CategoryId | 'all', number> = {
      all: pool.length,
      salados: 0,
      dulces: 0,
      calientes: 0,
      frios: 0,
      pasteleria: 0,
    };
    for (const p of pool) {
      map[p.category] = (map[p.category] ?? 0) + 1;
    }
    return map;
  }, [pool]);

  const visibleProducts = useMemo(
    () =>
      sortProductsByMenuOrder(
        filterProducts(pool, {
          category: selectedCategory,
          search,
          includeArchived: showArchived,
        })
      ),
    [pool, selectedCategory, search, showArchived]
  );

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setCategory(selectedCategory === 'all' ? 'salados' : selectedCategory);
    setPriceBs('');
    setDescription('');
    setModifiers([]);
    setModifierDraft('');
    setRequiresNote(false);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditing(product);
    setName(product.name);
    setCategory(product.category);
    setPriceBs(String(product.priceBs));
    setDescription(product.description ?? '');
    setModifiers(product.modifiers ? [...product.modifiers] : []);
    setModifierDraft('');
    setRequiresNote(Boolean(product.requiresNote));
    setFormError('');
    setModalOpen(true);
  };

  const addModifier = () => {
    const clean = modifierDraft.trim();
    if (!clean) return;
    if (!modifiers.includes(clean)) {
      setModifiers((prev) => [...prev, clean]);
    }
    setModifierDraft('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const numericPrice = Number.parseFloat(priceBs.replace(',', '.'));

    if (!cleanName) {
      setFormError('Ingresa el nombre del producto.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError('Ingresa un precio válido mayor a 0 Bs.');
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const pendingMod = modifierDraft.trim();
      const finalModifiers = pendingMod && !modifiers.includes(pendingMod)
        ? [...modifiers, pendingMod]
        : modifiers;

      if (editing) {
        await db.products.update(editing.id, {
          name: cleanName,
          category,
          priceBs: roundMoney(numericPrice),
          description: description.trim() || undefined,
          modifiers: finalModifiers.length > 0 ? finalModifiers : undefined,
          requiresNote,
          updatedAt: now,
        });
        onNotify(`Producto "${cleanName}" actualizado.`);
      } else {
        const created: Product = {
          id: createEntityId('prod'),
          name: cleanName,
          category,
          priceBs: roundMoney(numericPrice),
          description: description.trim() || undefined,
          modifiers: finalModifiers.length > 0 ? finalModifiers : undefined,
          requiresNote,
          enabled: true,
          isArchived: false,
          createdAt: now,
          updatedAt: now,
        };
        await db.products.put(created);
        onNotify(`Producto "${cleanName}" creado.`);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (product: Product) => {
    const nextEnabled = !product.enabled;
    await db.products.update(product.id, {
      enabled: nextEnabled,
      updatedAt: new Date().toISOString(),
    });
    onNotify(
      nextEnabled
        ? `"${product.name}" ahora visible en Caja.`
        : `"${product.name}" pausado por hoy.`
    );
  };

  const handleToggleArchive = async (product: Product) => {
    const nextArchived = !product.isArchived;
    await db.products.update(product.id, {
      isArchived: nextArchived,
      enabled: nextArchived ? false : true,
      updatedAt: new Date().toISOString(),
    });
    onNotify(
      nextArchived
        ? `"${product.name}" archivado (se conserva el historial).`
        : `"${product.name}" restaurado al menú activo.`
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#593D26] leading-tight">
            Menú y disponibilidad
          </h1>
          <p className="text-sm text-[#6E5847] mt-0.5">
            Pausa productos agotados o archívalos sin perder historial de ventas.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(archivedCount > 0 || showArchived) && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`min-h-[42px] px-3.5 rounded-xl border text-sm font-medium transition-colors whitespace-nowrap ${
                showArchived
                  ? 'border-[#593D26] bg-[#593D26] text-[#FFFBF8]'
                  : 'border-[#D6BFA9] bg-[#FFFBF8] text-[#593D26] hover:bg-[#FDF5EE]'
              }`}
            >
              {showArchived ? 'Ver activos' : `Archivados (${archivedCount})`}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[42px] px-4 rounded-xl bg-[#B8522A] text-[#FFFBF8] text-sm font-semibold hover:bg-[#9A411F] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Nuevo producto</span>
          </button>
        </div>
      </div>

      <CategoryTabs
        selected={selectedCategory}
        onSelect={setSelectedCategory}
        search={search}
        onSearchChange={setSearch}
        counts={counts}
      />

      {visibleProducts.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] p-10 text-center space-y-2">
          <p className="font-display text-2xl font-semibold text-[#593D26]">
            {showArchived ? 'No hay productos archivados' : 'Sin productos en esta categoría'}
          </p>
          <p className="text-sm text-[#6E5847]">
            {showArchived
              ? 'Los productos que archives aparecerán aquí para poder restaurarlos.'
              : 'Prueba limpiando la búsqueda o crea un producto nuevo.'}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#FFFBF8] border border-[#E5D2C4] divide-y divide-[#EFE1D5] overflow-hidden">
          {visibleProducts.map((product) => (
            <div
              key={product.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                !product.enabled && !product.isArchived ? 'bg-[#FDF5EE]/70' : ''
              }`}
            >
              <div className="min-w-0 space-y-1 flex-1">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h3
                    className={`font-display text-xl font-semibold leading-tight ${
                      product.enabled || product.isArchived
                        ? 'text-[#3A291C]'
                        : 'text-[#8E7766] line-through'
                    }`}
                  >
                    {product.name}
                  </h3>
                  <span className="font-display text-lg font-bold text-[#593D26] tabular-nums">
                    {formatBs(product.priceBs)}
                  </span>
                  <span className="text-xs text-[#6E5847]">
                    {CATEGORY_LABELS[product.category]}
                    {product.requiresNote ? ' · Pide nota' : ''}
                    {product.modifiers?.length ? ` · ${product.modifiers.length} opciones` : ''}
                  </span>
                </div>
                {product.description && (
                  <p className="text-xs text-[#6E5847] leading-relaxed max-w-2xl">
                    {product.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {!product.isArchived && (
                  <button
                    type="button"
                    onClick={() => handleToggleEnabled(product)}
                    aria-pressed={product.enabled}
                    aria-label={
                      product.enabled
                        ? `Pausar ${product.name}`
                        : `Activar ${product.name}`
                    }
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      product.enabled
                        ? 'border-[#1E6E64]/40 bg-[#1E6E64]/10 text-[#1E6E64] hover:bg-[#1E6E64]/15'
                        : 'border-[#D6BFA9] bg-[#FFFBF8] text-[#9A5A12] hover:bg-[#F9EBE1]'
                    }`}
                  >
                    {product.enabled ? 'Disponible' : 'Pausado'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openEditModal(product)}
                  aria-label={`Editar ${product.name}`}
                  className="min-h-[40px] px-3 rounded-lg border border-[#E5D2C4] text-xs font-medium text-[#593D26] hover:bg-[#F9EBE1] inline-flex items-center gap-1.5"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleArchive(product)}
                  aria-label={
                    product.isArchived
                      ? `Restaurar ${product.name}`
                      : `Archivar ${product.name}`
                  }
                  className="min-h-[40px] px-3 rounded-lg border border-[#E5D2C4] text-xs font-medium text-[#6E5847] hover:text-[#9D2F2E] hover:border-[#9D2F2E]/40 inline-flex items-center gap-1.5"
                >
                  {product.isArchived ? (
                    <>
                      <ArchiveRestore className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Restaurar</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Archivar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Product Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar producto' : 'Nuevo producto'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="prod-name" className="block text-xs font-semibold text-[#593D26]">
              Nombre
            </label>
            <input
              id="prod-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Ej: Croissant Almendras"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] focus:border-[#B8522A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="prod-cat" className="block text-xs font-semibold text-[#593D26]">
                Categoría
              </label>
              <select
                id="prod-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryId)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] focus:border-[#B8522A]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="prod-price" className="block text-xs font-semibold text-[#593D26]">
                Precio (Bs)
              </label>
              <input
                id="prod-price"
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0.5"
                value={priceBs}
                onChange={(e) => {
                  setPriceBs(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="22"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] tabular-nums focus:border-[#B8522A]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prod-desc" className="block text-xs font-semibold text-[#593D26]">
              Descripción / ingredientes (opcional)
            </label>
            <textarea
              id="prod-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej: Croissant relleno con crema de almendras..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] focus:border-[#B8522A]"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="prod-mod" className="block text-xs font-semibold text-[#593D26]">
              Modificadores / opciones (opcional)
            </label>
            <div className="flex gap-2">
              <input
                id="prod-mod"
                type="text"
                value={modifierDraft}
                onChange={(e) => setModifierDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addModifier();
                  }
                }}
                placeholder="Ej: Con crema batida"
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] text-sm text-[#3A291C] focus:border-[#B8522A]"
              />
              <button
                type="button"
                onClick={addModifier}
                className="min-h-[42px] px-3.5 rounded-xl border border-[#D6BFA9] text-xs font-semibold text-[#593D26] hover:bg-[#F9EBE1]"
              >
                Agregar
              </button>
            </div>
            {modifiers.length > 0 && (
              <ul className="space-y-1 pt-1">
                {modifiers.map((mod) => (
                  <li
                    key={mod}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#FDF5EE] text-xs text-[#3A291C]"
                  >
                    <span>{mod}</span>
                    <button
                      type="button"
                      onClick={() => setModifiers((prev) => prev.filter((m) => m !== mod))}
                      aria-label={`Quitar opción ${mod}`}
                      className="text-[#8E7766] hover:text-[#9D2F2E] p-1"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#3A291C] select-none pt-1">
            <input
              type="checkbox"
              checked={requiresNote}
              onChange={(e) => setRequiresNote(e.target.checked)}
              className="w-4 h-4 accent-[#B8522A] rounded"
            />
            <span>Pedir nota o sabor al agregar (ej. jugos del día)</span>
          </label>

          {formError && <p className="text-xs font-medium text-[#9D2F2E]">{formError}</p>}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 min-h-[46px] rounded-xl border border-[#D6BFA9] text-sm font-medium text-[#593D26] hover:bg-[#FDF5EE]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[46px] rounded-xl bg-[#B8522A] text-[#FFFBF8] text-sm font-semibold hover:bg-[#9A411F] disabled:opacity-40"
            >
              {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Crear producto'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
