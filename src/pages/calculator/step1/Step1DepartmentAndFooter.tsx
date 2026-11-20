import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Wrench, Check, Calculator } from 'lucide-react';
import Rivets from '@/components/Rivets';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import { DEPARTMENTS, Step1FormData } from './step1Constants';

interface Step1DepartmentAndFooterProps {
  formData: Step1FormData;
  setFormData: React.Dispatch<React.SetStateAction<Step1FormData>>;
  handleDepartmentSelect: (deptValue: string) => void;
  updateLead: (patch: Record<string, any>) => void;
  canProceed: boolean;
  previouslySelectedExpert: any;
  handleNext: () => void;
}

export const Step1DepartmentAndFooter: React.FC<Step1DepartmentAndFooterProps> = ({
  formData,
  setFormData,
  handleDepartmentSelect,
  updateLead,
  canProceed,
  previouslySelectedExpert,
  handleNext
}) => {
  const navigate = useNavigate();

  return (
    <>
      <div className="mt-6 rounded-2xl liquid-bubble-plate border border-amber-400/35 p-5 sm:p-6 shadow-2xl relative space-y-4 overflow-hidden">
        <span className="liquid-bubble-glare" />
        <RealisticSmokeBackdrop speed="normal" opacity={0.4} className="-top-4 -left-4 w-[calc(100%+32px)] h-[80px]" />
        <Rivets />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-400/20 pb-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <span className="bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                Выбор автоматизируемого подразделения компании
              </span>
            </h3>
            <p className="text-sm text-zinc-300 mt-0.5">
              Выберите отдел, задачи которого полностью заменит создаваемое ИИ-приложение
            </p>
          </div>
          <span className="liquid-bubble-secondary relative overflow-hidden text-sm font-mono text-amber-300 px-3 py-1 rounded-full border border-amber-400/30 shrink-0 shadow-sm">
            <span className="liquid-bubble-glare" />
            <span className="relative z-10">8 профилей отделов</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 relative z-10">
          {DEPARTMENTS.map((dept) => {
            const isSelected = formData.department === dept.value;
            return (
              <button
                key={dept.value}
                type="button"
                onClick={() => handleDepartmentSelect(dept.value)}
                className={`p-4 rounded-xl border text-left transition-all relative overflow-hidden flex flex-col justify-between cursor-pointer group shadow-lg hover:scale-[1.01] active:scale-95 ${
                  isSelected
                    ? 'liquid-bubble-gold text-amber-950 border-amber-400 shadow-[0_0_18px_rgba(231,199,104,0.45)]'
                    : 'liquid-bubble-secondary border-white/15 text-white hover:border-amber-400/50'
                }`}
              >
                <span className="liquid-bubble-glare" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-2xl">{dept.icon}</span>
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-amber-950 text-amber-300 flex items-center justify-center shadow-sm">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    )}
                  </div>
                  <div className={`text-base font-bold mb-1.5 ${isSelected ? 'text-amber-950' : 'text-white group-hover:text-amber-200'}`}>
                    {dept.label}
                  </div>
                  <div className={`text-sm leading-relaxed ${isSelected ? 'text-amber-900 font-medium' : 'text-zinc-300'}`}>
                    {dept.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-amber-400/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
          <div>
            <div className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-amber-400" />
              <span>SLA-сопровождение, мониторинг и обновление моделей:</span>
            </div>
            <div className="text-sm text-zinc-300">
              Гарантийная поддержка 24/7, дообучение нейросетей и регулярное обновление
            </div>
          </div>

          <div className="flex items-center gap-2">
            {['Да', 'Нет'].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setFormData((prev) => ({ ...prev, maintenance: val }));
                  updateLead({ service: val });
                }}
                className={`px-5 py-2 rounded-xl text-sm font-bold border transition-all cursor-pointer relative overflow-hidden hover:scale-[1.02] active:scale-95 ${
                  formData.maintenance === val
                    ? 'liquid-bubble-gold border-amber-400 text-amber-950 shadow-[0_0_12px_rgba(231,199,104,0.4)]'
                    : 'liquid-bubble-secondary border-white/10 text-zinc-400 hover:text-white'
                }`}
              >
                <span className="liquid-bubble-glare" />
                <span className="relative z-10">{val === 'Да' ? 'Да (10% в мес.)' : 'Без SLA'}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-6 pt-5 border-t border-amber-400/20">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="liquid-bubble-secondary relative overflow-hidden w-full sm:w-auto px-6 py-3 rounded-xl text-zinc-300 hover:text-white border border-white/15 transition-all text-sm font-medium cursor-pointer shadow-[0_0_12px_rgba(0,0,0,0.3)] hover:scale-[1.02] active:scale-95"
        >
          <span className="liquid-bubble-glare" />
          <span className="relative z-10">Вернуться на главную</span>
        </button>

        <button
          type="button"
          onClick={handleNext}
          disabled={!canProceed}
          className={`relative overflow-hidden w-full sm:w-auto px-8 py-3 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-all cursor-pointer ${
            canProceed
              ? 'liquid-bubble-gold text-amber-950 border border-amber-400/50 shadow-[0_0_22px_rgba(231,199,104,0.45)] hover:scale-[1.02] active:scale-95'
              : 'bg-black/40 text-zinc-500 border border-white/10 cursor-not-allowed opacity-60'
          }`}
        >
          {canProceed && <span className="liquid-bubble-glare" />}
          {previouslySelectedExpert ? (
            <>
              <Calculator className={`w-5 h-5 relative z-10 ${canProceed ? 'text-amber-950' : 'text-zinc-500'}`} />
              <span className="relative z-10">Рассчитать смету проекта</span>
              <ChevronRight className={`w-5 h-5 relative z-10 ${canProceed ? 'text-amber-950' : 'text-zinc-500'}`} />
            </>
          ) : (
            <>
              <span className="relative z-10">Перейти к выбору эксперта-куратора</span>
              <ChevronRight className={`w-5 h-5 relative z-10 ${canProceed ? 'text-amber-950' : 'text-zinc-500'}`} />
            </>
          )}
        </button>
      </div>
    </>
  );
};
