import { executeQuery, getAll, getOne } from '../../db/database';

export interface ProTalkConfig {
  bot_id: number;
  bot_token: string;
  gateway_url: string;
  timeout_seconds: number;
  poll_interval_seconds: number;
  log_url?: string;
  function_id?: number;
  functions_base_id?: string;
  proxy_tasks_url?: string;
}

export interface ProTalkClassificationResult {
  company_name?: string;
  segment: 'B2B' | 'B2C';
  category: 'Товары' | 'Услуги';
  sphere: string;
  description: string;
  praise: string;
  package: string;
  image_url?: string;
  rawReply?: string;
  bot_chat_id: string;
  source: 'protalk' | 'database_fallback';
  matched_tariff?: any;
}

export const PROXY_TASKS_URL = process.env.PROTALK_PROXY_TASKS_URL || 'https://eu1.account.dialog.ai.atiks.org/proxy/tasks';
export const DEFAULT_PROTALK_LOG_URL = process.env.PROTALK_LOG_URL || 'https://docs.google.com/spreadsheets/d/1veEGt8f-4O0sNaFgNLjbUFmnf0CquaoIbjAMIXkt0LU/edit?usp=sharing';
export const DEFAULT_PROTALK_FUNCTION_ID = Number(process.env.PROTALK_FUNCTION_ID) || 621;
export const DEFAULT_PROTALK_FUNCTIONS_BASE_ID = process.env.PROTALK_FUNCTIONS_BASE_ID || 'appkq3HrzrxYxoAV8';

const DEFAULT_PROTALK_BOT_ID = Number(process.env.PROTALK_BOT_ID) || 72220;
const DEFAULT_PROTALK_TOKEN = process.env.PROTALK_BOT_TOKEN || 'BIUTUa499JhVgwmcsY6tRLy4WExXuSX6';
const DEFAULT_GATEWAY_URL = 'https://api.pro-talk.ru';

export const VALID_SPHERES = [
  'Строительство',
  'Здоровье',
  'Производство',
  'Образование',
  'Реклама',
  'Транспорт',
  'Технологии',
  'Досуг',
  'Торговля',
  'Другое'
] as const;

export const VALID_CATEGORIES = ['Товары', 'Услуги'] as const;
export const VALID_SEGMENTS = ['B2B', 'B2C'] as const;
export const VALID_PACKAGES = ['Лайт', 'Эконом', 'Стандарт', 'Премиум', 'VIP'] as const;

/**
 * Generates an 11-digit numeric unique code (UID) for guests / unauthenticated users
 */
export function generateNumericUID(): string {
  const min = 10000000000;
  const max = 99999999999;
  return String(Math.floor(min + Math.random() * (max - min + 1)));
}

/**
 * Checks if a message from ProTalk is a system notification, greeting, reasoning, dialog status, or upstream provider error
 */
export function isProTalkNoise(text: string): boolean {
  if (!text) return true;
  const trimmed = text.trim();
  if (!trimmed) return true;

  if (/API error:\s*Error code/i.test(trimmed)) return true;
  if (/Provider returned error/i.test(trimmed)) return true;
  if (/Error while downloading file/i.test(trimmed)) return true;
  if (/invalid_request_error/i.test(trimmed)) return true;
  if (/Upstream status code:\s*404/i.test(trimmed)) return true;
  if (/param['":\s]+url/i.test(trimmed)) return true;
  if (/Failed to generate/i.test(trimmed)) return true;
  if (/Rate limit exceeded/i.test(trimmed)) return true;
  if (/^\{.*"error":\s*\{/s.test(trimmed)) return true;
  if (/^Dialog state:\s*/i.test(trimmed)) return true;
  if (/^AI Reasoning\b/i.test(trimmed)) return true;
  if (/^(Здравствуйте|Привет|Приветствую|Добрый день|Добрый вечер|Доброго времени суток)[.!]?$/i.test(trimmed)) return true;
  if (trimmed === 'None' || trimmed === 'null' || trimmed === '{}') return true;

  return false;
}

export function isValidImageUrlCandidate(u?: string | null): boolean {
  if (!u || typeof u !== 'string') return false;
  const trimmed = u.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/file/') || trimmed.startsWith('/files/')) return true;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  if (/docs\.fal\.ai\/errors|content_policy_violation|\/errors#|\.(html?|php|asp|jsp|txt|json|xml)(\?|$|#)/i.test(trimmed)) {
    return false;
  }
  return true;
}

/**
 * Extracts image URL from markdown link, sample_url in JSON/function_result, fal.media, or direct S3 link
 */
export function extractImageUrlFromText(input: any): string | null {
  if (!input) return null;

  const cleanUrl = (u: string): string | null => {
    if (!u) return null;
    let url = u.trim().replace(/[\\)>,"';]+$/, '');
    url = url.replace(/&amp;/g, '&');
    if (isValidImageUrlCandidate(url)) {
      return url;
    }
    return null;
  };

  if (typeof input === 'object' && input !== null) {
    if (Array.isArray(input.result?.images) && input.result.images[0]?.url) {
      const u = cleanUrl(input.result.images[0].url);
      if (u) return u;
    }
    if (Array.isArray(input.images) && input.images[0]?.url) {
      const u = cleanUrl(input.images[0].url);
      if (u) return u;
    }
    if (input.result?.sample_url) {
      const u = cleanUrl(input.result.sample_url);
      if (u) return u;
    }
    if (input.result?.url) {
      const u = cleanUrl(input.result.url);
      if (u) return u;
    }
    if (input.sample_url) {
      const u = cleanUrl(input.sample_url);
      if (u) return u;
    }
    if (input.url) {
      const u = cleanUrl(input.url);
      if (u) return u;
    }
  }

  const rawString = typeof input === 'string' ? input : JSON.stringify(input);
  if (!rawString || !rawString.trim()) return null;

  const cleanText = rawString
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/\\\//g, '/')
    .replace(/\\u0026/g, '&')
    .replace(/&amp;/g, '&');

  const falMatch = cleanText.match(/(https?:\/\/[a-zA-Z0-9.\-_]*fal\.media\/files\/[^\s"')\]\\]+)/i);
  if (falMatch && falMatch[1]) {
    const url = cleanUrl(falMatch[1]);
    if (url) return url;
  }

  const sampleUrlMatch = cleanText.match(/['"]?(?:sample_url|sample)['"]?\s*[:=]\s*['"]?(https?:\/\/[^\s'"\}\]\)\>]+)/i);
  if (sampleUrlMatch && sampleUrlMatch[1]) {
    const url = cleanUrl(sampleUrlMatch[1]);
    if (url) return url;
  }

  const s3Match = cleanText.match(/(https?:\/\/(?:comet-api-bucket|[a-zA-Z0-9.\-_]+)\.s3[a-zA-Z0-9.\-_]*\.amazonaws\.com\/images\/[^\s"')\]\\]+)/i) ||
                  cleanText.match(/(https?:\/\/[a-zA-Z0-9.\-_]*amazonaws\.com\/[^\s"')\]\\]+)/i) ||
                  cleanText.match(/(https?:\/\/[a-zA-Z0-9.\-_]*cloudfront\.net\/[^\s"')\]\\]+)/i);
  if (s3Match && s3Match[1]) {
    const url = cleanUrl(s3Match[1]);
    if (url) return url;
  }

  const generalKeyMatch = cleanText.match(/['"]?(?:image_url|photo_url|file_url|url|image|output_url|result_url|image_link)['"]?\s*[:=]\s*['"]?(https?:\/\/[^\s'"\}\]\)\>]+)/i);
  if (generalKeyMatch && generalKeyMatch[1]) {
    const url = cleanUrl(generalKeyMatch[1]);
    if (url) return url;
  }

  const mdMatch = cleanText.match(/!?\[[^\]]*\]\((https?:\/\/[^\s\)]+)\)/i);
  if (mdMatch && mdMatch[1]) {
    const url = cleanUrl(mdMatch[1]);
    if (url) return url;
  }

  const directMatch = cleanText.match(/(https?:\/\/[^\s"')\]\\]+\.(?:jpg|jpeg|png|webp|gif)(?:\?[^\s"')\]\\]*)?)/i);
  if (directMatch && directMatch[1]) {
    const url = cleanUrl(directMatch[1]);
    if (url) return url;
  }

  const mediaMatch = cleanText.match(/(https?:\/\/[^\s"')\]\\]*(?:image|flux|media|generated)[^\s"')\]\\]*)/i);
  if (mediaMatch && mediaMatch[1]) {
    const url = cleanUrl(mediaMatch[1]);
    if (url && (url.includes('.jpg') || url.includes('.png') || url.includes('.webp') || url.includes('s3') || url.includes('images/') || url.includes('fal.media'))) {
      return url;
    }
  }

  return null;
}

/**
 * Extracts and parses tariff packages JSON from arbitrary LLM response
 */
export function extractTariffPackagesJson(text: string): any | null {
  if (!text) return null;
  const raw = typeof text === 'string' ? text : JSON.stringify(text);

  const normalize = (data: any): any | null => {
    if (!data) return null;
    if (Array.isArray(data) && data.length > 0 && (data[0].package || data[0].name || data[0].custom_title)) {
      return { packages: data };
    }
    if (Array.isArray(data.packages) && data.packages.length > 0) return data;
    if (Array.isArray(data.tariffs) && data.tariffs.length > 0) return { packages: data.tariffs };
    if (Array.isArray(data.plans) && data.plans.length > 0) return { packages: data.plans };
    return null;
  };

  let cleanText = raw.trim();
  const mdMatch = cleanText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (mdMatch) {
    cleanText = mdMatch[1].trim();
  }

  try {
    const parsed = JSON.parse(cleanText);
    const norm = normalize(parsed);
    if (norm) return norm;
  } catch (_) {}

  const pkgMatch = raw.match(/\{[\s\S]*?"(?:packages|tariffs|plans)"\s*:\s*\[[\s\S]*?\][\s\S]*?\}/);
  if (pkgMatch) {
    try {
      const parsed = JSON.parse(pkgMatch[0]);
      const norm = normalize(parsed);
      if (norm) return norm;
    } catch (_) {
      try {
        const cleaned = pkgMatch[0].replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');
        const parsed = JSON.parse(cleaned);
        const norm = normalize(parsed);
        if (norm) return norm;
      } catch (_) {}
    }
  }

  const arrayMatch = raw.match(/\[\s*\{[\s\S]*\}\s*\]/);
  if (arrayMatch) {
    try {
      const parsed = JSON.parse(arrayMatch[0]);
      const norm = normalize(parsed);
      if (norm) return norm;
    } catch (_) {
      try {
        const cleaned = arrayMatch[0].replace(/,\s*]/g, ']').replace(/,\s*}/g, '}');
        const parsed = JSON.parse(cleaned);
        const norm = normalize(parsed);
        if (norm) return norm;
      } catch (_) {}
    }
  }

  const jsonBlocks = raw.match(/\{[\s\S]*\}/g);
  if (jsonBlocks) {
    for (const b of jsonBlocks) {
      try {
        const parsed = JSON.parse(b);
        const norm = normalize(parsed);
        if (norm) return norm;
      } catch (_) {}
    }
  }

  return null;
}

/**
 * Extracts and parses classification JSON from arbitrary LLM response
 */
export function extractClassificationJson(text: string): any | null {
  if (!text) return null;

  try {
    const trimmed = text.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && (parsed.segment || parsed.category || parsed.sphere || parsed.description || parsed.praise || parsed.packages)) {
        return parsed;
      }
    }
  } catch (_) {}

  const pkgParsed = extractTariffPackagesJson(text);
  if (pkgParsed) return pkgParsed;

  const jsonMatches = text.match(/\{[\s\S]*?\}(?!\s*\{)/g) || text.match(/\{[\s\S]*\}/g);
  if (jsonMatches) {
    for (const candidate of jsonMatches) {
      try {
        const parsed = JSON.parse(candidate);
        if (parsed && typeof parsed === 'object' && (parsed.segment || parsed.category || parsed.sphere || parsed.description || parsed.praise || parsed.packages)) {
          return parsed;
        }
      } catch (_) {
        try {
          const cleaned = candidate.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');
          const parsed = JSON.parse(cleaned);
          if (parsed && typeof parsed === 'object' && (parsed.segment || parsed.category || parsed.sphere || parsed.description || parsed.praise || parsed.packages)) {
            return parsed;
          }
        } catch (_) {}
      }
    }
  }

  return null;
}

function mapAgentConfigRow(cfg: any): ProTalkConfig {
  let bot_id = Number(cfg.employee_id || cfg.bot_id) || DEFAULT_PROTALK_BOT_ID;
  let bot_token = String(cfg.api_token || cfg.bot_token || DEFAULT_PROTALK_TOKEN);
  let gateway_url = String(cfg.gateway_url || DEFAULT_GATEWAY_URL);
  let timeout = 300;
  let poll_interval = 1;
  let log_url = cfg.log_url || DEFAULT_PROTALK_LOG_URL;
  let function_id = Number(cfg.function_id) || DEFAULT_PROTALK_FUNCTION_ID;
  let functions_base_id = cfg.functions_base_id || DEFAULT_PROTALK_FUNCTIONS_BASE_ID;
  let proxy_tasks_url = cfg.proxy_tasks_url || PROXY_TASKS_URL;

  if (cfg.extra_config) {
    try {
      const parsed = typeof cfg.extra_config === 'string' ? JSON.parse(cfg.extra_config) : cfg.extra_config;
      if (parsed.bot_id || parsed.employee_id) bot_id = Number(parsed.employee_id || parsed.bot_id);
      if (parsed.bot_token || parsed.api_token) bot_token = String(parsed.api_token || parsed.bot_token);
      if (parsed.gateway_url) gateway_url = String(parsed.gateway_url);
      if (parsed.timeout) timeout = Number(parsed.timeout);
      if (parsed.poll_interval) poll_interval = Number(parsed.poll_interval);
      if (parsed.log_url) log_url = String(parsed.log_url);
      if (parsed.function_id) function_id = Number(parsed.function_id);
      if (parsed.functions_base_id) functions_base_id = String(parsed.functions_base_id);
      if (parsed.proxy_tasks_url) proxy_tasks_url = String(parsed.proxy_tasks_url);
    } catch (_) {}
  }

  return {
    bot_id: bot_id || DEFAULT_PROTALK_BOT_ID,
    bot_token: bot_token || DEFAULT_PROTALK_TOKEN,
    gateway_url: gateway_url || DEFAULT_GATEWAY_URL,
    timeout_seconds: timeout,
    poll_interval_seconds: poll_interval,
    log_url: log_url || DEFAULT_PROTALK_LOG_URL,
    function_id: function_id || DEFAULT_PROTALK_FUNCTION_ID,
    functions_base_id: functions_base_id || DEFAULT_PROTALK_FUNCTIONS_BASE_ID,
    proxy_tasks_url: proxy_tasks_url || PROXY_TASKS_URL
  };
}

function getDefaultProTalkConfig(): ProTalkConfig {
  return {
    bot_id: DEFAULT_PROTALK_BOT_ID,
    bot_token: DEFAULT_PROTALK_TOKEN,
    gateway_url: DEFAULT_GATEWAY_URL,
    timeout_seconds: 300,
    poll_interval_seconds: 1,
    log_url: DEFAULT_PROTALK_LOG_URL,
    function_id: DEFAULT_PROTALK_FUNCTION_ID,
    functions_base_id: DEFAULT_PROTALK_FUNCTIONS_BASE_ID,
    proxy_tasks_url: PROXY_TASKS_URL
  };
}

export async function getProTalkConfigAsync(): Promise<ProTalkConfig> {
  try {
    const configs = await getAll<any>(
      "SELECT * FROM ai_agent_configs WHERE agent_key = 'protalk' OR provider = 'protalk' OR is_active = 1 ORDER BY is_active DESC, updated_at DESC NULLS LAST LIMIT 5"
    );
    const preferred = configs.find((c: any) => c.agent_key === 'protalk') || configs[0];
    if (preferred) return mapAgentConfigRow(preferred);

    const ptCfg = await getOne<any>("SELECT * FROM protalk_config WHERE is_active = 1 ORDER BY is_default DESC, created_at DESC LIMIT 1");
    if (ptCfg) {
      return {
        bot_id: Number(ptCfg.bot_id) || DEFAULT_PROTALK_BOT_ID,
        bot_token: String(ptCfg.bot_token || DEFAULT_PROTALK_TOKEN),
        gateway_url: String(ptCfg.gateway_url || DEFAULT_GATEWAY_URL),
        timeout_seconds: 300,
        poll_interval_seconds: 1,
        log_url: String(ptCfg.log_url || DEFAULT_PROTALK_LOG_URL),
        function_id: Number(ptCfg.function_id) || DEFAULT_PROTALK_FUNCTION_ID,
        functions_base_id: String(ptCfg.functions_base_id || DEFAULT_PROTALK_FUNCTIONS_BASE_ID),
        proxy_tasks_url: String(ptCfg.proxy_tasks_url || PROXY_TASKS_URL)
      };
    }

    const bs = await getOne<any>("SELECT * FROM bot_settings WHERE id = 'protalk_bot' OR bot_username = '72220' LIMIT 1");
    if (bs) {
      return {
        ...getDefaultProTalkConfig(),
        bot_id: Number(bs.bot_username) || DEFAULT_PROTALK_BOT_ID,
        bot_token: bs.token || DEFAULT_PROTALK_TOKEN
      };
    }
  } catch (err) {
    console.error('Error fetching ProTalk config from DB:', err);
  }
  return getDefaultProTalkConfig();
}

export function getProTalkConfig(): ProTalkConfig {
  try {
    const configs = executeQuery("SELECT * FROM ai_agent_configs WHERE is_active = 1 LIMIT 5");
    if (configs && configs.length > 0) {
      const preferred = configs.find((c: any) => c.agent_key === 'protalk') || configs[0];
      return mapAgentConfigRow(preferred);
    }

    const ptConfigs = executeQuery("SELECT * FROM protalk_config WHERE is_active = 1 LIMIT 1");
    if (ptConfigs && ptConfigs.length > 0) {
      const cfg = ptConfigs[0];
      return {
        bot_id: Number(cfg.bot_id) || DEFAULT_PROTALK_BOT_ID,
        bot_token: String(cfg.bot_token || DEFAULT_PROTALK_TOKEN),
        gateway_url: String(cfg.gateway_url || DEFAULT_GATEWAY_URL),
        timeout_seconds: 300,
        poll_interval_seconds: 1,
        log_url: String(cfg.log_url || DEFAULT_PROTALK_LOG_URL),
        function_id: Number(cfg.function_id) || DEFAULT_PROTALK_FUNCTION_ID,
        functions_base_id: String(cfg.functions_base_id || DEFAULT_PROTALK_FUNCTIONS_BASE_ID),
        proxy_tasks_url: String(cfg.proxy_tasks_url || PROXY_TASKS_URL)
      };
    }

    const botSettings = executeQuery("SELECT * FROM bot_settings WHERE id = 'protalk_bot' OR bot_username = '72220' LIMIT 1");
    if (botSettings && botSettings.length > 0) {
      const bs = botSettings[0];
      return {
        ...getDefaultProTalkConfig(),
        bot_id: Number(bs.bot_username) || DEFAULT_PROTALK_BOT_ID,
        bot_token: bs.token || DEFAULT_PROTALK_TOKEN
      };
    }
  } catch (err) {
    console.error('Error fetching ProTalk config from cache:', err);
  }
  return getDefaultProTalkConfig();
}

const DEFAULT_CLASSIFIER_PROMPT = `Ты — ведущий системный архитектор. Проанализируй бизнес клиента и классифицируй его строго по спискам:
1. segment: строго "B2B" или "B2C"
2. category: строго "Товары" или "Услуги"
3. sphere: строго одна из 10 сфер: "Строительство", "Здоровье", "Производство", "Образование", "Реклама", "Транспорт", "Технологии", "Досуг", "Торговля", "Другое"
4. description: краткое (2-3 предложения) описание архитектуры ИИ-продавца и конкретные стартовые рекомендации, куда именно внедрить ИИ в этом бизнесе (квалификация лидов, первичный диалог, сбор параметров, авто-дожим)
5. praise: вдохновновляющий комплимент конкретному бизнесу клиента, его нише и перспективам роста выручки (НЕ хвали SAV AI, НЕ упоминай ProTalk, хвали только бизнес и подход клиента)
6. package: "Лайт" | "Эконом" | "Стандарт" | "Премиум" | "VIP"

Ответь СТРОГО чистым JSON без markdown:
{"segment": "B2B"|"B2C", "category": "Товары"|"Услуги", "sphere": "...", "description": "...", "praise": "...", "package": "..."}`;

export async function getPromptConfigByKeyAsync(
  promptKey: string
): Promise<{ systemPrompt: string; userPromptTemplate: string; rules?: string } | null> {
  try {
    const pt = await getOne<any>(
      "SELECT system_prompt, user_prompt_template, rules FROM protalk_prompts WHERE prompt_key = ? AND is_active = 1 LIMIT 1",
      [promptKey]
    );
    if (pt?.system_prompt) {
      return { systemPrompt: pt.system_prompt, userPromptTemplate: pt.user_prompt_template || '', rules: pt.rules || '' };
    }
  } catch (_) {}

  try {
    const ai = await getOne<any>(
      "SELECT system_prompt, user_prompt_template, rules FROM ai_prompts WHERE prompt_key = ? AND is_active = 1 LIMIT 1",
      [promptKey]
    );
    if (ai?.system_prompt) {
      return { systemPrompt: ai.system_prompt, userPromptTemplate: ai.user_prompt_template || '', rules: ai.rules || '' };
    }
  } catch (_) {}

  return null;
}

export async function getPromptByKeyAsync(promptKey: string): Promise<string> {
  try {
    const cfg = await getPromptConfigByKeyAsync(promptKey);
    if (cfg?.systemPrompt) return cfg.systemPrompt;
  } catch (_) {}
  return DEFAULT_CLASSIFIER_PROMPT;
}

export function getPromptConfigByKey(
  promptKey: string
): { systemPrompt: string; userPromptTemplate: string; rules?: string } | null {
  try {
    const ptPrompts = executeQuery("SELECT system_prompt, user_prompt_template, rules FROM protalk_prompts");
    const match = ptPrompts?.find((p: any) => p.prompt_key === promptKey && (p.is_active === 1 || p.is_active === true));
    if (match?.system_prompt) {
      return { systemPrompt: match.system_prompt, userPromptTemplate: match.user_prompt_template || '', rules: match.rules || '' };
    }
  } catch (_) {}

  try {
    const rows = executeQuery("SELECT system_prompt, user_prompt_template, rules FROM ai_prompts");
    const match = rows?.find((p: any) => p.prompt_key === promptKey && (p.is_active === 1 || p.is_active === true));
    if (match?.system_prompt) {
      return { systemPrompt: match.system_prompt, userPromptTemplate: match.user_prompt_template || '', rules: match.rules || '' };
    }
  } catch (_) {}

  return null;
}

export function getPromptByKey(promptKey: string): string {
  try {
    const cfg = getPromptConfigByKey(promptKey);
    if (cfg?.systemPrompt) return cfg.systemPrompt;
  } catch (_) {}
  return DEFAULT_CLASSIFIER_PROMPT;
}

export function coerceAiText(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed && trimmed.toLowerCase() !== 'null' && trimmed.toLowerCase() !== 'undefined' ? trimmed : fallback;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    const parts = value
      .map((item) => coerceAiText(item, ''))
      .filter(Boolean);
    return parts.length > 0 ? parts.join('\n\n') : fallback;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const candidate = obj.text ?? obj.description ?? obj.title ?? obj.name ?? obj.value ?? obj.summary;
    if (candidate !== undefined) return coerceAiText(candidate, fallback);
    const entries = Object.values(obj).map((v) => coerceAiText(v, '')).filter(Boolean);
    return entries.length > 0 ? entries.join('\n') : fallback;
  }
  return fallback;
}

export function coerceSingleLineAiText(value: unknown, fallback = ''): string {
  if (Array.isArray(value)) {
    const parts = value.map((item) => coerceSingleLineAiText(item, '')).filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : fallback;
  }
  const text = coerceAiText(value, fallback);
  return text ? text.replace(/\s*\n+\s*/g, ' ').trim() : fallback;
}

export function formatEntityDisplayCase(value: unknown, fallback = ''): string {
  const text = coerceSingleLineAiText(value, fallback);
  if (!text) return fallback;
  const hasUpper = /[A-ZА-ЯЁ]/.test(text);
  if (!hasUpper) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return text;
}

export function normalizeContactType(value: unknown, contactValue?: string): string {
  const combined = `${coerceSingleLineAiText(value, '')} ${contactValue || ''}`.toLowerCase();
  if (combined.includes('whatsapp') || combined.includes('ватсап') || combined.includes('вотсап')) return 'WhatsApp';
  if (combined.includes('telegram') || combined.includes('телеграм') || combined.includes('тг') || (contactValue || '').trim().startsWith('@')) return 'Telegram';
  if (combined.includes('email') || combined.includes('почт') || /@[^@\s]+\.[^@\s]+/.test(contactValue || '')) return 'Email';
  if (combined.includes('max') || combined.includes('макс')) return 'MAX';
  if (combined.includes('сетка') || combined.includes('setka')) return 'Сетка';
  if (combined.includes('вконтакте') || combined.includes('vk.com') || /\bvk\b/.test(combined)) return 'ВКонтакте';
  if (combined.includes('телефон') || combined.includes('звон') || combined.includes('phone') || /\+?\d[\d\s()-]{6,}/.test(contactValue || '')) return 'Телефон';
  return 'Telegram';
}

export const DEPARTMENT_COEFF_MAP: Record<string, number> = {
  'Отдел продаж': 1.0,
  'Отдел найма': 0.95,
  'Call-центр': 0.8,
  'Отдел разработки': 1.45,
  'Отдел маркетинга': 1.1,
  'Копирайтинг': 0.85,
  'Делопроизводство': 0.7,
  'Юридический отдел': 1.05
};

export function normalizeDepartmentName(dept?: unknown, textContext?: unknown): string {
  const raw = coerceSingleLineAiText(dept, '');
  const d = raw.toLowerCase().replace(/^сall/i, 'call');
  const ctx = coerceAiText(textContext, '').toLowerCase();

  if (d.includes('найм') || d.includes('кадр') || d.includes('hr') || d.includes('рекрут') || d.includes('собесед') || d.includes('кандидат') || d.includes('резюме') || d.includes('подбор')) return 'Отдел найма';
  if (d.includes('call') || d.includes('колл') || d.includes('кол-ц') || d.includes('звон') || d.includes('оператор') || d.includes('линия')) return 'Call-центр';
  if (d.includes('разработ') || /\bit\b/.test(d) || d.includes('програм') || d.includes('код') || d.includes('postgres') || d.includes('разраб')) return 'Отдел разработки';
  if (d.includes('маркетинг') || d.includes('реклам') || d.includes('трафик') || d.includes('таргет') || d.includes('лидоген')) return 'Отдел маркетинга';
  if (d.includes('копирайт') || d.includes('контент') || d.includes('стать') || d.includes('текст')) return 'Копирайтинг';
  if (d.includes('делопроизвод') || d.includes('документ') || d.includes('акт') || d.includes('договор') || d.includes('архив')) return 'Делопроизводство';
  if (d.includes('юрид') || d.includes('прав') || d.includes('претенз') || d.includes('суд') || d.includes('комплаенс')) return 'Юридический отдел';
  if (d.includes('продаж') || d.includes('лид') || d.includes('сделк') || d.includes('клиент') || d.includes('crm') || d.includes('дожим') || d.includes('роп')) return 'Отдел продаж';

  if (ctx.includes('отдел найма') || ctx.includes('роботизация найма') || ctx.includes('подбор персонала') || ctx.includes('скрининг резюме') || ctx.includes('собеседован')) return 'Отдел найма';
  if (ctx.includes('call-центр') || ctx.includes('колл-центр') || ctx.includes('сall-центр') || ctx.includes('горячая линия') || ctx.includes('входящие звонки')) return 'Call-центр';
  if (ctx.includes('отдел разработки') || ctx.includes('программист') || ctx.includes('написание кода')) return 'Отдел разработки';
  if (ctx.includes('отдел маркетинга') || ctx.includes('маркетолог') || ctx.includes('таргет')) return 'Отдел маркетинга';
  if (ctx.includes('копирайтинг') || ctx.includes('написание статей')) return 'Копирайтинг';
  if (ctx.includes('делопроизводство') || ctx.includes('документооборот')) return 'Делопроизводство';
  if (ctx.includes('юридический') || ctx.includes('юрист') || ctx.includes('аудит договоров')) return 'Юридический отдел';

  return 'Отдел продаж';
}

export async function getDepartmentCoeffAsync(deptName: string): Promise<number> {
  const canonical = normalizeDepartmentName(deptName);
  try {
    const rows = await getAll<any>("SELECT department_name, coefficient FROM sav_department_coefficients");
    const match = rows?.find((r: any) => normalizeDepartmentName(r.department_name) === canonical);
    if (match && Number(match.coefficient) > 0) {
      return Number(match.coefficient);
    }
  } catch (_) {}
  return DEPARTMENT_COEFF_MAP[canonical] ?? 1.0;
}

export async function normalizeCityNameAsync(
  rawCity: unknown,
  textContext?: unknown
): Promise<{ name: string; avgSalary: number | null }> {
  const candidate = coerceSingleLineAiText(rawCity, '');
  const cleanCandidate =
    candidate && !['не указан', 'не указано', 'нет', 'none', 'null'].includes(candidate.toLowerCase())
      ? candidate
      : '';
  const ctx = coerceAiText(textContext, '');

  try {
    const rows = await getAll<any>(
      "SELECT name, avg_salary FROM sav_cities ORDER BY avg_salary DESC NULLS LAST"
    );
    if (rows && rows.length > 0) {
      if (cleanCandidate) {
        const lower = cleanCandidate.toLowerCase().replace(/^г\.?\s+/i, '').trim();
        const exact = rows.find((r: any) => String(r.name || '').toLowerCase() === lower);
        if (exact) {
          return {
            name: exact.name,
            avgSalary: typeof exact.avg_salary === 'number' && exact.avg_salary > 0 ? exact.avg_salary : null
          };
        }
        const stemmed = lower.replace(/[аеиоуыь]$/, '');
        const stemMatch =
          stemmed.length >= 4
            ? rows.find((r: any) => {
                const dbName = String(r.name || '').toLowerCase();
                return dbName === stemmed || (dbName.length >= 4 && dbName.startsWith(stemmed) && Math.abs(dbName.length - lower.length) <= 2);
              })
            : undefined;
        if (stemMatch) {
          return {
            name: stemMatch.name,
            avgSalary: typeof stemMatch.avg_salary === 'number' && stemMatch.avg_salary > 0 ? stemMatch.avg_salary : null
          };
        }
      }

      if (ctx) {
        const ctxLower = ctx.toLowerCase();
        const m = ctx.match(/(?:город|г\.|локация)[:\s]+([а-яёА-ЯЁ-]{3,35})/i);
        if (m?.[1]) {
          const fromCtx = m[1].toLowerCase().replace(/[аеиоуыь]$/, '');
          const matchedCtx = rows.find((r: any) => {
            const dbLower = String(r.name || '').toLowerCase();
            return dbLower === m[1].toLowerCase() || (fromCtx.length >= 4 && dbLower.startsWith(fromCtx) && Math.abs(dbLower.length - m[1].length) <= 2);
          });
          if (matchedCtx) {
            return {
              name: matchedCtx.name,
              avgSalary: typeof matchedCtx.avg_salary === 'number' && matchedCtx.avg_salary > 0 ? matchedCtx.avg_salary : null
            };
          }
        }
        for (const r of rows) {
          const dbName = String(r.name || '');
          if (dbName.length >= 4 && new RegExp(`(^|[^а-яё])${dbName.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^а-яё]|$)`, 'i').test(ctxLower)) {
            return {
              name: dbName,
              avgSalary: typeof r.avg_salary === 'number' && r.avg_salary > 0 ? r.avg_salary : null
            };
          }
        }
      }

      if (!cleanCandidate) {
        const moscow = rows.find((r: any) => String(r.name || '').toLowerCase() === 'москва');
        if (moscow) {
          return {
            name: moscow.name,
            avgSalary: typeof moscow.avg_salary === 'number' && moscow.avg_salary > 0 ? moscow.avg_salary : 98500
          };
        }
      }
    }
  } catch (_) {}

  const fallbackCity = cleanCandidate ? formatEntityDisplayCase(cleanCandidate) : 'Москва';
  return {
    name: fallbackCity,
    avgSalary: fallbackCity.toLowerCase() === 'москва' ? 98500 : null
  };
}

const DEFAULT_DEPARTMENTS_TEXT = [
  '1. Отдел продаж (коэффициент 1.00) — менеджеры по продажам, обработка лидов, квалификация, автодожим и CRM 24/7',
  '2. Отдел найма (коэффициент 0.95) — HR, рекрутинг, первичный отклик кандидатов, скрининг резюме, автособеседования и тестирование',
  '3. Call-центр (коэффициент 0.80) — операторы первой линии, обработка входящих/исходящих звонков и чатов, запись на консультации',
  '4. Отдел разработки (коэффициент 1.45) — программисты, архитекторы, написание кода, развертывание баз BD ProTalk, интеграции API и микросервисов',
  '5. Отдел маркетинга (коэффициент 1.10) — маркетологи, генерация офферов, автокреативы, сквозная аналитика, рассылки',
  '6. Копирайтинг (коэффициент 0.85) — авторы контента, рерайт, статьи, сценарии чат-ботов и ведение контент-плана',
  '7. Делопроизводство (коэффициент 0.70) — документооборот, формирование договоров, актов, счетов и архивный учет',
  '8. Юридический отдел (коэффициент 1.05) — юристы, аудит контрактов, правовой анализ рисков и претензионная работа'
].join('\n');

const DEFAULT_CITIES_TEXT =
  'Москва, Санкт-Петербург, Новосибирск, Екатеринбург, Казань, Нижний Новгород, Челябинск, Самара, Омск, Ростов-на-Дону, Уфа, Красноярск, Пермь, Воронеж, Волгоград, Краснодар, Саратов, Тюмень, Тольятти, Ижевск, Барнаул, Ульяновск, Иркутск, Владивосток, Ярославль, Хабаровск, Махачкала, Оренбург, Томск, Кемерово, Новокузнецк, Рязань, Астана, Алматы, Минск';

export async function getDepartmentsListForPromptAsync(): Promise<string> {
  try {
    const rows = await getAll<any>("SELECT department_name, description, coefficient FROM sav_department_coefficients ORDER BY id ASC");
    if (rows && rows.length > 0) {
      return rows.map((r, i) => `${i + 1}. ${r.department_name} (коэффициент ${r.coefficient}) — ${r.description || 'автоматизация функций сотрудников'}`).join('\n');
    }
  } catch (_) {}
  return DEFAULT_DEPARTMENTS_TEXT;
}

export async function getCitiesListForPromptAsync(): Promise<string> {
  try {
    const rows = await getAll<any>("SELECT name FROM sav_cities ORDER BY avg_salary DESC LIMIT 40");
    if (rows && rows.length > 0) {
      return rows.map(r => r.name).join(', ');
    }
  } catch (_) {}
  return DEFAULT_CITIES_TEXT;
}

export function getDepartmentsListForPrompt(): string {
  try {
    const rows = executeQuery<any>("SELECT department_name, description, coefficient FROM sav_department_coefficients");
    if (rows && rows.length > 0) {
      return rows.map((r, i) => `${i + 1}. ${r.department_name} (коэффициент ${r.coefficient}) — ${r.description || 'автоматизация функций сотрудников'}`).join('\n');
    }
  } catch (_) {}
  return DEFAULT_DEPARTMENTS_TEXT;
}

export function getCitiesListForPrompt(): string {
  try {
    const rows = executeQuery<any>("SELECT name FROM sav_cities");
    if (rows && rows.length > 0) {
      return rows.slice(0, 40).map(r => r.name).join(', ');
    }
  } catch (_) {}
  return DEFAULT_CITIES_TEXT;
}

function sanitizeJsonStringLiterals(str: string): string {
  let inString = false;
  let escaped = false;
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (escaped) { out += ch; escaped = false; continue; }
    if (ch === '\\') { out += ch; escaped = true; continue; }
    if (ch === '"') { inString = !inString; out += ch; continue; }
    if (inString) {
      if (ch === '\n') { out += '\\n'; continue; }
      if (ch === '\r') { continue; }
      if (ch === '\t') { out += '\\t'; continue; }
    }
    out += ch;
  }
  return out;
}

export function safeParseAiJson(rawText: string): any {
  if (!rawText) return null;
  const clean = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();

  const startIdx = clean.indexOf('{');
  const endIdx = clean.lastIndexOf('}');
  if (startIdx !== -1 && endIdx > startIdx) {
    const candidate = clean.slice(startIdx, endIdx + 1);
    try {
      return JSON.parse(candidate);
    } catch (_) {
      try {
        const sanitized = sanitizeJsonStringLiterals(candidate).replace(/,\s*([}\]])/g, '$1');
        return JSON.parse(sanitized);
      } catch (_) {}
    }
  }

  const result: any = {};
  const allKnownKeys = [
    'functionality', 'technicalAssignment', 'clientName', 'fullName',
    'companyName', 'company', 'product', 'city', 'phone', 'contact',
    'contactValue', 'contactType', 'comment', 'employeeCount',
    'salaryPerEmployee', 'averageSalary', 'department', 'summary', 'hasSla', 'promoCode'
  ];

  const extractString = (key: string): string | null => {
    const directRegex = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, 's');
    const directMatch = clean.match(directRegex);
    if (directMatch && directMatch[1]) {
      return directMatch[1].replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\t/g, '\t').trim();
    }
    const otherKeys = allKnownKeys.filter(k => k.toLowerCase() !== key.toLowerCase());
    const nextKeyPattern = otherKeys.map(k => `"${k}"\\s*:`).join('|');
    const boundaryRegex = new RegExp(`"${key}"\\s*:\\s*"([\\s\\S]*?)(?=(?:${nextKeyPattern})|"$|"}|\",\\s*$)`, 'i');
    const boundaryMatch = clean.match(boundaryRegex);
    if (boundaryMatch && boundaryMatch[1]) {
      let val = boundaryMatch[1].trim().replace(/"\s*,?\s*$/, '');
      val = val.replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\t/g, '\t');
      return val.trim();
    }
    return null;
  };

  const extractArray = (key: string): string[] | null => {
    const arrRegex = new RegExp(`"${key}"\\s*:\\s*(\\[[\\s\\S]*?\\])`, 'i');
    const arrMatch = clean.match(arrRegex);
    if (arrMatch?.[1]) {
      try {
        const parsedArr = JSON.parse(arrMatch[1].replace(/,\s*]/g, ']'));
        if (Array.isArray(parsedArr)) {
          return parsedArr.map((x) => coerceAiText(x, '')).filter(Boolean);
        }
      } catch (_) {}
    }
    return null;
  };

  const func = extractArray('functionality') || extractString('functionality') || extractString('technicalAssignment');
  if (func) result.functionality = func;
  const comp = extractString('companyName') || extractString('company');
  if (comp) result.companyName = comp;
  const prod = extractString('product');
  if (prod) result.product = prod;
  const client = extractString('clientName') || extractString('fullName');
  if (client) result.clientName = client;
  const city = extractString('city');
  if (city) result.city = city;
  const phone = extractString('phone') || extractString('contact') || extractString('contactValue');
  if (phone) result.phone = phone;
  const comment = extractString('comment') || extractString('summary');
  if (comment) result.comment = comment;
  const dept = extractString('department');
  if (dept) result.department = dept;
  const contactType = extractArray('contactType') || extractString('contactType');
  if (contactType) result.contactType = contactType;
  const empCount = extractString('employeeCount') || clean.match(/"employeeCount"\s*:\s*"?(\d+)"?/)?.[1];
  if (empCount) result.employeeCount = empCount;
  const salary = extractString('salaryPerEmployee') || extractString('averageSalary') || clean.match(/"salaryPerEmployee"\s*:\s*"?(\d+)"?/)?.[1];
  if (salary) result.salaryPerEmployee = salary;
  const summary = extractString('summary');
  if (summary) result.summary = summary;
  const hasSlaMatch = clean.match(/"hasSla"\s*:\s*(true|false)/i);
  if (hasSlaMatch) result.hasSla = hasSlaMatch[1].toLowerCase() === 'true';
  const promoCode = extractString('promoCode');
  if (promoCode) result.promoCode = promoCode;

  return Object.keys(result).length > 0 ? result : null;
}
