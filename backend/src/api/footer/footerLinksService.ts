import { executeProTalkQuery, executeProTalkRun } from '../../db/protalk/client';

export type FooterDistributionMode =
  | 'balanced_rows'
  | 'justified_cloud'
  | 'centered_pyramid'
  | 'manual_rows';

export type FooterAlignment = 'right' | 'center' | 'left' | 'stretch';

export interface FooterCloudSettings {
  distributionMode: FooterDistributionMode;
  alignment: FooterAlignment;
  maxRows: number; // 0 = auto, or 2..4
}

export interface FooterLinkRecord {
  id: string;
  label: string;
  url: string;
  description: string;
  icon_key: string;
  variant: 'glass' | 'gold';
  open_in_new_tab: boolean;
  row_group: number;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const FOOTER_SEED_MARKER_KEY = 'footer_links_seeded_v1';
const FOOTER_SETTINGS_KEY = 'footer_cloud_settings';

export const DEFAULT_FOOTER_CLOUD_SETTINGS: FooterCloudSettings = {
  distributionMode: 'justified_cloud',
  alignment: 'stretch',
  maxRows: 0
};

const VALID_ICON_KEYS = new Set([
  'bot',
  'book-open',
  'external-link',
  'send',
  'shield-check',
  'sparkles',
  'help-circle',
  'flask-conical',
  'trending-up',
  'message-circle-code',
  'globe',
  'zap',
  'cpu',
  'layers',
  'link'
]);

const DEFAULT_SEED_LINKS: Array<{
  id: string;
  label: string;
  url: string;
  description: string;
  icon_key: string;
  variant: 'glass' | 'gold';
  open_in_new_tab: boolean;
  row_group: number;
  sort_order: number;
}> = [
  {
    id: 'flink_solutions',
    label: 'Отраслевые решения',
    url: '/solutions',
    description: 'Отраслевые ИИ-решения и расчёт окупаемости по городам РФ',
    icon_key: 'bot',
    variant: 'glass',
    open_in_new_tab: false,
    row_group: 1,
    sort_order: 10
  },
  {
    id: 'flink_blog',
    label: 'Блог SAV AI',
    url: '/blog',
    description: 'База знаний и статьи об ИИ',
    icon_key: 'book-open',
    variant: 'glass',
    open_in_new_tab: false,
    row_group: 1,
    sort_order: 20
  },
  {
    id: 'flink_rentrop',
    label: 'Продукт компании РентРоп',
    url: 'https://rent-rop.com/',
    description: 'Основная платформа компании РентРоп',
    icon_key: 'external-link',
    variant: 'gold',
    open_in_new_tab: true,
    row_group: 1,
    sort_order: 30
  },
  {
    id: 'flink_drwhite',
    label: 'Связь с Dr.White',
    url: 'https://t.me/shishkarnem',
    description: 'Личный контакт в Telegram',
    icon_key: 'send',
    variant: 'glass',
    open_in_new_tab: true,
    row_group: 1,
    sort_order: 40
  },
  {
    id: 'flink_hrrr',
    label: 'Робот Рекрутер',
    url: 'https://hr-rr.ru',
    description: 'Автоматизация найма и отбора кандидатов',
    icon_key: 'bot',
    variant: 'glass',
    open_in_new_tab: true,
    row_group: 2,
    sort_order: 50
  },
  {
    id: 'flink_iirr',
    label: 'Робот Ревизор',
    url: 'https://ii-rr.ru',
    description: 'Контроль качества и аудит отдела продаж',
    icon_key: 'shield-check',
    variant: 'glass',
    open_in_new_tab: true,
    row_group: 2,
    sort_order: 60
  },
  {
    id: 'flink_iismm',
    label: 'ИиSMM',
    url: 'https://iismm.ru',
    description: 'Автоматизация контента и маркетинга',
    icon_key: 'sparkles',
    variant: 'glass',
    open_in_new_tab: true,
    row_group: 2,
    sort_order: 70
  },
  {
    id: 'flink_qaiz',
    label: 'Ии-викторины',
    url: 'https://qaiz.ru',
    description: 'Интеллектуальные викторины qaiz.ru',
    icon_key: 'help-circle',
    variant: 'glass',
    open_in_new_tab: true,
    row_group: 3,
    sort_order: 80
  },
  {
    id: 'flink_aihim',
    label: 'Алхимии',
    url: 'https://aihim.ru',
    description: 'Нейросетевая алхимия aihim.ru',
    icon_key: 'flask-conical',
    variant: 'glass',
    open_in_new_tab: true,
    row_group: 3,
    sort_order: 90
  },
  {
    id: 'flink_airop',
    label: 'Ai роп',
    url: 'https://rent-rop.com/ii-dlya-otdela-prodazh/',
    description: 'Ai роп для отдела продаж',
    icon_key: 'trending-up',
    variant: 'glass',
    open_in_new_tab: true,
    row_group: 3,
    sort_order: 100
  },
  {
    id: 'flink_sav_tg',
    label: 'Про нейросети',
    url: 'https://t.me/SAV_AI',
    description: 'Канал Про нейросети в Telegram',
    icon_key: 'message-circle-code',
    variant: 'glass',
    open_in_new_tab: true,
    row_group: 3,
    sort_order: 110
  }
];

let initPromise: Promise<void> | null = null;

export function sanitizeFooterUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('Укажите ссылку для кнопки');
  }

  // Allow relative app routes like /blog or /solutions (reject protocol-relative //evil.com)
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) {
      throw new Error('Относительная ссылка не может начинаться с //');
    }
    return trimmed;
  }

  // Allow mailto: and tel:
  if (/^(mailto:|tel:)/i.test(trimmed)) {
    return trimmed;
  }

  // Auto-prepend https:// if user typed a bare domain like example.com
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Разрешены только ссылки http://, https://, /путь, mailto: или tel:');
    }
    return parsed.toString();
  } catch {
    throw new Error('Некорректный формат ссылки. Используйте https://... или /внутренний-путь');
  }
}

function normalizeIconKey(raw?: string): string {
  const clean = String(raw || '').trim().toLowerCase();
  return VALID_ICON_KEYS.has(clean) ? clean : 'link';
}

function normalizeVariant(raw?: string): 'glass' | 'gold' {
  return String(raw || '').trim().toLowerCase() === 'gold' ? 'gold' : 'glass';
}

function mapFooterLinkRow(row: any): FooterLinkRecord {
  return {
    id: String(row.id),
    label: String(row.label || '').trim(),
    url: String(row.url || '').trim(),
    description: String(row.description || '').trim(),
    icon_key: normalizeIconKey(row.icon_key),
    variant: normalizeVariant(row.variant),
    open_in_new_tab: row.open_in_new_tab !== false,
    row_group: Math.max(0, Math.min(4, Number(row.row_group) || 0)),
    sort_order: Number(row.sort_order) || 0,
    is_active: row.is_active !== false,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

function sanitizeCloudSettings(raw: any): FooterCloudSettings {
  const mode = String(raw?.distributionMode || '').trim() as FooterDistributionMode;
  const validModes: FooterDistributionMode[] = [
    'balanced_rows',
    'justified_cloud',
    'centered_pyramid',
    'manual_rows'
  ];
  const alignment = String(raw?.alignment || '').trim() as FooterAlignment;
  const validAlignments: FooterAlignment[] = ['right', 'center', 'left', 'stretch'];
  const maxRowsNum = Number(raw?.maxRows);

  return {
    distributionMode: validModes.includes(mode) ? mode : DEFAULT_FOOTER_CLOUD_SETTINGS.distributionMode,
    alignment: validAlignments.includes(alignment) ? alignment : DEFAULT_FOOTER_CLOUD_SETTINGS.alignment,
    maxRows: Number.isFinite(maxRowsNum) && maxRowsNum >= 1 && maxRowsNum <= 4 ? Math.round(maxRowsNum) : 0
  };
}

export async function ensureFooterLinksInitialized(): Promise<void> {
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    await executeProTalkRun(`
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
    `);

    const [countRows, seedRows] = await Promise.all([
      executeProTalkQuery<any>(`SELECT COUNT(*)::int AS cnt FROM footer_links`).catch(() => []),
      executeProTalkQuery<any>(`SELECT ru FROM site_text WHERE id = $1 LIMIT 1`, [FOOTER_SEED_MARKER_KEY]).catch(() => [])
    ]);

    const rowCount = Number(countRows?.[0]?.cnt || 0);
    const alreadySeeded = Boolean(seedRows && seedRows.length > 0);

    if (rowCount === 0 && !alreadySeeded) {
      for (const item of DEFAULT_SEED_LINKS) {
        await executeProTalkRun(
          `INSERT INTO footer_links (
             id, label, url, description, icon_key, variant, open_in_new_tab,
             row_group, sort_order, is_active, created_at, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           ON CONFLICT (id) DO NOTHING`,
          [
            item.id,
            item.label,
            item.url,
            item.description,
            item.icon_key,
            item.variant,
            item.open_in_new_tab,
            item.row_group,
            item.sort_order
          ]
        ).catch(() => {});
      }

      await executeProTalkRun(
        `INSERT INTO site_text (id, key, ru, olbanian, updated_at)
         VALUES ($1, $1, '1', '', CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE SET ru = '1', updated_at = CURRENT_TIMESTAMP`,
        [FOOTER_SEED_MARKER_KEY]
      ).catch(() => {});
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

export async function getFooterCloudSettings(): Promise<FooterCloudSettings> {
  await ensureFooterLinksInitialized();
  const rows = await executeProTalkQuery<any>(
    `SELECT ru FROM site_text WHERE id = $1 OR key = $1 LIMIT 1`,
    [FOOTER_SETTINGS_KEY]
  ).catch(() => []);

  if (!rows?.[0]?.ru) {
    return { ...DEFAULT_FOOTER_CLOUD_SETTINGS };
  }
  try {
    return sanitizeCloudSettings(JSON.parse(String(rows[0].ru)));
  } catch {
    return { ...DEFAULT_FOOTER_CLOUD_SETTINGS };
  }
}

export async function saveFooterCloudSettings(input: Partial<FooterCloudSettings>): Promise<FooterCloudSettings> {
  await ensureFooterLinksInitialized();
  const current = await getFooterCloudSettings();
  const next = sanitizeCloudSettings({ ...current, ...input });
  const serialized = JSON.stringify(next);

  await executeProTalkRun(
    `INSERT INTO site_text (id, key, ru, olbanian, updated_at)
     VALUES ($1, $1, $2, $2, CURRENT_TIMESTAMP)
     ON CONFLICT (id) DO UPDATE SET ru = EXCLUDED.ru, olbanian = EXCLUDED.olbanian, updated_at = CURRENT_TIMESTAMP`,
    [FOOTER_SETTINGS_KEY, serialized]
  );

  return next;
}

export async function listPublicFooterData(): Promise<{
  links: FooterLinkRecord[];
  settings: FooterCloudSettings;
}> {
  await ensureFooterLinksInitialized();
  const [rows, settings] = await Promise.all([
    executeProTalkQuery<any>(
      `SELECT * FROM footer_links
       WHERE is_active = TRUE
       ORDER BY sort_order ASC, created_at ASC`
    ),
    getFooterCloudSettings()
  ]);

  return {
    links: (rows || []).map(mapFooterLinkRow),
    settings
  };
}

export async function listAdminFooterData(): Promise<{
  links: FooterLinkRecord[];
  settings: FooterCloudSettings;
}> {
  await ensureFooterLinksInitialized();
  const [rows, settings] = await Promise.all([
    executeProTalkQuery<any>(
      `SELECT * FROM footer_links
       ORDER BY sort_order ASC, created_at ASC`
    ),
    getFooterCloudSettings()
  ]);

  return {
    links: (rows || []).map(mapFooterLinkRow),
    settings
  };
}

export async function createFooterLink(input: {
  label: string;
  url: string;
  description?: string;
  icon_key?: string;
  variant?: 'glass' | 'gold';
  open_in_new_tab?: boolean;
  row_group?: number;
  is_active?: boolean;
}): Promise<FooterLinkRecord> {
  await ensureFooterLinksInitialized();

  const label = String(input.label || '').trim();
  if (!label) {
    throw new Error('Введите название кнопки');
  }
  if (label.length > 80) {
    throw new Error('Название кнопки не должно превышать 80 символов');
  }

  const safeUrl = sanitizeFooterUrl(input.url);
  const description = String(input.description || '').trim().slice(0, 240);
  const iconKey = normalizeIconKey(input.icon_key);
  const variant = normalizeVariant(input.variant);
  const openInNewTab =
    input.open_in_new_tab !== undefined ? Boolean(input.open_in_new_tab) : !safeUrl.startsWith('/');
  const rowGroup = Math.max(0, Math.min(4, Number(input.row_group) || 0));
  const isActive = input.is_active !== undefined ? Boolean(input.is_active) : true;

  const maxSortRows = await executeProTalkQuery<any>(
    `SELECT COALESCE(MAX(sort_order), 0)::int AS max_sort FROM footer_links`
  ).catch(() => []);
  const nextSort = Number(maxSortRows?.[0]?.max_sort || 0) + 10;

  const id = `flink_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  await executeProTalkRun(
    `INSERT INTO footer_links (
       id, label, url, description, icon_key, variant, open_in_new_tab,
       row_group, sort_order, is_active, created_at, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [id, label, safeUrl, description, iconKey, variant, openInNewTab, rowGroup, nextSort, isActive]
  );

  const created = await executeProTalkQuery<any>(`SELECT * FROM footer_links WHERE id = $1 LIMIT 1`, [id]);
  return mapFooterLinkRow(created[0]);
}

export async function updateFooterLink(
  id: string,
  updates: {
    label?: string;
    url?: string;
    description?: string;
    icon_key?: string;
    variant?: 'glass' | 'gold';
    open_in_new_tab?: boolean;
    row_group?: number;
    sort_order?: number;
    is_active?: boolean;
  }
): Promise<FooterLinkRecord> {
  await ensureFooterLinksInitialized();
  const rows = await executeProTalkQuery<any>(`SELECT * FROM footer_links WHERE id = $1 LIMIT 1`, [id]);
  if (!rows || rows.length === 0) {
    throw new Error('Кнопка не найдена в базе данных');
  }
  const current = mapFooterLinkRow(rows[0]);

  const nextLabel = updates.label !== undefined ? String(updates.label).trim() : current.label;
  if (!nextLabel) {
    throw new Error('Название кнопки не может быть пустым');
  }
  if (nextLabel.length > 80) {
    throw new Error('Название кнопки не должно превышать 80 символов');
  }

  const nextUrl = updates.url !== undefined ? sanitizeFooterUrl(updates.url) : current.url;
  const nextDescription =
    updates.description !== undefined ? String(updates.description).trim().slice(0, 240) : current.description;
  const nextIcon = updates.icon_key !== undefined ? normalizeIconKey(updates.icon_key) : current.icon_key;
  const nextVariant = updates.variant !== undefined ? normalizeVariant(updates.variant) : current.variant;
  const nextNewTab =
    updates.open_in_new_tab !== undefined ? Boolean(updates.open_in_new_tab) : current.open_in_new_tab;
  const nextRowGroup =
    updates.row_group !== undefined ? Math.max(0, Math.min(4, Number(updates.row_group) || 0)) : current.row_group;
  const nextSort = updates.sort_order !== undefined ? Number(updates.sort_order) || 0 : current.sort_order;
  const nextActive = updates.is_active !== undefined ? Boolean(updates.is_active) : current.is_active;

  await executeProTalkRun(
    `UPDATE footer_links
     SET label = $1,
         url = $2,
         description = $3,
         icon_key = $4,
         variant = $5,
         open_in_new_tab = $6,
         row_group = $7,
         sort_order = $8,
         is_active = $9,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $10`,
    [
      nextLabel,
      nextUrl,
      nextDescription,
      nextIcon,
      nextVariant,
      nextNewTab,
      nextRowGroup,
      nextSort,
      nextActive,
      id
    ]
  );

  const updated = await executeProTalkQuery<any>(`SELECT * FROM footer_links WHERE id = $1 LIMIT 1`, [id]);
  return mapFooterLinkRow(updated[0]);
}

export async function deleteFooterLink(id: string): Promise<void> {
  await ensureFooterLinksInitialized();
  await executeProTalkRun(`DELETE FROM footer_links WHERE id = $1`, [id]);
}

export async function reorderFooterLinks(orderedIds: string[]): Promise<void> {
  await ensureFooterLinksInitialized();
  const cleanIds = orderedIds.map((id) => String(id || '').trim()).filter(Boolean);
  for (let i = 0; i < cleanIds.length; i++) {
    await executeProTalkRun(
      `UPDATE footer_links SET sort_order = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [(i + 1) * 10, cleanIds[i]]
    );
  }
}

function estimateButtonWidthPx(label: string): number {
  return Math.max(115, String(label || '').trim().length * 8.6 + 68);
}

/**
 * Automatically distributes active links into balanced rows by estimated visual width
 * and persists row_group + sort_order directly in BD ProTalk.
 */
export async function rebalanceFooterLinksCloud(targetRowCount?: number): Promise<{
  links: FooterLinkRecord[];
  settings: FooterCloudSettings;
}> {
  await ensureFooterLinksInitialized();
  const [rows, currentSettings] = await Promise.all([
    executeProTalkQuery<any>(`SELECT * FROM footer_links ORDER BY sort_order ASC, created_at ASC`),
    getFooterCloudSettings()
  ]);

  const allLinks = (rows || []).map(mapFooterLinkRow);
  const active = allLinks.filter((l) => l.is_active);
  const inactive = allLinks.filter((l) => !l.is_active);

  if (active.length === 0) {
    return { links: allLinks, settings: currentSettings };
  }

  const totalWidth = active.reduce((sum, l) => sum + estimateButtonWidthPx(l.label), 0);
  const rowCount =
    targetRowCount && targetRowCount >= 1 && targetRowCount <= 4
      ? Math.min(targetRowCount, active.length)
      : currentSettings.maxRows > 0
        ? Math.min(currentSettings.maxRows, active.length)
        : Math.min(4, Math.max(1, Math.ceil(totalWidth / 920)));

  // Longest Processing Time First (LPT) bin packing -> minimizes row width variance
  const sortedByWidth = [...active].sort(
    (a, b) => estimateButtonWidthPx(b.label) - estimateButtonWidthPx(a.label)
  );
  const buckets: Array<{ width: number; items: FooterLinkRecord[] }> = Array.from(
    { length: rowCount },
    () => ({ width: 0, items: [] })
  );

  for (const item of sortedByWidth) {
    buckets.sort((a, b) => a.width - b.width);
    buckets[0].items.push(item);
    buckets[0].width += estimateButtonWidthPx(item.label) + 10;
  }

  // Keep gold accent button in top row if present, and order rows top-to-bottom cleanly
  buckets.sort((a, b) => {
    const aHasGold = a.items.some((x) => x.variant === 'gold') ? 0 : 1;
    const bHasGold = b.items.some((x) => x.variant === 'gold') ? 0 : 1;
    if (aHasGold !== bHasGold) return aHasGold - bHasGold;
    return b.items.length - a.items.length;
  });

  let sortCounter = 10;
  for (let rIdx = 0; rIdx < buckets.length; rIdx++) {
    // Alternate long/short inside each row for pleasing visual rhythm
    const rowItems = buckets[rIdx].items;
    for (const item of rowItems) {
      await executeProTalkRun(
        `UPDATE footer_links
         SET row_group = $1, sort_order = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [rIdx + 1, sortCounter, item.id]
      );
      sortCounter += 10;
    }
  }

  for (const item of inactive) {
    await executeProTalkRun(
      `UPDATE footer_links SET sort_order = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [sortCounter, item.id]
    );
    sortCounter += 10;
  }

  return listAdminFooterData();
}
