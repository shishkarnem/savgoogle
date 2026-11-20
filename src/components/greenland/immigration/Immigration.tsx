import React from 'react';
import { UserRole, Language } from '@/types';
import { Loader2, Download, X, AlertCircle, CheckCircle2, UserCheck, LogIn, Mail, Key, Send } from 'lucide-react';
import { ResidentCard } from '../ResidentCard';
import { TelegramProfile } from '@/hooks/useTelegramUser';
import { useImmigration } from './useImmigration';
import { ImmigrationForms } from './ImmigrationForms';

interface ImmigrationProps {
  lang: Language;
  t: (key: string) => string;
  tgProfile?: TelegramProfile | null;
}

export const Immigration: React.FC<ImmigrationProps> = ({ lang, t, tgProfile }) => {
  const im = useImmigration(tgProfile);
  const inputClass = "w-full liquid-bubble-secondary border border-white/15 focus:border-amber-400 focus:ring-1 focus:ring-amber-400/30 rounded-xl p-3 text-white outline-none transition placeholder:text-zinc-500 font-medium backdrop-blur-xl text-sm md:text-base";
  const labelClass = "block text-sm md:text-base font-semibold text-zinc-200 mb-1.5 flex items-center gap-1 flex-wrap";

  if (im.regLoading) {
    return (
      <div className="container mx-auto px-4 py-8 min-h-[60vh] flex items-center justify-center">
        <Loader2 size={48} className="animate-spin text-amber-400" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-4 min-h-[70vh] flex items-center justify-center">
      {im.step === 'form' && (
        <div className="liquid-bubble-plate border border-amber-400/35 rounded-2xl max-w-2xl w-full p-6 md:p-10 relative overflow-hidden shadow-2xl backdrop-blur-xl">
          <span className="liquid-bubble-glare" />
          <h2 className="text-2xl md:text-3xl font-bold text-center mb-2 bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent relative z-10">
            {t('imm_title') || 'Иммиграционный центр ИИ-Гренландии'}
          </h2>
          <p className="text-zinc-300 text-center mb-6 text-sm md:text-base font-medium relative z-10">
            {t('imm_subtitle') || 'Заполните заявку для получения статуса и личной карты'}
          </p>

          <div className="grid grid-cols-2 gap-3 mb-6 relative z-10">
            <button
              type="button"
              onClick={() => im.setAuthMode('register')}
              className={`py-3 px-4 rounded-xl font-bold text-sm md:text-base flex items-center justify-center gap-2 relative overflow-hidden transition-all duration-300 border cursor-pointer ${
                im.authMode === 'register'
                  ? 'liquid-bubble-gold text-amber-950 border-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.4)]'
                  : 'liquid-bubble-secondary text-zinc-300 hover:text-white border-white/10 hover:border-amber-400/30'
              }`}
            >
              <span className="liquid-bubble-glare" />
              <UserCheck size={18} className="relative z-10" />
              <span className="relative z-10">Регистрация</span>
            </button>

            <button
              type="button"
              onClick={() => im.setAuthMode('login')}
              className={`py-3 px-4 rounded-xl font-bold text-sm md:text-base flex items-center justify-center gap-2 relative overflow-hidden transition-all duration-300 border cursor-pointer ${
                im.authMode === 'login'
                  ? 'liquid-bubble-gold text-amber-950 border-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.4)]'
                  : 'liquid-bubble-secondary text-zinc-300 hover:text-white border-white/10 hover:border-amber-400/30'
              }`}
            >
              <span className="liquid-bubble-glare" />
              <LogIn size={18} className="relative z-10" />
              <span className="relative z-10">Вход в кабинет</span>
            </button>
          </div>

          <ImmigrationForms im={im} lang={lang} t={t} />
        </div>
      )}

      {im.step === 'processing' && (
        <div className="text-center py-12">
          <Loader2 size={56} className="animate-spin text-amber-400 mx-auto mb-4" />
          <h3 className="text-2xl font-bold bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent">{t('imm_processing') || 'Создание личной Green Card...'}</h3>
        </div>
      )}

      {im.step === 'card' && (
        <div className="flex flex-col items-center">
          <ResidentCard
            ref={im.cardRef}
            fio={im.role === UserRole.RESIDENT ? im.resFio : im.expFio}
            promo={im.generatedCode}
            rank={im.role === UserRole.RESIDENT ? 'Резидент' : 'Архитектор'}
            type={im.role === UserRole.RESIDENT ? 'Партнер' : 'Эксперт'}
          />
          <div className="mt-6 text-center max-w-md w-full px-4 space-y-3">
            <h3 className="text-2xl font-bold bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent mb-2">{t('imm_success') || 'Green Card успешно создана!'}</h3>
            <button
              onClick={im.handleDownloadCard}
              disabled={im.isDownloading}
              className="liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-[0_0_18px_rgba(245,158,11,0.45)] w-full py-3.5 text-base flex items-center justify-center gap-2 rounded-xl relative overflow-hidden hover:scale-[1.02] active:scale-95 transition-all duration-300 cursor-pointer"
            >
              <span className="liquid-bubble-glare" />
              {im.isDownloading ? <><Loader2 size={18} className="animate-spin relative z-10" /> <span className="relative z-10">Генерация файла...</span></> : <><Download size={18} className="relative z-10" /> <span className="relative z-10">Скачать карту (PNG)</span></>}
            </button>
            <button
              onClick={() => im.navigate(im.profilePath)}
              className="liquid-bubble-secondary border border-white/15 text-zinc-200 hover:text-white rounded-xl font-medium w-full py-3.5 flex items-center justify-center gap-2 transition-all text-sm md:text-base relative overflow-hidden hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              <span className="liquid-bubble-glare" />
              <UserCheck size={18} className="relative z-10" />
              <span className="relative z-10 font-semibold">Перейти в личный кабинет</span>
            </button>
            <a
              href="https://t.me/SAVPartnerBot"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-bubble-secondary border border-amber-400/40 text-amber-300 hover:text-white rounded-xl font-medium w-full py-3.5 flex items-center justify-center gap-2 transition-all text-sm md:text-base relative overflow-hidden hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              <span className="liquid-bubble-glare" />
              <Send size={18} className="text-amber-400 relative z-10" />
              <span className="relative z-10 font-semibold">Войти в Telegram MiniApp @SAVPartnerBot</span>
            </a>
          </div>
        </div>
      )}

      {im.showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="liquid-bubble-plate border border-amber-400/40 rounded-2xl max-w-md w-full p-6 relative overflow-hidden shadow-2xl">
            <span className="liquid-bubble-glare" />
            <button
              onClick={() => { im.setShowForgotModal(false); im.setForgotMessage(''); im.setForgotError(''); }}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white relative z-10 p-1 rounded-lg cursor-pointer"
            >
              <X size={20} />
            </button>

            <h3 className="text-xl font-bold text-amber-300 mb-2 relative z-10 flex items-center gap-2">
              <Key size={20} className="text-amber-400" />
              <span>Восстановление пароля</span>
            </h3>
            <p className="text-sm text-zinc-300 mb-4 relative z-10 font-medium">
              Укажите email, привязанный к вашему аккаунту. Мы вышлем временный пароль для входа.
            </p>

            <form onSubmit={im.handleForgotPasswordSubmit} className="space-y-4 relative z-10">
              <div>
                <label className={labelClass}>
                  Электронная почта <span className="text-amber-400">*</span>
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    className={inputClass + ' pl-10'}
                    placeholder="name@domain.com"
                    value={im.forgotEmail}
                    onChange={e => { im.setForgotEmail(e.target.value); im.setForgotError(''); }}
                  />
                  <Mail className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                </div>
              </div>

              {im.forgotMessage && (
                <div className="text-sm text-amber-300 liquid-bubble-secondary border border-amber-400/40 rounded-xl p-3 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-amber-400 shrink-0" />
                  <span>{im.forgotMessage}</span>
                </div>
              )}

              {im.forgotError && (
                <div className="text-sm text-amber-300 liquid-bubble-secondary border border-amber-400/40 rounded-xl p-3 flex items-center gap-2">
                  <AlertCircle size={16} className="text-amber-400 shrink-0" />
                  <span>{im.forgotError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={im.forgotLoading}
                className="liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-md w-full py-3 text-sm md:text-base flex items-center justify-center gap-2 rounded-xl relative overflow-hidden hover:scale-[1.02] active:scale-95 transition-all duration-300 cursor-pointer disabled:opacity-50"
              >
                <span className="liquid-bubble-glare" />
                {im.forgotLoading ? (
                  <>
                    <Loader2 size={18} className="animate-spin relative z-10" />
                    <span className="relative z-10">Отправляем...</span>
                  </>
                ) : (
                  <>
                    <Send size={16} className="relative z-10" />
                    <span className="relative z-10">Отправить пароль на почту</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {im.cardModalData && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="liquid-bubble-plate border border-amber-400/40 rounded-2xl p-6 md:p-8 max-w-lg w-full relative overflow-hidden backdrop-blur-2xl shadow-2xl space-y-6 text-center">
            <span className="liquid-bubble-glare" />

            <div className="flex justify-between items-center relative z-10">
              <h3 className="text-xl font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 bg-clip-text text-transparent">
                Ваша Green Card успешно создана!
              </h3>
              <button
                onClick={() => im.setCardModalData(null)}
                className="p-2 rounded-xl text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="relative z-10 p-2 rounded-2xl bg-black/40 border border-amber-400/30 overflow-hidden shadow-2xl">
              <img
                src={im.cardModalData.dataUrl}
                alt="Green Card"
                className="w-full h-auto rounded-xl object-contain shadow-lg"
              />
            </div>

            <div className="space-y-2 relative z-10">
              <p className="text-sm text-zinc-300">
                Изображение сохранено в галерею на сервере и скачано на ваше устройство.
              </p>
              {im.cardModalData.galleryUrl && (
                <div className="p-2.5 rounded-xl bg-black/50 border border-white/10 flex items-center justify-between gap-2 text-sm">
                  <span className="font-mono text-amber-300 truncate">{im.cardModalData.galleryUrl}</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(
                        im.cardModalData!.galleryUrl.startsWith('http')
                          ? im.cardModalData!.galleryUrl
                          : `${window.location.origin}${im.cardModalData!.galleryUrl}`
                      );
                    }}
                    className="liquid-bubble-secondary px-2.5 py-1 rounded-lg text-amber-300 text-sm shrink-0 cursor-pointer"
                  >
                    Копировать ссылку
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-center gap-3 relative z-10 pt-2">
              <a
                href={im.cardModalData.dataUrl}
                download={im.cardModalData.fileName}
                className="liquid-bubble-gold px-6 py-2.5 rounded-xl text-sm font-bold text-amber-950 border border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.4)] inline-flex items-center gap-2 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
              >
                <Download size={16} />
                <span>Скачать повторно</span>
              </a>
              <button
                onClick={() => im.setCardModalData(null)}
                className="liquid-bubble-secondary px-5 py-2.5 rounded-xl text-sm font-semibold text-zinc-300 hover:text-white border border-white/15 cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
