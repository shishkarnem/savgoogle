import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface MobileScreenItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

interface MobileScreenSwitcherProps {
  screens: MobileScreenItem[];
  activeIndex: number;
  onSelect: (index: number) => void;
  className?: string;
  hideArrows?: boolean;
  hideIcons?: boolean;
  transparentOuter?: boolean;
}

export const MobileScreenSwitcher: React.FC<MobileScreenSwitcherProps> = ({
  screens,
  activeIndex,
  onSelect,
  className = '',
  hideArrows = false,
  hideIcons = false,
  transparentOuter = false
}) => {
  const canGoPrev = activeIndex > 0;
  const canGoNext = activeIndex < screens.length - 1;

  return (
    <div className={`w-full px-1 py-1.5 select-none ${className}`}>
      <div
        className={`w-full max-w-md mx-auto flex items-center justify-between gap-2 ${
          transparentOuter
            ? 'bg-transparent border-0 shadow-none p-0'
            : 'p-1.5 rounded-2xl backdrop-blur-2xl bg-black/35 border border-white/20 shadow-[0_10px_35px_rgba(0,0,0,0.55)]'
        }`}
      >
        {!hideArrows && (
          <button
            type="button"
            onClick={() => canGoPrev && onSelect(activeIndex - 1)}
            disabled={!canGoPrev}
            aria-label="Предыдущий экран"
            className={`h-11 px-3 rounded-xl border flex items-center justify-center transition-all ${
              canGoPrev
                ? 'border-white/25 bg-black/40 backdrop-blur-xl hover:border-amber-400/50 text-white cursor-pointer active:scale-95'
                : 'border-white/10 bg-transparent text-white/25 cursor-not-allowed'
            }`}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div className={`flex-1 ${hideArrows ? 'grid grid-cols-2 gap-2.5' : 'flex items-center justify-center gap-1.5 overflow-hidden'}`}>
          {screens.map((screen, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={screen.id}
                type="button"
                onClick={() => onSelect(idx)}
                className={`min-h-[44px] py-2.5 px-3 rounded-2xl text-sm sm:text-base transition-all flex items-center justify-center gap-1.5 min-w-0 relative overflow-hidden cursor-pointer ${
                  hideArrows ? 'w-full' : 'flex-1'
                } ${
                  isActive
                    ? 'liquid-bubble-secondary border-amber-300/85 bg-gradient-to-r from-amber-400/25 via-yellow-300/15 to-amber-500/20 text-white font-bold shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                    : 'liquid-bubble-secondary border-white/20 bg-black/45 text-amber-100/85 hover:border-amber-300/50 hover:text-white font-medium'
                }`}
              >
                <span className="liquid-bubble-glare" />
                {!hideIcons && screen.icon && (
                  <span className={`shrink-0 relative z-10 ${isActive ? 'text-amber-300' : 'text-white/70'}`}>
                    {screen.icon}
                  </span>
                )}
                <span className="relative z-10 text-center leading-tight whitespace-nowrap text-sm">
                  {screen.label}
                </span>
                {screen.badge !== undefined && (
                  <span className={`relative z-10 text-sm px-1.5 rounded-md ${
                    isActive ? 'bg-amber-400/30 text-amber-200' : 'bg-white/10 text-white/70'
                  }`}>
                    {screen.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {!hideArrows && (
          <button
            type="button"
            onClick={() => canGoNext && onSelect(activeIndex + 1)}
            disabled={!canGoNext}
            aria-label="Следующий экран"
            className={`h-11 px-3 rounded-xl border flex items-center justify-center transition-all ${
              canGoNext
                ? 'border-white/25 bg-black/40 backdrop-blur-xl hover:border-amber-400/50 text-white cursor-pointer active:scale-95'
                : 'border-white/10 bg-transparent text-white/25 cursor-not-allowed'
            }`}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
};

export default MobileScreenSwitcher;
