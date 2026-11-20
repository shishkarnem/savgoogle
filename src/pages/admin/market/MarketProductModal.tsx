import React from 'react';
import { Loader2, X } from 'lucide-react';

interface MarketProductModalProps {
  isOpen: boolean;
  isEditing: boolean;
  isLoadingDetails: boolean;
  productForm: any;
  setProductForm: (form: any) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const MarketProductModal: React.FC<MarketProductModalProps> = ({
  isOpen,
  isEditing,
  isLoadingDetails,
  productForm,
  setProductForm,
  onClose,
  onSubmit
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 liquid-modal-overlay overflow-y-auto">
      <div onClick={onClose} className="fixed inset-0 bg-transparent" />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-2xl rounded-3xl liquid-modal-card p-6 sm:p-8 text-white space-y-6 max-h-[90vh] overflow-y-auto scrollbar-thin"
      >
        <div className="flex items-center justify-between border-b border-white/15 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <h3 className="text-lg font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400 bg-clip-text text-transparent">
              {isEditing ? 'Редактирование товара' : 'Создание нового товара'}
            </h3>
            {isLoadingDetails && (
              <span className="inline-flex items-center gap-1.5 text-sm text-amber-300">
                <Loader2 className="w-4 h-4 animate-spin" />
                Загрузка описания...
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/70 hover:text-white p-1.5 rounded-full liquid-bubble-secondary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-white/85 mb-1">
                Название товара *
              </label>
              <input
                type="text"
                required
                value={productForm.name || ''}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white text-sm focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-white/85 mb-1">
                Категория *
              </label>
              <input
                type="text"
                required
                value={productForm.category || ''}
                onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white text-sm focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-white/85 mb-1">
                Артикул / SKU
              </label>
              <input
                type="text"
                value={productForm.sku || ''}
                onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white text-sm focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-white/85 mb-1">
                Стоимость (от) ₽
              </label>
              <input
                type="number"
                value={productForm.price || 0}
                onChange={(e) =>
                  setProductForm({ ...productForm, price: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white text-sm focus:border-amber-400 focus:outline-none font-mono"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-white/85 mb-1">
                Ссылка на фото (URL)
              </label>
              <input
                type="url"
                value={productForm.image_url || ''}
                onChange={(e) =>
                  setProductForm({ ...productForm, image_url: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white text-sm focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-white/85 mb-1">
                Краткое описание
              </label>
              <textarea
                rows={2}
                value={productForm.short_description || ''}
                onChange={(e) =>
                  setProductForm({ ...productForm, short_description: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white text-sm focus:border-amber-400 focus:outline-none resize-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-white/85 mb-1">
                Полное описание и функционал
              </label>
              <textarea
                rows={4}
                value={productForm.full_description || productForm.description || ''}
                onChange={(e) =>
                  setProductForm({
                    ...productForm,
                    full_description: e.target.value,
                    description: e.target.value
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/20 text-white text-sm focus:border-amber-400 focus:outline-none resize-none"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-white/15">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-white/25 liquid-bubble-secondary text-white/80 hover:text-white text-sm font-medium"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl border border-amber-300 liquid-bubble-gold text-black font-bold text-sm"
            >
              Сохранить
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
