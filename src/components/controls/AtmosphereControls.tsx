import React from 'react';
import { Volume2, VolumeX, Wind, Maximize2, Minimize2 } from 'lucide-react';

interface AtmosphereControlsProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  smokeDensity: number;
  onToggleSmoke: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const AtmosphereControls: React.FC<AtmosphereControlsProps> = ({
  soundEnabled,
  onToggleSound,
  smokeDensity,
  onToggleSmoke,
  isFullscreen,
  onToggleFullscreen,
}) => {
  return (
    // Outer container: strictly transparent
    <div className="fixed bottom-6 inset-x-0 flex justify-center items-center pointer-events-none z-30 px-4">
      {/* 
        Inner container: transparent with darkening
        Apple Liquid Glass styling with white/gold borders and transparent glass gradients on buttons
      */}
      <div className="pointer-events-auto flex items-center gap-2 p-1.5 rounded-full liquid-glass-inner border border-white/25 shadow-2xl">
        {/* Sound toggle button */}
        <button
          type="button"
          onClick={onToggleSound}
          aria-label="Sound"
          className="w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300
                     bg-gradient-to-b from-white/15 to-white/5 hover:from-white/25 hover:to-white/10
                     border border-white/20 hover:border-amber-200/50
                     text-amber-200/90 hover:text-white active:scale-95 shadow-sm"
        >
          {soundEnabled ? (
            <Volume2 className="w-5 h-5 text-amber-200" />
          ) : (
            <VolumeX className="w-5 h-5 text-slate-400" />
          )}
        </button>

        {/* Smoke density toggle button */}
        <button
          type="button"
          onClick={onToggleSmoke}
          aria-label="Smoke"
          className="w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300
                     bg-gradient-to-b from-white/15 to-white/5 hover:from-white/25 hover:to-white/10
                     border border-white/20 hover:border-amber-200/50
                     text-amber-200/90 hover:text-white active:scale-95 shadow-sm"
        >
          <Wind 
            className={`w-5 h-5 transition-transform duration-500 ${
              smokeDensity > 1 ? 'text-amber-200 scale-110' : 'text-slate-300'
            }`} 
          />
        </button>

        {/* Fullscreen toggle button */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label="Fullscreen"
          className="w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300
                     bg-gradient-to-b from-white/15 to-white/5 hover:from-white/25 hover:to-white/10
                     border border-white/20 hover:border-amber-200/50
                     text-amber-200/90 hover:text-white active:scale-95 shadow-sm"
        >
          {isFullscreen ? (
            <Minimize2 className="w-5 h-5 text-slate-300" />
          ) : (
            <Maximize2 className="w-5 h-5 text-amber-200" />
          )}
        </button>
      </div>
    </div>
  );
};
