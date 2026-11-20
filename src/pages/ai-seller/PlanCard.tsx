import React from 'react';
import {
  Check,
  TrendingUp,
  ShieldCheck,
  FileText,
  UserCheck,
  Clock,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2 as PromoLoader
} from 'lucide-react';
import { PlanData } from '@/types';
import Rivets from '@/components/Rivets';
import GlassBubbleButton from '@/components/GlassBubbleButton';
import { splitNumberedList } from '@/utils/textUtils';
import { PaymentType } from './planUtils';

interface PlanCardProps {
  plan: PlanData;
  paymentType: PaymentType;
  prices: {
    currentBase: number;
    currentFinal: number;
    currentSuffix: string;
    hasDiscount: boolean;
    discountPercent: number;
    altFinal: number;
    altSuffix: string;
  };
  isDescOpen: boolean;
  isOptionsOpen: boolean;
  downloadingPlanId: string | null;
  onToggleDescExpand: (pkg: string) => void;
  onToggleOptionsExpand: (pkg: string) => void;
  onOpenBlueprint: (plan: PlanData) => void;
  onSelectExpert: (plan: PlanData) => void;
  onDownloadSinglePlanPdf: (plan: PlanData) => void;
  onOpenAuditModal: (plan: PlanData) => void;
  setClickPosition: (pos: { x: number; y: number } | null) => void;
}

export const PlanCard: React.FC<PlanCardProps> = ({
  plan: p,
  paymentType,
  prices,
  isDescOpen,
  isOptionsOpen,
  downloadingPlanId,
  onToggleDescExpand,
  onToggleOptionsExpand,
  onOpenBlueprint,
  onSelectExpert,
  onDownloadSinglePlanPdf,
  onOpenAuditModal,
  setClickPosition,
}) => {
  const customTitle = p.custom_title || p.name || `SAV AI Продавец ${p.package}`;
  const customDesc =
    p.custom_description ||
    p.fullDescription ||
    'Автономный комплекс квалификации клиентов, автодожима и закрытия сделок.';
  const benefits = Array.isArray(p.key_benefits) && p.key_benefits.length > 0 ? p.key_benefits : [];
  const featuresList = splitNumberedList(p.baseFeatures || p.features);

  return (
    <div className="p-5 sm:p-6 rounded-2xl border border-amber-400/25 bg-black/75 backdrop-blur-2xl shadow-[0_12px_36px_rgba(0,0,0,0.7)] flex flex-col justify-between hover:border-amber-300/70 transition-all group relative text-left">
      <Rivets />

      <div>
        {/* 1. Тариф и В месяц/Под ключ */}
        <div className="flex items-center justify-between mb-3 pb-3 border-b border-white/10">
          <span className="text-xl font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
            Тариф {p.package}
          </span>
          <span className="text-sm px-3 py-0.5 rounded-full border border-amber-300/30 text-amber-200 backdrop-blur-md bg-black/60 font-medium">
            {paymentType === 'onetime' ? 'Под ключ' : 'В месяц'}
          </span>
        </div>

        {/* 2. Блок с ценой */}
        <div className="p-3.5 rounded-xl border border-amber-400/25 bg-black/60 backdrop-blur-md mb-3.5 text-center">
          <div className="text-sm text-white/70 mb-1">
            {paymentType === 'onetime' ? 'Единоразовая стоимость:' : 'Ежемесячный платеж:'}
          </div>

          {prices.hasDiscount ? (
            <div className="space-y-0.5">
              <div className="flex items-center justify-center gap-2">
                <span className="line-through text-sm text-white/60">
                  {prices.currentBase.toLocaleString('ru-RU')}{prices.currentSuffix}
                </span>
                <span className="text-sm px-2 py-0.5 rounded-md border border-amber-300/50 text-amber-200 bg-amber-400/20 font-semibold">
                  -{prices.discountPercent}%
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                {prices.currentFinal.toLocaleString('ru-RU')}{prices.currentSuffix}
              </div>
            </div>
          ) : (
            <div className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
              {prices.currentBase.toLocaleString('ru-RU')}{prices.currentSuffix}
            </div>
          )}

          <div className="text-sm text-white/60 mt-1 font-normal">
            {paymentType === 'onetime'
              ? `Или по тарифу: ${prices.altFinal.toLocaleString('ru-RU')}${prices.altSuffix}`
              : `Или под ключ: ${prices.altFinal.toLocaleString('ru-RU')}${prices.altSuffix}`}
          </div>
        </div>

        {/* 3. Краткое описание */}
        <div className="mb-3.5 p-3 rounded-xl border border-white/10 bg-black/50 backdrop-blur-md">
          <button
            type="button"
            onClick={() => onToggleDescExpand(p.package)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group/title"
          >
            <div className="text-sm sm:text-base font-semibold text-amber-200 group-hover/title:text-yellow-200 transition-colors leading-snug">
              {customTitle}
            </div>
            <div className="p-1 rounded-md border border-white/15 bg-black/40 text-amber-300 shrink-0">
              {isDescOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </div>
          </button>

          {isDescOpen && (
            <div className="mt-2.5 pt-2.5 border-t border-white/10 space-y-2.5">
              <div className="text-sm text-white/90 leading-relaxed">
                {customDesc}
              </div>

              {benefits.length > 0 && (
                <div className="p-2.5 rounded-lg border border-amber-400/20 bg-amber-400/10 space-y-1.5">
                  <div className="text-sm font-bold text-amber-300 tracking-wide">
                    Ключевые преимущества:
                  </div>
                  <div className="space-y-1">
                    {benefits.map((b, bIdx) => (
                      <div key={bIdx} className="flex items-start gap-2 text-sm text-white/90">
                        <span className="text-amber-300 font-bold">•</span>
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(p.roi_highlight || p.roiHighlight) && (
                <div className="p-2.5 rounded-lg border border-amber-400/25 bg-amber-400/10 flex items-start gap-2">
                  <TrendingUp className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-200 leading-snug font-medium">
                    {p.roi_highlight || p.roiHighlight}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Срок запуска */}
        {p.duration && (
          <div className="mb-3.5 p-2.5 rounded-xl border border-white/10 bg-black/50 backdrop-blur-md flex items-center gap-2 text-sm text-white/90">
            <Clock className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="text-white/70">Срок запуска:</span>
            <span className="font-semibold text-amber-200">{p.duration}</span>
          </div>
        )}

        {/* 5. Опции и возможности */}
        {featuresList.length > 0 && (
          <div className="mb-3.5 p-3 rounded-xl border border-white/10 bg-black/50 backdrop-blur-md">
            <button
              type="button"
              onClick={() => onToggleOptionsExpand(p.package)}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group/opt"
            >
              <div className="flex items-center gap-1.5 text-sm font-bold text-amber-300 group-hover/opt:text-yellow-200 transition-colors">
                <SlidersHorizontal className="w-4 h-4 text-amber-300" />
                <span>Опции и возможности ({featuresList.length})</span>
              </div>
              <div className="p-1 rounded-md border border-white/15 bg-black/40 text-amber-300 shrink-0">
                {isOptionsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </div>
            </button>

            {isOptionsOpen ? (
              <div className="mt-2.5 pt-2.5 border-t border-white/10 space-y-1.5">
                {featuresList.map((feat, fIdx) => (
                  <div key={fIdx} className="flex items-start gap-2 text-sm text-white/90">
                    <Check className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                    <span className="leading-snug">{feat}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-2 text-sm text-white/60">
                Нажмите, чтобы раскрыть полный список возможностей ({featuresList.length})
              </div>
            )}
          </div>
        )}
      </div>

      {/* 6. Кнопки */}
      <div className="space-y-2 pt-2 border-t border-white/10">
        <GlassBubbleButton
          variant="gold"
          size="md"
          className="w-full text-sm font-bold flex items-center justify-center gap-2 min-h-[42px]"
          onClick={() => onOpenBlueprint(p)}
        >
          <FileText className="w-4 h-4" />
          <span>Подробнее</span>
        </GlassBubbleButton>

        <GlassBubbleButton
          variant="secondary"
          size="md"
          className="w-full text-sm font-bold flex items-center justify-center gap-2 leading-tight whitespace-normal text-center py-2 px-3 min-h-[42px]"
          onClick={() => onSelectExpert(p)}
        >
          <UserCheck className="w-4 h-4 shrink-0" />
          <span>Подобрать эксперта для внедрения</span>
        </GlassBubbleButton>

        <button
          type="button"
          disabled={downloadingPlanId === p.package}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setClickPosition({
              x: Math.min(window.innerWidth - 350, Math.max(16, rect.left)),
              y: Math.min(window.innerHeight - 170, Math.max(16, rect.bottom + 8))
            });
            onDownloadSinglePlanPdf(p);
          }}
          className="w-full py-2 px-3 rounded-2xl border border-amber-400/35 bg-black/60 hover:bg-black/80 text-amber-200 hover:text-white text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer backdrop-blur-md min-h-[42px]"
          title="Скачать индивидуальное коммерческое предложение и спецификацию этого тарифа в PDF"
        >
          {downloadingPlanId === p.package ? (
            <PromoLoader className="w-4 h-4 text-amber-300 animate-spin" />
          ) : (
            <Download className="w-4 h-4 text-amber-300 shrink-0" />
          )}
          <span>Скачать КП</span>
        </button>

        <GlassBubbleButton
          variant="dark"
          size="md"
          className="w-full text-sm font-semibold flex items-center justify-center gap-2 min-h-[42px]"
          onClick={() => onOpenAuditModal(p)}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Бесплатный аудит бизнеса</span>
        </GlassBubbleButton>
      </div>
    </div>
  );
};

export default PlanCard;
