import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Search,
  Filter,
  Store,
  Briefcase,
  ChevronDown,
  Check,
  MapPin,
  X,
  ArrowUpDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export interface ClusterIndustryItem {
  id: string;
  slug: string;
  shortLabel: string;
  title: string;
  h1Prefix: string;
  marketplaceCategory: string;
  direction: 'Товары' | 'Услуги';
  segment: 'B2C' | 'B2B' | 'B2C / B2B';
  department: string;
  deptCoeff: number;
  defaultEmployees: number;
  conversionLift: string;
  responseTimeAfter: string;
  paybackDays: number;
  isPopular: boolean;
  sortOrder: number;
  summary: string;
  tasks: string[];
  integrations: string[];
  faq: Array<{ q: string; a: string }>;
  sandboxNicheId: string;
  starterPrompts: [string, string, string];
  tzTemplate: string;
  monthlyPrice?: number;
  devPrice?: number;
}

export interface ClusterCityItem {
  name: string;
  slug: string;
  avg_salary: number;
}

export type SolutionsSortMode = 'default' | 'price-asc' | 'price-desc' | 'payback-asc' | 'name-asc';

interface SolutionsFilterBarProps {
  industries: ClusterIndustryItem[];
  cities: ClusterCityItem[];
  selectedCategories: string[];
  onToggleCategory: (cat: string) => void;
  onSetCategories: (cats: string[]) => void;
  selectedDirections: string[];
  onToggleDirection: (dir: string) => void;
  onClearDirections: () => void;
  selectedSegments: string[];
  onToggleSegment: (seg: string) => void;
  onClearSegments: () => void;
  selectedCitySlug: string;
  onSelectCitySlug: (slug: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: SolutionsSortMode;
  onSortChange: (s: SolutionsSortMode) => void;
  onClearAll: () => void;
}

export const SolutionsFilterBar: React.FC<SolutionsFilterBarProps> = ({
  industries,
  cities,
  selectedCategories,
  onToggleCategory,
  onSetCategories,
  selectedDirections,
  onToggleDirection,
  onClearDirections,
  selectedSegments,
  onToggleSegment,
  onClearSegments,
  selectedCitySlug,
  onSelectCitySlug,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  onClearAll
}) => {
  const [openDropdown, setOpenDropdown] = useState<'category' | 'direction' | 'segment' | 'city' | 'sort' | null>(null);
  const [categorySearch, setCategorySearch] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const allCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ind of industries) {
      counts[ind.marketplaceCategory] = (counts[ind.marketplaceCategory] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => a[0].localeCompare(b[0], 'ru'))
      .map(([name, count]) => ({ name, count }));
  }, [industries]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.toLowerCase().trim();
    if (!q) return allCategories;
    return allCategories.filter((c) => c.name.toLowerCase().includes(q));
  }, [allCategories, categorySearch]);

  const filteredCities = useMemo(() => {
    const q = citySearch.toLowerCase().trim();
    if (!q) return cities;
    return cities.filter((c) => c.name.toLowerCase().includes(q));
  }, [cities, citySearch]);

  const activeCity = useMemo(
    () => cities.find((c) => c.slug === selectedCitySlug) || cities[0],
    [cities, selectedCitySlug]
  );

  const hasFilters =
    selectedCategories.length > 0 ||
    selectedDirections.length > 0 ||
    selectedSegments.length > 0 ||
    searchQuery.trim() !== '';

  return (
    <div ref={wrapperRef} className="relative z-[60] rounded-3xl p-4 sm:p-5 space-y-3 shadow-2xl border border-amber-400/35">
      {/* Non-clipping Liquid Glass background layer */}
      <div className="liquid-bubble-plate absolute inset-0 rounded-3xl pointer-events-none">
        <span className="liquid-bubble-glare" />
      </div>

      {/* Row 1: Search & Sort */}
      <div className={`grid grid-cols-1 md:grid-cols-12 gap-3 items-center relative ${openDropdown === 'sort' ? 'z-[75]' : 'z-40'}`}>
        <div className="md:col-span-7 relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-300/70" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Поиск по 50 отраслям, задачам или названию..."
            className="w-full pl-10 pr-9 py-2.5 rounded-2xl liquid-bubble-secondary border border-white/20 text-white placeholder:text-zinc-400 text-sm focus:outline-none focus:border-amber-300"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className={`md:col-span-5 relative ${openDropdown === 'sort' ? 'z-[85]' : 'z-40'}`}>
          <button
            type="button"
            onClick={() => setOpenDropdown(openDropdown === 'sort' ? null : 'sort')}
            className={`w-full py-2.5 px-3.5 rounded-2xl border text-sm font-semibold flex items-center justify-between gap-2 backdrop-blur-2xl cursor-pointer transition-all ${
              sortBy !== 'default' || openDropdown === 'sort'
                ? 'border-amber-300 liquid-bubble-secondary text-white shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                : 'border-white/20 liquid-bubble-secondary text-amber-100 hover:border-amber-300/60'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <ArrowUpDown className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">
                {sortBy === 'default' && 'Сортировка: По популярности'}
                {sortBy === 'price-asc' && 'Сначала доступные по цене'}
                {sortBy === 'price-desc' && 'Сначала премиальные по цене'}
                {sortBy === 'payback-asc' && 'Сначала быстрее окупаемость'}
                {sortBy === 'name-asc' && 'По названию (А — Я)'}
              </span>
            </span>
            <ChevronDown className={`w-4 h-4 text-amber-300 shrink-0 transition-transform ${openDropdown === 'sort' ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {openDropdown === 'sort' && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.15 }}
                className="absolute top-full left-0 right-0 z-[95] mt-2 p-2.5 rounded-2xl backdrop-blur-3xl bg-[#120d09]/95 border border-amber-400/50 shadow-[0_20px_60px_rgba(0,0,0,0.95)] space-y-1"
              >
                {[
                  { id: 'default', label: 'По популярности' },
                  { id: 'price-asc', label: 'Сначала доступные по цене' },
                  { id: 'price-desc', label: 'Сначала премиальные по цене' },
                  { id: 'payback-asc', label: 'Сначала быстрее окупаемость' },
                  { id: 'name-asc', label: 'По названию (А — Я)' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSortChange(opt.id as SolutionsSortMode);
                      setOpenDropdown(null);
                    }}
                    className={`w-full p-2.5 rounded-xl text-left text-sm flex items-center justify-between gap-2 cursor-pointer ${
                      sortBy === opt.id
                        ? 'bg-amber-400/20 border border-amber-400/50 text-white font-semibold'
                        : 'hover:bg-white/5 border border-transparent text-white/85'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {sortBy === opt.id && <Check className="w-4 h-4 text-amber-300" />}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Row 2: Category, Direction, Segment, City (228 cities) */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 relative ${openDropdown && openDropdown !== 'sort' ? 'z-[75]' : 'z-30'}`}>
        {/* 1. Categories */}
        <div className={`relative ${openDropdown === 'category' ? 'z-[85]' : 'z-20'}`}>
          <button
            type="button"
            onClick={() => setOpenDropdown(openDropdown === 'category' ? null : 'category')}
            className={`w-full py-2.5 px-3.5 rounded-2xl border text-sm font-semibold flex items-center justify-between gap-2 backdrop-blur-2xl cursor-pointer ${
              selectedCategories.length > 0 || openDropdown === 'category'
                ? 'border-amber-300 liquid-bubble-secondary text-white'
                : 'border-white/20 liquid-bubble-secondary text-amber-100 hover:border-amber-300/60'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <Filter className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">
                {selectedCategories.length === 0 ? 'Категории (Все)' : `Категории (${selectedCategories.length})`}
              </span>
            </span>
            <ChevronDown className={`w-4 h-4 text-amber-300 shrink-0 transition-transform ${openDropdown === 'category' ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {openDropdown === 'category' && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.15 }}
                className="absolute top-full left-0 right-0 z-[95] mt-2 p-3 rounded-2xl backdrop-blur-3xl bg-[#120d09]/95 border border-amber-400/50 shadow-[0_20px_60px_rgba(0,0,0,0.95)] space-y-2.5 max-h-80 overflow-y-auto"
              >
                <input
                  type="text"
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  placeholder="Поиск категории..."
                  className="w-full px-3 py-2 rounded-xl bg-black/65 border border-white/20 text-white text-sm focus:outline-none focus:border-amber-300"
                />
                <div className="flex items-center justify-between text-sm px-1 text-zinc-300">
                  <button type="button" onClick={() => onSetCategories([])} className="hover:text-amber-300 cursor-pointer">
                    Сбросить
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetCategories(allCategories.map((c) => c.name))}
                    className="hover:text-amber-300 cursor-pointer"
                  >
                    Выбрать все
                  </button>
                </div>
                <div className="space-y-1">
                  {filteredCategories.map((cat) => {
                    const checked = selectedCategories.includes(cat.name);
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() => onToggleCategory(cat.name)}
                        className={`w-full p-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 cursor-pointer ${
                          checked ? 'bg-amber-400/20 border border-amber-400/50 text-white font-semibold' : 'hover:bg-white/5 border border-transparent text-white/90'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${checked ? 'border-amber-400 bg-amber-400 text-black' : 'border-white/30'}`}>
                            {checked && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span className="truncate">{cat.name}</span>
                        </span>
                        <span className="text-sm text-amber-300 font-mono shrink-0">{cat.count}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 2. Direction: Товары / Услуги */}
        <div className={`relative ${openDropdown === 'direction' ? 'z-[85]' : 'z-20'}`}>
          <button
            type="button"
            onClick={() => setOpenDropdown(openDropdown === 'direction' ? null : 'direction')}
            className={`w-full py-2.5 px-3.5 rounded-2xl border text-sm font-semibold flex items-center justify-between gap-2 backdrop-blur-2xl cursor-pointer ${
              selectedDirections.length > 0 || openDropdown === 'direction'
                ? 'border-amber-300 liquid-bubble-secondary text-white'
                : 'border-white/20 liquid-bubble-secondary text-amber-100 hover:border-amber-300/60'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <Store className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">
                {selectedDirections.length === 0 ? 'Направление (Все)' : selectedDirections.join(', ')}
              </span>
            </span>
            <ChevronDown className={`w-4 h-4 text-amber-300 shrink-0 transition-transform ${openDropdown === 'direction' ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {openDropdown === 'direction' && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.15 }}
                className="absolute top-full left-0 right-0 z-[95] mt-2 p-3 rounded-2xl backdrop-blur-3xl bg-[#120d09]/95 border border-amber-400/50 shadow-[0_20px_60px_rgba(0,0,0,0.95)] space-y-2"
              >
                <div className="flex items-center justify-between text-sm text-zinc-300 pb-1 border-b border-white/10">
                  <span>Направление</span>
                  {selectedDirections.length > 0 && (
                    <button type="button" onClick={onClearDirections} className="hover:text-amber-300 cursor-pointer">
                      Сбросить
                    </button>
                  )}
                </div>
                {[
                  { id: 'Товары', desc: 'Ритейл, опт, производство, онлайн-магазины' },
                  { id: 'Услуги', desc: 'Недвижимость, клиники, сервис, консалтинг' }
                ].map((opt) => {
                  const checked = selectedDirections.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onToggleDirection(opt.id)}
                      className={`w-full p-2.5 rounded-xl text-left text-sm flex items-start gap-2.5 cursor-pointer ${
                        checked ? 'bg-amber-400/20 border border-amber-400/50 text-white font-semibold' : 'hover:bg-white/5 border border-transparent text-white/90'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${checked ? 'border-amber-400 bg-amber-400 text-black' : 'border-white/30'}`}>
                        {checked && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span>
                        <span className="block font-semibold">{opt.id}</span>
                        <span className="block text-sm text-zinc-300">{opt.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 3. Segment: B2C / B2B */}
        <div className={`relative ${openDropdown === 'segment' ? 'z-[85]' : 'z-20'}`}>
          <button
            type="button"
            onClick={() => setOpenDropdown(openDropdown === 'segment' ? null : 'segment')}
            className={`w-full py-2.5 px-3.5 rounded-2xl border text-sm font-semibold flex items-center justify-between gap-2 backdrop-blur-2xl cursor-pointer ${
              selectedSegments.length > 0 || openDropdown === 'segment'
                ? 'border-amber-300 liquid-bubble-secondary text-white'
                : 'border-white/20 liquid-bubble-secondary text-amber-100 hover:border-amber-300/60'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <Briefcase className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">
                {selectedSegments.length === 0 ? 'Сегмент (B2C / B2B)' : `Сегмент (${selectedSegments.join(', ')})`}
              </span>
            </span>
            <ChevronDown className={`w-4 h-4 text-amber-300 shrink-0 transition-transform ${openDropdown === 'segment' ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {openDropdown === 'segment' && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.15 }}
                className="absolute top-full left-0 right-0 z-[95] mt-2 p-3 rounded-2xl backdrop-blur-3xl bg-[#120d09]/95 border border-amber-400/50 shadow-[0_20px_60px_rgba(0,0,0,0.95)] space-y-2"
              >
                <div className="flex items-center justify-between text-sm text-zinc-300 pb-1 border-b border-white/10">
                  <span>Целевой сегмент</span>
                  {selectedSegments.length > 0 && (
                    <button type="button" onClick={onClearSegments} className="hover:text-amber-300 cursor-pointer">
                      Сбросить
                    </button>
                  )}
                </div>
                {[
                  { id: 'B2C', desc: 'Работа с розничными клиентами и физлицами' },
                  { id: 'B2B', desc: 'Корпоративные продажи, опт и партнёрства' }
                ].map((opt) => {
                  const checked = selectedSegments.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onToggleSegment(opt.id)}
                      className={`w-full p-2.5 rounded-xl text-left text-sm flex items-start gap-2.5 cursor-pointer ${
                        checked ? 'bg-amber-400/20 border border-amber-400/50 text-white font-semibold' : 'hover:bg-white/5 border border-transparent text-white/90'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${checked ? 'border-amber-400 bg-amber-400 text-black' : 'border-white/30'}`}>
                        {checked && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span>
                        <span className="block font-semibold">{opt.id}</span>
                        <span className="block text-sm text-zinc-300">{opt.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 4. City Selector (All 228 DB Cities) */}
        <div className={`relative ${openDropdown === 'city' ? 'z-[85]' : 'z-20'}`}>
          <button
            type="button"
            onClick={() => setOpenDropdown(openDropdown === 'city' ? null : 'city')}
            className={`w-full py-2.5 px-3.5 rounded-2xl border text-sm font-semibold flex items-center justify-between gap-2 backdrop-blur-2xl cursor-pointer ${
              openDropdown === 'city'
                ? 'border-amber-300 liquid-bubble-secondary text-white'
                : 'border-white/20 liquid-bubble-secondary text-amber-100 hover:border-amber-300/60'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">
                {activeCity ? `${activeCity.name} (${cities.length} г.)` : 'Город РФ'}
              </span>
            </span>
            <ChevronDown className={`w-4 h-4 text-amber-300 shrink-0 transition-transform ${openDropdown === 'city' ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {openDropdown === 'city' && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.15 }}
                className="absolute top-full left-0 right-0 z-[95] mt-2 p-3 rounded-2xl backdrop-blur-3xl bg-[#120d09]/95 border border-amber-400/50 shadow-[0_20px_60px_rgba(0,0,0,0.95)] space-y-2.5 max-h-80 overflow-y-auto"
              >
                <input
                  type="text"
                  value={citySearch}
                  onChange={(e) => setCitySearch(e.target.value)}
                  placeholder={`Поиск среди ${cities.length} городов...`}
                  className="w-full px-3 py-2 rounded-xl bg-black/65 border border-white/20 text-white text-sm focus:outline-none focus:border-amber-300"
                />
                <div className="space-y-1">
                  {filteredCities.map((c) => {
                    const isSelected = c.slug === activeCity?.slug;
                    return (
                      <button
                        key={c.slug}
                        type="button"
                        onClick={() => {
                          onSelectCitySlug(c.slug);
                          setOpenDropdown(null);
                        }}
                        className={`w-full p-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected ? 'bg-amber-400/20 border border-amber-400/50 text-white font-semibold' : 'hover:bg-white/5 border border-transparent text-white/90'
                        }`}
                      >
                        <span className="truncate">{c.name}</span>
                        <span className="text-sm text-amber-300 font-mono shrink-0">
                          {Number(c.avg_salary).toLocaleString('ru-RU')} ₽
                        </span>
                      </button>
                    );
                  })}
                  {filteredCities.length === 0 && (
                    <div className="text-sm text-zinc-400 px-2 py-2">Город не найден</div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Reset / Summary Strip */}
      {hasFilters && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10 relative z-20 text-sm">
          <span className="text-zinc-300">Активные фильтры:</span>
          {selectedCategories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onToggleCategory(c)}
              className="px-2.5 py-1 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{c}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          ))}
          {selectedDirections.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onToggleDirection(d)}
              className="px-2.5 py-1 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{d}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          ))}
          {selectedSegments.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onToggleSegment(s)}
              className="px-2.5 py-1 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{s}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          ))}
          <button type="button" onClick={onClearAll} className="text-amber-300 hover:text-amber-100 underline cursor-pointer">
            Сбросить все
          </button>
        </div>
      )}
    </div>
  );
};

export default SolutionsFilterBar;
