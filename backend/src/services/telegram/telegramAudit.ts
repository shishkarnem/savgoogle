import { getAll, getOne, runSql } from '../../db/database';
import { getBotConfigAsync } from './telegramConfig';
import { escapeHtml } from './telegramFormatting';
import { sendTelegramDocument, sendTelegramMessage, sendTelegramRichMessage } from './telegramMessaging';
import { buildRichLeadNotificationHtml } from './rich/richLeadLayout';
import { buildPdfStructuredDetails, computeCalculatorRoiSummary, extractTzModules } from './rich/richAuditHelpers';
import { buildServerFallbackCommercialPdfBuffer } from '../calculator/serverPdfGenerator';
import { isValidImageUrlCandidate } from '../protalk/protalkConfig';
import { upsertSavClientRecord } from '../../utils/crmClientSync';
import {
  getPublicAppBaseUrl,
  isValidPdfBuffer,
  normalizeFileUrl,
  resolveImageAttachmentForRichMessage,
  resolvePdfArtifactForNotification,
  saveBufferToGallery
} from '../galleryStorageService';

export interface AuditSubmissionPayload {
  preferredChannel: 'Telegram' | 'Телефон' | 'MAX' | 'Сетка' | 'WhatsApp' | 'ВКонтакте' | 'Instagram' | string;
  contactValue: string;
  fullName?: string;
  companyName?: string;
  comment?: string;
  imageUrl?: string;
  pdfUrl?: string;
  pdfId?: string;
  pdfFilename?: string;
  pdfBase64?: string;
  price?: number | string;
  paymentType?: 'monthly' | 'onetime' | string;
  discountPercent?: number;
  marketplaceProduct?: any;
  telegramUser?: {
    id?: string | number;
    username?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  };
  source: 'ai_seller' | 'calculator' | 'expert_selection' | 'general' | 'marketplace_product_detail' | string;
  tariff?: {
    package?: string;
    name?: string;
    paymentType?: 'monthly' | 'onetime';
    priceBase?: number;
    priceFinal?: number;
    price?: number;
    discountPercent?: number;
    features?: string[];
    imageUrl?: string;
  };
  calculator?: {
    department?: string;
    employeeCount?: string | number;
    averageSalary?: string | number;
    city?: string;
    product?: string;
    company?: string;
    functionality?: string;
    maintenance?: string;
    monthlyCost?: number;
    monthlySavings?: number;
    roiPercent?: number;
    selectedExpert?: string;
    pdfUrl?: string;
    pdfId?: string;
  };
  expert?: {
    id?: string;
    name?: string;
    pseudonym?: string;
    greeting?: string;
    spheres?: string;
    telegram?: string;
  };
  promoCode?: string;
  partnerInfo?: {
    id?: string;
    fio?: string;
    pseudonym?: string;
    telegramId?: string | number;
    discountPercent?: number;
  };
  actionsHistory?: Array<{ action: string; timestamp?: string; page?: string; value?: string; field?: string }>;
  businessInfo?: {
    sphere?: string;
    segment?: string;
    category?: string;
    companyName?: string;
    description?: string;
    rawInput?: string;
    imageUrl?: string;
  };
}

function escapeTgMarkdown(val: any): string {
  if (val === undefined || val === null) return '';
  return String(val).replace(/([_*[\]`])/g, '\\$1');
}

function cleanExpertDisplayName(rawName: string, greeting?: string): string {
  const g = (greeting || '').trim();
  const n = (rawName || '').trim();
  if (!n) return '';
  const combined = g && !n.toLowerCase().startsWith(g.toLowerCase()) ? `${g} ${n}` : n;
  return combined
    .replace(/\b(Dr\.|Mr\.|Mrs\.|Ms\.|Pr\.)\s+\1/gi, '$1 ')
    .replace(/\b(Dr\.|Mr\.|Mrs\.|Ms\.|Pr\.)\1/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function processAuditSubmission(
  rawPayload: AuditSubmissionPayload | any
): Promise<{
  success: boolean;
  leadId: string;
  adminNotified: boolean;
  partnerNotified: boolean;
  documentSent: boolean;
  photoSent?: boolean;
  pdfUrl?: string;
  telegramMessages?: Array<{ chatId: string; messageId: number; kind: 'message' | 'document'; photoSent?: boolean; fileSize?: number; fileName?: string }>;
}> {
  const payload: any = rawPayload || {};
  const leadId = `lead_audit_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  const nowStr = new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' });
  const { botToken, adminChatId } = await getBotConfigAsync();

  // 1. Resolve Partner details asynchronously from PostgreSQL BD ProTalk
  let partnerMatch: any = null;
  const promo = (payload.promoCode || payload.promo || '').trim();
  if (promo) {
    try {
      const partners = await getAll('SELECT * FROM partners');
      partnerMatch = partners.find(
        (p: any) =>
          String(p.promo || '').trim().toLowerCase() === promo.toLowerCase() ||
          String(p.partner_code || '').trim().toLowerCase() === promo.toLowerCase() ||
          String(p.telegram_id || '').trim().toLowerCase() === promo.toLowerCase()
      );
    } catch (e) {
      console.error('[Error resolving partner]', e);
    }
  }

  // 2. Parse client & source fields
  const rawTg = payload.telegramUser || {};
  const tgUser = {
    id: rawTg.id,
    username: rawTg.username,
    firstName: rawTg.firstName || rawTg.first_name || '',
    lastName: rawTg.lastName || rawTg.last_name || '',
    phone: rawTg.phone
  };

  const contactObj = payload.contact && typeof payload.contact === 'object' ? payload.contact : null;
  const tgHandle = tgUser?.username ? `@${tgUser.username.replace('@', '')}` : 'не указан';
  const tgId = tgUser?.id ? String(tgUser.id) : 'не указан';
  const clientName = String(
    payload.fullName ||
      payload.clientName ||
      contactObj?.name ||
      contactObj?.fullName ||
      `${tgUser?.firstName || ''} ${tgUser?.lastName || ''}`.trim() ||
      'Клиент'
  ).trim();
  const company = String(payload.companyName || payload.company || payload.calculator?.company || payload.businessInfo?.companyName || 'Не указана').trim();
  const rawContactCandidate =
    payload.contactValue ||
    payload.phone ||
    (typeof payload.contact === 'string' ? payload.contact : contactObj?.contact || contactObj?.value || contactObj?.phone) ||
    payload.telegram ||
    payload.email ||
    tgUser?.phone ||
    (tgUser?.username ? `@${tgUser.username}` : '') ||
    '';
  const rawContact = String(rawContactCandidate).trim();
  const phoneOrContact = rawContact || 'Не указан';
  const channel = String(payload.preferredChannel || payload.contactType || payload.contactMethod || contactObj?.contactMethod || 'Telegram').trim();
  const clientComment = payload.comment || payload.additionalNote || payload.customNotes || '';
  const actionsList = payload.actionsHistory || payload.actionHistory || [];

  let resolvedTgHandle = tgHandle;
  let resolvedTgUsername = tgUser?.username ? tgUser.username.replace('@', '').trim() : '';

  if (rawContact) {
    if (rawContact.startsWith('@')) {
      resolvedTgUsername = rawContact.replace(/^@+/, '').trim();
      resolvedTgHandle = `@${resolvedTgUsername}`;
    } else if (rawContact.includes('t.me/')) {
      const m = rawContact.match(/t\.me\/([a-zA-Z0-9_]+)/);
      if (m && m[1]) {
        resolvedTgUsername = m[1];
        resolvedTgHandle = `@${resolvedTgUsername}`;
      }
    } else if ((channel === 'Telegram' || !channel) && /^[a-zA-Z0-9_]{3,}$/.test(rawContact)) {
      resolvedTgUsername = rawContact;
      resolvedTgHandle = `@${resolvedTgUsername}`;
    }
  }

  const rawCalcSource = payload.calculator || payload.calculatorState || (payload.department ? payload : null);
  const calcData = rawCalcSource
    ? {
        ...rawCalcSource,
        department: rawCalcSource.department || payload.department,
        employeeCount: rawCalcSource.employeeCount ?? payload.employeeCount,
        averageSalary: rawCalcSource.averageSalary ?? rawCalcSource.salary ?? payload.averageSalary ?? payload.salary,
        city: rawCalcSource.city || payload.city,
        finalBotCost: rawCalcSource.finalBotCost ?? payload.finalBotCost,
        annualSavings: rawCalcSource.annualSavings ?? payload.annualSavings,
        paybackDays: rawCalcSource.paybackDays ?? payload.paybackDays,
        paybackMonths: rawCalcSource.paybackMonths ?? payload.paybackMonths,
        maintenance: rawCalcSource.maintenance || payload.maintenance,
        selectedExpert: rawCalcSource.selectedExpert || payload.selectedExpert,
        functionality: rawCalcSource.functionality || rawCalcSource.tzText || payload.functionality || payload.tzText,
        tzFunctions: Array.isArray(rawCalcSource.tzFunctions)
          ? rawCalcSource.tzFunctions
          : Array.isArray(payload.tzFunctions)
            ? payload.tzFunctions
            : undefined,
        product: rawCalcSource.product || payload.product,
        company: rawCalcSource.company || payload.company,
        uploadedDocUrl: rawCalcSource.uploadedDocUrl || rawCalcSource.uploaded_doc_url || payload.uploadedDocUrl || payload.uploaded_doc_url,
        uploadedDocName: rawCalcSource.uploadedDocName || rawCalcSource.uploaded_doc_name || payload.uploadedDocName || payload.uploaded_doc_name,
        pdfUrl: rawCalcSource.pdfUrl || rawCalcSource.pdfDownloadUrl || rawCalcSource.pdf_url || payload.pdfUrl || payload.pdfDownloadUrl || payload.pdf_url,
        pdfId: rawCalcSource.pdfId || payload.pdfId
      }
    : null;
  const calcRoi = calcData ? computeCalculatorRoiSummary(calcData, promo) : null;

  const mp = payload.marketplaceProduct || (payload.source === 'marketplace_product_detail' ? {
    name: payload.productName || payload.tariff?.name,
    category: payload.productCategory || payload.businessInfo?.category || payload.businessInfo?.sphere,
    imageUrl: payload.productImage || payload.imageUrl,
    selectedTariff: payload.selectedTariff || payload.tariff?.package,
    paymentModel: payload.paymentModel || payload.paymentType || payload.tariff?.paymentType,
    price: payload.price || payload.tariff?.priceFinal || payload.tariff?.price,
    tokens: payload.tokens
  } : null);

  const publicBaseUrl = getPublicAppBaseUrl();
  const toPublicUrl = (u: string): string => {
    const clean = (u || '').trim();
    if (!clean) return '';
    if (clean.startsWith('/')) return `${publicBaseUrl}${clean}`;
    return normalizeFileUrl(clean);
  };

  const rawImgUrl = payload.imageUrl || payload.image_url || payload.productImage || payload.product?.imageUrl || mp?.productImage || mp?.imageUrl || payload.businessInfo?.imageUrl || payload.tariff?.imageUrl;
  const candidateImg = typeof rawImgUrl === 'string'
    ? rawImgUrl.replace(/^https?:\/\/filestore\.pro-talk\.ru\//i, 'https://file.pro-talk.ru/tgf/')
    : '';
  const normalizedImg = isValidImageUrlCandidate(candidateImg) ? candidateImg : '';
  const productImgUrl = toPublicUrl(normalizedImg);
  const productTitle = payload.productName || mp?.productName || mp?.name || payload.product?.name || payload.tariff?.name || payload.tariff?.package || 'ИИ-Решение для бизнеса';

  const [resolvedPdf, photoAttachment] = await Promise.all([
    resolvePdfArtifactForNotification({
      pdfUrl: payload.pdfUrl || payload.pdfDownloadUrl || payload.pdf_url || (calcData as any)?.pdfUrl || '',
      directCloudUrl: payload.directCloudUrl || (calcData as any)?.directCloudUrl || '',
      pdfId: (payload.pdfId || (calcData as any)?.pdfId || '').trim(),
      pdfFilename: payload.pdfFilename || (calcData as any)?.pdfFilename || `KP_SAV_AI_${String(company || 'Client').replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_')}.pdf`,
      pdfBase64: String(payload.pdfBase64 || (calcData as any)?.pdfBase64 || '').trim(),
      ownerId: tgUser?.id ? String(tgUser.id) : undefined,
      description: `КП PDF: ${company}`
    }),
    resolveImageAttachmentForRichMessage(normalizedImg || productImgUrl || '/file/304/ai-greenland-card-figaro-1.png')
  ]);

  let pdfUrl = resolvedPdf.pdfUrl;
  let directCloudUrl = resolvedPdf.directCloudUrl;
  const pdfId = (payload.pdfId || (calcData as any)?.pdfId || '').trim();
  const pdfFilename = resolvedPdf.pdfFilename;
  let pdfBuffer = resolvedPdf.pdfBuffer;

  const t = payload.tariff || {};
  const realTariffTitle = (t.package || t.name || '').trim();
  const realPrice = Number(t.priceFinal || t.price || payload.price || 0);
  const uploadedDocUrl = (payload.uploadedDocUrl || payload.uploaded_doc_url || (calcData as any)?.uploadedDocUrl || '').trim();
  const uploadedDocName = payload.uploadedDocName || payload.uploaded_doc_name || (calcData as any)?.uploadedDocName || 'Файл ТЗ клиента';

  // Expert resolution (payload.expert OR calcData.selectedExpert OR payload.selectedExpert)
  const rawExpPseudo = payload.expert?.pseudonym || payload.expert?.name || calcData?.selectedExpert || payload.selectedExpert || '';
  const expName = cleanExpertDisplayName(rawExpPseudo, payload.expert?.greeting);
  const isRealExpert = Boolean(expName && expName.toLowerCase() !== 'эксперт' && expName !== '—' && expName.toLowerCase() !== 'не выбран');
  const expTgClean = payload.expert?.telegram ? String(payload.expert.telegram).replace('@', '').trim() : '';

  // Contact link & inline tg-button target
  let clientContactUrl: string | null = null;
  let clientContactText = '💬 Написать клиенту';
  const rawContactDigits = (phoneOrContact || '').replace(/\D/g, '');
  if (resolvedTgUsername) {
    clientContactUrl = `https://t.me/${resolvedTgUsername}`;
    clientContactText = `💬 Клиент @${resolvedTgUsername}`;
  } else if (tgUser?.id && tgUser.id !== 'Гость' && /^\d+$/.test(String(tgUser.id))) {
    clientContactUrl = `tg://user?id=${tgUser.id}`;
    clientContactText = '💬 Клиент в Telegram';
  } else if (phoneOrContact.includes('@') && phoneOrContact.includes('.')) {
    clientContactUrl = `mailto:${phoneOrContact}`;
    clientContactText = '✉️ Написать на Email';
  } else if (rawContactDigits && rawContactDigits.length >= 10) {
    const waPhone = rawContactDigits.length === 11 && rawContactDigits.startsWith('8') ? '7' + rawContactDigits.slice(1) : rawContactDigits;
    clientContactUrl = channel === 'WhatsApp' ? `https://wa.me/${waPhone}` : `tel:+${waPhone}`;
    clientContactText = channel === 'WhatsApp' ? '💬 WhatsApp клиента' : '📞 Позвонить клиенту';
  }

  let sourceLabel = 'Аудит бизнеса';
  if (payload.source === 'calculator') sourceLabel = 'Калькулятор сметы (Замена отдела)';
  else if (payload.source === 'ai_seller' || payload.source === 'ai-seller') sourceLabel = 'ИИ-Продавец';
  else if (payload.source === 'marketplace_product_detail' || payload.source === 'marketplace_product' || mp) sourceLabel = 'Маркетплейс решений';
  else if (payload.source === 'expert_selection') sourceLabel = 'Подбор отраслевого эксперта';
  else if (calcData) sourceLabel = 'Калькулятор сметы (Замена отдела)';

  // Build Rich HTML table rows cleanly (zero markdown backslash artifacts)
  const safeClientHtml = escapeHtml(clientName);
  const safeCompanyHtml = escapeHtml(company);
  const tableRows: string[] = [
    `<tr><th>Параметр</th><th>Значение</th></tr>`,
    `<tr><td>Источник</td><td><b>${escapeHtml(sourceLabel)}</b></td></tr>`,
    `<tr><td>Клиент</td><td>${clientContactUrl ? `<a href="${escapeHtml(clientContactUrl)}">${safeClientHtml}</a>` : `<b>${safeClientHtml}</b>`}</td></tr>`,
    `<tr><td>Канал связи</td><td>${escapeHtml(channel)}</td></tr>`,
    `<tr><td>Контакт</td><td><code>${escapeHtml(phoneOrContact)}</code></td></tr>`
  ];
  if (tgId !== 'не указан' || resolvedTgHandle !== 'не указан') {
    tableRows.push(
      `<tr><td>Telegram</td><td><code>${escapeHtml(tgId)}</code>${resolvedTgHandle !== 'не указан' ? ` (${escapeHtml(resolvedTgHandle)})` : ''}</td></tr>`
    );
  }
  tableRows.push(`<tr><td>Компания</td><td><b>${safeCompanyHtml}</b></td></tr>`);

  let nicheSummary = '';
  if (payload.businessInfo) {
    const bi = payload.businessInfo;
    const rawParts = [bi.sphere, bi.category, bi.segment]
      .map((s: any) => (s || '').trim())
      .filter((s: string) => Boolean(s) && s !== '—' && s !== 'SAV Другое / SAV Другое' && s !== 'SAV Другое');
    const uniqueParts: string[] = [];
    for (const part of rawParts) {
      if (!uniqueParts.some(p => p.toLowerCase() === part.toLowerCase())) uniqueParts.push(part);
    }
    nicheSummary = uniqueParts.join(' / ') || bi.sphere || '';
    if (nicheSummary) tableRows.push(`<tr><td>Сфера / Ниша</td><td>${escapeHtml(nicheSummary)}</td></tr>`);
  }

  if (mp) {
    const mpTitle = mp.productName || mp.name || '';
    const mpTariff = mp.selectedTariff || payload.tariff?.package || '';
    const mpPrice = Number(mp.price || payload.price || payload.tariff?.priceFinal || 0);
    const mpModel = mp.paymentModel || payload.paymentType || payload.tariff?.paymentType || 'monthly';
    if (mpTitle) tableRows.push(`<tr><td>Продукт</td><td><b>${escapeHtml(mpTitle)}</b></td></tr>`);
    if (mpTariff) tableRows.push(`<tr><td>Тариф</td><td>${escapeHtml(mpTariff)}</td></tr>`);
    if (mpPrice > 0) tableRows.push(`<tr><td>Стоимость</td><td><b>${mpPrice.toLocaleString('ru-RU')} ₽</b> (${mpModel === 'onetime' ? 'под ключ' : 'в месяц'})</td></tr>`);
    if (mp.tokens) tableRows.push(`<tr><td>Токены</td><td>${escapeHtml(mp.tokens)}</td></tr>`);
  } else if (realTariffTitle || realPrice > 0) {
    if (realTariffTitle) tableRows.push(`<tr><td>Тариф</td><td><b>${escapeHtml(realTariffTitle)}</b></td></tr>`);
    if (t.paymentType || payload.paymentType) {
      const pType = (t.paymentType || payload.paymentType) === 'onetime' ? 'Под ключ' : 'Ежемесячно';
      tableRows.push(`<tr><td>Формат оплаты</td><td>${pType}</td></tr>`);
    }
    if (realPrice > 0) {
      const pct = Number(t.discountPercent || payload.discountPercent || 0);
      const disc = pct > 0 ? ` (скидка ${pct}%)` : '';
      tableRows.push(`<tr><td>Стоимость</td><td><b>${realPrice.toLocaleString('ru-RU')} ₽</b>${escapeHtml(disc)}</td></tr>`);
    }
  }

  if (calcData && calcRoi) {
    const c = calcData;
    if (c.product) tableRows.push(`<tr><td>Продукт</td><td><b>${escapeHtml(c.product)}</b></td></tr>`);
    if (c.department) tableRows.push(`<tr><td>Подразделение</td><td>${escapeHtml(c.department)}</td></tr>`);
    tableRows.push(`<tr><td>Штат и ФОТ</td><td>${calcRoi.employees} чел. • ЗП ${calcRoi.salary.toLocaleString('ru-RU')} ₽ (${calcRoi.currentAnnualFot.toLocaleString('ru-RU')} ₽/год)</td></tr>`);
    if (c.city) tableRows.push(`<tr><td>Город</td><td>${escapeHtml(c.city)}</td></tr>`);
    tableRows.push(`<tr><td>Смета внедрения</td><td><b>${calcRoi.finalBotCost.toLocaleString('ru-RU')} ₽</b>${calcRoi.promoDiscount > 0 ? ` (скидка -${calcRoi.promoDiscount.toLocaleString('ru-RU')} ₽)` : ''}</td></tr>`);
    tableRows.push(`<tr><td>Обслуживание SLA</td><td>${calcRoi.isMaintenanceActive ? `Да (${calcRoi.monthlyMaintenanceCost.toLocaleString('ru-RU')} ₽/мес)` : 'Нет (0 ₽/мес)'}</td></tr>`);
    tableRows.push(`<tr><td>Токены и софт/мес</td><td>${calcRoi.monthlySoftCost.toLocaleString('ru-RU')} ₽/мес</td></tr>`);
    tableRows.push(`<tr><td>Чистая выгода</td><td><b>+${calcRoi.monthlyNetBenefit.toLocaleString('ru-RU')} ₽/мес</b></td></tr>`);
    tableRows.push(`<tr><td>Годовая экономия</td><td><b>${calcRoi.annualSavings.toLocaleString('ru-RU')} ₽/год</b></td></tr>`);
    tableRows.push(`<tr><td>Окупаемость</td><td>~${calcRoi.paybackDays} дней (${calcRoi.paybackMonths} мес.)</td></tr>`);
  }

  if (isRealExpert) {
    tableRows.push(
      `<tr><td>Эксперт</td><td>${expTgClean ? `<a href="https://t.me/${escapeHtml(expTgClean)}">${escapeHtml(expName)}</a> (<code>@${escapeHtml(expTgClean)}</code>)` : `<b>${escapeHtml(expName)}</b>`}</td></tr>`
    );
  }
  if (promo) {
    const pName = partnerMatch ? partnerMatch.pseudonym || partnerMatch.fio || partnerMatch.title : 'Партнер платформы';
    tableRows.push(`<tr><td>Промокод</td><td><code>${escapeHtml(promo)}</code> (${escapeHtml(pName)})</td></tr>`);
  }

  const captionSummaryPrice = mp
    ? Number(mp.price || payload.price || payload.tariff?.priceFinal || 0)
    : calcRoi
      ? calcRoi.finalBotCost
      : Number(realPrice || 0);
  const captionSummaryTitle = mp
    ? (mp.productName || mp.name || '')
    : calcData
      ? (calcData.department || 'Смета ИИ-приложения')
      : (realTariffTitle || '');
  const docCaptionParts = [
    `КП PDF • ${clientName} (${company})`,
    captionSummaryTitle ? String(captionSummaryTitle) : '',
    captionSummaryPrice > 0 ? `${captionSummaryPrice.toLocaleString('ru-RU')} ₽` : ''
  ].filter(Boolean);

  // Synthesize TZ if missing (Marketplace / AI Seller) and auto-build Liquid Glass PDF fallback if needed
  let rawTz = String(calcData?.functionality || (payload as any)?.functionality || (payload as any)?.tzText || '').trim();
  if (!rawTz && mp) {
    const mpFeatures = Array.isArray(mp.tariffSpec?.features)
      ? mp.tariffSpec.features.map((f: any) => `- ${String(f)}`).join('\n')
      : Array.isArray(t.features)
        ? t.features.map((f: any) => `- ${String(f)}`).join('\n')
        : '';
    rawTz = [
      `# Техническое задание: ${mp.productName || mp.name || productTitle}`,
      mp.selectedTariff ? `- **Тариф:** ${mp.selectedTariff}` : '',
      mp.tokens ? `- **Пакет токенов:** ${mp.tokens} (${mp.messages || ''})` : '',
      mp.shortDescription || payload.businessInfo?.description ? `## Описание решения\n${mp.shortDescription || payload.businessInfo?.description}` : '',
      mpFeatures ? `## Функциональные модули\n${mpFeatures}` : '',
      mp.customNotes ? `## Параметры заказа\n${mp.customNotes}` : ''
    ].filter(Boolean).join('\n\n');
  } else if (!rawTz && (realTariffTitle || Array.isArray(t.features) || payload.businessInfo?.description)) {
    const sellerFeatures = Array.isArray(t.features)
      ? t.features.map((f: any) => `- ${String(f).replace(/^\s*(?:\d+[\.\)]\s*)+/, '').trim()}`).join('\n')
      : '';
    const bizDesc = String(payload.businessInfo?.description || '').trim();
    const tDesc = String(t.description || '').trim();
    rawTz = [
      `# Техническое задание: ${realTariffTitle || 'ИИ-Продавец SAV AI'} для «${company}»`,
      bizDesc ? `## Бизнес-контекст\n${bizDesc}` : '',
      tDesc && tDesc !== bizDesc ? `## Конфигурация тарифа\n${tDesc}` : '',
      sellerFeatures ? `## Функционал тарифа\n${sellerFeatures}` : '',
      t.blueprintMarkdown ? `## Архитектурный план внедрения\n${t.blueprintMarkdown}` : '',
      payload.customNotes || clientComment ? `## Дополнительно и пожелания клиента\n${payload.customNotes || clientComment}` : ''
    ].filter(Boolean).join('\n\n');
  }

  if (!isValidPdfBuffer(pdfBuffer)) {
    try {
      const featureList = extractTzModules(
        rawTz,
        Array.isArray(mp?.tariffSpec?.features) && mp.tariffSpec.features.length > 0
          ? mp.tariffSpec.features
          : Array.isArray(t.features) && t.features.length > 0
            ? t.features
            : calcData?.tzFunctions,
        calcData?.product || productTitle,
        calcData?.department
      );
      const { metaRows, kpiBoxes, calculationRows } = buildPdfStructuredDetails({
        isCalculator: Boolean(calcData && calcRoi),
        calcData,
        roi: calcRoi,
        productTitle,
        realTariffTitle,
        price: captionSummaryPrice,
        paymentType: t.paymentType || payload.paymentType || mp?.paymentModel,
        discountPercent: Number(t.discountPercent || payload.discountPercent || 0),
        nicheText: nicheSummary,
        clientName,
        company,
        channel,
        phoneOrContact,
        expertName: isRealExpert ? expName : 'Назначается',
        promo,
        features: featureList
      });

      const generatedBuf = await buildServerFallbackCommercialPdfBuffer({
        title: `Коммерческое предложение: ${captionSummaryTitle || productTitle}`,
        subtitle: sourceLabel,
        category: sourceLabel,
        companyName: company,
        clientName,
        contactText: phoneOrContact,
        channel,
        imageUrl: normalizedImg || productImgUrl,
        metaRows,
        kpiBoxes,
        calculationRows,
        features: featureList,
        tzText: rawTz || `Техническое задание для компании «${company}» по направлению «${captionSummaryTitle || productTitle}».`
      });
      if (isValidPdfBuffer(generatedBuf)) {
        pdfBuffer = generatedBuf;
        const saved = await saveBufferToGallery({
          buffer: generatedBuf,
          filename: pdfFilename,
          mimeType: 'application/pdf',
          folderId: 5,
          ownerId: tgUser?.id ? String(tgUser.id) : '169262990',
          description: `КП PDF: ${company}`
        }).catch(() => null);
        if (saved) {
          if (saved.galleryUrl) pdfUrl = saved.galleryUrl;
          if (saved.directCloudUrl) directCloudUrl = saved.directCloudUrl;
        }
      }
    } catch (fbPdfErr) {
      console.warn('[Fallback Liquid Glass PDF warning]', fbPdfErr);
    }
  }

  // Build inline <tg-button-row> buttons embedded inside text instead of raw URLs
  const actionButtons: string[] = [];
  if (clientContactUrl && /^https?:\/\//i.test(clientContactUrl)) {
    actionButtons.push(`<tg-button type="url" style="primary" url="${escapeHtml(clientContactUrl)}">${escapeHtml(clientContactText)}</tg-button>`);
  }
  if (isRealExpert && expTgClean) {
    actionButtons.push(`<tg-button type="url" url="https://t.me/${escapeHtml(expTgClean)}">👨‍💼 Эксперт @${escapeHtml(expTgClean)}</tg-button>`);
  }
  const docButtons: string[] = [];
  if (pdfUrl && /^https?:\/\//i.test(pdfUrl)) {
    docButtons.push(`<tg-button type="url" style="link" url="${escapeHtml(pdfUrl)}">📄 Открыть КП в галерее</tg-button>`);
  }
  if (directCloudUrl && /^https?:\/\//i.test(directCloudUrl) && directCloudUrl !== pdfUrl) {
    docButtons.push(`<tg-button type="url" style="link" url="${escapeHtml(directCloudUrl)}">☁️ Облачная копия PDF</tg-button>`);
  }
  const cleanUploadedDocUrl = uploadedDocUrl ? toPublicUrl(uploadedDocUrl) : '';
  if (cleanUploadedDocUrl && /^https?:\/\//i.test(cleanUploadedDocUrl)) {
    docButtons.push(`<tg-button type="url" style="link" url="${escapeHtml(cleanUploadedDocUrl)}">📎 ${escapeHtml(uploadedDocName.slice(0, 28))}</tg-button>`);
  }
  const callbackButtons: string[] = [
    `<tg-button type="callback_data" style="primary" data="ltz:${escapeHtml(leadId)}">📋 Полное ТЗ (лично)</tg-button>`,
    `<tg-button type="callback_data" data="ltk:${escapeHtml(leadId)}">🤝 Взять в работу</tg-button>`
  ];

  const offerParts: string[] = [];
  if (captionSummaryTitle) offerParts.push(`<b>Решение:</b> ${escapeHtml(String(captionSummaryTitle))}`);
  if (captionSummaryPrice > 0) offerParts.push(`<b>Стоимость:</b> ${captionSummaryPrice.toLocaleString('ru-RU')} ₽`);
  if (calcRoi?.annualSavings) offerParts.push(`<b>Экономия ФОТ:</b> ${calcRoi.annualSavings.toLocaleString('ru-RU')} ₽/год`);
  if (calcRoi?.paybackDays) offerParts.push(`<b>Окупаемость:</b> ~${calcRoi.paybackDays} дн.`);
  const offerHighlightHtml = offerParts.length > 0 ? offerParts.join(' • ') : undefined;

  const buildRichHtmlMessage = (headerTitle: string, introBadge?: string): string =>
    buildRichLeadNotificationHtml({
      headerTitle,
      introBadge: introBadge || `${sourceLabel} • ${company}`,
      productTitle,
      hasPhoto: Boolean(photoAttachment),
      hasPdf: isValidPdfBuffer(pdfBuffer),
      pdfFilename,
      pdfCaption: docCaptionParts.join(' • '),
      tableRows,
      offerHighlightHtml,
      contactButtons: actionButtons,
      docButtons,
      callbackButtons,
      businessDescription: payload.businessInfo?.description ? String(payload.businessInfo.description) : undefined,
      clientComment,
      actionsList,
      rawTz,
      tzMaxChars: 18000,
      nowStr,
      leadId
    });

  const adminRichHtml = buildRichHtmlMessage('🧾 Новая заявка: Бесплатный аудит бизнеса');

  const buttonsRow: any[] = [];
  if (clientContactUrl) buttonsRow.push({ text: clientContactText, url: clientContactUrl });
  if (expTgClean) buttonsRow.push({ text: `👨‍💼 Эксперт @${expTgClean}`, url: `https://t.me/${expTgClean}` });
  const replyMarkup = buttonsRow.length > 0 ? { inline_keyboard: [buttonsRow] } : undefined;

  // 3. Send unified Rich Message (photo + table + inline buttons + collapsed TZ + PDF document) to Admins & Expert
  let adminNotified = false;
  let documentSent = false;
  let photoSent = false;
  const adminIdsToNotify: string[] = ['169262990'];
  if (adminChatId && adminChatId !== '0') adminIdsToNotify.push(adminChatId);

  try {
    const [crmAdmins, userAdmins] = await Promise.all([
      getAll('SELECT telegram_id FROM sav_crm_admins WHERE telegram_id IS NOT NULL'),
      getAll("SELECT telegram_id FROM users WHERE role IN ('ADMIN', 'SUPERADMIN') AND telegram_id IS NOT NULL")
    ]);
    for (const a of crmAdmins) {
      if (a.telegram_id && String(a.telegram_id).trim()) adminIdsToNotify.push(String(a.telegram_id).trim());
    }
    for (const u of userAdmins) {
      if (u.telegram_id && String(u.telegram_id).trim()) adminIdsToNotify.push(String(u.telegram_id).trim());
    }
  } catch (e) {
    console.error('[Error fetching admin chat IDs]', e);
  }

  const mockIds = new Set(['7238129', '1928471', '5523912', '0', '']);
  const uniqueAdminIds = Array.from(new Set(adminIdsToNotify.filter(id => id && /^\d+$/.test(id) && !mockIds.has(id))));
  if (uniqueAdminIds.length === 0) uniqueAdminIds.push('169262990');

  const telegramMessages: Array<{ chatId: string; messageId: number; kind: 'message' | 'document'; photoSent?: boolean; fileSize?: number; fileName?: string }> = [];

  const sendUnifiedRecipient = async (targetChatId: string, richHtml: string, fallbackCaption: string) => {
    const docPayload = isValidPdfBuffer(pdfBuffer) ? { buffer: pdfBuffer, filename: pdfFilename, mimeType: 'application/pdf' } : null;
    const richRes = await sendTelegramRichMessage({
      chatId: targetChatId,
      html: richHtml,
      photoAttachment,
      documentAttachment: docPayload,
      botToken
    });

    if (richRes.ok) {
      if (richRes.documentSent) documentSent = true;
      if (richRes.photoSent) photoSent = true;
      if (richRes.result?.message_id) {
        telegramMessages.push({
          chatId: targetChatId,
          messageId: Number(richRes.result.message_id),
          kind: docPayload && richRes.documentSent ? 'document' : 'message',
          photoSent: richRes.photoSent,
          fileSize: richRes.fileSize,
          fileName: richRes.fileName
        });
      }
      return true;
    }

    if (
      richRes.unreachableChat ||
      /chat not found|bot was blocked|user is deactivated|bot can't initiate conversation|chat was deleted/i.test(richRes.error || '')
    ) {
      return false;
    }

    // Legacy fallback if rich message failed
    const sentObj: any = await sendTelegramMessage({
      chatId: targetChatId,
      text: richHtml,
      replyMarkup,
      botToken
    }).catch(() => ({ ok: false }));
    if (sentObj?.result?.message_id) {
      telegramMessages.push({ chatId: targetChatId, messageId: Number(sentObj.result.message_id), kind: 'message' });
    }
    if (docPayload) {
      const docRes: any = await sendTelegramDocument({
        chatId: targetChatId,
        fileBuffer: docPayload.buffer,
        filename: docPayload.filename,
        caption: fallbackCaption,
        botToken
      }).catch(() => ({ ok: false }));
      if (docRes?.ok) {
        documentSent = true;
        if (docRes?.result?.message_id) {
          telegramMessages.push({
            chatId: targetChatId,
            messageId: Number(docRes.result.message_id),
            kind: 'document',
            fileSize: docRes?.result?.document?.file_size,
            fileName: docRes?.result?.document?.file_name
          });
        }
      }
    }
    return Boolean(sentObj?.ok);
  };

  for (const aId of uniqueAdminIds) {
    const ok = await sendUnifiedRecipient(
      aId,
      adminRichHtml,
      `📄 КП / Смета для клиента <b>${safeClientHtml}</b> (${safeCompanyHtml})`
    );
    if (ok) adminNotified = true;
  }

  // Notify selected expert directly if they have a valid numeric telegram_id not already in uniqueAdminIds
  if (isRealExpert) {
    try {
      let expertTgId = String(payload.expert?.telegram_id || payload.expert?.telegramId || payload.expert?.chat_id || '').trim();
      if (!/^\d+$/.test(expertTgId)) {
        const expRow = await getOne<any>(
          `SELECT telegram_id FROM sav_experts WHERE id = ? OR LOWER(pseudonym) = LOWER(?) OR LOWER(real_name) = LOWER(?) OR LOWER(REPLACE(COALESCE(telegram,''), '@', '')) = LOWER(?) LIMIT 1`,
          [payload.expert?.id || '', rawExpPseudo || '', rawExpPseudo || '', expTgClean]
        ).catch(() => null);
        if (expRow?.telegram_id) {
          expertTgId = String(expRow.telegram_id).trim();
        }
      }
      if (/^\d+$/.test(expertTgId) && !mockIds.has(expertTgId) && !uniqueAdminIds.includes(expertTgId)) {
        await sendUnifiedRecipient(
          expertTgId,
          adminRichHtml,
          `📄 КП клиента <b>${safeClientHtml}</b> (${safeCompanyHtml})`
        );
      }
    } catch {}
  }

  // 4. Send notification + attached PDF in ONE Rich Message to Partner if promo was used
  let partnerNotified = false;
  if (partnerMatch && (partnerMatch.telegram_id || partnerMatch.chat_id)) {
    const partnerTgId = String(partnerMatch.telegram_id || partnerMatch.chat_id).trim();
    const partnerRichHtml = buildRichHtmlMessage(
      `🎉 Новая заявка по вашему промокоду ${promo}`,
      'Клиент направлен на квалификацию и проведение аудита.'
    );
    partnerNotified = await sendUnifiedRecipient(
      partnerTgId,
      partnerRichHtml,
      `📄 КП для вашего клиента <b>${safeClientHtml}</b> (${safeCompanyHtml})`
    );

    try {
      await runSql(
        `INSERT INTO broadcast_logs (id, chat_id, fio, telegram, message_text, status, send_time_ms) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [`blog_${Date.now()}`, partnerTgId, partnerMatch.fio || partnerMatch.pseudonym || 'Партнер', partnerMatch.telegram || partnerTgId, `Rich КП (${sourceLabel})`, partnerNotified ? 'SENT' : 'ERROR', 100]
      );
    } catch (bErr) {
      console.error('[Error logging partner broadcast]', bErr);
    }
  }

  // 5. Save to BD ProTalk asynchronously & authoritatively
  try {
    const tgIdStr = tgUser?.id ? String(tgUser.id).trim() : null;
    const resolvedExpertDbValue = isRealExpert ? expName : 'Не выбран';
    const historyJson = JSON.stringify({
      leadId, clientName, phoneOrContact, channel, company, promo, pdfUrl, pdfId, uploadedDocUrl, uploadedDocName,
      actions: payload.actionsHistory || [], businessInfo: payload.businessInfo || {},
      tariff: payload.tariff || {}, calculator: calcData || payload.calculator || {},
      marketplaceProduct: mp || null,
      expert: payload.expert || {}, comment: payload.comment || '',
      preferredChannel: channel, contactValue: phoneOrContact, timestamp: new Date().toISOString()
    });

    const dbTasks: Promise<any>[] = [
      runSql(`
        INSERT INTO sav_leads (
          id, telegram_id, full_name, username, telegram_url, photo_url,
          city, department, employees_count, avg_salary, functionality,
          tariff, pay_model, tariff_sum, tariff_sale, sale_percent,
          selected_expert, promo, project, user_biz, segment, category, sphere,
          status, status_kp, text_chat, uploaded_doc_url, uploaded_doc_name,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Аудит бизнеса', 'Новая заявка', ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP, status = 'Аудит бизнеса', status_kp = 'Новая заявка', project = COALESCE(EXCLUDED.project, sav_leads.project)
      `, [
        leadId, tgIdStr, clientName, resolvedTgUsername ? `@${resolvedTgUsername}` : null,
        resolvedTgUsername ? `https://t.me/${resolvedTgUsername}` : tgIdStr ? `tg://user?id=${tgIdStr}` : null,
        productImgUrl || null, calcData?.city || payload.city || 'Не указан', calcData?.department || payload.department || 'Отдел продаж',
        calcData?.employeeCount ? String(calcData.employeeCount) : '1', calcData?.averageSalary ? String(calcData.averageSalary) : null,
        calcData?.functionality || payload.functionality || null, realTariffTitle || mp?.selectedTariff || null,
        t.paymentType || payload.paymentType || mp?.paymentModel || 'monthly',
        t.priceBase ? String(t.priceBase) : (realPrice > 0 ? String(realPrice) : null),
        realPrice > 0 ? String(realPrice) : null, Number(t.discountPercent || payload.discountPercent || 0),
        resolvedExpertDbValue, promo || null,
        company !== 'Не указана' ? company : (productTitle || null),
        company, payload.businessInfo?.segment || 'B2C', payload.businessInfo?.category || mp?.category || 'Услуги',
        payload.businessInfo?.sphere || 'Другое', `Канал: ${channel} | Контакт: ${phoneOrContact} | ${clientComment || ''}`,
        uploadedDocUrl || pdfUrl || null, uploadedDocName || pdfFilename || null
      ]),
      runSql(`
        INSERT INTO crm (
          id, fio, telegram, telegram_id, channel, chat_id, fio_code_tg, comment, promo, partner_code, status, last_message, progress, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Аудит бизнеса', ?, 'Заявка отправлена', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP, status = 'Аудит бизнеса'
      `, [
        leadId, clientName, resolvedTgUsername ? `@${resolvedTgUsername}` : phoneOrContact, tgIdStr, channel, tgIdStr,
        `${clientName} [${promo || 'Прямой'}]`, `Канал: ${channel} | Контакт: ${phoneOrContact} | Комментарий: ${clientComment || ''} | Компания: ${company}`,
        promo || null, partnerMatch?.partner_code || promo || null, `Новая заявка (${sourceLabel})`
      ]),
      runSql(`
        INSERT INTO sav_user_calculations (id, telegram_id, calculation_type, company_name, business_description, segment, category, sphere, package_level, praise, image_url, data, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET praise = EXCLUDED.praise, data = EXCLUDED.data
      `, [
        leadId, tgIdStr, payload.source || 'AI_APP_DEPARTMENT_REPLACEMENT',
        company, payload.businessInfo?.description || calcData?.functionality || mp?.name || null,
        payload.businessInfo?.segment || 'B2C', payload.businessInfo?.category || mp?.category || 'Услуги',
        payload.businessInfo?.sphere || 'Другое', realTariffTitle || mp?.selectedTariff || 'Индивидуальный',
        'Заявка на бесплатный аудит бизнеса принята', productImgUrl || null, historyJson
      ]),
      runSql(`INSERT INTO system_logs (id, level, source, message) VALUES (?, 'INFO', 'AUDIT_REQUEST', ?)`, [
        `log_${Date.now()}`, `[Audit Request] Lead ${leadId} for ${clientName}. Admin: ${adminNotified}, Partner: ${partnerNotified}`
      ])
    ];

    if (mp) {
      dbTasks.push(
        runSql(
          `INSERT INTO marketplace_leads (id, item_id, item_name, variant_name, price, customer_name, contact, company, messenger, comment, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           ON CONFLICT (id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP`,
          [
            leadId,
            mp.productId || mp.id || null,
            mp.productName || mp.name || productTitle,
            mp.selectedTariff || realTariffTitle || 'Стандарт',
            Number(mp.price || realPrice || 0),
            clientName,
            phoneOrContact,
            company !== 'Не указана' ? company : null,
            channel,
            clientComment || null
          ]
        )
      );
    }

    const crmStatus = calcData
      ? 'Расчет'
      : payload.source === 'expert_selection' || payload.source === 'ai_seller_expert_selection'
        ? 'Подбор Эксперта'
        : 'Тариф';
    const resolvedCost = captionSummaryPrice > 0 ? captionSummaryPrice : (realPrice > 0 ? realPrice : null);
    const resolvedPayback = calcData?.paybackDays
      ? `${calcData.paybackDays} дн.`
      : calcData?.paybackMonths
        ? `${calcData.paybackMonths} мес.`
        : null;

    dbTasks.push(
      upsertSavClientRecord({
        id: leadId,
        fullName: clientName,
        company: company !== 'Не указана' ? company : null,
        project: captionSummaryTitle || productTitle || company,
        product: calcData?.product || payload.product || mp?.productName || mp?.name || realTariffTitle || productTitle,
        city: calcData?.city || payload.city || null,
        channel,
        messenger: channel,
        telegramUsername: resolvedTgUsername ? `@${resolvedTgUsername}` : null,
        telegramId: tgIdStr,
        contactValue: phoneOrContact,
        department: calcData?.department || payload.department || null,
        employeeCount: calcData?.employeeCount || null,
        averageSalary: calcData?.averageSalary || null,
        functionality: rawTz || calcData?.functionality || payload.functionality || null,
        kpText: rawTz,
        savCost: resolvedCost,
        softwarePrice: resolvedCost,
        discountedPrice: resolvedCost,
        service: calcData?.maintenance || (t.paymentType || payload.paymentType || null),
        tariff: realTariffTitle || mp?.selectedTariff || (calcData ? 'ИИ-приложение' : 'Стандарт'),
        payback: resolvedPayback,
        selectedExpert: resolvedExpertDbValue,
        expertName: isRealExpert ? expName : null,
        expertPseudonym: isRealExpert ? expName : null,
        promo: promo || null,
        partnerCode: partnerMatch?.partner_code || promo || null,
        partnerName: partnerMatch ? partnerMatch.pseudonym || partnerMatch.fio || null : null,
        partnerChatId: partnerMatch?.telegram_id || partnerMatch?.chat_id || null,
        pdfUrl: pdfUrl || directCloudUrl || null,
        imageUrl: productImgUrl || null,
        comment: `Канал: ${channel} | Контакт: ${phoneOrContact}${clientComment ? ` | ${clientComment}` : ''}`,
        clientDescription: payload.businessInfo?.description || null,
        lastMessage: `Новая заявка (${sourceLabel}): ${pdfUrl ? `КП PDF ${pdfUrl}` : captionSummaryTitle || company}`,
        status: crmStatus,
        isCalculator: Boolean(calcData),
        isTariff: Boolean(realTariffTitle || mp),
        isExpertSelection: isRealExpert && !calcData
      })
    );

    await Promise.all(dbTasks);
  } catch (dbErr) {
    console.error('[Error persisting audit lead to BD ProTalk]', dbErr);
  }

  return {
    success: true,
    leadId,
    adminNotified,
    partnerNotified,
    documentSent,
    photoSent,
    pdfUrl: pdfUrl || undefined,
    telegramMessages
  };
}
