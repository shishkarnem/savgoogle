import crypto from 'crypto';
import { executeProTalkQuery, executeProTalkRun } from '../../db/protalk/client';
import { findExistingGalleryFile, normalizeFileUrl, saveBufferToGallery } from '../../services/galleryStorageService';
import { notifyIndexNow } from '../../services/seo/seoFeeds';
import { DIRECT_OG_IMAGE_URL } from '../../services/seo/seoHelpers';
import {
  PROXY_PRESETS,
  cleanTelegramBaseUrl,
  normalizeTelegramBotToken
} from '../../services/telegram/telegramConfig';
import { getBotConfigAsync, sendTelegramMessage } from '../../services/telegram';
import { matchAndRecordIncomingChannel, recordChannelPostSynced } from './channelSourcesService';

export const CHANNEL_PARSER_BOT_ID = 'blog_channel_parser_bot';
const TELEGRAM_DIRECT_BASE = 'https://api.telegram.org';
const MAX_BOT_API_DOWNLOAD_BYTES = 20 * 1024 * 1024; // 20 MB Telegram Bot API limit

const ALLOWED_SAFE_URL_RE = /^(https?:\/\/|tg:\/\/|\/[^/])/i;

export interface ChannelSyncConfig {
  botToken: string;
  botUsername: string;
  syncMode: 'polling' | 'webhook';
  proxyType: 'dialog_ai' | 'custom_cloudflare' | 'direct';
  apiBaseUrl: string;
  webhookDomain: string;
  webhookSecret: string;
  channelFilter: string;
  autoPublish: boolean;
  defaultCategory: string;
  authorName: string;
  authorRole: string;
  maxVideoSizeMb: number;
  lastSyncedChannel?: {
    id: string;
    username?: string;
    title?: string;
    postUrl?: string;
    syncedAt: string;
  } | null;
}

export interface TgEntity {
  type: string;
  offset: number;
  length: number;
  url?: string;
  language?: string;
  user?: {
    id?: number;
    username?: string;
    first_name?: string;
    last_name?: string;
  };
  custom_emoji_id?: string;
  unix_time?: number;
  date_time_format?: string;
}

export interface TgMediaRenderItem {
  type: 'photo' | 'video';
  url?: string;
  posterUrl?: string;
  postUrl?: string;
  tooLarge?: boolean;
  sizeMb?: number;
  width?: number;
  height?: number;
  duration?: number;
  caption?: string;
}

export interface TgButtonRenderItem {
  text: string;
  url: string;
  isTelegramFallback?: boolean;
}

function clearCachesIfAvailable() {
  if (typeof globalThis !== 'undefined' && typeof (globalThis as any).__savClearBlogCache === 'function') {
    (globalThis as any).__savClearBlogCache();
  }
}

const syncAlertCooldowns = new Map<string, number>();
const SYNC_ALERT_COOLDOWN_MS = 15 * 60 * 1000;

function escapeTelegramAlertHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function notifyAdminChannelSyncAlert(
  level: 'INFO' | 'WARN' | 'ERROR',
  message: string,
  cooldownKey?: string
): Promise<void> {
  try {
    const key = cooldownKey || `${level}:${String(message).slice(0, 60)}`;
    const now = Date.now();
    const lastSent = syncAlertCooldowns.get(key) || 0;
    if (now - lastSent < SYNC_ALERT_COOLDOWN_MS) {
      return;
    }
    syncAlertCooldowns.set(key, now);

    const { botToken, adminChatId, apiBaseUrl } = await getBotConfigAsync();
    if (!botToken || !adminChatId) return;

    const icon = level === 'ERROR' ? '🚨' : level === 'WARN' ? '⚠️' : '✅';
    const title =
      level === 'ERROR'
        ? 'Ошибка автопубликации блога из Telegram'
        : level === 'WARN'
          ? 'Предупреждение синхронизации блога'
          : 'Автовосстановление блога из Telegram';

    const text =
      `${icon} <b>${title}</b>\n\n` +
      `${escapeTelegramAlertHtml(String(message || '').slice(0, 1200))}\n\n` +
      `🕒 <i>${new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })} МСК</i>`;

    await sendTelegramMessage({
      chatId: adminChatId,
      botToken,
      apiBaseUrl,
      text,
      parseMode: 'HTML'
    }).catch(() => {});
  } catch {
    // Never throw from alert sender
  }
}

export async function writeChannelSyncLog(
  level: 'INFO' | 'WARN' | 'ERROR',
  message: string,
  options?: { notifyAdmin?: boolean; cooldownKey?: string }
): Promise<void> {
  const cleanMsg = String(message || '').slice(0, 1800);
  if (level === 'ERROR') {
    console.error(`[ChannelBlogSync] ${cleanMsg}`);
  } else if (level === 'WARN') {
    console.warn(`[ChannelBlogSync] ${cleanMsg}`);
  } else {
    console.log(`[ChannelBlogSync] ${cleanMsg}`);
  }

  try {
    const id = `log_ch_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await executeProTalkRun(
      `INSERT INTO system_logs (id, level, source, message, created_at) VALUES ($1, $2, 'CHANNEL_BLOG_SYNC', $3, CURRENT_TIMESTAMP)`,
      [id, level, cleanMsg]
    );
  } catch {
    // Do not break sync pipeline if log insertion fails
  }

  const shouldNotify = options?.notifyAdmin !== undefined ? options.notifyAdmin : level === 'ERROR' || level === 'WARN';
  if (shouldNotify) {
    void notifyAdminChannelSyncAlert(level, cleanMsg, options?.cooldownKey);
  }
}

export async function getChannelSyncLogs(limit = 25): Promise<any[]> {
  const rows = await executeProTalkQuery<any>(
    `SELECT id, level, source, message, created_at
     FROM system_logs
     WHERE source = 'CHANNEL_BLOG_SYNC'
     ORDER BY created_at DESC
     LIMIT $1`,
    [Math.max(1, Math.min(100, limit))]
  ).catch(() => []);
  return rows || [];
}

export function normalizeWebhookDomain(rawDomain?: string | null): string {
  const trimmed = String(rawDomain || '').trim().replace(/\/+$/, '');
  if (!trimmed) return 'https://savbot.ru';
  let withProto = trimmed;
  if (!/^https?:\/\//i.test(withProto)) {
    withProto = `https://${withProto}`;
  }
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'https://savbot.ru';
    }
    return `${parsed.protocol}//${parsed.host}`.replace(/\/+$/, '');
  } catch {
    return 'https://savbot.ru';
  }
}

export function isSafePublicUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (!ALLOWED_SAFE_URL_RE.test(trimmed)) return '';
  return trimmed;
}

function slugifyRussian(text: string): string {
  const ruMap: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh',
    з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
    п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
    ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya'
  };
  const latin = text
    .toLowerCase()
    .split('')
    .map((c) => (ruMap[c] !== undefined ? ruMap[c] : c))
    .join('');

  return (
    latin
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80)
      .replace(/-+$/g, '') || `post-${Date.now()}`
  );
}

async function ensureUniqueBlogSlug(desiredSlug: string, excludeId?: string): Promise<string> {
  const baseSlug = slugifyRussian(desiredSlug);
  const existing = excludeId
    ? await executeProTalkQuery(`SELECT id FROM blog_articles WHERE slug = $1 AND id != $2 LIMIT 1`, [
        baseSlug,
        excludeId
      ])
    : await executeProTalkQuery(`SELECT id FROM blog_articles WHERE slug = $1 LIMIT 1`, [baseSlug]);

  if (!existing || existing.length === 0) return baseSlug;
  const suffix = Math.random().toString(36).substring(2, 6);
  return `${baseSlug}-${suffix}`;
}

export async function getChannelSyncConfig(ensureSecretPersisted = true): Promise<ChannelSyncConfig> {
  const rows = await executeProTalkQuery<any>(
    `SELECT * FROM telegram_bot_config WHERE id = $1 LIMIT 1`,
    [CHANNEL_PARSER_BOT_ID]
  ).catch(() => []);

  const row = rows?.[0] || null;
  let parsed: Record<string, any> = {};
  if (row?.config_json) {
    try {
      parsed = typeof row.config_json === 'string' ? JSON.parse(row.config_json) : row.config_json;
    } catch {
      parsed = {};
    }
  }

  let webhookSecret = typeof parsed.webhookSecret === 'string' ? parsed.webhookSecret.trim() : '';
  const botToken = normalizeTelegramBotToken(
    row?.bot_token || parsed.botToken || process.env.TELEGRAM_BLOG_PARSER_TOKEN || ''
  );

  if (!webhookSecret && ensureSecretPersisted && row) {
    webhookSecret = crypto.randomBytes(24).toString('hex');
    const updatedJson = { ...parsed, webhookSecret };
    await executeProTalkRun(
      `UPDATE telegram_bot_config SET config_json = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [JSON.stringify(updatedJson), CHANNEL_PARSER_BOT_ID]
    ).catch(() => {});
  }

  return {
    botToken,
    botUsername: String(row?.bot_username || parsed.botUsername || '@SAVparserBot').trim(),
    syncMode: parsed.syncMode === 'webhook' ? 'webhook' : 'polling',
    proxyType: (row?.proxy_type || parsed.proxyType || 'dialog_ai') as ChannelSyncConfig['proxyType'],
    apiBaseUrl: cleanTelegramBaseUrl(row?.api_base_url || parsed.apiBaseUrl || PROXY_PRESETS.dialog_ai),
    webhookDomain: normalizeWebhookDomain(parsed.webhookDomain || 'https://savbot.ru'),
    webhookSecret,
    channelFilter: typeof parsed.channelFilter === 'string' ? parsed.channelFilter.trim() : '',
    autoPublish: parsed.autoPublish !== undefined ? Boolean(parsed.autoPublish) : true,
    defaultCategory: String(parsed.defaultCategory || 'новости и кейсы').trim(),
    authorName: String(parsed.authorName || 'SAV AI Канал').trim(),
    authorRole: String(parsed.authorRole || 'Telegram-канал').trim(),
    maxVideoSizeMb: Number(parsed.maxVideoSizeMb) > 0 ? Number(parsed.maxVideoSizeMb) : 20,
    lastSyncedChannel: parsed.lastSyncedChannel || null
  };
}

export async function saveChannelSyncConfig(input: {
  botToken?: string;
  botUsername?: string;
  syncMode?: 'polling' | 'webhook';
  proxyType?: ChannelSyncConfig['proxyType'];
  apiBaseUrl?: string;
  webhookDomain?: string;
  channelFilter?: string;
  autoPublish?: boolean;
  defaultCategory?: string;
  authorName?: string;
  authorRole?: string;
  lastSyncedChannel?: ChannelSyncConfig['lastSyncedChannel'];
}): Promise<ChannelSyncConfig> {
  const current = await getChannelSyncConfig(false);

  const incomingToken = typeof input.botToken === 'string' ? normalizeTelegramBotToken(input.botToken) : '';
  const hasNewToken = Boolean(incomingToken) && !incomingToken.includes('•');
  const finalToken = hasNewToken ? incomingToken : current.botToken;

  const resolvedSyncMode: 'polling' | 'webhook' =
    input.syncMode === 'webhook' || input.syncMode === 'polling'
      ? input.syncMode
      : current.syncMode || 'polling';

  const resolvedProxyType = input.proxyType || current.proxyType || 'dialog_ai';
  let resolvedApiBase = cleanTelegramBaseUrl(input.apiBaseUrl || current.apiBaseUrl || PROXY_PRESETS.dialog_ai);
  if (resolvedProxyType === 'dialog_ai') {
    resolvedApiBase = PROXY_PRESETS.dialog_ai;
  } else if (resolvedProxyType === 'direct') {
    resolvedApiBase = TELEGRAM_DIRECT_BASE;
  }

  const webhookSecret = current.webhookSecret || crypto.randomBytes(24).toString('hex');
  const webhookDomain = normalizeWebhookDomain(
    input.webhookDomain !== undefined ? input.webhookDomain : current.webhookDomain
  );
  const botUsername = String(
    input.botUsername !== undefined ? input.botUsername : current.botUsername || '@SAVparserBot'
  ).trim();

  const configJsonObj = {
    syncMode: resolvedSyncMode,
    webhookDomain,
    webhookSecret,
    channelFilter:
      input.channelFilter !== undefined ? String(input.channelFilter).trim() : current.channelFilter,
    autoPublish: input.autoPublish !== undefined ? Boolean(input.autoPublish) : current.autoPublish,
    defaultCategory:
      input.defaultCategory !== undefined && String(input.defaultCategory).trim()
        ? String(input.defaultCategory).trim()
        : current.defaultCategory,
    authorName:
      input.authorName !== undefined && String(input.authorName).trim()
        ? String(input.authorName).trim()
        : current.authorName,
    authorRole:
      input.authorRole !== undefined && String(input.authorRole).trim()
        ? String(input.authorRole).trim()
        : current.authorRole,
    maxVideoSizeMb: current.maxVideoSizeMb || 20,
    lastSyncedChannel:
      input.lastSyncedChannel !== undefined ? input.lastSyncedChannel : current.lastSyncedChannel
  };

  await executeProTalkRun(
    `INSERT INTO telegram_bot_config (
       id, bot_name, bot_token, bot_username, proxy_type, api_base_url, admin_chat_id, description, config_json, is_active, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1, CURRENT_TIMESTAMP)
     ON CONFLICT (id) DO UPDATE SET
       bot_name = EXCLUDED.bot_name,
       bot_token = EXCLUDED.bot_token,
       bot_username = EXCLUDED.bot_username,
       proxy_type = EXCLUDED.proxy_type,
       api_base_url = EXCLUDED.api_base_url,
       description = EXCLUDED.description,
       config_json = EXCLUDED.config_json,
       is_active = 1,
       updated_at = CURRENT_TIMESTAMP`,
    [
      CHANNEL_PARSER_BOT_ID,
      botUsername,
      finalToken,
      botUsername,
      resolvedProxyType,
      resolvedApiBase,
      '169262990',
      'Бот-парсер Telegram-канала для автопубликации постов в блог SAV AI',
      JSON.stringify(configJsonObj)
    ]
  );

  return getChannelSyncConfig(false);
}

export function verifyWebhookSecretToken(headerToken: string | undefined, expectedSecret: string): boolean {
  if (!expectedSecret) return true;
  if (!headerToken) return false;
  const a = Buffer.from(headerToken, 'utf8');
  const b = Buffer.from(expectedSecret, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function callTelegramApi(
  cfg: ChannelSyncConfig,
  method: string,
  payload?: Record<string, any>,
  timeoutMs = 12000
): Promise<{ ok: boolean; result?: any; description?: string; errorCode?: number }> {
  if (!cfg.botToken) {
    return { ok: false, description: 'Bot token is not configured in database' };
  }

  const primary = cleanTelegramBaseUrl(cfg.apiBaseUrl);
  const secondary = primary.includes('dialog.ai') ? TELEGRAM_DIRECT_BASE : PROXY_PRESETS.dialog_ai;
  const bases = primary === secondary ? [primary] : [primary, secondary];

  let lastErr = 'Telegram API request failed';
  for (const base of bases) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}/bot${cfg.botToken}/${method}`, {
        method: payload ? 'POST' : 'GET',
        headers: payload ? { 'Content-Type': 'application/json' } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
        signal: controller.signal
      });
      clearTimeout(timer);
      const data: any = await res.json().catch(() => null);
      if (data && typeof data.ok === 'boolean') {
        if (data.ok) {
          return { ok: true, result: data.result };
        }
        // Telegram returned an explicit API error (e.g. file is too big, bad token) - do not retry unless proxy gateway error
        return {
          ok: false,
          description: data.description || `HTTP ${res.status}`,
          errorCode: data.error_code
        };
      }
      lastErr = `HTTP ${res.status}`;
    } catch (err: any) {
      clearTimeout(timer);
      lastErr = err?.message || 'Network timeout';
    }
  }
  return { ok: false, description: lastErr };
}

export async function getChannelWebhookStatus() {
  const cfg = await getChannelSyncConfig(true);
  const [meRes, hookRes] = await Promise.all([
    callTelegramApi(cfg, 'getMe'),
    callTelegramApi(cfg, 'getWebhookInfo')
  ]);
  return {
    config: cfg,
    botInfo: meRes.ok ? meRes.result : null,
    botError: meRes.ok ? null : meRes.description,
    webhookInfo: hookRes.ok ? hookRes.result : null,
    webhookError: hookRes.ok ? null : hookRes.description
  };
}

export async function registerChannelWebhook(overrideDomain?: string) {
  const savedCfg = await saveChannelSyncConfig({
    syncMode: 'webhook',
    ...(overrideDomain ? { webhookDomain: overrideDomain } : {})
  });

  const webhookUrl = `${savedCfg.webhookDomain}/api/v1/telegram/channel-webhook`;
  const res = await callTelegramApi(savedCfg, 'setWebhook', {
    url: webhookUrl,
    secret_token: savedCfg.webhookSecret,
    allowed_updates: ['channel_post', 'edited_channel_post'],
    drop_pending_updates: false
  });

  const hookRes = await callTelegramApi(savedCfg, 'getWebhookInfo');
  return {
    ok: res.ok,
    webhookUrl,
    error: res.ok ? null : res.description,
    webhookInfo: hookRes.ok ? hookRes.result : null
  };
}

export async function deleteChannelWebhook() {
  const cfg = await saveChannelSyncConfig({ syncMode: 'polling' });
  const res = await callTelegramApi(cfg, 'deleteWebhook', { drop_pending_updates: false });
  const hookRes = await callTelegramApi(cfg, 'getWebhookInfo');
  return {
    ok: res.ok,
    error: res.ok ? null : res.description,
    webhookInfo: hookRes.ok ? hookRes.result : null
  };
}

const CHANNEL_POLL_LOCK_ID = 'lock_channel_sync_poll';
const CHANNEL_POLL_LOCK_TTL_SECONDS = 45;

async function isChannelPollLockActive(): Promise<boolean> {
  const rows = await executeProTalkQuery<any>(
    `SELECT id FROM site_text
     WHERE id = $1
       AND COALESCE(ru, '') != ''
       AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '45 seconds'
     LIMIT 1`,
    [CHANNEL_POLL_LOCK_ID]
  ).catch(() => []);
  return Boolean(rows && rows.length > 0);
}

async function acquireChannelPollLock(holderToken: string): Promise<boolean> {
  try {
    await executeProTalkRun(
      `INSERT INTO site_text (id, key, ru, olbanian, updated_at)
       VALUES ($1, $1, '', '', '1970-01-01T00:00:00Z')
       ON CONFLICT (id) DO NOTHING`,
      [CHANNEL_POLL_LOCK_ID]
    );
    const claimed = await executeProTalkQuery<any>(
      `UPDATE site_text
       SET ru = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
         AND (COALESCE(ru, '') = '' OR updated_at < CURRENT_TIMESTAMP - INTERVAL '${CHANNEL_POLL_LOCK_TTL_SECONDS} seconds')
       RETURNING id`,
      [holderToken, CHANNEL_POLL_LOCK_ID]
    );
    return Boolean(claimed && claimed.length > 0);
  } catch (err: any) {
    console.warn('[ChannelBlogSync] Poll lock acquire note:', err?.message || err);
    return true;
  }
}

async function releaseChannelPollLock(holderToken: string): Promise<void> {
  await executeProTalkRun(
    `UPDATE site_text
     SET ru = '', updated_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND ru = $2`,
    [CHANNEL_POLL_LOCK_ID, holderToken]
  ).catch(() => {});
}

export async function ensureChannelWebhookInBackground() {
  try {
    if (await isChannelPollLockActive()) return;
    const cfg = await getChannelSyncConfig(true);
    if (!cfg.botToken) return;
    const hookInfo = await callTelegramApi(cfg, 'getWebhookInfo');
    if (!hookInfo.ok) return;

    if (cfg.syncMode === 'polling') {
      if (hookInfo.result?.url) {
        const delRes = await callTelegramApi(cfg, 'deleteWebhook', { drop_pending_updates: false });
        if (delRes.ok) {
          await writeChannelSyncLog(
            'INFO',
            `Переключено на стабильный опрос getUpdates через ${cfg.apiBaseUrl}; прямой Webhook (${hookInfo.result.url}) снят без потери обновлений`,
            { notifyAdmin: false }
          );
        }
      }
      return;
    }

    if (cfg.webhookDomain && !hookInfo.result?.url) {
      if (await isChannelPollLockActive()) return;
      const targetUrl = `${cfg.webhookDomain}/api/v1/telegram/channel-webhook`;
      const setRes = await callTelegramApi(cfg, 'setWebhook', {
        url: targetUrl,
        secret_token: cfg.webhookSecret,
        allowed_updates: ['channel_post', 'edited_channel_post'],
        drop_pending_updates: false
      });
      if (setRes.ok) {
        console.log(`[ChannelBlogSync] Webhook automatically registered: ${targetUrl}`);
      }
    }
  } catch (err: any) {
    console.warn('[ChannelBlogSync] Webhook auto-check note:', err?.message || err);
  }
}

function wrapWithWhitespacePreserved(text: string, prefix: string, suffix: string): string {
  if (!text) return '';
  if (text.includes('\n')) {
    return text
      .split('\n')
      .map((line) => (line.trim() ? wrapWithWhitespacePreserved(line, prefix, suffix) : line))
      .join('\n');
  }
  const leading = text.match(/^\s*/)?.[0] || '';
  const trailing = text.match(/\s*$/)?.[0] || '';
  const core = text.slice(leading.length, text.length - trailing.length);
  if (!core) return text;
  return `${leading}${prefix}${core}${suffix}${trailing}`;
}

export function preserveTelegramLineBreaks(md: string): string {
  if (!md) return '';
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inFence = false;
  const isBlockStart = (line: string) => {
    const t = line.trim();
    return (
      !t ||
      t.startsWith('```') ||
      /^#{1,6}\s/.test(t) ||
      /^---+$/.test(t) ||
      /^[-*+]\s/.test(t) ||
      /^\d+\.\s/.test(t) ||
      /^\|.*\|$/.test(t)
    );
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }

    const nextLine = i < lines.length - 1 ? lines[i + 1] : '';
    const nextTrimmed = nextLine.trim();
    const isQuoteLine = trimmed.startsWith('>');
    const nextIsQuoteLine = nextTrimmed.startsWith('>');

    if (
      trimmed &&
      nextTrimmed &&
      !line.endsWith('  ') &&
      (isQuoteLine && nextIsQuoteLine
        ? trimmed !== '>' && nextTrimmed !== '>'
        : !isBlockStart(line) && !isBlockStart(nextLine))
    ) {
      out.push(`${line}  `);
    } else {
      out.push(line);
    }
  }
  return out.join('\n');
}

export function telegramEntitiesToMarkdown(rawText: string, entities?: TgEntity[]): string {
  const text = String(rawText || '');
  if (!text) return '';
  if (!Array.isArray(entities) || entities.length === 0) {
    return preserveTelegramLineBreaks(text.replace(/\n{3,}/g, '\n\n').trim());
  }

  const valid = entities
    .filter(
      (e) =>
        e &&
        typeof e.offset === 'number' &&
        typeof e.length === 'number' &&
        e.length > 0 &&
        e.offset >= 0 &&
        e.offset < text.length
    )
    .map((e) => ({
      ...e,
      end: Math.min(text.length, e.offset + e.length)
    }))
    .sort((a, b) => a.offset - b.offset || b.end - a.end);

  function renderRange(start: number, end: number, pool: typeof valid): string {
    let out = '';
    let cursor = start;

    for (let i = 0; i < pool.length; i++) {
      const ent = pool[i];
      if (ent.offset < cursor || ent.offset >= end) continue;
      const entEnd = Math.min(end, ent.end);
      if (entEnd <= ent.offset) continue;

      if (ent.offset > cursor) {
        out += text.slice(cursor, ent.offset);
      }

      const nested = pool.filter((other, idx) => idx !== i && other.offset >= ent.offset && other.end <= entEnd);
      const inner = renderRange(ent.offset, entEnd, nested);
      const rawSlice = text.slice(ent.offset, entEnd);

      switch (ent.type) {
        case 'bold':
          out += wrapWithWhitespacePreserved(inner, '**', '**');
          break;
        case 'italic':
          out += wrapWithWhitespacePreserved(inner, '*', '*');
          break;
        case 'strikethrough':
          out += wrapWithWhitespacePreserved(inner, '~~', '~~');
          break;
        case 'code': {
          const cleanCode = rawSlice.replace(/`/g, '');
          out += cleanCode.includes('\n')
            ? wrapWithWhitespacePreserved(cleanCode, '`', '`')
            : `\`${cleanCode}\``;
          break;
        }
        case 'pre': {
          const lang = (ent.language || '').replace(/[^a-zA-Z0-9_-]/g, '');
          out += `\n\n\`\`\`${lang}\n${rawSlice}\n\`\`\`\n\n`;
          break;
        }
        case 'text_link': {
          const safeUrl = isSafePublicUrl(ent.url);
          out += safeUrl ? `[${inner}](${safeUrl})` : inner;
          break;
        }
        case 'url': {
          const candidate = /^https?:\/\//i.test(rawSlice.trim()) ? rawSlice.trim() : `https://${rawSlice.trim()}`;
          const safeUrl = isSafePublicUrl(candidate);
          out += safeUrl ? `[${rawSlice}](${safeUrl})` : rawSlice;
          break;
        }
        case 'email': {
          const mail = rawSlice.trim();
          out += mail ? `[${mail}](mailto:${mail})` : rawSlice;
          break;
        }
        case 'phone_number': {
          const tel = rawSlice.trim().replace(/[^\d+]/g, '');
          out += tel ? `[${rawSlice.trim()}](tel:${tel})` : rawSlice;
          break;
        }
        case 'mention': {
          const handle = rawSlice.trim().replace(/^@/, '');
          out += handle ? `[${rawSlice}](https://t.me/${encodeURIComponent(handle)})` : rawSlice;
          break;
        }
        case 'text_mention': {
          const username = ent.user?.username ? String(ent.user.username).replace(/^@/, '') : '';
          out += username ? `[${inner}](https://t.me/${encodeURIComponent(username)})` : inner;
          break;
        }
        case 'underline':
        case 'spoiler':
        case 'date_time':
        case 'custom_emoji':
        case 'hashtag':
        case 'cashtag':
        case 'bot_command':
          out += inner;
          break;
        case 'blockquote': {
          const quoteLines = preserveTelegramLineBreaks(inner.trim()).split('\n');
          const quoted = quoteLines
            .map((line) => (line.trim() ? `> ${line}` : '>'))
            .join('\n');
          out += `\n\n${quoted}\n\n`;
          break;
        }
        case 'expandable_blockquote': {
          const cleanedInner = preserveTelegramLineBreaks(inner.trim());
          if (cleanedInner) {
            out += `\n\n\`\`\`tg-collapse\n${JSON.stringify({ markdown: cleanedInner })}\n\`\`\`\n\n`;
          }
          break;
        }
        default:
          out += inner;
          break;
      }

      cursor = entEnd;
    }

    if (cursor < end) {
      out += text.slice(cursor, end);
    }
    return out;
  }

  return preserveTelegramLineBreaks(renderRange(0, text.length, valid).replace(/\n{3,}/g, '\n\n').trim());
}

export function richTextToPlain(rt: any): string {
  if (rt === null || rt === undefined) return '';
  if (typeof rt === 'string') return rt;
  if (Array.isArray(rt)) return rt.map((item) => richTextToPlain(item)).join('');
  if (typeof rt !== 'object') return String(rt);

  if (rt.type === 'custom_emoji') {
    return String(rt.alternative_text || '');
  }
  if (rt.type === 'mathematical_expression') {
    return String(rt.expression || '');
  }
  if (rt.type === 'button' && rt.button) {
    return richTextToPlain(rt.button.text);
  }
  if (rt.text !== undefined) {
    return richTextToPlain(rt.text);
  }
  if (rt.type === 'date_time' && typeof rt.unix_time === 'number') {
    return new Date(rt.unix_time * 1000).toLocaleString('ru-RU');
  }
  return '';
}

export function richTextToMarkdown(rt: any): string {
  if (rt === null || rt === undefined) return '';
  if (typeof rt === 'string') return rt;
  if (Array.isArray(rt)) {
    return rt.map((item) => richTextToMarkdown(item)).join('');
  }
  if (typeof rt !== 'object') return String(rt);

  const type = String(rt.type || '');
  const inner = rt.text !== undefined ? richTextToMarkdown(rt.text) : '';
  const plain = richTextToPlain(rt.text);

  switch (type) {
    case 'bold':
    case 'marked':
      return wrapWithWhitespacePreserved(inner, '**', '**');
    case 'italic':
      return wrapWithWhitespacePreserved(inner, '*', '*');
    case 'strikethrough':
      return wrapWithWhitespacePreserved(inner, '~~', '~~');
    case 'code': {
      const cleanPlain = plain.replace(/`/g, '');
      return cleanPlain.includes('\n')
        ? wrapWithWhitespacePreserved(cleanPlain, '`', '`')
        : `\`${cleanPlain}\``;
    }
    case 'mathematical_expression':
      return rt.expression ? `\`${String(rt.expression).replace(/`/g, '')}\`` : '';
    case 'custom_emoji':
      return String(rt.alternative_text || '');
    case 'url': {
      const candidate = /^https?:\/\/|^tg:\/\//i.test(String(rt.url || '').trim())
        ? String(rt.url).trim()
        : `https://${String(rt.url || '').trim()}`;
      const safe = isSafePublicUrl(candidate);
      const label = inner || String(rt.url || '');
      return safe ? `[${label}](${safe})` : label;
    }
    case 'email_address': {
      const email = String(rt.email_address || plain || '').trim();
      return email ? `[${inner || email}](mailto:${email})` : inner;
    }
    case 'phone_number': {
      const tel = String(rt.phone_number || plain || '').trim().replace(/[^\d+]/g, '');
      return tel ? `[${inner || rt.phone_number}](tel:${tel})` : inner;
    }
    case 'mention': {
      const handle = String(rt.username || plain || '').trim().replace(/^@/, '');
      return handle ? `[${inner || `@${handle}`}](https://t.me/${encodeURIComponent(handle)})` : inner;
    }
    case 'text_mention': {
      const handle = rt.user?.username ? String(rt.user.username).replace(/^@/, '') : '';
      return handle ? `[${inner}](https://t.me/${encodeURIComponent(handle)})` : inner;
    }
    case 'button': {
      const btn = rt.button;
      if (!btn) return '';
      const btnLabel = richTextToPlain(btn.text).trim();
      if (!btnLabel) return '';
      if (btn.disabled) return btnLabel;
      const safe = isSafePublicUrl(btn.url || btn.web_app?.url || '');
      return safe ? `[${btnLabel}](${safe})` : btnLabel;
    }
    case 'date_time': {
      if (inner) return inner;
      if (typeof rt.unix_time === 'number') {
        return new Date(rt.unix_time * 1000).toLocaleString('ru-RU');
      }
      return '';
    }
    case 'anchor':
      return '';
    case 'underline':
    case 'spoiler':
    case 'subscript':
    case 'superscript':
    case 'hashtag':
    case 'cashtag':
    case 'bot_command':
    case 'bank_card_number':
    case 'ton_address':
    case 'anchor_link':
    case 'reference':
    case 'reference_link':
    default:
      return inner || richTextToPlain(rt);
  }
}

function escapeMarkdownTableCell(val: string): string {
  return String(val || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n+/g, ' ')
    .replace(/\|/g, '\\|')
    .trim();
}

function formatRomanNumeral(num: number, upper: boolean): string {
  const table: Array<[number, string]> = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'],
    [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
  ];
  let n = Math.max(1, Math.min(3999, Math.floor(num)));
  let res = '';
  for (const [v, s] of table) {
    while (n >= v) {
      res += s;
      n -= v;
    }
  }
  return upper ? res.toUpperCase() : res;
}

function stripMarkdownForTitle(line: string): string {
  return line
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/, '')
    .replace(/^>\s+/, '')
    .replace(/(\*\*|__|\*|_|~~|`)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractTitleAndBody(
  markdownText: string,
  rawText: string,
  fallbackTitle: string
): { title: string; bodyMarkdown: string; excerpt: string } {
  const rawLines = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .split('\n');
  const firstNonEmptyRawIdx = rawLines.findIndex((l) => l.trim().length > 0);

  if (firstNonEmptyRawIdx === -1 || !markdownText.trim()) {
    return {
      title: fallbackTitle,
      bodyMarkdown: '',
      excerpt: fallbackTitle
    };
  }

  const firstRawLine = rawLines[firstNonEmptyRawIdx].trim();
  const cleanFirstLine = stripMarkdownForTitle(firstRawLine);

  let title = cleanFirstLine || fallbackTitle;
  let keepFullInBody = false;

  if (title.length > 150) {
    const sentenceMatch = title.match(/^(.{25,140}?[.!?])(?:\s|$)/);
    if (sentenceMatch) {
      title = sentenceMatch[1].trim();
    } else {
      const cut = title.slice(0, 120);
      const lastSpace = cut.lastIndexOf(' ');
      title = `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}...`;
    }
    keepFullInBody = true;
  }

  let bodyMarkdown = '';
  if (keepFullInBody) {
    bodyMarkdown = markdownText.trim();
  } else {
    const mdLines = markdownText.replace(/\r\n/g, '\n').split('\n');
    const firstNonEmptyMdIdx = mdLines.findIndex((l) => l.trim().length > 0);
    if (firstNonEmptyMdIdx !== -1) {
      const firstMdLine = mdLines[firstNonEmptyMdIdx].trim();
      const firstMdStripped = stripMarkdownForTitle(firstMdLine);
      if (firstMdLine.startsWith('```') || firstMdLine.startsWith('![') || !firstMdStripped) {
        bodyMarkdown = markdownText.trim();
      } else {
        const rest = mdLines.slice(firstNonEmptyMdIdx + 1).join('\n').trim();
        bodyMarkdown = rest || firstMdLine;
      }
    } else {
      bodyMarkdown = markdownText.trim();
    }
  }

  const cleanBodyText = stripMarkdownForTitle(
    bodyMarkdown
      .replace(/```tg-collapse\s*\n([\s\S]*?)\n```/g, (_m, jsonStr) => {
        try {
          return JSON.parse(jsonStr)?.markdown || '';
        } catch {
          return '';
        }
      })
      .replace(/\n+/g, ' ')
  );
  const excerptSource = cleanBodyText && cleanBodyText !== title ? cleanBodyText : title;
  const excerpt = excerptSource.length > 180 ? `${excerptSource.slice(0, 177).trim()}...` : excerptSource;

  return { title, bodyMarkdown, excerpt };
}

function buildTelegramPostUrl(chat: any, messageId: number | string): string {
  if (!chat || !messageId) return '';
  if (chat.username) {
    return `https://t.me/${String(chat.username).replace(/^@/, '')}/${messageId}`;
  }
  const chatIdStr = String(chat.id || '');
  if (chatIdStr.startsWith('-100')) {
    return `https://t.me/c/${chatIdStr.slice(4)}/${messageId}`;
  }
  return '';
}

async function downloadTelegramFileToGallery(
  cfg: ChannelSyncConfig,
  fileId: string,
  preferredFilename: string,
  mimeType: string,
  folderId: number,
  description: string,
  dedupeMeta?: { fileUniqueId?: string; expectedSize?: number }
): Promise<{ ok: boolean; url?: string; tooLarge?: boolean; error?: string }> {
  const tgUidTag = dedupeMeta?.fileUniqueId ? `[tg_uid:${String(dedupeMeta.fileUniqueId).trim()}]` : undefined;
  const expectedSize = dedupeMeta?.expectedSize && dedupeMeta.expectedSize > 0 ? Number(dedupeMeta.expectedSize) : undefined;

  // 1. Pre-download deduplication check before touching Telegram Bot API getFile/download
  const preExisting = await findExistingGalleryFile({
    tgUidTag,
    filename: preferredFilename,
    mimeType,
    sizeBytes: expectedSize,
    allowNameSizeFallback: Boolean(expectedSize)
  });
  if (preExisting?.id) {
    const existingUrl = normalizeFileUrl(preExisting.url || preExisting.original_url || '');
    if (existingUrl) {
      return { ok: true, url: existingUrl };
    }
  }

  const fileRes = await callTelegramApi(cfg, `getFile?file_id=${encodeURIComponent(fileId)}`, undefined, 15000);
  if (!fileRes.ok || !fileRes.result?.file_path) {
    const desc = String(fileRes.description || '');
    if (/too big/i.test(desc)) {
      await writeChannelSyncLog('WARN', `Файл ${preferredFilename} превышает лимит Bot API 20 МБ (${desc})`);
      return { ok: false, tooLarge: true, error: desc };
    }
    await writeChannelSyncLog('WARN', `Ошибка Telegram getFile для ${preferredFilename}: ${desc || 'нет file_path'}`);
    return { ok: false, error: desc || 'Failed to get Telegram file_path' };
  }

  const resolvedUniqueId = String(fileRes.result.file_unique_id || dedupeMeta?.fileUniqueId || '').trim();
  const resolvedTgUidTag = resolvedUniqueId ? `[tg_uid:${resolvedUniqueId}]` : tgUidTag;
  const resolvedSize = Number(fileRes.result.file_size || expectedSize || 0) || undefined;
  const filePath = String(fileRes.result.file_path).replace(/^\/+/, '');
  const extFromPath = filePath.includes('.') ? `.${filePath.split('.').pop()?.split('?')[0]}` : '';
  const finalFilename = preferredFilename.includes('.')
    ? preferredFilename
    : `${preferredFilename}${extFromPath || '.bin'}`;

  // Re-check using file_unique_id & file_size returned by Telegram getFile before downloading bytes
  const postGetFileExisting = await findExistingGalleryFile({
    tgUidTag: resolvedTgUidTag,
    filename: finalFilename,
    mimeType,
    sizeBytes: resolvedSize,
    allowNameSizeFallback: Boolean(resolvedSize)
  });
  if (postGetFileExisting?.id) {
    const existingUrl = normalizeFileUrl(postGetFileExisting.url || postGetFileExisting.original_url || '');
    if (existingUrl) {
      return { ok: true, url: existingUrl };
    }
  }

  const primaryBase = cleanTelegramBaseUrl(cfg.apiBaseUrl);
  const secondaryBase = primaryBase.includes('dialog.ai') ? TELEGRAM_DIRECT_BASE : PROXY_PRESETS.dialog_ai;
  const bases = primaryBase === secondaryBase ? [primaryBase] : [primaryBase, secondaryBase];

  let fileBuffer: Buffer | null = null;
  let lastError = 'Download failed';

  for (const base of bases) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const dlRes = await fetch(`${base}/file/bot${cfg.botToken}/${filePath}`, {
        signal: controller.signal
      });
      clearTimeout(timer);
      if (dlRes.ok) {
        const arrBuf = await dlRes.arrayBuffer();
        const buf = Buffer.from(arrBuf);
        if (buf.length > 0) {
          fileBuffer = buf;
          break;
        }
      } else {
        lastError = `HTTP ${dlRes.status}`;
      }
    } catch (err: any) {
      clearTimeout(timer);
      lastError = err?.message || 'Timeout';
    }
  }

  if (!fileBuffer) {
    await writeChannelSyncLog('WARN', `Не удалось скачать файл ${preferredFilename} из Telegram: ${lastError}`);
    return { ok: false, error: lastError };
  }

  const taggedDescription = resolvedTgUidTag
    ? description.includes(resolvedTgUidTag)
      ? description
      : `${description} ${resolvedTgUidTag}`.trim()
    : description;

  const saved = await saveBufferToGallery({
    buffer: fileBuffer,
    filename: finalFilename,
    mimeType,
    folderId,
    baseUrl: cfg.webhookDomain,
    description: taggedDescription,
    dedupeByNameAndSize: true
  });

  const resolvedUrl = saved.directCloudUrl || saved.galleryUrl;
  if (!resolvedUrl) {
    await writeChannelSyncLog('WARN', `Файл ${finalFilename} скачан (${fileBuffer.length} байт), но не сохранился в Галерею ProTalk`);
  }
  return { ok: Boolean(resolvedUrl), url: resolvedUrl };
}

function extractRichButtons(rawButtons: any[], fallbackPostUrl: string): TgButtonRenderItem[] {
  if (!Array.isArray(rawButtons)) return [];
  const mapped: TgButtonRenderItem[] = [];
  for (const btn of rawButtons) {
    if (!btn || btn.disabled) continue;
    const label = richTextToPlain(btn.text).trim();
    if (!label) continue;
    const directUrl = isSafePublicUrl(btn.url || btn.web_app?.url || '');
    if (directUrl) {
      mapped.push({ text: label, url: directUrl });
    } else if (fallbackPostUrl) {
      mapped.push({ text: label, url: fallbackPostUrl, isTelegramFallback: true });
    }
  }
  return mapped;
}

function stripInvisibleWhitespace(value: string): string {
  return String(value || '').replace(/[\s\u200B-\u200D\uFEFF\u00A0]+/g, '');
}

function hasRichBlocksTextContent(blocks: any[]): boolean {
  if (!Array.isArray(blocks) || blocks.length === 0) return false;
  for (const b of blocks) {
    if (!b || typeof b !== 'object') continue;
    const type = String(b.type || '');
    if (
      type === 'paragraph' ||
      type === 'heading' ||
      type === 'pre' ||
      type === 'footer' ||
      type === 'expandable_blockquote' ||
      type === 'pullquote' ||
      type === 'thinking'
    ) {
      if (stripInvisibleWhitespace(richTextToPlain(b.text)).length > 0) return true;
    }
    if (type === 'details' && stripInvisibleWhitespace(richTextToPlain(b.summary)).length > 0) {
      return true;
    }
    if (type === 'mathematical_expression' && stripInvisibleWhitespace(String(b.expression || '')).length > 0) {
      return true;
    }
    if (type === 'table' && Array.isArray(b.cells)) {
      for (const row of b.cells) {
        if (!Array.isArray(row)) continue;
        for (const cell of row) {
          if (stripInvisibleWhitespace(richTextToPlain(cell?.text)).length > 0) return true;
        }
      }
    }
    if (b.caption && stripInvisibleWhitespace(richTextToPlain(b.caption?.text)).length > 0) {
      return true;
    }
    if (Array.isArray(b.blocks) && hasRichBlocksTextContent(b.blocks)) {
      return true;
    }
    if (Array.isArray(b.items)) {
      for (const it of b.items) {
        if (Array.isArray(it?.blocks) && hasRichBlocksTextContent(it.blocks)) {
          return true;
        }
      }
    }
  }
  return false;
}

function collectRichBlockMediaIds(blocks: any[]): string[] {
  if (!Array.isArray(blocks)) return [];
  const ids: string[] = [];
  for (const b of blocks) {
    if (!b || typeof b !== 'object') continue;
    if (b.type === 'photo' && Array.isArray(b.photo) && b.photo.length > 0) {
      ids.push(String(b.photo[b.photo.length - 1]?.file_unique_id || ''));
    } else if (b.type === 'video' && b.video?.file_unique_id) {
      ids.push(String(b.video.file_unique_id));
    } else if (b.type === 'animation' && b.animation?.file_unique_id) {
      ids.push(String(b.animation.file_unique_id));
    } else if (b.type === 'document' && b.document?.file_unique_id) {
      ids.push(String(b.document.file_unique_id));
    } else if (b.type === 'audio' && b.audio?.file_unique_id) {
      ids.push(String(b.audio.file_unique_id));
    } else if (b.type === 'voice_note' && b.voice_note?.file_unique_id) {
      ids.push(String(b.voice_note.file_unique_id));
    }
    if (Array.isArray(b.blocks)) {
      ids.push(...collectRichBlockMediaIds(b.blocks));
    }
    if (Array.isArray(b.items)) {
      for (const it of b.items) {
        if (Array.isArray(it?.blocks)) {
          ids.push(...collectRichBlockMediaIds(it.blocks));
        }
      }
    }
  }
  return ids.filter(Boolean);
}

interface RichRenderContext {
  cfg: ChannelSyncConfig;
  chatId: string;
  messageId: number;
  postUrl: string;
  maxBytes: number;
  skipMediaDownload: boolean;
  collectedMedia: TgMediaRenderItem[];
  collectedPlainLines: string[];
  counter: { n: number };
}

async function resolveVideoOrAnimMedia(
  vid: any,
  ctx: RichRenderContext,
  labelPrefix: string
): Promise<TgMediaRenderItem> {
  const idx = ctx.counter.n++;
  const fileSize = Number(vid?.file_size || 0);
  const sizeMb = fileSize > 0 ? Number((fileSize / (1024 * 1024)).toFixed(1)) : undefined;

  const cleanChatId = ctx.chatId.replace(/[^0-9a-zA-Z]/g, '');
  const downloadFallbackPoster = async (): Promise<string> => {
    const coverPhoto = Array.isArray(vid?.cover) && vid.cover.length > 0 ? vid.cover[vid.cover.length - 1] : null;
    const thumb = coverPhoto || vid?.thumbnail || vid?.thumb;
    if (!ctx.skipMediaDownload && thumb?.file_id) {
      const thumbDl = await downloadTelegramFileToGallery(
        ctx.cfg,
        thumb.file_id,
        `tg_thumb_${cleanChatId}_${ctx.messageId}_${idx}.jpg`,
        'image/jpeg',
        4,
        `${labelPrefix} poster ${ctx.postUrl || ctx.messageId}`,
        { fileUniqueId: thumb.file_unique_id, expectedSize: Number(thumb.file_size || 0) }
      );
      if (thumbDl.ok && thumbDl.url) {
        return thumbDl.url;
      }
    }
    return '';
  };

  if (ctx.skipMediaDownload || !vid?.file_id || fileSize > ctx.maxBytes) {
    const posterUrl = await downloadFallbackPoster();
    return {
      type: 'video',
      tooLarge: fileSize > ctx.maxBytes,
      postUrl: ctx.postUrl,
      posterUrl: posterUrl || undefined,
      sizeMb,
      width: vid?.width,
      height: vid?.height,
      duration: vid?.duration
    };
  }

  const dl = await downloadTelegramFileToGallery(
    ctx.cfg,
    vid.file_id,
    vid.file_name || `tg_video_${cleanChatId}_${ctx.messageId}_${idx}.mp4`,
    vid.mime_type || 'video/mp4',
    5,
    `${labelPrefix} ${ctx.postUrl || ctx.messageId}`,
    { fileUniqueId: vid.file_unique_id, expectedSize: fileSize }
  );
  if (dl.ok && dl.url) {
    return {
      type: 'video',
      tooLarge: false,
      url: dl.url,
      postUrl: ctx.postUrl,
      sizeMb,
      width: vid.width,
      height: vid.height,
      duration: vid.duration
    };
  }
  const posterUrl = await downloadFallbackPoster();
  return {
    type: 'video',
    tooLarge: true,
    postUrl: ctx.postUrl,
    posterUrl: posterUrl || undefined,
    sizeMb,
    width: vid?.width,
    height: vid?.height,
    duration: vid?.duration
  };
}

function formatCaptionSuffix(captionObj: any): string {
  if (!captionObj) return '';
  const txt = richTextToMarkdown(captionObj.text).trim();
  const credit = richTextToMarkdown(captionObj.credit).trim();
  if (txt && credit) return `${txt} — *${credit}*`;
  return txt || (credit ? `*${credit}*` : '');
}

export async function renderRichBlocksToMarkdown(blocks: any[], ctx: RichRenderContext): Promise<string> {
  if (!Array.isArray(blocks) || blocks.length === 0) return '';
  const chunks: string[] = [];

  for (const block of blocks) {
    if (!block || typeof block !== 'object') continue;
    const type = String(block.type || '');

    switch (type) {
      case 'paragraph': {
        const md = preserveTelegramLineBreaks(richTextToMarkdown(block.text).trim());
        const plain = richTextToPlain(block.text).trim();
        if (plain) ctx.collectedPlainLines.push(...plain.split('\n').filter((l) => l.trim()));
        if (md) chunks.push(md);
        break;
      }
      case 'heading': {
        const md = richTextToMarkdown(block.text).trim();
        const plain = richTextToPlain(block.text).trim();
        if (plain) ctx.collectedPlainLines.push(plain);
        if (md) {
          const level = Math.min(6, Math.max(1, Number(block.size || 2)));
          chunks.push(`${'#'.repeat(level)} ${md}`);
        }
        break;
      }
      case 'pre': {
        const code = richTextToPlain(block.text);
        const lang = String(block.language || '').replace(/[^a-zA-Z0-9_-]/g, '');
        if (code) {
          chunks.push(`\`\`\`${lang}\n${code}\n\`\`\``);
        }
        break;
      }
      case 'footer': {
        const md = richTextToMarkdown(block.text).trim();
        const plain = richTextToPlain(block.text).trim();
        if (plain) ctx.collectedPlainLines.push(plain);
        if (md) chunks.push(`*${md}*`);
        break;
      }
      case 'divider': {
        chunks.push('---');
        break;
      }
      case 'mathematical_expression': {
        const expr = String(block.expression || '').trim();
        if (expr) chunks.push(`\`\`\`latex\n${expr}\n\`\`\``);
        break;
      }
      case 'anchor':
        break;
      case 'list': {
        const items: any[] = Array.isArray(block.items) ? block.items : [];
        const lines: string[] = [];
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (!item) continue;
          const itemMd = (await renderRichBlocksToMarkdown(item.blocks || [], ctx)).trim();
          if (!itemMd) continue;

          let marker = '-';
          if (item.has_checkbox) {
            marker = item.is_checked ? '- [x]' : '- [ ]';
          } else if (item.type === '1' || typeof item.value === 'number') {
            const num = typeof item.value === 'number' ? item.value : i + 1;
            marker = `${num}.`;
          } else if (item.type === 'a' || item.type === 'A') {
            const num = typeof item.value === 'number' ? item.value : i + 1;
            const ch = String.fromCharCode(((num - 1) % 26) + (item.type === 'A' ? 65 : 97));
            marker = `**${ch}.**`;
          } else if (item.type === 'i' || item.type === 'I') {
            const num = typeof item.value === 'number' ? item.value : i + 1;
            marker = `**${formatRomanNumeral(num, item.type === 'I')}.**`;
          }

          const itemLines = itemMd.split('\n');
          lines.push(`${marker} ${itemLines[0]}`);
          for (let j = 1; j < itemLines.length; j++) {
            lines.push(`  ${itemLines[j]}`);
          }
        }
        if (lines.length > 0) chunks.push(lines.join('\n'));
        break;
      }
      case 'blockquote': {
        const innerMd = preserveTelegramLineBreaks((await renderRichBlocksToMarkdown(block.blocks || [], ctx)).trim());
        const creditMd = block.credit ? richTextToMarkdown(block.credit).trim() : '';
        if (innerMd) {
          const quoted = innerMd
            .split('\n')
            .map((line) => (line.trim() ? `> ${line}` : '>'))
            .join('\n');
          chunks.push(creditMd ? `${quoted}\n>\n> — *${creditMd}*` : quoted);
        }
        break;
      }
      case 'expandable_blockquote': {
        // Bot API 10.5 uses `blocks`; Bot API 10.3–10.4 used `text`
        const rawInnerMd = Array.isArray(block.blocks)
          ? (await renderRichBlocksToMarkdown(block.blocks, ctx)).trim()
          : richTextToMarkdown(block.text).trim();
        const innerMd = preserveTelegramLineBreaks(rawInnerMd);
        const creditMd = block.credit ? richTextToPlain(block.credit).trim() : '';
        if (innerMd) {
          if (!ctx.collectedPlainLines.length && block.text) {
            const plain = richTextToPlain(block.text).trim();
            if (plain) ctx.collectedPlainLines.push(...plain.split('\n').filter((l) => l.trim()));
          }
          chunks.push(
            `\`\`\`tg-collapse\n${JSON.stringify({
              markdown: innerMd,
              ...(creditMd ? { credit: creditMd } : {})
            })}\n\`\`\``
          );
        }
        break;
      }
      case 'details': {
        const summary = richTextToPlain(block.summary).trim();
        if (summary) ctx.collectedPlainLines.push(summary);
        const innerMd = (await renderRichBlocksToMarkdown(block.blocks || [], ctx)).trim();
        if (innerMd) {
          chunks.push(
            `\`\`\`tg-collapse\n${JSON.stringify({
              markdown: innerMd,
              summary: summary || 'Подробности',
              isOpen: Boolean(block.is_open)
            })}\n\`\`\``
          );
        }
        break;
      }
      case 'pullquote': {
        const quoteMd = richTextToMarkdown(block.text).trim();
        const plain = richTextToPlain(block.text).trim();
        if (plain) ctx.collectedPlainLines.push(plain);
        const creditMd = block.credit ? richTextToMarkdown(block.credit).trim() : '';
        if (quoteMd) {
          const quoted = quoteMd
            .split('\n')
            .map((l) => `> ${l}`)
            .join('\n');
          chunks.push(creditMd ? `${quoted}\n> — *${creditMd}*` : quoted);
        }
        break;
      }
      case 'thinking': {
        const thinkMd = richTextToMarkdown(block.text).trim();
        if (thinkMd) {
          chunks.push(
            `\`\`\`tg-collapse\n${JSON.stringify({
              markdown: thinkMd,
              summary: 'Размышления',
              isOpen: false
            })}\n\`\`\``
          );
        }
        break;
      }
      case 'table': {
        const rows: any[][] = Array.isArray(block.cells) ? block.cells : [];
        if (rows.length > 0) {
          const expandedRows: Array<{ text: string; align: string }>[] = rows.map((row) => {
            const cellsOut: Array<{ text: string; align: string }> = [];
            for (const cell of Array.isArray(row) ? row : []) {
              const cellMd = escapeMarkdownTableCell(richTextToMarkdown(cell?.text));
              const align = String(cell?.align || 'left');
              const span = Math.max(1, Number(cell?.colspan || 1));
              cellsOut.push({ text: cellMd, align });
              for (let s = 1; s < span; s++) {
                cellsOut.push({ text: '', align });
              }
            }
            return cellsOut;
          });
          const colCount = Math.max(1, ...expandedRows.map((r) => r.length));
          const padRow = (r: Array<{ text: string; align: string }>) => {
            const padded = [...r];
            while (padded.length < colCount) padded.push({ text: '', align: 'left' });
            return padded;
          };

          const headerRow = padRow(expandedRows[0]);
          const sepRow = headerRow.map((c) =>
            c.align === 'center' ? ':---:' : c.align === 'right' ? '---:' : '---'
          );
          const tableLines = [
            `| ${headerRow.map((c) => c.text || ' ').join(' | ')} |`,
            `| ${sepRow.join(' | ')} |`
          ];
          for (let rIdx = 1; rIdx < expandedRows.length; rIdx++) {
            const row = padRow(expandedRows[rIdx]);
            tableLines.push(`| ${row.map((c) => c.text || ' ').join(' | ')} |`);
          }
          const tableCaption = block.caption ? richTextToMarkdown(block.caption).trim() : '';
          if (tableCaption) {
            tableLines.push('', `*${tableCaption}*`);
          }
          chunks.push(tableLines.join('\n'));
        }
        break;
      }
      case 'map': {
        const lat = Number(block.location?.latitude);
        const lon = Number(block.location?.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          const zoom = Number(block.zoom || 15);
          const mapUrl = `https://yandex.ru/maps/?pt=${lon},${lat}&z=${zoom}&l=map`;
          const caption = formatCaptionSuffix(block.caption);
          chunks.push(
            caption
              ? `[📍 Карта (${lat.toFixed(5)}, ${lon.toFixed(5)}) — ${caption}](${mapUrl})`
              : `[📍 Открыть локацию на карте (${lat.toFixed(5)}, ${lon.toFixed(5)})](${mapUrl})`
          );
        }
        break;
      }
      case 'buttons': {
        const row = extractRichButtons(block.buttons || [], ctx.postUrl);
        if (row.length > 0) {
          chunks.push(`\`\`\`tg-buttons\n${JSON.stringify([row])}\n\`\`\``);
        }
        break;
      }
      case 'photo': {
        const photos: any[] = Array.isArray(block.photo) ? block.photo : [];
        if (photos.length > 0 && !ctx.skipMediaDownload) {
          const largest = photos[photos.length - 1];
          const idx = ctx.counter.n++;
          const dl = await downloadTelegramFileToGallery(
            ctx.cfg,
            largest.file_id,
            `tg_${ctx.chatId.replace(/[^0-9a-zA-Z]/g, '')}_${ctx.messageId}_rb_${idx}.jpg`,
            'image/jpeg',
            4,
            `Telegram rich photo ${ctx.postUrl || ctx.messageId}`,
            { fileUniqueId: largest.file_unique_id, expectedSize: Number(largest.file_size || 0) }
          );
          if (dl.ok && dl.url) {
            const cap = formatCaptionSuffix(block.caption);
            ctx.collectedMedia.push({
              type: 'photo',
              url: dl.url,
              width: largest.width,
              height: largest.height,
              postUrl: ctx.postUrl,
              caption: cap || undefined
            });
            chunks.push(`![${cap.replace(/[\[\]]/g, '')}](${dl.url})`);
          }
        }
        break;
      }
      case 'video':
      case 'animation': {
        const mediaObj = block.video || block.animation;
        if (mediaObj) {
          const vidItem = await resolveVideoOrAnimMedia(mediaObj, ctx, 'Telegram rich video');
          ctx.collectedMedia.push(vidItem);
          chunks.push(`\`\`\`tg-video\n${JSON.stringify(vidItem)}\n\`\`\``);
          const cap = formatCaptionSuffix(block.caption);
          if (cap) chunks.push(`*${cap}*`);
        }
        break;
      }
      case 'collage':
      case 'slideshow': {
        const nestedBlocks: any[] = Array.isArray(block.blocks) ? block.blocks : [];
        const galleryItems: TgMediaRenderItem[] = [];
        for (const sub of nestedBlocks) {
          if (!sub) continue;
          if (sub.type === 'photo' && Array.isArray(sub.photo) && sub.photo.length > 0 && !ctx.skipMediaDownload) {
            const largest = sub.photo[sub.photo.length - 1];
            const idx = ctx.counter.n++;
            const dl = await downloadTelegramFileToGallery(
              ctx.cfg,
              largest.file_id,
              `tg_${ctx.chatId.replace(/[^0-9a-zA-Z]/g, '')}_${ctx.messageId}_rb_${idx}.jpg`,
              'image/jpeg',
              4,
              `Telegram rich collage ${ctx.postUrl || ctx.messageId}`,
              { fileUniqueId: largest.file_unique_id, expectedSize: Number(largest.file_size || 0) }
            );
            if (dl.ok && dl.url) {
              const item: TgMediaRenderItem = {
                type: 'photo',
                url: dl.url,
                width: largest.width,
                height: largest.height,
                postUrl: ctx.postUrl
              };
              galleryItems.push(item);
              ctx.collectedMedia.push(item);
            }
          } else if ((sub.type === 'video' || sub.type === 'animation') && (sub.video || sub.animation)) {
            const vidItem = await resolveVideoOrAnimMedia(sub.video || sub.animation, ctx, 'Telegram rich gallery video');
            galleryItems.push(vidItem);
            ctx.collectedMedia.push(vidItem);
          }
        }
        if (galleryItems.length > 0) {
          chunks.push(`\`\`\`tg-gallery\n${JSON.stringify(galleryItems)}\n\`\`\``);
        }
        const cap = formatCaptionSuffix(block.caption);
        if (cap) chunks.push(`*${cap}*`);
        break;
      }
      case 'document':
      case 'audio':
      case 'voice_note': {
        const doc = block.document || block.audio || block.voice_note;
        if (doc) {
          const docMime = String(doc.mime_type || (block.type === 'voice_note' ? 'audio/ogg' : 'application/octet-stream'));
          const docSize = Number(doc.file_size || 0);
          const idx = ctx.counter.n++;
          const label =
            doc.file_name ||
            doc.title ||
            (block.type === 'audio' ? 'Аудиофайл' : block.type === 'voice_note' ? 'Голосовое сообщение' : 'Файл');
          if (!ctx.skipMediaDownload && doc.file_id && docSize > 0 && docSize <= ctx.maxBytes) {
            const dl = await downloadTelegramFileToGallery(
              ctx.cfg,
              doc.file_id,
              doc.file_name || `tg_rich_${ctx.chatId.replace(/[^0-9a-zA-Z]/g, '')}_${ctx.messageId}_${idx}.bin`,
              docMime,
              5,
              `Telegram rich attachment ${ctx.postUrl || ctx.messageId}`,
              { fileUniqueId: doc.file_unique_id, expectedSize: docSize }
            );
            if (dl.ok && dl.url) {
              const mbLabel = (docSize / (1024 * 1024)).toFixed(2);
              chunks.push(`[📎 ${label} (${mbLabel} МБ)](${dl.url})`);
            }
          } else if (ctx.postUrl) {
            chunks.push(`[📎 Открыть «${label}» в Telegram](${ctx.postUrl})`);
          }
        }
        break;
      }
      default:
        break;
    }
  }

  return chunks.filter(Boolean).join('\n\n').trim();
}

function renderChecklistToMarkdown(checklist: any): { rawTitle: string; markdown: string } {
  if (!checklist || !Array.isArray(checklist.tasks)) {
    return { rawTitle: '', markdown: '' };
  }
  const titleText = checklist.title
    ? telegramEntitiesToMarkdown(String(checklist.title), checklist.title_entities)
    : '';
  const taskLines = checklist.tasks
    .map((task: any) => {
      if (!task?.text) return '';
      const checked = Number(task.completion_date || 0) > 0;
      const body = telegramEntitiesToMarkdown(String(task.text), task.text_entities).replace(/\n+/g, ' ');
      return `- [${checked ? 'x' : ' '}] ${body}`;
    })
    .filter(Boolean);

  const parts = [titleText, taskLines.join('\n')].filter(Boolean);
  return {
    rawTitle: String(checklist.title || '').trim(),
    markdown: parts.join('\n\n')
  };
}

function extractInlineButtons(replyMarkup: any, fallbackPostUrl: string): TgButtonRenderItem[][] {
  const rows: any[][] = replyMarkup?.inline_keyboard;
  if (!Array.isArray(rows) || rows.length === 0) return [];

  const resultRows: TgButtonRenderItem[][] = [];
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const mappedRow: TgButtonRenderItem[] = [];
    for (const btn of row) {
      if (!btn || !btn.text || btn.disabled) continue;
      const directUrl = isSafePublicUrl(btn.url || btn.web_app?.url || '');
      if (directUrl) {
        mappedRow.push({ text: String(btn.text).trim(), url: directUrl });
      } else if (fallbackPostUrl) {
        mappedRow.push({
          text: String(btn.text).trim(),
          url: fallbackPostUrl,
          isTelegramFallback: true
        });
      }
    }
    if (mappedRow.length > 0) {
      resultRows.push(mappedRow);
    }
  }
  return resultRows;
}

function doesMessageMatchChannelFilter(chat: any, cfg: ChannelSyncConfig): boolean {
  if (!chat) return false;
  const filter = (cfg.channelFilter || '').trim().toLowerCase();
  const botHandle = (cfg.botUsername || '@SAVparserBot').trim().toLowerCase();

  // If filter is empty OR user put the bot's own @SAVparserBot username as filter,
  // accept any Telegram channel where the bot is installed as admin.
  if (!filter || filter === botHandle || filter === botHandle.replace(/^@/, '')) {
    return chat.type === 'channel';
  }

  const cleanFilter = filter.replace(/^https?:\/\/t\.me\//i, '').replace(/^@/, '');
  const chatIdStr = String(chat.id || '').toLowerCase();
  const chatUsername = String(chat.username || '').toLowerCase().replace(/^@/, '');

  return chatIdStr === filter || chatIdStr === cleanFilter || (chatUsername !== '' && chatUsername === cleanFilter);
}

const inFlightPostGroups = new Map<string, Promise<{ ok: boolean; articleId?: string; skipped?: string }>>();

async function processChannelPostGroup(messages: any[], isEdit: boolean): Promise<{ ok: boolean; articleId?: string; skipped?: string }> {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { ok: false, skipped: 'empty_messages' };
  }

  const sorted = [...messages].sort((a, b) => Number(a.message_id || 0) - Number(b.message_id || 0));
  const primary = sorted[0];
  const chat = primary.chat;
  const chatId = String(chat?.id || '');
  const primaryMessageId = Number(primary.message_id);
  const mediaGroupId = primary.media_group_id ? String(primary.media_group_id) : null;
  const syncKey = mediaGroupId ? `${chatId}:mg:${mediaGroupId}` : `${chatId}:${primaryMessageId}`;
  const flightKey = `${syncKey}:${isEdit ? 'edit' : 'new'}`;

  const existingFlight = inFlightPostGroups.get(flightKey);
  if (existingFlight) {
    return existingFlight;
  }

  const runPromise = processChannelPostGroupInner(sorted, primary, chat, chatId, primaryMessageId, mediaGroupId, syncKey, isEdit).finally(() => {
    if (inFlightPostGroups.get(flightKey) === runPromise) {
      inFlightPostGroups.delete(flightKey);
    }
  });
  inFlightPostGroups.set(flightKey, runPromise);
  return runPromise;
}

async function findExistingArticleByPostUrl(postUrl: string): Promise<{ id: string; slug: string } | null> {
  if (!postUrl) return null;
  const rows = await executeProTalkQuery<any>(
    `SELECT id, slug
     FROM blog_articles
     WHERE content_markdown LIKE $1 OR content_markdown LIKE $2
     ORDER BY created_at ASC
     LIMIT 1`,
    [`%(${postUrl})%`, `%"${postUrl}"%`]
  ).catch(() => []);
  if (rows && rows.length > 0 && rows[0]?.id) {
    return { id: String(rows[0].id), slug: String(rows[0].slug || '') };
  }
  return null;
}

async function processChannelPostGroupInner(
  sorted: any[],
  primary: any,
  chat: any,
  chatId: string,
  primaryMessageId: number,
  mediaGroupId: string | null,
  syncKey: string,
  isEdit: boolean
): Promise<{ ok: boolean; articleId?: string; skipped?: string }> {
  const cfg = await getChannelSyncConfig(true);
  const channelMatch = await matchAndRecordIncomingChannel(chat);

  if (channelMatch.matched && !channelMatch.active) {
    await writeChannelSyncLog(
      'INFO',
      `Пропущен пост #${primary.message_id}: канал ${chat.username ? '@' + chat.username : chat.id} поставлен на паузу в источниках`,
      { notifyAdmin: false }
    );
    return { ok: true, skipped: 'channel_paused' };
  }

  if (!channelMatch.matched) {
    if (channelMatch.totalChannels > 0) {
      await writeChannelSyncLog(
        'WARN',
        `Пропущен пост #${primary.message_id}: канал ${chat.username ? '@' + chat.username : chat.id} (ID: ${chat.id}) отсутствует в списке подключённых каналов блога`
      );
      return { ok: false, skipped: 'channel_filter_mismatch' };
    }
    if (!doesMessageMatchChannelFilter(chat, cfg)) {
      await writeChannelSyncLog(
        'WARN',
        `Пропущен пост #${primary.message_id}: канал ${chat.username ? '@' + chat.username : chat.id} не совпадает с фильтром "${cfg.channelFilter}"`
      );
      return { ok: false, skipped: 'channel_filter_mismatch' };
    }
  }

  const cleanChatId = chatId.replace(/[^0-9a-zA-Z]/g, '');
  const postUrl = buildTelegramPostUrl(chat, primaryMessageId);
  const channelUsername = chat.username ? `@${String(chat.username).replace(/^@/, '')}` : '';
  const channelTitle = String(chat.title || channelUsername || `Channel ${chatId}`);

  // Combine caption / text / rich_message / checklist across album items if split
  let chosenRawText = '';
  let chosenEntities: TgEntity[] = [];
  let chosenRichMessage: any = null;
  let chosenChecklist: any = null;
  for (const m of sorted) {
    if (m.rich_message && Array.isArray(m.rich_message.blocks) && m.rich_message.blocks.length > 0 && !chosenRichMessage) {
      chosenRichMessage = m.rich_message;
    }
    if (m.checklist && Array.isArray(m.checklist.tasks) && !chosenChecklist) {
      chosenChecklist = m.checklist;
    }
    const txt = m.text || m.caption || '';
    if (txt && txt.trim().length > chosenRawText.trim().length) {
      chosenRawText = txt;
      chosenEntities = m.entities || m.caption_entities || [];
    }
  }

  let chosenMarkup: any = null;
  for (const m of sorted) {
    if (m.reply_markup?.inline_keyboard?.length) {
      chosenMarkup = m.reply_markup;
      break;
    }
  }

  const hasRawText = stripInvisibleWhitespace(chosenRawText).length > 0;
  const hasRichText = Boolean(chosenRichMessage?.blocks && hasRichBlocksTextContent(chosenRichMessage.blocks));
  const hasChecklistText = Boolean(
    chosenChecklist &&
      (stripInvisibleWhitespace(String(chosenChecklist.title || '')).length > 0 ||
        (Array.isArray(chosenChecklist.tasks) &&
          chosenChecklist.tasks.some((t: any) => stripInvisibleWhitespace(String(t?.text || '')).length > 0)))
  );

  if (!hasRawText && !hasRichText && !hasChecklistText) {
    await writeChannelSyncLog(
      'INFO',
      `Пропущен пост #${primary.message_id} (${channelUsername || chatId}): содержит только медиа без текста и подписи`,
      { notifyAdmin: false }
    );
    return { ok: true, skipped: 'media_only_no_text' };
  }

  // Build hash to skip duplicate unchanged webhooks
  const fingerprint = JSON.stringify({
    text: chosenRawText,
    entities: chosenEntities,
    richMessage: chosenRichMessage,
    checklist: chosenChecklist,
    markup: chosenMarkup,
    msgIds: sorted.map((m) => m.message_id),
    mediaIds: sorted.map(
      (m) =>
        m.photo?.[m.photo.length - 1]?.file_unique_id ||
        m.video?.file_unique_id ||
        m.animation?.file_unique_id ||
        m.document?.file_unique_id ||
        (m.rich_message?.blocks ? collectRichBlockMediaIds(m.rich_message.blocks).join(',') : '')
    )
  });
  const rawHash = crypto.createHash('sha256').update(fingerprint).digest('hex').slice(0, 24);

  // Check existing synced record
  let existingSync: any = null;
  const syncRows = await executeProTalkQuery<any>(
    mediaGroupId
      ? `SELECT * FROM blog_telegram_sync_posts WHERE id = $1 OR media_group_id = $2 LIMIT 1`
      : `SELECT * FROM blog_telegram_sync_posts WHERE id = $1 OR (chat_id = $2 AND message_id = $3) LIMIT 1`,
    mediaGroupId ? [syncKey, mediaGroupId] : [syncKey, chatId, primaryMessageId]
  ).catch(() => []);
  if (syncRows && syncRows.length > 0) {
    existingSync = syncRows[0];
  }

  if (existingSync) {
    const existingArticleIdStr = String(existingSync.article_id || '');
    if (existingArticleIdStr.startsWith('RESERVED:')) {
      const updatedMs = existingSync.updated_at ? new Date(existingSync.updated_at).getTime() : 0;
      if (Date.now() - updatedMs < CHANNEL_POLL_LOCK_TTL_SECONDS * 1000) {
        return { ok: true, skipped: 'in_progress' };
      }
      // Stale reservation older than 4 minutes — allow re-claim below
      existingSync = null;
    } else if (!isEdit && existingSync.raw_hash === rawHash && existingArticleIdStr) {
      return { ok: true, articleId: existingSync.article_id, skipped: 'already_synced' };
    }
  }

  // Guard against duplicate posts for the exact same Telegram post URL (e.g. if sync_posts row didn't match)
  if (!existingSync && !isEdit && postUrl) {
    const existingByUrl = await findExistingArticleByPostUrl(postUrl);
    if (existingByUrl) {
      await executeProTalkRun(
        `INSERT INTO blog_telegram_sync_posts (
          id, chat_id, message_id, media_group_id, article_id, article_slug,
          channel_username, channel_title, post_url, raw_hash, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET
          article_id = EXCLUDED.article_id,
          article_slug = EXCLUDED.article_slug,
          raw_hash = EXCLUDED.raw_hash,
          updated_at = CURRENT_TIMESTAMP`,
        [
          syncKey,
          chatId,
          primaryMessageId,
          mediaGroupId,
          existingByUrl.id,
          existingByUrl.slug,
          channelUsername,
          channelTitle,
          postUrl,
          rawHash
        ]
      ).catch(() => {});
      return { ok: true, articleId: existingByUrl.id, skipped: 'already_published_by_url' };
    }
  }

  // Atomic distributed post reservation BEFORE downloading any media
  let reservationId = '';
  if (!existingSync && !isEdit) {
    reservationId = `RESERVED:${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const insertedClaim = await executeProTalkQuery<any>(
      `INSERT INTO blog_telegram_sync_posts (
        id, chat_id, message_id, media_group_id, article_id, article_slug,
        channel_username, channel_title, post_url, raw_hash, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, '', $6, $7, $8, $9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO NOTHING
      RETURNING id`,
      [
        syncKey,
        chatId,
        primaryMessageId,
        mediaGroupId,
        reservationId,
        channelUsername,
        channelTitle,
        postUrl,
        rawHash
      ]
    ).catch(() => []);

    let claimed = Boolean(insertedClaim && insertedClaim.length > 0);
    if (!claimed) {
      const reclaimed = await executeProTalkQuery<any>(
        `UPDATE blog_telegram_sync_posts
         SET article_id = $1, raw_hash = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $3
           AND article_id LIKE 'RESERVED:%'
           AND updated_at < CURRENT_TIMESTAMP - INTERVAL '${CHANNEL_POLL_LOCK_TTL_SECONDS} seconds'
         RETURNING id`,
        [reservationId, rawHash, syncKey]
      ).catch(() => []);
      claimed = Boolean(reclaimed && reclaimed.length > 0);
    }

    if (!claimed) {
      return { ok: true, skipped: 'already_claimed' };
    }
  }

  let persistedArticleId = '';
  try {
    // Reuse existing media if this is only a text/caption edit (non-rich-message)
    const isTextOnlyEdit = Boolean(isEdit && existingSync && !chosenRichMessage);
    const mediaItems: TgMediaRenderItem[] = [];
    const docAttachmentLinks: string[] = [];
    const maxBytes = Math.min(MAX_BOT_API_DOWNLOAD_BYTES, (cfg.maxVideoSizeMb || 20) * 1024 * 1024);

    if (!isTextOnlyEdit) {
      for (let idx = 0; idx < sorted.length; idx++) {
        const m = sorted[idx];
        const itemPostUrl = buildTelegramPostUrl(chat, m.message_id) || postUrl;

        if (Array.isArray(m.photo) && m.photo.length > 0) {
          const largest = m.photo[m.photo.length - 1];
          const dl = await downloadTelegramFileToGallery(
            cfg,
            largest.file_id,
            `tg_${cleanChatId}_${m.message_id}_${idx}.jpg`,
            'image/jpeg',
            4,
            `Telegram channel post ${itemPostUrl || m.message_id}`,
            { fileUniqueId: largest.file_unique_id, expectedSize: Number(largest.file_size || 0) }
          );
          if (dl.ok && dl.url) {
            mediaItems.push({
              type: 'photo',
              url: dl.url,
              width: largest.width,
              height: largest.height,
              postUrl: itemPostUrl
            });
          }
        } else if (m.video || m.animation || (m.document && String(m.document.mime_type || '').startsWith('video/'))) {
          const vid = m.video || m.animation || m.document;
          const fileSize = Number(vid.file_size || 0);
          const sizeMb = fileSize > 0 ? Number((fileSize / (1024 * 1024)).toFixed(1)) : undefined;

          const downloadFallbackPoster = async (): Promise<string> => {
            const coverPhoto = Array.isArray(vid.cover) && vid.cover.length > 0 ? vid.cover[vid.cover.length - 1] : null;
            const thumb = coverPhoto || vid.thumbnail || vid.thumb;
            if (thumb?.file_id) {
              const thumbDl = await downloadTelegramFileToGallery(
                cfg,
                thumb.file_id,
                `tg_thumb_${cleanChatId}_${m.message_id}_${idx}.jpg`,
                'image/jpeg',
                4,
                `Telegram video poster ${itemPostUrl || m.message_id}`,
                { fileUniqueId: thumb.file_unique_id, expectedSize: Number(thumb.file_size || 0) }
              );
              if (thumbDl.ok && thumbDl.url) {
                return thumbDl.url;
              }
            }
            return '';
          };

          if (!vid.file_id || fileSize > maxBytes) {
            const posterUrl = await downloadFallbackPoster();
            mediaItems.push({
              type: 'video',
              tooLarge: fileSize > maxBytes,
              postUrl: itemPostUrl,
              posterUrl: posterUrl || undefined,
              sizeMb,
              width: vid.width,
              height: vid.height,
              duration: vid.duration
            });
          } else {
            const dl = await downloadTelegramFileToGallery(
              cfg,
              vid.file_id,
              vid.file_name || `tg_video_${cleanChatId}_${m.message_id}_${idx}.mp4`,
              vid.mime_type || 'video/mp4',
              5,
              `Telegram channel video ${itemPostUrl || m.message_id}`,
              { fileUniqueId: vid.file_unique_id, expectedSize: fileSize }
            );
            if (dl.ok && dl.url) {
              mediaItems.push({
                type: 'video',
                tooLarge: false,
                url: dl.url,
                postUrl: itemPostUrl,
                sizeMb,
                width: vid.width,
                height: vid.height,
                duration: vid.duration
              });
            } else {
              const posterUrl = await downloadFallbackPoster();
              mediaItems.push({
                type: 'video',
                tooLarge: true,
                postUrl: itemPostUrl,
                posterUrl: posterUrl || undefined,
                sizeMb,
                width: vid.width,
                height: vid.height,
                duration: vid.duration
              });
            }
          }
        } else if (m.document) {
          const doc = m.document;
          const docMime = String(doc.mime_type || 'application/octet-stream');
          const docSize = Number(doc.file_size || 0);
          if (docMime.startsWith('image/') && docSize <= maxBytes) {
            const dl = await downloadTelegramFileToGallery(
              cfg,
              doc.file_id,
              doc.file_name || `tg_img_${cleanChatId}_${m.message_id}_${idx}.png`,
              docMime,
              4,
              `Telegram image document ${itemPostUrl || m.message_id}`,
              { fileUniqueId: doc.file_unique_id, expectedSize: docSize }
            );
            if (dl.ok && dl.url) {
              mediaItems.push({ type: 'photo', url: dl.url, postUrl: itemPostUrl });
            }
          } else if (docSize > 0 && docSize <= maxBytes) {
            const dl = await downloadTelegramFileToGallery(
              cfg,
              doc.file_id,
              doc.file_name || `tg_doc_${cleanChatId}_${m.message_id}`,
              docMime,
              5,
              `Telegram attachment ${itemPostUrl || m.message_id}`,
              { fileUniqueId: doc.file_unique_id, expectedSize: docSize }
            );
            if (dl.ok && dl.url) {
              const mbLabel = (docSize / (1024 * 1024)).toFixed(2);
              docAttachmentLinks.push(`[📎 ${doc.file_name || 'Скачать файл'} (${mbLabel} МБ)](${dl.url})`);
            }
          } else if (itemPostUrl) {
            docAttachmentLinks.push(`[📎 Открыть файл «${doc.file_name || 'документ'}» в Telegram](${itemPostUrl})`);
          }
        }
      }
    }

    let formattedMd = '';
    let plainSourceForTitle = chosenRawText;

    if (chosenRichMessage) {
      const richMedia: TgMediaRenderItem[] = [];
      const richPlainLines: string[] = [];
      formattedMd = await renderRichBlocksToMarkdown(chosenRichMessage.blocks, {
        cfg,
        chatId,
        messageId: primaryMessageId,
        postUrl,
        maxBytes,
        skipMediaDownload: false,
        collectedMedia: richMedia,
        collectedPlainLines: richPlainLines,
        counter: { n: 0 }
      });
      if (richMedia.length > 0) {
        mediaItems.push(...richMedia);
      }
      if (richPlainLines.length > 0) {
        plainSourceForTitle = richPlainLines.join('\n');
      } else if (!plainSourceForTitle && formattedMd) {
        plainSourceForTitle = formattedMd;
      }
    } else if (chosenChecklist) {
      const cl = renderChecklistToMarkdown(chosenChecklist);
      formattedMd = cl.markdown;
      plainSourceForTitle = chosenRawText || cl.rawTitle || cl.markdown;
    } else {
      formattedMd = telegramEntitiesToMarkdown(chosenRawText, chosenEntities);
    }

    const dateLabel = new Date((primary.date || Math.floor(Date.now() / 1000)) * 1000).toLocaleDateString('ru-RU');
    const hasVideos = mediaItems.some((m) => m.type === 'video');
    const hasMultipleMedia = mediaItems.length > 1;
    const fallbackTitle = hasMultipleMedia
      ? `Подборка материалов из ${channelTitle} (${dateLabel})`
      : hasVideos
        ? `Видео из ${channelTitle} (${dateLabel})`
        : `Пост из ${channelTitle} (${dateLabel})`;

    const { title, bodyMarkdown, excerpt } = extractTitleAndBody(formattedMd, plainSourceForTitle, fallbackTitle);

    const buttons = extractInlineButtons(chosenMarkup, postUrl);

    // Assemble final content_markdown
    const sections: string[] = [];

    // For rich_message, media blocks are already placed inline in exact block order.
    // For classic single/album Telegram posts, emit gallery or single video block at the top.
    if (!chosenRichMessage) {
      if (mediaItems.length > 1) {
        sections.push(`\`\`\`tg-gallery\n${JSON.stringify(mediaItems)}\n\`\`\``);
      } else if (mediaItems.length === 1 && mediaItems[0].type === 'video') {
        sections.push(`\`\`\`tg-video\n${JSON.stringify(mediaItems[0])}\n\`\`\``);
      }
    }

    if (bodyMarkdown) {
      sections.push(bodyMarkdown);
    }

    if (docAttachmentLinks.length > 0) {
      sections.push(docAttachmentLinks.join('\n\n'));
    }

    if (buttons.length > 0) {
      sections.push(`\`\`\`tg-buttons\n${JSON.stringify(buttons)}\n\`\`\``);
    }

    if (postUrl) {
      sections.push(`> Оригинал публикации в Telegram: [${channelTitle}](${postUrl})`);
    }

    let finalMarkdown = sections.filter(Boolean).join('\n\n').trim();
    if (!finalMarkdown) {
      finalMarkdown = title;
    }

    // Cover media resolution: leave playable video as the article cover directly when post is video or starts with video
    const firstMedia = mediaItems[0];
    const firstPlayableVideo = mediaItems.find((m) => m.type === 'video' && m.url && !m.tooLarge);
    const firstPhoto = mediaItems.find((m) => m.type === 'photo' && m.url);
    const firstPoster = mediaItems.find((m) => m.posterUrl);
    const coverImageUrl =
      (firstMedia?.type === 'video' && firstMedia.url && !firstMedia.tooLarge ? firstMedia.url : null) ||
      firstPhoto?.url ||
      firstPlayableVideo?.url ||
      firstPoster?.posterUrl ||
      DIRECT_OG_IMAGE_URL;

    const wordCount = finalMarkdown.replace(/```tg-[\s\S]*?```/g, '').trim().split(/\s+/).filter(Boolean).length;
    const readTime = Math.max(1, Math.round(wordCount / 180));

    let articleId = existingSync?.article_id || '';
    let articleSlug = existingSync?.article_slug || '';

    if (existingSync && articleId && !String(articleId).startsWith('RESERVED:')) {
      const existingArticleRows = await executeProTalkQuery<any>(
        `SELECT * FROM blog_articles WHERE id = $1 LIMIT 1`,
        [existingSync.article_id]
      ).catch(() => []);
      const existingArticle = existingArticleRows?.[0];

      if (existingArticle) {
        // Preserve media blocks from existing article if this was a text-only edited_channel_post
        let mergedMarkdown = finalMarkdown;
        if (isTextOnlyEdit && existingArticle.content_markdown) {
          const preservedMediaBlocks = String(existingArticle.content_markdown).match(
            /```tg-(?:video|gallery)\n[\s\S]*?\n```/g
          );
          if (preservedMediaBlocks && preservedMediaBlocks.length > 0) {
            mergedMarkdown = `${preservedMediaBlocks.join('\n\n')}\n\n${finalMarkdown}`;
          }
        }

        const nextCover =
          isTextOnlyEdit && existingArticle.cover_image_url
            ? existingArticle.cover_image_url
            : coverImageUrl;

        await executeProTalkRun(
          `UPDATE blog_articles SET
            title = $1,
            excerpt = $2,
            content_markdown = $3,
            cover_image_url = $4,
            read_time_minutes = $5,
            seo_title = $6,
            seo_description = $7,
            updated_at = CURRENT_TIMESTAMP
           WHERE id = $8`,
          [
            title,
            excerpt,
            mergedMarkdown,
            nextCover,
            readTime,
            title,
            excerpt,
            existingArticle.id
          ]
        );
        articleId = existingArticle.id;
        articleSlug = existingArticle.slug;
        persistedArticleId = articleId;

        await executeProTalkRun(
          `UPDATE blog_telegram_sync_posts SET raw_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
          [rawHash, existingSync.id]
        ).catch(() => {});
      } else {
        articleId = '';
      }
    }

    if (!articleId) {
      // Final race guard before INSERT into blog_articles
      if (!isEdit && postUrl) {
        const raceExisting = await findExistingArticleByPostUrl(postUrl);
        if (raceExisting) {
          articleId = raceExisting.id;
          articleSlug = raceExisting.slug;
          persistedArticleId = articleId;
          await executeProTalkRun(
            `INSERT INTO blog_telegram_sync_posts (
              id, chat_id, message_id, media_group_id, article_id, article_slug,
              channel_username, channel_title, post_url, raw_hash, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            ON CONFLICT (id) DO UPDATE SET
              article_id = EXCLUDED.article_id,
              article_slug = EXCLUDED.article_slug,
              raw_hash = EXCLUDED.raw_hash,
              updated_at = CURRENT_TIMESTAMP`,
            [
              syncKey,
              chatId,
              primaryMessageId,
              mediaGroupId,
              articleId,
              articleSlug,
              channelUsername,
              channelTitle,
              postUrl,
              rawHash
            ]
          ).catch(() => {});
          return { ok: true, articleId, skipped: 'already_published_by_url' };
        }
      }

      articleId = `art_tg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      articleSlug = await ensureUniqueBlogSlug(title);
      const authorRole = channelUsername ? `Telegram ${channelUsername}` : cfg.authorRole || 'Telegram-канал';
      const resolvedCategory = channelMatch.channel?.default_category?.trim() || cfg.defaultCategory || 'новости и кейсы';
      const resolvedAuthorName = channelMatch.channel?.author_name?.trim() || channelTitle || cfg.authorName || 'SAV AI Канал';

      await executeProTalkRun(
        `INSERT INTO blog_articles (
          id, slug, title, excerpt, content_markdown, cover_image_url, category,
          read_time_minutes, author_name, author_role, seo_title, seo_description, seo_keywords,
          views_count, is_published, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 0, $14, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          articleId,
          articleSlug,
          title,
          excerpt,
          finalMarkdown,
          coverImageUrl,
          resolvedCategory,
          readTime,
          resolvedAuthorName,
          authorRole,
          title,
          excerpt,
          'sav ai, telegram, кейсы, автоматизация, ии',
          Boolean(cfg.autoPublish)
        ]
      );
      persistedArticleId = articleId;

      await executeProTalkRun(
        `INSERT INTO blog_telegram_sync_posts (
          id, chat_id, message_id, media_group_id, article_id, article_slug,
          channel_username, channel_title, post_url, raw_hash, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET
          article_id = EXCLUDED.article_id,
          article_slug = EXCLUDED.article_slug,
          raw_hash = EXCLUDED.raw_hash,
          updated_at = CURRENT_TIMESTAMP`,
        [
          syncKey,
          chatId,
          primaryMessageId,
          mediaGroupId,
          articleId,
          articleSlug,
          channelUsername,
          channelTitle,
          postUrl,
          rawHash
        ]
      ).catch((err) => console.warn('[ChannelBlogSync] sync_posts insert note:', err?.message));
    }

    const isUpdateOnly = Boolean(existingSync && !reservationId);
    if (channelMatch.channel?.id) {
      await recordChannelPostSynced(channelMatch.channel.id, postUrl, !isUpdateOnly);
    }

    await writeChannelSyncLog(
      'INFO',
      `${existingSync ? 'Обновлена' : 'Опубликована'} статья "${title}" (slug: ${articleSlug}, пост ${channelUsername || chatId}#${primaryMessageId}, медиа: ${mediaItems.length})`
    );

    // Remember latest synced channel metadata
    await saveChannelSyncConfig({
      lastSyncedChannel: {
        id: chatId,
        username: channelUsername || undefined,
        title: channelTitle,
        postUrl: postUrl || undefined,
        syncedAt: new Date().toISOString()
      }
    }).catch(() => {});

    clearCachesIfAvailable();
    if (cfg.autoPublish && articleSlug) {
      const cleanHost = cfg.webhookDomain.replace(/^https?:\/\//i, '');
      notifyIndexNow([`/blog/${articleSlug}`, '/blog', '/sitemap.xml', '/rss.xml'], cleanHost).catch(() => {});
    }

    return { ok: true, articleId };
  } finally {
    if (reservationId && !persistedArticleId) {
      await executeProTalkRun(
        `DELETE FROM blog_telegram_sync_posts WHERE id = $1 AND article_id = $2`,
        [syncKey, reservationId]
      ).catch(() => {});
    }
  }
}

// In-memory debounce buffer for Telegram albums (media_group_id)
interface AlbumBufferEntry {
  messages: any[];
  timer: NodeJS.Timeout;
}
const albumBuffers = new Map<string, AlbumBufferEntry>();

export async function handleIncomingChannelUpdate(update: any): Promise<{
  handled: boolean;
  buffered?: boolean;
  articleId?: string;
  skipped?: string;
}> {
  if (!update || typeof update !== 'object') {
    return { handled: false, skipped: 'invalid_update' };
  }

  const isEdit = Boolean(update.edited_channel_post);
  const msg = update.channel_post || update.edited_channel_post;
  if (!msg || !msg.chat || !msg.message_id) {
    return { handled: false, skipped: 'not_channel_post' };
  }

  // For real-time webhook albums, buffer items for 2.2s so all photos/videos in the album merge cleanly
  if (msg.media_group_id && !isEdit) {
    const key = `${msg.chat.id}:${msg.media_group_id}`;
    const existing = albumBuffers.get(key);
    if (existing) {
      clearTimeout(existing.timer);
      const alreadyHasId = existing.messages.some((m) => m.message_id === msg.message_id);
      if (!alreadyHasId) {
        existing.messages.push(msg);
      }
      existing.timer = setTimeout(() => {
        const entry = albumBuffers.get(key);
        albumBuffers.delete(key);
        if (entry) {
          processChannelPostGroup(entry.messages, false).catch((err: any) =>
            void writeChannelSyncLog('ERROR', `Ошибка обработки альбома ${key}: ${err?.message || err}`)
          );
        }
      }, 2200);
      return { handled: true, buffered: true };
    }

    const messages = [msg];
    const timer = setTimeout(() => {
      const entry = albumBuffers.get(key);
      albumBuffers.delete(key);
      if (entry) {
        processChannelPostGroup(entry.messages, false).catch((err: any) =>
          void writeChannelSyncLog('ERROR', `Ошибка обработки альбома ${key}: ${err?.message || err}`)
        );
      }
    }, 2200);
    albumBuffers.set(key, { messages, timer });
    return { handled: true, buffered: true };
  }

  const res = await processChannelPostGroup([msg], isEdit);
  return { handled: res.ok, articleId: res.articleId, skipped: res.skipped };
}

let consecutivePollErrors = 0;

async function pullUpdatesWithoutWebhook(cfg: ChannelSyncConfig): Promise<{
  ok: boolean;
  imported: number;
  updated: number;
  skipped: number;
  error?: string;
  articles: string[];
}> {
  let updatesRes = await callTelegramApi(cfg, 'getUpdates', {
    limit: 50,
    timeout: 1,
    allowed_updates: ['channel_post', 'edited_channel_post']
  });

  // If a stale webhook is still registered in Telegram while running in polling mode, remove it cleanly without dropping updates
  if (
    !updatesRes.ok &&
    (updatesRes.errorCode === 409 ||
      String(updatesRes.description || '')
        .toLowerCase()
        .includes('webhook is active'))
  ) {
    await callTelegramApi(cfg, 'deleteWebhook', { drop_pending_updates: false }).catch(() => {});
    updatesRes = await callTelegramApi(cfg, 'getUpdates', {
      limit: 50,
      timeout: 1,
      allowed_updates: ['channel_post', 'edited_channel_post']
    });
  }

  if (!updatesRes.ok || !Array.isArray(updatesRes.result)) {
    consecutivePollErrors += 1;
    await writeChannelSyncLog(
      'WARN',
      `Ошибка Telegram getUpdates (${consecutivePollErrors}): ${updatesRes.description || 'не удалось получить обновления'}`,
      {
        notifyAdmin: consecutivePollErrors >= 3,
        cooldownKey: 'getupdates_poll_err'
      }
    );
    return {
      ok: false,
      imported: 0,
      updated: 0,
      skipped: 0,
      articles: [],
      error: updatesRes.description || 'Не удалось получить обновления Telegram'
    };
  }

  consecutivePollErrors = 0;
  const updates: any[] = [...updatesRes.result];
  if (updates.length === 0) {
    return { ok: true, imported: 0, updated: 0, skipped: 0, articles: [] };
  }

  // Acknowledge updates offset IMMEDIATELY before slow media downloads so another instance cannot fetch the same updates
  let maxUpdateId = Math.max(...updates.map((u) => Number(u.update_id || 0)));
  if (maxUpdateId > 0) {
    await callTelegramApi(cfg, 'getUpdates', {
      offset: maxUpdateId + 1,
      limit: 1,
      timeout: 0
    }).catch(() => {});
  }

  // If batch includes an album (media_group_id), wait briefly and pull trailing album items so multi-photo albums stay grouped
  const hasAlbumItem = updates.some((u) => {
    const m = u?.channel_post || u?.edited_channel_post;
    return Boolean(m?.media_group_id);
  });
  if (hasAlbumItem && maxUpdateId > 0) {
    await new Promise((r) => setTimeout(r, 2000));
    const tailRes = await callTelegramApi(cfg, 'getUpdates', {
      offset: maxUpdateId + 1,
      limit: 50,
      timeout: 0,
      allowed_updates: ['channel_post', 'edited_channel_post']
    }).catch(() => ({ ok: false, result: [] as any[] }));
    if (tailRes.ok && Array.isArray(tailRes.result) && tailRes.result.length > 0) {
      updates.push(...tailRes.result);
      maxUpdateId = Math.max(...updates.map((u) => Number(u.update_id || 0)));
      await callTelegramApi(cfg, 'getUpdates', {
        offset: maxUpdateId + 1,
        limit: 1,
        timeout: 0
      }).catch(() => {});
    }
  }

  const albumGroups = new Map<string, any[]>();
  const singleTasks: Array<{ msg: any; isEdit: boolean }> = [];

  for (const upd of updates) {
    const isEdit = Boolean(upd.edited_channel_post);
    const msg = upd.channel_post || upd.edited_channel_post;
    if (!msg) continue;

    if (msg.media_group_id && !isEdit) {
      const k = `${msg.chat?.id}:${msg.media_group_id}`;
      const list = albumGroups.get(k) || [];
      if (!list.some((existingMsg) => existingMsg.message_id === msg.message_id)) {
        list.push(msg);
      }
      albumGroups.set(k, list);
    } else {
      singleTasks.push({ msg, isEdit });
    }
  }

  let imported = 0;
  let updated = 0;
  let skipped = 0;
  const articles: string[] = [];

  for (const group of albumGroups.values()) {
    const res = await processChannelPostGroup(group, false);
    if (res.ok && res.articleId && !res.skipped) {
      imported++;
      articles.push(res.articleId);
    } else {
      skipped++;
    }
  }

  for (const task of singleTasks) {
    const res = await processChannelPostGroup([task.msg], task.isEdit);
    if (res.ok && res.articleId && !res.skipped) {
      if (task.isEdit) updated++;
      else imported++;
      articles.push(res.articleId);
    } else {
      skipped++;
    }
  }

  await writeChannelSyncLog(
    'INFO',
    `Опрос getUpdates через прокси завершён: обработано ${updates.length} апдейтов (новых: ${imported}, обновлено: ${updated}, пропущено: ${skipped})`
  );

  return { ok: true, imported, updated, skipped, articles };
}

let channelRecoveryRunning = false;

/**
 * Pull pending Telegram channel updates cleanly.
 * In default 'polling' mode, drains updates directly via EU proxy getUpdates without using inbound webhooks.
 * In optional 'webhook' mode, checks webhook health and auto-recovers stuck updates via getUpdates if Telegram timed out.
 */
export async function recoverStuckChannelUpdates(forceRecover = false): Promise<{
  ok: boolean;
  imported: number;
  updated: number;
  skipped: number;
  error?: string;
  articles: string[];
  mode?: 'direct_poll' | 'webhook_recovery' | 'webhook_healthy';
}> {
  if (channelRecoveryRunning) {
    return {
      ok: true,
      imported: 0,
      updated: 0,
      skipped: 0,
      articles: [],
      mode: 'webhook_healthy'
    };
  }

  channelRecoveryRunning = true;
  const holderToken = `poll_${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  let dbLockAcquired = false;

  try {
    dbLockAcquired = await acquireChannelPollLock(holderToken);
    if (!dbLockAcquired) {
      return {
        ok: true,
        imported: 0,
        updated: 0,
        skipped: 0,
        articles: [],
        mode: 'webhook_healthy'
      };
    }

    const cfg = await getChannelSyncConfig(true);
    if (!cfg.botToken) {
      return {
        ok: false,
        imported: 0,
        updated: 0,
        skipped: 0,
        articles: [],
        error: 'Токен бота-парсера не настроен'
      };
    }

    // Fast path for 'polling' mode: directly poll getUpdates through EU proxy with zero webhook timeouts
    if (cfg.syncMode === 'polling') {
      const res = await pullUpdatesWithoutWebhook(cfg);
      if (res.ok && (res.imported > 0 || res.updated > 0)) {
        clearCachesIfAvailable();
      }
      return { ...res, mode: 'direct_poll' };
    }

    const hookInfo = await callTelegramApi(cfg, 'getWebhookInfo');
    if (!hookInfo.ok) {
      return {
        ok: false,
        imported: 0,
        updated: 0,
        skipped: 0,
        articles: [],
        error: hookInfo.description || 'Не удалось проверить статус Webhook'
      };
    }

    const info = hookInfo.result || {};
    const activeUrl = String(info.url || '').trim();
    const pendingCount = Number(info.pending_update_count || 0);
    const lastError = String(info.last_error_message || '').trim();

    if (!activeUrl) {
      const res = await pullUpdatesWithoutWebhook(cfg);
      if (res.ok && (res.imported > 0 || res.updated > 0)) {
        clearCachesIfAvailable();
      }
      return { ...res, mode: 'direct_poll' };
    }

    // Webhook is active: check if Telegram failed to deliver updates
    const shouldRecover = forceRecover || (pendingCount > 0 && Boolean(lastError));
    if (!shouldRecover) {
      return {
        ok: true,
        imported: 0,
        updated: 0,
        skipped: 0,
        articles: [],
        mode: 'webhook_healthy'
      };
    }

    await writeChannelSyncLog(
      'WARN',
      `Обнаружено застрявших обновлений в Telegram: ${pendingCount} (Webhook: ${activeUrl}, ошибка: ${lastError || 'ручной сбор'}). Запускаем автовосстановление через getUpdates...`
    );

    const delRes = await callTelegramApi(cfg, 'deleteWebhook', { drop_pending_updates: false });
    if (!delRes.ok) {
      await writeChannelSyncLog('ERROR', `Не удалось временно снять Webhook для сбора постов: ${delRes.description}`);
      return {
        ok: false,
        imported: 0,
        updated: 0,
        skipped: 0,
        articles: [],
        error: `Не удалось временно снять Webhook: ${delRes.description}`
      };
    }

    let pullRes;
    try {
      pullRes = await pullUpdatesWithoutWebhook(cfg);
    } finally {
      // Always restore the webhook immediately after draining updates
      const restoreRes = await callTelegramApi(cfg, 'setWebhook', {
        url: activeUrl,
        secret_token: cfg.webhookSecret || undefined,
        allowed_updates: ['channel_post', 'edited_channel_post'],
        drop_pending_updates: false
      });
      if (!restoreRes.ok) {
        await writeChannelSyncLog('ERROR', `Не удалось восстановить Webhook ${activeUrl}: ${restoreRes.description}`);
      }
    }

    if (pullRes.ok && (pullRes.imported > 0 || pullRes.updated > 0)) {
      clearCachesIfAvailable();
      if (!forceRecover) {
        void notifyAdminChannelSyncAlert(
          'INFO',
          `Автовосстановление успешно дотянуло застрявшие посты через getUpdates (новых: ${pullRes.imported}, обновлено: ${pullRes.updated}). Webhook ${activeUrl} восстановлен.`,
          `recovery_ok:${pullRes.articles.join(',')}`
        );
      }
    }

    return { ...pullRes, mode: 'webhook_recovery' };
  } catch (err: any) {
    await writeChannelSyncLog('ERROR', `Сбой автовосстановления постов канала: ${err?.message || err}`);
    return {
      ok: false,
      imported: 0,
      updated: 0,
      skipped: 0,
      articles: [],
      error: err?.message || 'Ошибка сбора постов'
    };
  } finally {
    if (dbLockAcquired) {
      await releaseChannelPollLock(holderToken);
    }
    channelRecoveryRunning = false;
  }
}

export async function pullPendingChannelUpdates() {
  return recoverStuckChannelUpdates(true);
}

export async function getRecentSyncedChannelPosts(limit = 15) {
  const rows = await executeProTalkQuery<any>(
    `SELECT s.*, a.title, a.is_published, a.created_at AS article_created_at
     FROM blog_telegram_sync_posts s
     LEFT JOIN blog_articles a ON a.id = s.article_id
     WHERE COALESCE(s.article_id, '') != ''
       AND s.article_id NOT LIKE 'RESERVED:%'
     ORDER BY s.updated_at DESC
     LIMIT $1`,
    [limit]
  ).catch(() => []);
  return rows || [];
}
