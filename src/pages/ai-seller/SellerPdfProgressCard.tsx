import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download } from 'lucide-react';
import Rivets from '@/components/Rivets';

interface SellerPdfProgressCardProps {
  isVisible: boolean;
  downloadingPlanId: string | null;
  pdfStatusText: string;
  pdfProgress: number;
  clickPosition: { x: number; y: number } | null;
}

export const SellerPdfProgressCard: React.FC<SellerPdfProgressCardProps> = ({
  isVisible,
  downloadingPlanId,
  pdfStatusText,
  pdfProgress,
  clickPosition,
}) => {
  return (
    <AnimatePresence>
      {isVisible && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] pointer-events-auto"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 6 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            style={clickPosition?.y !== undefined ? { top: `${clickPosition.y}px` } : {}}
            className={`fixed z-50 pointer-events-auto w-[92vw] max-w-sm md:w-96 p-4 rounded-2xl border border-amber-400/50 bg-black/90 backdrop-blur-2xl shadow-[0_16px_48px_rgba(0,0,0,0.85)] text-left text-white space-y-3 left-1/2 -translate-x-1/2 ${
              !clickPosition?.y ? 'top-1/2 -translate-y-1/2' : ''
            }`}
          >
            <Rivets />
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(245,158,11,0.3)]">
                <Download className="w-4.5 h-4.5 text-amber-300 animate-pulse" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent truncate">
                  {downloadingPlanId ? `Экспорт тарифа «${downloadingPlanId}»` : 'Экспорт презентации в PDF'}
                </h4>
                <p className="text-sm text-stone-300 truncate mt-0.5">
                  {pdfStatusText || 'Идет обработка страниц...'}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden border border-amber-400/30 p-0.5">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.6)]"
                  initial={{ width: '0%' }}
                  animate={{ width: `${pdfProgress}%` }}
                  transition={{ ease: 'easeOut', duration: 0.25 }}
                />
              </div>
              <div className="flex justify-between text-sm font-semibold text-amber-300/90">
                <span>Сборка документа</span>
                <span>{pdfProgress}%</span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
