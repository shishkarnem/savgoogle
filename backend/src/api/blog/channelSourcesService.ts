import { executeProTalkQuery, executeProTalkRun } from '../../db/protalk/client';
import { cleanTelegramBaseUrl, PROXY_PRESETS } from '../../services/telegram/telegramConfig';

export interface BlogTelegramChannel {
  id: string;
  channel_username: string;
  channel_chat_id: string;
  channel_title: string;
  default_category: string;
  author_name: string;
  is_active: boolean;
  posts_count: number;
  last_post_url: string;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TelegramChannelProbe {
  ok: boolean;
  chatId?: string;
  username?: string;
  title?: string;
  type?: string;
  botIsAdmin?: boolean;
  botStatus?: string;
  canPostMessages?: boolean;
  error?: string;
}

export interface ParsedChannelHandle {
  username: string;
  chatId: string;
  lookupTarget: string;
  normalizedKey: string;
}

const TELEGRAM_DIRECT_BASE = 'https://api.telegram.org';
const CHANNELS_SEED_KEY = 'blog_telegram_channels_seeded_v1';

let tableInitPromise: Promise<void> | null = null;

export function parseChannelHandleInput(rawInput: string): ParsedChannelHandle {
  let raw = String(rawInput || '').trim();
  if (!raw) {
    throw new Error('Укажите @username канала или его числовой Telegram ID');
  }

  // Strip t.me / telegram.me links cleanly (supports https://t.me/rentrop or t.me/rentrop/123)
  raw = raw
    .replace(/^https?:\/\/(?:t\.me|telegram\.me)\//i, '')
    .replace(/^(?:t\.me|telegram\.me)\//i, '')
    .split(/[?#]/)[0]
    .trim();

  if (raw.includes('/')) {
    raw = raw.split('/')[0].trim();
  }

  if (/^-?\d{5,25}$/.test(raw)) {
    return {
      username: '',
      chatId: raw,
      lookupTarget: raw,
      normalizedKey: raw
    };
  }

  const cleanUsername = raw.replace(/^@+/, '').trim();
  if (!cleanUsername || !/^[a-zA-Z][a-zA-Z0-9_]{2,63}$/.test(cleanUsername)) {
    throw new Error(
      'Некорректный формат канала. Укажите публичный @username (например, @rentrop) или числовой ID (например, -100...)'
    );
  }

  return {
    username: `@${cleanUsername}`,
    chatId: '',
    lookupTarget: `@${cleanUsername}`,
    normalizedKey: cleanUsername.toLowerCase()
  };
}

async function getActiveBotTransport(): Promise<{ botToken: string; apiBaseUrl: string }> {
  const rows = await executeProTalkQuery<any>(
    `SELECT bot_token, api_base_url, config_json FROM telegram_bot_config WHERE id = 'blog_channel_parser_bot' LIMIT 1`
  ).catch(() => []);

  const row = rows?.[0];
  let parsed: Record<string, any> = {};
  if (row?.config_json) {
    try {
      parsed = typeof row.config_json === 'string' ? JSON.parse(row.config_json) : row.config_json;
    } catch {
      parsed = {};
    }
  }

  const botToken = String(row?.bot_token || parsed.botToken || process.env.TELEGRAM_BLOG_PARSER_TOKEN || '').trim();
  const apiBaseUrl = cleanTelegramBaseUrl(row?.api_base_url || parsed.apiBaseUrl || PROXY_PRESETS.dialog_ai);
  return { botToken, apiBaseUrl };
}

async function callTelegramChannelApi(
  botToken: string,
  apiBaseUrl: string,
  method: string,
  params?: Record<string, string | number>,
  timeoutMs = 10000
): Promise<{ ok: boolean; result?: any; description?: string }> {
  if (!botToken) {
    return { ok: false, description: 'Токен бота-парсера не настроен' };
  }

  const primary = cleanTelegramBaseUrl(apiBaseUrl);
  const secondary = primary.includes('dialog.ai') ? TELEGRAM_DIRECT_BASE : PROXY_PRESETS.dialog_ai;
  const bases = primary === secondary ? [primary] : [primary, secondary];
  const queryStr = params
    ? '?' +
      Object.entries(params)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';

  let lastErr = 'Ошибка соединения с Telegram API';
  for (const base of bases) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}/bot${botToken}/${method}${queryStr}`, {
        method: 'GET',
        signal: controller.signal
      });
      clearTimeout(timer);
      const data: any = await res.json().catch(() => null);
      if (data && typeof data.ok === 'boolean') {
        if (data.ok) return { ok: true, result: data.result };
        return { ok: false, description: data.description || `HTTP ${res.status}` };
      }
      lastErr = `HTTP ${res.status}`;
    } catch (err: any) {
      clearTimeout(timer);
      lastErr = err?.message || 'Таймаут сети';
    }
  }
  return { ok: false, description: lastErr };
}

export async function probeTelegramChannel(lookupTarget: string): Promise<TelegramChannelProbe> {
  try {
    const { botToken, apiBaseUrl } = await getActiveBotTransport();
    if (!botToken) {
      return { ok: false, error: 'Токен бота-парсера не настроен' };
    }

    const chatRes = await callTelegramChannelApi(botToken, apiBaseUrl, 'getChat', { chat_id: lookupTarget });
    if (!chatRes.ok || !chatRes.result) {
      return {
        ok: false,
        error: chatRes.description || 'Канал не найден или бот ещё не имеет к нему доступа'
      };
    }

    const ch = chatRes.result;
    const chatId = ch.id ? String(ch.id) : '';
    const username = ch.username ? `@${String(ch.username).replace(/^@/, '')}` : '';
    const title = String(ch.title || username || chatId);

    let botIsAdmin = false;
    let botStatus = '';
    let canPostMessages: boolean | undefined;

    const meRes = await callTelegramChannelApi(botToken, apiBaseUrl, 'getMe');
    if (meRes.ok && meRes.result?.id && chatId) {
      const memberRes = await callTelegramChannelApi(botToken, apiBaseUrl, 'getChatMember', {
        chat_id: chatId,
        user_id: meRes.result.id
      });
      if (memberRes.ok && memberRes.result) {
        botStatus = String(memberRes.result.status || '');
        botIsAdmin = botStatus === 'administrator' || botStatus === 'creator';
        canPostMessages = memberRes.result.can_post_messages;
      } else if (memberRes.description) {
        botStatus = memberRes.description;
      }
    }

    return {
      ok: true,
      chatId,
      username,
      title,
      type: ch.type,
      botIsAdmin,
      botStatus,
      canPostMessages
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Ошибка проверки канала' };
  }
}

function mapChannelRow(row: any, statsMap?: Map<string, { count: number; lastUrl: string }>): BlogTelegramChannel {
  const chatId = String(row.channel_chat_id || '').trim();
  const username = String(row.channel_username || '').trim();
  const statByChat = chatId && statsMap ? statsMap.get(chatId) : undefined;
  const statByUser = username && statsMap ? statsMap.get(username.toLowerCase()) : undefined;
  const liveCount = Math.max(Number(row.posts_count || 0), statByChat?.count || 0, statByUser?.count || 0);
  const lastPostUrl = String(row.last_post_url || statByChat?.lastUrl || statByUser?.lastUrl || '').trim();

  return {
    id: String(row.id),
    channel_username: username,
    channel_chat_id: chatId,
    channel_title: String(row.channel_title || username || chatId || 'Telegram-канал'),
    default_category: String(row.default_category || ''),
    author_name: String(row.author_name || ''),
    is_active: row.is_active !== false,
    posts_count: liveCount,
    last_post_url: lastPostUrl,
    last_synced_at: row.last_synced_at ? new Date(row.last_synced_at).toISOString() : null,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

export async function ensureBlogTelegramChannelsTable(): Promise<void> {
  if (tableInitPromise) {
    return tableInitPromise;
  }

  tableInitPromise = (async () => {
    await executeProTalkRun(`
      CREATE TABLE IF NOT EXISTS blog_telegram_channels (
        id TEXT PRIMARY KEY,
        channel_username TEXT NOT NULL DEFAULT '',
        channel_chat_id TEXT DEFAULT '',
        channel_title TEXT DEFAULT '',
        default_category TEXT DEFAULT '',
        author_name TEXT DEFAULT '',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        posts_count INTEGER NOT NULL DEFAULT 0,
        last_post_url TEXT DEFAULT '',
        last_synced_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const countRows = await executeProTalkQuery<any>(`SELECT COUNT(*)::int AS cnt FROM blog_telegram_channels`).catch(() => []);
    const rowCount = Number(countRows?.[0]?.cnt || 0);

    const seedFlag = await executeProTalkQuery<any>(
      `SELECT ru FROM site_text WHERE id = $1 LIMIT 1`,
      [CHANNELS_SEED_KEY]
    ).catch(() => []);

    if (rowCount === 0 && (!seedFlag || seedFlag.length === 0)) {
      await seedInitialChannels();
      await executeProTalkRun(
        `INSERT INTO site_text (id, key, ru, olbanian, updated_at)
         VALUES ($1, $1, '1', '', CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE SET ru = '1', updated_at = CURRENT_TIMESTAMP`,
        [CHANNELS_SEED_KEY]
      ).catch(() => {});
    }
  })().catch((err) => {
    tableInitPromise = null;
    throw err;
  });

  return tableInitPromise;
}

async function seedInitialChannels(): Promise<void> {
  const candidates = new Map<string, { handle: string; chatId?: string; title?: string; postUrl?: string }>();

  // 1. Existing config_json from telegram_bot_config
  const botRows = await executeProTalkQuery<any>(
    `SELECT config_json FROM telegram_bot_config WHERE id = 'blog_channel_parser_bot' LIMIT 1`
  ).catch(() => []);
  let parsedCfg: Record<string, any> = {};
  if (botRows?.[0]?.config_json) {
    try {
      parsedCfg = typeof botRows[0].config_json === 'string' ? JSON.parse(botRows[0].config_json) : botRows[0].config_json;
    } catch {}
  }

  const rawFilter = String(parsedCfg.channelFilter || '').trim();
  for (const part of rawFilter.split(/[,\n;]+/)) {
    const t = part.trim();
    if (!t || t.toLowerCase().includes('savparserbot')) continue;
    try {
      const p = parseChannelHandleInput(t);
      candidates.set(p.normalizedKey, { handle: p.username || p.chatId });
    } catch {}
  }

  if (parsedCfg.lastSyncedChannel) {
    const lsc = parsedCfg.lastSyncedChannel;
    const key = lsc.username
      ? String(lsc.username).replace(/^@/, '').toLowerCase()
      : String(lsc.id || '');
    if (key) {
      const prev = candidates.get(key) || { handle: lsc.username || String(lsc.id) };
      candidates.set(key, {
        handle: lsc.username || prev.handle,
        chatId: lsc.id ? String(lsc.id) : prev.chatId,
        title: lsc.title || prev.title,
        postUrl: lsc.postUrl || prev.postUrl
      });
    }
  }

  // 2. Any already synced channels from blog_telegram_sync_posts
  const postChannels = await executeProTalkQuery<any>(
    `SELECT chat_id, MAX(channel_username) AS channel_username, MAX(channel_title) AS channel_title, MAX(post_url) AS post_url
     FROM blog_telegram_sync_posts
     WHERE COALESCE(article_id, '') != '' AND article_id NOT LIKE 'RESERVED:%'
     GROUP BY chat_id`
  ).catch(() => []);

  for (const row of postChannels || []) {
    const key = row.channel_username
      ? String(row.channel_username).replace(/^@/, '').toLowerCase()
      : String(row.chat_id || '');
    if (!key) continue;
    const prev = candidates.get(key) || { handle: row.channel_username || String(row.chat_id) };
    candidates.set(key, {
      handle: row.channel_username || prev.handle,
      chatId: row.chat_id ? String(row.chat_id) : prev.chatId,
      title: row.channel_title || prev.title,
      postUrl: row.post_url || prev.postUrl
    });
  }

  // Fallback default @SAV_AI if config was empty
  if (!candidates.has('sav_ai') && !candidates.has('-1001738404351')) {
    candidates.set('sav_ai', { handle: '@SAV_AI' });
  }

  // Ensure @rentrop is also connected if bot is already an admin there
  if (!candidates.has('rentrop') && !candidates.has('-1001600844886')) {
    const rentropProbe = await probeTelegramChannel('@rentrop');
    if (rentropProbe.ok && rentropProbe.botIsAdmin) {
      candidates.set('rentrop', {
        handle: rentropProbe.username || '@rentrop',
        chatId: rentropProbe.chatId,
        title: rentropProbe.title
      });
    }
  }

  let idx = 0;
  for (const item of candidates.values()) {
    idx++;
    const parsed = parseChannelHandleInput(item.handle);
    const probe = await probeTelegramChannel(parsed.lookupTarget);
    const finalUsername = probe.ok && probe.username ? probe.username : parsed.username;
    const finalChatId = (probe.ok && probe.chatId) || item.chatId || parsed.chatId || '';
    const finalTitle = (probe.ok && probe.title) || item.title || finalUsername || finalChatId;
    const id = `tgch_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;

    await executeProTalkRun(
      `INSERT INTO blog_telegram_channels (
         id, channel_username, channel_chat_id, channel_title, default_category, author_name,
         is_active, posts_count, last_post_url, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, '', '', TRUE, 0, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO NOTHING`,
      [id, finalUsername, finalChatId, finalTitle, item.postUrl || '']
    ).catch(() => {});
  }

  await syncLegacyChannelFilterMirror().catch(() => {});
}

export async function syncLegacyChannelFilterMirror(): Promise<void> {
  const activeRows = await executeProTalkQuery<any>(
    `SELECT channel_username, channel_chat_id
     FROM blog_telegram_channels
     WHERE is_active = TRUE
     ORDER BY created_at ASC`
  ).catch(() => []);

  const handles = (activeRows || [])
    .map((r: any) => String(r.channel_username || r.channel_chat_id || '').trim())
    .filter(Boolean);

  const summary = handles.join(', ');

  const botRows = await executeProTalkQuery<any>(
    `SELECT config_json FROM telegram_bot_config WHERE id = 'blog_channel_parser_bot' LIMIT 1`
  ).catch(() => []);

  if (!botRows || botRows.length === 0) return;

  let parsed: Record<string, any> = {};
  if (botRows[0].config_json) {
    try {
      parsed = typeof botRows[0].config_json === 'string' ? JSON.parse(botRows[0].config_json) : botRows[0].config_json;
    } catch {
      parsed = {};
    }
  }
  parsed.channelFilter = summary;

  await executeProTalkRun(
    `UPDATE telegram_bot_config SET config_json = $1, updated_at = CURRENT_TIMESTAMP WHERE id = 'blog_channel_parser_bot'`,
    [JSON.stringify(parsed)]
  ).catch(() => {});
}

export async function listBlogTelegramChannels(): Promise<BlogTelegramChannel[]> {
  await ensureBlogTelegramChannelsTable();

  const [rows, statsRows] = await Promise.all([
    executeProTalkQuery<any>(`SELECT * FROM blog_telegram_channels ORDER BY created_at ASC`),
    executeProTalkQuery<any>(
      `SELECT chat_id,
              LOWER(COALESCE(MAX(channel_username), '')) AS username_lower,
              COUNT(*)::int AS cnt,
              MAX(post_url) AS last_url
       FROM blog_telegram_sync_posts
       WHERE COALESCE(article_id, '') != '' AND article_id NOT LIKE 'RESERVED:%'
       GROUP BY chat_id`
    ).catch(() => [])
  ]);

  const statsMap = new Map<string, { count: number; lastUrl: string }>();
  for (const s of statsRows || []) {
    const payload = { count: Number(s.cnt || 0), lastUrl: String(s.last_url || '') };
    if (s.chat_id) statsMap.set(String(s.chat_id), payload);
    if (s.username_lower) statsMap.set(String(s.username_lower), payload);
  }

  return (rows || []).map((r: any) => mapChannelRow(r, statsMap));
}

export async function createBlogTelegramChannel(input: {
  handle: string;
  title?: string;
  defaultCategory?: string;
  authorName?: string;
  isActive?: boolean;
}): Promise<{ channel: BlogTelegramChannel; telegramProbe: TelegramChannelProbe }> {
  await ensureBlogTelegramChannelsTable();

  const parsed = parseChannelHandleInput(input.handle);
  const existingRows = await executeProTalkQuery<any>(`SELECT * FROM blog_telegram_channels`);

  const probe = await probeTelegramChannel(parsed.lookupTarget);
  const finalUsername = probe.ok && probe.username ? probe.username : parsed.username;
  const finalChatId = (probe.ok && probe.chatId) || parsed.chatId || '';
  const finalTitle =
    String(input.title || '').trim() ||
    (probe.ok && probe.title ? probe.title : '') ||
    finalUsername ||
    finalChatId;

  const duplicate = (existingRows || []).find((r: any) => {
    const rUser = String(r.channel_username || '').replace(/^@/, '').toLowerCase();
    const rChatId = String(r.channel_chat_id || '').trim();
    if (parsed.username && rUser && rUser === parsed.normalizedKey) return true;
    if (finalUsername && rUser && rUser === finalUsername.replace(/^@/, '').toLowerCase()) return true;
    if (finalChatId && rChatId && rChatId === finalChatId) return true;
    return false;
  });

  if (duplicate) {
    throw new Error(`Канал ${duplicate.channel_username || duplicate.channel_chat_id} уже добавлен в базу`);
  }

  const id = `tgch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const isActive = input.isActive !== undefined ? Boolean(input.isActive) : true;
  const defaultCategory = String(input.defaultCategory || '').trim();
  const authorName = String(input.authorName || '').trim();

  await executeProTalkRun(
    `INSERT INTO blog_telegram_channels (
       id, channel_username, channel_chat_id, channel_title, default_category, author_name,
       is_active, posts_count, last_post_url, created_at, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, 0, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [id, finalUsername, finalChatId, finalTitle, defaultCategory, authorName, isActive]
  );

  await syncLegacyChannelFilterMirror();

  const created = await executeProTalkQuery<any>(`SELECT * FROM blog_telegram_channels WHERE id = $1 LIMIT 1`, [id]);
  return {
    channel: mapChannelRow(created[0]),
    telegramProbe: probe
  };
}

export async function updateBlogTelegramChannel(
  id: string,
  updates: {
    handle?: string;
    channel_username?: string;
    channel_title?: string;
    default_category?: string;
    author_name?: string;
    is_active?: boolean;
  }
): Promise<{ channel: BlogTelegramChannel; telegramProbe?: TelegramChannelProbe }> {
  await ensureBlogTelegramChannelsTable();

  const existingRows = await executeProTalkQuery<any>(`SELECT * FROM blog_telegram_channels WHERE id = $1 LIMIT 1`, [id]);
  if (!existingRows || existingRows.length === 0) {
    throw new Error('Канал не найден в базе данных');
  }
  const current = existingRows[0];

  const rawNewHandle = updates.handle !== undefined ? updates.handle : updates.channel_username;
  let nextUsername = String(current.channel_username || '');
  let nextChatId = String(current.channel_chat_id || '');
  let nextTitle = updates.channel_title !== undefined ? String(updates.channel_title).trim() : String(current.channel_title || '');
  let telegramProbe: TelegramChannelProbe | undefined;

  if (rawNewHandle !== undefined) {
    const parsed = parseChannelHandleInput(rawNewHandle);
    const normalizedOldUser = nextUsername.replace(/^@/, '').toLowerCase();
    const handleActuallyChanged =
      (parsed.username && parsed.username.replace(/^@/, '').toLowerCase() !== normalizedOldUser) ||
      (parsed.chatId && parsed.chatId !== nextChatId);

    if (handleActuallyChanged) {
      const otherRows = await executeProTalkQuery<any>(`SELECT * FROM blog_telegram_channels WHERE id != $1`, [id]);
      telegramProbe = await probeTelegramChannel(parsed.lookupTarget);

      nextUsername = telegramProbe.ok && telegramProbe.username ? telegramProbe.username : parsed.username;
      // Critical: if handle changed and probe failed, clear stale chat_id so we don't keep matching the old channel
      nextChatId = telegramProbe.ok && telegramProbe.chatId ? telegramProbe.chatId : parsed.chatId || '';

      const conflict = (otherRows || []).find((r: any) => {
        const rUser = String(r.channel_username || '').replace(/^@/, '').toLowerCase();
        const rChat = String(r.channel_chat_id || '').trim();
        if (nextUsername && rUser && rUser === nextUsername.replace(/^@/, '').toLowerCase()) return true;
        if (nextChatId && rChat && rChat === nextChatId) return true;
        return false;
      });
      if (conflict) {
        throw new Error(`Канал ${conflict.channel_username || conflict.channel_chat_id} уже есть в другой записи`);
      }

      if (updates.channel_title === undefined || !String(updates.channel_title).trim()) {
        nextTitle =
          (telegramProbe.ok && telegramProbe.title) ||
          nextUsername ||
          nextChatId ||
          nextTitle;
      }
    }
  }

  const nextCategory =
    updates.default_category !== undefined ? String(updates.default_category).trim() : String(current.default_category || '');
  const nextAuthor =
    updates.author_name !== undefined ? String(updates.author_name).trim() : String(current.author_name || '');
  const nextActive = updates.is_active !== undefined ? Boolean(updates.is_active) : current.is_active !== false;

  await executeProTalkRun(
    `UPDATE blog_telegram_channels
     SET channel_username = $1,
         channel_chat_id = $2,
         channel_title = $3,
         default_category = $4,
         author_name = $5,
         is_active = $6,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $7`,
    [nextUsername, nextChatId, nextTitle || nextUsername || nextChatId, nextCategory, nextAuthor, nextActive, id]
  );

  await syncLegacyChannelFilterMirror();

  const updated = await listBlogTelegramChannels();
  const found = updated.find((c) => c.id === id) || mapChannelRow(current);
  return { channel: found, telegramProbe };
}

export async function verifyBlogTelegramChannel(id: string): Promise<{
  channel: BlogTelegramChannel;
  telegramProbe: TelegramChannelProbe;
}> {
  await ensureBlogTelegramChannelsTable();
  const rows = await executeProTalkQuery<any>(`SELECT * FROM blog_telegram_channels WHERE id = $1 LIMIT 1`, [id]);
  if (!rows || rows.length === 0) {
    throw new Error('Канал не найден в базе данных');
  }
  const current = rows[0];
  const lookup = String(current.channel_username || current.channel_chat_id || '').trim();
  if (!lookup) {
    throw new Error('У записи не указан адрес или Telegram ID');
  }

  const probe = await probeTelegramChannel(lookup);
  if (probe.ok) {
    const nextUsername = probe.username || String(current.channel_username || '');
    const nextChatId = probe.chatId || String(current.channel_chat_id || '');
    const nextTitle = probe.title || String(current.channel_title || nextUsername || nextChatId);

    await executeProTalkRun(
      `UPDATE blog_telegram_channels
       SET channel_username = $1,
           channel_chat_id = $2,
           channel_title = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      [nextUsername, nextChatId, nextTitle, id]
    );
    await syncLegacyChannelFilterMirror();
  }

  const all = await listBlogTelegramChannels();
  return {
    channel: all.find((c) => c.id === id) || mapChannelRow(current),
    telegramProbe: probe
  };
}

export async function deleteBlogTelegramChannel(id: string): Promise<void> {
  await ensureBlogTelegramChannelsTable();
  await executeProTalkRun(`DELETE FROM blog_telegram_channels WHERE id = $1`, [id]);
  await syncLegacyChannelFilterMirror();
}

export async function matchAndRecordIncomingChannel(chat: any): Promise<{
  matched: boolean;
  active: boolean;
  totalChannels: number;
  channel?: BlogTelegramChannel;
}> {
  await ensureBlogTelegramChannelsTable();
  const rows = await executeProTalkQuery<any>(`SELECT * FROM blog_telegram_channels ORDER BY created_at ASC`);
  const totalChannels = rows ? rows.length : 0;

  if (!chat || totalChannels === 0) {
    return { matched: false, active: false, totalChannels };
  }

  const incomingChatId = String(chat.id || '').trim();
  const incomingUsername = chat.username ? `@${String(chat.username).replace(/^@/, '')}` : '';
  const incomingUserKey = incomingUsername.replace(/^@/, '').toLowerCase();
  const incomingTitle = String(chat.title || incomingUsername || incomingChatId);

  // 1. Prefer username match first (handles cases where an admin reused a row for another @channel)
  let matchedRow = incomingUserKey
    ? rows.find((r: any) => String(r.channel_username || '').replace(/^@/, '').toLowerCase() === incomingUserKey)
    : undefined;

  // 2. Otherwise match by immutable Telegram chat_id (automatically handles Telegram channel @username renames!)
  if (!matchedRow && incomingChatId) {
    matchedRow = rows.find((r: any) => String(r.channel_chat_id || '').trim() === incomingChatId);
  }

  if (!matchedRow) {
    return { matched: false, active: false, totalChannels };
  }

  const isActive = matchedRow.is_active !== false;

  // Auto-sync updated username / chat_id / title back into DB if Telegram channel changed
  if (isActive) {
    const storedUser = String(matchedRow.channel_username || '');
    const storedChatId = String(matchedRow.channel_chat_id || '');
    const storedTitle = String(matchedRow.channel_title || '');
    const needsMetaSync =
      (incomingChatId && incomingChatId !== storedChatId) ||
      (incomingUsername && incomingUsername.toLowerCase() !== storedUser.toLowerCase()) ||
      (incomingTitle && incomingTitle !== storedTitle && storedTitle === storedUser);

    if (needsMetaSync) {
      await executeProTalkRun(
        `UPDATE blog_telegram_channels
         SET channel_chat_id = COALESCE(NULLIF($1, ''), channel_chat_id),
             channel_username = COALESCE(NULLIF($2, ''), channel_username),
             channel_title = COALESCE(NULLIF($3, ''), channel_title),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4`,
        [incomingChatId, incomingUsername, incomingTitle, matchedRow.id]
      ).catch(() => {});

      matchedRow = {
        ...matchedRow,
        channel_chat_id: incomingChatId || matchedRow.channel_chat_id,
        channel_username: incomingUsername || matchedRow.channel_username,
        channel_title: incomingTitle || matchedRow.channel_title
      };
      if (incomingUsername && incomingUsername.toLowerCase() !== storedUser.toLowerCase()) {
        void syncLegacyChannelFilterMirror().catch(() => {});
      }
    }
  }

  return {
    matched: true,
    active: isActive,
    totalChannels,
    channel: mapChannelRow(matchedRow)
  };
}

export async function recordChannelPostSynced(
  channelId: string,
  postUrl: string,
  incrementCount = true
): Promise<void> {
  if (!channelId) return;
  await executeProTalkRun(
    `UPDATE blog_telegram_channels
     SET posts_count = CASE WHEN $3 THEN posts_count + 1 ELSE posts_count END,
         last_post_url = CASE WHEN $1 != '' THEN $1 ELSE last_post_url END,
         last_synced_at = CURRENT_TIMESTAMP,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2`,
    [postUrl || '', channelId, incrementCount]
  ).catch(() => {});
}
