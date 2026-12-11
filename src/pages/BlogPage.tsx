import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  BookOpen,
  Clock,
  User,
  ArrowRight,
  Sparkles,
  Share2,
  TrendingUp,
  Layers,
  X,
  Bot,
  Video
} from 'lucide-react';
import Header from '@/components/Header';
import DevModeToggle from '@/components/DevModeToggle';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import GlobalFooter from '@/components/GlobalFooter';
import PageSeo, { buildBreadcrumbJsonLd, getCanonicalOrigin } from '@/components/common/PageSeo';
import { DIRECT_ASSETS, getDirectFileUrl } from '@/utils/fileStorage';

export interface BlogArticleSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover_image_url: string;
  cover_video_url?: string | null;
  cover_video_poster_url?: string | null;
  category: string;
  read_time_minutes: number;
  author_name: string;
  author_role: string;
  views_count: number;
  created_at: string;
}

function isVideoUrl(url?: string | null): boolean {
  return typeof url === 'string' && /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url.trim());
}

export const BlogPage: React.FC = () => {
  const navigate = useNavigate();
  const { category: routeCategory } = useParams<{ category?: string }>();
  const initialCategory = routeCategory ? decodeURIComponent(routeCategory) : 'все';
  const [articles, setArticles] = useState<BlogArticleSummary[]>([]);
  const [categories, setCategories] = useState<string[]>(['все']);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    setSelectedCategory(routeCategory ? decodeURIComponent(routeCategory) : 'все');
  }, [routeCategory]);

  useEffect(() => {
    async function loadArticles() {
      setIsLoading(true);
      try {
        const res = await fetch('/api/v1/blog/articles');
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.articles)) {
            setArticles(data.articles);
            if (Array.isArray(data.categories) && data.categories.length > 0) {
              setCategories(data.categories);
            }
          }
        }
      } catch (err) {
        console.warn('Failed to load blog articles from server:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadArticles();
  }, []);

  const filteredArticles = useMemo(() => {
    return articles.filter(art => {
      const matchCat = selectedCategory === 'все' || (art.category && art.category.toLowerCase() === selectedCategory.toLowerCase());
      const q = searchQuery.toLowerCase().trim();
      const matchSearch = !q || (
        art.title.toLowerCase().includes(q) ||
        (art.excerpt && art.excerpt.toLowerCase().includes(q)) ||
        (art.category && art.category.toLowerCase().includes(q))
      );
      return matchCat && matchSearch;
    });
  }, [articles, selectedCategory, searchQuery]);

  const origin = getCanonicalOrigin();
  const activeCat = selectedCategory && selectedCategory !== 'все' ? selectedCategory : null;
  const canonicalBlogPath = activeCat ? `/blog/category/${encodeURIComponent(activeCat)}` : '/blog';
  const blogJsonLd = useMemo(
    () => [
      {
        '@type': 'CollectionPage',
        url: `${origin}${canonicalBlogPath}`,
        name: activeCat ? `${activeCat} — Блог SAV AI` : 'Блог SAV AI — Экспертные статьи и кейсы'
      },
      {
        '@type': 'ItemList',
        itemListElement: filteredArticles.slice(0, 20).map((art, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${origin}/blog/${encodeURIComponent(art.slug)}`,
          name: art.title
        }))
      },
      buildBreadcrumbJsonLd([
        { name: 'Главная', path: '/' },
        { name: 'Блог SAV AI', path: '/blog' },
        ...(activeCat ? [{ name: activeCat, path: canonicalBlogPath }] : [])
      ])
    ],
    [origin, canonicalBlogPath, activeCat, filteredArticles]
  );

  return (
    <div className="min-h-screen flex flex-col items-center p-3 md:p-8 relative">
      <PageSeo
        title={activeCat ? `${activeCat} — Статьи и кейсы в блоге SAV AI` : 'Блог SAV AI — Экспертные статьи, кейсы и инструкции по ИИ-автоматизации'}
        description={
          activeCat
            ? `Практические статьи, инструкции и кейсы по теме «${activeCat}» в блоге SAV AI.`
            : 'Практические кейсы окупаемости ИИ-агентов, инструкции по подключению к CRM и готовые связки для отделов продаж.'
        }
        keywords="блог SAV AI, кейсы ИИ, автоматизация продаж, ИИ-агенты для бизнеса, инструкции CRM"
        canonicalPath={canonicalBlogPath}
        jsonLd={blogJsonLd}
      />
      <DevModeToggle />
      <Header onLogoClick={() => navigate('/')} />

      <main className="w-full max-w-7xl flex-grow space-y-6 mt-2">
        {/* Hero Section in Liquid Glass Apple style with smoke */}
        <div className="liquid-bubble-plate border border-amber-400/35 rounded-3xl p-6 md:p-10 shadow-2xl relative overflow-hidden backdrop-blur-2xl">
          <span className="liquid-bubble-glare" />
          <RealisticSmokeBackdrop speed="normal" opacity={0.35} className="absolute inset-0 pointer-events-none z-0" />
          
          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full liquid-bubble-secondary border border-amber-400/40 text-amber-300 text-sm font-semibold">
              <BookOpen className="w-4 h-4 text-amber-300" />
              <span>База знаний и экспертный блог SAV AI</span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-5xl font-extrabold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent drop-shadow-md tracking-tight">
              Искусственный интеллект для бизнеса
            </h1>

            <p className="text-zinc-300 text-sm sm:text-base max-w-3xl leading-relaxed">
              Практические кейсы окупаемости ИИ-агентов, пошаговые инструкции по интеграции с CRM и проверенные связки автоматизации отделов продаж без раздувания ФОТ.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3 text-sm text-zinc-300">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl liquid-bubble-secondary border border-white/10">
                <TrendingUp className="w-4 h-4 text-amber-400" />
                <span>Окупаемость от 14 дней</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl liquid-bubble-secondary border border-white/10">
                <Bot className="w-4 h-4 text-amber-400" />
                <span>Нейро-сотрудники 24/7</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl liquid-bubble-secondary border border-white/10">
                <Layers className="w-4 h-4 text-amber-400" />
                <span>Готовые CRM-связки</span>
              </div>
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="liquid-bubble-plate border border-amber-400/35 rounded-3xl p-5 md:p-6 shadow-xl space-y-4 backdrop-blur-2xl relative z-20">
          <span className="liquid-bubble-glare" />

          {/* Search Input */}
          <div className="relative">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-white/50" />
            <input
              type="text"
              placeholder="Поиск статей по теме, нише или ключевым словам..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-10 py-3 rounded-2xl liquid-bubble-secondary border border-white/20 text-white placeholder-white/50 text-sm md:text-base focus:outline-none focus:border-amber-400 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/50 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Interactive Category Filter Links (Crawlable <Link> elements for SEO) */}
          <nav aria-label="Рубрики блога" className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-sm text-white/70 font-medium mr-1">Рубрики:</span>
            {categories.map((cat) => {
              const isActive = selectedCategory.toLowerCase() === cat.toLowerCase();
              const targetUrl = cat.toLowerCase() === 'все' ? '/blog' : `/blog/category/${encodeURIComponent(cat)}`;
              return (
                <Link
                  key={cat}
                  to={targetUrl}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer backdrop-blur-md ${
                    isActive
                      ? 'border border-amber-400/80 bg-gradient-to-r from-amber-400/25 via-yellow-400/20 to-amber-500/15 text-amber-200 shadow-[0_0_15px_rgba(231,199,104,0.3)] font-semibold'
                      : 'border border-white/10 bg-black/40 text-zinc-300 hover:border-amber-400/40 hover:text-white'
                  }`}
                >
                  <span className="capitalize">{cat}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Articles Count */}
        <div className="flex items-center justify-between px-2 text-sm text-white/70">
          <div>
            Найдено публикаций: <span className="font-semibold text-white">{filteredArticles.length}</span>
          </div>
        </div>

        {/* Articles Grid */}
        {isLoading ? (
          <div className="p-12 text-center text-zinc-400 text-sm rounded-3xl liquid-bubble-plate border border-white/15">
            Загрузка статей базы знаний...
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-3xl backdrop-blur-xl bg-black/30 border border-white/20 p-12 text-center space-y-4">
            <BookOpen className="w-16 h-16 text-white/40 mx-auto" />
            <h3 className="text-xl font-bold bg-gradient-to-r from-amber-200 via-amber-300 to-amber-400 bg-clip-text text-transparent">
              Статьи не найдены
            </h3>
            <p className="text-sm text-white/80 max-w-md mx-auto">
              Попробуйте изменить поисковый запрос или выбрать другую рубрику.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('все');
                setSearchQuery('');
              }}
              className="px-5 py-2.5 rounded-xl border border-amber-400 text-white text-sm font-semibold hover:border-amber-300 transition-all cursor-pointer"
            >
              Сбросить фильтры
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredArticles.map((article) => {
              const articleUrl = `/blog/${article.slug}`;
              const formattedDate = article.created_at
                ? new Date(article.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
                : '';
              const videoCoverRaw =
                article.cover_video_url ||
                (isVideoUrl(article.cover_image_url) ? article.cover_image_url : null);

              return (
                <motion.div
                  key={article.id}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-3xl backdrop-blur-2xl bg-black/40 hover:bg-black/55 border border-white/20 hover:border-amber-400/50 p-5 flex flex-col justify-between transition-all duration-300 shadow-xl group"
                >
                  <div className="space-y-4">
                    {/* Cover Media (Video or Image) */}
                    <Link to={articleUrl} className="block relative w-full h-48 rounded-2xl overflow-hidden border border-white/15 bg-black/50">
                      {videoCoverRaw ? (
                        <>
                          <video
                            src={getDirectFileUrl(videoCoverRaw, videoCoverRaw)}
                            autoPlay
                            muted
                            loop
                            playsInline
                            preload="auto"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <span
                            aria-label="Видеообложка"
                            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/70 border border-amber-400/50 flex items-center justify-center text-amber-300 pointer-events-none"
                          >
                            <Video className="w-4 h-4" />
                          </span>
                        </>
                      ) : (
                        <img
                          src={getDirectFileUrl(article.cover_image_url || DIRECT_ASSETS.STEAM_CITY_POSTER, DIRECT_ASSETS.STEAM_CITY_POSTER)}
                          alt={article.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          loading="lazy"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                    </Link>

                    {/* Clean unboxed metadata with typographic separators */}
                    <div className="flex items-center gap-2 text-sm text-white/60">
                      <span className="text-amber-300 font-medium capitalize">{article.category}</span>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-white/50" />
                        {article.read_time_minutes || 4} мин
                      </span>
                      {formattedDate && (
                        <>
                          <span aria-hidden="true" className="text-white/30">·</span>
                          <span>{formattedDate}</span>
                        </>
                      )}
                    </div>

                    {/* Title */}
                    <Link to={articleUrl}>
                      <h2 className="text-lg md:text-xl font-bold text-white group-hover:text-amber-200 transition-colors leading-snug line-clamp-2">
                        {article.title}
                      </h2>
                    </Link>

                    {/* Excerpt */}
                    <p className="text-sm text-zinc-300 leading-relaxed line-clamp-3">
                      {article.excerpt}
                    </p>
                  </div>

                  {/* Card Footer: Author and Read Button */}
                  <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between gap-3">
                    <div className="truncate">
                      <div className="text-sm font-semibold text-white truncate">
                        {article.author_name || 'SAV AI Эксперт'}
                      </div>
                      <div className="text-sm text-white/60 truncate">
                        {article.author_role || 'Архитектор ИИ'}
                      </div>
                    </div>

                    <Link
                      to={articleUrl}
                      className="px-4 py-2 rounded-xl border border-amber-400/80 bg-gradient-to-r from-amber-400/20 to-yellow-500/15 text-amber-200 text-sm font-semibold shadow-[0_0_12px_rgba(231,199,104,0.2)] hover:border-amber-400 transition-all flex items-center gap-1.5 shrink-0"
                    >
                      <span>Читать</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>

      {/* Global Footer */}
      <div className="w-full mt-10">
        <GlobalFooter />
      </div>
    </div>
  );
};

export default BlogPage;
