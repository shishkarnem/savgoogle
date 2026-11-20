import React from 'react';
import {
  Send, Clock, Shield, Sliders, Settings, Moon, Sun,
  Trash2, Calendar, Ban,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import { MemePost, MemeAutopilotConfig, DeliveryQueueItem } from './autopilotTypes';

interface QueueTabProps {
  queueAudience: 'client' | 'partner' | 'all';
  setQueueAudience: (val: 'client' | 'partner' | 'all') => void;
  queueStatusFilter: 'all' | 'pending' | 'sent' | 'blocked' | 'failed';
  setQueueStatusFilter: (val: 'all' | 'pending' | 'sent' | 'blocked' | 'failed') => void;
  queueChannelFilter: 'all' | 'telegram' | 'email';
  setQueueChannelFilter: (val: 'all' | 'telegram' | 'email') => void;
  audienceCounts: { client: number; partner: number; all: number };
  queueStats: { status: string; count: number }[];
  queueItems: DeliveryQueueItem[];
  isReschedulingQueue: boolean;
  isProcessingQueue: boolean;
  handleRescheduleAll: (targetDay: 'today' | 'tomorrow') => void;
  handleProcessQueueNow: () => void;
  handleOpenEditQueueModal: (item: DeliveryQueueItem, e?: React.MouseEvent) => void;
  handleDeleteQueueItem: (itemId: string, e?: React.MouseEvent) => void;
  handleDisableRecipient: (itemId: string, recipientName: string, e?: React.MouseEvent) => void;
}

export const AutopilotQueueTab: React.FC<QueueTabProps> = ({
  queueAudience,
  setQueueAudience,
  queueStatusFilter,
  setQueueStatusFilter,
  queueChannelFilter,
  setQueueChannelFilter,
  audienceCounts,
  queueStats,
  queueItems,
  isReschedulingQueue,
  isProcessingQueue,
  handleRescheduleAll,
  handleProcessQueueNow,
  handleOpenEditQueueModal,
  handleDeleteQueueItem,
  handleDisableRecipient,
}) => (
  <div className="space-y-5">
    <div className="p-4 sm:p-5 rounded-2xl border border-white/15 bg-zinc-950/70 backdrop-blur-2xl shadow-xl space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-sm text-zinc-400 font-medium">База данных и очередь отправки:</div>
          <div className="flex items-center gap-2 flex-wrap">
            {[
              { id: 'client' as const, label: 'Очередь клиентов', count: audienceCounts.client || 0, bot: '(@SAV_AI_Sales_Bot)' },
              { id: 'partner' as const, label: 'Очередь партнеров', count: audienceCounts.partner || 0, bot: '(@SAVPartnerBot)' },
              { id: 'all' as const, label: 'Все базы', count: audienceCounts.all || 0, bot: '' },
            ].map((aud) => (
              <button
                key={aud.id}
                onClick={() => {
                  setQueueAudience(aud.id);
                  setQueueStatusFilter('all');
                }}
                className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all flex items-center gap-2 border ${
                  queueAudience === aud.id
                    ? 'bg-gradient-to-r from-amber-500/25 to-amber-400/15 border-amber-400/50 text-amber-200 shadow-lg shadow-amber-500/10'
                    : 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-300'
                }`}
              >
                <span>{aud.label}</span>
                <span className="px-2 py-0.5 rounded-lg text-sm bg-black/40 font-mono text-amber-300 border border-white/10">
                  {aud.count}
                </span>
                {aud.bot && <span className="text-sm text-zinc-400 font-mono">{aud.bot}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-sm text-zinc-400 font-medium">Перенос времени в 1 клик (10:00–17:00 МСК):</div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="sm"
              onClick={() => handleRescheduleAll('today')}
              disabled={isReschedulingQueue}
              className="text-sm bg-gradient-to-r from-amber-500/20 to-amber-400/10 hover:from-amber-500/30 hover:to-amber-400/20 text-amber-200 border border-amber-400/35 h-10 px-3.5 gap-2 shadow-sm font-medium"
            >
              <Calendar className={`h-4 w-4 text-amber-300 ${isReschedulingQueue ? 'animate-spin' : ''}`} />
              <span>На сегодня (случайно)</span>
            </Button>

            <Button
              size="sm"
              onClick={() => handleRescheduleAll('tomorrow')}
              disabled={isReschedulingQueue}
              className="text-sm bg-white/10 hover:bg-white/15 text-white border border-white/20 h-10 px-3.5 gap-2 font-medium"
            >
              <Calendar className={`h-4 w-4 text-amber-300 ${isReschedulingQueue ? 'animate-spin' : ''}`} />
              <span>На завтра (случайно)</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-zinc-400 font-medium mr-1">Статистика очереди:</span>
          {[
            { status: 'pending' as const, label: 'В ожидании:' },
            { status: 'sent' as const, label: 'Доставлено:' },
            { status: 'blocked' as const, label: 'Заблокирован бот:' },
            { status: 'failed' as const, label: 'Ошибки:' },
          ].map((st) => {
            const item = queueStats.find((s) => s.status === st.status);
            const count = item ? item.count : 0;
            const isActive = queueStatusFilter === st.status;
            return (
              <button
                key={st.status}
                onClick={() => setQueueStatusFilter(isActive ? 'all' : st.status)}
                className={`px-3.5 py-1.5 rounded-xl text-sm font-medium transition-all flex items-center gap-2 border cursor-pointer ${
                  isActive
                    ? 'bg-amber-400/25 border-amber-400/60 text-amber-200 shadow-md shadow-amber-400/10'
                    : 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-300'
                }`}
              >
                <span>{st.label}</span>
                <strong className="text-amber-300 font-mono">{count}</strong>
              </button>
            );
          })}

          {queueStatusFilter !== 'all' && (
            <button
              onClick={() => setQueueStatusFilter('all')}
              className="text-sm text-amber-300 hover:text-white px-2 py-1 underline underline-offset-4 ml-1"
            >
              Показать все ({queueItems.length})
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1 bg-black/30 p-1 rounded-xl border border-white/10 flex-wrap">
            <button
              onClick={() => setQueueChannelFilter('all')}
              className={`px-3 py-1 rounded-lg text-sm transition-all ${
                queueChannelFilter === 'all' ? 'bg-white/15 text-white font-medium' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Все каналы
            </button>
            <button
              onClick={() => setQueueChannelFilter('telegram')}
              className={`px-3 py-1 rounded-lg text-sm transition-all ${
                queueChannelFilter === 'telegram'
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30 font-medium'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Telegram
            </button>
            <button
              onClick={() => setQueueChannelFilter('email')}
              className={`px-3 py-1 rounded-lg text-sm transition-all ${
                queueChannelFilter === 'email'
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30 font-medium'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Email (SMTP)
            </button>
          </div>

          <Button
            size="sm"
            onClick={handleProcessQueueNow}
            disabled={isProcessingQueue}
            className="text-sm bg-white/10 hover:bg-white/15 text-zinc-200 border border-white/15 gap-2 h-10 px-4"
            title="Отправить текущую пачку с соблюдением интервалов"
          >
            <Send className={`h-4 w-4 ${isProcessingQueue ? 'animate-spin' : ''}`} />
            <span>Отправить пачку (8 шт.)</span>
          </Button>
        </div>
      </div>
    </div>

    <div className="rounded-2xl border border-white/15 bg-zinc-950/70 backdrop-blur-2xl p-4 sm:p-5 shadow-xl overflow-x-auto">
      <table className="w-full text-left text-sm text-zinc-300 min-w-[800px]">
        <thead>
          <tr className="border-b border-white/10 text-sm text-zinc-400">
            <th className="py-3 px-3 w-12 text-center">#</th>
            <th className="py-3 px-3">База</th>
            <th className="py-3 px-3">Получатель</th>
            <th className="py-3 px-3">Канал / Адрес</th>
            <th className="py-3 px-3">Бот / Отправитель</th>
            <th className="py-3 px-3">Запланировано (МСК)</th>
            <th className="py-3 px-3">Статус</th>
            <th className="py-3 px-3">След. напоминание</th>
            <th className="py-3 px-3 text-right">Действия</th>
          </tr>
        </thead>
        <tbody>
          {queueItems.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-12 text-center text-zinc-400 text-sm">
                Очередь доставки пуста для выбранных фильтров
              </td>
            </tr>
          ) : (
            queueItems.map((item, idx) => {
              const isEmail = item.channel === 'email' || item.bot_type === 'smtp_email' || item.telegram_id?.startsWith('email:');
              const nextDateStr = item.next_send_at || item.scheduled_time;
              const formattedNextDate = nextDateStr
                ? new Date(nextDateStr).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' МСК'
                : '—';

              return (
                <tr key={item.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                  <td className="py-3 px-3 text-center text-sm font-mono text-zinc-500">{idx + 1}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`text-sm px-2.5 py-0.5 rounded-lg border ${
                        item.recipient_type === 'partner'
                          ? 'border-amber-400/40 text-amber-300 bg-amber-400/10'
                          : 'border-white/15 text-zinc-300 bg-white/5'
                      }`}
                    >
                      {item.recipient_type === 'partner' ? 'Партнеры' : 'Клиенты'}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-medium text-zinc-200">{item.recipient_name}</td>
                  <td className="py-3 px-3 font-mono text-sm">
                    {isEmail ? (
                      <span className="text-amber-200" title={item.email || item.telegram_id}>
                        ✉️ {item.email || item.telegram_id.replace(/^email:/, '')}
                      </span>
                    ) : (
                      <span className="text-amber-300">💬 {item.telegram_id}</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-sm text-zinc-300 font-mono">
                    {isEmail ? 'SMTP (info@arenda-ropa.com)' : item.bot_type === 'partner_bot' ? '@SAVPartnerBot' : '@SAV_AI_Sales_Bot'}
                  </td>
                  <td className="py-3 px-3 text-sm text-zinc-200 font-mono">
                    {new Date(item.scheduled_time).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) +
                      ', ' +
                      new Date(item.scheduled_time).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </td>
                  <td className="py-3 px-3">
                    {item.status === 'sent' && (
                      <span className="text-sm px-2.5 py-0.5 rounded-full border border-amber-400/40 text-amber-300 bg-amber-400/10">
                        Доставлено
                      </span>
                    )}
                    {item.status === 'blocked' && (
                      <span
                        className="text-sm px-2.5 py-0.5 rounded-full border border-zinc-700 text-zinc-400 bg-zinc-900"
                        title={item.error_message || 'Бот заблокирован пользователем'}
                      >
                        Заблокирован
                      </span>
                    )}
                    {item.status === 'pending' && (
                      <span className="text-sm px-2.5 py-0.5 rounded-full border border-white/20 text-zinc-200 bg-white/5">
                        В ожидании
                      </span>
                    )}
                    {(item.status === 'disabled' || (item as any).status === 'cancelled') && (
                      <span className="text-sm px-2.5 py-0.5 rounded-full border border-zinc-700 text-zinc-400 bg-zinc-950" title="Получатель отключен">
                        Отключен
                      </span>
                    )}
                    {item.status === 'failed' && (
                      <span className="text-sm px-2.5 py-0.5 rounded-full border border-zinc-600 text-zinc-300" title={item.error_message || ''}>
                        Сбой
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-sm font-mono text-zinc-300">
                    <div className="flex items-center gap-2">
                      <span>{formattedNextDate}</span>
                      <button
                        onClick={(e) => handleOpenEditQueueModal(item, e)}
                        className="p-1 rounded hover:bg-white/10 text-amber-300 hover:text-white transition-colors"
                        title="Изменить дату и время напоминания"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => handleOpenEditQueueModal(item, e)}
                        className="h-8 px-2 text-sm text-amber-300 hover:text-white hover:bg-white/10"
                      >
                        <Calendar className="h-3.5 w-3.5 mr-1" />
                        <span>Дата</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => handleDeleteQueueItem(item.id, e)}
                        className="h-8 w-8 p-0 text-zinc-400 hover:text-zinc-100 hover:bg-white/10 rounded-lg"
                        title="Удалить из очереди"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => handleDisableRecipient(item.id, item.recipient_name, e)}
                        className="h-8 w-8 p-0 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg"
                        title="Полное отключение получателя от рассылок"
                      >
                        <Ban className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  </div>
);

export const AutopilotPromptsTab: React.FC<{
  prompts: any[];
  refetchPrompts: () => void;
  toast: (opts: { title: string; description?: string }) => void;
}> = ({ prompts, refetchPrompts, toast }) => (
  <div className="space-y-4">
    <div className="p-4 rounded-2xl bg-zinc-950/70 border border-amber-400/25 flex items-start gap-3.5">
      <div className="p-2 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-300 shrink-0">
        <Sliders className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <h4 className="text-base font-bold text-amber-200">Единая генерация мема через JSON (без лишних вызовов)</h4>
        <p className="text-sm text-zinc-300 leading-relaxed">
          Генератор создает заголовок-хук H1, подзаголовок H2, текст мема и промпт 16:9 в <strong>одном едином запросе</strong>.
          Нейросети запрещено вызывать внутренние инструменты: иллюстрация рисуется строго 1 раз через внешнюю функцию 621 по
          переданному промпту.
        </p>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {prompts
        .filter((p: any) => p.prompt_key === 'meme_reminder_clients' || p.prompt_key === 'meme_reminder_partners')
        .map((p: any) => (
          <div key={p.id} className="rounded-2xl border border-white/15 bg-zinc-950/70 p-5 space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <div>
                <h4 className="font-bold text-base text-amber-300">{p.title}</h4>
                <span className="text-sm text-zinc-400">
                  {p.prompt_key === 'meme_reminder_clients' ? 'Аудитория: Клиенты (@SAV_AI_Sales_Bot)' : 'Аудитория: Партнеры (@SAVPartnerBot)'}
                </span>
              </div>
              <Badge variant="outline" className="text-sm border-white/10 font-mono text-zinc-400">
                {p.prompt_key}
              </Badge>
            </div>

            <div className="space-y-2">
              <Label className="text-sm text-zinc-300">Системный промпт (единый JSON-формат)</Label>
              <Textarea
                defaultValue={p.system_prompt}
                rows={14}
                onBlur={async (e) => {
                  await fetch('/api/meme-autopilot/prompts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ prompt_key: p.prompt_key, system_prompt: e.target.value }),
                  });
                  refetchPrompts();
                  toast({ title: 'Промпт сохранен в базе данных' });
                }}
                className="text-sm bg-zinc-900 border-white/15 text-zinc-200 rounded-xl resize-none focus:border-amber-400/50 leading-relaxed font-mono"
              />
              <p className="text-sm text-zinc-400">Изменения сохраняются автоматически в БД при выходе из поля (onBlur).</p>
            </div>
          </div>
        ))}
    </div>
  </div>
);

interface SettingsTabProps {
  config?: MemeAutopilotConfig;
  posts: MemePost[];
  adminIdInput: string;
  setAdminIdInput: (val: string) => void;
  windowStartHour: number | '';
  setWindowStartHour: (val: number | '') => void;
  windowEndHour: number | '';
  setWindowEndHour: (val: number | '') => void;
  genHour: number | '';
  setGenHour: (val: number | '') => void;
  intervalDays: number | '';
  setIntervalDays: (val: number | '') => void;
  configSaveStatus: 'idle' | 'saving' | 'saved';
  lastSavedAt: string;
  isPausingNight: boolean;
  isClearingQueue: boolean;
  handleToggleAutopilot: (checked: boolean) => void;
  handlePauseNightQueue: () => void;
  handleClearPendingQueue: () => void;
  handleSaveSettings: () => void;
  triggerRealtimeConfigSave: (updates: Partial<MemeAutopilotConfig>) => void;
  toast: (opts: { title: string; description?: string }) => void;
}

export const AutopilotSettingsTab: React.FC<SettingsTabProps> = ({
  config,
  posts,
  adminIdInput,
  setAdminIdInput,
  windowStartHour,
  setWindowStartHour,
  windowEndHour,
  setWindowEndHour,
  genHour,
  setGenHour,
  intervalDays,
  setIntervalDays,
  configSaveStatus,
  lastSavedAt,
  isPausingNight,
  isClearingQueue,
  handleToggleAutopilot,
  handlePauseNightQueue,
  handleClearPendingQueue,
  handleSaveSettings,
  triggerRealtimeConfigSave,
  toast,
}) => {
  const mskDate = new Date(Date.now() + 3 * 3600000);
  const mskH = mskDate.getUTCHours();
  const mskM = mskDate.getUTCMinutes();
  const isNightNow = mskH < (config?.send_window_start_hour_msk ?? 10) || mskH >= (config?.send_window_end_hour_msk ?? 17);

  return (
    <div id="autopilot-settings-panel" className="space-y-6">
      <div className="rounded-2xl border border-amber-400/30 bg-zinc-950/70 backdrop-blur-2xl p-5 sm:p-7 shadow-2xl relative overflow-hidden">
        <RealisticSmokeBackdrop speed="slow" opacity={0.15} className="-top-3 -left-3 w-[calc(100%+24px)] h-[80px] pointer-events-none" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 relative z-10 pb-6 border-b border-white/10">
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="p-2.5 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-300">
                <Settings className="h-6 w-6" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-100 bg-clip-text text-transparent">
                Параметры отправки рассылок и защита от ночи
              </h3>
            </div>
            <p className="text-sm text-zinc-300 max-w-2xl leading-relaxed">
              Настройка часов генерации мемов, дневного окна каскадной отправки и строгого запрета рассылок в ночное время.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap bg-white/5 p-3 rounded-2xl border border-white/10 shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-sm text-zinc-200 font-medium">Статус автопилота:</span>
              <Switch
                checked={config?.is_active === 1}
                onCheckedChange={handleToggleAutopilot}
                className="data-[state=checked]:bg-amber-400"
              />
              <span
                className={`text-sm font-semibold px-3 py-1 rounded-xl border ${
                  config?.is_active === 1
                    ? 'border-amber-400/40 bg-amber-400/20 text-amber-300 shadow-sm'
                    : 'border-white/10 bg-zinc-900 text-zinc-400'
                }`}
              >
                {config?.is_active === 1 ? 'Отправка активна' : 'Отправка отключена (на паузе)'}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-6 text-sm relative z-10">
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-sm text-zinc-400 flex items-center gap-2 mb-1.5">
              <Clock className="h-4 w-4 text-amber-400" />
              <span>Текущее время в Москве</span>
            </div>
            <div className="text-lg font-bold text-amber-200 font-mono flex items-center gap-2">
              <span>
                {String(mskH).padStart(2, '0')}:{String(mskM).padStart(2, '0')} МСК
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-sm text-zinc-400 flex items-center gap-2 mb-1.5">
              {isNightNow ? <Moon className="h-4 w-4 text-amber-300" /> : <Sun className="h-4 w-4 text-amber-400" />}
              <span>Текущий режим</span>
            </div>
            <div className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              {isNightNow ? (
                <span className="px-2.5 py-1 rounded-lg border border-amber-300/40 text-amber-200 bg-amber-400/10">
                  Ночной режим (отправка строго заблокирована)
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-lg border border-white/20 text-white bg-white/5">
                  Дневное окно (разрешена случайная отправка 10:00-17:00)
                </span>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="text-sm text-zinc-400 flex items-center gap-2 mb-1.5">
              <Shield className="h-4 w-4 text-amber-400" />
              <span>Telegram ID для тестов</span>
            </div>
            <div className="text-base font-semibold text-amber-300 font-mono">{config?.admin_telegram_id || '169262990'}</div>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center gap-3 relative z-10">
          <Button
            variant="outline"
            onClick={handlePauseNightQueue}
            disabled={isPausingNight}
            className="text-sm rounded-xl border-amber-400/40 bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 gap-2 h-10"
          >
            <Moon className={`h-4 w-4 ${isPausingNight ? 'animate-spin' : ''}`} />
            <span>Отключить отправку и перенести очередь на день</span>
          </Button>

          <Button
            variant="outline"
            onClick={handleClearPendingQueue}
            disabled={isClearingQueue}
            className="text-sm rounded-xl border-white/15 bg-white/5 hover:bg-white/10 text-white/80 hover:text-white gap-2 h-10"
          >
            <Trash2 className={`h-4 w-4 ${isClearingQueue ? 'animate-spin' : ''}`} />
            <span>Очистить очередь ожидания</span>
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-white/15 bg-zinc-950/70 backdrop-blur-2xl p-5 sm:p-7 shadow-2xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-300">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-white">Регламент генерации и дневного окна</h4>
              <p className="text-sm text-zinc-400">Параметры запуска утреннего цикла и случайного распределения сообщений</p>
            </div>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-200 text-sm self-start sm:self-auto">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>
              {configSaveStatus === 'saving'
                ? 'Сохранение в БД в реальном времени...'
                : lastSavedAt
                ? `Синхронизировано с БД (${lastSavedAt})`
                : 'База данных: истина зафиксирована'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="space-y-2">
            <Label className="text-sm text-zinc-300 font-medium">Начало дневного окна (час МСК)</Label>
            <Input
              type="number"
              min={0}
              max={23}
              value={windowStartHour}
              onChange={(e) => {
                const val = e.target.value === '' ? '' : parseInt(e.target.value, 10);
                setWindowStartHour(val);
                if (val !== '' && !isNaN(val)) triggerRealtimeConfigSave({ send_window_start_hour_msk: val });
              }}
              onBlur={() => {
                const val = Number(windowStartHour) || 10;
                setWindowStartHour(val);
                triggerRealtimeConfigSave({ send_window_start_hour_msk: val });
              }}
              className="bg-zinc-900 border-white/15 text-sm h-11 rounded-xl font-mono text-zinc-100"
            />
            <p className="text-sm text-zinc-400">По умолчанию: 10:00 по Москве (автосохранение в БД)</p>
          </div>

          <div className="space-y-2">
            <Label className="text-sm text-zinc-300 font-medium">Конец дневного окна (час МСК)</Label>
            <Input
              type="number"
              min={0}
              max={23}
              value={windowEndHour}
              onChange={(e) => {
                const val = e.target.value === '' ? '' : parseInt(e.target.value, 10);
                setWindowEndHour(val);
                if (val !== '' && !isNaN(val)) triggerRealtimeConfigSave({ send_window_end_hour_msk: val });
              }}
              onBlur={() => {
                const val = Number(windowEndHour) || 17;
                setWindowEndHour(val);
                triggerRealtimeConfigSave({ send_window_end_hour_msk: val });
              }}
              className="bg-zinc-900 border-white/15 text-sm h-11 rounded-xl font-mono text-zinc-100"
            />
            <p className="text-sm text-zinc-400">По умолчанию: 17:00 по Москве (автосохранение в БД)</p>
          </div>

          <div className="space-y-2">
            <Label className="text-sm text-zinc-300 font-medium">Час генерации мемов (МСК)</Label>
            <Input
              type="number"
              min={0}
              max={23}
              value={genHour}
              onChange={(e) => {
                const val = e.target.value === '' ? '' : parseInt(e.target.value, 10);
                setGenHour(val);
                if (val !== '' && !isNaN(val)) triggerRealtimeConfigSave({ generation_hour_msk: val });
              }}
              onBlur={() => {
                const val = Number(genHour) || 7;
                setGenHour(val);
                triggerRealtimeConfigSave({ generation_hour_msk: val });
              }}
              className="bg-zinc-900 border-white/15 text-sm h-11 rounded-xl font-mono text-zinc-100"
            />
            <p className="text-sm text-zinc-400">По умолчанию: 07:00 по Москве (автосохранение в БД)</p>
          </div>

          <div className="space-y-2">
            <Label className="text-sm text-zinc-300 font-medium">Интервал рассылки (дней)</Label>
            <Input
              type="number"
              min={1}
              max={30}
              value={intervalDays}
              onChange={(e) => {
                const val = e.target.value === '' ? '' : parseInt(e.target.value, 10);
                setIntervalDays(val);
                if (val !== '' && !isNaN(val)) triggerRealtimeConfigSave({ interval_days: val });
              }}
              onBlur={() => {
                const val = Number(intervalDays) || 2;
                setIntervalDays(val);
                triggerRealtimeConfigSave({ interval_days: val });
              }}
              className="bg-zinc-900 border-white/15 text-sm h-11 rounded-xl font-mono text-zinc-100"
            />
            <p className="text-sm text-zinc-400">По умолчанию: раз в 2 дня (автосохранение в БД)</p>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label className="text-sm text-zinc-300 font-medium">Telegram ID администратора для предпросмотра</Label>
            <Input
              type="text"
              value={adminIdInput}
              onChange={(e) => {
                setAdminIdInput(e.target.value);
                if (e.target.value.trim()) triggerRealtimeConfigSave({ admin_telegram_id: e.target.value.trim() });
              }}
              onBlur={() => triggerRealtimeConfigSave({ admin_telegram_id: adminIdInput.trim() || '169262990' })}
              placeholder="169262990"
              className="bg-zinc-900 border-white/15 text-sm h-11 rounded-xl font-mono text-zinc-100"
            />
            <p className="text-sm text-zinc-400">Сюда моментально доставляются тестовые посты для согласования перед дневной отправкой</p>
          </div>
        </div>

        <div className="pt-4 border-t border-white/10 flex items-center justify-end gap-3 flex-wrap">
          <span className="text-sm text-zinc-400">Все изменения фиксируются в БД в реальном времени</span>
          <Button
            onClick={handleSaveSettings}
            className="text-sm px-6 h-11 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 font-semibold shadow-md"
          >
            Сохранить параметры расписания
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-white/15 bg-zinc-950/70 backdrop-blur-2xl p-5 sm:p-7 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-300">
            <Send className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-lg font-bold text-white">Проверка доставки тестовых мемов</h4>
            <p className="text-sm text-zinc-400">
              Мгновенный тест отправки мемов в новом формате с заголовками H1-2 и встроенной картинкой без лишних служебных плашек
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {[
            {
              aud: 'clients' as const,
              title: 'Мем для Клиентов (@SAV_AI_Sales_Bot)',
              desc: 'Будни бизнеса без ИИ против легкости с ИИ-продавцом, кнопка «Хочу ИИ-бизнес»',
              btnLabel: 'Отправить тест Клиентов',
            },
            {
              aud: 'partners' as const,
              title: 'Мем для Партнеров (@SAVPartnerBot)',
              desc: 'Партнерские выплаты, пассивный доход и спокойствие, кнопка «Твой ИИ-Партнер»',
              btnLabel: 'Отправить тест Партнеров',
            },
          ].map((card) => (
            <div key={card.aud} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white mb-1">{card.title}</div>
                <p className="text-sm text-zinc-400">{card.desc}</p>
              </div>
              <Button
                onClick={async () => {
                  const targetPost = posts.find((p) => p.target_audience === card.aud) || posts[0];
                  if (!targetPost) {
                    toast({ title: `Нет сохраненных постов` });
                    return;
                  }
                  try {
                    await fetch('/api/meme-autopilot/send-test-admin', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ postId: targetPost.id, adminTelegramId: adminIdInput || '169262990' }),
                    });
                    toast({ title: `Тест отправлен на ${adminIdInput || '169262990'}` });
                  } catch {
                    toast({ title: 'Ошибка отправки теста' });
                  }
                }}
                className="w-full text-sm rounded-xl border border-amber-400/40 bg-amber-400/15 hover:bg-amber-400/25 text-amber-300"
              >
                <Send className="h-4 w-4 mr-2" />
                <span>{card.btnLabel}</span>
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
