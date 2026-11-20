import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-all duration-300 relative overflow-hidden liquid-bubble-secondary text-amber-100 hover:text-white border border-amber-400/40 shadow-[0_0_12px_rgba(231,199,104,0.22)]"
        title="Установить приложение SAV AI на устройство"
      >
        <span className="liquid-bubble-glare" />
        <Download className="w-4 h-4 text-amber-300 relative z-10 shrink-0" />
        <span className="hidden md:inline relative z-10 whitespace-nowrap">Установить</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-300 relative overflow-hidden liquid-bubble-secondary text-amber-100 hover:text-white border border-amber-400/40"
          title="Добавить SAV AI на экран «Домой» в iOS"
        >
          <span className="liquid-bubble-glare" />
          <Smartphone className="w-4 h-4 text-amber-300 relative z-10 shrink-0" />
          <span className="hidden sm:inline relative z-10 whitespace-nowrap">На экран</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 liquid-modal-overlay"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl p-6 liquid-modal-card text-stone-100 relative space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Закрыть подсказку"
                className="absolute top-4 right-4 p-2 rounded-xl liquid-bubble-secondary text-amber-200 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3 pr-8">
                <img
                  src="/apple-touch-icon.png"
                  alt="SAV AI"
                  className="w-12 h-12 rounded-2xl border border-amber-400/40 shrink-0"
                />
                <div>
                  <h3 className="text-base font-bold bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-200 bg-clip-text text-transparent">
                    Установка на iPhone и iPad
                  </h3>
                  <p className="text-sm text-zinc-300">Быстрый доступ к SAV AI без браузера</p>
                </div>
              </div>

              <div className="space-y-3 text-sm text-zinc-200 leading-relaxed">
                <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-black/35 border border-white/10">
                  <Share className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                  <span>1. Нажмите кнопку «Поделиться» на нижней панели Safari.</span>
                </div>
                <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-black/35 border border-white/10">
                  <PlusSquare className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                  <span>2. Прокрутите список вниз и выберите «На экран «Домой»».</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-stone-950 liquid-bubble-gold"
              >
                <span className="liquid-bubble-glare" />
                <span className="relative z-10">Понятно</span>
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
