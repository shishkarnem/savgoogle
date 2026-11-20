import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Send, Bot, ShieldCheck, Sparkles, HelpCircle, FlaskConical, TrendingUp, MessageCircleCode, BookOpen } from 'lucide-react';
import RealisticSmokeBackdrop from './RealisticSmokeBackdrop';

interface GlobalFooterProps {
  className?: string;
}

export const GlobalFooter: React.FC<GlobalFooterProps> = ({ className = '' }) => {
  const [appVersion, setAppVersion] = useState<string>('v.2.38');

  useEffect(() => {
    fetch('/api/app-version')
      .then(res => res.json())
      .then(data => {
        if (data && data.version) {
          setAppVersion(data.version);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <footer className={`w-full max-w-6xl mx-auto mt-12 mb-8 p-3 sm:p-5 rounded-3xl bg-transparent border border-white/10 backdrop-blur-sm relative flex flex-col gap-4 text-slate-100 z-10 ${className}`}>
      {/* Subtle Smoke Backdrop behind footer */}
      <RealisticSmokeBackdrop speed="slow" opacity={0.35} className="-inset-2" />

      {/* Requisites on Left, Action Buttons on Right */}
      <div className="relative z-10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Left: Requisites Card & Version Badge */}
        <div className="liquid-bubble-secondary bg-black/40 backdrop-blur-xl rounded-2xl p-4 sm:p-5 border border-white/10 flex-1 space-y-2.5 text-sm text-zinc-200 leading-relaxed shadow-lg">
          <span className="liquid-bubble-glare" />
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="font-bold text-amber-300 text-sm sm:text-base">ООО «РентРоп»</p>
            <span className="px-2.5 py-1 rounded-xl border border-amber-300/40 bg-black/30 backdrop-blur-md text-amber-200 text-sm font-mono flex items-center gap-1.5 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              Версия приложения {appVersion}
            </span>
          </div>
          <p className="text-zinc-200 break-words text-sm">
            Юридический адрес: 115191, г. Москва, пер. Духовской, д. 17, стр. 15, помещ. 11Н/2
          </p>
          <p className="text-zinc-300 text-sm">
            ОГРН: 1217700234157 · ИНН: 7726477438
          </p>
          <p className="text-zinc-300 text-sm">
            Электронная почта: <a href="mailto:info@arenda-ropa.com" className="text-amber-300 hover:text-amber-200 underline transition-colors">info@arenda-ropa.com</a>
          </p>
        </div>

        {/* Right: Action and Product Links */}
        <div className="liquid-bubble-secondary bg-black/40 backdrop-blur-xl rounded-2xl p-4 sm:p-5 border border-white/10 flex flex-col items-start lg:items-end justify-center gap-3 shadow-lg w-full lg:w-auto">
          <span className="liquid-bubble-glare" />
          
          {/* Top row of primary buttons */}
          <div className="flex flex-wrap items-center justify-start lg:justify-end gap-2.5 w-full">
            <Link
              to="/solutions"
              className="liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3.5 py-2.5 rounded-xl border border-amber-400/40 shadow-md inline-flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
              title="Отраслевые ИИ-решения и расчёт окупаемости по городам РФ"
            >
              <span className="liquid-bubble-glare" />
              <Bot size={16} className="text-amber-300" />
              <span className="relative z-10 whitespace-nowrap">Отраслевые решения</span>
            </Link>

            <Link
              to="/blog"
              className="liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3.5 py-2.5 rounded-xl border border-amber-400/40 shadow-md inline-flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
              title="База знаний и статьи об ИИ"
            >
              <span className="liquid-bubble-glare" />
              <BookOpen size={16} className="text-amber-300" />
              <span className="relative z-10 whitespace-nowrap">Блог SAV AI</span>
            </Link>

            <a
              href="https://rent-rop.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-bubble-gold text-amber-950 font-bold px-3.5 py-2.5 rounded-xl border border-amber-300 shadow-md inline-flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="liquid-bubble-glare" />
              <ExternalLink size={16} />
              <span className="relative z-10 whitespace-nowrap">Продукт компании РентРоп</span>
            </a>

            <a
              href="https://t.me/shishkarnem"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3.5 py-2.5 rounded-xl border border-amber-400/35 shadow-md inline-flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="liquid-bubble-glare" />
              <Send size={16} className="text-amber-300" />
              <span className="relative z-10 whitespace-nowrap">Связь с Dr.White</span>
            </a>
          </div>

          {/* Specialized internal robots row */}
          <div className="flex flex-wrap items-center justify-start lg:justify-end gap-2 w-full">
            <a
              href="https://hr-rr.ru"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3.5 py-2 rounded-xl border border-amber-400/30 shadow-md inline-flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="liquid-bubble-glare" />
              <Bot size={15} className="text-amber-300" />
              <span className="relative z-10 whitespace-nowrap">Робот Рекрутер</span>
            </a>

            <a
              href="https://ii-rr.ru"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3.5 py-2 rounded-xl border border-amber-400/30 shadow-md inline-flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="liquid-bubble-glare" />
              <ShieldCheck size={15} className="text-amber-300" />
              <span className="relative z-10 whitespace-nowrap">Робот Ревизор</span>
            </a>

            <a
              href="https://iismm.ru"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3.5 py-2 rounded-xl border border-amber-400/30 shadow-md inline-flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="liquid-bubble-glare" />
              <Sparkles size={15} className="text-amber-300" />
              <span className="relative z-10 whitespace-nowrap">ИиSMM</span>
            </a>
          </div>

          {/* New Ecosystem Products row: Ии-викторины, Алхимии, Ai роп, Про нейросети */}
          <div className="flex flex-wrap items-center justify-start lg:justify-end gap-2 w-full">
            <a
              href="https://qaiz.ru"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3 py-2 rounded-xl border border-white/20 hover:border-amber-400/40 shadow-md inline-flex items-center justify-center gap-1.5 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
              title="Интеллектуальные викторины qaiz.ru"
            >
              <span className="liquid-bubble-glare" />
              <HelpCircle size={15} className="text-amber-300" />
              <span className="relative z-10 whitespace-nowrap">Ии-викторины</span>
            </a>

            <a
              href="https://aihim.ru"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3 py-2 rounded-xl border border-white/20 hover:border-amber-400/40 shadow-md inline-flex items-center justify-center gap-1.5 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
              title="Нейросетевая алхимия aihim.ru"
            >
              <span className="liquid-bubble-glare" />
              <FlaskConical size={15} className="text-amber-300" />
              <span className="relative z-10 whitespace-nowrap">Алхимии</span>
            </a>

            <a
              href="https://rent-rop.com/ii-dlya-otdela-prodazh/"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3 py-2 rounded-xl border border-white/20 hover:border-amber-400/40 shadow-md inline-flex items-center justify-center gap-1.5 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
              title="Ai роп для отдела продаж"
            >
              <span className="liquid-bubble-glare" />
              <TrendingUp size={15} className="text-amber-300" />
              <span className="relative z-10 whitespace-nowrap">Ai роп</span>
            </a>

            <a
              href="https://t.me/SAV_AI"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3 py-2 rounded-xl border border-white/20 hover:border-amber-400/40 shadow-md inline-flex items-center justify-center gap-1.5 hover:scale-[1.02] active:scale-95 transition-all text-sm cursor-pointer whitespace-nowrap shrink-0"
              title="Канал Про нейросети в Telegram"
            >
              <span className="liquid-bubble-glare" />
              <MessageCircleCode size={15} className="text-amber-300" />
              <span className="relative z-10 whitespace-nowrap">Про нейросети</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default GlobalFooter;
