import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle, Clock, FileText, PhoneCall, Send, X } from 'lucide-react';
import Rivets from '@/components/Rivets';
import { RealisticSmokeBackdrop } from '@/components/RealisticSmokeBackdrop';

export interface AuditSubmittedBannerData {
  leadId?: string;
  contactMethodLabel: string;
  contactValue: string;
  companyName?: string;
  tariffName?: string;
  pdfUrl?: string;
  submittedAt?: number;
}

interface AuditSubmittedBannerProps {
  data: AuditSubmittedBannerData | null;
  onDismiss?: () => void;
}

export const AuditSubmittedBanner: React.FC<AuditSubmittedBannerProps> = ({ data, onDismiss }) => {
  if (!data) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="relative overflow-hidden rounded-2xl border border-amber-400/55 bg-black/80 p-5 sm:p-6 backdrop-blur-2xl shadow-[0_14px_42px_rgba(0,0,0,0.8)] text-left"
    >
      <Rivets />

      <RealisticSmokeBackdrop
        speed="slow"
        opacity={0.28}
        variant="amber"
        className="absolute inset-0 pointer-events-none z-0"
      />

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="absolute top-3.5 right-3.5 z-20 p-2 rounded-full border border-white/20 bg-black/60 hover:bg-white/10 text-white/80 hover:text-white transition-all cursor-pointer"
          title="Скрыть уведомление"
          aria-label="Скрыть уведомление"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      <div className="relative z-10 flex flex-col gap-4 pr-8 sm:pr-10">
        <div className="flex flex-col sm:flex-row sm:items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl border border-amber-300/60 bg-amber-400/15 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(251,191,36,0.25)]">
            <CheckCircle className="w-6 h-6 text-amber-300" />
          </div>

          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-amber-300/40 bg-black/60 text-amber-200 text-sm font-semibold">
              <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Заявка зарегистрирована и передана архитектору</span>
            </div>

            <h3 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-amber-100 via-yellow-300 to-amber-400 bg-clip-text text-transparent leading-snug">
              Заявка на бесплатный аудит успешно отправлена
            </h3>

            <p className="text-sm sm:text-base text-white/90 leading-relaxed font-normal">
              Спасибо! Ваше коммерческое предложение, концепция и техническое задание уже у ведущего эксперта SAV AI.
              Пожалуйста, ожидайте — с вами свяжутся в ближайшее время по указанным контактам.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <div className="p-3 rounded-xl border border-white/15 bg-black/55 backdrop-blur-md min-w-0">
            <div className="text-sm text-amber-200/80 font-medium flex items-center gap-1.5">
              <PhoneCall className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Контакты для связи</span>
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-0.5 break-words">
              {data.contactMethodLabel}: {data.contactValue}
            </div>
          </div>

          {(data.tariffName || data.companyName) && (
            <div className="p-3 rounded-xl border border-white/15 bg-black/55 backdrop-blur-md min-w-0">
              <div className="text-sm text-amber-200/80 font-medium">Проект и решение</div>
              <div className="text-sm sm:text-base font-semibold text-amber-100 mt-0.5 break-words">
                {[data.companyName, data.tariffName].filter(Boolean).join(' • ')}
              </div>
            </div>
          )}

          {data.leadId && (
            <div className="p-3 rounded-xl border border-white/15 bg-black/55 backdrop-blur-md min-w-0">
              <div className="text-sm text-amber-200/80 font-medium">Номер заявки</div>
              <div className="text-sm font-mono text-white/90 mt-0.5 break-all">
                {data.leadId}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 pt-1">
          {data.pdfUrl && (
            <a
              href={data.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300/50 bg-gradient-to-r from-amber-400/20 via-amber-300/15 to-amber-500/20 hover:from-amber-400/30 hover:to-amber-500/30 text-amber-100 text-sm font-semibold transition-all backdrop-blur-xl"
            >
              <FileText className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Открыть отправленное КП</span>
            </a>
          )}

          <a
            href="https://t.me/shishkarnem"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/25 bg-gradient-to-r from-white/10 via-white/5 to-white/10 hover:from-white/15 hover:to-white/20 text-white text-sm font-semibold transition-all backdrop-blur-xl"
          >
            <Send className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Написать куратору @shishkarnem</span>
          </a>
        </div>
      </div>
    </motion.div>
  );
};

export default AuditSubmittedBanner;
