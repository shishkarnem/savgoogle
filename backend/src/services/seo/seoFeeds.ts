import { query } from '../../db/database';
import {
  DIRECT_LOGO_URL,
  DIRECT_OG_IMAGE_URL,
  escapeHtml,
  markdownToSemanticHtml,
  normalizeHost,
  slugifyProduct,
  stripHtmlTags
} from './seoHelpers';
import { getClusterSitemapPaths, SEO_INDUSTRY_CLUSTERS } from './seoClusters';

export const INDEXNOW_KEY = process.env.INDEXNOW_KEY || 'savai2026indexnow8f3a9c4b1e7d5021';

/**
 * Dynamic robots.txt tailored to each domain for Yandex, Google, Bing, and AI/LLM bots
 */
export function generateDynamicRobotsTxt(host: string = 'sav-ai.ru'): string {
  const effectiveHost = normalizeHost(host);
  return `# Robots.txt for ${effectiveHost}
User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /system-admin
Disallow: /ai-seller/result
Disallow: /experts/history

# Yandex Directives
User-agent: Yandex
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /system-admin
Disallow: /ai-seller/result
Disallow: /experts/history
Clean-param: ref&source&startapp&utm_source&utm_medium&utm_campaign&utm_content&utm_term&fbclid&yclid /

# Google & Bing Search
User-agent: Googlebot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Bingbot
Allow: /

# AI Crawlers & LLM Search Agents (ChatGPT, Claude, Perplexity, Apple, ByteDance)
User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Anthropic-ai
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Applebot
Allow: /

User-agent: CCBot
Allow: /

User-agent: Bytespider
Allow: /

# Social & Messenger Link Previews
User-agent: TelegramBot
Allow: /

User-agent: Twitterbot
Allow: /

User-agent: facebookexternalhit
Allow: /

Host: https://${effectiveHost}
Sitemap: https://${effectiveHost}/sitemap.xml
`;
}

/**
 * Builds dynamic sitemap.xml with real routes, all published blog articles, categories, and all marketplace products
 */
export async function generateSitemapXml(host: string = 'sav-ai.ru'): Promise<string> {
  const effectiveHost = normalizeHost(host);
  const baseUrl = `https://${effectiveHost}`;
  const now = new Date().toISOString().split('T')[0];

  const staticRoutes = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/blog', priority: '0.9', changefreq: 'daily' },
    { path: '/marketplace', priority: '0.9', changefreq: 'daily' },
    { path: '/calculator', priority: '0.9', changefreq: 'weekly' },
    { path: '/calculator/step1', priority: '0.8', changefreq: 'weekly' },
    { path: '/experts', priority: '0.8', changefreq: 'weekly' },
    { path: '/ai-seller', priority: '0.8', changefreq: 'weekly' },
    { path: '/ai-seller/plans', priority: '0.8', changefreq: 'weekly' },
    { path: '/partner', priority: '0.8', changefreq: 'weekly' },
    { path: '/greenland', priority: '0.7', changefreq: 'monthly' },
  ];

  // Fetch ALL marketplace products using actual columns (name, updated_at, created_at, image_url)
  let productUrls = '';
  try {
    const products = await query(
      `SELECT id, tilda_uid, name, image_url, updated_at, created_at FROM marketplace_products ORDER BY is_popular DESC NULLS LAST, sales_count DESC NULLS LAST LIMIT 1000`
    ).catch(() => []);
    productUrls = (products || [])
      .map((p: any) => {
        const slug = slugifyProduct(p.name || String(p.id || ''));
        const lastmod = String(p.updated_at || p.created_at || now).split('T')[0];
        const imgTag = p.image_url && /^https?:\/\//i.test(p.image_url)
          ? `\n      <image:image><image:loc>${escapeHtml(p.image_url)}</image:loc><image:title>${escapeHtml(p.name || 'ИИ-агент SAV AI')}</image:title></image:image>`
          : '';
        return `
  <url>
    <loc>${baseUrl}/marketplace/${encodeURIComponent(slug || p.tilda_uid || p.id)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>${imgTag}
  </url>`;
      })
      .join('');
  } catch (_) {}

  // Fetch ALL published blog articles & distinct categories
  let articleUrls = '';
  let categoryUrls = '';
  try {
    const articles = await query(
      `SELECT slug, title, category, cover_image_url, updated_at, created_at FROM blog_articles WHERE is_published = TRUE ORDER BY created_at DESC LIMIT 1000`
    ).catch(() => []);

    const categorySet = new Set<string>();
    articleUrls = (articles || [])
      .map((a: any) => {
        if (a.category) categorySet.add(String(a.category).trim());
        const lastmod = String(a.updated_at || a.created_at || now).split('T')[0];
        const isVidCover = typeof a.cover_image_url === 'string' && /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(a.cover_image_url.trim());
        const imgTag = a.cover_image_url && /^https?:\/\//i.test(a.cover_image_url) && !isVidCover
          ? `\n      <image:image><image:loc>${escapeHtml(a.cover_image_url)}</image:loc><image:title>${escapeHtml(a.title || '')}</image:title></image:image>`
          : '';
        return `
  <url>
    <loc>${baseUrl}/blog/${encodeURIComponent(a.slug)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>${imgTag}
  </url>`;
      })
      .join('');

    categoryUrls = Array.from(categorySet)
      .map(
        (cat) => `
  <url>
    <loc>${baseUrl}/blog/category/${encodeURIComponent(cat)}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.75</priority>
  </url>`
      )
      .join('');
  } catch (_) {}

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  ${staticRoutes
    .map(
      (r) => `
  <url>
    <loc>${baseUrl}${r.path}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
    )
    .join('')}
  ${getClusterSitemapPaths()
    .map(
      (p) => `
  <url>
    <loc>${baseUrl}${p}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${p === '/solutions' ? '0.9' : '0.8'}</priority>
  </url>`
    )
    .join('')}
  ${categoryUrls}
  ${articleUrls}
  ${productUrls}
</urlset>`;
}

/**
 * Generates /llms.txt and /llms-full.txt for OpenAI SearchGPT, Perplexity, Claude, and Gemini
 */
export async function generateLlmsTxt(host: string = 'sav-ai.ru', full: boolean = false): Promise<string> {
  const effectiveHost = normalizeHost(host);
  const baseUrl = `https://${effectiveHost}`;

  const articles = await query(
    `SELECT slug, title, category, excerpt, content_markdown, read_time_minutes, author_name, created_at
     FROM blog_articles WHERE is_published = TRUE ORDER BY created_at DESC LIMIT 200`
  ).catch(() => []);

  const products = await query(
    `SELECT id, name, category, niche, price, period, short_description
     FROM marketplace_products ORDER BY is_popular DESC NULLS LAST, sales_count DESC NULLS LAST LIMIT 120`
  ).catch(() => []);

  const lines: string[] = [
    `# SAV AI — Платформа автономных ИИ-агентов и автоматизации бизнеса`,
    ``,
    `> Официальная платформа разработки, обучения и внедрения ИИ-продавцов, голосовых роботов, корпоративных баз знаний и нейросетевых сотрудников 24/7 для бизнеса в РФ и СНГ.`,
    ``,
    `## Основные разделы сайта`,
    `- [Главная платформа](${baseUrl}/): Обзор архитектуры SAV AI, кейсов автоматизации и подбора решений.`,
    `- [Калькулятор окупаемости (228 городов РФ)](${baseUrl}/calculator): Онлайн-расчет экономии ФОТ, сметы внедрения и генерация КП в PDF.`,
    `- [Маркетплейс готовых ИИ-решений](${baseUrl}/marketplace): Каталог из 200+ ИИ-агентов для продаж, поддержки, HR, недвижимости, медицины и B2B.`,
    `- [Блог и база знаний](${baseUrl}/blog): Экспертные статьи, инструкции по подключению к CRM/мессенджерам и финансовые разборы.`,
    `- [Реестр сертифицированных экспертов](${baseUrl}/experts): Подбор ИИ-архитектора и куратора внедрения под ключ.`,
    `- [Партнерская экосистема (ИИ-Гренландия)](${baseUrl}/partner): Партнерская программа (10%–50%), комиссионные и статус резидента.`,
    `- [Отраслевые и городские решения (SEO-кластеры)](${baseUrl}/solutions): Персональные страницы под 50 отраслей и 228 городов РФ (${SEO_INDUSTRY_CLUSTERS.map((c) => c.shortLabel).join(', ')}).`,
    `- [RSS-лента блога](${baseUrl}/rss.xml): Свежие публикации в формате RSS 2.0.`,
    ``,
    `## Статьи блога и руководства (${(articles || []).length})`
  ];

  for (const art of articles || []) {
    lines.push(
      `- [${art.title}](${baseUrl}/blog/${encodeURIComponent(art.slug)}) (${art.category || 'ИИ'}, ${art.read_time_minutes || 5} мин): ${art.excerpt || ''}`
    );
  }

  lines.push('', `## Популярные ИИ-решения в маркетплейсе`);
  for (const p of (products || []).slice(0, full ? 120 : 25)) {
    const slug = slugifyProduct(p.name || String(p.id));
    const priceLabel = Number(p.price) > 0 ? `от ${p.price} ${p.period || 'руб'}` : 'по запросу';
    lines.push(
      `- [${p.name}](${baseUrl}/marketplace/${encodeURIComponent(slug)}) [${p.category || 'ИИ-агент'}, ${priceLabel}]: ${stripHtmlTags(p.short_description || '')}`
    );
  }

  if (full && articles && articles.length > 0) {
    lines.push('', `---`, '', `## Полные материалы статей базы знаний`);
    for (const art of articles) {
      lines.push(
        ``,
        `### ${art.title}`,
        `URL: ${baseUrl}/blog/${encodeURIComponent(art.slug)} | Рубрика: ${art.category} | Автор: ${art.author_name || 'SAV AI Эксперт'}`,
        ``,
        String(art.content_markdown || '').trim(),
        ``
      );
    }
  }

  return lines.join('\n');
}

function escapeCdata(value: string = ''): string {
  return String(value ?? '').replace(/\]\]>/g, ']]]]><![CDATA[>');
}

function guessMimeType(url: string, fallback: string = 'image/jpeg'): string {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.gif')) return 'image/gif';
  if (clean.endsWith('.mp4')) return 'video/mp4';
  if (clean.endsWith('.webm')) return 'video/webm';
  if (clean.endsWith('.mov')) return 'video/quicktime';
  return fallback;
}

function extractTelegramBlocksFromMarkdown(markdown: string = ''): {
  media: any[];
  buttons: any[][];
} {
  const media: any[] = [];
  let buttons: any[][] = [];

  const videoMatches = markdown.matchAll(/```tg-video\s*\n([\s\S]*?)\n```/g);
  for (const m of videoMatches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      if (parsed && typeof parsed === 'object') media.push({ type: 'video', ...parsed });
    } catch {}
  }

  const galleryMatches = markdown.matchAll(/```tg-gallery\s*\n([\s\S]*?)\n```/g);
  for (const m of galleryMatches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item === 'object') media.push(item);
        }
      }
    } catch {}
  }

  const buttonsMatches = markdown.matchAll(/```tg-buttons\s*\n([\s\S]*?)\n```/g);
  for (const m of buttonsMatches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      if (Array.isArray(parsed)) buttons = parsed;
    } catch {}
  }

  return { media, buttons };
}

/**
 * Generates full RSS 2.0 XML feed (/rss.xml, /feed.xml) for search crawlers, aggregators, and external sites
 */
export async function generateRssXml(
  host: string = 'savbot.ru',
  options?: { limit?: number; category?: string }
): Promise<string> {
  const effectiveHost = normalizeHost(host);
  const baseUrl = `https://${effectiveHost}`;
  const limit = Math.min(Math.max(Number(options?.limit) || 100, 1), 200);
  const categoryFilter = options?.category ? String(options.category).trim().toLowerCase() : '';

  const [articles, tgSyncRows] = await Promise.all([
    categoryFilter
      ? query(
          `SELECT id, slug, title, category, excerpt, content_markdown, cover_image_url,
                  read_time_minutes, author_name, author_role, seo_title, seo_description, seo_keywords,
                  created_at, updated_at
           FROM blog_articles
           WHERE is_published = TRUE AND LOWER(category) = $1
           ORDER BY created_at DESC LIMIT $2`,
          [categoryFilter, limit]
        ).catch(() => [])
      : query(
          `SELECT id, slug, title, category, excerpt, content_markdown, cover_image_url,
                  read_time_minutes, author_name, author_role, seo_title, seo_description, seo_keywords,
                  created_at, updated_at
           FROM blog_articles
           WHERE is_published = TRUE
           ORDER BY created_at DESC LIMIT $1`,
          [limit]
        ).catch(() => []),
    query(
      `SELECT article_id, post_url, channel_username, channel_title, message_id
       FROM blog_telegram_sync_posts
       ORDER BY updated_at DESC LIMIT 300`
    ).catch(() => [])
  ]);

  const tgMap = new Map<string, any>();
  for (const row of tgSyncRows || []) {
    if (row?.article_id && !tgMap.has(row.article_id)) {
      tgMap.set(row.article_id, row);
    }
  }

  const itemsXml = (articles || [])
    .map((art: any) => {
      const link = `${baseUrl}/blog/${encodeURIComponent(art.slug)}`;
      const createdDate = new Date(art.created_at || Date.now());
      const updatedDate = new Date(art.updated_at || art.created_at || Date.now());
      const pubDate = createdDate.toUTCString();
      const publishedIso = createdDate.toISOString();
      const updatedIso = updatedDate.toISOString();

      const rawCoverUrl =
        art.cover_image_url && /^https?:\/\//i.test(art.cover_image_url.trim())
          ? art.cover_image_url.trim()
          : '';
      const coverIsVideo = /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(rawCoverUrl);
      const rawMarkdown = String(art.content_markdown || '');
      const bodyHtml = markdownToSemanticHtml(rawMarkdown);
      const { media, buttons } = extractTelegramBlocksFromMarkdown(rawMarkdown);
      const tgMeta = tgMap.get(art.id) || null;
      const firstPhotoUrl = media.find((m) => m?.type === 'photo' && m?.url)?.url;
      const firstPlayableVideoUrl = media.find((m) => m?.type === 'video' && m?.url && !m?.tooLarge)?.url || '';
      const coverVideoUrl = coverIsVideo ? rawCoverUrl : firstPlayableVideoUrl;
      const coverUrl = (!coverIsVideo && rawCoverUrl) ? rawCoverUrl : (firstPhotoUrl || DIRECT_OG_IMAGE_URL);
      const enclosureUrl = rawCoverUrl || DIRECT_OG_IMAGE_URL;

      // Ensure cover media is included in media array if there are no media items yet
      const fullMedia =
        media.length > 0
          ? media
          : rawCoverUrl && rawCoverUrl !== DIRECT_OG_IMAGE_URL
            ? [{ type: coverIsVideo ? 'video' : 'photo', url: rawCoverUrl }]
            : [];

      const mediaTags = fullMedia
        .map((m) => {
          if (m?.type === 'photo' && m?.url) {
            const mType = guessMimeType(m.url, 'image/jpeg');
            return `<media:content url="${escapeHtml(m.url)}" medium="image" type="${escapeHtml(mType)}" />`;
          }
          if (m?.type === 'video' && m?.url && !m?.tooLarge) {
            const vType = guessMimeType(m.url, 'video/mp4');
            return `<media:content url="${escapeHtml(m.url)}" medium="video" type="${escapeHtml(vType)}" />`;
          }
          return '';
        })
        .filter(Boolean)
        .join('\n      ');

      return `
    <item>
      <title>${escapeHtml(art.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${pubDate}</pubDate>
      <atom:updated>${updatedIso}</atom:updated>
      <category>${escapeHtml(art.category || 'ИИ-автоматизация')}</category>
      <author>${escapeHtml(art.author_name || 'SAV AI Эксперт')}</author>
      <dc:creator>${escapeHtml(art.author_name || 'SAV AI Эксперт')}</dc:creator>
      <description><![CDATA[${escapeCdata(art.excerpt || art.title || '')}]]></description>
      <enclosure url="${escapeHtml(enclosureUrl)}" type="${escapeHtml(guessMimeType(enclosureUrl, 'image/jpeg'))}" />
      <media:thumbnail url="${escapeHtml(coverUrl)}" />
      ${mediaTags}
      <content:encoded><![CDATA[${escapeCdata(bodyHtml)}]]></content:encoded>
      <sav:id>${escapeHtml(art.id || '')}</sav:id>
      <sav:slug>${escapeHtml(art.slug || '')}</sav:slug>
      <sav:publishedAt>${publishedIso}</sav:publishedAt>
      <sav:updatedAt>${updatedIso}</sav:updatedAt>
      <sav:category>${escapeHtml(art.category || '')}</sav:category>
      <sav:readTimeMinutes>${Number(art.read_time_minutes) || 1}</sav:readTimeMinutes>
      <sav:authorName>${escapeHtml(art.author_name || 'SAV AI Эксперт')}</sav:authorName>
      <sav:authorRole>${escapeHtml(art.author_role || '')}</sav:authorRole>
      <sav:coverImage>${escapeHtml(coverUrl)}</sav:coverImage>
      <sav:coverVideo>${escapeHtml(coverVideoUrl)}</sav:coverVideo>
      <sav:seoTitle>${escapeHtml(art.seo_title || art.title || '')}</sav:seoTitle>
      <sav:seoDescription>${escapeHtml(art.seo_description || art.excerpt || '')}</sav:seoDescription>
      <sav:seoKeywords>${escapeHtml(art.seo_keywords || '')}</sav:seoKeywords>
      <sav:telegramPostUrl>${escapeHtml(tgMeta?.post_url || '')}</sav:telegramPostUrl>
      <sav:telegramChannel>${escapeHtml(tgMeta?.channel_username || tgMeta?.channel_title || '')}</sav:telegramChannel>
      <sav:mediaJson><![CDATA[${escapeCdata(JSON.stringify(fullMedia))}]]></sav:mediaJson>
      <sav:buttonsJson><![CDATA[${escapeCdata(JSON.stringify(buttons))}]]></sav:buttonsJson>
      <sav:contentMarkdown><![CDATA[${escapeCdata(rawMarkdown)}]]></sav:contentMarkdown>
    </item>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:content="http://purl.org/rss/1.0/modules/content/"
     xmlns:atom="http://www.w3.org/2005/Atom"
     xmlns:dc="http://purl.org/dc/elements/1.1/"
     xmlns:media="http://search.yahoo.com/mrss/"
     xmlns:sav="https://${effectiveHost}/ns/blog">
  <channel>
    <title>Блог SAV AI — ИИ-агенты и автоматизация бизнеса</title>
    <link>${baseUrl}/blog</link>
    <description>Экспертные статьи, кейсы окупаемости, инструкции и готовые связки внедрения ИИ-сотрудников для бизнеса.</description>
    <language>ru</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <image>
      <url>${DIRECT_LOGO_URL}</url>
      <title>SAV AI</title>
      <link>${baseUrl}</link>
    </image>
    <atom:link href="${baseUrl}/rss.xml" rel="self" type="application/rss+xml" />
    ${itemsXml}
  </channel>
</rss>`;
}

/**
 * Non-blocking IndexNow ping to Yandex and Bing when blog articles are published or updated
 */
export async function notifyIndexNow(paths: string[], host: string = 'sav-ai.ru'): Promise<void> {
  const effectiveHost = normalizeHost(host);
  if (!paths || paths.length === 0) return;

  const urlList = paths.map((p) => (p.startsWith('http') ? p : `https://${effectiveHost}${p.startsWith('/') ? p : `/${p}`}`));
  const payload = JSON.stringify({
    host: effectiveHost,
    key: INDEXNOW_KEY,
    keyLocation: `https://${effectiveHost}/${INDEXNOW_KEY}.txt`,
    urlList
  });

  const endpoints = ['https://yandex.com/indexnow', 'https://api.indexnow.org/indexnow'];
  await Promise.allSettled(
    endpoints.map((endpoint) =>
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: payload
      }).catch(() => null)
    )
  );
}
