import React, { useState, useEffect, useCallback } from 'react';
import {
  Radio,
  Globe,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  DownloadCloud,
  ExternalLink,
  Link2,
  Unlink,
  Bot,
  Save,
  ScrollText
} from 'lucide-react';
import { toast } from 'sonner';
import { ChannelSourcesManager, BlogTelegramChannelItem } from './ChannelSourcesManager';

const DOMAIN_PRESETS = [
  'https://savbot.ru',
  'https://sav-ai.ru',
  'https://aisav.ru',
  'https://ai-greenland.ru',
  'https://aisav.online'
];

const PRIMARY_AMBER_BTN =
  'px-4 py-2 rounded-xl text-sm font-bold border border-amber-300/80 bg-gradient-to-r from-amber-400/25 via-yellow-400/20 to-amber-500/15 text-amber-100 shadow-[0_0_16px_rgba(231,199,104,0.22)] hover:border-amber-300 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50';
const SECONDARY_GLASS_BTN =
  'px-3.5 py-2 rounded-xl text-sm font-semibold border border-white/25 bg-black/50 text-white hover:border-amber-400/60 hover:text-amber-100 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50';

interface ChannelSyncPanelProps {
  categories: string[];
  onArticlesChanged: () => void;
}

export const ChannelSyncPanel: React.FC<ChannelSyncPanelProps> = ({
  categories,
  onArticlesChanged
}) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settingWebhook, setSettingWebhook] = useState(false);
  const [pulling, setPulling] = useState(false);

  const [botUsername, setBotUsername] = useState('@SAVparserBot');
  const [syncMode, setSyncMode] = useState<'polling' | 'webhook'>('polling');
  const [botTokenInput, setBotTokenInput] = useState('');
  const [maskedToken, setMaskedToken] = useState('');
  const [webhookDomain, setWebhookDomain] = useState('https://savbot.ru');
  const [autoPublish, setAutoPublish] = useState(true);
  const [defaultCategory, setDefaultCategory] = useState('новости и кейсы');
  const [authorName, setAuthorName] = useState('SAV AI Канал');
  const [lastSyncedChannel, setLastSyncedChannel] = useState<any>(null);

  const [channels, setChannels] = useState<BlogTelegramChannelItem[]>([]);
  const [botInfo, setBotInfo] = useState<any>(null);
  const [botError, setBotError] = useState<string | null>(null);
  const [webhookInfo, setWebhookInfo] = useState<any>(null);
  const [recentPosts, setRecentPosts] = useState<any[]>([]);
  const [syncLogs, setSyncLogs] = useState<any[]>([]);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/blog/admin/channel-sync', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.config) {
        setBotUsername(data.config.botUsername || '@SAVparserBot');
        setSyncMode(data.config.syncMode === 'webhook' ? 'webhook' : 'polling');
        setMaskedToken(data.config.maskedToken || '');
        setBotTokenInput('');
        setWebhookDomain(data.config.webhookDomain || 'https://savbot.ru');
        setAutoPublish(data.config.autoPublish !== false);
        setDefaultCategory(data.config.defaultCategory || 'новости и кейсы');
        setAuthorName(data.config.authorName || 'SAV AI Канал');
        setLastSyncedChannel(data.config.lastSyncedChannel || null);
        setBotInfo(data.botInfo || null);
        setBotError(data.botError || null);
        setWebhookInfo(data.webhookInfo || null);
        setRecentPosts(Array.isArray(data.recentPosts) ? data.recentPosts : []);
        setSyncLogs(Array.isArray(data.syncLogs) ? data.syncLogs : []);
        setChannels(Array.isArray(data.channels) ? data.channels : []);
      } else {
        toast.error(data.error || 'Не удалось загрузить настройки Telegram-канала');
      }
    } catch {
      toast.error('Ошибка сети при загрузке настроек канала');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleSaveConfig = async (applyWebhook = false, overrideSyncMode?: 'polling' | 'webhook') => {
    const modeToSave = overrideSyncMode || syncMode;
    setSaving(true);
    try {
      const res = await fetch('/api/v1/blog/admin/channel-sync/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botToken: botTokenInput.trim() || undefined,
          botUsername,
          syncMode: modeToSave,
          webhookDomain,
          autoPublish,
          defaultCategory,
          authorName,
          applyWebhook
        })
      });
      const data = await res.json();
      if (data.success) {
        setSyncMode(modeToSave);
        if (modeToSave === 'polling') {
          toast.success('Включён стабильный опрос через EU-прокси (каждые 20 сек., без таймаутов вебхука)');
        } else if (applyWebhook) {
          if (data.webhookResult?.ok) {
            toast.success(`Настройки сохранены и Webhook установлен на ${webhookDomain}`);
          } else {
            toast.warning(
              `Настройки сохранены, но Telegram вернул: ${data.webhookResult?.error || 'ошибка установки webhook'}`
            );
          }
        } else {
          toast.success('Настройки бота-парсера сохранены в BD ProTalk');
        }
        await loadStatus();
      } else {
        toast.error(data.error || 'Ошибка сохранения настроек');
      }
    } catch {
      toast.error('Сетевая ошибка при сохранении настроек');
    } finally {
      setSaving(false);
    }
  };

  const handleSetWebhook = async (domainToApply?: string) => {
    const targetDomain = domainToApply || webhookDomain;
    setSettingWebhook(true);
    try {
      const res = await fetch('/api/v1/blog/admin/channel-sync/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookDomain: targetDomain })
      });
      const data = await res.json();
      if (data.success) {
        setWebhookDomain(targetDomain);
        setSyncMode('webhook');
        toast.success(`Webhook переключён на ${data.webhookUrl}`);
        await loadStatus();
      } else {
        toast.error(data.error || 'Не удалось установить Webhook');
      }
    } catch {
      toast.error('Сетевая ошибка при установке Webhook');
    } finally {
      setSettingWebhook(false);
    }
  };

  const handleDeleteWebhook = async () => {
    setSettingWebhook(true);
    try {
      const res = await fetch('/api/v1/blog/admin/channel-sync/webhook', {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setSyncMode('polling');
        toast.success('Прямой Webhook снят. Включён стабильный опрос через EU-прокси каждые 20 секунд.');
        await loadStatus();
      } else {
        toast.error(data.error || 'Не удалось переключиться в режим опроса');
      }
    } catch {
      toast.error('Ошибка сети при переключении режима');
    } finally {
      setSettingWebhook(false);
    }
  };

  const handlePullUpdates = async () => {
    setPulling(true);
    try {
      const res = await fetch('/api/v1/blog/admin/channel-sync/pull', {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        toast.success(
          `Сбор завершён: новых ${data.imported || 0}, обновлено ${data.updated || 0}, пропущено ${data.skipped || 0}`
        );
        await loadStatus();
        if ((data.imported || 0) > 0 || (data.updated || 0) > 0) {
          onArticlesChanged();
        }
      } else {
        toast.warning(data.error || 'Не удалось собрать посты');
      }
    } catch {
      toast.error('Ошибка сети при сборе постов');
    } finally {
      setPulling(false);
    }
  };

  const formatLogLevel = (level: string) => {
    if (level === 'ERROR') return 'Ошибка';
    if (level === 'WARN') return 'Внимание';
    return 'Инфо';
  };

  const activeWebhookUrl = webhookInfo?.url || '';
  const resolvedBotHandle = botInfo?.username ? `@${botInfo.username}` : botUsername;

  return (
    <section className="p-4 sm:p-5 rounded-2xl border border-amber-400/40 bg-black/55 backdrop-blur-2xl shadow-2xl space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-white/10">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl border border-amber-400/50 bg-amber-400/15 flex items-center justify-center text-amber-300 shrink-0">
            <Radio className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white break-words">
              Автопубликация из Telegram-каналов ({resolvedBotHandle})
            </h2>
            <p className="text-sm text-zinc-400 break-words">
              Текст, фото, альбомы, видео до 20 МБ, ссылки на видео &gt;20 МБ и инлайн-кнопки · Заголовок из первой строки
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {botInfo ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300/45 bg-amber-400/15 text-amber-200 text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Бот активен: @{botInfo.username}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-orange-400/45 bg-orange-500/15 text-orange-200 text-sm font-medium">
              <AlertTriangle className="w-4 h-4 text-orange-300 shrink-0" />
              <span>{botError || (loading ? 'Проверка...' : 'Бот не подключён')}</span>
            </span>
          )}

          <button
            type="button"
            onClick={loadStatus}
            disabled={loading}
            className={SECONDARY_GLASS_BTN}
            title="Обновить статус"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-amber-300' : 'text-amber-300'}`} />
            <span>Обновить</span>
          </button>
        </div>
      </div>

      {/* Dedicated DB-backed Channel Sources Manager */}
      <ChannelSourcesManager
        channels={channels}
        categories={categories}
        botUsername={resolvedBotHandle}
        onChannelsUpdated={setChannels}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Bot & Parsing Settings */}
        <div className="space-y-4 p-4 rounded-2xl border border-white/15 bg-black/45">
          <div className="text-base font-bold text-amber-200 flex items-center gap-2">
            <Bot className="w-5 h-5 text-amber-300 shrink-0" />
            <span>Общие параметры бота-парсера (BD ProTalk)</span>
          </div>

          <div className="space-y-1">
            <label className="text-sm text-white/80 font-semibold block">
              Токен бота {maskedToken ? `(в базе: ${maskedToken})` : ''}
            </label>
            <input
              type="password"
              value={botTokenInput}
              onChange={(e) => setBotTokenInput(e.target.value)}
              placeholder={maskedToken || 'Введите новый токен для замены'}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/60 text-white placeholder-white/40 text-sm focus:border-amber-400 focus:outline-none font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1 min-w-0">
              <label className="text-sm text-white/80 font-semibold block">
                Категория по умолчанию
              </label>
              <select
                value={defaultCategory}
                onChange={(e) => setDefaultCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/70 text-white text-sm focus:border-amber-400 focus:outline-none"
              >
                <option value="новости и кейсы">новости и кейсы</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 min-w-0">
              <label className="text-sm text-white/80 font-semibold block">
                Имя автора по умолчанию
              </label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/60 text-white text-sm focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-sm text-white font-medium">
              <input
                type="checkbox"
                checked={autoPublish}
                onChange={(e) => setAutoPublish(e.target.checked)}
                className="w-4 h-4 accent-amber-400 rounded"
              />
              <span>Публиковать посты сразу (без черновика)</span>
            </label>

            <button
              type="button"
              onClick={() => handleSaveConfig(false)}
              disabled={saving}
              className={SECONDARY_GLASS_BTN}
            >
              <Save className="w-4 h-4 text-amber-300" />
              <span>Сохранить настройки</span>
            </button>
          </div>

          {lastSyncedChannel && (
            <div className="text-sm text-zinc-300 p-3 rounded-xl border border-white/10 bg-black/50 flex flex-wrap items-center justify-between gap-2">
              <span className="break-words">
                Крайний импорт: <strong className="text-amber-200">{lastSyncedChannel.title}</strong>{' '}
                {lastSyncedChannel.username ? `(${lastSyncedChannel.username})` : `(чат: ${lastSyncedChannel.id})`}
              </span>
              {lastSyncedChannel.postUrl && (
                <a
                  href={lastSyncedChannel.postUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-300 font-semibold hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  <span>Открыть пост</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Right: Sync Transport Mode & Domain Switcher */}
        <div className="space-y-4 p-4 rounded-2xl border border-white/15 bg-black/45">
          <div className="text-base font-bold text-amber-200 flex items-center gap-2">
            <Globe className="w-5 h-5 text-amber-300 shrink-0" />
            <span>Режим приёма обновлений из Telegram</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => handleDeleteWebhook()}
              disabled={settingWebhook || saving}
              className={syncMode === 'polling' ? PRIMARY_AMBER_BTN : SECONDARY_GLASS_BTN}
            >
              <span>Опрос через EU-прокси (без таймаутов)</span>
            </button>
            <button
              type="button"
              onClick={() => handleSetWebhook()}
              disabled={settingWebhook || saving}
              className={syncMode === 'webhook' ? PRIMARY_AMBER_BTN : SECONDARY_GLASS_BTN}
            >
              <span>Прямой Webhook на домен</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {DOMAIN_PRESETS.map((dom) => {
              const isSelected = webhookDomain.toLowerCase() === dom.toLowerCase();
              return (
                <button
                  key={dom}
                  type="button"
                  onClick={() => setWebhookDomain(dom)}
                  className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-amber-300 bg-amber-400/20 text-amber-100 shadow-[0_0_10px_rgba(231,199,104,0.25)]'
                      : 'border-white/15 bg-black/50 text-zinc-300 hover:border-amber-400/50'
                  }`}
                >
                  {dom.replace('https://', '')}
                </button>
              );
            })}
          </div>

          <div className="space-y-1">
            <label className="text-sm text-white/80 font-semibold block">
              Домен (для канонических ссылок и режима Webhook)
            </label>
            <input
              type="url"
              value={webhookDomain}
              onChange={(e) => setWebhookDomain(e.target.value)}
              placeholder="https://savbot.ru"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/60 text-amber-200 font-mono text-sm focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="p-3 rounded-xl border border-white/10 bg-black/60 text-sm space-y-1">
            <div className="text-zinc-400">Текущий статус транспорта Telegram:</div>
            {syncMode === 'polling' && !activeWebhookUrl ? (
              <div className="text-amber-200 font-semibold break-words">
                Активен стабильный опрос getUpdates через европейский прокси каждые 20 сек. (ошибки Connection timed out отключены)
              </div>
            ) : activeWebhookUrl ? (
              <div className="text-amber-200 font-mono font-semibold break-all">
                Активен Webhook: {activeWebhookUrl}
              </div>
            ) : (
              <div className="text-amber-200 font-medium">
                Опрос через getUpdates через прокси активен
              </div>
            )}
            {typeof webhookInfo?.pending_update_count === 'number' && webhookInfo.pending_update_count > 0 && (
              <div className="text-amber-300 font-medium">
                Ожидают обработки в очереди Telegram: {webhookInfo.pending_update_count}
              </div>
            )}
            {webhookInfo?.last_error_message && (
              <div className="text-rose-300 break-words">
                Последняя ошибка доставки: {webhookInfo.last_error_message}
                {webhookInfo?.last_error_date
                  ? ` (${new Date(webhookInfo.last_error_date * 1000).toLocaleString('ru-RU')})`
                  : ''}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handlePullUpdates}
              disabled={pulling}
              className={PRIMARY_AMBER_BTN}
            >
              <DownloadCloud className={`w-4 h-4 text-amber-300 ${pulling ? 'animate-bounce' : ''}`} />
              <span>{pulling ? 'Сбор постов...' : 'Собрать посты сейчас'}</span>
            </button>

            {syncMode === 'webhook' && (
              <button
                type="button"
                onClick={() => handleSetWebhook()}
                disabled={settingWebhook || saving}
                className={SECONDARY_GLASS_BTN}
              >
                <Link2 className="w-4 h-4 text-amber-300" />
                <span>Установить на {webhookDomain.replace('https://', '')}</span>
              </button>
            )}

            {activeWebhookUrl && (
              <button
                type="button"
                onClick={handleDeleteWebhook}
                disabled={settingWebhook}
                className="px-3.5 py-2 rounded-xl text-sm font-medium border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:border-rose-400/70 transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Unlink className="w-4 h-4" />
                <span>Снять Webhook</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Recent synced posts */}
      {recentPosts.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <div className="text-base font-semibold text-amber-200">
            Последние посты, синхронизированные из Telegram ({recentPosts.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
            {recentPosts.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl border border-white/15 bg-black/45 flex items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    {item.title || `Пост #${item.message_id}`}
                  </div>
                  <div className="text-zinc-400 truncate">
                    {item.channel_title || item.channel_username || item.chat_id}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {item.article_slug && (
                    <a
                      href={`/blog/${item.article_slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg border border-amber-400/45 bg-amber-400/15 text-amber-200 hover:border-amber-300 text-sm font-medium"
                    >
                      Блог
                    </a>
                  )}
                  {item.post_url && (
                    <a
                      href={item.post_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg border border-white/20 bg-black/60 text-zinc-200 hover:text-white text-sm font-medium"
                    >
                      Пост
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Persistent Channel Sync Logs — 2x taller container */}
      <div className="space-y-2.5 pt-2 border-t border-white/10">
        <div className="text-base font-semibold text-amber-200 flex items-center gap-2">
          <ScrollText className="w-5 h-5 text-amber-300 shrink-0" />
          <span>Журнал синхронизации каналов ({syncLogs.length})</span>
        </div>
        {syncLogs.length === 0 ? (
          <div className="text-sm text-zinc-400 p-4 rounded-xl border border-white/15 bg-black/45 min-h-[24rem] flex items-center justify-center text-center">
            Записей синхронизации пока нет — новые события webhook, ошибки скачивания медиа и автовосстановление будут фиксироваться здесь и в «Системных логах».
          </div>
        ) : (
          <div className="space-y-2 min-h-[24rem] max-h-[30rem] overflow-y-auto pr-1 rounded-xl border border-white/10 bg-black/35 p-3">
            {syncLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl border border-white/10 bg-black/50 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 text-sm"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded-lg font-medium text-sm shrink-0 ${
                      log.level === 'ERROR'
                        ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                        : log.level === 'WARN'
                          ? 'bg-orange-500/20 text-orange-200 border border-orange-500/40'
                          : 'bg-amber-500/15 text-amber-200 border border-amber-400/35'
                    }`}
                  >
                    {formatLogLevel(log.level)}
                  </span>
                  <span className="text-zinc-200 break-words">{log.message}</span>
                </div>
                <span className="text-sm text-zinc-400 whitespace-nowrap shrink-0">
                  {log.created_at ? new Date(log.created_at).toLocaleString('ru-RU') : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default ChannelSyncPanel;
