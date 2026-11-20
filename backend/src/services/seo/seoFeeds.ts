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
Clean-param: ref&source&startapp&utm_source&utm_medium&utm_campaign&utm_content&utm_term&fbclid&yclid /

User-agent: YandexBot
Allow: /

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
        const imgTag = a.cover_image_url && /^https?:\/\//i.test(a.cover_image_url)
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

/**
 * Generates RSS 2.0 XML feed (/rss.xml, /feed.xml) for search crawlers, aggregators, and Telegram channels
 */
export async function generateRssXml(host: string = 'sav-ai.ru'): Promise<string> {
  const effectiveHost = normalizeHost(host);
  const baseUrl = `https://${effectiveHost}`;

  const articles = await query(
    `SELECT slug, title, category, excerpt, content_markdown, cover_image_url, author_name, created_at, updated_at
     FROM blog_articles WHERE is_published = TRUE ORDER BY created_at DESC LIMIT 100`
  ).catch(() => []);

  const itemsXml = (articles || [])
    .map((art: any) => {
      const link = `${baseUrl}/blog/${encodeURIComponent(art.slug)}`;
      const pubDate = new Date(art.created_at || Date.now()).toUTCString();
      const imageUrl = art.cover_image_url && /^https?:\/\//i.test(art.cover_image_url) ? art.cover_image_url : DIRECT_OG_IMAGE_URL;
      const bodyHtml = markdownToSemanticHtml(art.content_markdown || '');
      return `
    <item>
      <title>${escapeHtml(art.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${pubDate}</pubDate>
      <category>${escapeHtml(art.category || 'ИИ-автоматизация')}</category>
      <author>${escapeHtml(art.author_name || 'SAV AI Эксперт')}</author>
      <description>${escapeHtml(art.excerpt || art.title)}</description>
      <enclosure url="${escapeHtml(imageUrl)}" type="image/jpeg" />
      <content:encoded><![CDATA[${bodyHtml}]]></content:encoded>
    </item>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Блог SAV AI — ИИ-агенты и автоматизация бизнеса</title>
    <link>${baseUrl}/blog</link>
    <description>Экспертные статьи, кейсы окупаемости, инструкции и готовые связки внедрения ИИ-сотрудников для бизнеса.</description>
    <language>ru</language>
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
