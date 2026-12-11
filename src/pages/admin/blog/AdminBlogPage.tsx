import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
  Image as ImageIcon,
  ExternalLink,
  RefreshCw,
  Eye,
  Clock,
  Search,
  Database,
  Table as TableIcon,
  ListOrdered,
  ListChecks,
  Radio,
  Video
} from 'lucide-react';
import { toast } from 'sonner';
import { SystemAdminLayout } from '../SystemAdminLayout';
import MarkdownArticleBody from '@/components/blog/MarkdownArticleBody';
import { DIRECT_ASSETS } from '@/utils/fileStorage';
import { LiquidConfirmDialog } from '@/components/common/LiquidConfirmDialog';
import ChannelSyncPanel from './ChannelSyncPanel';

interface BlogArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_markdown: string;
  cover_image_url: string;
  cover_video_url?: string | null;
  category: string;
  read_time_minutes: number;
  author_name: string;
  author_role: string;
  seo_title: string;
  seo_description: string;
  seo_keywords: string;
  views_count: number;
  is_published: boolean;
  created_at?: string;
  updated_at?: string;
}

function isVideoUrl(url?: string | null): boolean {
  return typeof url === 'string' && /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url.trim());
}

const CATEGORIES = [
  'автоматизация продаж',
  'кейсы и окупаемость',
  'инструкции и внедрение',
  'готовые связки',
  'нейро-сотрудники'
];

const EMPTY_DRAFT: Partial<BlogArticle> = {
  title: '',
  slug: '',
  category: 'автоматизация продаж',
  read_time_minutes: 6,
  excerpt: '',
  content_markdown: `## Введение\n\nОпишите проблему бизнеса и предпосылки автоматизации...\n\n## Ключевые показатели эффективности\n\n| Показатель | До внедрения | После SAV AI |\n| --- | --- | --- |\n| Скорость ответа | 25 минут | 4 секунды |\n| Конверсия в квал-лид | 18% | 42% |\n| Нагрузка на менеджеров | 100% | 30% |\n\n## Пошаговый план запуска\n\n1. Подключите канал связи (Telegram, WhatsApp или сайт)\n2. Загрузите регламенты и базу знаний компании\n3. Настройте интеграцию с CRM и уведомления команды`,
  cover_image_url: DIRECT_ASSETS.STEAM_CITY_POSTER,
  author_name: 'SAV AI Эксперт',
  author_role: 'Архитектор ИИ-систем',
  seo_title: '',
  seo_description: '',
  seo_keywords: '',
  is_published: true
};

export const AdminBlogPage: React.FC = () => {
  const [articles, setArticles] = useState<BlogArticle[]>([]);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isGeneratingText, setIsGeneratingText] = useState<boolean>(false);
  const [isSendingTelegram, setIsSendingTelegram] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [mobileListOpen, setMobileListOpen] = useState<boolean>(false);

  const [formData, setFormData] = useState<Partial<BlogArticle>>(EMPTY_DRAFT);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [imagePromptOpen, setImagePromptOpen] = useState(false);
  const [deleteArticleId, setDeleteArticleId] = useState<string | null>(null);
  const [channelSyncOpen, setChannelSyncOpen] = useState<boolean>(false);

  // Load all articles directly from BD ProTalk (source of truth)
  const fetchArticles = async (preferArticleId?: string | null) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/v1/blog/admin/articles', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.articles)) {
          setArticles(data.articles);
          const targetId = preferArticleId !== undefined ? preferArticleId : selectedArticleId;
          if (targetId) {
            const matched = data.articles.find((a: BlogArticle) => a.id === targetId);
            if (matched) {
              setSelectedArticleId(matched.id);
              setFormData({ ...matched });
              setHasUnsavedChanges(false);
            }
          } else if (data.articles.length > 0 && preferArticleId === undefined) {
            setSelectedArticleId(data.articles[0].id);
            setFormData({ ...data.articles[0] });
            setHasUnsavedChanges(false);
          }
        }
      } else {
        toast.error('Не удалось загрузить статьи из BD ProTalk');
      }
    } catch (err) {
      console.error('Failed to load admin articles:', err);
      toast.error('Ошибка соединения с BD ProTalk');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchArticles();
  }, []);

  const updateForm = (updater: (prev: Partial<BlogArticle>) => Partial<BlogArticle>) => {
    setFormData(updater);
    setHasUnsavedChanges(true);
  };

  const selectArticle = (art: BlogArticle) => {
    setSelectedArticleId(art.id);
    setFormData({ ...art });
    setHasUnsavedChanges(false);
    setMobileListOpen(false);
  };

  const handleCreateNew = () => {
    setSelectedArticleId(null);
    setFormData({ ...EMPTY_DRAFT });
    setHasUnsavedChanges(true);
    setMobileListOpen(false);
    toast.info('Режим создания нового поста. Заполните поля и сохраните в BD ProTalk.');
  };

  const transliterateSlug = (text: string) => {
    const ruMap: Record<string, string> = {
      'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'zh',
      'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o',
      'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'kh', 'ц': 'ts',
      'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu',
      'я': 'ya'
    };
    return text.toLowerCase()
      .split('')
      .map(c => ruMap[c] !== undefined ? ruMap[c] : c)
      .join('')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  const handleTitleChange = (newTitle: string) => {
    updateForm(prev => ({
      ...prev,
      title: newTitle,
      slug: prev.slug && prev.slug !== transliterateSlug(prev.title || '')
        ? prev.slug
        : transliterateSlug(newTitle),
      seo_title: prev.seo_title || newTitle
    }));
  };

  // Insert markdown tag at cursor
  const insertTag = (prefix: string, suffix: string = '', defaultSelected = 'текст') => {
    if (!textareaRef.current) return;
    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    const replacement = `${prefix}${selected || defaultSelected}${suffix}`;
    const newText = text.substring(0, start) + replacement + text.substring(end);

    updateForm(prev => ({ ...prev, content_markdown: newText }));
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + (selected || defaultSelected).length);
    }, 50);
  };

  const handleInsertTable = () => {
    const template = `\n\n| Параметр | Значение до | Результат с SAV AI |\n| --- | --- | --- |\n| Скорость ответа | 30 мин | 3 сек |\n| Конверсия в сделку | 15% | 38% |\n\n`;
    insertTag(template, '', '');
    toast.success('Шаблон таблицы добавлен в Markdown');
  };

  const handleInsertImage = () => {
    setImagePromptOpen(true);
  };

  const confirmInsertImage = (url?: string, alt?: string) => {
    setImagePromptOpen(false);
    if (!url || !url.trim()) return;
    const caption = (alt && alt.trim()) ? alt.trim() : 'Иллюстрация';
    insertTag(`\n\n![${caption}](${url.trim()})\n\n`, '', '');
    toast.success('Изображение вставлено в текст статьи');
  };

  // Save Article directly into BD ProTalk PostgreSQL (Create or Update)
  const handleSaveArticle = async () => {
    if (!formData.title?.trim() || !formData.content_markdown?.trim()) {
      toast.error('Заполните заголовок и текст статьи перед сохранением');
      return;
    }

    setIsSaving(true);
    try {
      const isUpdating = Boolean(selectedArticleId);
      const url = isUpdating
        ? `/api/v1/blog/admin/articles/${selectedArticleId}`
        : '/api/v1/blog/admin/articles';
      const method = isUpdating ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();

      if (data.success && data.article) {
        toast.success(
          isUpdating
            ? 'Изменения сохранены в BD ProTalk'
            : 'Новый пост создан и сохранён в BD ProTalk'
        );
        setSelectedArticleId(data.article.id);
        setFormData({ ...data.article });
        setHasUnsavedChanges(false);
        await fetchArticles(data.article.id);
      } else {
        toast.error(data.error || 'Ошибка сохранения статьи в BD ProTalk');
      }
    } catch {
      toast.error('Сетевая ошибка при сохранении в BD ProTalk');
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Article from BD ProTalk
  const handleDeleteArticle = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDeleteArticleId(id);
  };

  const executeDeleteArticle = async () => {
    const id = deleteArticleId;
    if (!id) return;
    setDeleteArticleId(null);

    try {
      const res = await fetch(`/api/v1/blog/admin/articles/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        toast.success('Статья удалена из BD ProTalk');
        if (selectedArticleId === id) {
          setSelectedArticleId(null);
          setFormData({ ...EMPTY_DRAFT });
          setHasUnsavedChanges(false);
          await fetchArticles(null);
        } else {
          await fetchArticles(selectedArticleId);
        }
      } else {
        toast.error(data.error || 'Ошибка при удалении из BD ProTalk');
      }
    } catch {
      toast.error('Ошибка сети при удалении');
    }
  };

  // Regenerate text only on manual user demand (no image generation!)
  const handleRegenerateArticleText = async () => {
    const targetTopic = formData.title || 'Автоматизация отдела продаж с помощью ИИ';
    setIsGeneratingText(true);
    toast.info('Генерация структурированного текста статьи (~7000 символов)...');

    try {
      const res = await fetch('/api/v1/blog/admin/regenerate-article', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: targetTopic,
          category: formData.category || 'готовые связки'
        })
      });
      const data = await res.json();
      if (data.success && data.content_markdown) {
        updateForm(prev => ({
          ...prev,
          title: data.title || prev.title,
          slug: data.slug || prev.slug,
          excerpt: data.excerpt || prev.excerpt,
          content_markdown: data.content_markdown,
          read_time_minutes: data.read_time_minutes || 8
        }));
        toast.success(
          `Текст сгенерирован (${data.content_markdown.length} симв.). Нажмите «Сохранить в BD ProTalk», чтобы зафиксировать.`
        );
      } else {
        toast.error(data.error || 'Ошибка генерации текста');
      }
    } catch {
      toast.error('Сетевая ошибка при генерации текста');
    } finally {
      setIsGeneratingText(false);
    }
  };

  // Send Rich Notification to Admin Telegram 169262990
  const handleSendTelegram = async () => {
    if (!selectedArticleId) {
      toast.error('Сначала сохраните пост в BD ProTalk');
      return;
    }

    setIsSendingTelegram(true);
    toast.info('Отправка поста в Telegram админу 169262990...');

    try {
      const res = await fetch('/api/v1/blog/admin/telegram-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleId: selectedArticleId,
          customChatId: '169262990'
        })
      });
      const data = await res.json();

      if (data.success) {
        toast.success('Статья отправлена в Telegram (169262990)');
      } else {
        toast.error(data.error || 'Не удалось отправить сообщение');
      }
    } catch {
      toast.error('Ошибка сети при отправке в Telegram');
    } finally {
      setIsSendingTelegram(false);
    }
  };

  const filteredArticles = articles.filter((art) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      art.title?.toLowerCase().includes(q) ||
      art.category?.toLowerCase().includes(q) ||
      art.slug?.toLowerCase().includes(q)
    );
  });

  return (
    <SystemAdminLayout
      title="Редактор блога SAV AI"
      subtitle="Единый источник истины — база данных BD ProTalk. Все изменения сохраняются напрямую на сервер."
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCreateNew}
            className="px-4 py-2 rounded-xl text-sm font-semibold border border-white/25 bg-black/40 text-white hover:border-amber-400/60 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span>Создать пост</span>
          </button>

          <button
            type="button"
            onClick={handleSaveArticle}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl text-sm font-bold border border-amber-300/80 bg-gradient-to-r from-amber-400/25 via-yellow-400/20 to-amber-500/15 text-amber-100 shadow-[0_0_16px_rgba(231,199,104,0.3)] hover:border-amber-300 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <RefreshCw className="w-4 h-4 animate-spin text-amber-300" /> : <Save className="w-4 h-4 text-amber-300" />}
            <span>{isSaving ? 'Сохранение в БД...' : 'Сохранить в BD ProTalk'}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 w-full">
        {/* Top BD ProTalk Source Banner + Quick Tools */}
        <div className="p-4 rounded-2xl border border-amber-400/35 bg-black/45 backdrop-blur-2xl flex flex-wrap items-center justify-between gap-3 shadow-xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-amber-300/40 bg-amber-400/15 text-amber-200 text-sm font-semibold">
              <Database className="w-4 h-4 text-amber-300" />
              <span>BD ProTalk: {articles.length} записей</span>
            </span>

            {selectedArticleId ? (
              <span className="text-sm text-white/75 font-mono">
                ID: {selectedArticleId}
              </span>
            ) : (
              <span className="px-3 py-1 rounded-xl border border-white/20 bg-white/5 text-amber-200 text-sm font-medium">
                Черновик нового поста (не сохранён в БД)
              </span>
            )}

            {hasUnsavedChanges && (
              <span className="px-3 py-1 rounded-xl border border-amber-300/60 bg-amber-400/20 text-amber-200 text-sm font-semibold">
                Есть несохранённые правки
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRegenerateArticleText}
              disabled={isGeneratingText}
              className="px-3.5 py-2 rounded-xl text-sm font-medium border border-white/20 bg-black/50 text-amber-200 hover:border-amber-400/60 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Сгенерировать текст статьи (~7000 символов) с таблицами и списками без генерации картинок"
            >
              {isGeneratingText ? <RefreshCw className="w-4 h-4 animate-spin text-amber-300" /> : <Sparkles className="w-4 h-4 text-amber-300" />}
              <span>Сгенерировать текст</span>
            </button>

            <button
              type="button"
              onClick={() => setChannelSyncOpen((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                channelSyncOpen
                  ? 'border-amber-300 bg-amber-400/25 text-amber-100 shadow-[0_0_12px_rgba(231,199,104,0.3)]'
                  : 'border-white/25 bg-black/50 text-amber-200 hover:border-amber-400/60'
              }`}
              title="Настройка автопостинга из Telegram-канала (@SAVparserBot) и смена домена Webhook"
            >
              <Radio className="w-4 h-4 text-amber-300" />
              <span>Автопостинг TG</span>
            </button>

            <button
              type="button"
              onClick={handleSendTelegram}
              disabled={isSendingTelegram || !selectedArticleId}
              className="px-3.5 py-2 rounded-xl text-sm font-semibold border border-amber-400/60 bg-gradient-to-r from-amber-400/20 to-amber-500/15 text-amber-100 hover:border-amber-300 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              title="Отправить сохранённый пост админу в Telegram (169262990)"
            >
              {isSendingTelegram ? <RefreshCw className="w-4 h-4 animate-spin text-amber-300" /> : <Send className="w-4 h-4 text-amber-300" />}
              <span>В Telegram (169262990)</span>
            </button>
          </div>
        </div>

        {channelSyncOpen && (
          <ChannelSyncPanel
            categories={CATEGORIES}
            onArticlesChanged={() => fetchArticles()}
          />
        )}

        {/* Mobile Toggle for Vertical Article List */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setMobileListOpen(!mobileListOpen)}
            className="w-full p-3.5 rounded-2xl border border-amber-400/40 bg-black/50 backdrop-blur-xl flex items-center justify-between text-sm font-semibold text-amber-200"
          >
            <span className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-amber-300" />
              <span>Список постов в BD ProTalk ({articles.length})</span>
            </span>
            <span className="text-sm text-white/75">{mobileListOpen ? 'Скрыть' : 'Выбрать'}</span>
          </button>
        </div>

        {/* 3-Column Full-Width Workspace: Left Vertical List (3) + Editor (5) + Live Preview (4) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Vertical Sidebar List of Articles in BD ProTalk */}
          <aside
            className={`${
              mobileListOpen ? 'block' : 'hidden'
            } lg:block lg:col-span-3 rounded-2xl border border-white/20 bg-black/50 backdrop-blur-2xl p-4 shadow-2xl space-y-3 lg:sticky lg:top-4`}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="text-sm font-bold text-amber-200 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Статьи ({articles.length})</span>
              </div>
              <button
                type="button"
                onClick={() => fetchArticles()}
                disabled={isLoading}
                className="p-1.5 rounded-lg border border-white/15 bg-black/40 text-white/75 hover:text-amber-200 hover:border-amber-400/50 transition-all cursor-pointer"
                title="Обновить список из BD ProTalk"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-amber-300' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleCreateNew}
              className="w-full py-2.5 px-3 rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-400/25 via-yellow-400/15 to-amber-500/20 text-amber-100 text-sm font-bold flex items-center justify-center gap-2 hover:border-amber-300 transition-all cursor-pointer shadow-[0_0_14px_rgba(231,199,104,0.2)]"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Создать новый пост</span>
            </button>

            <div className="relative">
              <Search className="w-4 h-4 text-white/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по заголовку..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-white/15 bg-black/60 text-white placeholder-white/40 text-sm focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Vertical Scrollable List */}
            <div className="max-h-[60vh] lg:max-h-[calc(100vh-310px)] overflow-y-auto space-y-2 pr-1">
              {isLoading && articles.length === 0 ? (
                <div className="p-4 text-center text-sm text-white/60">
                  Загрузка из BD ProTalk...
                </div>
              ) : filteredArticles.length === 0 ? (
                <div className="p-4 text-center text-sm text-white/60">
                  Статьи не найдены
                </div>
              ) : (
                filteredArticles.map((art) => {
                  const isSelected = art.id === selectedArticleId;
                  return (
                    <div
                      key={art.id}
                      onClick={() => selectArticle(art)}
                      className={`p-3 rounded-xl border text-sm transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? 'border-amber-400/80 bg-gradient-to-r from-amber-400/20 to-yellow-500/10 text-white shadow-[0_0_15px_rgba(231,199,104,0.2)]'
                          : 'border-white/10 bg-black/45 text-zinc-300 hover:border-white/30 hover:bg-black/65'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm leading-snug break-words line-clamp-2">
                          {art.title}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteArticle(art.id, e)}
                          className="p-1.5 rounded-lg text-white/45 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
                          title="Удалить статью из BD ProTalk"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-lg border text-sm ${
                              art.is_published
                                ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                                : 'border-white/15 bg-white/5 text-white/60'
                            }`}
                          >
                            {art.is_published ? 'Опубликована' : 'Черновик'}
                          </span>
                          {(art.cover_video_url || isVideoUrl(art.cover_image_url)) && (
                            <span
                              title="Видеообложка"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border border-amber-400/35 bg-black/50 text-amber-300 text-xs"
                            >
                              <Video className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                        <span className="text-white/55 flex items-center gap-1 text-sm">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{art.read_time_minutes || 4} мин</span>
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* CENTER: Editor Form (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-2xl border border-white/20 bg-black/50 backdrop-blur-2xl space-y-4 shadow-2xl">
              <div className="text-base font-bold text-white flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="bg-gradient-to-r from-amber-200 via-yellow-200 to-amber-300 bg-clip-text text-transparent">
                  {selectedArticleId ? 'Редактирование поста' : 'Создание нового поста'}
                </span>

                <label className="text-sm text-zinc-200 flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.is_published)}
                    onChange={(e) => updateForm(prev => ({ ...prev, is_published: e.target.checked }))}
                    className="w-4 h-4 accent-amber-400 rounded border-amber-400"
                  />
                  <span>Опубликована на сайте</span>
                </label>
              </div>

              {/* Title Input */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-amber-200 block">Заголовок статьи:</label>
                <input
                  type="text"
                  value={formData.title || ''}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Например: Как ИИ-ассистент снижает расходы на отдел продаж..."
                  className="w-full px-4 py-2.5 rounded-xl border border-white/20 bg-black/60 text-white placeholder-white/40 text-sm font-medium focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Slug & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-white/80 block">URL Slug (латиница):</label>
                  <input
                    type="text"
                    value={formData.slug || ''}
                    onChange={(e) => updateForm(prev => ({ ...prev, slug: e.target.value }))}
                    placeholder="kak-ii-assistent-snizhaet-fot"
                    className="w-full px-3.5 py-2 rounded-xl border border-white/20 bg-black/60 text-amber-200 font-mono text-sm focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-white/80 block">Рубрика:</label>
                  <select
                    value={formData.category || 'автоматизация продаж'}
                    onChange={(e) => updateForm(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/20 bg-black/60 text-white text-sm focus:border-amber-400 focus:outline-none"
                  >
                    {CATEGORIES.map(c => (
                      <option key={c} value={c} className="bg-zinc-900 text-white">{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Cover Image URL (manual input) & Read Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-sm font-semibold text-white/80 block">URL обложки (вставьте свою ссылку):</label>
                  <input
                    type="text"
                    value={formData.cover_image_url || ''}
                    onChange={(e) => updateForm(prev => ({ ...prev, cover_image_url: e.target.value }))}
                    placeholder="https://file.pro-talk.ru/..."
                    className="w-full px-3.5 py-2 rounded-xl border border-white/20 bg-black/60 text-white text-sm font-mono focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-white/80 block">Время (мин):</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={formData.read_time_minutes || 4}
                    onChange={(e) => updateForm(prev => ({ ...prev, read_time_minutes: parseInt(e.target.value, 10) || 4 }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/20 bg-black/60 text-white text-sm focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Excerpt */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-white/80 block">Краткое описание (лид / анонс):</label>
                <textarea
                  rows={2}
                  value={formData.excerpt || ''}
                  onChange={(e) => updateForm(prev => ({ ...prev, excerpt: e.target.value }))}
                  placeholder="1-2 предложения с сутью статьи для карточки, превью и Telegram..."
                  className="w-full px-3.5 py-2 rounded-xl border border-white/20 bg-black/60 text-white text-sm focus:border-amber-400 focus:outline-none leading-relaxed"
                />
              </div>

              {/* Markdown Toolbar & Body */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-semibold text-amber-200">Текст статьи (Markdown):</label>
                  <span className="text-sm font-mono text-amber-300 bg-amber-400/15 border border-amber-400/30 px-2.5 py-0.5 rounded-lg font-semibold">
                    {(formData.content_markdown || '').length} симв.
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={() => insertTag('## ', '')} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-sm text-zinc-200 hover:border-amber-400/50 cursor-pointer" title="Заголовок H2">H2</button>
                  <button type="button" onClick={() => insertTag('### ', '')} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-sm text-zinc-200 hover:border-amber-400/50 cursor-pointer" title="Заголовок H3">H3</button>
                  <button type="button" onClick={() => insertTag('**', '**')} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-sm text-zinc-200 hover:border-amber-400/50 font-bold cursor-pointer" title="Жирный">B</button>
                  <button type="button" onClick={() => insertTag('*', '*')} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-sm text-zinc-200 hover:border-amber-400/50 italic cursor-pointer" title="Курсив">I</button>
                  <button type="button" onClick={() => insertTag('- ', '')} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-sm text-zinc-200 hover:border-amber-400/50 cursor-pointer" title="Маркированный список">• Список</button>
                  <button type="button" onClick={() => insertTag('1. ', '')} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-sm text-zinc-200 hover:border-amber-400/50 flex items-center gap-1 cursor-pointer" title="Нумерованный список">
                    <ListOrdered className="w-3.5 h-3.5 text-amber-300" />
                    <span>1. Список</span>
                  </button>
                  <button type="button" onClick={() => insertTag('- [x] ', '')} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-sm text-zinc-200 hover:border-amber-400/50 flex items-center gap-1 cursor-pointer" title="Чек-лист">
                    <ListChecks className="w-3.5 h-3.5 text-amber-300" />
                    <span>Чек-лист</span>
                  </button>
                  <button type="button" onClick={handleInsertTable} className="px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/40 text-sm text-amber-200 hover:bg-amber-400/25 flex items-center gap-1 cursor-pointer" title="Вставить таблицу">
                    <TableIcon className="w-3.5 h-3.5 text-amber-300" />
                    <span>Таблица</span>
                  </button>
                  <button type="button" onClick={() => insertTag('> ', '')} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-sm text-zinc-200 hover:border-amber-400/50 cursor-pointer" title="Цитата">Цитата</button>
                  <button type="button" onClick={() => insertTag('```\n', '\n```')} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-sm text-zinc-200 hover:border-amber-400/50 cursor-pointer" title="Блок кода">&lt;/&gt;</button>
                  <button type="button" onClick={handleInsertImage} className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/25 text-sm text-white hover:border-amber-400/60 flex items-center gap-1 cursor-pointer" title="Вставить изображение по URL">
                    <ImageIcon className="w-3.5 h-3.5 text-amber-300" />
                    <span>Картинка URL</span>
                  </button>
                </div>

                <textarea
                  ref={textareaRef}
                  rows={16}
                  value={formData.content_markdown || ''}
                  onChange={(e) => updateForm(prev => ({ ...prev, content_markdown: e.target.value }))}
                  placeholder="Пишите текст статьи в формате Markdown (поддерживаются таблицы, нумерованные списки и чек-листы)..."
                  className="w-full p-4 rounded-xl border border-white/20 bg-black/70 text-zinc-100 font-mono text-sm leading-relaxed focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Author & SEO Block */}
              <div className="p-3.5 rounded-xl border border-white/10 bg-black/40 space-y-3">
                <div className="text-sm font-semibold text-white/90">Автор и SEO-параметры:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-sm text-white/65 block">Автор:</label>
                    <input
                      type="text"
                      value={formData.author_name || ''}
                      onChange={(e) => updateForm(prev => ({ ...prev, author_name: e.target.value }))}
                      className="w-full px-3 py-1.5 rounded-lg border border-white/15 bg-black/60 text-white text-sm focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm text-white/65 block">Роль автора:</label>
                    <input
                      type="text"
                      value={formData.author_role || ''}
                      onChange={(e) => updateForm(prev => ({ ...prev, author_role: e.target.value }))}
                      className="w-full px-3 py-1.5 rounded-lg border border-white/15 bg-black/60 text-white text-sm focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm text-white/65 block">SEO Заголовок:</label>
                    <input
                      type="text"
                      value={formData.seo_title || ''}
                      onChange={(e) => updateForm(prev => ({ ...prev, seo_title: e.target.value }))}
                      placeholder="Заголовок для поисковиков"
                      className="w-full px-3 py-1.5 rounded-lg border border-white/15 bg-black/60 text-white text-sm focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm text-white/65 block">SEO Ключевые слова:</label>
                    <input
                      type="text"
                      value={formData.seo_keywords || ''}
                      onChange={(e) => updateForm(prev => ({ ...prev, seo_keywords: e.target.value }))}
                      placeholder="ии, автоматизация, отдел продаж..."
                      className="w-full px-3 py-1.5 rounded-lg border border-white/15 bg-black/60 text-white text-sm focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-white/65 block">SEO Описание:</label>
                  <input
                    type="text"
                    value={formData.seo_description || ''}
                    onChange={(e) => updateForm(prev => ({ ...prev, seo_description: e.target.value }))}
                    placeholder="Сниппет для выдачи поисковиков..."
                    className="w-full px-3 py-1.5 rounded-lg border border-white/15 bg-black/60 text-white text-sm focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Explicit Bottom Save Button to BD ProTalk */}
              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-white/65">
                  После нажатия статья фиксируется напрямую в BD ProTalk.
                </span>
                <button
                  type="button"
                  onClick={handleSaveArticle}
                  disabled={isSaving}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-bold border border-amber-300 bg-gradient-to-r from-amber-400/30 via-yellow-400/20 to-amber-500/25 text-amber-100 shadow-[0_0_20px_rgba(231,199,104,0.3)] hover:border-amber-200 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? <RefreshCw className="w-4 h-4 animate-spin text-amber-300" /> : <Save className="w-4 h-4 text-amber-300" />}
                  <span>{isSaving ? 'Сохранение в BD ProTalk...' : 'Сохранить статью в BD ProTalk'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Interactive Preview (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            <div className="p-4 rounded-2xl border border-amber-400/40 bg-black/60 backdrop-blur-2xl lg:sticky lg:top-4 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-amber-400" />
                  <span>Предпросмотр на сайте:</span>
                </span>
                {selectedArticleId && formData.slug && (
                  <a
                    href={`/blog/${formData.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-amber-300 hover:text-white flex items-center gap-1"
                  >
                    <span>Открыть на сайте</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="max-h-[calc(100vh-220px)] overflow-y-auto space-y-4 pr-1">
                <div className="p-4 rounded-2xl border border-amber-400/30 bg-black/60 space-y-3">
                  <div className="flex items-center gap-2 text-sm text-white/65">
                    <span className="text-amber-300 font-semibold capitalize">{formData.category}</span>
                    <span>·</span>
                    <span>{formData.read_time_minutes || 4} мин чтения</span>
                  </div>

                  <h3 className="text-xl font-bold text-white leading-snug">
                    {formData.title || 'Заголовок публикации...'}
                  </h3>

                  {formData.excerpt && (
                    <div className="text-sm text-zinc-300 italic border-l-2 border-amber-400/60 pl-3 bg-white/5 py-1.5 rounded-r-lg">
                      {formData.excerpt}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-2xl border border-white/15 bg-black/45">
                  <MarkdownArticleBody
                    content={formData.content_markdown || 'Здесь появится текст статьи...'}
                    compact
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <LiquidConfirmDialog
        open={imagePromptOpen}
        mode="prompt"
        title="Вставка изображения в статью"
        message="Укажите прямой URL изображения и подпись к нему."
        defaultValue="https://"
        placeholder="https://file.pro-talk.ru/..."
        secondInputLabel="Подпись к изображению"
        secondDefaultValue="Иллюстрация к статье"
        secondPlaceholder="Иллюстрация к статье"
        confirmLabel="Вставить"
        onConfirm={(url, alt) => confirmInsertImage(url, alt)}
        onCancel={() => setImagePromptOpen(false)}
      />

      <LiquidConfirmDialog
        open={Boolean(deleteArticleId)}
        title="Удаление статьи"
        message="Удалить эту статью из базы данных BD ProTalk? Действие необратимо."
        confirmLabel="Удалить"
        onConfirm={executeDeleteArticle}
        onCancel={() => setDeleteArticleId(null)}
      />
    </SystemAdminLayout>
  );
};

export default AdminBlogPage;
