import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Send,
  Tag,
  Loader2,
  Calculator,
  TrendingUp,
  Clock,
  Building2,
  Users,
  Cpu,
  Layers,
  CheckCircle2,
  Download,
  ShieldCheck,
  Phone,
  User,
  Plus
} from 'lucide-react';
import Rivets from '@/components/Rivets';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import { Expert } from '@/components/ExpertCard';
import { CONTACT_TYPES } from '@/constants/contactTypes';
import { FormDataState } from './step3Helpers';

interface Step3EstimatePanelProps {
  formData: FormDataState;
  setFormData: React.Dispatch<React.SetStateAction<FormDataState>>;
  experts: Expert[];
  setSelectedExpertModal: (expert: Expert | null) => void;
  roi: {
    employees: number;
    currentMonthlyFot: number;
    currentAnnualFot: number;
    baseDevCost: number;
    hasPromo: boolean;
    promoDiscount: number;
    finalBotCost: number;
    isMaintenanceActive: boolean;
    monthlyMaintenanceCost: number;
    annualMaintenanceCost: number;
    integrationServiceMonthly: number;
    monthlyTokensTotal: number;
    monthlySoftCost: number;
    annualSoftCost: number;
    monthlyHumanSupport: number;
    monthlyNetBenefit: number;
    paybackMonths: number;
    paybackDays: number;
    annualSavingsYear1: number;
    annualSavingsSubsequent: number;
  };
  isDownloadingPdf: boolean;
  isSubmitting: boolean;
  handleDownloadPdfAndNotify: () => void;
  handleSubmitCalculation: () => void;
  handleStartNewCalculation: () => void;
}

export const Step3EstimatePanel: React.FC<Step3EstimatePanelProps> = ({
  formData,
  setFormData,
  experts,
  setSelectedExpertModal,
  roi,
  isDownloadingPdf,
  isSubmitting,
  handleDownloadPdfAndNotify,
  handleSubmitCalculation,
  handleStartNewCalculation
}) => {
  const navigate = useNavigate();

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start">
        <div className="lg:col-span-7 rounded-2xl bg-transparent backdrop-blur-2xl border border-amber-400/35 p-5 sm:p-7 shadow-2xl relative space-y-6 overflow-hidden">
          <RealisticSmokeBackdrop speed="normal" opacity={0.4} className="-top-4 -left-4 w-[calc(100%+32px)] h-[80px]" />
          <Rivets />
          <div className="relative z-10">
            <h3 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-amber-100 via-yellow-200 to-amber-300 bg-clip-text text-transparent flex items-center gap-2">
              <Calculator className="w-5 h-5 text-amber-400" />
              <span>2. Смета, финансовый расчёт и окупаемость</span>
            </h3>
            <p className="text-sm text-zinc-300 mt-1">
              Сравнение текущих расходов на фонд оплаты труда ({roi.employees} чел.) с внедрением автономного ИИ-приложения
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="liquid-bubble-plate p-4 rounded-xl space-y-1.5 relative overflow-hidden">
              <Rivets />
              <span className="liquid-bubble-glare" />
              <div className="relative z-10">
                <div className="flex items-center justify-between text-sm text-zinc-400">
                  <span>1. Разработка приложения</span>
                  {roi.hasPromo && (
                    <span className="liquid-bubble-secondary text-sm text-amber-300 px-2.5 py-0.5 rounded font-mono border border-amber-400/40">
                      Скидка 5%
                    </span>
                  )}
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-amber-300 font-mono mt-1">
                  {roi.finalBotCost.toLocaleString('ru-RU')} ₽
                </div>
                <div className="text-sm text-zinc-400 mt-1">
                  {roi.hasPromo ? (
                    <span>Базовая: {roi.baseDevCost.toLocaleString('ru-RU')} ₽ (скидка {roi.promoDiscount.toLocaleString('ru-RU')} ₽)</span>
                  ) : (
                    <span>Разовая инвестиция под ключ (React + PostgreSQL BD ProTalk)</span>
                  )}
                </div>
              </div>
            </div>

            <div className="liquid-bubble-plate p-4 rounded-xl space-y-1.5 relative overflow-hidden">
              <Rivets />
              <span className="liquid-bubble-glare" />
              <div className="relative z-10">
                <div className="flex items-center justify-between text-sm text-zinc-400">
                  <span>2. Софт и токены нейросети</span>
                  <Cpu className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-amber-200 font-mono mt-1">
                  {roi.monthlySoftCost.toLocaleString('ru-RU')} ₽ / мес
                </div>
                <div className="text-sm text-zinc-400 mt-1">
                  Сервис {roi.integrationServiceMonthly.toLocaleString('ru-RU')} ₽ + токены ~{roi.monthlyTokensTotal.toLocaleString('ru-RU')} ₽ ({roi.annualSoftCost.toLocaleString('ru-RU')} ₽ / год)
                </div>
              </div>
            </div>

            <div className="liquid-bubble-plate p-4 rounded-xl space-y-1.5 relative overflow-hidden">
              <Rivets />
              <span className="liquid-bubble-glare" />
              <div className="relative z-10">
                <div className="flex items-center justify-between text-sm text-zinc-400">
                  <span>3. Сопровождение (10%)</span>
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono mt-1">
                  {roi.monthlyMaintenanceCost.toLocaleString('ru-RU')} ₽ / мес
                </div>
                <div className="text-sm text-zinc-400 mt-1">
                  {roi.isMaintenanceActive ? (
                    <span>10% от стоимости разработки ({roi.annualMaintenanceCost.toLocaleString('ru-RU')} ₽ / год)</span>
                  ) : (
                    <span>Техподдержка не выбрана (0 ₽)</span>
                  )}
                </div>
              </div>
            </div>

            <div className="liquid-bubble-plate p-4 rounded-xl space-y-1.5 relative overflow-hidden">
              <Rivets />
              <span className="liquid-bubble-glare" />
              <div className="relative z-10">
                <div className="flex items-center justify-between text-sm text-zinc-400">
                  <span>4. Оператор + ИИ (80% задач)</span>
                  <Users className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-amber-100 font-mono mt-1">
                  1 оператор
                </div>
                <div className="text-sm text-zinc-400 mt-1">
                  1 оператор + ИИ заменяют {roi.employees} сотрудников (ЗП: {roi.monthlyHumanSupport.toLocaleString('ru-RU')} ₽/мес)
                </div>
              </div>
            </div>

            <div className="liquid-bubble-plate p-4 rounded-xl space-y-1.5 relative overflow-hidden">
              <Rivets />
              <span className="liquid-bubble-glare" />
              <div className="relative z-10">
                <div className="flex items-center justify-between text-sm text-zinc-400">
                  <span>5. Срок окупаемости</span>
                  <Clock className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-amber-200 font-mono mt-1">
                  ~{roi.paybackDays} дней
                </div>
                <div className="text-sm text-zinc-400 mt-1">
                  ~{roi.paybackMonths} мес. за счёт чистой экономии {roi.monthlyNetBenefit.toLocaleString('ru-RU')} ₽ / мес
                </div>
              </div>
            </div>

            <div className="liquid-bubble-plate p-4 rounded-xl space-y-1.5 relative overflow-hidden border-amber-400/50 shadow-[0_0_20px_rgba(245,158,11,0.2)]">
              <Rivets />
              <span className="liquid-bubble-glare" />
              <div className="relative z-10">
                <div className="flex items-center justify-between text-sm text-amber-300 font-medium">
                  <span>6. Чистая экономия</span>
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-white font-mono mt-1">
                  {roi.annualSavingsYear1.toLocaleString('ru-RU')} ₽
                </div>
                <div className="text-sm text-amber-200/90 mt-1">
                  1-й год: {roi.annualSavingsYear1.toLocaleString('ru-RU')} ₽, со 2-го: {roi.annualSavingsSubsequent.toLocaleString('ru-RU')} ₽ / год
                </div>
              </div>
            </div>
          </div>

          <div className="liquid-bubble-plate p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm relative overflow-hidden">
            <Rivets />
            <span className="liquid-bubble-glare" />
            <div className="relative z-10">
              <span className="text-zinc-400">Текущий годовой ФОТ отдела ({roi.employees} чел.):</span>
              <div className="text-lg font-bold text-zinc-100 font-mono">
                {roi.currentAnnualFot.toLocaleString('ru-RU')} ₽ / год
              </div>
            </div>
            <div className="relative z-10 text-left sm:text-right">
              <span className="text-zinc-400">Ежемесячный ФОТ до автоматизации:</span>
              <div className="text-base font-semibold text-amber-300 font-mono">
                {roi.currentMonthlyFot.toLocaleString('ru-RU')} ₽ / мес
              </div>
            </div>
          </div>

          <div className="liquid-bubble-plate p-5 rounded-xl space-y-3 text-sm relative overflow-hidden">
            <Rivets />
            <span className="liquid-bubble-glare" />
            <div className="relative z-10 font-bold text-amber-200 flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Что входит в поставку ИИ-приложения:</span>
            </div>
            <ul className="relative z-10 space-y-2 text-zinc-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Индивидуальный веб-интерфейс на React 18 в стиле Liquid Glass Apple (ПК + Мобильная версия).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Защищенная облачная база данных BD ProTalk (PostgreSQL) с авто-сохранением состояния и устойчивостью к перезагрузкам.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Ровно <b>{roi.employees} автономных модулей</b>, закрывающих 80% обязанностей {roi.employees} сотрудников подразделения.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Эффективная связка: 1 штатный оператор + ИИ-приложение с производительностью целого отдела.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Подключение сервиса нейросетей (2 900 ₽/мес) и предварительный пакет рабочих токенов.</span>
              </li>
              {roi.isMaintenanceActive && (
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>Ежемесячное техническое сопровождение и дообучение моделей: <b>{roi.monthlyMaintenanceCost.toLocaleString('ru-RU')} ₽ / мес</b>.</span>
                </li>
              )}
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Персональный аудит и кураторство внедрения от эксперта: <b>{formData.selectedExpert}</b>.</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-transparent backdrop-blur-2xl border border-amber-400/35 p-5 sm:p-6 shadow-2xl relative space-y-5 overflow-hidden">
          <RealisticSmokeBackdrop speed="normal" opacity={0.4} className="-top-4 -left-4 w-[calc(100%+32px)] h-[80px]" />
          <Rivets />
          <div className="relative z-10">
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-amber-400" />
              <span className="bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">Параметры и утверждение</span>
            </h3>
            <p className="text-sm text-zinc-300 mt-0.5">Сводные данные проекта</p>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="liquid-bubble-plate p-3 rounded-xl relative overflow-hidden flex justify-between">
              <span className="liquid-bubble-glare" />
              <span className="text-zinc-400 relative z-10">Компания:</span>
              <span className="font-bold text-white relative z-10">{formData.company || '—'}</span>
            </div>
            <div className="liquid-bubble-plate p-3 rounded-xl relative overflow-hidden flex justify-between">
              <span className="liquid-bubble-glare" />
              <span className="text-zinc-400 relative z-10">Город присутствия:</span>
              <span className="font-medium text-amber-200 relative z-10">{formData.city || '—'}</span>
            </div>
            <div className="liquid-bubble-plate p-3 rounded-xl relative overflow-hidden flex justify-between">
              <span className="liquid-bubble-glare" />
              <span className="text-zinc-400 relative z-10">Подразделение:</span>
              <span className="font-bold text-white relative z-10">{formData.department}</span>
            </div>
            <div className="liquid-bubble-plate p-3 rounded-xl relative overflow-hidden flex justify-between">
              <span className="liquid-bubble-glare" />
              <span className="text-zinc-400 relative z-10">Заменяемых сотрудников:</span>
              <span className="font-bold text-amber-300 font-mono relative z-10">{roi.employees} чел.</span>
            </div>
            <div className="liquid-bubble-plate p-3 rounded-xl relative overflow-hidden flex items-center justify-between gap-2">
              <span className="liquid-bubble-glare" />
              <span className="text-zinc-400 relative z-10">Куратор проекта:</span>
              <div className="flex items-center gap-2 relative z-10">
                <span className="font-medium text-amber-200 truncate max-w-[170px]">{formData.selectedExpert}</span>
                <button
                  type="button"
                  onClick={() => {
                    const found = experts.find(
                      (e) =>
                        String(e.id) === String(formData.selectedExpertId) ||
                        (formData.selectedExpert &&
                          (formData.selectedExpert.includes(e.pseudonym) ||
                            e.pseudonym.includes(formData.selectedExpert)))
                    );
                    if (found) {
                      setSelectedExpertModal(found);
                    } else if (experts.length > 0) {
                      setSelectedExpertModal(experts[0]);
                    }
                  }}
                  className="liquid-bubble-secondary relative overflow-hidden px-2.5 py-1 rounded-lg text-sm text-amber-200 transition-all cursor-pointer shadow-[0_0_8px_rgba(231,199,104,0.2)] hover:scale-105 active:scale-95"
                >
                  <span className="liquid-bubble-glare" />
                  <span className="relative z-10">Подробнее</span>
                </button>
              </div>
            </div>

            <div className="liquid-bubble-plate p-4 sm:p-5 rounded-2xl space-y-4 relative overflow-hidden">
              <Rivets />
              <span className="liquid-bubble-glare" />
              <div className="space-y-1.5 relative z-10">
                <label className="text-sm font-medium text-amber-200/90 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-amber-400" />
                  <span>ФИО контактного лица</span>
                </label>
                <input
                  type="text"
                  value={formData.fullName || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData((prev) => {
                      const updated = { ...prev, fullName: val };
                      sessionStorage.setItem('sav-calculator-data', JSON.stringify(updated));
                      localStorage.setItem('sav_calculator_data', JSON.stringify(updated));
                      localStorage.setItem('sav_user_name', val);
                      return updated;
                    });
                  }}
                  placeholder="Например: Иван Васильев"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/20 focus:border-amber-300 text-white font-sans text-sm focus:outline-none focus:ring-1 focus:ring-amber-300 transition-all placeholder:text-zinc-500"
                />
              </div>

              <div className="space-y-2 relative z-10">
                <label className="text-sm font-medium text-amber-200/90 flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-amber-400" />
                  <span>Контакт для связи:</span>
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CONTACT_TYPES.map((ct) => {
                    const Icon = ct.icon;
                    const isSelected = formData.contactType === ct.id;
                    return (
                      <button
                        key={ct.id}
                        type="button"
                        onClick={() => {
                          setFormData((prev) => {
                            const updated = { ...prev, contactType: ct.id };
                            sessionStorage.setItem('sav-calculator-data', JSON.stringify(updated));
                            localStorage.setItem('sav_calculator_data', JSON.stringify(updated));
                            return updated;
                          });
                        }}
                        className={`p-2.5 rounded-xl relative overflow-hidden flex items-center justify-center gap-1.5 text-sm font-medium transition-all cursor-pointer hover:scale-[1.02] active:scale-95 ${
                          isSelected
                            ? 'liquid-bubble-gold text-amber-950 font-bold shadow-[0_0_12px_rgba(231,199,104,0.4)]'
                            : 'liquid-bubble-secondary text-zinc-300 hover:text-white'
                        }`}
                      >
                        <span className="liquid-bubble-glare" />
                        <Icon className={`w-4 h-4 relative z-10 ${isSelected ? 'text-amber-950' : 'text-amber-400'}`} />
                        <span className="relative z-10">{ct.label}</span>
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={formData.contactValue || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData((prev) => {
                      const updated = { ...prev, contactValue: val };
                      sessionStorage.setItem('sav-calculator-data', JSON.stringify(updated));
                      localStorage.setItem('sav_calculator_data', JSON.stringify(updated));
                      localStorage.setItem('sav_contact_value', val);
                      return updated;
                    });
                  }}
                  placeholder={(CONTACT_TYPES.find((c) => c.id === formData.contactType) || CONTACT_TYPES[0]).placeholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/20 focus:border-amber-300 text-white placeholder:text-zinc-500 text-sm font-mono outline-none focus:ring-1 focus:ring-amber-300 transition-all"
                />
                <p className="text-sm text-zinc-400">
                  Куратор проекта свяжется с вами для согласования аудита и деталей разработки
                </p>
              </div>
            </div>
          </div>

          {formData.promoCode && (
            <div className="liquid-bubble-plate p-3.5 rounded-xl border border-amber-400/50 flex items-center justify-between text-sm relative overflow-hidden">
              <Rivets />
              <span className="liquid-bubble-glare" />
              <div className="relative z-10 flex items-center gap-2">
                <Tag className="w-4 h-4 text-amber-300" />
                <span className="text-amber-200 font-medium">Промокод активирован:</span>
              </div>
              <span className="relative z-10 font-mono font-bold text-amber-300">{formData.promoCode} (-5%)</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleDownloadPdfAndNotify}
            disabled={isDownloadingPdf}
            className="liquid-bubble-secondary relative overflow-hidden w-full py-3.5 px-5 rounded-xl font-bold text-sm text-amber-200 shadow-[0_0_15px_rgba(231,199,104,0.3)] hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="liquid-bubble-glare" />
            {isDownloadingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-amber-300 relative z-10" />
                <span className="relative z-10">Формирование PDF сметы...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4 text-amber-400 relative z-10" />
                <span className="relative z-10">Скачать смету и ТЗ в PDF</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSubmitCalculation}
            disabled={isSubmitting}
            className="liquid-bubble-gold relative overflow-hidden w-full py-4 px-6 rounded-xl font-bold text-base text-amber-950 shadow-[0_0_25px_rgba(231,199,104,0.45)] hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="liquid-bubble-glare" />
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-amber-950 relative z-10" />
                <span className="relative z-10">Отправляем смету...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5 text-amber-950 relative z-10" />
                <span className="relative z-10">Утвердить и отправить смету</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-amber-400/20">
        <button
          type="button"
          onClick={() => navigate('/calculator/step2')}
          className="liquid-bubble-secondary relative overflow-hidden w-full sm:w-auto px-6 py-3 rounded-xl text-zinc-200 hover:text-white transition-all text-sm font-medium flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-95 shadow-[0_0_10px_rgba(0,0,0,0.3)]"
        >
          <span className="liquid-bubble-glare" />
          <ChevronLeft className="w-4 h-4 text-amber-400 relative z-10" />
          <span className="relative z-10">Назад к выбору эксперта</span>
        </button>

        <button
          type="button"
          onClick={handleStartNewCalculation}
          className="liquid-bubble-secondary relative overflow-hidden w-full sm:w-auto px-6 py-3 rounded-xl text-amber-200 border-amber-400/40 hover:border-amber-400/70 transition-all text-sm font-medium flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(231,199,104,0.2)] hover:scale-[1.02] active:scale-95"
        >
          <span className="liquid-bubble-glare" />
          <Plus className="w-4 h-4 text-amber-400 relative z-10" />
          <span className="relative z-10">Новый расчет</span>
        </button>

        <button
          type="button"
          onClick={handleSubmitCalculation}
          disabled={isSubmitting}
          className="liquid-bubble-gold relative overflow-hidden w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer text-amber-950 shadow-[0_0_24px_rgba(231,199,104,0.45)] hover:scale-[1.02] active:scale-95"
        >
          <span className="liquid-bubble-glare" />
          {isSubmitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin text-amber-950 relative z-10" />
              <span className="relative z-10">Отправка расчёта...</span>
            </>
          ) : (
            <>
              <Send className="w-5 h-5 text-amber-950 relative z-10" />
              <span className="relative z-10">Утвердить ТЗ и получить смету</span>
            </>
          )}
        </button>
      </div>
    </>
  );
};
