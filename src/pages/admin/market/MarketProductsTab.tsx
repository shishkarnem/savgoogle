import React from 'react';
import {
  Search,
  X,
  Trash2,
  CheckSquare,
  Square,
  Edit2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface MarketProductsTabProps {
  products: any[];
  filteredProducts: any[];
  search: string;
  setSearch: (v: string) => void;
  selectedCategory: string;
  setSelectedCategory: (v: string) => void;
  availableCategories: string[];
  selectedProductIds: string[];
  onToggleSelectAll: () => void;
  onToggleSelectProduct: (id: string) => void;
  onClearSelection: () => void;
  onBulkDeleteSelected: () => void;
  onDeleteAllProducts: () => void;
  onOpenEdit: (prod: any) => void;
  onDeleteSingleProduct: (prod: any) => void;
  currentPage: number;
  setCurrentPage: (p: number) => void;
  pageSize?: number;
}

export const MarketProductsTab: React.FC<MarketProductsTabProps> = ({
  products,
  filteredProducts,
  search,
  setSearch,
  selectedCategory,
  setSelectedCategory,
  availableCategories,
  selectedProductIds,
  onToggleSelectAll,
  onToggleSelectProduct,
  onClearSelection,
  onBulkDeleteSelected,
  onDeleteAllProducts,
  onOpenEdit,
  onDeleteSingleProduct,
  currentPage,
  setCurrentPage,
  pageSize = 30
}) => {
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pagedProducts = filteredProducts.slice(startIndex, startIndex + pageSize);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl backdrop-blur-xl bg-black/35 border border-white/15 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-3 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Поиск по названию, артикулу, категории..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl backdrop-blur-xl bg-black/45 border border-white/20 text-white placeholder-white/45 text-sm focus:outline-none focus:border-amber-400/60"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCurrentPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="w-full sm:w-52 shrink-0">
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl backdrop-blur-xl bg-black/45 border border-white/20 text-white text-sm focus:outline-none focus:border-amber-400/60 cursor-pointer"
            >
              {availableCategories.map((c) => (
                <option key={c} value={c} className="bg-black text-white">
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedProductIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 animate-in fade-in">
              <span className="text-sm text-white/75">
                Выбрано: <strong className="text-amber-300">{selectedProductIds.length}</strong>
              </span>
              <button
                type="button"
                onClick={onBulkDeleteSelected}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-400/45 liquid-bubble-secondary text-white text-sm font-semibold transition-all shadow-md"
              >
                <Trash2 className="w-4 h-4 text-amber-300" />
                <span>Удалить выбранные</span>
              </button>
              <button
                type="button"
                onClick={onClearSelection}
                className="px-3 py-2 text-sm text-white/65 hover:text-white transition-colors"
              >
                Снять
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onDeleteAllProducts}
            disabled={products.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/20 liquid-bubble-secondary text-white/80 hover:text-white text-sm font-medium transition-all disabled:opacity-50"
            title="Очистить все товары"
          >
            <Trash2 className="w-4 h-4 text-amber-300" />
            <span>Очистить каталог</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl backdrop-blur-xl bg-black/35 border border-white/20 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto max-h-[600px] scrollbar-thin">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="backdrop-blur-xl bg-black/65 sticky top-0 border-b border-white/15 z-10">
              <tr>
                <th className="p-3.5 w-12 text-center">
                  <button
                    type="button"
                    onClick={onToggleSelectAll}
                    className="text-white/65 hover:text-white transition-colors"
                  >
                    {filteredProducts.length > 0 &&
                    filteredProducts.every((p) =>
                      selectedProductIds.includes(String(p.id || p.tilda_uid))
                    ) ? (
                      <CheckSquare className="w-4 h-4 text-amber-300" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="p-3.5 text-amber-200 font-semibold text-sm">Действия</th>
                <th className="p-3.5 text-amber-200 font-semibold text-sm">Фото</th>
                <th className="p-3.5 text-amber-200 font-semibold text-sm">Название и артикул</th>
                <th className="p-3.5 text-amber-200 font-semibold text-sm">Категория</th>
                <th className="p-3.5 text-amber-200 font-semibold text-sm">Цена (от)</th>
                <th className="p-3.5 text-amber-200 font-semibold text-sm">Рейтинг / Продажи</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {pagedProducts.map((p) => {
                const prodId = String(p.id || p.tilda_uid);
                const isSelected = selectedProductIds.includes(prodId);

                return (
                  <tr
                    key={prodId}
                    className={`hover:bg-white/[0.04] transition-colors ${
                      isSelected ? 'bg-amber-400/[0.06]' : ''
                    }`}
                  >
                    <td className="p-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => onToggleSelectProduct(prodId)}
                        className="text-white/65 hover:text-white transition-colors"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-amber-300" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                    <td className="p-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenEdit(p)}
                          className="p-2 rounded-lg border border-white/20 bg-black/35 hover:border-amber-400/50 text-white/85 hover:text-white"
                          title="Редактировать товар"
                        >
                          <Edit2 className="w-4 h-4 text-amber-300" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSingleProduct(p)}
                          className="p-2 rounded-lg border border-white/20 bg-black/35 hover:border-amber-400/50 text-white/85 hover:text-white"
                          title="Удалить товар"
                        >
                          <Trash2 className="w-4 h-4 text-amber-300" />
                        </button>
                      </div>
                    </td>
                    <td className="p-3.5 whitespace-nowrap">
                      <img
                        src={
                          p.image_url ||
                          'https://static.tildacdn.com/stor3230-3239-4336-a663-646662353539/91136143.png'
                        }
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover border border-white/20 backdrop-blur-md bg-black/40"
                      />
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-white text-sm">{p.name}</div>
                      <div className="text-white/55 text-sm font-mono">{p.sku || p.id}</div>
                    </td>
                    <td className="p-3.5 text-white/85 text-sm">
                      <span className="px-2.5 py-1 rounded-lg border border-white/15 bg-black/35 text-sm">
                        {p.category}
                      </span>
                    </td>
                    <td className="p-3.5 whitespace-nowrap font-mono text-amber-300 text-sm font-semibold">
                      {Number(p.price || 0).toLocaleString('ru-RU')} ₽
                    </td>
                    <td className="p-3.5 text-white/75 text-sm font-mono">
                      ★ {p.rating || 4.9} ({p.sales_count || 0} покупок)
                    </td>
                  </tr>
                );
              })}

              {pagedProducts.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-white/55 text-sm">
                    Товары не найдены. Вы можете загрузить каталог через вкладку «Импорт / Экспорт CSV» или нажать «Откат к дефолту».
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-white/15 bg-black/45 text-sm text-white/80">
            <span>
              Показано {startIndex + 1}–{Math.min(startIndex + pageSize, filteredProducts.length)} из{' '}
              <strong className="text-amber-300">{filteredProducts.length}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(safePage - 1)}
                className="p-2 rounded-xl border border-white/20 liquid-bubble-secondary disabled:opacity-40 text-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-mono text-sm">
                Стр. {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(safePage + 1)}
                className="p-2 rounded-xl border border-white/20 liquid-bubble-secondary disabled:opacity-40 text-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
