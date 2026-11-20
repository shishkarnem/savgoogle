import React, { useState, useEffect } from 'react';
import {
  ArrowRightLeft,
  Archive,
  Unlink,
  Loader2,
  X,
  User,
  Database,
  ShieldAlert,
  Send,
  KeyRound,
  CheckCircle2
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import Rivets from '@/components/Rivets';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import GlassBubbleButton from '@/components/GlassBubbleButton';
import { useTelegramAuth } from '@/contexts/TelegramAuthContext';
import { useToast } from '@/hooks/use-toast';
import { formatExpertFullTitle, normalizeAssetUrl } from '@/utils/expertUtils';

interface ReplacementCandidate {
  id: string;
  pseudonym: string | null;
  greeting: string | null;
  real_name: string | null;
  displayTitle: string;
  spheres: string | null;
  photo_url: string | null;
  telegram: string | null;
  status: string | null;
}

interface DependenciesPayload {
  sav_leads: { count: number; items?: any[] };
  leads: { count: number; items?: any[] };
  sav_expert_selections: { count: number; items?: any[] };
  sav_click_expert: { count: number };
  sav_user_calculations: { count: number };
  partners: { count: number; item?: any | null };
  users: { count: number; item?: any | null };
  totalAffectedRecords: number;
}

interface ExpertDeleteTransferModalProps {
  isOpen: boolean;
  expert: Record<string, any> | null;
  onClose: () => void;
  onCompleted: () => void;
}

export const ExpertDeleteTransferModal: React.FC<ExpertDeleteTransferModalProps> = ({
  isOpen,
  expert,
  onClose,
  onCompleted
}) => {
  const { profile: tgProfile } = useTelegramAuth();
  const { toast } = useToast();

  const [loadingDeps, setLoadingDeps] = useState(false);
  const [depsError, setDepsError] = useState('');
  const [dependencies, setDependencies] = useState<DependenciesPayload | null>(null);
  const [candidates, setCandidates] = useState<ReplacementCandidate[]>([]);

  const [mode, setMode] = useState<'transfer' | 'archive' | 'detach'>('transfer');
  const [targetExpertId, setTargetExpertId] = useState<string>('');
  const [partnerAction, setPartnerAction] = useState<'downgrade_to_partner' | 'unlink' | 'delete'>('downgrade_to_partner');
  const [notifyTelegram, setNotifyTelegram] = useState<boolean>(true);
  const [adminNote, setAdminNote] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsPinUnlock, setNeedsPinUnlock] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [pinError, setPinError] = useState('');

  useEffect(() => {
    if (!isOpen || !expert?.id) return;

    let cancelled = false;
    const loadDependencies = async () => {
      setLoadingDeps(true);
      setDepsError('');
      setNeedsPinUnlock(false);
      setAdminPin('');
      setPinError('');
      setAdminNote('');

      try {
        const res = await fetch(`/api/v1/experts/${encodeURIComponent(expert.id)}/dependencies`, {
          credentials: 'include'
        });
        const data = await res.json();
        if (cancelled) return;

        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Не удалось загрузить зависимости эксперта');
        }

        setDependencies(data.dependencies);
        const list: ReplacementCandidate[] = data.replacementCandidates || [];
        setCandidates(list);

        if (list.length > 0) {
          setTargetExpertId(list[0].id);
          setMode('transfer');
        } else {
          setTargetExpertId('');
          setMode('archive');
        }
      } catch (err: any) {
        if (!cancelled) {
          setDepsError(err.message || 'Ошибка загрузки зависимостей');
        }
      } finally {
        if (!cancelled) setLoadingDeps(false);
      }
    };

    loadDependencies();
    return () => {
      cancelled = true;
    };
  }, [isOpen, expert?.id]);

  const executeTransferOrDelete = async () => {
    if (!expert?.id) return;
    if (mode === 'transfer' && !targetExpertId) {
      toast({
        title: 'Выберите преемника',
        description: 'Укажите эксперта, которому будут переданы все зависимости.'
      });
      return;
    }

    setIsSubmitting(true);
    setDepsError('');

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (tgProfile?.telegram_id) {
        headers['x-telegram-id'] = String(tgProfile.telegram_id);
      }
      const savedToken = sessionStorage.getItem('sav_admin_token');
      if (savedToken) {
        headers['x-admin-token'] = savedToken;
      }

      const res = await fetch(`/api/v1/experts/${encodeURIComponent(expert.id)}/delete-with-transfer`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          mode,
          targetExpertId: mode === 'transfer' ? targetExpertId : undefined,
          partnerAction,
          notifyTelegram,
          adminNote: adminNote.trim()
        })
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 403 || res.status === 401) {
        setNeedsPinUnlock(true);
        setIsSubmitting(false);
        return;
      }

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Не удалось выполнить операцию');
      }

      toast({
        title: mode === 'archive' ? 'Эксперт переведен в архив' : 'Операция успешно выполнена',
        description: data.message || 'Зависимости базы данных обновлены.'
      });
      onCompleted();
      onClose();
    } catch (err: any) {
      setDepsError(err.message || 'Ошибка при обработке запроса');
      toast({
        title: 'Требуется внимание',
        description: err.message || 'Не удалось завершить операцию'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnlockAndRetry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPin.trim()) {
      setPinError('Введите код доступа администратора');
      return;
    }
    setPinError('');
    setIsSubmitting(true);
    try {
      const verifyRes = await fetch('/api/admin/verify-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ pin: adminPin.trim() })
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.success) {
        throw new Error(verifyData.error || 'Неверный код администратора');
      }
      if (verifyData.token) {
        sessionStorage.setItem('sav_admin_token', verifyData.token);
      }
      setNeedsPinUnlock(false);
      await executeTransferOrDelete();
    } catch (err: any) {
      setPinError(err.message || 'Ошибка проверки кода');
      setIsSubmitting(false);
    }
  };

  if (!expert) return null;

  const avatarUrl = normalizeAssetUrl(expert.photo_url);
  const expertTitle = formatExpertFullTitle(expert);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto bg-black/85 backdrop-blur-3xl border border-amber-400/45 rounded-3xl p-5 sm:p-7 text-white shadow-[0_25px_70px_rgba(0,0,0,0.95)]">
        <Rivets />

        <div className="relative overflow-hidden rounded-2xl mb-4 pb-3 border-b border-white/15">
          <RealisticSmokeBackdrop speed="slow" opacity={0.35} className="-top-6 -left-6 w-[calc(100%+48px)] h-[110px]" />
          <DialogHeader className="relative z-10 text-left pr-6">
            <DialogTitle className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-amber-100 via-yellow-200 to-amber-300 bg-clip-text text-transparent flex items-center gap-2.5">
              <Database className="w-5 h-5 text-amber-300 shrink-0" />
              <span>Удаление и передача зависимостей эксперта</span>
            </DialogTitle>
            <p className="text-sm text-zinc-300 mt-1">
              Безопасное переназначение лидов, расчетов и связанных записей в базе данных перед удалением или архивацией.
            </p>
          </DialogHeader>
        </div>

        {/* Target expert preview */}
        <div className="p-4 rounded-2xl bg-black/65 border border-white/15 flex items-center gap-3.5 mb-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={expertTitle}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-2xl object-cover border border-amber-400/40 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-black/70 border border-amber-400/35 flex items-center justify-center shrink-0">
              <User className="w-6 h-6 text-amber-300" />
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-base font-bold text-amber-100 break-words">{expertTitle}</div>
            <div className="text-sm text-zinc-300 break-words">
              {expert.spheres || 'Специализация не указана'}
            </div>
            <div className="text-sm text-amber-200/80 break-all">
              {expert.telegram || 'Telegram не указан'} • Статус: {expert.status || 'active'}
            </div>
          </div>
        </div>

        {loadingDeps ? (
          <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-amber-300" />
            <p className="text-sm text-zinc-300">Анализ связанных записей в базе данных BD ProTalk...</p>
          </div>
        ) : (
          <div className="space-y-5">
            {depsError && (
              <div className="p-3.5 rounded-2xl bg-black/75 border border-amber-400/50 text-amber-200 text-sm flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <span>{depsError}</span>
              </div>
            )}

            {/* Dependencies Summary */}
            {dependencies && (
              <div className="p-4 rounded-2xl bg-black/65 border border-amber-400/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-amber-200">
                    Обнаруженные зависимости в базе данных
                  </span>
                  <span className="px-3 py-1 rounded-full bg-black/70 border border-amber-400/40 text-sm font-bold text-amber-300">
                    Всего связей: {dependencies.totalAffectedRecords}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                  <div className="p-3 rounded-xl bg-black/55 border border-white/10 flex items-center justify-between gap-2">
                    <span className="text-zinc-300">Лиды приложения</span>
                    <span className="font-bold text-white">{dependencies.sav_leads.count}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-black/55 border border-white/10 flex items-center justify-between gap-2">
                    <span className="text-zinc-300">Лиды воронки</span>
                    <span className="font-bold text-white">{dependencies.leads.count}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-black/55 border border-white/10 flex items-center justify-between gap-2">
                    <span className="text-zinc-300">История выборов и свайпов</span>
                    <span className="font-bold text-white">{dependencies.sav_expert_selections.count}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-black/55 border border-white/10 flex items-center justify-between gap-2">
                    <span className="text-zinc-300">Клики и референсы</span>
                    <span className="font-bold text-white">{dependencies.sav_click_expert.count}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-black/55 border border-white/10 flex items-center justify-between gap-2">
                    <span className="text-zinc-300">Сохраненные расчеты и КП</span>
                    <span className="font-bold text-white">{dependencies.sav_user_calculations.count}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-black/55 border border-white/10 flex items-center justify-between gap-2">
                    <span className="text-zinc-300">Аккаунт партнера / доступ</span>
                    <span className="font-bold text-white">
                      {dependencies.partners.count + dependencies.users.count}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Mode Selection (vertical stack, zero horizontal scrolling tabs) */}
            <div className="space-y-2.5">
              <label className="block text-sm font-semibold text-amber-200">
                Действие с экспертом и его зависимостями
              </label>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setMode('transfer')}
                  disabled={candidates.length === 0}
                  className={`w-full p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer backdrop-blur-md ${
                    mode === 'transfer'
                      ? 'bg-gradient-to-r from-amber-400/20 via-amber-500/15 to-black/70 border-amber-400 text-white'
                      : 'bg-black/55 border-white/15 text-zinc-200 hover:border-white/35'
                  } ${candidates.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <ArrowRightLeft className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-sm font-bold text-amber-100">
                      Передать все зависимости преемнику и удалить (Рекомендуется)
                    </div>
                    <div className="text-sm text-zinc-300">
                      Лиды, расчеты, выборы и клики перенесутся другому эксперту без потери истории.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('archive')}
                  className={`w-full p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer backdrop-blur-md ${
                    mode === 'archive'
                      ? 'bg-gradient-to-r from-amber-400/20 via-amber-500/15 to-black/70 border-amber-400 text-white'
                      : 'bg-black/55 border-white/15 text-zinc-200 hover:border-white/35'
                  }`}
                >
                  <Archive className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-sm font-bold text-amber-100">
                      Перевести в архив (скрыть из подбора)
                    </div>
                    <div className="text-sm text-zinc-300">
                      Карточка скроется со всех витрин и калькуляторов, все записи сохранятся в истории.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('detach')}
                  className={`w-full p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer backdrop-blur-md ${
                    mode === 'detach'
                      ? 'bg-gradient-to-r from-amber-400/20 via-amber-500/15 to-black/70 border-amber-400 text-white'
                      : 'bg-black/55 border-white/15 text-zinc-200 hover:border-white/35'
                  }`}
                >
                  <Unlink className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-sm font-bold text-amber-100">
                      Удалить и отвязать зависимости
                    </div>
                    <div className="text-sm text-zinc-300">
                      В лидах и расчетах установится «Не назначен», история выборов этого эксперта очистится.
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Replacement Expert Dropdown */}
            {mode === 'transfer' && candidates.length > 0 && (
              <div className="p-4 rounded-2xl bg-black/65 border border-amber-400/35 space-y-2">
                <label className="block text-sm font-semibold text-amber-200">
                  Выберите эксперта-преемника для передачи зависимостей
                </label>
                <select
                  value={targetExpertId}
                  onChange={(e) => setTargetExpertId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/80 border border-white/25 text-white text-sm focus:outline-none focus:border-amber-400"
                >
                  {candidates.map((cand) => (
                    <option key={cand.id} value={cand.id} className="bg-zinc-950 text-white">
                      {cand.displayTitle} {cand.spheres ? `— ${cand.spheres.slice(0, 45)}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Linked Partner/User Account Action */}
            {mode !== 'archive' && dependencies && (dependencies.partners.count > 0 || dependencies.users.count > 0) && (
              <div className="p-4 rounded-2xl bg-black/65 border border-white/15 space-y-2">
                <label className="block text-sm font-semibold text-amber-200">
                  Связанный профиль партнера / пользователя
                </label>
                <select
                  value={partnerAction}
                  onChange={(e) => setPartnerAction(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/80 border border-white/25 text-white text-sm focus:outline-none focus:border-amber-400"
                >
                  <option value="downgrade_to_partner" className="bg-zinc-950 text-white">
                    Понизить до роли Партнера (сохранить кабинет и промокод)
                  </option>
                  <option value="unlink" className="bg-zinc-950 text-white">
                    Отвязать данные эксперта, оставив учетную запись
                  </option>
                  <option value="delete" className="bg-zinc-950 text-white">
                    Удалить также запись из реестра партнеров
                  </option>
                </select>
              </div>
            )}

            {/* Admin Note & Telegram Toggle */}
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-1.5">
                  Примечание для журнала аудита (необязательно)
                </label>
                <input
                  type="text"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Например: плановая ротация или объединение профилей"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/65 border border-white/20 text-white placeholder:text-zinc-500 text-sm focus:outline-none focus:border-amber-400"
                />
              </div>

              <label className="flex items-center gap-3 p-3 rounded-xl bg-black/55 border border-white/15 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyTelegram}
                  onChange={(e) => setNotifyTelegram(e.target.checked)}
                  className="w-4 h-4 accent-amber-400 rounded"
                />
                <span className="text-sm text-zinc-200 flex items-center gap-2">
                  <Send className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Отправить уведомление администраторам и преемнику в Telegram</span>
                </span>
              </label>
            </div>

            {/* Inline Admin PIN Unlock if needed */}
            {needsPinUnlock && (
              <form
                onSubmit={handleUnlockAndRetry}
                className="p-4 rounded-2xl bg-black/80 border border-amber-400/50 space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <KeyRound className="w-4 h-4 text-amber-300" />
                  <span>Подтвердите права системного администратора</span>
                </div>
                <p className="text-sm text-zinc-300">
                  Для удаления или переноса зависимостей введите код доступа администратора.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="password"
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value)}
                    placeholder="Код доступа"
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/70 border border-white/25 text-white text-sm focus:outline-none focus:border-amber-400"
                  />
                  <GlassBubbleButton
                    type="submit"
                    variant="gold"
                    size="sm"
                    disabled={isSubmitting}
                    className="min-h-[42px]"
                  >
                    {isSubmitting ? 'Проверка...' : 'Подтвердить и выполнить'}
                  </GlassBubbleButton>
                </div>
                {pinError && <div className="text-sm text-amber-300">{pinError}</div>}
              </form>
            )}

            {/* Footer Actions */}
            <div className="pt-3 border-t border-white/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
              <GlassBubbleButton
                type="button"
                variant="secondary"
                size="md"
                onClick={onClose}
                disabled={isSubmitting}
                className="justify-center"
              >
                <X className="w-4 h-4" />
                <span>Отмена</span>
              </GlassBubbleButton>

              <GlassBubbleButton
                type="button"
                variant="gold"
                size="md"
                onClick={executeTransferOrDelete}
                disabled={isSubmitting}
                className="justify-center font-bold"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Выполнение...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {mode === 'archive'
                        ? 'Перевести в архив'
                        : mode === 'transfer'
                          ? 'Передать зависимости и удалить'
                          : 'Удалить с отвязкой'}
                    </span>
                  </>
                )}
              </GlassBubbleButton>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ExpertDeleteTransferModal;
