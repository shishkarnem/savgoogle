import express from 'express';
import { executeProTalkQuery, executeProTalkRun } from '../../db/protalk/client';
import { getBotConfigAsync, sendTelegramMessage } from '../../services/telegram';
import { generateDirectImageWithProTalk, sendProTalkMessageAsync, getProTalkLastReply } from '../../services/protalk';
import { buildFunction621ImagePrompt, generateComprehensiveArticleContent } from './blogArticleGenerator';
import { notifyIndexNow } from '../../services/seo/seoFeeds';
import { DIRECT_OG_IMAGE_URL } from '../../services/seo/seoHelpers';
import { requireAdminAuth } from '../../utils/adminAuth';
import {
  deleteChannelWebhook,
  getChannelSyncLogs,
  getChannelWebhookStatus,
  getRecentSyncedChannelPosts,
  pullPendingChannelUpdates,
  registerChannelWebhook,
  saveChannelSyncConfig
} from './channelBlogSyncService';
import {
  createBlogTelegramChannel,
  deleteBlogTelegramChannel,
  listBlogTelegramChannels,
  updateBlogTelegramChannel,
  verifyBlogTelegramChannel
} from './channelSourcesService';

const router = express.Router();

const blogPublicCache = new Map<string, { data: any; expiresAt: number }>();
const BLOG_CACHE_TTL_MS = 30000;
function clearBlogCache() {
  blogPublicCache.clear();
}
(globalThis as any).__savClearBlogCache = clearBlogCache;

export function isVideoUrl(url?: string | null): boolean {
  return typeof url === 'string' && /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url.trim());
}

export function extractCoverVideoFromMarkdown(markdown?: string | null): {
  cover_video_url: string | null;
  cover_video_poster_url: string | null;
} {
  if (!markdown || typeof markdown !== 'string') {
    return { cover_video_url: null, cover_video_poster_url: null };
  }
  const videoBlockMatch = markdown.match(/```tg-video\s*\n([\s\S]*?)\n```/);
  if (videoBlockMatch?.[1]) {
    try {
      const parsed = JSON.parse(videoBlockMatch[1].trim());
      if (parsed?.url && !parsed?.tooLarge) {
        return {
          cover_video_url: String(parsed.url),
          cover_video_poster_url: null
        };
      }
    } catch {}
  }
  const galleryMatches = markdown.matchAll(/```tg-gallery\s*\n([\s\S]*?)\n```/g);
  for (const m of galleryMatches) {
    if (!m[1]) continue;
    try {
      const items = JSON.parse(m[1].trim());
      if (Array.isArray(items)) {
        const vid = items.find((it: any) => it?.type === 'video' && it?.url && !it?.tooLarge);
        if (vid) {
          return {
            cover_video_url: String(vid.url),
            cover_video_poster_url: null
          };
        }
      }
    } catch {}
  }
  return { cover_video_url: null, cover_video_poster_url: null };
}

export function resolveArticleVideoCover(row: any): {
  cover_video_url: string | null;
  cover_video_poster_url: string | null;
} {
  const directCover = typeof row?.cover_image_url === 'string' ? row.cover_image_url.trim() : '';
  if (isVideoUrl(directCover)) {
    return { cover_video_url: directCover, cover_video_poster_url: null };
  }
  return extractCoverVideoFromMarkdown(row?.content_markdown);
}

export function slugify(text: string): string {
  const ruMap: Record<string, string> = {
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'zh',
    'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o',
    'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'kh', 'ц': 'ts',
    'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu',
    'я': 'ya'
  };

  const latin = text.toLowerCase()
    .split('')
    .map(char => ruMap[char] !== undefined ? ruMap[char] : char)
    .join('');

  return latin
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `post-${Date.now()}`;
}

// 1. GET /api/v1/blog/articles - Public list of published articles
router.get('/articles', async (req, res) => {
  try {
    const { category, search, limit = '50', offset = '0' } = req.query;
    const cacheKey = `list:${category || ''}:${search || ''}:${limit}:${offset}`;
    const cached = blogPublicCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json(cached.data);
    }

    let query = `
      SELECT id, slug, title, excerpt, cover_image_url, content_markdown, category,
             read_time_minutes, author_name, author_role, seo_title,
             views_count, is_published, created_at, updated_at
      FROM blog_articles
      WHERE is_published = TRUE
    `;
    const params: any[] = [];

    if (category && typeof category === 'string' && category !== 'все' && category.trim() !== '') {
      params.push(category.trim().toLowerCase());
      query += ` AND LOWER(category) = $${params.length}`;
    }

    if (search && typeof search === 'string' && search.trim() !== '') {
      params.push(`%${search.trim().toLowerCase()}%`);
      query += ` AND (LOWER(title) LIKE $${params.length} OR LOWER(excerpt) LIKE $${params.length} OR LOWER(content_markdown) LIKE $${params.length})`;
    }

    query += ` ORDER BY created_at DESC LIMIT ${Math.min(parseInt(String(limit), 10) || 50, 100)} OFFSET ${parseInt(String(offset), 10) || 0}`;

    const [articles, catRows] = await Promise.all([
      executeProTalkQuery(query, params),
      executeProTalkQuery(`SELECT DISTINCT category FROM blog_articles WHERE is_published = TRUE AND category IS NOT NULL`)
    ]);
    const categories = ['все', ...catRows.map((r: any) => r.category).filter(Boolean)];
    const enrichedArticles = (articles || []).map((row: any) => {
      const { content_markdown, ...rest } = row;
      return {
        ...rest,
        ...resolveArticleVideoCover(row)
      };
    });

    const payload = {
      success: true,
      articles: enrichedArticles,
      categories,
      total: enrichedArticles.length
    };
    blogPublicCache.set(cacheKey, { data: payload, expiresAt: Date.now() + BLOG_CACHE_TTL_MS });
    res.json(payload);
  } catch (err: any) {
    console.error('[Blog API Error] GET /articles:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка загрузки статей блога' });
  }
});

// 2. GET /api/v1/blog/articles/:slug - Public single article by slug
router.get('/articles/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    if (!slug) {
      return res.status(400).json({ success: false, error: 'Slug обязателен' });
    }

    const cacheKey = `slug:${slug}`;
    const cached = blogPublicCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      executeProTalkRun(`UPDATE blog_articles SET views_count = views_count + 1 WHERE id = $1`, [cached.data.article.id]).catch(() => {});
      return res.json(cached.data);
    }

    const rows = await executeProTalkQuery(`
      SELECT * FROM blog_articles
      WHERE slug = $1 OR id = $1
      LIMIT 1
    `, [slug]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Статья не найдена' });
    }

    const article = {
      ...rows[0],
      ...resolveArticleVideoCover(rows[0])
    };

    // Increment views count asynchronously & fetch related
    executeProTalkRun(`
      UPDATE blog_articles SET views_count = views_count + 1 WHERE id = $1
    `, [article.id]).catch(() => {});

    const related = await executeProTalkQuery(`
      SELECT id, slug, title, excerpt, cover_image_url, category, read_time_minutes, created_at
      FROM blog_articles
      WHERE id != $1 AND is_published = TRUE
      ORDER BY (category = $2) DESC, created_at DESC
      LIMIT 3
    `, [article.id, article.category]);

    const payload = {
      success: true,
      article,
      related: related || []
    };
    blogPublicCache.set(cacheKey, { data: payload, expiresAt: Date.now() + BLOG_CACHE_TTL_MS });
    res.json(payload);
  } catch (err: any) {
    console.error('[Blog API Error] GET /articles/:slug:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка загрузки статьи' });
  }
});

// 3. GET all articles for admin (protected)
router.get(['/admin/articles', '/admin/all', '/articles/all'], requireAdminAuth, async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const rows = await executeProTalkQuery(`
      SELECT * FROM blog_articles ORDER BY created_at DESC
    `);
    const enrichedAdminArticles = (rows || []).map((row: any) => ({
      ...row,
      ...resolveArticleVideoCover(row)
    }));
    res.json({ success: true, articles: enrichedAdminArticles });
  } catch (err: any) {
    console.error('[Blog Admin Error] GET /admin/articles:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Helper to ensure unique slug in BD ProTalk
async function ensureUniqueSlug(desiredSlug: string, excludeId?: string): Promise<string> {
  const baseSlug = slugify(desiredSlug);
  const existing = excludeId
    ? await executeProTalkQuery(`SELECT id FROM blog_articles WHERE slug = $1 AND id != $2 LIMIT 1`, [baseSlug, excludeId])
    : await executeProTalkQuery(`SELECT id FROM blog_articles WHERE slug = $1 LIMIT 1`, [baseSlug]);

  if (!existing || existing.length === 0) {
    return baseSlug;
  }
  const suffix = Math.random().toString(36).substring(2, 6);
  return `${baseSlug}-${suffix}`;
}

// 4. POST create article in BD ProTalk
router.post(['/admin/articles', '/articles'], requireAdminAuth, async (req, res) => {
  try {
    const {
      title,
      slug: customSlug,
      excerpt,
      content_markdown,
      cover_image_url,
      category = 'автоматизация продаж',
      read_time_minutes,
      author_name = 'SAV AI Эксперт',
      author_role = 'Архитектор ИИ-систем',
      seo_title,
      seo_description,
      seo_keywords,
      is_published = true
    } = req.body;

    if (!title || !content_markdown) {
      return res.status(400).json({ success: false, error: 'Заголовок и текст статьи обязательны' });
    }

    const id = `art_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const rawSlugInput = customSlug && String(customSlug).trim() ? String(customSlug).trim() : String(title);
    const finalSlug = await ensureUniqueSlug(rawSlugInput);

    // Calculate approximate read time (average 180 words per minute) if not explicitly specified
    const wordCount = String(content_markdown || '').trim().split(/\s+/).filter(Boolean).length;
    const parsedReadTime = Number(read_time_minutes);
    const autoReadTime = parsedReadTime > 0 ? parsedReadTime : Math.max(1, Math.round(wordCount / 180));

    const sql = `
      INSERT INTO blog_articles (
        id, slug, title, excerpt, content_markdown, cover_image_url, category,
        read_time_minutes, author_name, author_role, seo_title, seo_description, seo_keywords,
        views_count, is_published, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 0, $14, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `;

    await executeProTalkRun(sql, [
      id,
      finalSlug,
      String(title).trim(),
      excerpt ? String(excerpt).trim() : String(title).trim().slice(0, 160),
      String(content_markdown),
      cover_image_url && String(cover_image_url).trim() ? String(cover_image_url).trim() : DIRECT_OG_IMAGE_URL,
      category || 'автоматизация продаж',
      autoReadTime,
      author_name || 'SAV AI Эксперт',
      author_role || 'Архитектор ИИ-систем',
      seo_title ? String(seo_title).trim() : String(title).trim(),
      seo_description ? String(seo_description).trim() : (excerpt ? String(excerpt).trim() : String(title).trim()),
      seo_keywords ? String(seo_keywords).trim() : 'ии, автоматизация, sav ai',
      Boolean(is_published)
    ]);

    const createdRows = await executeProTalkQuery(`SELECT * FROM blog_articles WHERE id = $1 LIMIT 1`, [id]);
    if (!createdRows || createdRows.length === 0) {
      return res.status(500).json({ success: false, error: 'Не удалось подтвердить сохранение статьи в BD ProTalk' });
    }
    if (createdRows[0].is_published) {
      const host = req.get('x-forwarded-host') || req.get('host') || 'sav-ai.ru';
      notifyIndexNow([`/blog/${createdRows[0].slug}`, '/blog', '/sitemap.xml', '/rss.xml'], host).catch(() => {});
    }
    clearBlogCache();
    res.json({ success: true, article: createdRows[0], source: 'bd_protalk' });
  } catch (err: any) {
    console.error('[Blog Admin Error] POST /admin/articles:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка сохранения статьи в BD ProTalk' });
  }
});

// 5. PUT /api/v1/blog/admin/articles/:id - Update article in BD ProTalk
router.put(['/admin/articles/:id', '/articles/:id'], requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      slug: customSlug,
      excerpt,
      content_markdown,
      cover_image_url,
      category,
      read_time_minutes,
      author_name,
      author_role,
      seo_title,
      seo_description,
      seo_keywords,
      is_published
    } = req.body;

    if (!id) {
      return res.status(400).json({ success: false, error: 'ID обязателен' });
    }

    const existingRows = await executeProTalkQuery(`SELECT * FROM blog_articles WHERE id = $1 LIMIT 1`, [id]);
    if (!existingRows || existingRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Статья не найдена в BD ProTalk' });
    }
    const existing = existingRows[0];

    const nextTitle = title !== undefined ? String(title).trim() : existing.title;
    const rawSlugInput = customSlug !== undefined && String(customSlug).trim()
      ? String(customSlug).trim()
      : (title !== undefined ? nextTitle : existing.slug);
    const finalSlug = await ensureUniqueSlug(rawSlugInput, id);

    const nextContent = content_markdown !== undefined ? String(content_markdown) : existing.content_markdown;
    const wordCount = String(nextContent || '').trim().split(/\s+/).filter(Boolean).length;
    const parsedReadTime = Number(read_time_minutes);
    const autoReadTime = parsedReadTime > 0
      ? parsedReadTime
      : (existing.read_time_minutes || Math.max(1, Math.round(wordCount / 180)));

    const sql = `
      UPDATE blog_articles SET
        title = $1,
        slug = $2,
        excerpt = $3,
        content_markdown = $4,
        cover_image_url = $5,
        category = $6,
        read_time_minutes = $7,
        author_name = $8,
        author_role = $9,
        seo_title = $10,
        seo_description = $11,
        seo_keywords = $12,
        is_published = $13,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $14
    `;

    await executeProTalkRun(sql, [
      nextTitle,
      finalSlug,
      excerpt !== undefined ? String(excerpt) : existing.excerpt,
      nextContent,
      cover_image_url !== undefined ? String(cover_image_url) : existing.cover_image_url,
      category !== undefined ? String(category) : existing.category,
      autoReadTime,
      author_name !== undefined ? String(author_name) : existing.author_name,
      author_role !== undefined ? String(author_role) : existing.author_role,
      seo_title !== undefined ? String(seo_title) : existing.seo_title,
      seo_description !== undefined ? String(seo_description) : existing.seo_description,
      seo_keywords !== undefined ? String(seo_keywords) : existing.seo_keywords,
      is_published !== undefined ? Boolean(is_published) : Boolean(existing.is_published),
      id
    ]);

    const updatedRows = await executeProTalkQuery(`SELECT * FROM blog_articles WHERE id = $1 LIMIT 1`, [id]);
    if (updatedRows && updatedRows[0]?.is_published) {
      const host = req.get('x-forwarded-host') || req.get('host') || 'sav-ai.ru';
      notifyIndexNow([`/blog/${updatedRows[0].slug}`, '/blog', '/sitemap.xml', '/rss.xml'], host).catch(() => {});
    }
    clearBlogCache();
    res.json({ success: true, article: updatedRows[0], source: 'bd_protalk' });
  } catch (err: any) {
    console.error('[Blog Admin Error] PUT /admin/articles/:id:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка обновления статьи в BD ProTalk' });
  }
});

// 6. DELETE /api/v1/blog/admin/articles/:id - Delete article from BD ProTalk
router.delete(['/admin/articles/:id', '/articles/:id'], requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) return res.status(400).json({ success: false, error: 'ID обязателен' });

    await executeProTalkRun(`DELETE FROM blog_articles WHERE id = $1`, [id]);
    clearBlogCache();
    res.json({ success: true, message: 'Статья удалена из BD ProTalk' });
  } catch (err: any) {
    console.error('[Blog Admin Error] DELETE /admin/articles/:id:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// 7. POST generate Markdown article or clean Function 621 image without text
router.post(['/admin/generate', '/generate'], requireAdminAuth, async (req, res) => {
  try {
    const { mode, topic, category = 'автоматизация продаж', style = 'editorial' } = req.body;

    if (!topic || typeof topic !== 'string' || topic.trim() === '') {
      return res.status(400).json({ success: false, error: 'Укажите тему для генерации' });
    }

    if (mode === 'image' || mode === 'inline-image') {
      // Generate clean visual illustration strictly without text via Function 621
      const imagePrompt = buildFunction621ImagePrompt(topic);
      const imageUrl = await generateDirectImageWithProTalk(imagePrompt, 60000, undefined, 'Blog Function 621');
      return res.json({
        success: true,
        imageUrl: imageUrl || DIRECT_OG_IMAGE_URL,
        prompt: imagePrompt
      });
    }

    // Default mode: Generate comprehensive Markdown article (~7000 characters) with embedded images
    const generated = generateComprehensiveArticleContent(topic, category);

    res.json({
      success: true,
      title: generated.title,
      slug: generated.slug,
      excerpt: generated.excerpt,
      content_markdown: generated.content,
      category: generated.category,
      read_time_minutes: generated.readTimeMinutes
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] POST /admin/generate:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка генерации статьи' });
  }
});

// 8. POST regenerate article text (~7000 characters) for an existing article or topic
router.post(['/admin/regenerate-article', '/regenerate-article'], requireAdminAuth, async (req, res) => {
  try {
    const { articleId, topic, category } = req.body;
    let targetTopic = topic;
    let targetCategory = category || 'готовые связки';

    if (articleId) {
      const rows = await executeProTalkQuery(`SELECT * FROM blog_articles WHERE id = $1 LIMIT 1`, [articleId]);
      if (rows && rows.length > 0) {
        targetTopic = targetTopic || rows[0].title;
        targetCategory = rows[0].category || targetCategory;
      }
    }

    if (!targetTopic) {
      return res.status(400).json({ success: false, error: 'Укажите тему или ID статьи для перегенерации' });
    }

    const { title, slug, excerpt, content, readTimeMinutes } = generateComprehensiveArticleContent(targetTopic, targetCategory);

    if (articleId) {
      await executeProTalkRun(
        `UPDATE blog_articles SET
          title = $1,
          slug = $2,
          excerpt = $3,
          content_markdown = $4,
          category = $5,
          read_time_minutes = $6,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $7`,
        [title, slug, excerpt, content, targetCategory, readTimeMinutes, articleId]
      );
      clearBlogCache();
      const updated = await executeProTalkQuery(`SELECT * FROM blog_articles WHERE id = $1`, [articleId]);
      return res.json({ success: true, article: updated[0] });
    }

    res.json({
      success: true,
      title,
      slug,
      excerpt,
      content_markdown: content,
      category: targetCategory,
      read_time_minutes: readTimeMinutes
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] POST /admin/regenerate-article:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка перегенерации статьи' });
  }
});

// 9. POST regenerate image via Function 621 strictly without text
router.post(['/admin/regenerate-image', '/regenerate-image', '/admin/generate-image'], requireAdminAuth, async (req, res) => {
  try {
    const { articleId, customPrompt, topic } = req.body;
    let targetTopic = customPrompt || topic;

    let article: any = null;
    if (articleId) {
      const rows = await executeProTalkQuery(`SELECT * FROM blog_articles WHERE id = $1 LIMIT 1`, [articleId]);
      if (rows && rows.length > 0) {
        article = rows[0];
        targetTopic = targetTopic || article.title;
      }
    }

    if (!targetTopic) {
      return res.status(400).json({ success: false, error: 'Укажите тему или ID статьи для генерации изображения' });
    }

    const prompt = buildFunction621ImagePrompt(targetTopic);
    const newImageUrl = await generateDirectImageWithProTalk(prompt, 60000, undefined, article?.slug || 'blog-image');

    if (articleId && newImageUrl && newImageUrl.startsWith('http')) {
      await executeProTalkRun(
        `UPDATE blog_articles SET cover_image_url = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [newImageUrl, articleId]
      );
      clearBlogCache();
    }

    let updatedArticle = null;
    if (articleId) {
      const updated = await executeProTalkQuery(`SELECT * FROM blog_articles WHERE id = $1`, [articleId]);
      updatedArticle = updated ? updated[0] : null;
    }

    res.json({
      success: true,
      imageUrl: newImageUrl || article?.cover_image_url || 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQMJH0GOjgMOTE_BA9wETwiCzYmBQ95AyhoBSJLMhgZEyQdKwssKyoEUnQKdGsEfDonABIYETY4NRQmEV9uZlUAaA11VQJrCjgDAzkkAVczLRouDiMXfQxTNBdFGT8aIyw2ZyIcIQsIKjIuHhtsBXZSBGZ5T3FP.png',
      prompt,
      article: updatedArticle
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] POST /admin/regenerate-image:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка генерации изображения' });
  }
});

// 8. POST send Rich article notification to admin 169262990
router.post(['/admin/telegram-notify', '/telegram-notify'], requireAdminAuth, async (req, res) => {
  try {
    const { articleId, customChatId } = req.body;
    const targetChatId = customChatId || '169262990';

    let article: any = null;
    if (articleId) {
      const rows = await executeProTalkQuery(`SELECT * FROM blog_articles WHERE id = $1 LIMIT 1`, [articleId]);
      if (rows && rows.length > 0) article = rows[0];
    }

    if (!article) {
      return res.status(404).json({ success: false, error: 'Статья не найдена' });
    }

    const { botToken } = await getBotConfigAsync();
    const rawHost = req.get('x-forwarded-host') || req.get('host') || 'sav-ai.ru';
    const effectiveHost = rawHost.split(':')[0].toLowerCase().replace(/^www\./, '') || 'sav-ai.ru';
    const liveHost = (effectiveHost === 'localhost' || effectiveHost === '127.0.0.1') ? 'sav-ai.ru' : effectiveHost;
    const articleUrl = `https://${liveHost}/blog/${article.slug}`;
    const calcUrl = `https://${liveHost}/calculator`;

    // Construct high-impact Rich Telegram post
    const richMessage = `📰 <b>Новая публикация в блоге SAV AI</b>

✨ <b>${article.title}</b>

📌 <b>Рубрика:</b> #${article.category.replace(/\s+/g, '_')}
⏱ <b>Время чтения:</b> ~${article.read_time_minutes || 4} мин.
👤 <b>Автор:</b> ${article.author_name || 'SAV AI Эксперт'} (${article.author_role || 'Архитектор ИИ'})

💡 <i>${article.excerpt || 'Подробный разбор внедрения, метрики окупаемости и готовые рекомендации.'}</i>

🌐 <b>Ссылка на статью:</b> ${articleUrl}`;

    const replyMarkup = {
      inline_keyboard: [
        [
          { text: '📖 Читать статью', url: articleUrl }
        ],
        [
          { text: '🧮 Рассчитать смету', url: calcUrl },
          { text: '📤 Поделиться', url: `https://t.me/share/url?url=${encodeURIComponent(articleUrl)}&text=${encodeURIComponent(article.title)}` }
        ]
      ]
    };

    // If article has cover image, send photo via sendTelegramMessage HTML photo preview trick
    let photoUrl = article.cover_image_url && !isVideoUrl(article.cover_image_url)
      ? article.cover_image_url
      : DIRECT_OG_IMAGE_URL;
    if (photoUrl && !photoUrl.startsWith('http')) {
      photoUrl = `https://${liveHost}${photoUrl.startsWith('/') ? '' : '/'}${photoUrl}`;
    }

    const messageWithPhoto = photoUrl
      ? `<a href="${photoUrl}">&#8205;</a>${richMessage}`
      : richMessage;

    let sent = await sendTelegramMessage(botToken, targetChatId, messageWithPhoto, replyMarkup);
    if (!sent && photoUrl) {
      sent = await sendTelegramMessage(botToken, targetChatId, richMessage, replyMarkup);
    }

    res.json({
      success: !!sent,
      targetChatId,
      articleTitle: article.title,
      articleUrl
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] POST /admin/telegram-notify:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка отправки в Telegram' });
  }
});

// 10. Telegram Channel -> Blog Auto-Sync Admin Endpoints
router.get('/admin/channel-sync', requireAdminAuth, async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const [status, recentPosts, syncLogs, channels] = await Promise.all([
      getChannelWebhookStatus(),
      getRecentSyncedChannelPosts(20),
      getChannelSyncLogs(25),
      listBlogTelegramChannels()
    ]);
    const rawToken = status.config.botToken || '';
    const maskedToken =
      rawToken.length > 12
        ? `${rawToken.substring(0, 6)}••••••••${rawToken.substring(rawToken.length - 4)}`
        : rawToken
          ? '••••••••••••'
          : '';

    res.json({
      success: true,
      config: {
        botUsername: status.config.botUsername,
        syncMode: status.config.syncMode,
        proxyType: status.config.proxyType,
        apiBaseUrl: status.config.apiBaseUrl,
        webhookDomain: status.config.webhookDomain,
        channelFilter: status.config.channelFilter,
        autoPublish: status.config.autoPublish,
        defaultCategory: status.config.defaultCategory,
        authorName: status.config.authorName,
        authorRole: status.config.authorRole,
        maxVideoSizeMb: status.config.maxVideoSizeMb,
        lastSyncedChannel: status.config.lastSyncedChannel,
        isTokenConfigured: Boolean(rawToken),
        maskedToken,
        webhookEndpointPath: '/api/v1/telegram/channel-webhook'
      },
      botInfo: status.botInfo,
      botError: status.botError,
      webhookInfo: status.webhookInfo,
      webhookError: status.webhookError,
      recentPosts,
      syncLogs,
      channels
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] GET /admin/channel-sync:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка загрузки настроек канала' });
  }
});

router.post('/admin/channel-sync/config', requireAdminAuth, async (req, res) => {
  try {
    const {
      botToken,
      botUsername,
      syncMode,
      proxyType,
      apiBaseUrl,
      webhookDomain,
      channelFilter,
      autoPublish,
      defaultCategory,
      authorName,
      authorRole,
      applyWebhook
    } = req.body || {};

    const saved = await saveChannelSyncConfig({
      botToken,
      botUsername,
      syncMode,
      proxyType,
      apiBaseUrl,
      webhookDomain,
      channelFilter,
      autoPublish,
      defaultCategory,
      authorName,
      authorRole
    });

    let webhookResult: any = null;
    if (saved.syncMode === 'polling') {
      webhookResult = await deleteChannelWebhook();
    } else if (applyWebhook) {
      webhookResult = await registerChannelWebhook(saved.webhookDomain);
    }

    const rawToken = saved.botToken || '';
    const maskedToken =
      rawToken.length > 12
        ? `${rawToken.substring(0, 6)}••••••••${rawToken.substring(rawToken.length - 4)}`
        : rawToken
          ? '••••••••••••'
          : '';

    res.json({
      success: true,
      config: {
        botUsername: saved.botUsername,
        syncMode: saved.syncMode,
        proxyType: saved.proxyType,
        apiBaseUrl: saved.apiBaseUrl,
        webhookDomain: saved.webhookDomain,
        channelFilter: saved.channelFilter,
        autoPublish: saved.autoPublish,
        defaultCategory: saved.defaultCategory,
        authorName: saved.authorName,
        authorRole: saved.authorRole,
        maxVideoSizeMb: saved.maxVideoSizeMb,
        lastSyncedChannel: saved.lastSyncedChannel,
        isTokenConfigured: Boolean(rawToken),
        maskedToken
      },
      webhookResult
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] POST /admin/channel-sync/config:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка сохранения настроек синхронизации' });
  }
});

router.post('/admin/channel-sync/webhook', requireAdminAuth, async (req, res) => {
  try {
    const { webhookDomain } = req.body || {};
    const result = await registerChannelWebhook(webhookDomain);
    res.json({
      success: result.ok,
      ...result
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] POST /admin/channel-sync/webhook:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка установки webhook' });
  }
});

router.delete('/admin/channel-sync/webhook', requireAdminAuth, async (_req, res) => {
  try {
    const result = await deleteChannelWebhook();
    res.json({
      success: result.ok,
      ...result
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] DELETE /admin/channel-sync/webhook:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка удаления webhook' });
  }
});

router.post('/admin/channel-sync/pull', requireAdminAuth, async (_req, res) => {
  try {
    const result = await pullPendingChannelUpdates();
    if (result.ok && (result.imported > 0 || result.updated > 0)) {
      clearBlogCache();
    }
    res.json({
      success: result.ok,
      ...result
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] POST /admin/channel-sync/pull:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка сбора постов из канала' });
  }
});

// 11. Multi-channel DB Sources CRUD (Source of truth: blog_telegram_channels)
router.get('/admin/channel-sync/channels', requireAdminAuth, async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const channels = await listBlogTelegramChannels();
    res.json({ success: true, channels });
  } catch (err: any) {
    console.error('[Blog Admin Error] GET /admin/channel-sync/channels:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка загрузки списка каналов' });
  }
});

router.post('/admin/channel-sync/channels', requireAdminAuth, async (req, res) => {
  try {
    const { handle, title, defaultCategory, authorName, isActive } = req.body || {};
    if (!handle || typeof handle !== 'string') {
      return res.status(400).json({ success: false, error: 'Укажите @username канала или Telegram ID' });
    }
    const result = await createBlogTelegramChannel({
      handle,
      title: typeof title === 'string' ? title : undefined,
      defaultCategory: typeof defaultCategory === 'string' ? defaultCategory : undefined,
      authorName: typeof authorName === 'string' ? authorName : undefined,
      isActive: isActive !== undefined ? Boolean(isActive) : true
    });
    const channels = await listBlogTelegramChannels();
    res.json({
      success: true,
      channel: result.channel,
      telegramProbe: result.telegramProbe,
      channels
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] POST /admin/channel-sync/channels:', err);
    const status = /уже добавлен|формат|укажите/i.test(String(err?.message || '')) ? 400 : 500;
    res.status(status).json({ success: false, error: err.message || 'Ошибка добавления канала' });
  }
});

router.put('/admin/channel-sync/channels/:id', requireAdminAuth, async (req, res) => {
  try {
    const channelId = String(req.params.id || '').trim();
    if (!channelId) {
      return res.status(400).json({ success: false, error: 'Не указан ID записи канала' });
    }
    const { handle, channel_username, channel_title, default_category, author_name, is_active } = req.body || {};
    const result = await updateBlogTelegramChannel(channelId, {
      handle: typeof handle === 'string' ? handle : undefined,
      channel_username: typeof channel_username === 'string' ? channel_username : undefined,
      channel_title: typeof channel_title === 'string' ? channel_title : undefined,
      default_category: typeof default_category === 'string' ? default_category : undefined,
      author_name: typeof author_name === 'string' ? author_name : undefined,
      is_active: is_active !== undefined ? Boolean(is_active) : undefined
    });
    const channels = await listBlogTelegramChannels();
    res.json({
      success: true,
      channel: result.channel,
      telegramProbe: result.telegramProbe,
      channels
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] PUT /admin/channel-sync/channels/:id:', err);
    const status = /не найден|уже есть|формат|укажите/i.test(String(err?.message || '')) ? 400 : 500;
    res.status(status).json({ success: false, error: err.message || 'Ошибка обновления канала' });
  }
});

router.post('/admin/channel-sync/channels/:id/verify', requireAdminAuth, async (req, res) => {
  try {
    const channelId = String(req.params.id || '').trim();
    if (!channelId) {
      return res.status(400).json({ success: false, error: 'Не указан ID записи канала' });
    }
    const result = await verifyBlogTelegramChannel(channelId);
    const channels = await listBlogTelegramChannels();
    res.json({
      success: result.telegramProbe.ok,
      channel: result.channel,
      telegramProbe: result.telegramProbe,
      channels,
      error: result.telegramProbe.ok ? undefined : result.telegramProbe.error
    });
  } catch (err: any) {
    console.error('[Blog Admin Error] POST /admin/channel-sync/channels/:id/verify:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка проверки канала в Telegram' });
  }
});

router.delete('/admin/channel-sync/channels/:id', requireAdminAuth, async (req, res) => {
  try {
    const channelId = String(req.params.id || '').trim();
    if (!channelId) {
      return res.status(400).json({ success: false, error: 'Не указан ID записи канала' });
    }
    await deleteBlogTelegramChannel(channelId);
    const channels = await listBlogTelegramChannels();
    res.json({ success: true, channels });
  } catch (err: any) {
    console.error('[Blog Admin Error] DELETE /admin/channel-sync/channels/:id:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка удаления канала' });
  }
});

export default router;
