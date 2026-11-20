import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Send, Loader2, Check, ExternalLink, AlertTriangle, Plus } from 'lucide-react';
import Header from '@/components/Header';
import Rivets from '@/components/Rivets';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import CalculatorTabs from '@/components/CalculatorTabs';
import { FormDataState } from './step3Helpers';

interface Step3CompleteViewProps {
  formData: FormDataState;
  setFormData: React.Dispatch<React.SetStateAction<FormDataState>>;
  submitError: boolean;
  isSubmitting: boolean;
  finalBotCost: number;
  paybackDays: number;
  annualSavings: number;
  handleStartNewCalculation: () => void;
}

export const Step3CompleteView: React.FC<Step3CompleteViewProps> = ({
  formData,
  setFormData,
  submitError,
  isSubmitting,
  finalBotCost,
  paybackDays,
  annualSavings,
  handleStartNewCalculation
}) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center p-4 sm:p-6 md:p-8 bg-transparent">
      <Header onLogoClick={() => navigate('/')} />

      <CalculatorTabs
        currentData={formData}
        currentStep="step3"
        onDataLoaded={(newData) => setFormData((prev) => ({ ...prev, ...newData }))}
      />

      <main className="w-full max-w-4xl flex-grow pt-2">
        <div className="rounded-2xl bg-black/75 backdrop-blur-2xl border border-amber-400/40 p-6 sm:p-10 text-center shadow-2xl relative">
          <Rivets />
          <RealisticSmokeBackdrop speed="fast" opacity={0.5} className="-top-6 -left-10 w-[calc(100%+80px)] h-[120px]" />

          {submitError ? (
            <div className="space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-amber-400/20 border border-amber-400/40 flex items-center justify-center">
                <AlertTriangle className="w-8 h-8 text-amber-300" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-white">Ошибка отправки расчёта</h3>
              <p className="text-sm sm:text-base text-zinc-300 max-w-md mx-auto">
                Не удалось передать данные автоматически. Вы можете продублировать заявку через форму:
              </p>
              <a
                href="https://docs.google.com/forms/d/e/1FAIpQLSdSARiTa4zYB-sYseymb3Q0C1Y_dBh8oDLavON_2mTu8o574w/viewform"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-amber-300 hover:text-amber-200 underline text-sm sm:text-base font-medium"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Открыть форму</span>
              </a>
            </div>
          ) : isSubmitting ? (
            <div className="py-12 space-y-4">
              <Loader2 className="w-12 h-12 animate-spin text-amber-400 mx-auto" />
              <h3 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                Формируем персональное коммерческое предложение...
              </h3>
              <p className="text-sm sm:text-base text-zinc-400">Пожалуйста, подождите несколько секунд</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="w-16 h-16 mx-auto rounded-full bg-amber-400/20 border border-amber-400/50 flex items-center justify-center shadow-[0_0_20px_rgba(231,199,104,0.4)]">
                <Check className="w-8 h-8 text-amber-400" />
              </div>

              <div>
                <h3 className="text-2xl sm:text-3xl font-extrabold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                  Смета и ТЗ успешно сформированы!
                </h3>
                <p className="text-sm sm:text-base text-zinc-300 mt-2 max-w-lg mx-auto">
                  Итоговая смета на разработку ИИ-приложения (React + BD ProTalk) и проект технического решения высланы в Telegram бот.
                </p>
              </div>

              <div className="p-5 sm:p-6 rounded-2xl bg-black/60 border border-amber-400/30 max-w-xl mx-auto space-y-4 text-left relative">
                <Rivets />
                <div className="text-sm sm:text-base font-bold text-amber-200 border-b border-amber-400/20 pb-2 flex items-center justify-between">
                  <span>Итоги сметы для компании «{formData.company || 'Проект'}»</span>
                  <span className="text-amber-300 font-mono">{formData.city || 'РФ'}</span>
                </div>

                <div className="grid grid-cols-2 gap-3.5 text-sm sm:text-base">
                  <div>
                    <span className="text-zinc-400">Стоимость разработки:</span>
                    <div className="font-bold text-base sm:text-lg text-amber-300 font-mono">
                      {finalBotCost.toLocaleString('ru-RU')} ₽
                    </div>
                  </div>
                  <div>
                    <span className="text-zinc-400">Срок окупаемости:</span>
                    <div className="font-bold text-base sm:text-lg text-amber-200 font-mono">
                      ~{paybackDays} дней
                    </div>
                  </div>
                  <div>
                    <span className="text-zinc-400">Годовая экономия ФОТ:</span>
                    <div className="font-bold text-base sm:text-lg text-white font-mono">
                      {annualSavings.toLocaleString('ru-RU')} ₽ / год
                    </div>
                  </div>
                  <div>
                    <span className="text-zinc-400">Назначенный эксперт:</span>
                    <div className="font-bold text-base text-amber-200 truncate">
                      {formData.selectedExpert}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 text-sm text-zinc-300">
                  <span className="text-amber-300 font-medium">Стек разработки:</span> React 18 + защищенная база данных BD ProTalk (PostgreSQL) + Telegram Bot API + AI Core.
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
                <a
                  href="https://t.me/SAV_AIbot"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold bg-gradient-to-r from-amber-400/30 via-yellow-400/40 to-amber-500/30 hover:from-amber-400/40 hover:to-amber-500/50 text-amber-200 border border-amber-400/50 shadow-[0_0_20px_rgba(231,199,104,0.35)] backdrop-blur-md hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer"
                >
                  <Send className="w-5 h-5" />
                  <span>Перейти в Telegram бот</span>
                </a>

                <button
                  type="button"
                  onClick={handleStartNewCalculation}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-400/20 via-yellow-400/20 to-amber-500/15 hover:from-amber-400/30 hover:to-amber-500/25 text-amber-200 border border-amber-400/40 hover:border-amber-400/70 transition-all text-sm sm:text-base font-medium flex items-center justify-center gap-2 cursor-pointer backdrop-blur-md shadow-[0_0_15px_rgba(231,199,104,0.2)]"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  <span>Новый расчет</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-gradient-to-r from-white/5 to-white/10 hover:from-white/10 hover:to-white/15 text-zinc-300 hover:text-white border border-white/15 transition-all text-sm sm:text-base font-medium cursor-pointer backdrop-blur-md"
                >
                  На главную страницу
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
