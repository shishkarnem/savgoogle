import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Filter,
  ShoppingBag,
  Sparkles,
  Check,
  ChevronLeft,
  ChevronRight,
  Bot,
  ArrowRight,
  Store,
  Briefcase,
  X
} from 'lucide-react';
import { MarketplaceItem } from '@/types';
import { generateProductSlug } from '@/utils/slugUtils';
import MobileScreenSwitcher, { MobileScreenItem } from './MobileScreenSwitcher';

interface MobileMarketplaceViewProps {
  items: MarketplaceItem[];
  filteredItems: MarketplaceItem[];
  categories: string[];
  selectedCategories: string[];
  toggleCategory: (cat: string) => void;
  selectedTypes: string[];
  toggleType: (type: string) => void;
  selectedSegments: string[];
  toggleSegment: (seg: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  clearAllFilters: () => void;
  onOpenOrderModal: (item: MarketplaceItem) => void;
}

const SCREENS: MobileScreenItem[] = [
  { id: 'filters', label: 'Фильтры', icon: <Filter size={15} /> },
  { id: 'catalog', label: 'Каталог', icon: <ShoppingBag size={15} /> },
  { id: 'order', label: 'Заказ', icon: <Sparkles size={15} /> }
];

export const MobileMarketplaceView: React.FC<MobileMarketplaceViewProps> = ({
  filteredItems,
  categories,
  selectedCategories,
  toggleCategory,
  selectedTypes,
  toggleType,
  selectedSegments,
  toggleSegment,
  searchQuery,
  setSearchQuery,
  clearAllFilters,
  onOpenOrderModal
}) => {
  const [activeScreenIndex, setActiveScreenIndex] = useState<number>(1); // Default to catalog
  const [activeItemIndex, setActiveItemIndex] = useState<number>(0);

  const currentItem: MarketplaceItem | undefined = filteredItems[activeItemIndex] || filteredItems[0];

  const handleNextItem = () => {
    if (activeItemIndex < filteredItems.length - 1) {
      setActiveItemIndex(prev => prev + 1);
    }
  };

  const handlePrevItem = () => {
    if (activeItemIndex > 0) {
      setActiveItemIndex(prev => prev - 1);
    }
  };

  return (
    <div className="md:hidden flex flex-col h-[calc(100dvh-80px)] justify-between overflow-hidden relative">
      {/* Main Screen Content Area - No window scrolling */}
      <div className="flex-1 overflow-hidden px-3 pt-2 pb-1 flex flex-col">
        <AnimatePresence mode="wait">
          {/* Screen 1: Фильтры */}
          {activeScreenIndex === 0 && (
            <motion.div
              key="screen-filters"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-3 overflow-y-auto pr-1 max-h-[calc(100dvh-200px)]">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Поиск решений и нейросетей..."
                    className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-white/20 bg-black/40 backdrop-blur-xl text-white placeholder-white/40 text-sm focus:border-amber-400 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Categories */}
                <div className="p-3.5 rounded-2xl border border-white/15 bg-black/40 backdrop-blur-xl space-y-2">
                  <div className="text-sm font-semibold text-amber-200">
                    Категории ({selectedCategories.length > 0 ? selectedCategories.length : 'все'}):
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                    {categories.filter(c => c !== 'Все').map((cat) => {
                      const isSelected = selectedCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={`px-3 py-1.5 rounded-xl border text-sm font-medium transition-all ${
                            isSelected
                              ? 'border-amber-400/80 bg-amber-400/20 text-amber-200 font-semibold'
                              : 'border-white/10 bg-white/5 text-zinc-300 hover:border-white/20'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Direction (Товары / Услуги) */}
                <div className="p-3.5 rounded-2xl border border-white/15 bg-black/40 backdrop-blur-xl space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                    <Store className="w-4 h-4 text-amber-400" />
                    <span>Направление бизнеса:</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {['Товары', 'Услуги'].map((t) => {
                      const isSelected = selectedTypes.includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleType(t)}
                          className={`p-2.5 rounded-xl border text-sm font-medium transition-all flex items-center justify-between ${
                            isSelected
                              ? 'border-amber-400 bg-amber-400/20 text-amber-200 font-semibold'
                              : 'border-white/10 bg-white/5 text-zinc-300'
                          }`}
                        >
                          <span>{t}</span>
                          {isSelected && <Check className="w-4 h-4 text-amber-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Segment (B2C / B2B) */}
                <div className="p-3.5 rounded-2xl border border-white/15 bg-black/40 backdrop-blur-xl space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                    <Briefcase className="w-4 h-4 text-amber-400" />
                    <span>Целевой сегмент:</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {['B2C', 'B2B'].map((s) => {
                      const isSelected = selectedSegments.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => toggleSegment(s)}
                          className={`p-2.5 rounded-xl border text-sm font-medium transition-all flex items-center justify-between ${
                            isSelected
                              ? 'border-amber-400 bg-amber-400/20 text-amber-200 font-semibold'
                              : 'border-white/10 bg-white/5 text-zinc-300'
                          }`}
                        >
                          <span>{s}</span>
                          {isSelected && <Check className="w-4 h-4 text-amber-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Bottom apply CTA in Screen 1 */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-3 py-2.5 rounded-xl border border-white/20 text-white/70 text-sm font-medium hover:text-white"
                >
                  Сброс
                </button>
                <button
                  type="button"
                  onClick={() => setActiveScreenIndex(1)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-amber-400/80 bg-gradient-to-r from-amber-400/25 via-yellow-400/20 to-amber-500/15 text-amber-200 text-sm font-semibold shadow-[0_0_15px_rgba(231,199,104,0.3)] flex items-center justify-center gap-2"
                >
                  <span>Показать решения ({filteredItems.length})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* Screen 2: Каталог решений */}
          {activeScreenIndex === 1 && (
            <motion.div
              key="screen-catalog"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              {filteredItems.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3 rounded-2xl border border-white/15 bg-black/40 backdrop-blur-xl">
                  <ShoppingBag className="w-12 h-12 text-white/30" />
                  <div className="text-base font-bold text-amber-200">Решения не найдены</div>
                  <p className="text-sm text-white/70">
                    Попробуйте сбросить параметры фильтрации.
                  </p>
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-4 py-2 rounded-xl border border-amber-400 text-amber-200 text-sm font-semibold"
                  >
                    Сбросить фильтры
                  </button>
                </div>
              ) : currentItem ? (
                <div className="flex-1 flex flex-col justify-between overflow-hidden space-y-2">
                  {/* Card navigation counter bar */}
                  <div className="flex items-center justify-between px-1 text-sm text-white/70">
                    <span className="font-semibold text-white">
                      Решение {activeItemIndex + 1} из {filteredItems.length}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handlePrevItem}
                        disabled={activeItemIndex === 0}
                        aria-label="Предыдущее решение"
                        className={`p-1.5 rounded-lg border ${
                          activeItemIndex > 0
                            ? 'border-white/20 bg-white/10 text-white'
                            : 'border-white/5 text-white/20'
                        }`}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleNextItem}
                        disabled={activeItemIndex === filteredItems.length - 1}
                        aria-label="Следующее решение"
                        className={`p-1.5 rounded-lg border ${
                          activeItemIndex < filteredItems.length - 1
                            ? 'border-white/20 bg-white/10 text-white'
                            : 'border-white/5 text-white/20'
                        }`}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Main Product Card */}
                  <div className="flex-1 rounded-2xl border border-amber-400/40 bg-black/50 backdrop-blur-2xl p-3.5 flex flex-col justify-between overflow-hidden shadow-2xl space-y-2.5">
                    {/* Top: Image & Category */}
                    <div className="relative w-full h-36 rounded-xl overflow-hidden border border-white/15 bg-black/40 shrink-0">
                      {currentItem.imageUrl ? (
                        <img
                          src={currentItem.imageUrl}
                          alt={currentItem.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/40">
                          <Bot className="w-12 h-12" />
                        </div>
                      )}
                      <div className="absolute top-2 left-2 px-2.5 py-1 rounded-lg backdrop-blur-md bg-black/80 border border-amber-400/40 text-amber-300 text-sm font-semibold truncate max-w-[85%]">
                        {currentItem.category}
                      </div>
                    </div>

                    {/* Middle: Title & Description */}
                    <div className="overflow-y-auto space-y-1.5 flex-1 pr-1">
                      <h3 className="text-base font-bold text-white leading-snug">
                        {currentItem.name}
                      </h3>
                      <p className="text-sm text-zinc-300 leading-relaxed line-clamp-3">
                        {currentItem.shortDescription}
                      </p>
                    </div>

                    {/* Pricing box */}
                    <div className="p-2.5 rounded-xl border border-white/10 bg-black/40 space-y-1 shrink-0">
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="text-white/70">Абонентская плата:</span>
                        <span className="font-bold text-amber-200 font-mono">
                          от {(currentItem.price || 3600).toLocaleString('ru-RU')} ₽ / мес
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between text-sm border-t border-white/10 pt-1">
                        <span className="text-white/70">Разработка:</span>
                        <span className="font-semibold text-white font-mono">
                          от {((currentItem.variants && currentItem.variants[0]?.oldPrice) || (currentItem.price || 3600) * 5).toLocaleString('ru-RU')} ₽
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="grid grid-cols-2 gap-2 pt-1 shrink-0">
                      <Link
                        to={`/marketplace/${generateProductSlug(currentItem.name || currentItem.id)}`}
                        className="py-2.5 px-3 rounded-xl border border-white/20 text-center text-sm font-medium text-white hover:border-amber-400/40"
                      >
                        Подробнее
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenOrderModal(currentItem);
                          setActiveScreenIndex(2);
                        }}
                        className="py-2.5 px-3 rounded-xl border border-amber-400/80 bg-gradient-to-r from-amber-400/20 to-yellow-500/15 text-center text-sm font-semibold text-amber-200 shadow-[0_0_12px_rgba(231,199,104,0.25)]"
                      >
                        Заказать
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </motion.div>
          )}

          {/* Screen 3: Заказ и смета */}
          {activeScreenIndex === 2 && (
            <motion.div
              key="screen-order"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              <div className="p-4 rounded-2xl border border-amber-400/40 bg-black/50 backdrop-blur-2xl flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-base font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400 bg-clip-text text-transparent">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                    <span>Быстрый заказ и аудит</span>
                  </div>

                  {currentItem ? (
                    <div className="p-3 rounded-xl border border-white/10 bg-white/5 space-y-1.5">
                      <div className="text-sm text-white/60">Выбранное решение:</div>
                      <div className="text-base font-bold text-white">{currentItem.name}</div>
                      <div className="text-sm text-amber-300 font-mono">
                        от {(currentItem.price || 3600).toLocaleString('ru-RU')} ₽ / мес
                      </div>
                    </div>
                  ) : null}

                  <p className="text-sm text-zinc-300 leading-relaxed">
                    Наши сертифицированные эксперты проведут аудит процессов вашей компании, подберут оптимальную архитектуру ИИ-агента и рассчитают окупаемость за 24 часа.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => currentItem && onOpenOrderModal(currentItem)}
                    className="w-full py-3.5 px-4 rounded-xl border border-amber-400 bg-gradient-to-r from-amber-400/30 via-yellow-400/25 to-amber-500/20 text-amber-100 text-sm font-bold shadow-[0_0_20px_rgba(231,199,104,0.35)] flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Оформить аудит и заказ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveScreenIndex(1)}
                    className="w-full py-2.5 px-4 rounded-xl border border-white/15 text-center text-sm font-medium text-white/80 hover:text-white"
                  >
                    Вернуться к каталогу
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Docked Mobile Screen Switcher Bar */}
      <MobileScreenSwitcher
        screens={SCREENS}
        activeIndex={activeScreenIndex}
        onSelect={setActiveScreenIndex}
      />
    </div>
  );
};

export default MobileMarketplaceView;
