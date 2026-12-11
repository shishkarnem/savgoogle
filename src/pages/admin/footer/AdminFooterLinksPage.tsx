import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Save,
  Trash2,
  Pencil,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Eye,
  EyeOff,
  LayoutGrid,
  RefreshCw,
  Check,
  X,
  Database,
  Monitor,
  Smartphone
} from 'lucide-react';
import { toast } from 'sonner';
import { SystemAdminLayout } from '../SystemAdminLayout';
import FooterCloudLinks from '@/components/footer/FooterCloudLinks';
import {
  DEFAULT_CLOUD_SETTINGS,
  FOOTER_ICON_OPTIONS,
  FooterAlignment,
  FooterCloudSettings,
  FooterDistributionMode,
  FooterLinkItem,
  renderFooterIcon
} from '@/components/footer/footerCloudLayout';

const PRIMARY_AMBER_BTN =
  'px-4 py-2 rounded-xl text-sm font-bold border border-amber-300/80 bg-gradient-to-r from-amber-400/25 via-yellow-400/20 to-amber-500/15 text-amber-100 shadow-[0_0_16px_rgba(231,199,104,0.22)] hover:border-amber-300 transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50';
const SECONDARY_GLASS_BTN =
  'px-3.5 py-2 rounded-xl text-sm font-semibold border border-white/25 bg-black/50 text-white hover:border-amber-400/60 hover:text-amber-100 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50';
const DANGER_GLASS_BTN =
  'px-3.5 py-2 rounded-xl text-sm font-medium border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:border-rose-400/70 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50';

export const AdminFooterLinksPage: React.FC = () => {
  const [links, setLinks] = useState<FooterLinkItem[]>([]);
  const [settings, setSettings] = useState<FooterCloudSettings>(DEFAULT_CLOUD_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');

  // Add form state
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newIcon, setNewIcon] = useState('link');
  const [newVariant, setNewVariant] = useState<'glass' | 'gold'>('glass');
  const [newRowGroup, setNewRowGroup] = useState<number>(0);
  const [newTab, setNewTab] = useState(true);

  // Edit row state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    label: string;
    url: string;
    description: string;
    icon_key: string;
    variant: 'glass' | 'gold';
    row_group: number;
    open_in_new_tab: boolean;
  }>({
    label: '',
    url: '',
    description: '',
    icon_key: 'link',
    variant: 'glass',
    row_group: 0,
    open_in_new_tab: true
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const notifyFooterChanged = () => {
    window.dispatchEvent(new Event('sav:footer-links-updated'));
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/footer-links', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && Array.isArray(data.links)) {
        setLinks(data.links);
        if (data.settings) setSettings(data.settings);
      } else {
        toast.error(data.error || 'Не удалось загрузить кнопки подвала');
      }
    } catch {
      toast.error('Ошибка сети при загрузке кнопок подвала');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveCloudSettings = async (nextSettings: FooterCloudSettings) => {
    setSettings(nextSettings);
    setBusy(true);
    try {
      const res = await fetch('/api/admin/footer-links/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextSettings)
      });
      const data = await res.json();
      if (data.success) {
        if (data.settings) setSettings(data.settings);
        if (Array.isArray(data.links)) setLinks(data.links);
        notifyFooterChanged();
        toast.success('Настройки облачного распределения сохранены в базе данных');
      } else {
        toast.error(data.error || 'Не удалось сохранить настройки облака');
      }
    } catch {
      toast.error('Ошибка сети при сохранении настроек облака');
    } finally {
      setBusy(false);
    }
  };

  const handleRebalanceCloud = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/footer-links/rebalance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetRows: settings.maxRows > 0 ? settings.maxRows : undefined })
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.links)) {
        setLinks(data.links);
        if (data.settings) setSettings(data.settings);
        notifyFooterChanged();
        toast.success('Кнопки автоматически перебалансированы для максимально ровных рядов');
      } else {
        toast.error(data.error || 'Не удалось перебалансировать облако');
      }
    } catch {
      toast.error('Ошибка сети при балансировке');
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newUrl.trim()) {
      toast.error('Заполните название и ссылку для новой кнопки');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/admin/footer-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: newLabel.trim(),
          url: newUrl.trim(),
          description: newDesc.trim(),
          icon_key: newIcon,
          variant: newVariant,
          row_group: newRowGroup,
          open_in_new_tab: newTab
        })
      });
      const data = await res.json();
      if (!data.success) {
        toast.error(data.error || 'Ошибка добавления кнопки');
        return;
      }

      if (Array.isArray(data.links)) setLinks(data.links);
      setNewLabel('');
      setNewUrl('');
      setNewDesc('');
      setNewIcon('link');
      setNewVariant('glass');
      setNewRowGroup(0);
      notifyFooterChanged();
      toast.success('Новая кнопка-ссылка сохранена в BD ProTalk');
    } catch {
      toast.error('Ошибка сети при создании кнопки');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (item: FooterLinkItem) => {
    setEditingId(item.id);
    setEditForm({
      label: item.label,
      url: item.url,
      description: item.description || '',
      icon_key: item.icon_key || 'link',
      variant: item.variant || 'glass',
      row_group: item.row_group || 0,
      open_in_new_tab: item.open_in_new_tab !== false
    });
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editForm.label.trim() || !editForm.url.trim()) {
      toast.error('Название и ссылка не могут быть пустыми');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/footer-links/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });
      const data = await res.json();
      if (!data.success) {
        toast.error(data.error || 'Ошибка обновления кнопки');
        return;
      }
      if (Array.isArray(data.links)) setLinks(data.links);
      setEditingId(null);
      notifyFooterChanged();
      toast.success('Кнопка обновлена в базе данных');
    } catch {
      toast.error('Ошибка сети при обновлении кнопки');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (item: FooterLinkItem) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/footer-links/${encodeURIComponent(item.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !item.is_active })
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.links)) {
        setLinks(data.links);
        notifyFooterChanged();
        toast.success(!item.is_active ? 'Кнопка включена в подвале' : 'Кнопка скрыта из подвала');
      } else {
        toast.error(data.error || 'Не удалось изменить видимость');
      }
    } catch {
      toast.error('Ошибка сети');
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= links.length) return;
    const reordered = [...links];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    setLinks(reordered);

    setBusy(true);
    try {
      const res = await fetch('/api/admin/footer-links/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: reordered.map((x) => x.id) })
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.links)) {
        setLinks(data.links);
        notifyFooterChanged();
      }
    } catch {
      toast.error('Ошибка сохранения порядка кнопок');
      void loadData();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/footer-links/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.links)) {
        setLinks(data.links);
        setConfirmDeleteId(null);
        notifyFooterChanged();
        toast.success('Кнопка удалена из базы данных');
      } else {
        toast.error(data.error || 'Не удалось удалить кнопку');
      }
    } catch {
      toast.error('Ошибка сети при удалении кнопки');
    } finally {
      setBusy(false);
    }
  };

  const activeCount = links.filter((l) => l.is_active).length;

  return (
    <SystemAdminLayout
      title="Кнопки подвала и облако ссылок"
      subtitle="Единый источник истины — база данных BD ProTalk. Настраивайте кнопки, ссылки и равномерное облачное распределение по всей ширине подвала."
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            disabled={loading || busy}
            className={SECONDARY_GLASS_BTN}
          >
            <RefreshCw className={`w-4 h-4 text-amber-300 ${loading ? 'animate-spin' : ''}`} />
            <span>Обновить из БД</span>
          </button>

          <button
            type="button"
            onClick={handleRebalanceCloud}
            disabled={busy || activeCount === 0}
            className={PRIMARY_AMBER_BTN}
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Авто-баланс облака</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6 w-full">
        {/* 1. Live Cloud Preview */}
        <section className="p-4 sm:p-5 rounded-2xl border border-amber-400/40 bg-black/50 backdrop-blur-2xl shadow-2xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <Database className="w-5 h-5 text-amber-300 shrink-0" />
              <div>
                <h2 className="text-base sm:text-lg font-bold text-amber-200">
                  Предпросмотр облака подвала ({activeCount} активных из {links.length})
                </h2>
                <p className="text-sm text-zinc-400">
                  Подвал занимает 90% ширины экрана (по 5% отступ слева и справа)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewMode('desktop')}
                className={previewMode === 'desktop' ? PRIMARY_AMBER_BTN : SECONDARY_GLASS_BTN}
              >
                <Monitor className="w-4 h-4 text-amber-300" />
                <span>Десктоп</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('mobile')}
                className={previewMode === 'mobile' ? PRIMARY_AMBER_BTN : SECONDARY_GLASS_BTN}
              >
                <Smartphone className="w-4 h-4 text-amber-300" />
                <span>Мобильный</span>
              </button>
            </div>
          </div>

          <div
            className={`mx-auto transition-all duration-300 rounded-2xl border border-white/15 bg-black/45 p-4 sm:p-5 ${
              previewMode === 'mobile' ? 'max-w-sm' : 'w-full'
            }`}
          >
            <FooterCloudLinks
              links={links}
              settings={settings}
              loading={loading}
              containerBudgetPx={previewMode === 'mobile' ? 320 : 920}
            />
          </div>
        </section>

        {/* 2. Cloud Distribution System Settings */}
        <section className="p-4 sm:p-5 rounded-2xl border border-white/15 bg-black/45 backdrop-blur-2xl shadow-xl space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-amber-200">
            <LayoutGrid className="w-5 h-5 text-amber-300 shrink-0" />
            <span>Система облачного распределения кнопок</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-white/85 block">
                Алгоритм распределения
              </label>
              <select
                value={settings.distributionMode}
                onChange={(e) =>
                  handleSaveCloudSettings({
                    ...settings,
                    distributionMode: e.target.value as FooterDistributionMode
                  })
                }
                disabled={busy}
                className="w-full px-3 py-2.5 rounded-xl border border-white/15 bg-black/70 text-white text-sm focus:border-amber-400 focus:outline-none"
              >
                <option value="balanced_rows">Умное ровное облако (авто-баланс ширины)</option>
                <option value="justified_cloud">Растянутое облако (ровные края строк)</option>
                <option value="centered_pyramid">Симметричное облако по центру</option>
                <option value="manual_rows">Ручное распределение по рядам (1–4)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-white/85 block">
                Выравнивание облака
              </label>
              <select
                value={settings.alignment}
                onChange={(e) =>
                  handleSaveCloudSettings({
                    ...settings,
                    alignment: e.target.value as FooterAlignment
                  })
                }
                disabled={busy}
                className="w-full px-3 py-2.5 rounded-xl border border-white/15 bg-black/70 text-white text-sm focus:border-amber-400 focus:outline-none"
              >
                <option value="right">К правому краю (классический)</option>
                <option value="center">По центру блока</option>
                <option value="left">К левому краю</option>
                <option value="stretch">Растянуть равномерно по всей ширине</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-white/85 block">
                Количество рядов в облаке
              </label>
              <select
                value={String(settings.maxRows || 0)}
                onChange={(e) =>
                  handleSaveCloudSettings({
                    ...settings,
                    maxRows: Number(e.target.value) || 0
                  })
                }
                disabled={busy}
                className="w-full px-3 py-2.5 rounded-xl border border-white/15 bg-black/70 text-white text-sm focus:border-amber-400 focus:outline-none"
              >
                <option value="0">Автоматически по ширине экрана</option>
                <option value="2">2 ровных ряда</option>
                <option value="3">3 ровных ряда</option>
                <option value="4">4 ровных ряда</option>
              </select>
            </div>
          </div>

          <p className="text-sm text-zinc-400">
            Нажмите «Авто-баланс облака» вверху страницы, чтобы сервер автоматически скомбинировал длинные и короткие названия для максимально ровной ширины всех строк и записал порядок в базу.
          </p>
        </section>

        {/* 3. Add New Button Form */}
        <form
          onSubmit={handleCreate}
          className="p-4 sm:p-5 rounded-2xl border border-amber-400/35 bg-black/45 backdrop-blur-2xl shadow-xl space-y-4"
        >
          <div className="text-base font-bold text-amber-200 flex items-center gap-2">
            <Plus className="w-5 h-5 text-amber-300 shrink-0" />
            <span>Добавить новую кнопку-ссылку в подвал</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="space-y-1">
              <label className="text-sm font-semibold text-white/85 block">Название кнопки</label>
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Например: Кейсы автоматизации"
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/60 text-white placeholder-white/40 text-sm focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-semibold text-white/85 block">Ссылка</label>
              <input
                type="text"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://... или /blog"
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/60 text-white placeholder-white/40 text-sm focus:border-amber-400 focus:outline-none font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-semibold text-white/85 block">
                Подсказка при наведении (опционально)
              </label>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Краткое описание ссылки"
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/60 text-white placeholder-white/40 text-sm focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-semibold text-white/85 block">Иконка</label>
              <select
                value={newIcon}
                onChange={(e) => setNewIcon(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/70 text-white text-sm focus:border-amber-400 focus:outline-none"
              >
                {FOOTER_ICON_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-semibold text-white/85 block">Стиль кнопки</label>
              <select
                value={newVariant}
                onChange={(e) => setNewVariant(e.target.value as 'glass' | 'gold')}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/70 text-white text-sm focus:border-amber-400 focus:outline-none"
              >
                <option value="glass">Тёмное стекло с золотой рамкой</option>
                <option value="gold">Золотая акцентная кнопка</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-semibold text-white/85 block">
                Ряд (для ручного режима)
              </label>
              <select
                value={String(newRowGroup)}
                onChange={(e) => setNewRowGroup(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/70 text-white text-sm focus:border-amber-400 focus:outline-none"
              >
                <option value="0">Авто-распределение</option>
                <option value="1">Ряд 1</option>
                <option value="2">Ряд 2</option>
                <option value="3">Ряд 3</option>
                <option value="4">Ряд 4</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-sm text-white">
              <input
                type="checkbox"
                checked={newTab}
                onChange={(e) => setNewTab(e.target.checked)}
                className="w-4 h-4 accent-amber-400 rounded"
              />
              <span>Открывать ссылку в новой вкладке</span>
            </label>

            <button type="submit" disabled={busy} className={PRIMARY_AMBER_BTN}>
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Добавить кнопку в БД</span>
            </button>
          </div>
        </form>

        {/* 4. Existing Links Management List */}
        <section className="p-4 sm:p-5 rounded-2xl border border-white/15 bg-black/45 backdrop-blur-2xl shadow-xl space-y-3">
          <div className="text-base font-bold text-amber-200">
            Все кнопки подвала в базе данных ({links.length})
          </div>

          {loading && links.length === 0 ? (
            <div className="p-6 text-center text-sm text-zinc-400">Загрузка из BD ProTalk...</div>
          ) : links.length === 0 ? (
            <div className="p-6 text-center text-sm text-zinc-400">
              Кнопок пока нет. Добавьте первую кнопку через форму выше.
            </div>
          ) : (
            <div className="space-y-2.5">
              {links.map((item, idx) => {
                const isEditing = editingId === item.id;
                const isConfirmDelete = confirmDeleteId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
                      item.is_active
                        ? 'border-amber-400/30 bg-black/50'
                        : 'border-white/10 bg-black/30 opacity-75'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="text-sm font-bold text-amber-200">
                          Редактирование кнопки
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-sm font-medium text-white/80 block">Название</label>
                            <input
                              type="text"
                              value={editForm.label}
                              onChange={(e) => setEditForm((p) => ({ ...p, label: e.target.value }))}
                              className="w-full px-3 py-2 rounded-xl border border-amber-400/40 bg-black/60 text-white text-sm focus:border-amber-300 focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-sm font-medium text-white/80 block">Ссылка</label>
                            <input
                              type="text"
                              value={editForm.url}
                              onChange={(e) => setEditForm((p) => ({ ...p, url: e.target.value }))}
                              className="w-full px-3 py-2 rounded-xl border border-amber-400/40 bg-black/60 text-white text-sm font-mono focus:border-amber-300 focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-sm font-medium text-white/80 block">Подсказка</label>
                            <input
                              type="text"
                              value={editForm.description}
                              onChange={(e) =>
                                setEditForm((p) => ({ ...p, description: e.target.value }))
                              }
                              className="w-full px-3 py-2 rounded-xl border border-amber-400/40 bg-black/60 text-white text-sm focus:border-amber-300 focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-sm font-medium text-white/80 block">Иконка</label>
                            <select
                              value={editForm.icon_key}
                              onChange={(e) =>
                                setEditForm((p) => ({ ...p, icon_key: e.target.value }))
                              }
                              className="w-full px-3 py-2 rounded-xl border border-amber-400/40 bg-black/70 text-white text-sm focus:border-amber-300 focus:outline-none"
                            >
                              {FOOTER_ICON_OPTIONS.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-sm font-medium text-white/80 block">Стиль</label>
                            <select
                              value={editForm.variant}
                              onChange={(e) =>
                                setEditForm((p) => ({
                                  ...p,
                                  variant: e.target.value as 'glass' | 'gold'
                                }))
                              }
                              className="w-full px-3 py-2 rounded-xl border border-amber-400/40 bg-black/70 text-white text-sm focus:border-amber-300 focus:outline-none"
                            >
                              <option value="glass">Тёмное стекло</option>
                              <option value="gold">Золотая акцентная</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-sm font-medium text-white/80 block">
                              Ряд (ручной)
                            </label>
                            <select
                              value={String(editForm.row_group)}
                              onChange={(e) =>
                                setEditForm((p) => ({
                                  ...p,
                                  row_group: Number(e.target.value) || 0
                                }))
                              }
                              className="w-full px-3 py-2 rounded-xl border border-amber-400/40 bg-black/70 text-white text-sm focus:border-amber-300 focus:outline-none"
                            >
                              <option value="0">Авто</option>
                              <option value="1">Ряд 1</option>
                              <option value="2">Ряд 2</option>
                              <option value="3">Ряд 3</option>
                              <option value="4">Ряд 4</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <label className="flex items-center gap-2 cursor-pointer text-sm text-white">
                            <input
                              type="checkbox"
                              checked={editForm.open_in_new_tab}
                              onChange={(e) =>
                                setEditForm((p) => ({ ...p, open_in_new_tab: e.target.checked }))
                              }
                              className="w-4 h-4 accent-amber-400 rounded"
                            />
                            <span>Открывать в новой вкладке</span>
                          </label>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(item.id)}
                              disabled={busy}
                              className={PRIMARY_AMBER_BTN}
                            >
                              <Save className="w-4 h-4 text-amber-300" />
                              <span>Сохранить</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className={SECONDARY_GLASS_BTN}
                            >
                              <X className="w-4 h-4" />
                              <span>Отмена</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-2 px-3 py-1 rounded-xl text-sm font-semibold border ${
                                item.variant === 'gold'
                                  ? 'liquid-bubble-gold text-amber-950 border-amber-300'
                                  : 'bg-black/50 text-white border-amber-400/35'
                              }`}
                            >
                              {renderFooterIcon(item.icon_key, item.variant === 'gold')}
                              <span>{item.label}</span>
                            </span>

                            <span className="text-sm text-zinc-400">·</span>
                            <span className="text-sm text-amber-200 font-mono break-all">
                              {item.url}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-400">
                            <span>Порядок: #{idx + 1}</span>
                            <span>Ряд: {item.row_group > 0 ? `Ряд ${item.row_group}` : 'Авто'}</span>
                            <span>{item.open_in_new_tab ? 'Новая вкладка' : 'Текущая вкладка'}</span>
                            {item.description && (
                              <span className="text-zinc-300 break-words">· {item.description}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMove(idx, -1)}
                            disabled={busy || idx === 0}
                            className={SECONDARY_GLASS_BTN}
                            title="Выше"
                          >
                            <ArrowUp className="w-4 h-4 text-amber-300" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleMove(idx, 1)}
                            disabled={busy || idx === links.length - 1}
                            className={SECONDARY_GLASS_BTN}
                            title="Ниже"
                          >
                            <ArrowDown className="w-4 h-4 text-amber-300" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleActive(item)}
                            disabled={busy}
                            className={SECONDARY_GLASS_BTN}
                          >
                            {item.is_active ? (
                              <>
                                <Eye className="w-4 h-4 text-amber-300" />
                                <span>Показана</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-4 h-4 text-zinc-400" />
                                <span>Скрыта</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            disabled={busy}
                            className={PRIMARY_AMBER_BTN}
                          >
                            <Pencil className="w-4 h-4 text-amber-300" />
                            <span>Изменить</span>
                          </button>

                          {isConfirmDelete ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDelete(item.id)}
                                disabled={busy}
                                className={DANGER_GLASS_BTN}
                              >
                                <Check className="w-4 h-4" />
                                <span>Удалить</span>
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
                              onClick={() => setConfirmDeleteId(item.id)}
                              disabled={busy}
                              className={DANGER_GLASS_BTN}
                              title="Удалить кнопку"
                            >
                              <Trash2 className="w-4 h-4" />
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
        </section>
      </div>
    </SystemAdminLayout>
  );
};

export default AdminFooterLinksPage;
