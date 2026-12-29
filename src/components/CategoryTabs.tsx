import React from 'react';
import { Search, X } from 'lucide-react';
import { CATEGORIES, type CategoryId } from '../types';

interface CategoryTabsProps {
  selected: CategoryId | 'all';
  onSelect: (category: CategoryId | 'all') => void;
  search: string;
  onSearchChange: (value: string) => void;
  counts?: Record<CategoryId | 'all', number>;
  placeholder?: string;
}

export const CategoryTabs: React.FC<CategoryTabsProps> = ({
  selected,
  onSelect,
  search,
  onSearchChange,
  counts,
  placeholder = 'Buscar producto por nombre...',
}) => {
  return (
    <div className="space-y-3 w-full max-w-full overflow-hidden">
      {/* Quick Search by Name */}
      <div className="relative">
        <Search
          className="w-4 h-4 text-[#6E5847] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          aria-label="Buscar producto por nombre"
          className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-[#FFFBF8] border border-[#E5D2C4] text-sm text-[#3A291C] placeholder:text-[#8E7766] focus:border-[#B8522A] transition-colors"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Limpiar búsqueda"
            className="min-w-[36px] min-h-[36px] absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg text-[#6E5847] hover:bg-[#F9EBE1] hover:text-[#3A291C]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Horizontal Category Tabs with Smooth Scroll */}
      <div
        role="tablist"
        aria-label="Categorías del menú"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap pb-1 w-full max-w-full"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selected === 'all'}
          onClick={() => onSelect('all')}
          className={`min-h-[40px] px-3.5 rounded-lg text-sm font-medium shrink-0 transition-colors ${
            selected === 'all'
              ? 'bg-[#B8522A] text-[#FFFBF8]'
              : 'bg-[#FFFBF8] text-[#593D26] border border-[#E5D2C4] hover:border-[#C9AA92]'
          }`}
        >
          Todos{counts ? ` (${counts.all})` : ''}
        </button>
        {CATEGORIES.map((cat) => {
          const isActive = selected === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(cat.id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-sm font-medium shrink-0 transition-colors ${
                isActive
                  ? 'bg-[#B8522A] text-[#FFFBF8]'
                  : 'bg-[#FFFBF8] text-[#593D26] border border-[#E5D2C4] hover:border-[#C9AA92]'
              }`}
            >
              {cat.label}
              {counts ? ` (${counts[cat.id] ?? 0})` : ''}
            </button>
          );
        })}
      </div>
    </div>
  );
};
