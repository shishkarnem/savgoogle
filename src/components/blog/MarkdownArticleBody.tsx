import React, { useState } from 'react';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChevronDown, ChevronUp, ExternalLink, Play, Video, X } from 'lucide-react';
import { getDirectFileUrl } from '@/utils/fileStorage';

interface MarkdownArticleBodyProps {
  content: string;
  compact?: boolean;
}

const SKIP_LINEBREAK_PARENT_TYPES = new Set(['code', 'inlineCode', 'html', 'yaml', 'toml']);

function remarkPreserveLineBreaks() {
  return (tree: any) => {
    const walk = (node: any) => {
      if (!node || typeof node !== 'object' || SKIP_LINEBREAK_PARENT_TYPES.has(node.type)) {
        return;
      }
      if (!Array.isArray(node.children)) {
        return;
      }

      const nextChildren: any[] = [];
      for (const child of node.children) {
        if (child && child.type === 'text' && typeof child.value === 'string' && child.value.includes('\n')) {
          const segments = child.value.split('\n');
          segments.forEach((seg: string, idx: number) => {
            if (idx > 0) {
              nextChildren.push({ type: 'break' });
            }
            if (seg.length > 0) {
              nextChildren.push({ type: 'text', value: seg });
            }
          });
        } else {
          walk(child);
          nextChildren.push(child);
        }
      }
      node.children = nextChildren;
    };

    walk(tree);
  };
}

const REMARK_PLUGINS = [remarkGfm, remarkPreserveLineBreaks];
const SAFE_LINK_RE = /^(https?:\/\/|tg:\/\/|\/[^/])/i;

function safeUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  return SAFE_LINK_RE.test(trimmed) ? trimmed : '';
}

interface TgMediaItem {
  type: 'photo' | 'video';
  url?: string;
  posterUrl?: string;
  postUrl?: string;
  tooLarge?: boolean;
  sizeMb?: number;
}

interface TgButtonItem {
  text: string;
  url: string;
  isTelegramFallback?: boolean;
}

const TelegramVideoBlock: React.FC<{ item: TgMediaItem }> = React.memo(({ item }) => {
  const videoSrc = safeUrl(item.url ? getDirectFileUrl(item.url, item.url) : '');
  const posterSrc = safeUrl(item.posterUrl ? getDirectFileUrl(item.posterUrl, item.posterUrl) : '');
  const postLink = safeUrl(item.postUrl);

  if (videoSrc && !item.tooLarge) {
    return (
      <figure className="relative z-10 my-5 w-full rounded-2xl overflow-hidden border border-amber-400/35 bg-black/80 shadow-xl">
        <video
          src={videoSrc}
          controls
          playsInline
          preload="auto"
          className="block w-full max-h-[600px] bg-black object-contain"
        />
        {postLink && (
          <figcaption className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs sm:text-sm text-amber-200/85 bg-black/75 border-t border-white/10">
            <span className="flex items-center gap-1.5">
              <Video className="w-4 h-4 text-amber-300" />
              <span>Видео из Telegram-канала{item.sizeMb ? ` · ${item.sizeMb} МБ` : ''}</span>
            </span>
            <a
              href={postLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-300 hover:text-amber-100 inline-flex items-center gap-1 underline underline-offset-2"
            >
              <span>Оригинал</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </figcaption>
        )}
      </figure>
    );
  }

  return (
    <div className="my-5 rounded-2xl overflow-hidden border border-amber-400/40 bg-black/65 shadow-xl">
      {posterSrc && (
        <div className="relative w-full max-h-[420px] overflow-hidden bg-black">
          <img
            src={posterSrc}
            alt="Превью видео"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-auto max-h-[420px] object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex items-center justify-center">
            <div className="w-16 h-16 rounded-full border border-amber-300/80 bg-black/65 backdrop-blur-md flex items-center justify-center text-amber-300 shadow-[0_0_25px_rgba(231,199,104,0.4)]">
              <Play className="w-7 h-7 fill-amber-300/30 ml-0.5" />
            </div>
          </div>
        </div>
      )}
      <div className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold text-amber-200 flex items-center gap-2">
            <Video className="w-4 h-4 text-amber-300" />
            <span>Видео {item.sizeMb ? `(${item.sizeMb} МБ)` : 'более 20 МБ'} доступно в Telegram</span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-400">
            Файл превышает лимит прямой загрузки (20 МБ) и открывается в оригинальном посте канала.
          </p>
        </div>
        {postLink && (
          <a
            href={postLink}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl border border-amber-300/80 bg-gradient-to-r from-amber-400/25 via-yellow-400/15 to-amber-500/20 text-amber-100 text-sm font-semibold hover:border-amber-200 transition-all inline-flex items-center gap-2 shrink-0"
          >
            <Play className="w-4 h-4" />
            <span>Смотреть видео в Telegram</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
});
TelegramVideoBlock.displayName = 'TelegramVideoBlock';

const TelegramGalleryBlock: React.FC<{ items: TgMediaItem[] }> = React.memo(({ items }) => {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const photosAndVideos = items.filter((it) => it && (it.type === 'photo' || it.type === 'video'));
  if (photosAndVideos.length === 0) return null;

  const photosOnly = photosAndVideos.filter((it) => it.type === 'photo' && safeUrl(it.url));
  const videosOnly = photosAndVideos.filter((it) => it.type === 'video');

  return (
    <div className="my-5 space-y-4">
      {photosOnly.length > 0 && (
        <div
          className={`grid gap-3 ${
            photosOnly.length === 1
              ? 'grid-cols-1'
              : photosOnly.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {photosOnly.map((item, idx) => {
            const imgSrc = safeUrl(item.url ? getDirectFileUrl(item.url, item.url) : '');
            if (!imgSrc) return null;
            return (
              <button
                key={`${imgSrc}-${idx}`}
                type="button"
                onClick={() => setLightboxUrl(imgSrc)}
                className="group relative aspect-[4/3] w-full rounded-2xl overflow-hidden border border-amber-400/30 bg-black/60 shadow-lg cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <img
                  src={imgSrc}
                  alt={`Фото ${idx + 1}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </button>
            );
          })}
        </div>
      )}

      {videosOnly.map((vid, idx) => (
        <TelegramVideoBlock key={`tg-gal-vid-${idx}`} item={vid} />
      ))}

      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2.5 rounded-full border border-white/25 bg-black/70 text-white hover:border-amber-400 cursor-pointer"
            aria-label="Закрыть изображение"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Увеличенное фото"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-2xl border border-amber-400/40 object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
});
TelegramGalleryBlock.displayName = 'TelegramGalleryBlock';

const TelegramButtonsBlock: React.FC<{ rows: TgButtonItem[][] }> = React.memo(({ rows }) => {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return (
    <div className="my-5 space-y-2.5">
      {rows.map((row, rowIdx) => {
        const validButtons = Array.isArray(row)
          ? row.filter((b) => b && b.text && safeUrl(b.url))
          : [];
        if (validButtons.length === 0) return null;
        return (
          <div key={`tg-btn-row-${rowIdx}`} className="flex flex-wrap gap-2.5">
            {validButtons.map((btn, btnIdx) => {
              const href = safeUrl(btn.url);
              if (!href) return null;
              return (
                <a
                  key={`tg-btn-${rowIdx}-${btnIdx}`}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-[160px] px-4 py-3 rounded-xl border border-amber-400/55 bg-gradient-to-r from-amber-400/20 via-yellow-400/10 to-amber-500/15 text-amber-100 hover:text-white hover:border-amber-300 font-semibold text-sm transition-all inline-flex items-center justify-center gap-2 shadow-[0_0_14px_rgba(231,199,104,0.18)]"
                >
                  <span>{btn.text}</span>
                  <ExternalLink className="w-4 h-4 text-amber-300 shrink-0" />
                </a>
              );
            })}
          </div>
        );
      })}
    </div>
  );
});
TelegramButtonsBlock.displayName = 'TelegramButtonsBlock';

const TelegramExpandableQuoteBlock: React.FC<{
  markdown: string;
  summary?: string;
  credit?: string;
  isOpen?: boolean;
}> = React.memo(({ markdown, summary, credit, isOpen = false }) => {
  const [expanded, setExpanded] = useState(Boolean(isOpen));
  if (!markdown || !markdown.trim()) return null;

  if (summary) {
    return (
      <div className="my-5 rounded-2xl border border-amber-400/35 bg-black/55 shadow-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="w-full px-4 py-3 text-left text-sm sm:text-base font-semibold text-amber-200 hover:text-amber-100 bg-black/70 flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <span>{summary}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-amber-300 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-amber-300 shrink-0" />
          )}
        </button>
        {expanded && (
          <div className="p-4 border-t border-white/10">
            <MarkdownArticleBody content={markdown} compact />
          </div>
        )}
      </div>
    );
  }

  return (
    <blockquote className="my-5 rounded-2xl border-l-4 border-amber-400 bg-black/55 border border-amber-400/25 shadow-lg overflow-hidden">
      <div className={`p-4 relative ${!expanded ? 'max-h-28 overflow-hidden' : ''}`}>
        <MarkdownArticleBody content={markdown} compact />
        {credit && expanded && (
          <footer className="mt-2 text-xs sm:text-sm text-amber-200/80 italic">
            — {credit}
          </footer>
        )}
        {!expanded && (
          <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/95 via-black/70 to-transparent pointer-events-none" />
        )}
      </div>
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 py-2 text-xs sm:text-sm font-semibold text-amber-300 hover:text-amber-100 bg-black/70 border-t border-white/10 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        {expanded ? (
          <>
            <ChevronUp className="w-4 h-4" />
            <span>Свернуть цитату</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-4 h-4" />
            <span>Развернуть цитату</span>
          </>
        )}
      </button>
    </blockquote>
  );
});
TelegramExpandableQuoteBlock.displayName = 'TelegramExpandableQuoteBlock';

const ArticleImageFigure: React.FC<{ src?: string; alt?: string }> = React.memo(({ src, alt }) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const resolvedSrc = src ? getDirectFileUrl(src, src) : '';

  if (!resolvedSrc) return null;

  return (
    <figure className="relative z-10 block my-6 w-full rounded-2xl overflow-hidden border border-amber-400/35 bg-black/65 shadow-xl">
      {!loaded && !failed && (
        <div className="w-full h-56 sm:h-72 bg-gradient-to-r from-black/70 via-amber-500/10 to-black/70 animate-pulse flex items-center justify-center">
          <span className="text-sm text-amber-200/70">Загрузка иллюстрации...</span>
        </div>
      )}
      {failed ? (
        <div className="w-full py-10 px-4 text-center text-sm text-zinc-400 bg-black/70">
          Иллюстрация временно недоступна
        </div>
      ) : (
        <img
          src={resolvedSrc}
          alt={alt || ''}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`block w-full h-auto max-h-[540px] object-cover transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0 absolute inset-0 pointer-events-none'
          }`}
        />
      )}
      {alt && (
        <figcaption className="block p-3 text-center text-sm text-amber-200/90 bg-black/70 border-t border-white/10">
          {alt}
        </figcaption>
      )}
    </figure>
  );
});

ArticleImageFigure.displayName = 'ArticleImageFigure';

function createMarkdownComponents(compact: boolean): Components {
  return {
    h1: ({ children }) => (
      <h2
        className={`${
          compact ? 'text-xl sm:text-2xl mt-6 mb-3' : 'text-2xl sm:text-3xl mt-8 mb-4'
        } font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-200 bg-clip-text text-transparent border-b border-white/15 pb-2`}
      >
        {children}
      </h2>
    ),
    h2: ({ children }) => (
      <h3
        className={`${
          compact ? 'text-lg sm:text-xl mt-5 mb-2.5' : 'text-xl sm:text-2xl mt-7 mb-3'
        } font-bold text-white`}
      >
        {children}
      </h3>
    ),
    h3: ({ children }) => (
      <h4
        className={`${
          compact ? 'text-base sm:text-lg mt-4 mb-2' : 'text-lg sm:text-xl mt-5 mb-2'
        } font-semibold text-amber-200`}
      >
        {children}
      </h4>
    ),
    p: ({ children }) => (
      <div className="text-sm sm:text-base text-zinc-200 leading-relaxed mb-3.5 last:mb-0">
        {children}
      </div>
    ),
    a: ({ href, children }) => {
      const isExternal = typeof href === 'string' && /^https?:\/\//i.test(href);
      return (
        <a
          href={href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          className="text-amber-300 underline decoration-amber-400/50 underline-offset-4 hover:text-amber-100 transition-colors"
        >
          {children}
        </a>
      );
    },
    ul: ({ className, children }) => {
      const isTaskList = typeof className === 'string' && className.includes('contains-task-list');
      if (isTaskList) {
        return (
          <ul className="my-4 space-y-2 list-none pl-0 [&>li]:p-2.5 [&>li]:rounded-xl [&>li]:border [&>li]:border-white/15 [&>li]:bg-black/45 [&>li]:flex [&>li]:items-start [&>li]:gap-2">
            {children}
          </ul>
        );
      }
      return (
        <ul className="my-4 space-y-2.5 list-none pl-0 [&>li]:relative [&>li]:pl-8 [&>li]:py-2.5 [&>li]:pr-4 [&>li]:rounded-xl [&>li]:border [&>li]:border-white/15 [&>li]:bg-black/40 [&>li]:shadow-sm [&>li]:before:content-[''] [&>li]:before:absolute [&>li]:before:left-3 [&>li]:before:top-[17px] [&>li]:before:w-2 [&>li]:before:h-2 [&>li]:before:rounded-full [&>li]:before:bg-gradient-to-br [&>li]:before:from-amber-200 [&>li]:before:to-amber-400 [&>li]:before:shadow-[0_0_8px_rgba(251,191,36,0.75)] [&_ul]:my-2 [&_ul]:space-y-1.5 [&_ul>li]:py-1.5 [&_ul>li]:bg-black/25">
          {children}
        </ul>
      );
    },
    ol: ({ children }) => (
      <ol className="my-4 space-y-2.5 list-none pl-0 [counter-reset:sav-step] [&>li]:relative [&>li]:pl-11 [&>li]:py-2.5 [&>li]:pr-4 [&>li]:rounded-xl [&>li]:border [&>li]:border-amber-400/25 [&>li]:bg-black/45 [&>li]:shadow-sm [&>li]:[counter-increment:sav-step] [&>li]:before:content-[counter(sav-step)] [&>li]:before:absolute [&>li]:before:left-2.5 [&>li]:before:top-2.5 [&>li]:before:w-6 [&>li]:before:h-6 [&>li]:before:rounded-lg [&>li]:before:border [&>li]:before:border-amber-400/50 [&>li]:before:bg-gradient-to-br [&>li]:before:from-amber-400/25 [&>li]:before:to-amber-500/10 [&>li]:before:text-amber-200 [&>li]:before:text-sm [&>li]:before:font-bold [&>li]:before:flex [&>li]:before:items-center [&>li]:before:justify-center [&_ol]:my-2 [&_ol]:space-y-1.5">
        {children}
      </ol>
    ),
    li: ({ children }) => (
      <li className="text-sm sm:text-base text-zinc-200 leading-relaxed">
        {children}
      </li>
    ),
    input: ({ type, checked }: any) => {
      if (type === 'checkbox') {
        return (
          <span
            role="checkbox"
            aria-checked={Boolean(checked)}
            className={`inline-flex items-center justify-center w-5 h-5 mt-0.5 shrink-0 rounded-md border text-sm font-bold transition-all ${
              checked
                ? 'border-amber-300 bg-amber-400/25 text-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.35)]'
                : 'border-white/25 bg-black/50 text-transparent'
            }`}
          >
            {checked ? '✓' : ''}
          </span>
        );
      }
      return null;
    },
    table: ({ children }) => (
      <div className="my-6 w-full overflow-x-auto rounded-2xl border border-amber-400/35 bg-black/60 shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
        <table className="w-full border-collapse text-left text-sm sm:text-base text-zinc-100">
          {children}
        </table>
      </div>
    ),
    thead: ({ children }) => (
      <thead className="bg-gradient-to-r from-amber-400/20 via-yellow-400/10 to-amber-500/15 border-b border-amber-400/30 text-amber-200">
        {children}
      </thead>
    ),
    tbody: ({ children }) => (
      <tbody className="divide-y divide-white/10">
        {children}
      </tbody>
    ),
    tr: ({ children }) => (
      <tr className="transition-colors hover:bg-white/[0.04]">
        {children}
      </tr>
    ),
    th: ({ children }) => (
      <th className="px-4 py-3 font-bold text-amber-200 text-sm sm:text-base border-r border-white/10 last:border-r-0 align-middle">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="px-4 py-3 text-sm sm:text-base text-zinc-200 align-top border-r border-white/10 last:border-r-0 leading-relaxed">
        {children}
      </td>
    ),
    blockquote: ({ children }) => (
      <blockquote className="p-4 rounded-2xl border-l-4 border-amber-400 bg-black/55 text-amber-100 my-5 italic text-sm sm:text-base shadow-lg">
        {children}
      </blockquote>
    ),
    pre: ({ children }) => {
      const childEl = React.Children.toArray(children)[0] as any;
      const className = String(childEl?.props?.className || '');
      const rawCode = String(childEl?.props?.children || '').trim();

      if (className.includes('language-tg-video')) {
        try {
          const parsed = JSON.parse(rawCode);
          return <TelegramVideoBlock item={parsed} />;
        } catch {}
      }
      if (className.includes('language-tg-gallery')) {
        try {
          const parsed = JSON.parse(rawCode);
          if (Array.isArray(parsed)) return <TelegramGalleryBlock items={parsed} />;
        } catch {}
      }
      if (className.includes('language-tg-buttons')) {
        try {
          const parsed = JSON.parse(rawCode);
          if (Array.isArray(parsed)) return <TelegramButtonsBlock rows={parsed} />;
        } catch {}
      }
      if (className.includes('language-tg-collapse')) {
        try {
          const parsed = JSON.parse(rawCode);
          if (parsed?.markdown) {
            return (
              <TelegramExpandableQuoteBlock
                markdown={String(parsed.markdown)}
                summary={parsed.summary ? String(parsed.summary) : undefined}
                credit={parsed.credit ? String(parsed.credit) : undefined}
                isOpen={Boolean(parsed.isOpen)}
              />
            );
          }
        } catch {}
      }

      return (
        <pre className="p-4 rounded-2xl bg-black/80 border border-white/15 overflow-x-auto whitespace-pre-wrap break-words text-amber-200 font-mono text-sm my-4 shadow-xl [&>code]:bg-transparent [&>code]:p-0 [&>code]:border-0 [&>code]:rounded-none [&>code]:whitespace-pre-wrap">
          {children}
        </pre>
      );
    },
    code: ({ children }) => (
      <code className="px-2 py-0.5 rounded-lg bg-black/60 border border-white/15 text-amber-200 font-mono text-sm whitespace-pre-wrap break-words">
        {children}
      </code>
    ),
    img: ({ src, alt }: any) => <ArticleImageFigure src={src} alt={alt} />,
    hr: () => <hr className="my-7 border-white/15" />
  };
}

const FULL_COMPONENTS = createMarkdownComponents(false);
const COMPACT_COMPONENTS = createMarkdownComponents(true);

export const MarkdownArticleBody: React.FC<MarkdownArticleBodyProps> = React.memo(({
  content,
  compact = false
}) => {
  return (
    <div className="text-zinc-200 text-sm sm:text-base leading-relaxed space-y-3">
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        components={compact ? COMPACT_COMPONENTS : FULL_COMPONENTS}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});

MarkdownArticleBody.displayName = 'MarkdownArticleBody';

export default MarkdownArticleBody;
