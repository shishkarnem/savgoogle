import React, { useState } from 'react';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { getDirectFileUrl } from '@/utils/fileStorage';

interface MarkdownArticleBodyProps {
  content: string;
  compact?: boolean;
}

const REMARK_PLUGINS = [remarkGfm];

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
    pre: ({ children }) => (
      <pre className="p-4 rounded-2xl bg-black/80 border border-white/15 overflow-x-auto text-amber-200 font-mono text-sm my-4 shadow-xl [&>code]:bg-transparent [&>code]:p-0 [&>code]:border-0 [&>code]:rounded-none">
        {children}
      </pre>
    ),
    code: ({ children }) => (
      <code className="px-2 py-0.5 rounded-lg bg-black/60 border border-white/15 text-amber-200 font-mono text-sm">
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
