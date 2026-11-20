import { slugifyProduct } from './seoHelpers';

export interface SeoIndustryCluster {
  id: string;
  slug: string;
  shortLabel: string;
  title: string;
  h1Prefix: string;
  marketplaceCategory: string;
  direction: 'Товары' | 'Услуги';
  segment: 'B2C' | 'B2B' | 'B2C / B2B';
  department: string;
  deptCoeff: number;
  defaultEmployees: number;
  conversionLift: string;
  responseTimeAfter: string;
  paybackDays: number;
  isPopular: boolean;
  sortOrder: number;
  summary: string;
  tasks: string[];
  integrations: string[];
  faq: Array<{ q: string; a: string }>;
  sandboxNicheId: string;
  starterPrompts: [string, string, string];
  tzTemplate: string;
  monthlyPrice: number;
  devPrice: number;
}

import { INDUSTRIES_PART_1, RawAlgoSeed, SPHERE_TO_MARKETPLACE_CAT } from "./catalog/industriesDataPart1";
import { INDUSTRIES_PART_2 } from "./catalog/industriesDataPart2";

const RAW_50_INDUSTRIES: RawAlgoSeed[] = [...INDUSTRIES_PART_1, ...INDUSTRIES_PART_2];

export const DEFAULT_SPHERE_COEFFS: Record<string, number> = {
  'Досуг': 0.8,
  'Реклама': 0.8,
  'Здоровье': 0.9,
  'Торговля': 0.9,
  'Образование': 1.0,
  'Другое': 1.0,
  'Производство': 1.1,
  'Технологии': 1.1,
  'Строительство': 1.2,
  'Транспорт': 1.2
};

export function computeClusterPrices(
  sphere: string,
  direction: 'Товары' | 'Услуги',
  segment: 'B2C' | 'B2B' | 'B2C / B2B',
  coeffMap?: Record<string, number>
): { monthlyPrice: number; devPrice: number } {
  const sphereCoeff = coeffMap?.[`Сфера:${sphere}`] ?? DEFAULT_SPHERE_COEFFS[sphere] ?? 1.0;
  const dirCoeff = coeffMap?.[`Категория:${direction}`] ?? (direction === 'Услуги' ? 0.8 : 1.0);
  const segKey = segment === 'B2B' ? 'B2B' : 'B2C';
  const segCoeff = coeffMap?.[`Сегмент:${segKey}`] ?? (segKey === 'B2B' ? 1.0 : 0.8);
  const monthlyRatio = coeffMap?.['Оплата:Ежемесячно'] ?? 0.2;
  const baseOneTime = 25000;

  const devPrice = Math.round((baseOneTime * sphereCoeff * dirCoeff * segCoeff) / 100) * 100;
  const monthlyPrice = Math.round((devPrice * monthlyRatio) / 10) * 10;
  return { monthlyPrice, devPrice };
}

function mapSandboxNicheId(raw: RawAlgoSeed): string {
  if (raw.sphere === 'Здоровье') return 'clinic';
  if (raw.sphere === 'Транспорт') return 'autoservice';
  if (raw.id === 'algo_01' || raw.id === 'algo_02' || raw.sphere === 'Строительство') return 'real_estate';
  return 'b2b_opt';
}

export const SEO_50_INDUSTRIES: SeoIndustryCluster[] = RAW_50_INDUSTRIES.map((raw) => {
  const slug = raw.slug || slugifyProduct(raw.shortLabel || raw.name);
  const shortLabel = raw.shortLabel || raw.name.split(':')[0].trim();
  const title = `ИИ-продавец: ${raw.name}`;
  const h1Prefix = `ИИ-продавец для направления «${shortLabel}»`;
  const department = raw.department || 'Отдел продаж';
  const defaultEmployees = raw.defaultEmployees || (raw.segment === 'B2B' ? 3 : 2);
  const integrations = raw.integrations || ['Telegram', 'WhatsApp', 'Чат на сайт', 'amoCRM', 'Битрикс24'];
  const starterPrompts: [string, string, string] = raw.starterPrompts || [
    `Интересует ${shortLabel.toLowerCase()}, подскажите стоимость и сроки`,
    `Какие условия для бизнеса (${raw.segment}) и что входит в пакет?`,
    `Пришлите КП и расчёт в Telegram`
  ];
  const faq = raw.faq || [
    {
      q: `Как быстро запускается ИИ-продавец для сферы «${shortLabel}»?`,
      a: 'Базовая настройка по вашим прайсам, регламентам и скриптам занимает 1–3 рабочих дня с подключением Telegram, WhatsApp и CRM.'
    },
    {
      q: 'Может ли агент передавать сложные диалоги живому менеджеру?',
      a: 'Да, при нестандартном запросе или завершении квалификации ИИ мгновенно переводит клиента в CRM с полной историей переписки.'
    }
  ];
  const { monthlyPrice, devPrice } = computeClusterPrices(raw.sphere, raw.direction, raw.segment);

  return {
    id: raw.id,
    slug,
    shortLabel,
    title,
    h1Prefix,
    marketplaceCategory: SPHERE_TO_MARKETPLACE_CAT[raw.sphere] || 'SAV Другое',
    direction: raw.direction,
    segment: raw.segment,
    department,
    deptCoeff: raw.deptCoeff || 1.0,
    defaultEmployees,
    conversionLift: raw.conversionLift || '+33% к конверсии в заявку',
    responseTimeAfter: '5 секунд 24/7',
    paybackDays: raw.paybackDays || 17,
    isPopular: raw.isPopular,
    sortOrder: raw.sortOrder,
    summary: raw.description,
    tasks: [
      `Мгновенная квалификация заявок по нише «${shortLabel}» в мессенджерах и на сайте 24/7`,
      raw.description,
      'Автоматический дожим, сбор контакта и передача готовой карточки клиента в CRM'
    ],
    integrations,
    faq,
    sandboxNicheId: mapSandboxNicheId(raw),
    starterPrompts,
    tzTemplate: `${title}: ${raw.description} Автоматическая квалификация клиентов, ответы по прайсу и базе знаний, запись/выставление счёта и синхронизация с CRM 24/7.`,
    monthlyPrice,
    devPrice
  };
});

export function findIndustryBySlugOrId(identifier?: string): SeoIndustryCluster | undefined {
  if (!identifier) return undefined;
  const clean = String(identifier).trim().toLowerCase();
  return SEO_50_INDUSTRIES.find(
    (item) =>
      item.slug === clean ||
      item.id.toLowerCase() === clean ||
      item.sandboxNicheId === clean ||
      (clean === 'real_estate' && item.slug === 'nedvizhimost') ||
      (clean === 'b2b_opt' && item.slug === 'opt-b2b') ||
      (clean === 'clinic' && item.slug === 'medicina') ||
      (clean === 'autoservice' && item.slug === 'avtobiznes')
  );
}

/**
 * Generates 3 dynamic client reply options adapted to what the AI just said
 * and how far along the conversation is.
 */
export function buildContextualSuggestedPrompts(
  industry: SeoIndustryCluster,
  aiReply: string,
  lastUserMessage: string,
  userTurnCount: number
): [string, string, string] {
  const lowerReply = aiReply.toLowerCase();
  const lowerUser = lastUserMessage.toLowerCase();

  // Stage 1: AI asks for contact / phone / Telegram / INN
  if (
    /telegram|телеграм|контакт|телефон|номер|@username|@ник|инн|реквизит|почт/i.test(lowerReply) &&
    !/\d{7,}/.test(lowerUser)
  ) {
    return [
      'Мой Telegram @alex_director, отправьте расчёт и КП туда',
      'Позвоните мне на +7 (926) 555-34-12 после 14:00',
      'Сколько дней займёт интеграция с нашей CRM и запуск?'
    ];
  }

  // Stage 2: AI mentions booking a date/time / measure / viewing / slot
  if (/время|суббот|завтра|день|недел|показ|замер|окн|приём|слот|запис/i.test(lowerReply)) {
    return [
      'Подойдёт завтра в 15:00 — зафиксируйте за мной',
      'Давайте на субботу утром, напишу свой контакт: @client_sav',
      'А какая точная стоимость и условия гарантии по договору?'
    ];
  }

  // Stage 3: AI asks about budget, volume, parameters, mileage, area, etc.
  if (/бюджет|стоим|цен|сумм|объём|парти|метр|м²|пробег|город|адрес|рассроч/i.test(lowerReply)) {
    if (industry.segment === 'B2B') {
      return [
        'Бюджет до 500 000 ₽, доставка в Екатеринбург на следующей неделе',
        'Интересует безнал на ООО с НДС и скидка за регулярный объём',
        'Давайте свяжемся в Telegram @b2b_partner для уточнения деталей'
      ];
    }
    return [
      'Ориентир по бюджету комфортный, важны сроки на этой неделе',
      'А можно разбить оплату или оформить рассрочку?',
      'Отлично, отправьте подробный расчёт в Telegram @client_tg'
    ];
  }

  // Stage 4: Deeper turn (2+ user turns)
  if (userTurnCount >= 2) {
    return [
      'Меня всё устраивает — передайте контакт менеджеру: @direct_lead',
      'А какие есть гарантии и поддержка после запуска?',
      'Пришлите готовое КП в PDF на этот контакт: +7 916 400-12-34'
    ];
  }

  // Fallback adapted to industry direction
  if (industry.direction === 'Товары') {
    return [
      'Есть ли товар в наличии на складе и доставка по РФ?',
      'Какие скидки действуют при первом заказе от объёма?',
      'Отправьте прайс и фото вариантов в Telegram @buyer_tg'
    ];
  }

  return [
    'Подскажите точные сроки и стоимость под ключ',
    'Какие этапы работы и что понадобится от нас для старта?',
    'Давайте зафиксируем заявку — мой Telegram @lead_sav'
  ];
}
