import React from 'react';
import { UserRole, Language } from '@/types';
import {
  Loader2, Fingerprint, Sparkles, User, AlertCircle, ChevronDown,
  CheckCircle2, LogIn, Mail, Phone, Lock, Key, Eye, EyeOff, Send,
  ExternalLink, Upload
} from 'lucide-react';
import { MiniAudioField } from '@/components/MiniAudioField';
import { RegistrationBanner, TITLES, Tooltip } from './immigrationHelpers';

interface ImmigrationFormsProps {
  im: any;
  lang: Language;
  t: (key: string) => string;
}

export const ImmigrationForms: React.FC<ImmigrationFormsProps> = ({ im, lang, t }) => {
  const inputClass = "w-full liquid-bubble-secondary border border-white/15 focus:border-amber-400 focus:ring-1 focus:ring-amber-400/30 rounded-xl p-3 text-white outline-none transition placeholder:text-zinc-500 font-medium backdrop-blur-xl text-sm md:text-base";
  const labelClass = "block text-sm md:text-base font-semibold text-zinc-200 mb-1.5 flex items-center gap-1 flex-wrap";

  const shouldShowResidentForm = !im.partnerReg || im.showFormPartner;
  const shouldShowExpertForm = !im.expertReg || im.showFormExpert;

  if (im.authMode === 'login') {
    return (
      <div className="relative z-10 space-y-5">
        <div className="liquid-bubble-secondary border border-amber-400/40 rounded-xl p-4 text-center relative overflow-hidden">
          <span className="liquid-bubble-glare" />
          <p className="text-sm text-zinc-300 mb-2 font-medium">
            Прямой вход и авторегистрация партнеров через Telegram-бот:
          </p>
          <a
            href="https://t.me/SAVPartnerBot"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm md:text-base font-bold text-amber-300 hover:text-amber-100 transition-colors"
          >
            <Send size={18} className="text-amber-400" />
            <span>Открыть бот @SAVPartnerBot</span>
            <ExternalLink size={14} className="text-amber-400/70" />
          </a>
        </div>

        <form onSubmit={im.handleLoginSubmit} className="space-y-4">
          <div>
            <label className={labelClass}>
              Почта или логин <span className="text-amber-400">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                required
                className={inputClass + ' pl-10'}
                placeholder="name@domain.com или telegram id"
                value={im.loginIdentifier}
                onChange={e => { im.setLoginIdentifier(e.target.value); im.setLoginError(''); }}
              />
              <Mail className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
            </div>
          </div>

          <div>
            <label className={labelClass}>
              Пароль <span className="text-amber-400">*</span>
            </label>
            <div className="relative">
              <input
                type={im.showLoginPass ? 'text' : 'password'}
                required
                className={inputClass + ' pl-10 pr-10'}
                placeholder="Введите пароль"
                value={im.loginPassword}
                onChange={e => { im.setLoginPassword(e.target.value); im.setLoginError(''); }}
              />
              <Lock className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
              <button
                type="button"
                onClick={() => im.setShowLoginPass(!im.showLoginPass)}
                className="absolute right-3.5 top-3.5 text-zinc-400 hover:text-amber-300 cursor-pointer"
              >
                {im.showLoginPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center pt-1">
            <button
              type="button"
              onClick={() => { im.setShowForgotModal(true); im.setForgotEmail(im.loginIdentifier); }}
              className="text-sm text-amber-300/90 hover:text-amber-200 underline underline-offset-2 transition-colors cursor-pointer"
            >
              Забыли пароль?
            </button>
            <button
              type="button"
              onClick={() => im.setAuthMode('register')}
              className="text-sm text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              Создать новый аккаунт
            </button>
          </div>

          {im.loginError && (
            <div className="text-sm text-amber-300 liquid-bubble-secondary border border-amber-400/40 rounded-xl p-3 flex items-center gap-2">
              <AlertCircle size={16} className="text-amber-400 shrink-0" />
              <span>{im.loginError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={im.loginLoading}
            className="liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-[0_0_18px_rgba(245,158,11,0.45)] w-full py-3.5 text-base flex items-center justify-center gap-2 mt-4 rounded-xl relative overflow-hidden hover:scale-[1.02] active:scale-95 transition-all duration-300 cursor-pointer disabled:opacity-50"
          >
            <span className="liquid-bubble-glare" />
            {im.loginLoading ? (
              <>
                <Loader2 size={18} className="animate-spin relative z-10" />
                <span className="relative z-10">Выполняем вход...</span>
              </>
            ) : (
              <>
                <LogIn size={18} className="relative z-10" />
                <span className="relative z-10">Войти в партнёрский кабинет</span>
              </>
            )}
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4 mb-6 relative z-10">
        <button
          type="button"
          onClick={() => im.setRole(UserRole.RESIDENT)}
          className={`p-4 rounded-xl transition-all text-left relative overflow-hidden backdrop-blur-xl cursor-pointer hover:scale-[1.02] active:scale-95 duration-300 border ${
            im.role === UserRole.RESIDENT
              ? 'liquid-bubble-gold text-amber-950 font-bold border-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.4)]'
              : 'liquid-bubble-secondary text-zinc-200 hover:text-white border-white/10 hover:border-amber-400/40'
          }`}
        >
          <span className="liquid-bubble-glare" />
          {im.partnerReg && (
            <CheckCircle2 size={18} className={`absolute top-2 right-2 relative z-10 ${im.role === UserRole.RESIDENT ? 'text-amber-950' : 'text-amber-400'}`} />
          )}
          <div className={`font-bold text-sm md:text-base mb-1 relative z-10 ${im.role === UserRole.RESIDENT ? 'text-amber-950' : 'text-white'}`}>{t('imm_role_res')}</div>
          <div className={`text-sm relative z-10 font-medium ${im.role === UserRole.RESIDENT ? 'text-amber-900' : 'text-zinc-400'}`}>{t('imm_role_res_desc')}</div>
        </button>

        <button
          type="button"
          onClick={() => im.setRole(UserRole.ARCHITECT)}
          className={`p-4 rounded-xl transition-all text-left relative overflow-hidden backdrop-blur-xl cursor-pointer hover:scale-[1.02] active:scale-95 duration-300 border ${
            im.role === UserRole.ARCHITECT
              ? 'liquid-bubble-gold text-amber-950 font-bold border-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.4)]'
              : 'liquid-bubble-secondary text-zinc-200 hover:text-white border-white/10 hover:border-amber-400/40'
          }`}
        >
          <span className="liquid-bubble-glare" />
          {im.expertReg && (
            <CheckCircle2 size={18} className={`absolute top-2 right-2 relative z-10 ${im.role === UserRole.ARCHITECT ? 'text-amber-950' : 'text-amber-400'}`} />
          )}
          <div className={`font-bold text-sm md:text-base mb-1 relative z-10 ${im.role === UserRole.ARCHITECT ? 'text-amber-950' : 'text-white'}`}>{t('imm_role_exp')}</div>
          <div className={`text-sm relative z-10 font-medium ${im.role === UserRole.ARCHITECT ? 'text-amber-900' : 'text-zinc-400'}`}>{t('imm_role_exp_desc')}</div>
        </button>
      </div>

      {im.role === UserRole.RESIDENT && (
        <div className="relative z-10">
          {im.partnerReg && !im.showFormPartner && (
            <RegistrationBanner
              reg={im.partnerReg}
              lang={lang}
              onReRegister={() => im.prefillPartnerForm(im.partnerReg)}
              onGoProfile={() => im.navigate(im.profilePath)}
            />
          )}

          {shouldShowResidentForm && (
            <form onSubmit={im.handleResidentSubmit} className="space-y-4">
              {im.showFormPartner && (
                <div className="text-sm text-amber-300 liquid-bubble-secondary border border-amber-400/30 rounded-xl p-3 flex items-center gap-2">
                  <AlertCircle size={16} className="text-amber-400 shrink-0" />
                  Повторная регистрация. Данные предзаполнены из предыдущей заявки.
                </div>
              )}

              <div>
                <label className={labelClass}>
                  ФИО <span className="text-amber-400">*</span>
                  <Tooltip text="Фамилия Имя Отчество" />
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    className={inputClass + ' pl-10'}
                    placeholder="Иванов Иван Иванович"
                    value={im.resFio}
                    onChange={e => im.setResFio(e.target.value)}
                  />
                  <User className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Промокод <span className="text-amber-400">*</span>
                  <Tooltip text="Придумайте свой уникальный промокод. Клиенты получат скидку 5% при регистрации через бота. Например: IVANOV" />
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    className={inputClass + ' pl-10 font-mono text-amber-400 font-bold'}
                    placeholder="IVANOV"
                    value={im.resPromo}
                    onChange={e => { im.setResPromo(e.target.value); im.setPromoError(''); }}
                  />
                  <Fingerprint className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                </div>
                {im.promoError && (
                  <p className="text-amber-300 text-sm mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle size={14} className="text-amber-400" />
                    {im.promoError}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass}>
                  Электронная почта <span className="text-amber-400">*</span>
                  <Tooltip text="Почта используется как логин для входа в кабинет и восстановления пароля" />
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    className={inputClass + ' pl-10'}
                    placeholder="name@domain.com"
                    value={im.resEmail}
                    onChange={e => { im.setResEmail(e.target.value); im.setAuthError(''); }}
                  />
                  <Mail className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Номер телефона <span className="text-amber-400">*</span>
                  <Tooltip text="Номер телефона для оперативной связи и подтверждения статуса партнера" />
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    required
                    className={inputClass + ' pl-10'}
                    placeholder="+7 (999) 000-00-00"
                    value={im.resPhone}
                    onChange={e => { im.setResPhone(e.target.value); im.setAuthError(''); }}
                  />
                  <Phone className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>
                    Пароль <span className="text-amber-400">*</span>
                    <Tooltip text="Придумайте надежный пароль от 6 символов" />
                  </label>
                  <div className="relative">
                    <input
                      type={im.showResPass ? 'text' : 'password'}
                      required
                      className={inputClass + ' pl-10 pr-10'}
                      placeholder="Не менее 6 знаков"
                      value={im.resPassword}
                      onChange={e => { im.setResPassword(e.target.value); im.setAuthError(''); }}
                    />
                    <Lock className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                    <button
                      type="button"
                      onClick={() => im.setShowResPass(!im.showResPass)}
                      className="absolute right-3.5 top-3.5 text-zinc-400 hover:text-amber-300 cursor-pointer"
                    >
                      {im.showResPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>
                    Повтор пароля <span className="text-amber-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={im.showResPass ? 'text' : 'password'}
                      required
                      className={inputClass + ' pl-10'}
                      placeholder="Повторите пароль"
                      value={im.resConfirmPassword}
                      onChange={e => { im.setResConfirmPassword(e.target.value); im.setAuthError(''); }}
                    />
                    <Key className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => { im.setShowForgotModal(true); im.setForgotEmail(im.resEmail); }}
                  className="text-sm text-amber-300/90 hover:text-amber-200 underline underline-offset-2 transition-colors cursor-pointer"
                >
                  Забыли пароль?
                </button>
                <button
                  type="button"
                  onClick={() => im.setAuthMode('login')}
                  className="text-sm text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  Уже есть аккаунт? Войти
                </button>
              </div>

              {im.authError && (
                <div className="text-sm text-amber-300 liquid-bubble-secondary border border-amber-400/40 rounded-xl p-3 flex items-center gap-2">
                  <AlertCircle size={16} className="text-amber-400 shrink-0" />
                  <span>{im.authError}</span>
                </div>
              )}

              <div className="liquid-bubble-secondary border border-white/10 rounded-xl p-4 space-y-2">
                <p className="text-sm text-amber-300 font-semibold">Данные из Telegram (подставляются автоматически):</p>
                {im.telegramId && (
                  <p className="text-sm text-zinc-300 flex items-center gap-2">
                    <Sparkles size={14} className="text-amber-400" />
                    Код Партнера (TG ID): <span className="font-mono text-amber-400 font-bold">{im.telegramId}</span>
                  </p>
                )}
                {im.telegramUsername && (
                  <p className="text-sm text-zinc-300 flex items-center gap-2">
                    <Sparkles size={14} className="text-amber-400" />
                    Телеграм Username: <span className="font-mono text-amber-400 font-bold">@{im.telegramUsername.replace('@', '')}</span>
                  </p>
                )}
                {!im.telegramId && !im.telegramUsername && (
                  <p className="text-sm text-zinc-400 italic font-medium">Войдите через Telegram для автоматического заполнения</p>
                )}
              </div>

              <button
                type="submit"
                disabled={im.isSubmitting}
                className="liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-[0_0_18px_rgba(245,158,11,0.45)] w-full py-3.5 text-base flex items-center justify-center gap-2 mt-2 rounded-xl relative overflow-hidden hover:scale-[1.02] active:scale-95 transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="liquid-bubble-glare" />
                {im.isSubmitting ? (
                  <>
                    <Loader2 size={18} className="animate-spin relative z-10" />
                    <span className="relative z-10">Проверяем...</span>
                  </>
                ) : (
                  <span className="relative z-10">{t('imm_btn') || 'Получить карту резидента'}</span>
                )}
              </button>
            </form>
          )}
        </div>
      )}

      {im.role === UserRole.ARCHITECT && (
        <div className="relative z-10">
          {im.expertReg && !im.showFormExpert && (
            <RegistrationBanner
              reg={im.expertReg}
              lang={lang}
              onReRegister={() => im.prefillExpertForm(im.expertReg)}
              onGoProfile={() => im.navigate(im.profilePath)}
            />
          )}

          {shouldShowExpertForm && (
            <form onSubmit={im.handleExpertSubmit} className="space-y-4">
              {im.showFormExpert && (
                <div className="text-sm text-amber-300 liquid-bubble-secondary border border-amber-400/30 rounded-xl p-3 flex items-center gap-2">
                  <AlertCircle size={16} className="text-amber-400 shrink-0" />
                  Повторная регистрация эксперта. Данные предзаполнены.
                </div>
              )}

              <div>
                <label className={labelClass}>
                  ФИО <span className="text-amber-400">*</span>
                  <Tooltip text="Фамилия Имя Отчество" />
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    className={inputClass + ' pl-10'}
                    placeholder="Иванов Иван Иванович"
                    value={im.expFio}
                    onChange={e => im.setExpFio(e.target.value)}
                  />
                  <User className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Промокод <span className="text-amber-400">*</span>
                  <Tooltip text="Уникальный промокод эксперта. Например: EXPERT_AI" />
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    className={inputClass + ' pl-10 font-mono text-amber-400 font-bold'}
                    placeholder="EXPERT_AI"
                    value={im.expPromo}
                    onChange={e => { im.setExpPromo(e.target.value); im.setPromoError(''); }}
                  />
                  <Fingerprint className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                </div>
                {im.promoError && (
                  <p className="text-amber-300 text-sm mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle size={14} className="text-amber-400" />
                    {im.promoError}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass}>
                  Электронная почта <span className="text-amber-400">*</span>
                  <Tooltip text="Почта используется для входа в кабинет эксперта и восстановления пароля" />
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    className={inputClass + ' pl-10'}
                    placeholder="name@domain.com"
                    value={im.expEmail}
                    onChange={e => { im.setExpEmail(e.target.value); im.setAuthError(''); }}
                  />
                  <Mail className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Номер телефона <span className="text-amber-400">*</span>
                  <Tooltip text="Номер телефона для оперативной связи с заказчиками и координаторами" />
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    required
                    className={inputClass + ' pl-10'}
                    placeholder="+7 (999) 000-00-00"
                    value={im.expPhone}
                    onChange={e => { im.setExpPhone(e.target.value); im.setAuthError(''); }}
                  />
                  <Phone className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>
                    Пароль <span className="text-amber-400">*</span>
                    <Tooltip text="Придумайте надежный пароль от 6 символов" />
                  </label>
                  <div className="relative">
                    <input
                      type={im.showExpPass ? 'text' : 'password'}
                      required
                      className={inputClass + ' pl-10 pr-10'}
                      placeholder="Не менее 6 знаков"
                      value={im.expPassword}
                      onChange={e => { im.setExpPassword(e.target.value); im.setAuthError(''); }}
                    />
                    <Lock className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                    <button
                      type="button"
                      onClick={() => im.setShowExpPass(!im.showExpPass)}
                      className="absolute right-3.5 top-3.5 text-zinc-400 hover:text-amber-300 cursor-pointer"
                    >
                      {im.showExpPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>
                    Повтор пароля <span className="text-amber-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={im.showExpPass ? 'text' : 'password'}
                      required
                      className={inputClass + ' pl-10'}
                      placeholder="Повторите пароль"
                      value={im.expConfirmPassword}
                      onChange={e => { im.setExpConfirmPassword(e.target.value); im.setAuthError(''); }}
                    />
                    <Key className="absolute left-3.5 top-3.5 text-amber-400/60" size={18} />
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => { im.setShowForgotModal(true); im.setForgotEmail(im.expEmail); }}
                  className="text-sm text-amber-300/90 hover:text-amber-200 underline underline-offset-2 transition-colors cursor-pointer"
                >
                  Забыли пароль?
                </button>
                <button
                  type="button"
                  onClick={() => im.setAuthMode('login')}
                  className="text-sm text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  Уже есть аккаунт? Войти
                </button>
              </div>

              {im.authError && (
                <div className="text-sm text-amber-300 liquid-bubble-secondary border border-amber-400/40 rounded-xl p-3 flex items-center gap-2">
                  <AlertCircle size={16} className="text-amber-400 shrink-0" />
                  <span>{im.authError}</span>
                </div>
              )}

              <div className="liquid-bubble-secondary p-3.5 rounded-2xl border border-white/10">
                <label className={labelClass + ' mb-2'}>
                  Фото / Аватарка эксперта
                  <Tooltip text="Загрузите фото или изображение профиля. Оно будет отображаться в списках выбора экспертов и в вашем кабинете." />
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border border-amber-400/40 bg-zinc-900/90 flex items-center justify-center shrink-0 relative shadow-inner">
                    {im.expAvatar ? (
                      <img src={im.expAvatar} alt="Аватар эксперта" className="w-full h-full object-cover" />
                    ) : (
                      <User size={30} className="text-amber-400/60" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <label className="liquid-bubble-gold text-amber-950 px-3.5 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-2 border border-amber-300 shadow-md cursor-pointer hover:scale-[1.02] active:scale-95 transition-all w-fit">
                      <Upload size={16} />
                      <span>{im.expAvatar ? 'Изменить фото' : 'Загрузить аватар'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={im.handleAvatarUpload}
                      />
                    </label>
                    <p className="text-sm text-zinc-400 mt-1.5 font-medium">PNG, JPG, WebP до 8 МБ</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>
                    Псевдоним <span className="text-amber-400">*</span>
                    <Tooltip text="Выберите кодовое имя эксперта" />
                  </label>
                  <div className="relative">
                    <select
                      required
                      className={inputClass + ' appearance-none pr-8 bg-zinc-900/80'}
                      value={im.expPseudonym}
                      onChange={e => im.setExpPseudonym(e.target.value)}
                    >
                      <option value="" className="bg-zinc-900 text-white">Выберите...</option>
                      {im.pseudonymOptions.map((p: string) => <option key={p} value={p} className="bg-zinc-900 text-white">{p}</option>)}
                      <option value="Другое" className="bg-zinc-900 text-white">Другое</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-3.5 text-amber-400/60 pointer-events-none" size={16} />
                  </div>
                  {im.expPseudonym === 'Другое' && (
                    <input
                      type="text"
                      required
                      className={inputClass + ' mt-2'}
                      placeholder="Ваш вариант"
                      value={im.expPseudonymCustom}
                      onChange={e => im.setExpPseudonymCustom(e.target.value)}
                    />
                  )}
                </div>

                <div>
                  <label className={labelClass}>
                    Обращение <span className="text-amber-400">*</span>
                    <Tooltip text={'Dr. – доктор\nMr. – мистер\nMrs. – миссис\nMs. – мисс\nPr. – профессор'} />
                  </label>
                  <div className="relative">
                    <select
                      required
                      className={inputClass + ' appearance-none pr-8 bg-zinc-900/80'}
                      value={im.expTitle}
                      onChange={e => im.setExpTitle(e.target.value)}
                    >
                      {TITLES.map(title => <option key={title} value={title} className="bg-zinc-900 text-white">{title}</option>)}
                    </select>
                    <ChevronDown className="absolute right-3 top-3.5 text-amber-400/60 pointer-events-none" size={16} />
                  </div>
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Инструменты
                  <Tooltip text="CRM, телефония, конструкторы ботов, LLM и другие инструменты" />
                </label>
                <MiniAudioField
                  multiline
                  rows={3}
                  placeholder="amoCRM, Bitrix24, n8n, OpenAI, ManyChat..."
                  value={im.expTools}
                  onChange={val => im.setExpTools(val)}
                  className={inputClass + ' p-3 min-h-[85px]'}
                />
              </div>

              <div>
                <label className={labelClass}>
                  Сферы деятельности
                  <Tooltip text="Отрасли, в которых у вас есть реальный опыт работы" />
                </label>
                <MiniAudioField
                  multiline
                  rows={2}
                  placeholder="E-commerce, недвижимость, медицина, образование..."
                  value={im.expSpheres}
                  onChange={val => im.setExpSpheres(val)}
                  className={inputClass + ' p-3 min-h-[70px]'}
                />
              </div>

              <div>
                <label className={labelClass}>
                  Кейсы и боты
                  <Tooltip text="Примеры реализованных решений" />
                </label>
                <MiniAudioField
                  multiline
                  rows={3}
                  placeholder="Чат-бот для записи клиентов, автоворонка продаж..."
                  value={im.expCases}
                  onChange={val => im.setExpCases(val)}
                  className={inputClass + ' p-3 min-h-[85px]'}
                />
              </div>

              <div>
                <label className={labelClass}>
                  Дополнительная информация
                </label>
                <MiniAudioField
                  multiline
                  rows={2}
                  placeholder="Опыт, портфолио, ссылки на проекты..."
                  value={im.expOther}
                  onChange={val => im.setExpOther(val)}
                  className={inputClass + ' p-3 min-h-[70px]'}
                />
              </div>

              <div className="liquid-bubble-secondary border border-white/10 rounded-xl p-4 space-y-2">
                <p className="text-sm text-amber-300 font-semibold">Данные из Telegram (подставляются автоматически):</p>
                {im.telegramId && (
                  <p className="text-sm text-zinc-300 flex items-center gap-2">
                    <Sparkles size={14} className="text-amber-400" />
                    Код Партнера (TG ID): <span className="font-mono text-amber-400 font-bold">{im.telegramId}</span>
                  </p>
                )}
                {im.telegramUsername && (
                  <p className="text-sm text-zinc-300 flex items-center gap-2">
                    <Sparkles size={14} className="text-amber-400" />
                    Телеграм Username: <span className="font-mono text-amber-400 font-bold">@{im.telegramUsername.replace('@', '')}</span>
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={im.isSubmitting}
                className="liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-[0_0_18px_rgba(245,158,11,0.45)] w-full py-3.5 text-base flex items-center justify-center gap-2 mt-2 rounded-xl relative overflow-hidden hover:scale-[1.02] active:scale-95 transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="liquid-bubble-glare" />
                {im.isSubmitting ? (
                  <>
                    <Loader2 size={18} className="animate-spin relative z-10" />
                    <span className="relative z-10">Проверяем...</span>
                  </>
                ) : (
                  <span className="relative z-10">{t('imm_btn_exp') || 'Подать заявку эксперта'}</span>
                )}
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
};
