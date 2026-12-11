import { getOne, getAll, runSql, executeQuery, updateSyncTableCache } from '../../db/database';

export interface MemePost {
  id: string;
  target_audience: 'clients' | 'partners';
  title: string;
  subtitle?: string | null;
  text_rich: string;
  image_url: string | null;
  image_prompt: string | null;
  status: 'draft' | 'approved' | 'scheduled' | 'sent' | 'cancelled';
  scheduled_for: string | null;
  admin_test_sent_at: string | null;
  recipients_total: number;
  recipients_sent: number;
  recipients_blocked: number;
  recipients_failed: number;
  created_at: string;
  updated_at: string;
}

export interface MemeAutopilotConfig {
  id: string;
  is_active: number;
  interval_days: number;
  generation_hour_msk: number;
  generation_minute_msk: number;
  send_window_start_hour_msk: number;
  send_window_end_hour_msk: number;
  admin_telegram_id: string;
  last_generation_at: string | null;
  last_dispatch_at: string | null;
  updated_at: string;
}

export interface AutopilotProgressState {
  isActive: boolean;
  step: number;
  totalSteps: number;
  stageName: string;
  detail: string;
  percent: number;
  currentAudience: 'clients' | 'partners' | 'cycle' | 'idle';
  lastClientPost?: MemePost;
  lastPartnerPost?: MemePost;
  error?: string;
  startedAt?: number;
  completedAt?: number;
}

const DEFAULT_CONFIG: MemeAutopilotConfig = {
  id: 'primary',
  is_active: 0,
  interval_days: 7,
  generation_hour_msk: 7,
  generation_minute_msk: 0,
  send_window_start_hour_msk: 10,
  send_window_end_hour_msk: 17,
  admin_telegram_id: '169262990',
  last_generation_at: null,
  last_dispatch_at: null,
  updated_at: new Date().toISOString()
};

let autopilotProgress: AutopilotProgressState = {
  isActive: false,
  step: 0,
  totalSteps: 3,
  stageName: 'Ожидание запуска',
  detail: 'Автопилот готов к работе',
  percent: 0,
  currentAudience: 'idle'
};

export function getMskDate(): Date {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + 3600000 * 3);
}

export function normalizeConfigRow(row: any): MemeAutopilotConfig {
  const isActive = row.is_active === true || Number(row.is_active) === 1 || String(row.is_active).toLowerCase() === 'true';
  return {
    id: row.id || 'primary',
    is_active: isActive ? 1 : 0,
    interval_days: Number(row.interval_days) || 7,
    generation_hour_msk: row.generation_hour_msk !== undefined ? Number(row.generation_hour_msk) : 7,
    generation_minute_msk: row.generation_minute_msk !== undefined ? Number(row.generation_minute_msk) : 0,
    send_window_start_hour_msk: row.send_window_start_hour_msk !== undefined ? Number(row.send_window_start_hour_msk) : 10,
    send_window_end_hour_msk: row.send_window_end_hour_msk !== undefined ? Number(row.send_window_end_hour_msk) : 17,
    admin_telegram_id: String(row.admin_telegram_id || '169262990').trim(),
    last_generation_at: row.last_generation_at || null,
    last_dispatch_at: row.last_dispatch_at || null,
    updated_at: row.updated_at || new Date().toISOString()
  };
}

export function getMemeAutopilotConfig(): MemeAutopilotConfig {
  try {
    const rows = executeQuery<MemeAutopilotConfig>("SELECT * FROM meme_autopilot_config WHERE id = 'primary'");
    if (rows && rows.length > 0) {
      return normalizeConfigRow(rows[0]);
    }
  } catch (err) {
    console.error('[Meme Autopilot] Error fetching config:', err);
  }
  return DEFAULT_CONFIG;
}

export async function getMemeAutopilotConfigAsync(): Promise<MemeAutopilotConfig> {
  try {
    const row = await getOne<MemeAutopilotConfig>("SELECT * FROM meme_autopilot_config WHERE id = 'primary'");
    if (row) {
      const normalized = normalizeConfigRow(row);
      updateSyncTableCache('meme_autopilot_config', [normalized]);
      return normalized;
    }
  } catch (err) {
    console.error('[Meme Autopilot] Error fetching config async:', err);
  }
  return getMemeAutopilotConfig();
}

export async function updateMemeAutopilotConfigAsync(
  updates: Partial<MemeAutopilotConfig>
): Promise<MemeAutopilotConfig> {
  const current = await getMemeAutopilotConfigAsync();
  const updated: MemeAutopilotConfig = {
    ...current,
    ...updates,
    is_active: updates.is_active !== undefined ? Number(Boolean(updates.is_active === 1 || (updates.is_active as any) === true)) : current.is_active,
    interval_days: updates.interval_days !== undefined ? Number(updates.interval_days) : current.interval_days,
    generation_hour_msk: updates.generation_hour_msk !== undefined ? Number(updates.generation_hour_msk) : current.generation_hour_msk,
    generation_minute_msk: updates.generation_minute_msk !== undefined ? Number(updates.generation_minute_msk) : current.generation_minute_msk,
    send_window_start_hour_msk: updates.send_window_start_hour_msk !== undefined ? Number(updates.send_window_start_hour_msk) : current.send_window_start_hour_msk,
    send_window_end_hour_msk: updates.send_window_end_hour_msk !== undefined ? Number(updates.send_window_end_hour_msk) : current.send_window_end_hour_msk,
    admin_telegram_id: updates.admin_telegram_id !== undefined ? String(updates.admin_telegram_id).trim() : current.admin_telegram_id,
    updated_at: new Date().toISOString()
  };

  try {
    await runSql(
      `
      INSERT INTO meme_autopilot_config (
        id, is_active, interval_days, generation_hour_msk, generation_minute_msk,
        send_window_start_hour_msk, send_window_end_hour_msk, admin_telegram_id,
        last_generation_at, last_dispatch_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET
        is_active = EXCLUDED.is_active,
        interval_days = EXCLUDED.interval_days,
        generation_hour_msk = EXCLUDED.generation_hour_msk,
        generation_minute_msk = EXCLUDED.generation_minute_msk,
        send_window_start_hour_msk = EXCLUDED.send_window_start_hour_msk,
        send_window_end_hour_msk = EXCLUDED.send_window_end_hour_msk,
        admin_telegram_id = EXCLUDED.admin_telegram_id,
        last_generation_at = EXCLUDED.last_generation_at,
        last_dispatch_at = EXCLUDED.last_dispatch_at,
        updated_at = EXCLUDED.updated_at
    `,
      [
        updated.id,
        updated.is_active,
        updated.interval_days,
        updated.generation_hour_msk,
        updated.generation_minute_msk,
        updated.send_window_start_hour_msk,
        updated.send_window_end_hour_msk,
        updated.admin_telegram_id,
        updated.last_generation_at,
        updated.last_dispatch_at,
        updated.updated_at
      ]
    );
    updateSyncTableCache('meme_autopilot_config', [updated]);
    console.log('[Meme Autopilot] Config saved to BD ProTalk:', updated);
  } catch (err) {
    console.error('[Meme Autopilot] Error updating config:', err);
  }

  return updated;
}

export async function getMemeBotCredentialsAsync(
  target: 'clients' | 'partners'
): Promise<{ botToken: string; botUsername: string }> {
  if (target === 'partners') {
    try {
      const botRows = await getAll<{ id?: string; token?: string; bot_username?: string }>(
        'SELECT id, token, bot_username FROM bot_settings LIMIT 10'
      );
      const partnerBot = botRows.find(
        b => b.id === 'partner_bot' || (b.bot_username && b.bot_username.toLowerCase().includes('partner'))
      );
      if (partnerBot?.token) {
        return {
          botToken: partnerBot.token.trim(),
          botUsername: partnerBot.bot_username || '@SAVPartnerBot'
        };
      }
      const tgCfg = await getAll<{ id?: string; bot_token?: string; bot_name?: string }>(
        'SELECT id, bot_token, bot_name FROM telegram_bot_config LIMIT 10'
      );
      const partnerCfg = tgCfg.find(
        c => c.id === 'partner_bot' || (c.bot_name && c.bot_name.toLowerCase().includes('partner'))
      );
      if (partnerCfg?.bot_token) {
        return {
          botToken: partnerCfg.bot_token.trim(),
          botUsername: '@SAVPartnerBot'
        };
      }
    } catch (_) {}
    return {
      botToken: process.env.PARTNER_BOT_TOKEN || '7595652062:AAHeybK-qt5Fcv2yCuhDx6sd3idfT8MdVZo',
      botUsername: '@SAVPartnerBot'
    };
  }

  try {
    const cBot = await getOne<{ bot_token: string; bot_name?: string }>(
      "SELECT bot_token, bot_name FROM telegram_bot_config WHERE is_active = 1 AND id != 'blog_channel_parser_bot' ORDER BY CASE WHEN id = 'sales_alert_bot' THEN 0 ELSE 1 END LIMIT 1"
    );
    if (cBot?.bot_token) {
      return {
        botToken: cBot.bot_token.trim(),
        botUsername: '@SAV_AI_Sales_Bot'
      };
    }
  } catch (_) {}
  return {
    botToken: process.env.TELEGRAM_BOT_TOKEN || '7656117989:AAFg2ThSRkaHFFOUp0EmxU3kMSBbIgrRn6o',
    botUsername: '@SAV_AI_Sales_Bot'
  };
}

export function getMemeInlineKeyboard(target: 'clients' | 'partners') {
  if (target === 'partners') {
    return {
      inline_keyboard: [
        [{ text: '✨ Твой ИИ-Партнер', url: 'https://t.me/SAVPartnerBot/app?startapp=crm' }],
        [{ text: '💼 Партнерский кабинет', url: 'https://savbot.ru/partner' }]
      ]
    };
  }
  return {
    inline_keyboard: [
      [{ text: '🚀 Хочу ИИ-бизнес', url: 'https://t.me/SAV_AI_Sales_Bot/app?startapp=calc' }],
      [{ text: '🌐 Открыть SAV AI', url: 'https://savbot.ru' }]
    ]
  };
}

export function getAutopilotProgress(): AutopilotProgressState {
  return autopilotProgress;
}

export function updateAutopilotProgress(patch: Partial<AutopilotProgressState>) {
  autopilotProgress = { ...autopilotProgress, ...patch };
}
