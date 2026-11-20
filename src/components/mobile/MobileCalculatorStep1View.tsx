import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  Users,
  Banknote,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  MapPin,
  TrendingUp,
  Bot,
  Loader2,
  MessageSquareText
} from 'lucide-react';
import MobileScreenSwitcher, { MobileScreenItem } from './MobileScreenSwitcher';
import { CitySearchSelect } from '@/components/CitySearchSelect';

interface CityItem {
  id: string;
  name: string;
  avg_salary: number | null;
}

interface MobileCalculatorStep1ViewProps {
  formData: any;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  citiesData: CityItem[];
  citiesLoading: boolean;
  onCitySelect: (cityName: string, avgSalary: number | null) => void;
  onDepartmentSelect: (deptValue: string) => void;
  onProcessVoiceWithAI: (text: string) => void;
  onGenerateDetailedTz: () => void;
  isAiProcessing: boolean;
  onNext: () => void;
  departments: Array<{
    value: string;
    label: string;
    icon: string;
    coeff: number;
    description: string;
  }>;
  salaryPresets: number[];
}

const SCREENS: MobileScreenItem[] = [
  { id: 'city_dept', label: 'Отдел', icon: <Building2 size={15} /> },
  { id: 'staff_salary', label: 'Штат и ФОТ', icon: <Users size={15} /> },
  { id: 'summary', label: 'Итог', icon: <Sparkles size={15} /> }
];

export const MobileCalculatorStep1View: React.FC<MobileCalculatorStep1ViewProps> = ({
  formData,
  setFormData,
  citiesData,
  citiesLoading,
  onCitySelect,
  onDepartmentSelect,
  onProcessVoiceWithAI,
  onGenerateDetailedTz,
  isAiProcessing,
  onNext,
  departments,
  salaryPresets
}) => {
  const [activeScreenIndex, setActiveScreenIndex] = useState<number>(0);

  const empCount = Math.max(1, parseInt(formData.employeeCount, 10) || 2);
  const avgSal = parseInt(String(formData.averageSalary || '65000').replace(/\s+/g, ''), 10) || 65000;
  const currentDept =
    departments.find((d) => d.value.toLowerCase() === String(formData.department || '').toLowerCase()) ||
    departments[0];

  const monthlyFot = Math.round(empCount * avgSal * 1.43);
  const annualFot = monthlyFot * 12;
  const estimatedSavings = Math.round(annualFot * 0.65 * (currentDept?.coeff || 1.0));

  return (
    <div className="md:hidden flex flex-col h-[calc(100dvh-80px)] justify-between overflow-hidden relative">
      <div className="flex-1 overflow-hidden px-3 pt-2 pb-1 flex flex-col">
        <AnimatePresence mode="wait">
          {activeScreenIndex === 0 && (
            <motion.div
              key="screen-city-dept"
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -15 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-3 overflow-y-auto pr-1 max-h-[calc(100dvh-200px)]">
                <div className="p-3 rounded-2xl liquid-bubble-plate border border-amber-400/35 space-y-2.5">
                  <div className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Описание бизнеса и ТЗ:</span>
                  </div>
                  <textarea
                    rows={3}
                    value={formData.functionality || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((prev: any) => ({ ...prev, functionality: val }));
                      sessionStorage.setItem('sav-calculator-tz', val);
                      sessionStorage.setItem('sav-calculator-dictation', val);
                      localStorage.setItem('sav_calculator_tz', val);
                      localStorage.setItem('sav_calculator_tz_updated_at', String(Date.now()));
                    }}
                    placeholder="Опишите задачи автоматизации, город, отдел и число сотрудников..."
                    className="w-full p-2.5 rounded-xl border border-white/20 bg-black/60 text-white placeholder-white/40 text-sm focus:outline-none focus:border-amber-400 leading-relaxed"
                  />
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onProcessVoiceWithAI(formData.functionality || '')}
                      disabled={isAiProcessing || !String(formData.functionality || '').trim()}
                      className="w-full py-2.5 px-3 rounded-xl liquid-bubble-gold text-amber-950 font-bold text-sm border border-amber-400/50 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {isAiProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
                      <span>🤖 ИИ-заполнение калькулятора</span>
                    </button>
                    <button
                      type="button"
                      onClick={onGenerateDetailedTz}
                      disabled={isAiProcessing}
                      className="w-full py-2 px-3 rounded-xl liquid-bubble-secondary text-amber-200 font-semibold text-sm border border-amber-400/35 flex items-center justify-center gap-2"
                    >
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>✨ ИИ: Составить подробное ТЗ</span>
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-2xl border border-white/15 bg-black/40 backdrop-blur-xl">
                  <div className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Город локации бизнеса:</span>
                  </div>
                  <div className="mt-2">
                    <CitySearchSelect
                      cities={Array.isArray(citiesData) ? citiesData : []}
                      value={formData.city || ''}
                      onChange={onCitySelect}
                      isLoading={citiesLoading}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl border border-amber-400/35 bg-black/40 backdrop-blur-xl space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Отдел для автоматизации:</span>
                    </div>
                    <span className="text-sm text-amber-300 font-mono">
                      {currentDept.label}
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {departments.map((dept) => {
                      const isSelected =
                        String(formData.department || '').toLowerCase() === dept.value.toLowerCase();
                      return (
                        <button
                          key={dept.value}
                          type="button"
                          onClick={() => onDepartmentSelect(dept.value)}
                          className={`w-full p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2.5 ${
                            isSelected
                              ? 'liquid-bubble-gold border-amber-400 text-amber-950 font-semibold shadow-[0_0_12px_rgba(231,199,104,0.3)]'
                              : 'liquid-bubble-secondary border-white/10 text-zinc-200 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-base shrink-0">{dept.icon}</span>
                            <span className="truncate text-sm">{dept.label}</span>
                          </div>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-amber-950 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 rounded-2xl border border-white/15 bg-black/40 backdrop-blur-xl space-y-1.5">
                  <div className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                    <MessageSquareText className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Комментарий или задачи автоматизации:</span>
                  </div>
                  <textarea
                    rows={2}
                    value={formData.comment || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((prev: any) => ({ ...prev, comment: val }));
                      sessionStorage.setItem('sav-calculator-comment', val);
                    }}
                    placeholder="Пожелания или текущие сложности отдела..."
                    className="w-full p-2.5 rounded-xl border border-white/20 bg-black/60 text-white placeholder-white/40 text-sm focus:outline-none focus:border-amber-400 leading-relaxed"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setActiveScreenIndex(1)}
                  className="w-full py-3 px-4 rounded-xl liquid-bubble-gold border border-amber-400/80 text-amber-950 text-sm font-semibold shadow-[0_0_15px_rgba(231,199,104,0.3)] flex items-center justify-center gap-2"
                >
                  <span>Далее: штат и зарплаты</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {activeScreenIndex === 1 && (
            <motion.div
              key="screen-staff-salary"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-3 overflow-y-auto pr-1 max-h-[calc(100dvh-200px)]">
                <div className="p-3.5 rounded-2xl border border-white/15 bg-black/40 backdrop-blur-xl space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                      <Users className="w-4 h-4 text-amber-400" />
                      <span>Количество сотрудников:</span>
                    </span>
                    <span className="text-base font-bold text-white font-mono">
                      {empCount} чел.
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {['2', '3', '5', '7', '10'].map((cnt) => {
                      const isSel = String(empCount) === cnt;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setFormData((prev: any) => ({ ...prev, employeeCount: cnt }))}
                          className={`py-2 rounded-xl border text-sm font-semibold transition-all ${
                            isSel
                              ? 'liquid-bubble-gold border-amber-400 text-amber-950'
                              : 'liquid-bubble-secondary border-white/10 text-zinc-300 hover:border-white/20'
                          }`}
                        >
                          {cnt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl border border-white/15 bg-black/40 backdrop-blur-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                      <Banknote className="w-4 h-4 text-amber-400" />
                      <span>Средняя зарплата:</span>
                    </span>
                    <span className="text-base font-bold text-white font-mono">
                      {avgSal.toLocaleString('ru-RU')} ₽
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {salaryPresets.map((preset) => {
                      const isSel = avgSal === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setFormData((prev: any) => ({ ...prev, averageSalary: preset.toString() }))}
                          className={`py-2 px-1 rounded-xl border text-sm font-semibold transition-all text-center ${
                            isSel
                              ? 'liquid-bubble-gold border-amber-400 text-amber-950'
                              : 'liquid-bubble-secondary border-white/10 text-zinc-300 hover:border-white/20'
                          }`}
                        >
                          {(preset / 1000).toFixed(0)} тыс. ₽
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 rounded-2xl border border-amber-400/30 bg-black/50 backdrop-blur-xl flex items-center justify-between gap-2 text-sm">
                  <span className="text-zinc-300">Текущий ФОТ отдела в месяц:</span>
                  <span className="font-bold text-amber-200 font-mono text-base">
                    {monthlyFot.toLocaleString('ru-RU')} ₽
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveScreenIndex(0)}
                  className="px-3.5 py-3 rounded-xl liquid-bubble-secondary border border-white/20 text-white/80 text-sm font-medium hover:text-white"
                >
                  Назад
                </button>
                <button
                  type="button"
                  onClick={() => setActiveScreenIndex(2)}
                  className="flex-1 py-3 px-4 rounded-xl liquid-bubble-gold border border-amber-400/80 text-amber-950 text-sm font-semibold shadow-[0_0_15px_rgba(231,199,104,0.3)] flex items-center justify-center gap-2"
                >
                  <span>Далее: расчет экономии</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {activeScreenIndex === 2 && (
            <motion.div
              key="screen-summary"
              initial={{ opacity: 0, x: 15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 15 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              <div className="p-4 rounded-2xl border border-amber-400/40 bg-black/50 backdrop-blur-2xl flex-1 flex flex-col justify-between space-y-3 overflow-y-auto">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-base font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400 bg-clip-text text-transparent">
                    <TrendingUp className="w-5 h-5 text-amber-400" />
                    <span>Сводка окупаемости внедрения</span>
                  </div>

                  <div className="p-3 rounded-xl border border-white/10 bg-white/5 space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="text-zinc-300">Город:</span>
                      <span className="font-semibold text-white">{formData.city || 'Москва'}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="text-zinc-300">Отдел:</span>
                      <span className="font-semibold text-white">{currentDept.label}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="text-zinc-300">Сотрудников:</span>
                      <span className="font-semibold text-white">{empCount} чел.</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 text-sm border-t border-white/10 pt-1.5">
                      <span className="text-zinc-300">Годовые расходы ФОТ:</span>
                      <span className="font-bold text-white font-mono">{annualFot.toLocaleString('ru-RU')} ₽</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 text-sm border-t border-amber-400/30 pt-1.5">
                      <span className="text-amber-300 font-semibold">Прогноз экономии:</span>
                      <span className="font-bold text-amber-300 font-mono text-base">
                        до {estimatedSavings.toLocaleString('ru-RU')} ₽ / год
                      </span>
                    </div>
                  </div>

                  <p className="text-sm text-zinc-300 leading-relaxed">
                    ИИ-ассистент освободит от 60% до 80% рутинного времени, исключит человеческий фактор и позволит масштабировать продажи 24/7.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={onNext}
                    className="w-full py-3.5 px-4 rounded-xl liquid-bubble-gold border border-amber-400 text-amber-950 text-sm font-bold shadow-[0_0_20px_rgba(231,199,104,0.35)] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Перейти к детальному расчету</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveScreenIndex(1)}
                    className="w-full py-2.5 px-4 rounded-xl liquid-bubble-secondary border border-white/15 text-center text-sm font-medium text-white/80 hover:text-white"
                  >
                    Вернуться к настройкам ФОТ
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <MobileScreenSwitcher
        screens={SCREENS}
        activeIndex={activeScreenIndex}
        onSelect={setActiveScreenIndex}
      />
    </div>
  );
};

export default MobileCalculatorStep1View;
