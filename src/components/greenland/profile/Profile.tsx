import React from 'react';
import {
  Activity, Download, Share2, Copy, Loader2, UserCircle, Wallet,
  Settings, Briefcase, MapPin, Hash, Calendar, Award, Star,
  FileText, ExternalLink, ChevronDown, Edit3, LogOut
} from 'lucide-react';
import { ResidentCard } from '../ResidentCard';
import { Treasury } from '../Treasury';
import { CityNode, Language } from '@/types';
import { TelegramProfile } from '@/hooks/useTelegramUser';
import { useGreenlandProfile } from './useGreenlandProfile';
import { ProfileEditAndCardModals } from './ProfileEditModal';

interface ProfileProps {
  lang: Language;
  mapImage: string;
  cities: CityNode[];
  onUpdateMapImage: (url: string) => void;
  onUpdateCities: (cities: CityNode[]) => void;
  t: (key: string) => string;
  appData: any;
  setAppData: (data: any) => void;
  tgProfile: TelegramProfile | null;
  tgLoading: boolean;
  isTelegram: boolean;
}

const InfoField = ({ icon: Icon, label, value }: { icon: any; label: string; value: string | null | undefined }) => {
  if (!value || value === '-') return null;
  return (
    <div className="flex items-start gap-3 p-3.5 bg-black/40 rounded-xl border border-white/10">
      <div className="p-2 bg-amber-400/15 rounded-lg text-amber-400 shrink-0">
        <Icon size={16} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-zinc-400">{label}</p>
        <p className="text-sm md:text-base text-zinc-100 font-medium whitespace-pre-wrap break-words">{value}</p>
      </div>
    </div>
  );
};

const formatDateTime = (value?: string | null) => {
  if (!value || value === '-') return null;
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return dt.toLocaleString('ru-RU');
};

export const Profile: React.FC<ProfileProps> = ({ lang, t, tgProfile, tgLoading }) => {
  const p = useGreenlandProfile(tgProfile);

  if (tgLoading) {
    return (
      <div className="w-full px-4 py-8 flex justify-center items-center min-h-[50vh]">
        <Loader2 className="animate-spin text-amber-400" size={48} />
      </div>
    );
  }

  return (
    <div className="w-full max-w-full px-2 sm:px-4 md:px-6 py-4 space-y-6 animate-fadeIn pb-16">
      <div className="flex justify-center">
        <div className="liquid-bubble-plate border border-amber-400/35 p-1.5 rounded-2xl flex flex-wrap justify-center gap-2 backdrop-blur-xl shadow-xl relative overflow-hidden">
          <span className="liquid-bubble-glare" />
          <button
            onClick={() => p.setActiveTab('main')}
            className={`px-6 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 relative z-10 cursor-pointer ${
              p.activeTab === 'main'
                ? 'liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                : 'liquid-bubble-secondary text-zinc-200 hover:text-white border border-white/10'
            }`}
          >
            <UserCircle size={17} />
            <span>{t('prof_tab_main') || 'Профиль'}</span>
          </button>

          <button
            onClick={() => p.setActiveTab('treasury')}
            className={`px-6 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 relative z-10 cursor-pointer ${
              p.activeTab === 'treasury'
                ? 'liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                : 'liquid-bubble-secondary text-zinc-200 hover:text-white border border-white/10'
            }`}
          >
            <Wallet size={17} />
            <span>{t('prof_tab_treasury') || 'Казначейство'}</span>
          </button>

          {p.isAdmin && (
            <button
              onClick={() => p.navigate(p.adminPath)}
              className="liquid-bubble-secondary px-6 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 text-zinc-200 hover:text-white border border-white/10 relative z-10 cursor-pointer hover:scale-[1.02] active:scale-95"
            >
              <Settings size={17} />
              <span>{t('prof_tab_hq') || 'Штаб'}</span>
            </button>
          )}
        </div>
      </div>

      {p.activeTab === 'main' && (
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 xl:col-span-4 space-y-6">
            <div className="liquid-bubble-plate border border-amber-400/35 rounded-2xl p-6 text-center relative overflow-hidden backdrop-blur-xl shadow-xl space-y-4">
              <span className="liquid-bubble-glare" />

              <div className="relative z-10">
                <div className="w-24 h-24 rounded-full bg-black/50 border-2 border-amber-400 p-1 mx-auto mb-3 overflow-hidden shadow-2xl relative">
                  {p.user.photoUrl ? (
                    <img
                      src={p.user.photoUrl}
                      alt="Avatar"
                      className="w-full h-full rounded-full object-cover partner-gold-sepia-filter"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-zinc-800 flex items-center justify-center text-3xl font-bold text-amber-400">
                      {p.user.name.charAt(0)}
                    </div>
                  )}
                </div>

                <h2 className="text-xl md:text-2xl font-bold text-white">{p.user.name}</h2>
                {p.user.fio && p.user.fio !== p.user.name && (
                  <p className="text-sm text-zinc-300 mt-0.5">{p.user.fio}</p>
                )}

                <div className="inline-block px-3.5 py-1 bg-amber-400/15 text-amber-300 border border-amber-400/30 rounded-full text-sm font-semibold mt-2">
                  {p.user.rank}
                </div>

                <div className="pt-4 flex items-center gap-3 flex-wrap justify-center">
                  <button
                    onClick={p.handleOpenEditModal}
                    className="liquid-bubble-gold text-amber-950 font-bold px-4 py-2 rounded-xl text-sm border border-amber-300 shadow-sm inline-flex items-center gap-1.5 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                  >
                    <Edit3 size={15} />
                    <span>Редактировать профиль</span>
                  </button>

                  <button
                    onClick={p.handleLogout}
                    className="liquid-bubble-secondary text-zinc-300 hover:text-white font-medium px-4 py-2 rounded-xl text-sm border border-white/15 inline-flex items-center gap-1.5 hover:border-amber-400/40 transition-all cursor-pointer"
                    title="Выйти из личного кабинета"
                  >
                    <LogOut size={15} className="text-amber-400" />
                    <span>Выйти</span>
                  </button>
                </div>
              </div>
            </div>

            {p.user.telegramId && (
              <div className="liquid-bubble-plate border border-amber-400/35 rounded-2xl p-5 space-y-3 relative overflow-hidden backdrop-blur-xl shadow-xl">
                <span className="liquid-bubble-glare" />
                <h3 className="font-bold text-white text-base flex items-center gap-2 relative z-10">
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-amber-400" fill="currentColor">
                    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                  </svg>
                  <span>Telegram и контакты</span>
                </h3>
                <div className="space-y-2 text-sm relative z-10">
                  <div className="flex justify-between items-center py-1 border-b border-white/5">
                    <span className="text-zinc-400">Telegram ID:</span>
                    <span className="font-mono text-amber-300 font-bold">{p.user.telegramId}</span>
                  </div>
                  {p.user.username && (
                    <div className="flex justify-between items-center py-1 border-b border-white/5">
                      <span className="text-zinc-400">Юзернейм:</span>
                      <a
                        href={`https://t.me/${p.user.username}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-amber-400 hover:underline font-mono"
                      >
                        @{p.user.username}
                      </a>
                    </div>
                  )}
                  {p.partnerData?.email && (
                    <div className="flex justify-between items-center py-1 border-b border-white/5">
                      <span className="text-zinc-400">Email:</span>
                      <span className="text-zinc-200 truncate max-w-[180px]">{p.partnerData.email}</span>
                    </div>
                  )}
                  {p.partnerData?.phone && (
                    <div className="flex justify-between items-center py-1">
                      <span className="text-zinc-400">Телефон:</span>
                      <span className="text-zinc-200">{p.partnerData.phone}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="liquid-bubble-plate border border-amber-400/35 rounded-2xl p-5 md:p-6 text-white space-y-4 relative overflow-hidden backdrop-blur-xl shadow-xl">
              <span className="liquid-bubble-glare" />

              <div className="flex items-center justify-between relative z-10">
                <h3 className="font-bold text-amber-200 text-base flex items-center gap-2">
                  <Share2 size={18} className="text-amber-400" />
                  <span>Партнёрская программа</span>
                </h3>
                <span className="text-sm px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 font-mono">
                  ID: {p.partnerId}
                </span>
              </div>

              <div className="space-y-1.5 relative z-10">
                <div className="flex items-center justify-between text-sm text-amber-200/90 font-medium">
                  <span>Реферальная ссылка на сайт:</span>
                  <span className="text-sm text-zinc-400">/?ref{p.partnerId}</span>
                </div>
                <div className="bg-black/40 border border-amber-400/30 p-2.5 rounded-xl flex justify-between items-center gap-2">
                  <span className="font-mono text-sm md:text-base text-amber-300 break-all select-all">
                    {p.siteReferralLink}
                  </span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(p.siteReferralLink);
                      p.setCopiedSiteLink(true);
                      setTimeout(() => p.setCopiedSiteLink(false), 2500);
                    }}
                    className="liquid-bubble-gold text-amber-950 font-bold px-3 py-1.5 rounded-lg text-sm flex items-center gap-1 shrink-0 border border-amber-300 shadow-sm hover:scale-105 active:scale-95 transition-all cursor-pointer"
                  >
                    <Copy size={13} />
                    <span>{p.copiedSiteLink ? 'Скопировано!' : 'Копировать'}</span>
                  </button>
                </div>
                <p className="text-sm text-zinc-400 leading-tight">
                  При переходе клиента по этой ссылке его промокод автоматически применится во всех формах заявок сайта.
                </p>
              </div>

              <div className="space-y-1.5 relative z-10 pt-1">
                <div className="flex items-center justify-between text-sm text-amber-200/90 font-medium">
                  <span>Ссылка на Telegram бота (@SAVPartnerBot):</span>
                </div>
                <div className="bg-black/40 border border-white/15 p-2 rounded-xl flex justify-between items-center gap-2">
                  <span className="font-mono text-sm text-zinc-300 break-all select-all">
                    {p.botReferralLink}
                  </span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(p.botReferralLink);
                      p.setCopiedBotLink(true);
                      setTimeout(() => p.setCopiedBotLink(false), 2500);
                    }}
                    className="liquid-bubble-secondary text-zinc-200 hover:text-white font-semibold px-2.5 py-1 rounded-lg text-sm flex items-center gap-1 shrink-0 border border-white/15 hover:border-amber-400/30 transition-all cursor-pointer"
                  >
                    <Copy size={12} />
                    <span>{p.copiedBotLink ? 'Скопировано!' : 'Копировать'}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm text-zinc-300 pt-2 border-t border-white/10 relative z-10">
                <span>Промокод резидента:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-amber-300 text-base">{p.user.promo}</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(p.user.promo);
                      p.setCopiedPromo(true);
                      setTimeout(() => p.setCopiedPromo(false), 2000);
                    }}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-300 border border-white/10 transition-all cursor-pointer"
                    title="Скопировать промокод"
                  >
                    <Copy size={14} />
                  </button>
                  {p.copiedPromo && <span className="text-sm text-amber-300 font-medium">Скопирован!</span>}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 xl:col-span-8 space-y-6">
            {p.partnerData && (
              <div className="liquid-bubble-plate border border-amber-400/35 rounded-2xl p-6 relative overflow-hidden backdrop-blur-xl shadow-xl">
                <span className="liquid-bubble-glare" />
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <h3 className="text-lg md:text-xl font-bold text-white flex items-center gap-2">
                    <FileText className="text-amber-400" />
                    <span>Досье Резидента</span>
                  </h3>
                  <button
                    onClick={p.handleOpenEditModal}
                    className="liquid-bubble-secondary text-amber-300 hover:text-white px-3 py-1.5 rounded-lg text-sm font-semibold border border-amber-400/30 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 size={13} />
                    <span>Изменить данные</span>
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 relative z-10">
                  <InfoField icon={Hash} label="Код Партнера" value={p.partnerData.partner_code || p.user.id} />
                  <InfoField icon={Activity} label="Статус Партнера" value={p.partnerData.status || 'Активен'} />
                  <InfoField icon={Award} label="Ранг Резидента" value={p.user.rank} />
                  <InfoField icon={Award} label="Тип аккаунта" value={p.user.type} />
                  {p.partnerData.city && <InfoField icon={MapPin} label="Город / Регион" value={p.partnerData.city} />}
                  {p.partnerData.tools && <InfoField icon={Briefcase} label="Инструменты" value={p.partnerData.tools} />}
                  {p.partnerData.spheres && <InfoField icon={MapPin} label="Сферы деятельности" value={p.partnerData.spheres} />}
                  {p.partnerData.cases && <InfoField icon={FileText} label="Кейсы и боты" value={p.partnerData.cases} />}
                  {p.partnerData.other && <InfoField icon={Star} label="Дополнительно" value={p.partnerData.other || p.partnerData.expert_description} />}
                  <InfoField icon={Calendar} label="Дата регистрации" value={formatDateTime(p.partnerData.timestamp || p.partnerData.created_at)} />
                  <InfoField icon={Calendar} label="Дата обновления" value={formatDateTime(p.partnerData.updated_at)} />
                </div>
              </div>
            )}

            {(p.referralData || p.partnerData?.promo) && (
              <div className="liquid-bubble-plate border border-amber-400/35 rounded-2xl p-6 relative overflow-hidden backdrop-blur-xl shadow-xl">
                <span className="liquid-bubble-glare" />
                <h3 className="text-lg md:text-xl font-bold text-white mb-4 flex items-center gap-2 relative z-10">
                  <Share2 className="text-amber-400" />
                  <span>Реферальные данные</span>
                </h3>
                <div className="grid sm:grid-cols-3 gap-3 relative z-10">
                  <InfoField icon={Hash} label="Промокод" value={p.partnerData?.promo || p.user.promo} />
                  <InfoField icon={Hash} label="Реферальный код" value={p.referralData?.referral_code || `ref${p.partnerId}`} />
                  <InfoField icon={Activity} label="Пригласил" value={p.referralData?.referred_by || 'Парламент SAV'} />
                </div>
              </div>
            )}

            {p.contractLinks.length > 0 && (
              <div className="liquid-bubble-plate border border-amber-400/35 rounded-2xl p-6 relative overflow-hidden backdrop-blur-xl shadow-xl">
                <span className="liquid-bubble-glare" />
                <button
                  onClick={() => p.setContractsOpen(!p.contractsOpen)}
                  className="w-full text-lg md:text-xl font-bold text-white flex items-center justify-between gap-2 relative z-10 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <FileText className="text-amber-400" />
                    <span>Мои договоры ({p.contractLinks.length})</span>
                  </span>
                  <ChevronDown
                    size={20}
                    className={`transition-transform text-amber-400 ${p.contractsOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {p.contractsOpen && (
                  <ul className="space-y-2.5 mt-4 relative z-10">
                    {p.contractLinks.map((c: any, idx: number) => (
                      <li
                        key={idx}
                        className="flex items-center gap-3 p-3.5 bg-black/40 rounded-xl border border-amber-400/20"
                      >
                        <ExternalLink size={16} className="text-amber-400 shrink-0" />
                        <div className="min-w-0 flex-grow">
                          <span className="text-sm font-semibold text-zinc-200">{c.contract_type}</span>
                          {c.date_now && <span className="text-sm text-zinc-400 ml-2">({c.date_now})</span>}
                        </div>
                        <span className="text-sm px-2.5 py-1 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 font-medium">
                          {c.status || 'Подписан'}
                        </span>
                        {c.contract_url && (
                          <a
                            href={c.contract_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 liquid-bubble-gold text-amber-950 text-sm font-bold rounded-lg hover:shadow-md transition-all shrink-0 cursor-pointer"
                          >
                            <ExternalLink size={12} />
                            <span>Открыть</span>
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="liquid-bubble-plate border border-amber-400/35 rounded-3xl p-6 md:p-8 flex flex-col items-center gap-6 relative overflow-hidden backdrop-blur-2xl shadow-[0_20px_50px_rgba(0,0,0,0.7)]">
              <div className="relative z-10 w-full flex justify-center">
                <ResidentCard
                  ref={p.cardRef}
                  fio={p.user.fio}
                  promo={p.user.promo}
                  rank={p.user.rank}
                  type={p.user.type}
                  onCopyPromo={() => navigator.clipboard.writeText(p.user.promo)}
                />
              </div>

              <div className="text-center space-y-3 relative z-10 max-w-md">
                <h4 className="text-lg md:text-xl font-bold text-white">
                  {t('prof_card_title') || 'Ваша цифровая Green Card'}
                </h4>
                <p className="text-sm text-zinc-300">
                  Скачивание карты в высоком разрешении (PNG) с сохранением в вашей галерее резидента.
                </p>

                <button
                  onClick={p.handleDownloadCard}
                  disabled={p.isDownloading}
                  className="liquid-bubble-gold px-8 py-3.5 text-base font-bold text-amber-950 rounded-xl relative overflow-hidden shadow-2xl flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer mx-auto disabled:opacity-50"
                >
                  <span className="liquid-bubble-glare" />
                  {p.isDownloading ? (
                    <>
                      <Loader2 size={18} className="animate-spin relative z-10" />
                      <span className="relative z-10">Генерация и сохранение...</span>
                    </>
                  ) : (
                    <>
                      <Download size={18} className="relative z-10" />
                      <span className="relative z-10">{t('prof_download') || 'Скачать PNG карту'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {p.activeTab === 'treasury' && (
        <Treasury
          lang={lang}
          t={t}
          telegramId={p.user.telegramId}
          partnerData={{
            fio: p.user.fio || p.partnerData?.fio || '',
            telegram: p.user.telegram || p.partnerData?.telegram || (p.user.username ? `@${p.user.username}` : ''),
            telegramId: p.user.telegramId || p.partnerData?.telegram_id || '',
            promo: p.user.promo || p.partnerData?.promo || '',
            phone: p.user.phone || p.partnerData?.phone || '',
            email: p.user.email || p.partnerData?.email || '',
            rank: p.partnerProfileData?.rank || p.partnerData?.rank || 'Резидент',
            type: p.user.type || p.partnerData?.type || 'Партнер'
          }}
        />
      )}

      <ProfileEditAndCardModals p={p} />
    </div>
  );
};
