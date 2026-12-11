import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  ExternalLink,
  Save,
  X,
  Database
} from 'lucide-react';
import { toast } from 'sonner';

export interface BlogTelegramChannelItem {
  id: string;
  channel_username: string;
  channel_chat_id: string;
  channel_title: string;
  default_category: string;
  author_name: string;
  is_active: boolean;
  posts_count: number;
  last_post_url: string;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ChannelSourcesManagerProps {
  channels: BlogTelegramChannelItem[];
  categories: string[];
  botUsername: string;
  onChannelsUpdated: (channels: BlogTelegramChannelItem[]) => void;
}

const PRIMARY_AMBER_BTN =
  'px-4 py-2 rounded-xl text-sm font-bold border border-amber-300/80 bg-gradient-to-r from-amber-400/25 via-yellow-400/20 to-amber-500/15 text-amber-100 shadow-[0_0_14px_rgba(231,199,104,0.22)] hover:border-amber-300 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50';
const SECONDARY_GLASS_BTN =
  'px-3.5 py-2 rounded-xl text-sm font-medium border border-white/20 bg-black/50 text-zinc-200 hover:border-amber-400/60 hover:text-amber-100 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50';
const DANGER_GLASS_BTN =
  'px-3.5 py-2 rounded-xl text-sm font-medium border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:border-rose-400/70 hover:bg-rose-500/25 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50';

export const ChannelSourcesManager: React.FC<ChannelSourcesManagerProps> = ({
  channels,
  categories,
  botUsername,
  onChannelsUpdated
}) => {
  const [newHandle, setNewHandle] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editHandle, setEditHandle] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHandle.trim()) {
      toast.error('Введите @никнейм канала (например, @rentrop)');
      return;
    }

    setAdding(true);
    try {
      const res = await fetch('/api/v1/blog/admin/channel-sync/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: newHandle.trim(),
          title: newTitle.trim() || undefined,
          defaultCategory: newCategory.trim() || undefined,
          authorName: newAuthor.trim() || undefined,
          isActive: true
        })
      });
      const data = await res.json();
      if (!data.success) {
        toast.error(data.error || 'Не удалось добавить канал');
        return;
      }

      if (Array.isArray(data.channels)) {
        onChannelsUpdated(data.channels);
      }
      setNewHandle('');
      setNewTitle('');
      setNewCategory('');
      setNewAuthor('');

      if (data.telegramProbe?.ok && data.telegramProbe?.botIsAdmin) {
        toast.success(`Канал ${data.channel?.channel_username || data.channel?.channel_title} подключён (бот админ)`);
      } else if (data.telegramProbe?.ok) {
        toast.warning(
          `Канал добавлен, но бот ${botUsername} пока не администратор в канале (${data.telegramProbe.botStatus || 'нет прав'}). Назначьте бота админом.`
        );
      } else {
        toast.warning(
          `Канал добавлен в базу. Проверка Telegram: ${data.telegramProbe?.error || 'добавьте бота администратором канала'}`
        );
      }
    } catch {
      toast.error('Ошибка сети при добавлении канала');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (ch: BlogTelegramChannelItem) => {
    setEditingId(ch.id);
    setEditHandle(ch.channel_username || ch.channel_chat_id || '');
    setEditTitle(ch.channel_title || '');
    setEditCategory(ch.default_category || '');
    setEditAuthor(ch.author_name || '');
    setConfirmDeleteId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editHandle.trim()) {
      toast.error('Укажите @никнейм канала или числовой номер чата');
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/v1/blog/admin/channel-sync/channels/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: editHandle.trim(),
          channel_title: editTitle.trim(),
          default_category: editCategory.trim(),
          author_name: editAuthor.trim()
        })
      });
      const data = await res.json();
      if (!data.success) {
        toast.error(data.error || 'Не удалось сохранить изменения канала');
        return;
      }

      if (Array.isArray(data.channels)) {
        onChannelsUpdated(data.channels);
      }
      setEditingId(null);
      toast.success('Данные канала обновлены в базе данных');
    } catch {
      toast.error('Ошибка сети при обновлении канала');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (ch: BlogTelegramChannelItem) => {
    setBusyId(ch.id);
    try {
      const res = await fetch(`/api/v1/blog/admin/channel-sync/channels/${encodeURIComponent(ch.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !ch.is_active })
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.channels)) {
        onChannelsUpdated(data.channels);
        toast.success(
          !ch.is_active
            ? `Сбор постов с ${ch.channel_username || ch.channel_title} включён`
            : `Сбор постов с ${ch.channel_username || ch.channel_title} поставлен на паузу`
        );
      } else {
        toast.error(data.error || 'Не удалось изменить статус канала');
      }
    } catch {
      toast.error('Ошибка сети при переключении статуса');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyChannel = async (ch: BlogTelegramChannelItem) => {
    setBusyId(ch.id);
    try {
      const res = await fetch(`/api/v1/blog/admin/channel-sync/channels/${encodeURIComponent(ch.id)}/verify`, {
        method: 'POST'
      });
      const data = await res.json();
      if (Array.isArray(data.channels)) {
        onChannelsUpdated(data.channels);
      }
      if (data.success && data.telegramProbe?.botIsAdmin) {
        toast.success(
          `Права подтверждены: ${botUsername} является администратором в ${data.channel?.channel_title || ch.channel_username}`
        );
      } else if (data.telegramProbe?.ok) {
        toast.warning(`Канал найден (${data.telegramProbe.title}), но бот ${botUsername} пока не администратор`);
      } else {
        toast.error(data.error || 'Бот не видит этот канал — добавьте бота администратором');
      }
    } catch {
      toast.error('Ошибка сети при проверке канала');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteChannel = async (ch: BlogTelegramChannelItem) => {
    setBusyId(ch.id);
    try {
      const res = await fetch(`/api/v1/blog/admin/channel-sync/channels/${encodeURIComponent(ch.id)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.channels)) {
        onChannelsUpdated(data.channels);
        setConfirmDeleteId(null);
        toast.success(`Канал ${ch.channel_username || ch.channel_title} удалён из базы источников`);
      } else {
        toast.error(data.error || 'Не удалось удалить канал');
      }
    } catch {
      toast.error('Ошибка сети при удалении канала');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-amber-400/30 bg-black/45 backdrop-blur-xl space-y-4">
      <div className="space-y-1">
        <h3 className="text-base sm:text-lg font-bold text-amber-200 flex items-center gap-2 flex-wrap">
          <Database className="w-5 h-5 text-amber-300 shrink-0" />
          <span>Подключённые Telegram-каналы ({channels.length})</span>
        </h3>
        <p className="text-sm text-zinc-300 break-words">
          Единый список источников хранится в базе данных сервера. Посты из всех активных каналов попадают в общий блог и единую ленту рассылки.
        </p>
      </div>

      {/* Add new channel form */}
      <form
        onSubmit={handleAddChannel}
        className="p-3.5 sm:p-4 rounded-2xl border border-white/15 bg-black/45 space-y-3"
      >
        <div className="text-sm font-bold text-amber-200">Добавить новый канал-источник</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1 min-w-0">
            <label className="text-sm font-medium text-white/80 block">
              Никнейм канала с @
            </label>
            <input
              type="text"
              value={newHandle}
              onChange={(e) => setNewHandle(e.target.value)}
              placeholder="@rentrop"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/60 text-white placeholder-white/40 text-sm focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="space-y-1 min-w-0">
            <label className="text-sm font-medium text-white/80 block">
              Название (опционально)
            </label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Подтянется из Telegram"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/60 text-white placeholder-white/40 text-sm focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="space-y-1 min-w-0">
            <label className="text-sm font-medium text-white/80 block">
              Рубрика блога
            </label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/70 text-white text-sm focus:border-amber-400 focus:outline-none"
            >
              <option value="">По общей настройке</option>
              <option value="новости и кейсы">новости и кейсы</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1 min-w-0">
            <label className="text-sm font-medium text-white/80 block">
              Имя автора (опционально)
            </label>
            <input
              type="text"
              value={newAuthor}
              onChange={(e) => setNewAuthor(e.target.value)}
              placeholder="По названию канала"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/60 text-white placeholder-white/40 text-sm focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-sm text-zinc-400 break-words">
            Добавьте бота {botUsername} администратором в новый канал Telegram.
          </span>
          <button type="submit" disabled={adding} className={PRIMARY_AMBER_BTN}>
            <Plus className="w-4 h-4 text-amber-300" />
            <span>{adding ? 'Добавление...' : 'Добавить канал'}</span>
          </button>
        </div>
      </form>

      {/* Channels list */}
      {channels.length === 0 ? (
        <div className="p-4 rounded-xl border border-white/15 bg-black/45 text-sm text-zinc-300">
          Список каналов пуст. Добавьте первый канал (например, @SAV_AI или @rentrop) через форму выше.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {channels.map((ch) => {
            const isEditing = editingId === ch.id;
            const isBusy = busyId === ch.id;
            const isConfirmingDelete = confirmDeleteId === ch.id;

            return (
              <div
                key={ch.id}
                className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
                  ch.is_active
                    ? 'border-amber-400/35 bg-black/50'
                    : 'border-white/15 bg-black/35'
                } space-y-3`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="text-sm font-bold text-amber-200">
                      Редактирование канала
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="space-y-1 min-w-0">
                        <label className="text-sm font-medium text-white/80 block">
                          Адрес канала (@никнейм)
                        </label>
                        <input
                          type="text"
                          value={editHandle}
                          onChange={(e) => setEditHandle(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-amber-400/40 bg-black/60 text-white text-sm focus:border-amber-300 focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1 min-w-0">
                        <label className="text-sm font-medium text-white/80 block">
                          Название канала
                        </label>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-amber-400/40 bg-black/60 text-white text-sm focus:border-amber-300 focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1 min-w-0">
                        <label className="text-sm font-medium text-white/80 block">
                          Рубрика постов
                        </label>
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-amber-400/40 bg-black/70 text-white text-sm focus:border-amber-300 focus:outline-none"
                        >
                          <option value="">По общей настройке</option>
                          <option value="новости и кейсы">новости и кейсы</option>
                          {categories.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1 min-w-0">
                        <label className="text-sm font-medium text-white/80 block">
                          Автор статей
                        </label>
                        <input
                          type="text"
                          value={editAuthor}
                          onChange={(e) => setEditAuthor(e.target.value)}
                          placeholder="По названию канала"
                          className="w-full px-3 py-2 rounded-xl border border-amber-400/40 bg-black/60 text-white text-sm focus:border-amber-300 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(ch.id)}
                        disabled={savingEdit}
                        className={PRIMARY_AMBER_BTN}
                      >
                        <Save className="w-4 h-4 text-amber-300" />
                        <span>{savingEdit ? 'Сохранение...' : 'Сохранить изменения'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className={SECONDARY_GLASS_BTN}
                      >
                        <X className="w-4 h-4" />
                        <span>Отмена</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-white break-words">
                          {ch.channel_title || ch.channel_username || ch.channel_chat_id}
                        </span>
                        {ch.channel_username && (
                          <span className="text-sm font-semibold text-amber-300 break-all">
                            {ch.channel_username}
                          </span>
                        )}
                        <span className="text-sm text-zinc-500">·</span>
                        <span
                          className={`inline-flex items-center gap-1 text-sm font-semibold ${
                            ch.is_active ? 'text-amber-200' : 'text-zinc-400'
                          }`}
                        >
                          {ch.is_active ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                              <span>Активен</span>
                            </>
                          ) : (
                            <>
                              <PauseCircle className="w-4 h-4 text-orange-300 shrink-0" />
                              <span>На паузе</span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-300 break-words">
                        <span>Постов в блоге: {ch.posts_count || 0}</span>
                        {ch.channel_chat_id && (
                          <span className="font-mono text-sm text-zinc-400">Чат: {ch.channel_chat_id}</span>
                        )}
                        {ch.default_category && (
                          <span>Рубрика: {ch.default_category}</span>
                        )}
                        {ch.author_name && (
                          <span>Автор: {ch.author_name}</span>
                        )}
                        {ch.last_post_url && (
                          <a
                            href={ch.last_post_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-amber-300 font-medium hover:underline inline-flex items-center gap-1"
                          >
                            <span>Крайний пост</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleVerifyChannel(ch)}
                        disabled={isBusy}
                        className={SECONDARY_GLASS_BTN}
                      >
                        <ShieldCheck className="w-4 h-4 text-amber-300" />
                        <span>Проверить права</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(ch)}
                        disabled={isBusy}
                        className={SECONDARY_GLASS_BTN}
                      >
                        {ch.is_active ? (
                          <>
                            <PauseCircle className="w-4 h-4 text-orange-300" />
                            <span>Пауза</span>
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-4 h-4 text-amber-300" />
                            <span>Включить</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => startEdit(ch)}
                        disabled={isBusy}
                        className={PRIMARY_AMBER_BTN}
                      >
                        <Pencil className="w-4 h-4 text-amber-300" />
                        <span>Изменить</span>
                      </button>

                      {isConfirmingDelete ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteChannel(ch)}
                            disabled={isBusy}
                            className={DANGER_GLASS_BTN}
                          >
                            Подтвердить
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className={SECONDARY_GLASS_BTN}
                          >
                            Отмена
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ch.id)}
                          disabled={isBusy}
                          className={DANGER_GLASS_BTN}
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Удалить</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ChannelSourcesManager;
