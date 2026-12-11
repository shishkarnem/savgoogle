import React, { useEffect, useState } from 'react';
import {
  Copy,
  Check,
  Edit3,
  Eye,
  Save,
  RotateCcw,
  RefreshCw,
  Rss,
  ExternalLink,
  Code2,
  CheckCircle2,
  Sparkles,
  FileCode
} from 'lucide-react';
import { toast } from 'sonner';
import { SystemAdminLayout } from './SystemAdminLayout';
import { DEFAULT_RSS_AI_INSTRUCTION } from '@/constants/rssInstructionTemplate';

const RSS_MIRRORS = [
  { label: 'savbot.ru (Основной)', rss: 'https://savbot.ru/rss.xml', feed: 'https://savbot.ru/feed.xml' },
  { label: 'sav-ai.ru', rss: 'https://sav-ai.ru/rss.xml', feed: 'https://sav-ai.ru/feed.xml' },
  { label: 'aisav.ru', rss: 'https://aisav.ru/rss.xml', feed: 'https://aisav.ru/feed.xml' },
  { label: 'ai-greenland.ru', rss: 'https://ai-greenland.ru/rss.xml', feed: 'https://ai-greenland.ru/feed.xml' },
  { label: 'aisav.online', rss: 'https://aisav.online/rss.xml', feed: 'https://aisav.online/feed.xml' }
];

const HIGHLIGHTS = [
  'Все 5 доменов-источников (/rss.xml и /feed.xml) + ?limit и ?category',
  'Новый тег <sav:coverVideo> и видеообложки БЕЗ скриншотов-постеров в списках',
  'Запрет дублирования обложки внутри самой статьи (обложка только для списков и OG/Schema)',
  'Сохранение абзацев/переносов строк в тексте и внутри блоков кода (pre-wrap)',
  'Поддержка tg-video, tg-gallery, tg-buttons, tg-collapse (Telegram Bot API 10.3–10.5)'
];

export const AdminRssInstructionPage: React.FC = () => {
  const [instructionText, setInstructionText] = useState<string>(DEFAULT_RSS_AI_INSTRUCTION);
  const [isCustomSaved, setIsCustomSaved] = useState<boolean>(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const [liveXmlOpen, setLiveXmlOpen] = useState<boolean>(false);
  const [liveXmlLoading, setLiveXmlLoading] = useState<boolean>(false);
  const [liveXmlPreview, setLiveXmlPreview] = useState<string>('');

  const loadInstruction = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/rss-instruction', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.success && typeof data.content === 'string' && data.content.trim()) {
          setInstructionText(data.content);
          setIsCustomSaved(true);
          setUpdatedAt(data.updatedAt || null);
        } else {
          setInstructionText(DEFAULT_RSS_AI_INSTRUCTION);
          setIsCustomSaved(false);
          setUpdatedAt(null);
        }
        setHasUnsavedChanges(false);
      }
    } catch {
      setInstructionText(DEFAULT_RSS_AI_INSTRUCTION);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInstruction();
  }, []);

  const handleCopyInstruction = async () => {
    try {
      await navigator.clipboard.writeText(instructionText);
      setIsCopied(true);
      toast.success('Полная инструкция для нейросети скопирована в буфер обмена');
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      toast.error('Не удалось скопировать в буфер обмена');
    }
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      toast.success(`Скопировано: ${url}`);
      setTimeout(() => setCopiedUrl(null), 2000);
    } catch {
      toast.error('Ошибка копирования ссылки');
    }
  };

  const handleSaveToDb = async () => {
    if (!instructionText.trim()) {
      toast.error('Текст инструкции не может быть пустым');
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/rss-instruction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: instructionText })
      });
      const data = await res.json();
      if (data.success) {
        setIsCustomSaved(true);
        setUpdatedAt(data.updatedAt || new Date().toISOString());
        setHasUnsavedChanges(false);
        toast.success('Инструкция сохранена в BD ProTalk');
      } else {
        toast.error(data.error || 'Не удалось сохранить инструкцию');
      }
    } catch {
      toast.error('Ошибка соединения с сервером при сохранении');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetToLatestTemplate = async () => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/rss-instruction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset: true })
      });
      const data = await res.json();
      if (data.success) {
        setInstructionText(DEFAULT_RSS_AI_INSTRUCTION);
        setIsCustomSaved(false);
        setUpdatedAt(null);
        setHasUnsavedChanges(false);
        toast.success('Восстановлен актуальный встроенный шаблон инструкции');
      } else {
        setInstructionText(DEFAULT_RSS_AI_INSTRUCTION);
        setHasUnsavedChanges(false);
      }
    } catch {
      setInstructionText(DEFAULT_RSS_AI_INSTRUCTION);
      setHasUnsavedChanges(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleLiveXml = async () => {
    const nextOpen = !liveXmlOpen;
    setLiveXmlOpen(nextOpen);
    if (nextOpen && !liveXmlPreview) {
      setLiveXmlLoading(true);
      try {
        const res = await fetch('/rss.xml?limit=2', { cache: 'no-store' });
        const xml = await res.text();
        setLiveXmlPreview(xml);
      } catch {
        setLiveXmlPreview('Ошибка загрузки живой RSS-ленты /rss.xml?limit=2');
      } finally {
        setLiveXmlLoading(false);
      }
    }
  };

  const handleRefreshLiveXml = async () => {
    setLiveXmlLoading(true);
    try {
      const res = await fetch('/rss.xml?limit=2', { cache: 'no-store' });
      const xml = await res.text();
      setLiveXmlPreview(xml);
      toast.success('Живой RSS XML обновлён');
    } catch {
      toast.error('Не удалось загрузить /rss.xml');
    } finally {
      setLiveXmlLoading(false);
    }
  };

  const formattedUpdatedAt = updatedAt
    ? new Date(updatedAt).toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : null;

  return (
    <SystemAdminLayout
      title="Инструкция RSS для нейросети"
      subtitle="Актуальное ТЗ для подключения другого сайта к нашему публичному RSS 2.0 блогу — готово к копированию и редактированию"
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyInstruction}
            className="px-4 py-2 rounded-xl text-sm font-bold border border-amber-300/80 bg-gradient-to-r from-amber-400/25 via-yellow-400/20 to-amber-500/15 text-amber-100 shadow-[0_0_16px_rgba(231,199,104,0.3)] hover:border-amber-200 transition-all flex items-center gap-2 cursor-pointer"
          >
            {isCopied ? <Check className="w-4 h-4 text-amber-300" /> : <Copy className="w-4 h-4 text-amber-300" />}
            <span>{isCopied ? 'Скопировано' : 'Копировать инструкцию'}</span>
          </button>

          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleSaveToDb}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl text-sm font-bold border border-amber-400 bg-amber-400/25 text-amber-100 hover:bg-amber-400/35 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? <RefreshCw className="w-4 h-4 animate-spin text-amber-300" /> : <Save className="w-4 h-4 text-amber-300" />}
              <span>Сохранить в BD ProTalk</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-6 w-full">
        {/* Top Summary + Live RSS Endpoints Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* What's included in this version */}
          <div className="lg:col-span-7 p-5 rounded-2xl border border-amber-400/35 bg-black/50 backdrop-blur-2xl shadow-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-base font-bold text-amber-200">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Что учтено в актуальной инструкции</span>
              </div>
              <span className="px-2.5 py-1 rounded-lg border border-amber-400/40 bg-amber-400/15 text-amber-200 text-xs font-mono">
                {isCustomSaved
                  ? `BD ProTalk${formattedUpdatedAt ? ` · ${formattedUpdatedAt}` : ''}`
                  : 'Встроенный шаблон (актуален)'}
              </span>
            </div>

            <ul className="space-y-2 text-sm text-zinc-200">
              {HIGHLIGHTS.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Public RSS Endpoints */}
          <div className="lg:col-span-5 p-5 rounded-2xl border border-white/20 bg-black/50 backdrop-blur-2xl shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-base font-bold text-white">
                <Rss className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Публичные адреса RSS-ленты</span>
              </div>
              <a
                href="/rss.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs sm:text-sm text-amber-300 hover:text-amber-100 inline-flex items-center gap-1"
              >
                <span>Открыть /rss.xml</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="space-y-2">
              {RSS_MIRRORS.map((m) => (
                <div
                  key={m.rss}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-white/10 bg-black/45 text-xs sm:text-sm"
                >
                  <div className="min-w-0">
                    <div className="text-amber-200 font-medium truncate">{m.rss}</div>
                    <div className="text-white/50 text-xs truncate">Зеркало: {m.feed}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(m.rss)}
                    className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-black/60 text-white/80 hover:text-amber-200 hover:border-amber-400/50 transition-all shrink-0 cursor-pointer flex items-center gap-1 text-xs"
                    title="Скопировать URL RSS"
                  >
                    {copiedUrl === m.rss ? (
                      <Check className="w-3.5 h-3.5 text-amber-300" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedUrl === m.rss ? 'Ок' : 'URL'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Main Instruction Workspace */}
        <div className="p-5 sm:p-6 rounded-2xl border border-amber-400/35 bg-black/55 backdrop-blur-2xl shadow-2xl space-y-4">
          {/* Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditMode(false)}
                className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                  !isEditMode
                    ? 'border-amber-300 bg-amber-400/20 text-amber-100'
                    : 'border-white/15 bg-black/40 text-white/75 hover:border-amber-400/40'
                }`}
              >
                <Eye className="w-4 h-4 text-amber-300" />
                <span>Просмотр</span>
              </button>

              <button
                type="button"
                onClick={() => setIsEditMode(true)}
                className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                  isEditMode
                    ? 'border-amber-300 bg-amber-400/20 text-amber-100'
                    : 'border-white/15 bg-black/40 text-white/75 hover:border-amber-400/40'
                }`}
              >
                <Edit3 className="w-4 h-4 text-amber-300" />
                <span>Редактировать текст</span>
              </button>

              <button
                type="button"
                onClick={handleToggleLiveXml}
                className={`px-3.5 py-2 rounded-xl text-sm font-medium border transition-all flex items-center gap-1.5 cursor-pointer ${
                  liveXmlOpen
                    ? 'border-amber-300/70 bg-amber-400/15 text-amber-200'
                    : 'border-white/15 bg-black/40 text-white/75 hover:border-amber-400/40'
                }`}
              >
                <FileCode className="w-4 h-4 text-amber-300" />
                <span>{liveXmlOpen ? 'Скрыть живой XML' : 'Пример живого /rss.xml'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-mono text-white/60 px-2.5 py-1 rounded-lg bg-black/50 border border-white/10">
                {instructionText.length} симв.
              </span>

              {isCustomSaved && (
                <button
                  type="button"
                  onClick={handleResetToLatestTemplate}
                  disabled={isSaving}
                  className="px-3.5 py-2 rounded-xl text-sm font-medium border border-white/20 bg-black/50 text-zinc-200 hover:border-amber-400/60 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Сбросить пользовательские правки и вернуть актуальный встроенный шаблон"
                >
                  <RotateCcw className="w-4 h-4 text-amber-300" />
                  <span>Сбросить к шаблону</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveToDb}
                disabled={isSaving}
                className="px-3.5 py-2 rounded-xl text-sm font-semibold border border-amber-400/60 bg-black/50 text-amber-200 hover:border-amber-300 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                ) : (
                  <Save className="w-4 h-4 text-amber-300" />
                )}
                <span>Сохранить в БД</span>
              </button>

              <button
                type="button"
                onClick={handleCopyInstruction}
                className="px-4 py-2 rounded-xl text-sm font-bold border border-amber-300 bg-gradient-to-r from-amber-400/30 via-yellow-400/20 to-amber-500/25 text-amber-100 hover:border-amber-200 transition-all flex items-center gap-2 cursor-pointer shadow-[0_0_14px_rgba(231,199,104,0.25)]"
              >
                {isCopied ? <Check className="w-4 h-4 text-amber-300" /> : <Copy className="w-4 h-4 text-amber-300" />}
                <span>{isCopied ? 'Скопировано в буфер!' : 'Копировать для нейросети'}</span>
              </button>
            </div>
          </div>

          {/* Optional Live XML Preview Drawer */}
          {liveXmlOpen && (
            <div className="p-4 rounded-xl border border-amber-400/30 bg-black/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-amber-300" />
                  <span>Реальный ответ сервера /rss.xml?limit=2</span>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshLiveXml}
                  disabled={liveXmlLoading}
                  className="px-2.5 py-1 rounded-lg border border-white/15 bg-black/60 text-xs text-white/80 hover:border-amber-400/50 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-amber-300 ${liveXmlLoading ? 'animate-spin' : ''}`} />
                  <span>Обновить</span>
                </button>
              </div>
              <pre className="max-h-72 overflow-auto p-3 rounded-lg bg-black/90 border border-white/10 text-xs font-mono text-zinc-300 whitespace-pre-wrap break-all">
                {liveXmlLoading ? 'Загрузка /rss.xml?limit=2...' : liveXmlPreview}
              </pre>
            </div>
          )}

          {/* Instruction Viewer or Editor */}
          {isLoading ? (
            <div className="p-12 text-center text-sm text-white/60 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
              <span>Загрузка инструкции...</span>
            </div>
          ) : isEditMode ? (
            <div className="space-y-2">
              <div className="text-xs sm:text-sm text-white/65">
                Измените любой пункт инструкции ниже и нажмите «Сохранить в БД». Новая версия сохранится в BD ProTalk и всегда будет под рукой для копирования.
              </div>
              <textarea
                rows={28}
                value={instructionText}
                onChange={(e) => {
                  setInstructionText(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                className="w-full p-4 rounded-xl border border-amber-400/35 bg-black/80 text-zinc-100 font-mono text-sm leading-relaxed focus:border-amber-300 focus:outline-none"
              />
            </div>
          ) : (
            <pre className="w-full max-h-[70vh] overflow-y-auto p-5 rounded-xl border border-white/15 bg-black/75 text-zinc-100 font-mono text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words select-all">
              {instructionText}
            </pre>
          )}
        </div>
      </div>
    </SystemAdminLayout>
  );
};

export default AdminRssInstructionPage;
