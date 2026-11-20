import React, { useState, useRef, useEffect } from 'react';
import { Language } from '@/types';
import { HelpCircle, X, UserCheck, ArrowRight } from 'lucide-react';

export const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx50qdPexCJeZlybgWpXVGKBPiHsDEnBi1Hd6JNDpgXtx2aSvFgBdy1UNzMEkRAfbVt/exec';
export const GOOGLE_FORM_URL = 'https://docs.google.com/forms/d/1teDuRzUkKxLXxIxSESUwWsB7dOnde2KTd2CiUflBqL0/edit';

export const TITLES = ['Dr.', 'Mr.', 'Mrs.', 'Ms.', 'Pr.'];
export const DEFAULT_PSEUDONYMS = ['Azure', 'Beige', 'Fuchsia', 'Green', 'Onyx', 'Vermilion'];

export interface ExistingRegistration {
  type: string;
  fio: string | null;
  promo: string | null;
  telegram: string | null;
  pseudonym: string | null;
  title: string | null;
  tools: string | null;
  spheres: string | null;
  cases: string | null;
  other: string | null;
  status: string | null;
  created_at: string;
}

export function Tooltip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (tooltipRef.current && !tooltipRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }}
        className="ml-1 text-slate-400 hover:text-amber-400 transition-colors"
        aria-label="Описание"
      >
        <HelpCircle size={15} />
      </button>
      {open && (
        <div
          ref={tooltipRef}
          className="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 md:absolute md:left-auto md:top-auto md:-translate-x-0 md:-translate-y-0 md:bottom-full md:left-0 md:mb-2 w-72 bg-black/40 border border-amber-500/30 rounded-xl shadow-2xl p-4 text-sm text-slate-200 leading-relaxed backdrop-blur-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="absolute top-2 right-2 text-slate-400 hover:text-white"
            onClick={() => setOpen(false)}
          >
            <X size={14} />
          </button>
          <p className="pr-4">{text}</p>
        </div>
      )}
    </span>
  );
}

export function RegistrationBanner({ reg, onReRegister, onGoProfile }: {
  reg: ExistingRegistration;
  lang?: Language;
  onReRegister: () => void;
  onGoProfile: () => void;
}) {
  const isPartner = reg.type === 'Партнер';
  const formatDate = (d: string) => new Date(d).toLocaleDateString('ru-RU');

  return (
    <div className="mb-6 p-5 rounded-2xl liquid-bubble-plate border border-amber-400/35 space-y-4 animate-fadeIn shadow-xl relative overflow-hidden backdrop-blur-xl">
      <span className="liquid-bubble-glare" />
      <div className="flex items-center gap-3 relative z-10">
        <div className="p-2.5 liquid-bubble-secondary rounded-xl border border-amber-400/30">
          <UserCheck className="text-amber-400" size={24} />
        </div>
        <div>
          <h3 className="font-bold text-white text-lg">
            {isPartner ? 'Вы уже зарегистрированы как Резидент' : 'Вы уже зарегистрированы как Эксперт'}
          </h3>
          <p className="text-sm text-zinc-300 font-medium">
            Дата регистрации: {formatDate(reg.created_at)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm relative z-10">
        {reg.fio && (
          <div className="liquid-bubble-secondary border border-white/10 rounded-xl p-3.5">
            <span className="text-sm text-amber-300 font-semibold block mb-1">ФИО</span>
            <p className="text-white font-medium truncate">{reg.fio}</p>
          </div>
        )}
        {reg.promo && (
          <div className="liquid-bubble-secondary border border-white/10 rounded-xl p-3.5">
            <span className="text-sm text-amber-300 font-semibold block mb-1">Промокод</span>
            <p className="text-amber-400 font-mono font-bold">{reg.promo}</p>
          </div>
        )}
        {reg.status && (
          <div className="liquid-bubble-secondary border border-white/10 rounded-xl p-3.5">
            <span className="text-sm text-amber-300 font-semibold block mb-1">Статус</span>
            <p className="text-zinc-200 font-medium">{reg.status}</p>
          </div>
        )}
        {!isPartner && reg.pseudonym && (
          <div className="liquid-bubble-secondary border border-white/10 rounded-xl p-3.5">
            <span className="text-sm text-amber-300 font-semibold block mb-1">Псевдоним</span>
            <p className="text-zinc-200 font-medium">{reg.title || ''}{reg.pseudonym}</p>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 pt-2 relative z-10">
        <button
          onClick={onGoProfile}
          className="liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-md flex-1 py-3 px-4 text-sm md:text-base flex items-center justify-center gap-2 rounded-xl relative overflow-hidden hover:scale-[1.02] active:scale-95 cursor-pointer transition-all duration-300"
        >
          <span className="liquid-bubble-glare" />
          <UserCheck size={18} className="relative z-10" />
          <span className="relative z-10 font-bold">Перейти в профиль</span>
        </button>
        <button
          onClick={onReRegister}
          className="liquid-bubble-secondary border border-white/15 text-zinc-200 hover:text-white rounded-xl font-medium flex-1 py-3 px-4 flex items-center justify-center gap-2 transition-all text-sm md:text-base relative overflow-hidden hover:scale-[1.02] active:scale-95 cursor-pointer"
        >
          <span className="liquid-bubble-glare" />
          <ArrowRight size={18} className="relative z-10" />
          <span className="relative z-10 font-semibold">Повторная регистрация</span>
        </button>
      </div>
    </div>
  );
}
