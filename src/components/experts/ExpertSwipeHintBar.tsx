import React from 'react';
import { ArrowLeft, ArrowRight, ArrowDown, HelpCircle } from 'lucide-react';
import { SwipeDirection } from '@/components/ExpertCard';

interface ExpertSwipeHintBarProps {
  onSwipe: (direction: SwipeDirection) => void;
  onShowInstructions?: () => void;
}

export const ExpertSwipeHintBar: React.FC<ExpertSwipeHintBarProps> = ({
  onSwipe,
  onShowInstructions,
}) => {
  return (
    <section
      aria-label="Подсказки управления свайпами"
      className="w-full max-w-xl md:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto mb-4 rounded-2xl bg-black/45 backdrop-blur-xl border border-white/15 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <p className="text-sm text-white/85 leading-snug">
          Свайпните карточку или используйте кнопки выбора ниже
        </p>
        {onShowInstructions && (
          <button
            type="button"
            onClick={onShowInstructions}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-200 hover:text-amber-100 transition-colors cursor-pointer"
          >
            <HelpCircle size={16} className="shrink-0" />
            <span>Подробная подсказка</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onSwipe('left')}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-gradient-to-r from-white/10 via-white/5 to-white/10 hover:from-white/15 hover:to-white/15 border border-white/25 text-white text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <ArrowLeft size={16} className="text-white/85 shrink-0" />
          <span className="truncate">Влево · Пропустить</span>
        </button>

        <button
          type="button"
          onClick={() => onSwipe('down')}
          className="col-span-2 sm:col-span-1 order-3 sm:order-2 min-h-[44px] px-3 py-2 rounded-xl bg-black/45 hover:bg-amber-400/10 border border-white/20 hover:border-amber-300/45 text-white/90 text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <ArrowDown size={16} className="text-amber-200 shrink-0" />
          <span className="truncate">Вниз · Отложить</span>
        </button>

        <button
          type="button"
          onClick={() => onSwipe('right')}
          className="order-2 sm:order-3 min-h-[44px] px-3 py-2 rounded-xl bg-gradient-to-r from-amber-400/20 via-yellow-300/25 to-amber-400/20 hover:from-amber-400/30 hover:to-amber-400/30 border border-amber-300/55 text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_0_16px_rgba(251,191,36,0.16)]"
        >
          <span className="bg-gradient-to-r from-amber-100 via-yellow-200 to-amber-300 bg-clip-text text-transparent truncate">
            Вправо · Выбрать
          </span>
          <ArrowRight size={16} className="text-amber-200 shrink-0" />
        </button>
      </div>
    </section>
  );
};

export default ExpertSwipeHintBar;
