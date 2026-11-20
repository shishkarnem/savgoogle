import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { PlanData } from '@/types';
import Rivets from '@/components/Rivets';
import GlassBubbleButton from '@/components/GlassBubbleButton';
import { splitNumberedList } from '@/utils/textUtils';
import {
  Repeat,
  Zap,
  Check,
  X,
  TrendingUp,
  ShieldCheck,
  Layers,
  FileText,
  UserCheck,
  Clock,
  MessageSquare,
  ChevronDown,
  Download,
  CheckSquare,
  Square,
  Loader2 as PromoLoader
} from 'lucide-react';

export const DEFAULT_ALL_CHANNELS = [
  'Телеграм бот (бесплатно)',
  'Телеграм личный (3000р)',
  'Чат на сайт (бесплатно)',
  'WhatsApp личный (3000р)',
  'WhatsApp Business (5000р)',
  'Instagram (2500р)',
  'Вконтакте (2000р)',
  'Авито (2000р)',
  'Битрикс24 (бесплатно при покупке платных мессенджеров)',
  'amoCRM (бесплатно при покупке платных мессенджеров)',
  'Email (бесплатно)'
];

interface PlanDetailsModalProps {
  selectedPlanModal: PlanData | null;
  setSelectedPlanModal: (p: PlanData | null) => void;
  generatedImage: string;
  paymentType: 'monthly' | 'onetime';
  handlePaymentTypeToggle: (type: 'monthly' | 'onetime') => void;
  getPlanPriceDetails: (plan: PlanData, type: 'monthly' | 'onetime') => {
    currentBase: number;
    currentFinal: number;
    currentSuffix: string;
    hasDiscount: boolean;
    discountPercent: number;
    altFinal: number;
    altSuffix: string;
  };
  selectedChannels: string[];
  toggleChannelSelection: (ch: string) => void;
  isChannelsDropdownOpen: boolean;
  setIsChannelsDropdownOpen: (v: boolean) => void;
  downloadingPlanId: string | null;
  setClickPosition: (pos: { x: number; y: number } | null) => void;
  handleDownloadSinglePlanPdf: (p: PlanData) => void;
  handleSelectExpertForPlan: (p: PlanData) => void;
  handleOpenAuditModal: (p?: PlanData) => void;
}

export const PlanDetailsModal: React.FC<PlanDetailsModalProps> = ({
  selectedPlanModal,
  setSelectedPlanModal,
  generatedImage,
  paymentType,
  handlePaymentTypeToggle,
  getPlanPriceDetails,
  selectedChannels,
  toggleChannelSelection,
  isChannelsDropdownOpen,
  setIsChannelsDropdownOpen,
  downloadingPlanId,
  setClickPosition,
  handleDownloadSinglePlanPdf,
  handleSelectExpertForPlan,
  handleOpenAuditModal,
}) => {
  return (
    <AnimatePresence>
      {selectedPlanModal && (() => {
        const modalPrices = getPlanPriceDetails(selectedPlanModal, paymentType);
        const modalFeatures = splitNumberedList(selectedPlanModal.baseFeatures || selectedPlanModal.features);
        const customTitle = selectedPlanModal.custom_title || selectedPlanModal.name || `Спецификация тарифа «${selectedPlanModal.package}»`;
        const customDesc = selectedPlanModal.custom_description || selectedPlanModal.fullDescription;
        const benefits = Array.isArray(selectedPlanModal.key_benefits) ? selectedPlanModal.key_benefits : [];
        const blueprintMd = selectedPlanModal.full_blueprint_markdown || selectedPlanModal.blueprintMarkdown;
        const roiVal = selectedPlanModal.roi_highlight || selectedPlanModal.roiHighlight;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto bg-transparent select-none">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedPlanModal(null)}
              className="fixed inset-0 bg-transparent"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl border border-amber-400/40 bg-black/90 p-5 sm:p-7 md:p-8 backdrop-blur-3xl shadow-[0_24px_64px_rgba(0,0,0,0.95)] text-left space-y-6"
            >
              <Rivets />

              <button
                onClick={() => setSelectedPlanModal(null)}
                className="absolute top-4 right-4 p-2.5 rounded-full border border-white/20 bg-black/60 hover:bg-black/90 hover:border-amber-300 transition-all text-white/80 hover:text-white cursor-pointer z-20"
                title="Закрыть"
              >
                <X className="w-5 h-5 text-amber-200" />
              </button>

              <div className="pr-10">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="text-sm font-semibold px-3 py-1 rounded-full border border-amber-300/40 text-amber-200 backdrop-blur-md bg-black/60">
                    Архитектурная спецификация
                  </span>
                  <span className="text-sm font-medium px-3 py-1 rounded-full border border-white/20 text-white backdrop-blur-md bg-black/60">
                    Тариф {selectedPlanModal.package}
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl md:text-3xl font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                  {customTitle}
                </h2>
              </div>

              {generatedImage && (
                <div className="rounded-2xl overflow-hidden border border-amber-400/35 aspect-video relative shadow-2xl bg-black/80">
                  <img
                    src={generatedImage}
                    alt="Концепция решения"
                    className="w-full h-full object-cover object-center"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex items-end p-4">
                    <div className="text-sm text-amber-200/90 font-medium backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-amber-400/30 bg-black/75">
                      Персональная концепция архитектуры SAV AI
                    </div>
                  </div>
                </div>
              )}

              <div className="p-4 sm:p-5 rounded-2xl border border-amber-400/30 bg-black/70 backdrop-blur-2xl space-y-3 shadow-inner">
                <div className="text-sm font-semibold text-amber-300">
                  Краткое резюме решения:
                </div>
                <p className="text-sm md:text-base text-white/90 leading-relaxed whitespace-pre-wrap font-normal">
                  {customDesc}
                </p>

                {benefits.length > 0 && (
                  <div className="p-3 rounded-xl border border-amber-400/25 bg-amber-400/10 space-y-2">
                    <div className="text-sm font-bold text-amber-300 tracking-wide">
                      Ключевые преимущества:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {benefits.map((b, bIdx) => (
                        <div key={bIdx} className="flex items-start gap-2 text-sm text-white/90">
                          <span className="text-amber-300 font-bold">•</span>
                          <span>{b}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedPlanModal.duration && (
                  <div className="flex items-center gap-2 pt-2 border-t border-white/10 text-sm text-white/90">
                    <Clock className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="text-white/70">Срок запуска:</span>
                    <span className="font-semibold text-amber-200">{selectedPlanModal.duration}</span>
                  </div>
                )}
                {roiVal && (
                  <div className="flex items-start gap-2.5 pt-2 border-t border-white/10 text-sm text-amber-200 font-medium">
                    <TrendingUp className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <span>{roiVal}</span>
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 rounded-2xl border border-amber-400/30 bg-black/70 backdrop-blur-2xl space-y-3 shadow-inner">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-sm font-bold text-amber-300 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-amber-300" />
                    <span>Каналы связи и интеграции (выберите нужные):</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsChannelsDropdownOpen(!isChannelsDropdownOpen)}
                    className="text-sm font-semibold text-amber-200 flex items-center gap-1 hover:text-white cursor-pointer"
                  >
                    <span>{selectedChannels.length} выбрано</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isChannelsDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {isChannelsDropdownOpen && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10 max-h-56 overflow-y-auto pr-1">
                    {(splitNumberedList(selectedPlanModal.messengerOptions).length > 0
                      ? splitNumberedList(selectedPlanModal.messengerOptions)
                      : DEFAULT_ALL_CHANNELS
                    ).map((channelItem, cIdx) => {
                      const isSelected = selectedChannels.includes(channelItem);
                      return (
                        <button
                          key={cIdx}
                          type="button"
                          onClick={() => toggleChannelSelection(channelItem)}
                          className={`p-2.5 rounded-xl border text-left text-sm flex items-start gap-2.5 transition-all cursor-pointer ${
                            isSelected
                              ? 'border-amber-300/80 bg-amber-400/15 text-amber-100'
                              : 'border-white/10 bg-black/40 text-white/70 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-white/40 shrink-0 mt-0.5" />
                          )}
                          <span className="leading-snug">{channelItem}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {blueprintMd ? (
                <div className="p-5 md:p-6 rounded-2xl border border-white/15 bg-black/70 backdrop-blur-2xl shadow-inner text-white/90 text-sm sm:text-base leading-relaxed">
                  <div className="text-sm font-bold text-amber-300 mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-amber-300" />
                    <span>Детальный архитектурный план и сценарии:</span>
                  </div>
                  <div className="prose prose-invert max-w-none space-y-3 prose-headings:text-amber-300 prose-headings:font-bold prose-headings:text-lg prose-headings:mt-4 prose-headings:mb-2 prose-strong:text-amber-200 prose-li:text-white/90 prose-ul:list-disc prose-ul:pl-5 prose-ol:list-decimal prose-ol:pl-5">
                    <ReactMarkdown>
                      {blueprintMd}
                    </ReactMarkdown>
                  </div>
                </div>
              ) : null}

              {modalFeatures.length > 0 && (
                <div className="space-y-3">
                  <div className="text-sm font-bold text-amber-300 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-amber-300" />
                    <span>Включенные модули и возможности:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {modalFeatures.map((feat, fIdx) => (
                      <div
                        key={fIdx}
                        className="flex items-start gap-3 p-3 rounded-xl border border-white/10 bg-black/60 backdrop-blur-md text-sm text-white/90"
                      >
                        <Check className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <span className="leading-snug">{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-5 rounded-2xl border border-amber-300/30 bg-black/75 backdrop-blur-2xl space-y-4">
                <div className="text-sm font-bold text-amber-200">
                  Модель внедрения и оплаты:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => handlePaymentTypeToggle('monthly')}
                    className={`p-3.5 rounded-xl border text-left transition-all backdrop-blur-2xl cursor-pointer ${
                      paymentType === 'monthly'
                        ? 'border-amber-300/80 bg-black/90 ring-1 ring-amber-300/40 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                        : 'border-white/15 bg-black/50 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-bold text-white mb-0.5">
                      <Repeat className="w-4 h-4 text-amber-300" />
                      <span>Ежемесячно</span>
                    </div>
                    <div className="text-sm text-white/70">
                      Подписка с полным сопровождением
                    </div>
                  </button>

                  <button
                    onClick={() => handlePaymentTypeToggle('onetime')}
                    className={`p-3.5 rounded-xl border text-left transition-all backdrop-blur-2xl cursor-pointer ${
                      paymentType === 'onetime'
                        ? 'border-amber-300/80 bg-black/90 ring-1 ring-amber-300/40 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                        : 'border-white/15 bg-black/50 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-bold text-white mb-0.5">
                      <Zap className="w-4 h-4 text-amber-300" />
                      <span>Под ключ</span>
                    </div>
                    <div className="text-sm text-white/70">
                      Разработка и передача под ключ
                    </div>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-3 border-t border-white/10">
                  <span className="text-sm text-white/75">
                    {paymentType === 'onetime' ? 'Единоразово за разработку:' : 'Ежемесячно по тарифу:'}
                  </span>
                  <div className="text-right">
                    {modalPrices.hasDiscount ? (
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="line-through text-sm text-white/60">
                          {modalPrices.currentBase.toLocaleString('ru-RU')}{modalPrices.currentSuffix}
                        </span>
                        <span className="text-sm px-2 py-0.5 rounded-md border border-amber-300/50 text-amber-200 bg-amber-400/20 font-semibold">
                          -{modalPrices.discountPercent}%
                        </span>
                        <span className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                          {modalPrices.currentFinal.toLocaleString('ru-RU')}{modalPrices.currentSuffix}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                        {modalPrices.currentBase.toLocaleString('ru-RU')}{modalPrices.currentSuffix}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <GlassBubbleButton
                  variant="gold"
                  size="md"
                  onClick={() => {
                    setSelectedPlanModal(null);
                    handleSelectExpertForPlan(selectedPlanModal);
                  }}
                  className="flex-1 flex items-center justify-center gap-2 font-bold text-center leading-snug whitespace-normal py-2.5 px-3 min-h-[46px]"
                >
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span className="flex flex-col items-center justify-center leading-tight">
                    <span>Подобрать эксперта</span>
                    <span>для внедрения</span>
                  </span>
                </GlassBubbleButton>

                <button
                  type="button"
                  disabled={downloadingPlanId === selectedPlanModal.package}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setClickPosition({
                      x: Math.min(window.innerWidth - 350, Math.max(16, rect.left)),
                      y: Math.min(window.innerHeight - 170, Math.max(16, rect.bottom + 8))
                    });
                    handleDownloadSinglePlanPdf(selectedPlanModal);
                  }}
                  className="py-2.5 px-4 rounded-2xl border border-amber-400/40 bg-black/70 hover:bg-black/90 text-amber-200 hover:text-white text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer backdrop-blur-md min-h-[46px]"
                  title="Скачать PDF КП этого тарифа"
                >
                  {downloadingPlanId === selectedPlanModal.package ? (
                    <PromoLoader className="w-4 h-4 text-amber-300 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4 text-amber-300 shrink-0" />
                  )}
                  <span>Скачать КП</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const plan = selectedPlanModal;
                    setSelectedPlanModal(null);
                    handleOpenAuditModal(plan);
                  }}
                  className="py-2.5 px-4 rounded-2xl border border-amber-400/50 bg-black/70 hover:bg-amber-400/20 text-amber-200 hover:text-white text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer backdrop-blur-md min-h-[46px]"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Бесплатный аудит</span>
                </button>

                <GlassBubbleButton
                  variant="secondary"
                  size="md"
                  onClick={() => setSelectedPlanModal(null)}
                  className="sm:w-auto min-h-[46px]"
                >
                  Закрыть
                </GlassBubbleButton>
              </div>
            </motion.div>
          </div>
        );
      })()}
    </AnimatePresence>
  );
};
