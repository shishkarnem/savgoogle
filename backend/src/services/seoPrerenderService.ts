import {
  DIRECT_OG_IMAGE_URL,
  SUPPORTED_DOMAINS,
  escapeHtml,
  normalizeHost
} from './seo/seoHelpers';
import {
  INDEXNOW_KEY,
  generateDynamicRobotsTxt,
  generateLlmsTxt,
  generateRssXml,
  generateSitemapXml,
  notifyIndexNow
} from './seo/seoFeeds';
import { renderRouteContent, resolveSpaRouteStatus } from './seo/seoRouteRenderers';

export {
  SUPPORTED_DOMAINS,
  INDEXNOW_KEY,
  normalizeHost,
  generateDynamicRobotsTxt,
  generateSitemapXml,
  generateLlmsTxt,
  generateRssXml,
  notifyIndexNow,
  resolveSpaRouteStatus
};

const BOT_USER_AGENTS = [
  'yandex',
  'yandexbot',
  'googlebot',
  'google-extended',
  'bingbot',
  'bingpreview',
  'baiduspider',
  'duckduckbot',
  'slurp',
  'facebookexternalhit',
  'twitterbot',
  'telegrambot',
  'vkshare',
  'vkrobot',
  'whatsapp',
  'linkedinbot',
  'applebot',
  'gptbot',
  'oai-searchbot',
  'chatgpt',
  'claudebot',
  'claude-web',
  'perplexitybot',
  'perplexity-user',
  'bytespider',
  'ccbot',
  'diffbot',
  'anthropic',
  'slackbot',
  'discordbot',
  'embedly',
  'pinterest'
];

const BOT_REGEX = new RegExp(BOT_USER_AGENTS.join('|'), 'i');

export function isSearchBot(userAgent: string = ''): boolean {
  return BOT_REGEX.test(userAgent);
}

/**
 * Generates rich semantic pre-rendered HTML + accurate HTTP status code for search bots and AI crawlers
 */
export async function renderSemanticHtmlForBot(
  urlPath: string,
  host: string = 'sav-ai.ru'
): Promise<{ statusCode: number; html: string }> {
  const effectiveHost = normalizeHost(host);
  const cleanPath = (urlPath || '/').split('?')[0] || '/';
  const fullUrl = `https://${effectiveHost}${cleanPath === '/' ? '' : cleanPath}`;

  let siteName = 'SAV AI';
  if (effectiveHost === 'ai-greenland.ru') {
    siteName = 'Гренландия';
  } else if (effectiveHost === 'savbot.ru') {
    siteName = 'SAVBOT';
  }

  const rendered = await renderRouteContent(urlPath, effectiveHost, siteName);
  const defaultOgImg = `https://${effectiveHost}/icons/social/og-1200x630.jpg`;
  const ogImg = rendered.ogImage && rendered.ogImage !== DIRECT_OG_IMAGE_URL
    ? rendered.ogImage
    : defaultOgImg;
  const ogType = rendered.ogType || 'website';
  const robotsContent = rendered.noindex
    ? 'noindex, nofollow'
    : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';

  const articleTimeTags = [
    rendered.publishedTime ? `<meta property="article:published_time" content="${escapeHtml(rendered.publishedTime)}" />` : '',
    rendered.modifiedTime ? `<meta property="article:modified_time" content="${escapeHtml(rendered.modifiedTime)}" />` : ''
  ]
    .filter(Boolean)
    .join('\n  ');

  const jsonLdPayload = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': rendered.jsonLdGraph
  });

  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(rendered.pageTitle)}</title>
  <meta name="description" content="${escapeHtml(rendered.pageDescription)}" />
  ${rendered.pageKeywords ? `<meta name="keywords" content="${escapeHtml(rendered.pageKeywords)}" />` : ''}
  <meta name="robots" content="${robotsContent}" />
  <meta name="theme-color" content="#0c0806" />
  <link rel="canonical" href="${escapeHtml(fullUrl)}" />
  <link rel="manifest" href="https://${escapeHtml(effectiveHost)}/manifest.webmanifest" />
  <link rel="yandex-tableau-widget" href="https://${escapeHtml(effectiveHost)}/yandex-tableau.json" />
  <link rel="icon" type="image/png" sizes="32x32" href="https://${escapeHtml(effectiveHost)}/icons/favicon/favicon-32x32.png" />
  <link rel="icon" type="image/png" sizes="48x48" href="https://${escapeHtml(effectiveHost)}/icons/favicon/favicon-48x48.png" />
  <link rel="icon" type="image/png" sizes="120x120" href="https://${escapeHtml(effectiveHost)}/icons/favicon/favicon-120x120.png" />
  <link rel="icon" href="https://${escapeHtml(effectiveHost)}/favicon.ico" sizes="16x16 32x32 48x48" />
  <link rel="shortcut icon" href="https://${escapeHtml(effectiveHost)}/favicon.ico" />
  <link rel="apple-touch-icon" sizes="180x180" href="https://${escapeHtml(effectiveHost)}/apple-touch-icon.png" />
  <link rel="alternate" type="application/rss+xml" title="Блог ${escapeHtml(siteName)}" href="https://${escapeHtml(effectiveHost)}/rss.xml" />

  <!-- OpenGraph Metadata -->
  <meta property="og:locale" content="ru_RU" />
  <meta property="og:type" content="${ogType}" />
  <meta property="og:site_name" content="${escapeHtml(siteName)}" />
  <meta property="og:title" content="${escapeHtml(rendered.pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(rendered.pageDescription)}" />
  <meta property="og:url" content="${escapeHtml(fullUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImg)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeHtml(rendered.pageTitle)}" />
  <link rel="image_src" href="${escapeHtml(ogImg)}" />
  ${articleTimeTags}

  <!-- Twitter Cards -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(rendered.pageTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(rendered.pageDescription)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImg)}" />

  <!-- Schema.org JSON-LD -->
  <script type="application/ld+json">${jsonLdPayload}</script>

  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.65; color: #e5e5e5; background: #0c0806; padding: 24px; max-width: 960px; margin: 0 auto; }
    h1 { color: #f59e0b; font-size: 2rem; margin-bottom: 0.75rem; }
    h2 { color: #d4af37; font-size: 1.45rem; margin-top: 1.75rem; }
    h3 { color: #fef3c7; font-size: 1.15rem; margin-top: 1.25rem; }
    a { color: #f59e0b; text-decoration: underline; }
    p, li { color: #d1d5db; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #333; padding: 8px 12px; text-align: left; }
    th { color: #fef3c7; background: #1a1410; }
    img { max-width: 100%; height: auto; border-radius: 12px; }
  </style>
</head>
<body>
  ${rendered.mainContent}
  <footer style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #333; font-size: 0.9rem; color: #aaa;">
    <p>© ${new Date().getFullYear()} ${escapeHtml(siteName)} (ООО «РентРоп»). Все права защищены.</p>
    <p><a href="/">Главная</a> · <a href="/marketplace">Маркетплейс</a> · <a href="/calculator">Калькулятор</a> · <a href="/blog">Блог</a> · <a href="/experts">Эксперты</a> · <a href="/rss.xml">RSS</a> · <a href="/llms.txt">LLMs.txt</a></p>
  </footer>
</body>
</html>`;

  return {
    statusCode: rendered.statusCode,
    html
  };
}
