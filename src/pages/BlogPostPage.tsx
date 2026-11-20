import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import MarkdownArticleBody from '@/components/blog/MarkdownArticleBody';
import { DIRECT_ASSETS, getDirectFileUrl } from '@/utils/fileStorage';
import {
  ArrowLeft,
  Clock,
  Calendar,
  Share2,
  Check,
  Sparkles,
  Calculator,
  ShoppingBag,
  Eye,
  BookOpen,
  ArrowRight
} from 'lucide-react';
import Header from '@/components/Header';
import DevModeToggle from '@/components/DevModeToggle';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import GlobalFooter from '@/components/GlobalFooter';
import PageSeo, {
  buildBreadcrumbJsonLd,
  extractFaqFromMarkdownClient,
  getCanonicalOrigin
} from '@/components/common/PageSeo';
import { useToast } from '@/hooks/use-toast';

interface ArticleData {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_markdown: string;
  cover_image_url: string;
  category: string;
  read_time_minutes: number;
  author_name: string;
  author_role: string;
  seo_title: string;
  seo_description: string;
  seo_keywords?: string;
  views_count: number;
  created_at: string;
  updated_at?: string;
}

export const BlogPostPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [article, setArticle] = useState<ArticleData | null>(null);
  const [relatedArticles, setRelatedArticles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const progressBarRef = useRef<HTMLDivElement>(null);

  // Track scroll reading progress via direct DOM ref update (zero React re-renders on scroll)
  useEffect(() => {
    let rafId: number | null = null;
    const updateProgress = () => {
      rafId = null;
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0 && progressBarRef.current) {
        const progress = Math.min(100, Math.max(0, (window.scrollY / totalHeight) * 100));
        progressBarRef.current.style.width = `${progress.toFixed(1)}%`;
      }
    };
    const handleScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(updateProgress);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  // Fetch article
  useEffect(() => {
    async function loadArticle() {
      if (!slug) return;
      setIsLoading(true);
      try {
        const res = await fetch(`/api/v1/blog/articles/${slug}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.article) {
            setArticle(data.article);
            setRelatedArticles(data.related || []);
          } else {
            setArticle(null);
          }
        } else {
          setArticle(null);
        }
      } catch (err) {
        console.warn('Failed to load article:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadArticle();
  }, [slug]);

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setIsCopied(true);
      toast({
        title: "Ссылка скопирована",
        description: "Адрес статьи успешно скопирован в буфер обмена.",
      });
      setTimeout(() => setIsCopied(false), 2500);
    }
  };

  const handleShareTelegram = () => {
    if (typeof window !== 'undefined' && article) {
      const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(article.title)}`;
      window.open(shareUrl, '_blank');
    }
  };

  const formattedDate = article?.created_at
    ? new Date(article.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

  const origin = getCanonicalOrigin();
  const articleCoverUrl = article
    ? getDirectFileUrl(article.cover_image_url || DIRECT_ASSETS.STEAM_CITY_POSTER, DIRECT_ASSETS.STEAM_CITY_POSTER)
    : DIRECT_ASSETS.STEAM_CITY_POSTER;
  const articlePath = article ? `/blog/${encodeURIComponent(article.slug)}` : `/blog/${slug || ''}`;

  const articleJsonLd = article
    ? (() => {
        const faqs = extractFaqFromMarkdownClient(article.content_markdown || '');
        const graph: any[] = [
          {
            '@type': 'TechArticle',
            headline: article.title,
            description: article.seo_description || article.excerpt || '',
            image: [articleCoverUrl],
            datePublished: article.created_at,
            dateModified: article.updated_at || article.created_at,
            mainEntityOfPage: { '@type': 'WebPage', '@id': `${origin}${articlePath}` },
            author: {
              '@type': 'Person',
              name: article.author_name || 'SAV AI Эксперт',
              jobTitle: article.author_role || 'Архитектор ИИ-систем'
            },
            publisher: {
              '@type': 'Organization',
              name: 'SAV AI',
              logo: { '@type': 'ImageObject', url: DIRECT_ASSETS.LOGO }
            }
          },
          buildBreadcrumbJsonLd([
            { name: 'Главная', path: '/' },
            { name: 'Блог SAV AI', path: '/blog' },
            ...(article.category
              ? [{ name: article.category, path: `/blog/category/${encodeURIComponent(article.category)}` }]
              : []),
            { name: article.title, path: articlePath }
          ])
        ];
        if (faqs.length > 0) {
          graph.push({
            '@type': 'FAQPage',
            mainEntity: faqs.map((f) => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer }
            }))
          });
        }
        return graph;
      })()
    : undefined;

  return (
    <div className="min-h-screen flex flex-col items-center p-3 md:p-8 relative">
      {!isLoading && (
        <PageSeo
          title={article ? `${article.seo_title || article.title} — Блог SAV AI` : 'Статья не найдена — Блог SAV AI'}
          description={
            article
              ? article.seo_description || article.excerpt || 'Экспертная статья об автоматизации бизнеса и внедрении ИИ-агентов.'
              : 'Запрашиваемая публикация не найдена.'
          }
          keywords={article?.seo_keywords}
          canonicalPath={articlePath}
          ogType={article ? 'article' : 'website'}
          ogImage={articleCoverUrl}
          publishedTime={article?.created_at}
          modifiedTime={article?.updated_at || article?.created_at}
          noindex={!article}
          jsonLd={articleJsonLd}
        />
      )}
      <DevModeToggle />
      <Header onLogoClick={() => navigate('/')} />

      {/* Top Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-transparent z-50 pointer-events-none">
        <div
          ref={progressBarRef}
          className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 shadow-[0_0_10px_rgba(231,199,104,0.8)] transition-[width] duration-75"
          style={{ width: '0%' }}
        />
      </div>

      <main className="w-full max-w-4xl flex-grow space-y-6 mt-2">
        {/* Visible SEO Breadcrumbs */}
        {article && (
          <nav aria-label="Хлебные крошки" className="flex flex-wrap items-center gap-2 text-sm text-white/70 px-1">
            <Link to="/" className="hover:text-amber-300 transition-colors">Главная</Link>
            <span aria-hidden="true" className="text-white/30">/</span>
            <Link to="/blog" className="hover:text-amber-300 transition-colors">Блог</Link>
            {article.category && (
              <>
                <span aria-hidden="true" className="text-white/30">/</span>
                <Link
                  to={`/blog/category/${encodeURIComponent(article.category)}`}
                  className="text-amber-300 hover:text-amber-200 transition-colors capitalize"
                >
                  {article.category}
                </Link>
              </>
            )}
          </nav>
        )}

        {/* Navigation & Share Row */}
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/20 bg-black/40 backdrop-blur-md text-sm text-zinc-300 hover:text-white hover:border-amber-400/50 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Назад в блог</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="p-2 sm:px-3 sm:py-2 rounded-xl border border-white/15 bg-black/40 backdrop-blur-md text-sm text-zinc-300 hover:text-white hover:border-amber-400/50 transition-all flex items-center gap-1.5 cursor-pointer"
              title="Скопировать ссылку"
            >
              {isCopied ? <Check className="w-4 h-4 text-amber-400" /> : <Share2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{isCopied ? 'Скопировано' : 'Ссылка'}</span>
            </button>

            <button
              type="button"
              onClick={handleShareTelegram}
              className="px-3.5 py-2 rounded-xl border border-amber-400/80 bg-gradient-to-r from-amber-400/20 to-yellow-500/15 text-amber-200 text-sm font-semibold shadow-[0_0_12px_rgba(231,199,104,0.2)] hover:border-amber-400 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>Поделиться</span>
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-zinc-400 text-sm rounded-3xl liquid-bubble-plate border border-white/15">
            Загрузка статьи базы знаний...
          </div>
        ) : !article ? (
          <div className="rounded-3xl backdrop-blur-xl bg-black/30 border border-white/20 p-12 text-center space-y-4">
            <BookOpen className="w-16 h-16 text-white/40 mx-auto" />
            <h2 className="text-xl font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400 bg-clip-text text-transparent">
              Статья не найдена
            </h2>
            <p className="text-sm text-white/80 max-w-md mx-auto">
              Возможно, публикация была перемещена или находится на редактировании.
            </p>
            <Link
              to="/blog"
              className="inline-block px-5 py-2.5 rounded-xl border border-amber-400 text-white text-sm font-semibold hover:border-amber-300 transition-all"
            >
              Перейти в каталог статей
            </Link>
          </div>
        ) : (
          <article className="space-y-6">
            {/* Header Plate */}
            <div className="liquid-bubble-plate border border-amber-400/35 rounded-3xl p-6 md:p-10 shadow-2xl relative overflow-hidden backdrop-blur-2xl space-y-5">
              <span className="liquid-bubble-glare" />
              <RealisticSmokeBackdrop speed="slow" opacity={0.3} className="absolute inset-0 pointer-events-none z-0" />

              <div className="relative z-10 space-y-4">
                {/* Meta details */}
                <div className="flex flex-wrap items-center gap-2 text-sm text-white/70">
                  <span className="text-amber-300 font-semibold capitalize">{article.category}</span>
                  <span aria-hidden="true" className="text-white/30">·</span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4 text-white/50" />
                    {article.read_time_minutes || 4} мин чтения
                  </span>
                  {formattedDate && (
                    <>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-4 h-4 text-white/50" />
                        {formattedDate}
                      </span>
                    </>
                  )}
                  {article.views_count > 0 && (
                    <>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span className="flex items-center gap-1 text-white/60">
                        <Eye className="w-4 h-4 text-white/50" />
                        {article.views_count}
                      </span>
                    </>
                  )}
                </div>

                {/* Title */}
                <h1 className="text-2xl sm:text-3xl md:text-5xl font-extrabold text-white leading-tight tracking-tight">
                  {article.title}
                </h1>

                {/* Lead Excerpt */}
                {article.excerpt && (
                  <p className="text-base sm:text-lg text-zinc-300 leading-relaxed font-normal border-l-2 border-amber-400/60 pl-4 py-1 italic bg-white/5 rounded-r-xl">
                    {article.excerpt}
                  </p>
                )}

                {/* Author Card */}
                <div className="pt-2 flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full border border-amber-400/50 bg-black/60 flex items-center justify-center text-amber-300 font-bold text-sm shadow-[0_0_12px_rgba(231,199,104,0.3)]">
                    {article.author_name ? article.author_name.charAt(0) : 'S'}
                  </div>
                  <div>
                    <div className="font-semibold text-white text-sm">{article.author_name || 'SAV AI Эксперт'}</div>
                    <div className="text-sm text-white/60">{article.author_role || 'Архитектор ИИ-систем'}</div>
                  </div>
                </div>
              </div>

              {/* Cover Image */}
              {article.cover_image_url && (
                <div className="relative w-full rounded-2xl overflow-hidden border border-white/20 bg-black/60 shadow-xl mt-4">
                  <img
                    src={getDirectFileUrl(article.cover_image_url, DIRECT_ASSETS.STEAM_CITY_POSTER)}
                    alt={article.title}
                    loading="eager"
                    referrerPolicy="no-referrer"
                    className="block w-full max-h-[460px] object-cover"
                  />
                </div>
              )}
            </div>

            {/* Markdown Body in Liquid Glass Container (solid translucent layer prevents Chromium backdrop-filter texture drops on tall articles) */}
            <div className="bg-black/65 border border-amber-400/30 rounded-3xl p-6 sm:p-10 shadow-2xl relative">
              <div className="relative z-10 max-w-none">
                <MarkdownArticleBody content={article.content_markdown} />
              </div>

              {/* Conversion Call-to-Action inside article */}
              <div className="mt-10 p-6 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-400/15 via-yellow-400/10 to-amber-500/15 backdrop-blur-xl shadow-xl flex flex-col md:flex-row items-center justify-between gap-5">
                <div className="space-y-1 text-center md:text-left">
                  <div className="inline-flex items-center gap-1.5 text-amber-300 font-semibold text-sm">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Расчет для вашей компании</span>
                  </div>
                  <h3 className="text-lg md:text-xl font-bold text-white">
                    Хотите рассчитать окупаемость внедрения ИИ под вашу нишу?
                  </h3>
                  <p className="text-sm text-zinc-300">
                    Наш онлайн-калькулятор оценит экономию ФОТ и подберет тариф за 2 минуты.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Link
                    to="/calculator"
                    className="px-5 py-3 rounded-xl border border-amber-400 bg-gradient-to-r from-amber-400/30 to-amber-500/20 text-amber-100 text-sm font-bold shadow-[0_0_15px_rgba(231,199,104,0.3)] hover:scale-105 transition-all flex items-center gap-2"
                  >
                    <Calculator className="w-4 h-4" />
                    <span>Рассчитать смету</span>
                  </Link>

                  <Link
                    to="/marketplace"
                    className="px-4 py-3 rounded-xl border border-white/20 bg-white/5 text-zinc-200 hover:text-white hover:border-amber-400/40 text-sm font-medium transition-all flex items-center gap-2"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Маркетплейс</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Related Articles */}
            {relatedArticles.length > 0 && (
              <div className="space-y-4 pt-4">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-amber-400" />
                  <span>Читайте также по этой теме</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {relatedArticles.map((rel: any) => (
                    <Link
                      key={rel.id}
                      to={`/blog/${rel.slug}`}
                      className="p-4 rounded-2xl border border-white/15 bg-black/40 hover:border-amber-400/50 transition-all flex flex-col justify-between group"
                    >
                      <div className="space-y-2">
                        <span className="text-sm text-amber-300 capitalize font-medium">{rel.category}</span>
                        <h4 className="font-bold text-white group-hover:text-amber-200 transition-colors text-sm line-clamp-2">
                          {rel.title}
                        </h4>
                        <p className="text-sm text-white/60 line-clamp-2">
                          {rel.excerpt}
                        </p>
                      </div>
                      <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between text-sm text-amber-300">
                        <span>Читать статью</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </article>
        )}
      </main>

      {/* Global Footer */}
      <div className="w-full mt-10">
        <GlobalFooter />
      </div>
    </div>
  );
};

export default BlogPostPage;
