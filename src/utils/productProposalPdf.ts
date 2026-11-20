import { MarketplaceItem, ProductVariant } from '@/types';
import { DIRECT_ASSETS } from './fileStorage';
import {
  cropImageDataUrlToBox,
  getSavAiLogoDataUrl,
  preloadPdfImageAsDataUrl,
  uploadPdfBlobToGallery
} from './pdfLogoHelper';
import {
  PDF_CONTENT_MAX_HEIGHT,
  PdfPageShell,
  createLiquidGlassPdfPage,
  createPdfStagingContainer,
  escapePdfHtml,
  getPdfRivetsHtml,
  renderPagesToPdfOutput
} from './pdf/pdfTheme';
import { appendPaginatedTzToPages } from './pdf/pdfTzPaginator';

export const PROTALK_LOGO_URL = DIRECT_ASSETS.LOGO;

const TARIFF_SPECS: Record<
  string,
  { devCost: number; tokenCount: string; msgs: string; dialogs: string; channels: string; features: string[] }
> = {
  'лайт': {
    devCost: 18000,
    tokenCount: '10 млн токенов (~5 000 сообщ.)',
    msgs: '500 сообщений',
    dialogs: '50 диалогов',
    channels: 'Telegram бот или чат на сайте на выбор',
    features: [
      'Консультация клиентов по базе знаний компании',
      'Расчет стоимости товаров и услуг по прайс-листу',
      'Отправка заявок и контактов клиентов в Telegram или Google Таблицу',
      'Отработка частых вопросов и базовых возражений клиентов'
    ]
  },
  'эконом': {
    devCost: 36000,
    tokenCount: '20 млн токенов (~10 000 сообщ.)',
    msgs: '1 000 сообщений',
    dialogs: '100 диалогов',
    channels: '3 мессенджера (Telegram, WhatsApp, чат на сайте)',
    features: [
      'Расширенная база знаний и встроенный скрипт продаж',
      'Расчет цены по калькулятору и сложному прайс-листу',
      'Отправка лидов в Telegram и таблицы с уведомлением менеджера',
      'Отработка возражений и дожим клиентов до сделки'
    ]
  },
  'стандарт': {
    devCost: 72000,
    tokenCount: '50 млн токенов (~25 000 сообщ.)',
    msgs: '2 500 сообщений',
    dialogs: '250 диалогов',
    channels: 'Любое количество каналов связи без ограничений',
    features: [
      'База знаний любого объема (каталоги, регламенты, инструкции)',
      'Индивидуальный конфигуратор и калькулятор заказа',
      'Двусторонняя интеграция с CRM (amoCRM, Битрикс24) и Telegram',
      'Автоматическое формирование договоров, счетов и КП'
    ]
  },
  'премиум': {
    devCost: 144000,
    tokenCount: '200 млн токенов (~100 000 сообщ.)',
    msgs: '10 000 сообщений',
    dialogs: '1 000 диалогов',
    channels: 'Омниканальный контур и авто-напоминания',
    features: [
      'Несколько баз знаний под разные филиалы и линейки продуктов',
      'Полная интеграция в CRM с переводом на ответственного менеджера',
      'Система автоматических напоминаний и прогрева по расписанию',
      'Глубокая аналитика диалогов и конверсий с отчетами'
    ]
  },
  'vip': {
    devCost: 288000,
    tokenCount: '400 млн токенов (~200 000 сообщ.)',
    msgs: '20 000 сообщений',
    dialogs: '2 000 диалогов',
    channels: 'Мультиагентный контур и API сторонних сервисов',
    features: [
      'Думающие модели ИИ и автономные агенты с цепочками рассуждений',
      'Прямая интеграция по API с 1С, складскими базами и ERP',
      'Индивидуальная логика сценариев под любые бизнес-процессы',
      'Персональный архитектор решений и приоритетный SLA 24/7'
    ]
  }
};

const DEFAULT_TARIFF_PRICES: Record<string, { monthly: number; onetime: number }> = {
  'лайт': { monthly: 3600, onetime: 18000 },
  'эконом': { monthly: 7200, onetime: 36000 },
  'стандарт': { monthly: 14400, onetime: 72000 },
  'премиум': { monthly: 28800, onetime: 144000 },
  'vip': { monthly: 57600, onetime: 288000 }
};

export interface ProductProposalOptions {
  product: MarketplaceItem;
  selectedVariant?: ProductVariant | null;
  paymentModel?: 'monthly' | 'onetime';
  chosenTokenTier?: {
    id: string;
    tokens: string;
    messages: string;
    dialogs: string;
    price: number;
  } | null;
  activeSelectedPrice?: number;
  companyName?: string;
  customNotes?: string;
  descriptionHtml?: string;
  userUid?: string;
  downloadFile?: boolean;
  configKey?: string;
  onProgress?: (progress: number, text: string) => void;
}

export interface MarketplacePdfUploadResult {
  filename: string;
  pdfUrl?: string;
  pdfId?: string;
  fileId?: number;
  directCloudUrl?: string;
  pdfBase64?: string;
  uploadError?: string;
  configKey?: string;
}

export async function generateProductProposalPdf({
  product,
  selectedVariant,
  paymentModel = 'monthly',
  chosenTokenTier,
  activeSelectedPrice,
  companyName,
  customNotes,
  descriptionHtml,
  userUid,
  downloadFile = true,
  configKey,
  onProgress
}: ProductProposalOptions): Promise<MarketplacePdfUploadResult> {
  onProgress?.(8, 'Подготовка структуры коммерческого предложения...');

  const dateStr = new Date().toLocaleDateString('ru-RU');
  const cleanName = (product.name || 'ИИ-решение для бизнеса').trim();
  const cleanCategory = (product.category || 'ИИ-ассистент').trim();
  const cleanSetupTime = (product.setupTime || '1–3 дня').trim();
  const cleanSku = (product.sku || `SAV-${product.id.slice(0, 6)}`).trim();
  const cleanCompany = (companyName || '').trim();
  const cleanCustomNotes = (customNotes || '').trim();
  const cleanImageUrl = product.imageUrl || DIRECT_ASSETS.STEAM_CITY_POSTER;

  const selectedLabelRaw = (selectedVariant?.name || 'Лайт')
    .replace(/^тариф\s*[:«"']?\s*/i, '')
    .replace(/[»"']$/g, '')
    .trim();
  const selectedKey = Object.keys(TARIFF_SPECS).find((k) => selectedLabelRaw.toLowerCase().includes(k)) || 'лайт';
  const selectedSpec = TARIFF_SPECS[selectedKey];
  const selectedBaseDefaults = DEFAULT_TARIFF_PRICES[selectedKey];
  const baseMonthlyPrice = selectedVariant?.price || product.price || selectedBaseDefaults.monthly;
  const baseOnetimePrice = selectedVariant?.oldPrice || selectedSpec.devCost || selectedBaseDefaults.onetime;
  const extraTokensPrice = chosenTokenTier?.price || 0;
  const computedTotalPrice =
    activeSelectedPrice && activeSelectedPrice > 0
      ? activeSelectedPrice
      : (paymentModel === 'onetime' ? baseOnetimePrice : baseMonthlyPrice) + extraTokensPrice;

  const [logoDataUrl, bgDataUrl, rawHeroImgUrl] = await Promise.all([
    getSavAiLogoDataUrl(),
    preloadPdfImageAsDataUrl(DIRECT_ASSETS.STEAM_MOBILE_POSTER),
    preloadPdfImageAsDataUrl(cleanImageUrl, DIRECT_ASSETS.STEAM_CITY_POSTER)
  ]);

  const heroCroppedUrl = await cropImageDataUrlToBox(rawHeroImgUrl, 300, 224, 2);

  const tariffList = ['лайт', 'эконом', 'стандарт', 'премиум', 'vip'];
  const tiersData = tariffList.map((tKey) => {
    const spec = TARIFF_SPECS[tKey];
    const defaultPrices = DEFAULT_TARIFF_PRICES[tKey];
    const foundVariant = product.variants?.find((v) => (v.name || '').toLowerCase().includes(tKey));
    const monthlyPrice = foundVariant ? foundVariant.price : defaultPrices.monthly;
    const onetimePrice = foundVariant?.oldPrice || spec.devCost || defaultPrices.onetime;
    const displayName = tKey === 'vip' ? 'VIP' : tKey.charAt(0).toUpperCase() + tKey.slice(1);
    return { key: tKey, displayName, monthlyPrice, onetimePrice, spec };
  });

  const stagingContainer = createPdfStagingContainer('sav-marketplace-pdf-staging');
  const pages: HTMLElement[] = [];

  const createMarketPage = (pageNumber: number, title: string, subtitle: string): PdfPageShell =>
    createLiquidGlassPdfPage({
      pageNumber,
      title,
      subtitle,
      rightTop: `Дата: ${dateStr}`,
      rightBottom: cleanCompany ? `«${escapePdfHtml(cleanCompany)}»` : `Артикул: ${escapePdfHtml(cleanSku)}`,
      logoDataUrl,
      bgDataUrl
    });

  try {
    // ================= PAGE 1: OVERVIEW, HERO IMAGE & SELECTED CONFIGURATION =================
    const p1 = createMarketPage(1, 'SAV AI • Коммерческое предложение', cleanCategory);
    stagingContainer.appendChild(p1.page);
    pages.push(p1.page);

    const featuresHtml = (
      product.features && product.features.length > 0
        ? product.features
        : [
            'Автоматизация клиентской поддержки и продаж 24/7',
            'Квалификация лидов и ведение по воронке до сделки',
            'Интеграция с Telegram, WhatsApp, сайтом и CRM',
            'Мгновенный расчет стоимости и формирование документов'
          ]
    )
      .slice(0, 4)
      .map(
        (f) => `
      <div style="display: flex; align-items: flex-start; gap: 8px; margin-bottom: 6px;">
        <span style="color: #fbbf24; font-size: 14px; font-weight: 800; line-height: 1.4; flex-shrink: 0;">•</span>
        <span style="font-size: 14px; color: #ffffff; line-height: 1.45;">${escapePdfHtml(f)}</span>
      </div>
    `
      )
      .join('');

    p1.contentInner.innerHTML = `
      <div style="margin-bottom: 14px;">
        <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px;">
          <span style="background: rgba(245, 158, 11, 0.18); border: 1px solid rgba(245, 158, 11, 0.5); color: #fde68a; font-size: 14px; font-weight: 700; padding: 3px 11px; border-radius: 8px;">${escapePdfHtml(cleanCategory)}</span>
          <span style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.22); color: #f4f4f5; font-size: 14px; padding: 3px 11px; border-radius: 8px;">Артикул: ${escapePdfHtml(cleanSku)}</span>
          <span style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.22); color: #f4f4f5; font-size: 14px; padding: 3px 11px; border-radius: 8px;">Внедрение: ${escapePdfHtml(cleanSetupTime)}</span>
        </div>
        <div style="font-size: 22px; font-weight: 900; color: #ffffff; margin: 0 0 6px 0; line-height: 1.25;">
          ${escapePdfHtml(cleanName)}
        </div>
        <div style="font-size: 14.5px; color: #e4e4e7; line-height: 1.45;">
          ${escapePdfHtml(product.shortDescription || 'Автономный интеллектуальный ассистент для коммуникаций и продаж.')}
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 300px 1fr; gap: 14px; margin-bottom: 14px;">
        <div style="position: relative; background: rgba(15,15,20,0.9); border: 1.5px solid rgba(245, 158, 11, 0.48); border-radius: 14px; padding: 6px; overflow: hidden;">
          ${getPdfRivetsHtml()}
          ${
            heroCroppedUrl
              ? `<img src="${heroCroppedUrl}" style="width: 100%; height: 224px; object-fit: cover; border-radius: 10px; display: block;" alt="${escapePdfHtml(cleanName)}" />`
              : `<div style="width: 100%; height: 224px; border-radius: 10px; background: rgba(245,158,11,0.12); display: flex; align-items: center; justify-content: center; text-align: center; padding: 14px; color: #fde68a; font-weight: 800; font-size: 16px;">${escapePdfHtml(cleanName)}</div>`
          }
        </div>

        <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 14px; padding: 12px 16px; display: flex; flex-direction: column; justify-content: space-between;">
          ${getPdfRivetsHtml()}
          <div>
            <div style="font-size: 15px; font-weight: 800; color: #fde68a; margin-bottom: 8px;">Ключевые преимущества решения</div>
            ${featuresHtml}
          </div>
          <div style="background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 10px; padding: 8px 12px; margin-top: 6px;">
            <div style="font-size: 14px; color: #fbbf24; font-weight: 700;">Эффект от внедрения:</div>
            <div style="font-size: 14px; color: #ffffff; margin-top: 2px;">Скорость ответа до 3 секунд, рост конверсии лидов, снятие до 80% рутины.</div>
          </div>
        </div>
      </div>

      <!-- Selected Tariff, Tokens & Pricing Card -->
      <div style="position: relative; background: rgba(245, 158, 11, 0.13); border: 1.5px solid rgba(245, 158, 11, 0.6); border-radius: 14px; padding: 14px 18px; margin-bottom: 14px;">
        ${getPdfRivetsHtml()}
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(245, 158, 11, 0.3); padding-bottom: 8px; margin-bottom: 8px;">
          <div>
            <div style="font-size: 14px; color: #fde68a; font-weight: 700;">Выбранная комплектация${cleanCompany ? ` для «${escapePdfHtml(cleanCompany)}»` : ''}</div>
            <div style="font-size: 18px; font-weight: 900; color: #ffffff; margin-top: 2px;">Тариф «${escapePdfHtml(selectedLabelRaw)}»</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 22px; font-weight: 900; color: #fde68a; font-family: monospace;">
              ${computedTotalPrice.toLocaleString('ru-RU')} ₽
            </div>
            <div style="font-size: 14px; color: #ffffff;">
              ${paymentModel === 'onetime' ? 'Единоразово под ключ' : 'Ежемесячная абонплата'}
            </div>
          </div>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; font-size: 14px; color: #f4f4f5;">
          <div><strong style="color: #fbbf24;">Базовый лимит:</strong> ${escapePdfHtml(selectedSpec.tokenCount)}</div>
          <div><strong style="color: #fbbf24;">Доп. токены:</strong> ${chosenTokenTier && chosenTokenTier.price > 0 ? `+${escapePdfHtml(chosenTokenTier.tokens)} (+${chosenTokenTier.price.toLocaleString('ru-RU')} ₽)` : 'Базовый объем'}</div>
          <div><strong style="color: #fbbf24;">Подписка в мес.:</strong> ${baseMonthlyPrice.toLocaleString('ru-RU')} ₽/мес</div>
          <div><strong style="color: #fbbf24;">Под ключ разово:</strong> ${baseOnetimePrice.toLocaleString('ru-RU')} ₽</div>
        </div>
      </div>

      <div style="position: relative; background: rgba(18, 18, 24, 0.88); border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 14px; padding: 12px 16px;">
        ${getPdfRivetsHtml()}
        <div style="font-size: 15px; font-weight: 800; color: #fde68a; margin-bottom: 5px;">Назначение и архитектура системы</div>
        <div style="font-size: 14px; color: #e4e4e7; line-height: 1.48;">
          ${escapePdfHtml((product.fullDescription || product.shortDescription || 'Решение адаптируется под процессы компании, интегрируется с мессенджерами и корпоративными базами знаний.').slice(0, 360))}
        </div>
      </div>
    `;

    // ================= PAGE 2: ALL 5 TARIFF PACKAGES MATRIX & EXTRA TOKENS =================
    const p2 = createMarketPage(2, 'Сводная матрица тарифов и пакетов', cleanName);
    stagingContainer.appendChild(p2.page);
    pages.push(p2.page);

    const tariffsCardsHtml = tiersData
      .map((t) => {
        const isSelected = t.key === selectedKey;
        const borderCss = isSelected ? 'border: 1.5px solid #f59e0b; background: rgba(245, 158, 11, 0.14);' : 'border: 1px solid rgba(255,255,255,0.18); background: rgba(18,18,24,0.88);';
        const badge = isSelected
          ? `<span style="background: linear-gradient(135deg, #fde68a, #f59e0b); color: #09090b; font-size: 14px; font-weight: 800; padding: 2px 8px; border-radius: 6px;">Выбран</span>`
          : '';

        return `
        <div style="position: relative; ${borderCss} border-radius: 11px; padding: 9px 13px; margin-bottom: 7px;">
          ${getPdfRivetsHtml()}
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 4px; margin-bottom: 4px; gap: 8px;">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <span style="font-size: 15px; font-weight: 800; color: #ffffff;">Тариф «${t.displayName}»</span>
              ${badge}
              <span style="font-size: 14px; color: #fde68a; background: rgba(245,158,11,0.18); border: 1px solid rgba(245,158,11,0.4); padding: 2px 8px; border-radius: 6px;">${t.spec.tokenCount}</span>
            </div>
            <div style="font-size: 14px; font-family: monospace; white-space: nowrap;">
              <strong style="color: #fde68a;">${t.monthlyPrice.toLocaleString('ru-RU')} ₽/мес</strong>
              <span style="color: #a1a1aa;"> | </span>
              <strong style="color: #ffffff;">${t.onetimePrice.toLocaleString('ru-RU')} ₽</strong>
            </div>
          </div>
          <div style="font-size: 14px; color: #e4e4e7; line-height: 1.4;">
            <strong style="color: #fbbf24;">Каналы:</strong> ${escapePdfHtml(t.spec.channels)} &nbsp;•&nbsp;
            <strong style="color: #fbbf24;">Опции:</strong> ${escapePdfHtml(t.spec.features.slice(0, 2).join('; '))}
          </div>
        </div>
      `;
      })
      .join('');

    p2.contentInner.innerHTML = `
      <div style="margin-bottom: 10px;">
        <div style="font-size: 16px; font-weight: 800; color: #fde68a; margin-bottom: 6px;">
          Тарифные пакеты решения (абонплата или разработка под ключ)
        </div>
        ${tariffsCardsHtml}
      </div>

      <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(255,255,255,0.18); border-radius: 12px; padding: 10px 14px; margin-bottom: 10px;">
        ${getPdfRivetsHtml()}
        <div style="font-size: 14.5px; font-weight: 800; color: #fde68a; margin-bottom: 6px;">
          Дополнительные пакеты токенов (не сгорают в конце месяца):
        </div>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; text-align: center;">
          ${[
            ['+10 млн', '~5 000 сообщ.', '+600 ₽'],
            ['+50 млн', '~25 000 сообщ.', '+3 000 ₽'],
            ['+200 млн', '~100 000 сообщ.', '+12 000 ₽'],
            ['+400 млн', '~200 000 сообщ.', '+24 000 ₽']
          ]
            .map(
              ([vol, msg, pr]) => `
            <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(245,158,11,0.3); border-radius: 8px; padding: 6px;">
              <div style="font-size: 14px; font-weight: 700; color: #ffffff;">${vol}</div>
              <div style="font-size: 14px; color: #d4d4d8;">${msg}</div>
              <div style="font-size: 14.5px; font-weight: 800; color: #fbbf24; font-family: monospace;">${pr}</div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <div style="position: relative; background: rgba(245,158,11,0.14); border: 1.5px solid #f59e0b; border-radius: 12px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center;">
        ${getPdfRivetsHtml()}
        <div>
          <div style="font-size: 14.5px; font-weight: 800; color: #ffffff;">Бесплатный аудит и запуск под ключ</div>
          <div style="font-size: 14px; color: #e4e4e7;">Разберем вашу воронку и настроим бота за ${escapePdfHtml(cleanSetupTime)}.</div>
        </div>
        <div style="text-align: right; font-size: 14px; color: #fde68a; font-weight: 700;">
          Telegram: @SAV_AIbot<br/>sav-ai.ru
        </div>
      </div>
    `;

    // Check overflow on matrix page cleanly
    if (p2.contentInner.offsetHeight > PDF_CONTENT_MAX_HEIGHT) {
      const footerCards = Array.from(p2.contentInner.children).slice(1);
      footerCards.forEach((c) => p2.contentInner.removeChild(c));
      const p2Extra = createMarketPage(pages.length + 1, 'Дополнительные токены и условия', cleanName);
      stagingContainer.appendChild(p2Extra.page);
      pages.push(p2Extra.page);
      footerCards.forEach((c) => p2Extra.contentInner.appendChild(c));
    }

    // ================= FINAL PAGES (AT THE VERY END): FULL SOLUTION DESCRIPTION / TZ =================
    const rawDescSource =
      descriptionHtml ||
      product.tab2Content ||
      product.tabs?.find((t) => /описан|tabs?:?2/i.test(t.title))?.content ||
      (product.tabs && product.tabs.length > 1 ? product.tabs[1].content : '') ||
      product.fullDescription ||
      product.shortDescription ||
      '';

    const fullSpecCombined = [
      rawDescSource,
      cleanCustomNotes ? `\n\n## Индивидуальные требования и комментарий заказчика\n${cleanCustomNotes}` : ''
    ]
      .filter(Boolean)
      .join('\n\n');

    appendPaginatedTzToPages({
      stagingContainer,
      pages,
      sectionHeading: `Подробное описание и техническое задание: ${cleanName}`,
      continuationHeading: 'Техническое задание и функционал (продолжение)',
      tzText: fullSpecCombined,
      createPage: (num) => createMarketPage(num, 'Подробная спецификация и ТЗ', cleanName)
    });

    const sanitizedFileName = `KP_SAV_AI_${cleanName.replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_')}.pdf`;

    const rendered = await renderPagesToPdfOutput(pages, {
      filename: sanitizedFileName,
      backgroundColor: '#0a0a0e',
      downloadFile: downloadFile !== false,
      onProgress: (p, s) => onProgress?.(p, s),
      progressStart: 30,
      progressEnd: 94
    });

    onProgress?.(97, 'Сохранение КП в галерею SAV AI...');

    const uploadResult = await uploadPdfBlobToGallery({
      blob: rendered.blob,
      filename: sanitizedFileName,
      company: cleanCompany || cleanName,
      userUid,
      calculationType: 'MARKETPLACE_KP_PDF',
      calculationData: {
        calculationType: 'MARKETPLACE_KP_PDF',
        productId: product.id,
        productName: cleanName,
        selectedTariff: selectedLabelRaw,
        paymentModel,
        tokens: chosenTokenTier?.tokens || 'Базовый объем',
        price: computedTotalPrice,
        configKey,
        date: new Date().toISOString()
      }
    });

    if (uploadResult.success && uploadResult.pdfUrl) {
      try {
        sessionStorage.setItem(
          'sav-marketplace-last-pdf',
          JSON.stringify({
            filename: sanitizedFileName,
            pdfUrl: uploadResult.pdfUrl,
            pdfId: uploadResult.pdfId,
            fileId: uploadResult.fileId,
            directCloudUrl: uploadResult.directCloudUrl,
            productId: product.id,
            productName: cleanName,
            configKey,
            updatedAt: Date.now()
          })
        );
      } catch {}

      onProgress?.(100, 'Коммерческое предложение успешно сформировано!');
      return {
        filename: sanitizedFileName,
        pdfUrl: uploadResult.pdfUrl,
        pdfId: uploadResult.pdfId,
        fileId: uploadResult.fileId,
        directCloudUrl: uploadResult.directCloudUrl,
        configKey
      };
    }

    const uploadError = uploadResult.error || 'Не удалось сохранить КП в галерею';
    onProgress?.(100, 'PDF сохранен локально (ошибка загрузки в галерею)');
    return {
      filename: sanitizedFileName,
      pdfBase64: rendered.pdfBase64 || undefined,
      uploadError,
      configKey
    };
  } finally {
    if (document.body.contains(stagingContainer)) {
      document.body.removeChild(stagingContainer);
    }
  }
}
