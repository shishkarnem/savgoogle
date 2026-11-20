import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Globe,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Map as MapIcon,
  Mountain,
  Users,
  Cpu,
  TrendingUp,
  Award,
  Briefcase,
  ExternalLink,
  X,
  Building2
} from 'lucide-react';
import { Language, CityNode } from '@/types';
import { IMAGES } from '@/greenlandConstants';
import MobileScreenSwitcher, { MobileScreenItem } from './MobileScreenSwitcher';

interface MobileGreenlandHomeViewProps {
  lang: Language;
  mapImage: string;
  cities: CityNode[];
  t: (key: string) => string;
  basePath: string;
  navigate: (to: string) => void;
  selectedCity: CityNode | null;
  setSelectedCity: (c: CityNode | null) => void;
}

const SCREENS: MobileScreenItem[] = [
  { id: 'portal', label: 'Портал', icon: <Globe size={15} /> },
  { id: 'map', label: 'Карта', icon: <MapIcon size={15} /> },
  { id: 'hierarchy', label: 'Иерархия', icon: <Mountain size={15} /> }
];

export const MobileGreenlandHomeView: React.FC<MobileGreenlandHomeViewProps> = ({
  lang,
  mapImage,
  cities,
  t,
  basePath,
  navigate,
  selectedCity,
  setSelectedCity
}) => {
  const [activeScreenIndex, setActiveScreenIndex] = useState<number>(0);
  const [activeLoreTab, setActiveLoreTab] = useState<'resident' | 'architect' | 'minister'>('resident');

  return (
    <div className="md:hidden flex flex-col h-[calc(100dvh-80px)] justify-between overflow-hidden relative">
      {/* Viewport Content Area - single screen without outer page scrolling */}
      <div className="flex-1 overflow-hidden px-3 pt-2 pb-1 flex flex-col">
        <AnimatePresence mode="wait">
          {/* Screen 1: Портал и Суверенитет */}
          {activeScreenIndex === 0 && (
            <motion.div
              key="screen-portal"
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -15 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-3 overflow-y-auto pr-1 max-h-[calc(100dvh-200px)]">
                {/* Hero card */}
                <div className="p-4 rounded-2xl border border-amber-400/40 bg-black/50 backdrop-blur-2xl shadow-xl space-y-3">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-400/30 text-amber-300 text-sm font-semibold">
                    <Globe size={14} className="text-amber-400" />
                    <span>Официальный портал ИИ-Гренландии</span>
                  </div>

                  <h2 className="text-xl font-extrabold text-white leading-snug">
                    {t('hero_welcome')}{' '}
                    <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-transparent">
                      ИИ-Гренландию
                    </span>
                  </h2>

                  <p className="text-sm text-zinc-300 leading-relaxed">
                    Первое цифровое государство экспертов по искусственному интеллекту, разработчиков ИИ-агентов и партнёров по автоматизации.
                  </p>

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate(`${basePath}/immigration`)}
                      className="w-full py-3 px-4 rounded-xl border border-amber-400 bg-gradient-to-r from-amber-400/25 via-yellow-400/20 to-amber-500/15 text-amber-200 text-sm font-bold shadow-[0_0_15px_rgba(231,199,104,0.3)] flex items-center justify-center gap-2"
                    >
                      <Sparkles size={16} />
                      <span>Получить Green Card</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate(`${basePath}/constitution`)}
                      className="w-full py-2.5 px-4 rounded-xl border border-white/15 text-center text-sm font-medium text-white/80 hover:text-white flex items-center justify-center gap-1.5"
                    >
                      <span>Законы и регламенты</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>

                {/* Key Benefits Pills */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-3 rounded-xl border border-white/10 bg-black/40 backdrop-blur-xl space-y-1">
                    <div className="flex items-center gap-1.5 text-amber-300 font-semibold text-sm">
                      <TrendingUp size={15} />
                      <span>25% - 50%</span>
                    </div>
                    <div className="text-sm text-white/80 font-medium">Доход от внедрения</div>
                    <div className="text-sm text-white/60 leading-tight">Партнерам и разработчикам</div>
                  </div>

                  <div className="p-3 rounded-xl border border-white/10 bg-black/40 backdrop-blur-xl space-y-1">
                    <div className="flex items-center gap-1.5 text-amber-300 font-semibold text-sm">
                      <Cpu size={15} />
                      <span>PRO AI</span>
                    </div>
                    <div className="text-sm text-white/80 font-medium">Технологии ИИ</div>
                    <div className="text-sm text-white/60 leading-tight">Агенты и боты под ключ</div>
                  </div>
                </div>
              </div>

              {/* Bottom Next Screen CTA */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setActiveScreenIndex(1)}
                  className="w-full py-3 px-4 rounded-xl border border-amber-400/80 bg-gradient-to-r from-amber-400/20 to-yellow-500/15 text-amber-200 text-sm font-semibold shadow-[0_0_12px_rgba(231,199,104,0.25)] flex items-center justify-center gap-2"
                >
                  <span>Перейти к карте городов</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </motion.div>
          )}

          {/* Screen 2: Интерактивная карта городов */}
          {activeScreenIndex === 1 && (
            <motion.div
              key="screen-map"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-3 overflow-y-auto pr-1 max-h-[calc(100dvh-200px)]">
                <div className="p-3.5 rounded-2xl border border-amber-400/35 bg-black/50 backdrop-blur-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                      <MapIcon size={16} className="text-amber-400" />
                      Карта цифровых городов
                    </span>
                    <span className="text-sm text-white/60">{cities.length} городов</span>
                  </div>

                  {/* Compact map image preview */}
                  <div className="relative w-full h-36 rounded-xl overflow-hidden border border-white/20 bg-black/60">
                    <img
                      src={mapImage}
                      alt="Карта ИИ-Гренландии"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <span className="px-3 py-1 rounded-xl bg-black/80 border border-amber-400/40 text-amber-300 text-sm font-semibold">
                        Выберите город из списка ниже
                      </span>
                    </div>
                  </div>

                  {/* City items list */}
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {cities.map((city) => {
                      const isSelected = selectedCity?.name === city.name;
                      return (
                        <button
                          key={city.id || city.name}
                          type="button"
                          onClick={() => setSelectedCity(city)}
                          className={`w-full p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'border-amber-400 bg-amber-400/25 text-white font-semibold'
                              : 'border-white/10 bg-white/5 text-zinc-300 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Building2 size={16} className="text-amber-400 shrink-0" />
                            <span className="truncate text-sm font-medium">{city.name}</span>
                          </div>
                          {city.link && (
                            <span className="text-sm text-amber-300 shrink-0">Перейти →</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected city detail drawer */}
                {selectedCity && (
                  <div className="p-3.5 rounded-2xl border border-amber-400/60 bg-black/70 backdrop-blur-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-white text-base">{selectedCity.name}</h4>
                      <button
                        type="button"
                        onClick={() => setSelectedCity(null)}
                        className="text-white/60 hover:text-white"
                      >
                        <X size={16} />
                      </button>
                    </div>
                    {selectedCity.description && (
                      <p className="text-sm text-zinc-300 leading-relaxed">
                        {selectedCity.description}
                      </p>
                    )}
                    {selectedCity.link && (
                      <a
                        href={selectedCity.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300 hover:text-amber-200 pt-1"
                      >
                        <span>{selectedCity.linkText || 'Открыть сайт'}</span>
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Navigation buttons */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveScreenIndex(0)}
                  className="px-3.5 py-3 rounded-xl border border-white/20 text-white/70 text-sm font-medium hover:text-white"
                >
                  Назад
                </button>
                <button
                  type="button"
                  onClick={() => setActiveScreenIndex(2)}
                  className="flex-1 py-3 px-4 rounded-xl border border-amber-400/80 bg-gradient-to-r from-amber-400/20 to-yellow-500/15 text-amber-200 text-sm font-semibold shadow-[0_0_12px_rgba(231,199,104,0.25)] flex items-center justify-center gap-2"
                >
                  <span>Далее: иерархия и роли</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </motion.div>
          )}

          {/* Screen 3: Иерархия и клуб */}
          {activeScreenIndex === 2 && (
            <motion.div
              key="screen-hierarchy"
              initial={{ opacity: 0, x: 15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 15 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              <div className="p-4 rounded-2xl border border-amber-400/40 bg-black/50 backdrop-blur-2xl flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-base font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400 bg-clip-text text-transparent">
                    <Mountain size={18} className="text-amber-400" />
                    <span>Иерархия резидентов</span>
                  </div>

                  {/* Role tabs */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'resident', label: 'Резидент', icon: Users },
                      { id: 'architect', label: 'Архитектор', icon: Cpu },
                      { id: 'minister', label: 'Министр', icon: Briefcase }
                    ].map((tab) => {
                      const isSel = activeLoreTab === tab.id;
                      const IconC = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveLoreTab(tab.id as any)}
                          className={`py-2 px-1 rounded-xl border text-sm font-semibold flex items-center justify-center gap-1 transition-all ${
                            isSel
                              ? 'border-amber-400 bg-amber-400/25 text-amber-200'
                              : 'border-white/10 bg-white/5 text-zinc-300'
                          }`}
                        >
                          <IconC size={14} />
                          <span className="truncate">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Role Content details */}
                  <div className="p-3.5 rounded-xl border border-white/10 bg-white/5 space-y-2">
                    {activeLoreTab === 'resident' && (
                      <div className="space-y-1.5">
                        <div className="text-base font-bold text-white">Резидент ИИ-Гренландии</div>
                        <p className="text-sm text-zinc-300 leading-relaxed">
                          Базовый статус. Дает доступ к партнерской программе (до 25% со сметы), закрытому клубу и базе знаний автоматизации.
                        </p>
                      </div>
                    )}
                    {activeLoreTab === 'architect' && (
                      <div className="space-y-1.5">
                        <div className="text-base font-bold text-white">Архитектор систем ИИ</div>
                        <p className="text-sm text-zinc-300 leading-relaxed">
                          Продвинутый уровень. Создание ботов, доступ к API, биржа заказов с долей до 50% от чека проекта.
                        </p>
                      </div>
                    )}
                    {activeLoreTab === 'minister' && (
                      <div className="space-y-1.5">
                        <div className="text-base font-bold text-white">Совет и министры</div>
                        <p className="text-sm text-zinc-300 leading-relaxed">
                          Управление агентами, модерация, законодательство экосистемы и стратегические партнерства.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate(`${basePath}/immigration`)}
                    className="w-full py-3.5 px-4 rounded-xl border border-amber-400 bg-gradient-to-r from-amber-400/30 via-yellow-400/25 to-amber-500/20 text-amber-100 text-sm font-bold shadow-[0_0_20px_rgba(231,199,104,0.35)] flex items-center justify-center gap-2"
                  >
                    <Sparkles size={16} />
                    <span>Оформить Green Card резидента</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveScreenIndex(1)}
                    className="w-full py-2.5 px-4 rounded-xl border border-white/15 text-center text-sm font-medium text-white/80 hover:text-white"
                  >
                    Вернуться к карте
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

export default MobileGreenlandHomeView;
