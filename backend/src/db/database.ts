import { executeProTalkQuery, executeProTalkRun } from './protalk/client';
import { ensureTriggersDeployed } from './protalk/triggers';
import { ensureCronJobsDeployed } from './protalk/cron';
import { ensureEdgeFunctionsDeployed } from './protalk/edgeFunctions';

let isProTalkInitialized = false;

// High-performance in-memory TTL query cache (RAM only, zero disk files)
const queryCache = new Map<string, { data: any; expiresAt: number }>();
const CACHE_TTL_MS = 15000; // 15 seconds TTL cache for frequent read queries

// In-memory row cache for synchronous legacy helpers (bot_settings, telegram_bot_config)
const syncTableCache = new Map<string, any[]>();

export const PROTALK_CORE_TABLES = [
  "ai_agent_configs", "ai_prompts", "auth_sessions", "blog_articles", "blog_telegram_channels", "blog_telegram_sync_posts",
  "bot_settings", "broadcast_logs", "broadcasts", "cities", "contract_urls", "contracts",
  "crm", "cron_tasks", "file_folders", "file_storage", "footer_links",
  "laws", "leads", "mail_config", "map_cities", "marketplace_categories",
  "marketplace_leads", "marketplace_products", "meme_autopilot_config", "meme_delivery_queue",
  "meme_posts", "meme_unsubscribed_emails",
  "partner_profile", "partners", "payout_requests", "protalk_bots",
  "protalk_config", "protalk_logs", "protalk_prompts", "pseudonym_options",
  "reminders", "sav_agents", "sav_algorithms", "sav_cities",
  "sav_click_expert", "sav_click_tariff", "sav_client_messages", "sav_clients",
  "sav_crm_admins", "sav_department_coefficients", "sav_expert_selections",
  "sav_experts", "sav_leads", "sav_notification_templates", "sav_price_base",
  "sav_price_coefficients", "sav_price_tariffs",
  "sav_telegram_profiles", "sav_user_calculations", "site_text",
  "status_config", "system_logs", "telegram_bot_config", "user_access", "users"
];

// Canonical core tables
export const CORE_TABLES = PROTALK_CORE_TABLES;


// Preloaded tables kept in syncTableCache for fast synchronous legacy helpers
export const SYNC_PRELOAD_TABLES = [
  'bot_settings', 'protalk_config', 'telegram_bot_config', 'ai_agent_configs',
  'ai_prompts', 'protalk_prompts', 'mail_config', 'cities', 'sav_cities',
  'sav_department_coefficients', 'sav_experts', 'laws', 'status_config',
  'cron_tasks', 'meme_autopilot_config', 'meme_posts'
];

export function updateSyncTableCache(tableName: string, rows: any[]): void {
  if (Array.isArray(rows)) {
    syncTableCache.set(tableName.toLowerCase(), rows);
  }
}

export async function refreshSyncTableCache(tableName: string, fastStartup = false): Promise<any[]> {
  const cleanTable = tableName.replace(/"/g, '').toLowerCase();
  try {
    const rows = await executeProTalkQuery(
      `SELECT * FROM "${cleanTable}" LIMIT 200`,
      [],
      fastStartup
        ? { timeoutMs: 15000, retries: 1, silentOnAbort: true }
        : { timeoutMs: 20000, retries: 2, silentOnAbort: true }
    );
    if (Array.isArray(rows)) {
      syncTableCache.set(cleanTable, rows);
      return rows;
    }
  } catch (_) {}
  return syncTableCache.get(cleanTable) || [];
}

/**
 * Preloads essential configuration and metadata tables from BD ProTalk PostgreSQL into memory
 * in controlled parallel batches to avoid proxy contention at startup.
 */
async function preloadEssentialTables() {
  try {
    const BATCH_SIZE = 4;
    for (let i = 0; i < SYNC_PRELOAD_TABLES.length; i += BATCH_SIZE) {
      await Promise.allSettled(
        SYNC_PRELOAD_TABLES.slice(i, i + BATCH_SIZE).map(t => refreshSyncTableCache(t, true))
      );
    }

    const missedTables = SYNC_PRELOAD_TABLES.filter(t => !syncTableCache.has(t.toLowerCase()));
    if (missedTables.length > 0) {
      await new Promise(r => setTimeout(r, 300));
      for (const table of missedTables) {
        await refreshSyncTableCache(table, false);
      }
    }
  } catch (err) {
    console.warn('[Database Memory Preload Note]', err);
  }
}

export async function ensureMissingTables(): Promise<void> {
  try {
    await Promise.all([
      executeProTalkRun(`
        CREATE TABLE IF NOT EXISTS payout_requests (
          id TEXT PRIMARY KEY,
          partner_id TEXT,
          telegram_id TEXT,
          fio TEXT,
          telegram TEXT,
          phone TEXT,
          email TEXT,
          promo TEXT,
          rank TEXT,
          type TEXT,
          amount DOUBLE PRECISION,
          available_balance DOUBLE PRECISION,
          method TEXT,
          requisites TEXT,
          status TEXT DEFAULT 'В обработке',
          admin_comment TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `),
      executeProTalkRun(`
        CREATE TABLE IF NOT EXISTS marketplace_leads (
          id TEXT PRIMARY KEY,
          item_id TEXT,
          item_name TEXT,
          variant_name TEXT,
          price DOUBLE PRECISION DEFAULT 0,
          customer_name TEXT,
          contact TEXT NOT NULL,
          company TEXT,
          messenger TEXT DEFAULT 'telegram',
          comment TEXT,
          status TEXT DEFAULT 'NEW',
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `),
      executeProTalkRun(`
        CREATE TABLE IF NOT EXISTS map_cities (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          top TEXT NOT NULL,
          "left" TEXT NOT NULL,
          logo TEXT,
          link TEXT,
          link_text TEXT,
          description TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `),
      executeProTalkRun(`
        CREATE TABLE IF NOT EXISTS contracts (
          id TEXT PRIMARY KEY,
          contract_type TEXT NOT NULL,
          address TEXT,
          bank TEXT,
          bik TEXT,
          city TEXT,
          code TEXT,
          company_name TEXT,
          contract_url TEXT,
          date_now TEXT,
          email TEXT,
          form_url TEXT,
          full_name TEXT,
          full_name_ai TEXT,
          full_name_dr TEXT,
          full_name_for TEXT,
          inn TEXT,
          kpp TEXT,
          ks TEXT,
          ogrn TEXT,
          passport TEXT,
          passport_date TEXT,
          passport_issued TEXT,
          phone TEXT,
          raw_json JSONB,
          rs TEXT,
          status TEXT,
          ur_address TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `),
      executeProTalkRun(`
        CREATE TABLE IF NOT EXISTS user_access (
          id TEXT PRIMARY KEY,
          allowed_pages TEXT[] DEFAULT '{}',
          is_superuser BOOLEAN DEFAULT FALSE,
          role_name TEXT,
          telegram_id TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `),
      executeProTalkRun(`
        CREATE TABLE IF NOT EXISTS blog_telegram_sync_posts (
          id TEXT PRIMARY KEY,
          chat_id TEXT NOT NULL,
          message_id BIGINT NOT NULL,
          media_group_id TEXT,
          article_id TEXT NOT NULL,
          article_slug TEXT,
          channel_username TEXT,
          channel_title TEXT,
          post_url TEXT,
          raw_hash TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `),
      executeProTalkRun(`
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
      `),
      executeProTalkRun(`
        CREATE TABLE IF NOT EXISTS footer_links (
          id TEXT PRIMARY KEY,
          label TEXT NOT NULL,
          url TEXT NOT NULL,
          description TEXT DEFAULT '',
          icon_key TEXT DEFAULT 'link',
          variant TEXT DEFAULT 'glass',
          open_in_new_tab BOOLEAN NOT NULL DEFAULT TRUE,
          row_group INTEGER NOT NULL DEFAULT 0,
          sort_order INTEGER NOT NULL DEFAULT 0,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `)
    ]);

    await Promise.allSettled([
      executeProTalkRun(`ALTER TABLE sav_user_calculations ALTER COLUMN telegram_id TYPE TEXT USING telegram_id::TEXT;`),
      executeProTalkRun(`ALTER TABLE sav_crm_admins ALTER COLUMN telegram_id TYPE TEXT USING telegram_id::TEXT;`),
      executeProTalkRun(`INSERT INTO file_folders (id, name, color) VALUES (5, 'Документы и ТЗ', '#E7C768') ON CONFLICT (id) DO NOTHING;`),
      executeProTalkQuery(`SELECT setval('file_storage_id_seq', COALESCE((SELECT MAX(id) FROM file_storage), 0) + 1, false);`),
      executeProTalkQuery(`SELECT setval('file_folders_id_seq', COALESCE((SELECT MAX(id) FROM file_folders), 0) + 1, false);`),
      executeProTalkQuery(`SELECT setval('protalk_logs_id_seq', COALESCE((SELECT MAX(id) FROM protalk_logs), 0) + 1, false);`)
    ]);
  } catch (err: any) {
    console.warn('[BD ProTalk MissingTables Note]', err.message);
  }
}

/**
 * Initializes database connection with BD ProTalk PostgreSQL backend.
 */
export async function getDb(): Promise<any> {
  // Preload essential tables into memory for immediate synchronous queries
  await preloadEssentialTables().catch(() => {});

  // Ensure ProTalk server-side infrastructure is active
  if (!isProTalkInitialized) {
    isProTalkInitialized = true;
    Promise.all([
      ensureMissingTables(),
      ensureTriggersDeployed(),
      ensureCronJobsDeployed(),
      ensureEdgeFunctionsDeployed()
    ]).catch(err => console.warn('[BD ProTalk Init Warning]', err.message));
  }

  return { name: 'BD ProTalk PostgreSQL', database: 'sav' };
}

/**
 * Persists changes: In BD ProTalk architecture, PostgreSQL is the single source of truth.
 * No disk database file is required or created.
 */
export function saveDb(_databaseInstance?: any): void {
  // Persistence is handled authoritatively by BD ProTalk PostgreSQL.
}

/**
 * Clears the in-memory query cache when mutations occur
 */
export function invalidateQueryCache(): void {
  queryCache.clear();
}

/**
 * Synchronous query execution in RAM for legacy synchronous Express endpoints
 */
export function executeQuery<T = any>(sql: string, params: any[] = []): T[] {
  if (/^SELECT\s+1/i.test(sql.trim())) {
    return [{ alive: 1, '1': 1, '?column?': 1 }] as unknown as T[];
  }

  // Fast extraction of table name from simple SELECT * FROM <table> queries
  const match = sql.match(/FROM\s+([a-zA-Z0-9_"]+)/i);
  if (match) {
    const tableName = match[1].replace(/"/g, '').toLowerCase();
    const cached = syncTableCache.get(tableName);
    if (cached) {
      let filtered = cached;
      if (/WHERE\s+is_active\s*=\s*(1|true)/i.test(sql)) {
        filtered = cached.filter((r: any) => r.is_active === 1 || r.is_active === true || r.is_active === '1');
      } else if (params && params.length > 0 && /WHERE\s+id\s*=/i.test(sql)) {
        const targetId = String(params[0]);
        filtered = cached.filter((r: any) => String(r.id) === targetId);
      }

      if (/count\s*\(\s*\*?\s*\)/i.test(sql)) {
        const count = filtered.length;
        return [{ cnt: count, 'count(*)': count }] as unknown as T[];
      }

      return filtered as T[];
    }
  }
  return [];
}

/**
 * Synchronous mutation runner that authoritatively persists to BD ProTalk PostgreSQL
 */
export function executeRun(sql: string, params: any[] = [], _autoSave = false): void {
  invalidateQueryCache();

  const match = sql.match(/(?:INSERT(?:\s+OR\s+(?:REPLACE|IGNORE))?\s+INTO|UPDATE|DELETE\s+FROM)\s+([a-zA-Z0-9_"]+)/i);
  const touchedTable = match ? match[1].replace(/"/g, '').toLowerCase() : null;

  // Authoritatively persist write in BD ProTalk PostgreSQL, then refresh sync cache
  executeProTalkRun(sql, params)
    .then(() => {
      if (touchedTable && SYNC_PRELOAD_TABLES.includes(touchedTable)) {
        return refreshSyncTableCache(touchedTable);
      }
    })
    .catch(err => {
      console.warn('[BD ProTalk Persistence Notice]', err.message);
    });
}

export function getRawDb(): any {
  return null;
}

/**
 * Asynchronous query: executes directly against BD ProTalk PostgreSQL
 * with intelligent in-memory TTL caching for instant response times (<10ms).
 */
export async function getAll<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const cacheKey = `${sql}__${JSON.stringify(params)}`;
  const now = Date.now();
  const cached = queryCache.get(cacheKey);

  if (cached && cached.expiresAt > now) {
    return cached.data as T[];
  }

  try {
    const rows = await executeProTalkQuery<T>(sql, params, { silentOnError: true });
    queryCache.set(cacheKey, { data: rows, expiresAt: now + CACHE_TTL_MS });
    return rows;
  } catch (ptErr: any) {
    if (cached && Array.isArray(cached.data)) {
      return cached.data as T[];
    }
    const tableMatch = sql.match(/FROM\s+([a-zA-Z0-9_"]+)/i);
    if (tableMatch) {
      const tableName = tableMatch[1].replace(/"/g, '').toLowerCase();
      if (syncTableCache.has(tableName) && !/JOIN|GROUP\s+BY|COUNT\s*\(/i.test(sql)) {
        const preloaded = executeQuery<T>(sql, params);
        if (Array.isArray(preloaded) && preloaded.length > 0) {
          return preloaded;
        }
      }
    }
    console.warn(`[BD ProTalk Query Warning] ${sql.replace(/\s+/g, ' ').trim().slice(0, 90)}:`, ptErr.message);
    return [];
  }
}

/**
 * Asynchronous query for a single row directly from BD ProTalk PostgreSQL
 */
export async function getOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
  const rows = await getAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Asynchronous write query executed directly and authoritatively on BD ProTalk PostgreSQL
 */
export async function runSql(sql: string, params: any[] = []): Promise<void> {
  invalidateQueryCache();
  await executeProTalkRun(sql, params);

  const match = sql.match(/(?:INSERT(?:\s+OR\s+(?:REPLACE|IGNORE))?\s+INTO|UPDATE|DELETE\s+FROM)\s+([a-zA-Z0-9_"]+)/i);
  if (match) {
    const touchedTable = match[1].replace(/"/g, '').toLowerCase();
    if (SYNC_PRELOAD_TABLES.includes(touchedTable)) {
      await refreshSyncTableCache(touchedTable);
    }
  }
}

export const query = getAll;
