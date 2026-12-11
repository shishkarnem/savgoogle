import { executeQuery, query, updateSyncTableCache } from '../../db/database';

export const PROXY_PRESETS = {
  dialog_ai: 'https://eu1.account.dialog.ai.atiks.org',
  direct: 'https://api.telegram.org'
};

export interface TelegramBotConfig {
  botToken: string;
  botUsername: string;
  proxyType: 'dialog_ai' | 'custom_cloudflare' | 'direct';
  apiBaseUrl: string;
  adminTelegramId: string;
}

export function cleanTelegramBaseUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return PROXY_PRESETS.dialog_ai;
  let u = rawUrl.trim().replace(/\/+$/, '');
  u = u.replace(/\/bot[^/]+.*$/i, '');
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  return u;
}

export function normalizeTelegramBotToken(rawToken: string): string {
  if (!rawToken || typeof rawToken !== 'string') return '';
  let t = rawToken.trim();
  if (/^bot\d+:/i.test(t)) {
    t = t.slice(3);
  }
  return t.trim();
}

function getDefaultTelegramBotConfig(): TelegramBotConfig {
  const envToken = normalizeTelegramBotToken(process.env.TELEGRAM_BOT_TOKEN || '');
  const envAdminChat = process.env.TELEGRAM_ADMIN_CHAT_ID;
  const envApiBase = process.env.TELEGRAM_API_BASE;

  return {
    botToken: envToken || '7656117989:AAFg2ThSRkaHFFOUp0EmxU3kMSBbIgrRn6o',
    botUsername: '@SAV_AIbot',
    proxyType: 'dialog_ai',
    apiBaseUrl: envApiBase ? cleanTelegramBaseUrl(envApiBase) : PROXY_PRESETS.dialog_ai,
    adminTelegramId: (envAdminChat || '169262990').trim()
  };
}

function mapTelegramConfigRow(cfg: any, defaultConfig: TelegramBotConfig): TelegramBotConfig {
  let parsed: Record<string, any> = {};
  if (cfg?.config_json) {
    try {
      parsed = typeof cfg.config_json === 'string' ? JSON.parse(cfg.config_json) : cfg.config_json;
    } catch (_) {}
  }

  const rawToken = normalizeTelegramBotToken(cfg?.bot_token || parsed?.botToken || defaultConfig.botToken);
  const rawUsername = String(cfg?.bot_username || parsed?.botUsername || cfg?.bot_name || defaultConfig.botUsername).trim();
  const rawProxyType = (cfg?.proxy_type || parsed?.proxyType || defaultConfig.proxyType) as TelegramBotConfig['proxyType'];
  const rawBaseUrl = cleanTelegramBaseUrl(cfg?.api_base_url || parsed?.apiBaseUrl || defaultConfig.apiBaseUrl);
  const rawAdminId = String(cfg?.admin_chat_id || parsed?.adminTelegramId || defaultConfig.adminTelegramId).trim();

  return {
    botToken: rawToken || defaultConfig.botToken,
    botUsername: rawUsername || defaultConfig.botUsername,
    proxyType: rawProxyType,
    apiBaseUrl: rawBaseUrl,
    adminTelegramId: rawAdminId || defaultConfig.adminTelegramId
  };
}

function pickPreferredTelegramConfigRow(rows: any[]): any | null {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const nonParserRows = rows.filter((r: any) => r && r.id !== 'blog_channel_parser_bot');
  const candidateRows = nonParserRows.length > 0 ? nonParserRows : rows;
  const activeRows = candidateRows.filter(
    (r: any) =>
      r &&
      (r.is_active === 1 || r.is_active === true || r.is_active === '1' || r.is_active === undefined || r.is_active === null)
  );
  const pool = activeRows.length > 0 ? activeRows : candidateRows;
  return pool.find((r: any) => r.id === 'sales_alert_bot') || pool[0];
}

export function getTelegramBotConfig(): TelegramBotConfig {
  const defaultConfig = getDefaultTelegramBotConfig();

  try {
    const rows = executeQuery('SELECT * FROM telegram_bot_config WHERE is_active = 1 LIMIT 10');
    const cfg = pickPreferredTelegramConfigRow(rows);
    if (cfg) {
      return mapTelegramConfigRow(cfg, defaultConfig);
    }

    const bRows = executeQuery('SELECT token FROM bot_settings LIMIT 1');
    if (bRows && bRows.length > 0 && bRows[0].token) {
      defaultConfig.botToken = normalizeTelegramBotToken(bRows[0].token) || defaultConfig.botToken;
    }
  } catch (e) {
    console.error('[getTelegramBotConfig Error]', e);
  }

  return defaultConfig;
}

export async function getTelegramBotConfigAsync(): Promise<TelegramBotConfig> {
  const defaultConfig = getDefaultTelegramBotConfig();

  try {
    const rows = await query<any>(
      `SELECT * FROM telegram_bot_config ORDER BY CASE WHEN id = 'sales_alert_bot' THEN 0 ELSE 1 END, updated_at DESC NULLS LAST LIMIT 20`
    );
    if (Array.isArray(rows) && rows.length > 0) {
      updateSyncTableCache('telegram_bot_config', rows);
      const cfg = pickPreferredTelegramConfigRow(rows);
      if (cfg) {
        return mapTelegramConfigRow(cfg, defaultConfig);
      }
    }
  } catch (e) {
    console.error('[getTelegramBotConfigAsync Error]', e);
  }

  return getTelegramBotConfig();
}

export async function verifyTelegramBotToken(
  botToken: string,
  apiBaseUrl?: string
): Promise<{ ok: boolean; username?: string; firstName?: string; botId?: number; error?: string }> {
  const token = normalizeTelegramBotToken(botToken);
  if (!token || !token.includes(':')) {
    return { ok: false, error: 'Некорректный формат токена Telegram бота' };
  }

  const primaryBase = cleanTelegramBaseUrl(apiBaseUrl || PROXY_PRESETS.dialog_ai);
  const fallbackBase = primaryBase.includes('dialog.ai') ? PROXY_PRESETS.direct : PROXY_PRESETS.dialog_ai;
  const bases = primaryBase === fallbackBase ? [primaryBase] : [primaryBase, fallbackBase];

  let lastError = 'Не удалось подключиться к Telegram Bot API';
  for (const base of bases) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(`${base}/bot${token}/getMe`, { signal: controller.signal });
      clearTimeout(timer);
      const data: any = await res.json().catch(() => null);
      if (res.ok && data?.ok && data?.result) {
        return {
          ok: true,
          username: data.result.username ? `@${data.result.username}` : undefined,
          firstName: data.result.first_name,
          botId: data.result.id
        };
      }
      lastError = data?.description || `HTTP ${res.status}`;
    } catch (err: any) {
      clearTimeout(timer);
      lastError = err?.message || 'Timeout';
    }
  }

  return { ok: false, error: lastError };
}

export function getBotConfig(): { botToken: string; adminChatId: string } {
  const cfg = getTelegramBotConfig();
  return {
    botToken: cfg.botToken,
    adminChatId: cfg.adminTelegramId
  };
}

export async function getBotConfigAsync(): Promise<{ botToken: string; adminChatId: string; apiBaseUrl: string }> {
  const cfg = await getTelegramBotConfigAsync();
  return {
    botToken: cfg.botToken,
    adminChatId: cfg.adminTelegramId,
    apiBaseUrl: cfg.apiBaseUrl
  };
}
