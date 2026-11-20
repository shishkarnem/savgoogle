import React from 'react';
import {
  Download, Copy, Loader2, Briefcase, Award,
  Camera, Check, AlertCircle, X, Mail, Send,
  Eye, EyeOff, Lock, Key, ShieldCheck, Bot, Link, ExternalLink, UserCircle
} from 'lucide-react';

interface ProfileModalsProps {
  p: any;
}

export const ProfileEditAndCardModals: React.FC<ProfileModalsProps> = ({ p }) => {
  return (
    <>
      {p.showEditModal && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center p-2 sm:p-4 bg-transparent animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget) p.setShowEditModal(false);
          }}
        >
          <div className="liquid-bubble-plate border border-amber-400/40 rounded-3xl max-w-2xl w-full max-h-[88vh] flex flex-col relative overflow-hidden backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] my-auto">
            <div className="flex items-center justify-between border-b border-amber-400/20 px-6 py-3.5 bg-black/30 shrink-0 relative z-10">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-lg md:text-xl font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 bg-clip-text text-transparent">
                    Редактирование профиля
                  </h3>
                  <span className={`text-sm px-2.5 py-0.5 rounded-full font-semibold border ${
                    p.isExpert
                      ? 'bg-amber-400/15 text-amber-200 border-amber-400/40'
                      : 'bg-white/10 text-zinc-200 border-white/20'
                  }`}>
                    {p.isExpert ? 'Эксперт' : 'Партнер'}
                  </span>
                </div>
                <p className="text-sm text-zinc-400">
                  Настройки профиля и привязка к боту @SAVPartnerBot
                </p>
              </div>
              <button
                type="button"
                onClick={() => p.setShowEditModal(false)}
                className="p-2 rounded-xl text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form ref={p.editFormRef} id="edit-profile-form" onSubmit={p.handleSaveProfileSubmit} className="flex-1 overflow-y-auto px-6 py-4 space-y-4 custom-scrollbar relative z-10">
              {p.saveSuccessMsg && (
                <div className="p-3.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 text-sm font-medium flex items-center gap-2 animate-fadeIn">
                  <Check size={18} className="text-amber-400 shrink-0" />
                  <span>{p.saveSuccessMsg}</span>
                </div>
              )}

              {p.saveErrorMsg && (
                <div className="p-3.5 rounded-xl bg-black/40 border border-amber-400/40 text-amber-300 text-sm font-medium flex items-center gap-2 animate-fadeIn">
                  <AlertCircle size={18} className="text-amber-400 shrink-0" />
                  <span>{p.saveErrorMsg}</span>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-black/20 border border-amber-400/25 space-y-3">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-zinc-900 border-2 border-amber-400 overflow-hidden shrink-0 relative shadow-md">
                    {p.editPhotoUrl ? (
                      <img
                        src={p.editPhotoUrl}
                        alt="Avatar"
                        className="w-full h-full object-cover partner-gold-sepia-filter"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xl font-bold text-amber-400">
                        {p.editFio.charAt(0) || 'A'}
                      </div>
                    )}
                    {p.isUploadingAvatar && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <Loader2 size={18} className="animate-spin text-amber-400" />
                      </div>
                    )}
                  </div>

                  <div className="flex-grow space-y-1">
                    <p className="text-sm font-semibold text-white">Аватарка резидента</p>
                    <p className="text-sm text-zinc-400">
                      Отображается в профиле и на вашей цифровой карте
                    </p>
                    <input
                      ref={p.avatarInputRef}
                      type="file"
                      accept="image/*"
                      onChange={p.handleAvatarFileSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => p.avatarInputRef.current?.click()}
                      disabled={p.isUploadingAvatar}
                      className="liquid-bubble-secondary px-3.5 py-1.5 rounded-lg text-sm font-semibold text-amber-200 border border-amber-400/30 flex items-center gap-1.5 cursor-pointer mt-1 hover:border-amber-400/60 transition-all"
                    >
                      <Camera size={14} />
                      <span>{p.isUploadingAvatar ? 'Загрузка...' : 'Выбрать фото'}</span>
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-amber-400/15 space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-zinc-300 font-medium flex items-center gap-1.5">
                      <Link size={13} className="text-amber-400" />
                      <span>Ссылка на аватар</span>
                    </span>
                    <span className="text-amber-300 flex items-center gap-1">
                      <Check size={12} className="text-amber-400" />
                      <span>Связано с базой данных</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={p.editPhotoUrl}
                      onChange={(e) => p.setEditPhotoUrl(e.target.value)}
                      placeholder="Ссылка появится после загрузки фото"
                      className="w-full px-3 py-1.5 bg-black/30 border border-white/15 rounded-lg text-sm font-mono text-zinc-200 focus:outline-none focus:border-amber-400"
                    />
                    {p.editPhotoUrl && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(p.editPhotoUrl);
                            p.setCopiedAvatarUrl(true);
                            setTimeout(() => p.setCopiedAvatarUrl(false), 2000);
                          }}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-300 border border-white/10 shrink-0 cursor-pointer"
                          title="Скопировать ссылку"
                        >
                          <Copy size={14} />
                        </button>
                        <a
                          href={p.editPhotoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-300 border border-white/10 shrink-0 cursor-pointer"
                          title="Открыть в новой вкладке"
                        >
                          <ExternalLink size={14} />
                        </a>
                      </>
                    )}
                  </div>
                  {p.copiedAvatarUrl && (
                    <p className="text-sm text-amber-300 font-medium animate-fadeIn">Ссылка на аватар скопирована в буфер</p>
                  )}
                  <p className="text-sm text-zinc-400">
                    Фотография сохраняется на сервере и синхронизируется с профилем резидента
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-black/20 border border-amber-400/25 space-y-3">
                <div className="flex items-center justify-between border-b border-amber-400/15 pb-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={16} className="text-amber-400" />
                    <span className="text-sm font-bold text-amber-200">Статус резидента в системе</span>
                  </div>
                  <span className="text-sm text-zinc-400">Фиксированные системные данные</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-black/25 border border-white/10 space-y-1">
                    <span className="text-sm text-zinc-400 block">Тип аккаунта</span>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                      <span>{p.editType || (p.isExpert ? 'Эксперт' : 'Партнер')}</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-black/25 border border-white/10 space-y-1">
                    <span className="text-sm text-zinc-400 block">Ранг в сообществе</span>
                    <div className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                      <Award size={14} className="text-amber-400 shrink-0" />
                      <span>{p.editRank || 'Резидент'}</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-black/25 border border-white/10 space-y-1">
                    <span className="text-sm text-zinc-400 block">Ваш промокод</span>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-mono font-bold text-amber-200">
                        {p.editPromo || p.user.promo}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(p.editPromo || p.user.promo);
                          p.setSaveSuccessMsg('Промокод скопирован в буфер');
                          setTimeout(() => p.setSaveSuccessMsg(''), 2000);
                        }}
                        className="text-sm text-amber-400 hover:text-amber-300 p-1 hover:bg-white/5 rounded cursor-pointer"
                        title="Скопировать"
                      >
                        <Copy size={13} />
                      </button>
                    </div>
                  </div>
                </div>

                {p.isAdmin && (
                  <div className="pt-2 border-t border-amber-400/15">
                    <p className="text-sm text-amber-400 font-semibold mb-2">Административный доступ (изменение ранга и типа):</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-sm text-zinc-300 block mb-1">Ранг (Админ):</label>
                        <select
                          value={p.editRank}
                          onChange={(e) => p.setEditRank(e.target.value)}
                          className="w-full px-3 py-1.5 bg-black/60 border border-amber-400/40 rounded-lg text-white text-sm"
                        >
                          <option value="Резидент">Резидент</option>
                          <option value="Партнер">Партнер</option>
                          <option value="Мастер">Мастер</option>
                          <option value="Амбассадор">Амбассадор</option>
                          <option value="Канцлер">Канцлер</option>
                          <option value="Архитектор">Архитектор</option>
                          <option value="Министр">Министр</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-sm text-zinc-300 block mb-1">Тип (Админ):</label>
                        <select
                          value={p.editType}
                          onChange={(e) => p.setEditType(e.target.value)}
                          className="w-full px-3 py-1.5 bg-black/60 border border-amber-400/40 rounded-lg text-white text-sm"
                        >
                          <option value="Партнер">Партнер</option>
                          <option value="Эксперт">Эксперт</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-bold text-amber-200 flex items-center gap-2 border-b border-amber-400/20 pb-2">
                  <UserCircle size={16} className="text-amber-400" />
                  <span>Контактные и личные данные</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-zinc-200 mb-1">
                      ФИО <span className="text-amber-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={p.editFio}
                      onChange={(e) => p.setEditFio(e.target.value)}
                      placeholder="Иванов Иван Иванович"
                      className="w-full px-3.5 py-2.5 bg-black/50 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-200 mb-1">Email</label>
                    <input
                      type="email"
                      value={p.editEmail}
                      onChange={(e) => p.setEditEmail(e.target.value)}
                      placeholder="user@example.com"
                      className="w-full px-3.5 py-2.5 bg-black/50 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-200 mb-1">Телефон</label>
                    <input
                      type="text"
                      value={p.editPhone}
                      onChange={(e) => p.setEditPhone(e.target.value)}
                      placeholder="+7 999 000-00-00"
                      className="w-full px-3.5 py-2.5 bg-black/50 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-200 mb-1">Telegram</label>
                    <input
                      type="text"
                      value={p.editTelegram}
                      onChange={(e) => p.setEditTelegram(e.target.value)}
                      placeholder="@username"
                      className="w-full px-3.5 py-2.5 bg-black/50 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-200 mb-1">Город / Регион</label>
                    <input
                      type="text"
                      value={p.editCity}
                      onChange={(e) => p.setEditCity(e.target.value)}
                      placeholder="Москва, Санкт-Петербург..."
                      className="w-full px-3.5 py-2.5 bg-black/50 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-black/20 border border-amber-400/25 space-y-3.5">
                <div className="flex items-center justify-between border-b border-amber-400/15 pb-2">
                  <div className="flex items-center gap-2">
                    <Bot size={18} className="text-amber-400" />
                    <span className="text-sm font-bold text-amber-200">Подключение Telegram ID (@SAVPartnerBot)</span>
                  </div>
                  <span className={`text-sm px-2.5 py-0.5 rounded-full font-semibold border ${
                    p.editTelegramId && /^\d+$/.test(p.editTelegramId.trim())
                      ? 'bg-amber-400/15 text-amber-200 border-amber-400/40'
                      : 'bg-white/10 text-zinc-300 border-white/20'
                  }`}>
                    {p.editTelegramId && /^\d+$/.test(p.editTelegramId.trim()) ? 'ID указан' : 'Ожидает привязки'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-black/25 border border-amber-400/20 space-y-2 text-sm text-zinc-300">
                  <p className="font-semibold text-amber-200 flex items-center gap-1.5">
                    <span>Инструкция для привязки аккаунта в боте:</span>
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-sm text-zinc-300 pl-1 leading-relaxed">
                    <li>
                      Перейдите в официального партнерского бота{' '}
                      <a
                        href="https://t.me/SAVPartnerBot"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-amber-400 underline font-semibold hover:text-amber-300"
                      >
                        @SAVPartnerBot
                      </a>
                    </li>
                    <li>Нажмите кнопку <b>«Запустить» (/start)</b> в диалоге с ботом</li>
                    <li>Бот зарегистрирует вас в системе и отправит ваш личный цифровой <b>Telegram ID</b></li>
                    <li>Скопируйте полученный номер, вставьте в поле ниже и сохраните профиль</li>
                  </ol>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-zinc-200">
                    Ваш цифровой Telegram ID
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={p.editTelegramId}
                        onChange={(e) => p.setEditTelegramId(e.target.value)}
                        placeholder="Например: 169262990"
                        className="w-full px-3.5 py-2.5 bg-black/30 border border-amber-400/30 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-amber-400 transition-colors"
                      />
                      {p.editTelegramId && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(p.editTelegramId);
                            p.setCopiedTgId(true);
                            setTimeout(() => p.setCopiedTgId(false), 2000);
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-amber-400 hover:text-amber-300 p-1 hover:bg-white/5 rounded cursor-pointer"
                          title="Скопировать Telegram ID"
                        >
                          <Copy size={14} />
                        </button>
                      )}
                    </div>
                    <a
                      href="https://t.me/SAVPartnerBot"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="liquid-bubble-secondary px-4 py-2.5 rounded-xl text-sm font-semibold text-amber-200 border border-amber-400/30 flex items-center justify-center gap-1.5 hover:border-amber-400/60 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Send size={14} className="text-amber-400" />
                      <span>Перейти в @SAVPartnerBot</span>
                      <ExternalLink size={13} />
                    </a>
                  </div>
                  {p.copiedTgId && (
                    <p className="text-sm text-amber-300 font-medium">Telegram ID скопирован в буфер</p>
                  )}
                  <p className="text-sm text-zinc-400">
                    Привязка Telegram ID необходима для мгновенного получения уведомлений о начислениях, статусах сделок и выплатах в боте @SAVPartnerBot
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-black/20 border border-amber-400/25 space-y-3.5">
                <div className="flex items-center justify-between border-b border-amber-400/15 pb-2">
                  <div className="flex items-center gap-2">
                    <Key size={18} className="text-amber-400" />
                    <span className="text-sm font-bold text-amber-200">Пароль для входа по email</span>
                  </div>
                  <span className="text-sm text-zinc-400">Вход через почту</span>
                </div>

                <p className="text-sm text-zinc-300">
                  Установите или обновите пароль для входа в кабинет по адресу электронной почты.
                </p>

                {p.passwordSuccessMsg && (
                  <div className="p-3 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 text-sm font-medium flex items-center gap-2 animate-fadeIn">
                    <Check size={16} className="text-amber-400 shrink-0" />
                    <span>{p.passwordSuccessMsg}</span>
                  </div>
                )}

                {p.passwordErrorMsg && (
                  <div className="p-3 rounded-xl bg-black/40 border border-amber-400/40 text-amber-300 text-sm font-medium flex items-center gap-2 animate-fadeIn">
                    <AlertCircle size={16} className="text-amber-400 shrink-0" />
                    <span>{p.passwordErrorMsg}</span>
                  </div>
                )}

                {p.forgotPasswordNotice && (
                  <div className="p-3 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 text-sm font-medium flex items-center gap-2 animate-fadeIn">
                    <Mail size={16} className="text-amber-400 shrink-0" />
                    <span>{p.forgotPasswordNotice}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-zinc-300 mb-1">
                      Текущий пароль <span className="text-zinc-500 font-normal">(если уже был установлен)</span>
                    </label>
                    <div className="relative">
                      <input
                        type={p.showCurrentPass ? 'text' : 'password'}
                        value={p.currentPassword}
                        onChange={(e) => p.setCurrentPassword(e.target.value)}
                        placeholder="Введите текущий пароль"
                        className="w-full px-3.5 py-2.5 pr-10 bg-black/30 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => p.setShowCurrentPass(!p.showCurrentPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-0.5 cursor-pointer"
                        title={p.showCurrentPass ? 'Скрыть пароль' : 'Показать пароль'}
                      >
                        {p.showCurrentPass ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-zinc-300 mb-1">
                        Новый пароль <span className="text-amber-400">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={p.showNewPass ? 'text' : 'password'}
                          value={p.newPassword}
                          onChange={(e) => p.setNewPassword(e.target.value)}
                          placeholder="Минимум 6 символов"
                          className="w-full px-3.5 py-2.5 pr-10 bg-black/30 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => p.setShowNewPass(!p.showNewPass)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-0.5 cursor-pointer"
                          title={p.showNewPass ? 'Скрыть пароль' : 'Показать пароль'}
                        >
                          {p.showNewPass ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-zinc-300 mb-1">
                        Повторите новый пароль <span className="text-amber-400">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={p.showConfirmPass ? 'text' : 'password'}
                          value={p.confirmPassword}
                          onChange={(e) => p.setConfirmPassword(e.target.value)}
                          placeholder="Повторите новый пароль"
                          className="w-full px-3.5 py-2.5 pr-10 bg-black/30 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => p.setShowConfirmPass(!p.showConfirmPass)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-0.5 cursor-pointer"
                          title={p.showConfirmPass ? 'Скрыть пароль' : 'Показать пароль'}
                        >
                          {p.showConfirmPass ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => p.handleChangePassword()}
                      disabled={p.isChangingPassword || !p.newPassword}
                      className="liquid-bubble-secondary px-4 py-2 rounded-xl text-sm font-semibold text-amber-200 border border-amber-400/40 flex items-center gap-1.5 hover:border-amber-400 transition-all cursor-pointer disabled:opacity-40"
                    >
                      {p.isChangingPassword ? (
                        <>
                          <Loader2 size={14} className="animate-spin text-amber-400" />
                          <span>Обновление пароля...</span>
                        </>
                      ) : (
                        <>
                          <Lock size={14} className="text-amber-400" />
                          <span>Обновить пароль</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={p.handleForgotPassword}
                      disabled={p.isSendingForgotPassword}
                      className="text-sm text-zinc-400 hover:text-amber-300 underline flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Mail size={13} className="text-amber-400" />
                      <span>{p.isSendingForgotPassword ? 'Отправка...' : 'Забыли пароль? Отправить на почту'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {p.isExpert && (
                <div className="space-y-4 pt-1 border-t border-amber-400/20 animate-fadeIn">
                  <h4 className="text-sm font-bold text-amber-200 flex items-center gap-2 border-b border-amber-400/20 pb-2">
                    <Briefcase size={16} className="text-amber-400" />
                    <span>Сведения эксперта (для каталога специалистов)</span>
                  </h4>

                  <div className="space-y-4 p-4 rounded-2xl bg-black/20 border border-amber-400/25">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-zinc-200 mb-1">Псевдоним / Бренд эксперта</label>
                        <input
                          type="text"
                          value={p.editPseudonym}
                          onChange={(e) => p.setEditPseudonym(e.target.value)}
                          placeholder="Например: Александр AI"
                          className="w-full px-3.5 py-2.5 bg-black/30 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-zinc-200 mb-1">Специализация</label>
                        <input
                          type="text"
                          value={p.editTitle}
                          onChange={(e) => p.setEditTitle(e.target.value)}
                          placeholder="Архитектор нейросетей, интегратор CRM..."
                          className="w-full px-3.5 py-2.5 bg-black/30 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-zinc-200 mb-1">Сферы деятельности</label>
                      <input
                        type="text"
                        value={p.editSpheres}
                        onChange={(e) => p.setEditSpheres(e.target.value)}
                        placeholder="Автоматизация продаж, техподдержка, голосовые роботы"
                        className="w-full px-3.5 py-2.5 bg-black/30 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-zinc-200 mb-1">Инструменты и стек</label>
                      <input
                        type="text"
                        value={p.editTools}
                        onChange={(e) => p.setEditTools(e.target.value)}
                        placeholder="Make, n8n, Python, OpenAI, Anthropic, Telegram API"
                        className="w-full px-3.5 py-2.5 bg-black/30 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-zinc-200 mb-1">Кейсы и опыт</label>
                      <textarea
                        rows={2}
                        value={p.editCases}
                        onChange={(e) => p.setEditCases(e.target.value)}
                        placeholder="Кратко опишите реализованные проекты и решения"
                        className="w-full px-3.5 py-2 bg-black/30 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-zinc-200 mb-1">Дополнительно о себе</label>
                      <textarea
                        rows={2}
                        value={p.editOther}
                        onChange={(e) => p.setEditOther(e.target.value)}
                        placeholder="Любая дополнительная информация или пожелания"
                        className="w-full px-3.5 py-2 bg-black/30 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400 transition-colors"
                      />
                    </div>
                  </div>
                </div>
              )}
            </form>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-amber-400/20 bg-black/30 shrink-0 relative z-10">
              <button
                type="button"
                onClick={() => p.setShowEditModal(false)}
                className="liquid-bubble-secondary px-5 py-2.5 rounded-xl text-sm font-semibold text-zinc-300 hover:text-white border border-white/15 cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                form="edit-profile-form"
                disabled={p.isSavingProfile}
                className="liquid-bubble-gold px-6 py-2.5 rounded-xl text-sm font-bold text-amber-950 border border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.4)] flex items-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50"
              >
                <span className="liquid-bubble-glare" />
                {p.isSavingProfile ? (
                  <>
                    <Loader2 size={16} className="animate-spin relative z-10" />
                    <span className="relative z-10">Сохранение...</span>
                  </>
                ) : (
                  <>
                    <Check size={16} className="relative z-10" />
                    <span className="relative z-10">Сохранить изменения</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {p.cardModalData && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/35 backdrop-blur-sm animate-fadeIn">
          <div className="liquid-bubble-plate border border-amber-400/40 rounded-2xl p-6 md:p-8 max-w-lg w-full relative overflow-hidden backdrop-blur-2xl shadow-2xl space-y-6 text-center">
            <span className="liquid-bubble-glare" />

            <div className="flex justify-between items-center relative z-10">
              <h3 className="text-xl font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 bg-clip-text text-transparent">
                Ваша Green Card успешно создана!
              </h3>
              <button
                onClick={() => p.setCardModalData(null)}
                className="p-2 rounded-xl text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="relative z-10 p-2 rounded-2xl bg-black/20 border border-amber-400/30 overflow-hidden shadow-2xl">
              <img
                src={p.cardModalData.dataUrl}
                alt="Green Card"
                className="w-full h-auto rounded-xl object-contain shadow-lg"
              />
            </div>

            <div className="space-y-2 relative z-10">
              <p className="text-sm text-zinc-300">
                Изображение сохранено в галерею и скачано на ваше устройство.
              </p>
              {p.cardModalData.galleryUrl && (
                <div className="p-2.5 rounded-xl bg-black/25 border border-white/10 flex items-center justify-between gap-2 text-sm">
                  <span className="font-mono text-amber-300 truncate">{p.cardModalData.galleryUrl}</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(
                        p.cardModalData.galleryUrl.startsWith('http')
                          ? p.cardModalData.galleryUrl
                          : `${window.location.origin}${p.cardModalData.galleryUrl}`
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
                href={p.cardModalData.dataUrl}
                download={p.cardModalData.fileName}
                className="liquid-bubble-gold px-6 py-2.5 rounded-xl text-sm font-bold text-amber-950 border border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.4)] inline-flex items-center gap-2 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
              >
                <Download size={16} />
                <span>Скачать повторно</span>
              </a>
              <button
                onClick={() => p.setCardModalData(null)}
                className="liquid-bubble-secondary px-6 py-2.5 rounded-xl text-sm font-semibold text-zinc-200 hover:text-white border border-white/15 cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
