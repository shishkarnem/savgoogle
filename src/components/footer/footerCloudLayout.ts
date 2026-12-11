import React from 'react';
import {
  Bot,
  BookOpen,
  ExternalLink,
  Send,
  ShieldCheck,
  Sparkles,
  HelpCircle,
  FlaskConical,
  TrendingUp,
  MessageCircleCode,
  Globe,
  Zap,
  Cpu,
  Layers,
  Link2
} from 'lucide-react';

export type FooterDistributionMode =
  | 'balanced_rows'
  | 'justified_cloud'
  | 'centered_pyramid'
  | 'manual_rows';

export type FooterAlignment = 'right' | 'center' | 'left' | 'stretch';

export interface FooterCloudSettings {
  distributionMode: FooterDistributionMode;
  alignment: FooterAlignment;
  maxRows: number; // 0 = auto, 2..4
}

export interface FooterLinkItem {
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
  created_at?: string;
  updated_at?: string;
}

export const DEFAULT_CLOUD_SETTINGS: FooterCloudSettings = {
  distributionMode: 'justified_cloud',
  alignment: 'stretch',
  maxRows: 0
};

export const FOOTER_ICON_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'link', label: 'Ссылка' },
  { key: 'bot', label: 'Робот / ИИ' },
  { key: 'book-open', label: 'Блог / Статьи' },
  { key: 'external-link', label: 'Внешний ресурс' },
  { key: 'send', label: 'Telegram / Чат' },
  { key: 'shield-check', label: 'Защита / Ревизор' },
  { key: 'sparkles', label: 'Магия / SMM' },
  { key: 'help-circle', label: 'Викторина / Вопрос' },
  { key: 'flask-conical', label: 'Алхимия / Лаборатория' },
  { key: 'trending-up', label: 'Рост / Продажи' },
  { key: 'message-circle-code', label: 'Сообщество / Код' },
  { key: 'globe', label: 'Сайт / Веб' },
  { key: 'zap', label: 'Автоматизация' },
  { key: 'cpu', label: 'Нейросеть' },
  { key: 'layers', label: 'Сервисы' }
];

const FOOTER_ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  bot: Bot,
  'book-open': BookOpen,
  'external-link': ExternalLink,
  send: Send,
  'shield-check': ShieldCheck,
  sparkles: Sparkles,
  'help-circle': HelpCircle,
  'flask-conical': FlaskConical,
  'trending-up': TrendingUp,
  'message-circle-code': MessageCircleCode,
  globe: Globe,
  zap: Zap,
  cpu: Cpu,
  layers: Layers,
  link: Link2
};

export function renderFooterIcon(iconKey: string, isGold = false): React.ReactNode {
  const colorClass = isGold ? 'text-amber-950 shrink-0' : 'text-amber-300 shrink-0';
  const IconComponent =
    FOOTER_ICON_MAP[String(iconKey || '').toLowerCase()] || FOOTER_ICON_MAP.link;
  return React.createElement(IconComponent, { size: 16, className: colorClass });
}

export function isSafeFooterHref(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function estimateWidth(item: FooterLinkItem): number {
  return Math.max(112, String(item.label || '').trim().length * 8.4 + 68);
}

function rowPixelWidth(row: FooterLinkItem[]): number {
  if (row.length === 0) return 0;
  return row.reduce((sum, item) => sum + estimateWidth(item), 0) + (row.length - 1) * 10;
}

/**
 * Splits links into `k` contiguous rows minimizing the max-row-width variance
 * while penalizing rows that exceed the container width so buttons do not wrap awkwardly.
 */
function partitionContiguousBalanced(
  items: FooterLinkItem[],
  k: number,
  maxRowBudgetPx: number
): FooterLinkItem[][] {
  const n = items.length;
  if (n === 0) return [];
  if (k <= 1 || n <= k) {
    return k <= 1 ? [items] : items.map((x) => [x]);
  }

  const widths = items.map((it) => estimateWidth(it) + 10);
  const prefix = [0];
  for (let i = 0; i < n; i++) {
    prefix.push(prefix[i] + widths[i]);
  }
  const totalWidth = prefix[n];
  const idealRowWidth = totalWidth / k;

  // dp[r][i] = minimum sum of squared deviations + overflow penalty
  const INF = 1e15;
  const dp: number[][] = Array.from({ length: k + 1 }, () => Array(n + 1).fill(INF));
  const split: number[][] = Array.from({ length: k + 1 }, () => Array(n + 1).fill(0));
  dp[0][0] = 0;

  for (let r = 1; r <= k; r++) {
    for (let i = r; i <= n; i++) {
      for (let prev = r - 1; prev < i; prev++) {
        const rowW = Math.max(0, prefix[i] - prefix[prev] - 10);
        const diff = rowW - idealRowWidth;
        const overflow = rowW > maxRowBudgetPx ? rowW - maxRowBudgetPx : 0;
        const overflowPenalty = overflow > 0 ? 500000 + overflow * overflow * 10 : 0;
        const cost = dp[r - 1][prev] + diff * diff + overflowPenalty;
        if (cost < dp[r][i]) {
          dp[r][i] = cost;
          split[r][i] = prev;
        }
      }
    }
  }

  const result: FooterLinkItem[][] = [];
  let idx = n;
  for (let r = k; r >= 1; r--) {
    const start = split[r][idx];
    result.unshift(items.slice(start, idx));
    idx = start;
  }
  return result.filter((row) => row.length > 0);
}

export function computeFooterCloudRows(
  links: FooterLinkItem[],
  settings: FooterCloudSettings,
  containerBudgetPx = 760
): FooterLinkItem[][] {
  const active = links.filter((l) => l.is_active && isSafeFooterHref(l.url));
  if (active.length === 0) return [];

  if (settings.distributionMode === 'manual_rows') {
    const rowMap = new Map<number, FooterLinkItem[]>();
    for (const item of active) {
      const r = item.row_group >= 1 && item.row_group <= 4 ? item.row_group : 4;
      const bucket = rowMap.get(r) || [];
      bucket.push(item);
      rowMap.set(r, bucket);
    }
    return Array.from(rowMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, group]) => group);
  }

  const safeBudget = Math.max(300, containerBudgetPx - 16);
  const totalWidth = active.reduce((sum, item) => sum + estimateWidth(item) + 10, 0);

  if (settings.maxRows > 0) {
    const fixedRows = Math.min(settings.maxRows, active.length);
    return partitionContiguousBalanced(active, fixedRows, safeBudget);
  }

  let k = Math.min(4, Math.max(1, Math.ceil(totalWidth / safeBudget)));
  let rows = partitionContiguousBalanced(active, k, safeBudget);

  while (k < 4 && k < active.length && rows.some((row) => rowPixelWidth(row) > safeBudget)) {
    k += 1;
    rows = partitionContiguousBalanced(active, k, safeBudget);
  }

  return rows;
}
