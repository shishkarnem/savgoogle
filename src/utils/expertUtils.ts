/**
 * Expert utilities and database mappings for SAV AI experts
 */
import { generatePresentationPdf } from '@/utils/presentationPdf';
import { generateProductProposalPdf } from '@/utils/productProposalPdf';
import { INITIAL_MARKETPLACE_ITEMS } from '@/data/marketplaceData';

export interface ExpertData {
  id: string;
  pseudonym: string | null;
  greeting: string | null;
  real_name?: string | null;
  fio?: string | null;
  tools: string | null;
  spheres: string | null;
  cases: string | null;
  other_info: string | null;
  description: string | null;
  photo_url: string | null;
  status?: string | null;
  telegram?: string | null;
  telegram_id?: string | null;
  role?: string | null;
}

export const EXPERT_REAL_NAMES: Record<string, string> = {
  'Violet': 'Фридман Ольга Игоревна',
  'Ms.Violet': 'Фридман Ольга Игоревна',
  'White': 'Шишканов Алексей Сергеевич',
  'Dr.White': 'Шишканов Алексей Сергеевич',
  'Mr.White': 'Шишканов Алексей Сергеевич',
  'Copper': 'Карачев Виталий Владимирович',
  'Mr.Copper': 'Карачев Виталий Владимирович',
  'Aimatic': 'Власов Александр Сергеевич',
  'Mr.Aimatic': 'Власов Александр Сергеевич',
  'Obsidian': 'Филатов Олег Юрьевич',
  'Mr.Obsidian': 'Филатов Олег Юрьевич',
  'Purple': 'Кухтина Александра Андреевна',
  'Mr.Purple': 'Кухтина Александра Андреевна',
  'Ms.Purple': 'Кухтина Александра Андреевна',
  'Gold': 'Свентицкас Томас Альгирдо',
  'Mr.Gold': 'Свентицкас Томас Альгирдо',
  'Emerald': 'Бобков Александр',
  'Mr.Emerald': 'Бобков Александр',
  'Ultramarin': 'Цой Станислав Владимирович',
  'Ultramarine': 'Цой Станислав Владимирович',
  'Mr.Ultramarin': 'Цой Станислав Владимирович',
  'Mr.Ultramarine': 'Цой Станислав Владимирович',
  'Black': 'Свентицкас Светлана Владимировна',
  'Mrs.Black': 'Свентицкас Светлана Владимировна',
  'Poison': 'Терещенко Олег Игоревич',
  'Mr.Poison': 'Терещенко Олег Игоревич',
  'Green': 'Левагин Иван Олегович',
  'Mr.Green': 'Левагин Иван Олегович',
  'Silver': 'Маркова Олеся Петровна',
  'Mrs.Silver': 'Маркова Олеся Петровна',
  'Ruby': 'Берг Артём',
  'Mr.Ruby': 'Берг Артём',
  'Red': 'Катаев Лев Борисович',
  'Mr.Red': 'Катаев Лев Борисович',
  'Neuro': 'Веселовский Никита Сергеевич',
  'Dr.Neuro': 'Веселовский Никита Сергеевич',
  'Cian': 'Сотарев Илья Валерьевич',
  'Mr.Cian': 'Сотарев Илья Валерьевич',
  'Magenta': 'Слинкина Валентина Ангелова',
  'Mrs.Magenta': 'Слинкина Валентина Ангелова',
  'Crimson': 'Новосельцев Никита Владимирович',
  'Mr.Crimson': 'Новосельцев Никита Владимирович',
  'Coral': 'Рукавица Раиса Сергеевна',
  'Mrs.Coral': 'Рукавица Раиса Сергеевна',
  'Lemon': 'Варенов Евгений',
  'Mr.Lemon': 'Варенов Евгений',
  'Orange': 'Гулян Арарат Гарегинович',
  'Dr.Orange': 'Гулян Арарат Гарегинович',
  'Pink': 'Чадакин Андрей',
  'Mr.Pink': 'Чадакин Андрей',
  'Brown': 'Раевский Михаил Александрович',
  'Mr.Brown': 'Раевский Михаил Александрович',
  'Chrome': 'Бевз Алексей',
  'Mr.Chrome': 'Бевз Алексей',
  'Azure': 'Гаязов Алмаз Аликович',
  'Mr.Azure': 'Гаязов Алмаз Аликович',
  'Khaki': 'Абдулкаримов Жебир Харунович',
  'Mr.Khaki': 'Абдулкаримов Жебир Харунович',
  'Grey': 'Авруцкий Сергей Александрович',
  'Mr.Grey': 'Авруцкий Сергей Александрович',
  'Lilac': 'Мырзахметова Лаура Менлибаевна',
  'Mrs.Lilac': 'Мырзахметова Лаура Менлибаевна',
  'Indigo': 'Скворцова Полина Александровна',
  'Ms.Indigo': 'Скворцова Полина Александровна',
  'Scarlet': 'Мацуца Екатерина',
  'Pr.Scarlet': 'Мацуца Екатерина',
  'Yellow': 'Куранова Е.В.',
  'Mrs.Yellow': 'Куранова Е.В.',
  'Onyx': 'Медведев Александр Владимирович',
  'Dr.Onyx': 'Медведев Александр Владимирович',
  'Olive': 'Шестерикова Анна Михайловна',
  'Mrs.Olive': 'Шестерикова Анна Михайловна',
  'Sapphire': 'Небылицын Андрей Александрович',
  'Mr.Sapphire': 'Небылицын Андрей Александрович',
  'Cobalt': 'Курман Куанышбек Каиргельдыулы',
  'Mr.Cobalt': 'Курман Куанышбек Каиргельдыулы',
  'Teal': 'Артемьев Игорь Николаевич',
  'Mr.Teal': 'Артемьев Игорь Николаевич',
  'Blue': 'Апарин Владимир Ильич',
  'Mr.Blue': 'Апарин Владимир Ильич',
  'Magister': 'Убаева Динара Шукуруллаевна',
  'Mrs.Magister': 'Убаева Динара Шукуруллаевна',
};

/**
 * Gets real name of an expert from DB field or dictionary
 */
export function getExpertRealName(expert: any): string {
  if (!expert) return '';
  if (expert.real_name && typeof expert.real_name === 'string' && expert.real_name.trim().length > 1) {
    return expert.real_name.trim();
  }
  if (expert.fio && typeof expert.fio === 'string' && expert.fio.trim().length > 1) {
    return expert.fio.trim();
  }

  const pseudo = (expert.pseudonym || '').trim();
  const greeting = (expert.greeting || '').trim();
  const full = `${greeting}${pseudo}`.trim();

  if (EXPERT_REAL_NAMES[full]) return EXPERT_REAL_NAMES[full];
  if (EXPERT_REAL_NAMES[pseudo]) return EXPERT_REAL_NAMES[pseudo];

  // Try case-insensitive
  for (const [key, val] of Object.entries(EXPERT_REAL_NAMES)) {
    if (key.toLowerCase() === full.toLowerCase() || key.toLowerCase() === pseudo.toLowerCase()) {
      return val;
    }
  }

  return '';
}

/**
 * Normalizes legacy filestore.pro-talk.ru URLs to working file.pro-talk.ru/tgf/
 */
export function normalizeAssetUrl(url?: string | null): string {
  if (!url) return '';
  const raw = String(url).trim();
  if (!raw) return '';
  return raw.replace(/^https?:\/\/filestore\.pro-talk\.ru\//i, 'https://file.pro-talk.ru/tgf/');
}

/**
 * Formats expert pseudonym with greeting e.g. Ms.Violet (without duplicating prefixes like Dr. Dr.)
 */
export function formatExpertPseudonym(expert: any): string {
  if (!expert) return '';
  const greeting = expert.greeting ? String(expert.greeting).trim() : '';
  let pseudo = expert.pseudonym ? String(expert.pseudonym).trim() : '';

  if (!greeting) return pseudo || 'Эксперт SAV AI';
  if (!pseudo) return greeting;

  // If greeting is a long welcome phrase from legacy registrations, don't prepend it
  if (greeting.length > 15) {
    return pseudo || 'Эксперт SAV AI';
  }

  let combined = pseudo.toLowerCase().startsWith(greeting.toLowerCase())
    ? pseudo
    : `${greeting}${pseudo}`;

  combined = combined
    .replace(/\b(Dr\.|Mr\.|Mrs\.|Ms\.|Pr\.)\s*\1/gi, '$1')
    .trim();

  return combined || 'Эксперт SAV AI';
}

/**
 * Formats full display title with both real name and pseudonym
 * e.g. "Фридман Ольга Игоревна (Ms.Violet)"
 */
export function formatExpertFullTitle(expert: any): string {
  if (!expert) return '';
  const realName = getExpertRealName(expert);
  const pseudonym = formatExpertPseudonym(expert);

  if (realName && pseudonym && !realName.toLowerCase().includes(pseudonym.toLowerCase())) {
    return `${realName} (${pseudonym})`;
  }
  return realName || pseudonym || 'Эксперт SAV AI';
}

/**
 * Cleans text for Markdown presentation:
 * 1. Strips system tokens like ✂️✂️✂️, ##IMG:...##, ##INLINE:...##
 * 2. Excludes personal contacts (telegrams, phones) to respect privacy
 */
export function cleanExpertMarkdown(text?: string | null): string {
  if (!text) return '';
  let cleaned = text
    .replace(/##IMG:[^#]+##/g, '')
    .replace(/##INLINE:[^#]+##/g, '')
    .replace(/✂️+/g, '')
    .replace(/Прямой контакт:[^\n]+/gi, '')
    .replace(/Контакт:[^\n]+/gi, '')
    .replace(/Telegram:[^\n]+/gi, '')
    .replace(/Телеграм:[^\n]+/gi, '')
    .replace(/@[a-zA-Z0-9_]{4,}/g, '')
    .replace(/\+7\s?\(?\d{3}\)?\s?\d{3}-?\d{2}-?\d{2}/g, '')
    .replace(/8\s?\(?\d{3}\)?\s?\d{3}-?\d{2}-?\d{2}/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleaned;
}

function safeParseStorageJson<T = any>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function buildExpertNotificationBody(params: {
  expert: any;
  telegramProfile: any;
  stateSelectedPlan?: string;
  stateSelectedPlanDetails?: any;
  fromAISeller?: unknown;
  marketplaceProduct?: any;
  customAuditInfo?: any;
}) {
  const {
    expert,
    telegramProfile,
    stateSelectedPlan,
    stateSelectedPlanDetails,
    fromAISeller,
    marketplaceProduct,
    customAuditInfo,
  } = params;

  const bizInfo = safeParseStorageJson<any>(sessionStorage.getItem('sav-business-info'));
  const planDetails =
    stateSelectedPlanDetails ||
    safeParseStorageJson<any>(sessionStorage.getItem('sav-selected-plan-details'));
  const lastSellerPdf = safeParseStorageJson<any>(sessionStorage.getItem('sav-ai-seller-last-pdf'));
  const lastMpPdf = safeParseStorageJson<any>(sessionStorage.getItem('sav-marketplace-last-pdf'));
  const calculatorData = safeParseStorageJson<any>(sessionStorage.getItem('sav-calculator-data')) || {};

  const auditData =
    customAuditInfo ||
    safeParseStorageJson<any>(
      localStorage.getItem('sav_audit_submission') || sessionStorage.getItem('sav_audit_submission')
    );

  const actionsHistory =
    safeParseStorageJson<any[]>(
      localStorage.getItem('sav_actions_history_ai_seller') ||
        localStorage.getItem('sav_actions_history_calculator')
    ) || [];

  const userUid = localStorage.getItem('sav_user_uid') || undefined;
  const hasSellerContext = Boolean(fromAISeller || planDetails?.package || planDetails?.price);

  const resolvedSellerPdfUrl = planDetails?.pdfUrl || lastSellerPdf?.pdfUrl || undefined;
  const resolvedSellerPdfId = planDetails?.pdfId || lastSellerPdf?.pdfId || undefined;
  const resolvedSellerDirectCloudUrl = planDetails?.directCloudUrl || lastSellerPdf?.directCloudUrl || undefined;
  const resolvedSellerPdfFilename = planDetails?.pdfFilename || lastSellerPdf?.filename || undefined;

  const resolvedMpPdfUrl = marketplaceProduct?.pdfUrl || lastMpPdf?.pdfUrl || undefined;
  const resolvedMpPdfId = marketplaceProduct?.pdfId || lastMpPdf?.pdfId || undefined;
  const resolvedMpDirectCloudUrl = marketplaceProduct?.directCloudUrl || lastMpPdf?.directCloudUrl || undefined;
  const resolvedMpPdfFilename = marketplaceProduct?.pdfFilename || lastMpPdf?.filename || undefined;

  const topPdfUrl = marketplaceProduct
    ? resolvedMpPdfUrl
    : hasSellerContext
      ? resolvedSellerPdfUrl
      : calculatorData?.pdfUrl;
  const topPdfId = marketplaceProduct
    ? resolvedMpPdfId
    : hasSellerContext
      ? resolvedSellerPdfId
      : calculatorData?.pdfId;
  const topDirectCloudUrl = marketplaceProduct
    ? resolvedMpDirectCloudUrl
    : hasSellerContext
      ? resolvedSellerDirectCloudUrl
      : calculatorData?.directCloudUrl;
  const topPdfFilename = marketplaceProduct
    ? resolvedMpPdfFilename
    : hasSellerContext
      ? resolvedSellerPdfFilename
      : calculatorData?.pdfFilename;

  const aiSellerData = hasSellerContext
    ? {
        businessType: bizInfo
          ? `${bizInfo.segment} / ${bizInfo.category} / ${bizInfo.sphere}`
          : undefined,
        classificationResult: bizInfo?.description || undefined,
        selectedPlan:
          planDetails?.package ||
          sessionStorage.getItem('sav-selected-plan') ||
          stateSelectedPlan ||
          undefined,
        presentationText: sessionStorage.getItem('sav-presentation-text') || undefined,
        price: planDetails?.price || undefined,
        basePrice: planDetails?.basePrice || undefined,
        discountPercent: planDetails?.discountPercent || undefined,
        paymentType:
          planDetails?.paymentType ||
          (sessionStorage.getItem('sav-payment-type') as 'monthly' | 'onetime' | null) ||
          'monthly',
        features: Array.isArray(planDetails?.tariffFeatures) ? planDetails.tariffFeatures : undefined,
        imageUrl: planDetails?.imageUrl || bizInfo?.image_url || undefined,
        pdfUrl: resolvedSellerPdfUrl,
        pdfId: resolvedSellerPdfId,
        directCloudUrl: resolvedSellerDirectCloudUrl,
        pdfFilename: resolvedSellerPdfFilename,
      }
    : undefined;

  const enrichedMp = marketplaceProduct
    ? {
        ...marketplaceProduct,
        pdfUrl: resolvedMpPdfUrl,
        pdfId: resolvedMpPdfId,
        directCloudUrl: resolvedMpDirectCloudUrl,
        pdfFilename: resolvedMpPdfFilename,
      }
    : undefined;

  return {
    expert: {
      id: expert.id,
      greeting: expert.greeting,
      pseudonym: expert.pseudonym,
      spheres: expert.spheres,
      telegram: expert.telegram,
      telegram_id: expert.telegram_id || undefined,
    },
    clientInfo: {
      telegramId: telegramProfile?.telegram_id
        ? String(telegramProfile.telegram_id)
        : userUid
          ? String(userUid)
          : null,
      telegramUsername:
        telegramProfile?.username ||
        (auditData?.telegram ? String(auditData.telegram).replace('@', '') : null),
      fullName:
        [telegramProfile?.first_name, telegramProfile?.last_name].filter(Boolean).join(' ') ||
        auditData?.fullName ||
        null,
      firstName: telegramProfile?.first_name || null,
      lastName: telegramProfile?.last_name || null,
      phone: auditData?.phone || auditData?.contact || null,
    },
    auditInfo: auditData || undefined,
    marketplaceProduct: enrichedMp,
    aiSellerInfo: aiSellerData,
    calculatorInfo: calculatorData?.company || calculatorData?.finalBotCost ? calculatorData : undefined,
    businessInfo: bizInfo || undefined,
    actionsHistory,
    userUid,
    pdfUrl: topPdfUrl,
    pdfId: topPdfId,
    directCloudUrl: topDirectCloudUrl,
    pdfFilename: topPdfFilename,
    source: marketplaceProduct
      ? 'marketplace_product'
      : hasSellerContext
        ? 'ai-seller'
        : 'calculator',
  };
}

export function buildExpertAuditInitialData(params: {
  expert: any | null;
  stateSelectedPlan?: string;
  stateSelectedPlanDetails?: any;
  stateAuditData?: any;
  fromAISeller?: boolean;
  marketplaceProduct?: any;
}) {
  const {
    expert,
    stateSelectedPlan,
    stateSelectedPlanDetails,
    stateAuditData,
    fromAISeller,
    marketplaceProduct,
  } = params;

  if (!expert) return undefined;

  const planDetails =
    stateSelectedPlanDetails ||
    safeParseStorageJson<any>(sessionStorage.getItem('sav-selected-plan-details'));
  const lastSellerPdf = safeParseStorageJson<any>(sessionStorage.getItem('sav-ai-seller-last-pdf'));
  const lastMpPdf = safeParseStorageJson<any>(sessionStorage.getItem('sav-marketplace-last-pdf'));
  const calcData = safeParseStorageJson<any>(sessionStorage.getItem('sav-calculator-data'));

  const resolvedExpertName = formatExpertPseudonym(expert);
  const resolvedPlanPackage =
    marketplaceProduct?.selectedTariff ||
    planDetails?.package ||
    stateSelectedPlan ||
    sessionStorage.getItem('sav-selected-plan') ||
    undefined;

  const resolvedTariffName =
    marketplaceProduct?.productName ||
    planDetails?.tariffName ||
    (resolvedPlanPackage ? `Тариф «${resolvedPlanPackage}»` : undefined);

  const resolvedPrice =
    marketplaceProduct?.price || planDetails?.price || calcData?.finalBotCost || undefined;

  const resolvedPaymentType =
    marketplaceProduct?.paymentModel ||
    planDetails?.paymentType ||
    (sessionStorage.getItem('sav-payment-type') as 'monthly' | 'onetime' | null) ||
    undefined;

  const resolvedPdfUrl = marketplaceProduct
    ? marketplaceProduct.pdfUrl || lastMpPdf?.pdfUrl
    : planDetails?.pdfUrl || lastSellerPdf?.pdfUrl || calcData?.pdfUrl;

  const resolvedPdfId = marketplaceProduct
    ? marketplaceProduct.pdfId || lastMpPdf?.pdfId
    : planDetails?.pdfId || lastSellerPdf?.pdfId || calcData?.pdfId;

  const resolvedDirectCloudUrl = marketplaceProduct
    ? marketplaceProduct.directCloudUrl || lastMpPdf?.directCloudUrl
    : planDetails?.directCloudUrl || lastSellerPdf?.directCloudUrl || calcData?.directCloudUrl;

  const resolvedPdfFilename = marketplaceProduct
    ? marketplaceProduct.pdfFilename || lastMpPdf?.filename
    : planDetails?.pdfFilename || lastSellerPdf?.filename || calcData?.pdfFilename;

  return {
    expertId: expert.id,
    expertName: resolvedExpertName,
    expertTelegram: expert.telegram || '',
    source: marketplaceProduct
      ? 'marketplace_product_audit'
      : fromAISeller || planDetails
        ? 'ai_seller_expert_selection'
        : 'expert_selection',
    tariffPackage: resolvedPlanPackage,
    tariffName: resolvedTariffName,
    tariffDescription:
      marketplaceProduct?.shortDescription || planDetails?.tariffDescription || undefined,
    tariffFeatures: planDetails?.tariffFeatures || stateAuditData?.tariffFeatures || undefined,
    price: resolvedPrice,
    paymentType: resolvedPaymentType,
    discountPercent: planDetails?.discountPercent || undefined,
    imageUrl:
      marketplaceProduct?.productImage ||
      planDetails?.imageUrl ||
      calcData?.imageUrl ||
      undefined,
    pdfUrl: resolvedPdfUrl || undefined,
    pdfId: resolvedPdfId || undefined,
    directCloudUrl: resolvedDirectCloudUrl || undefined,
    pdfFilename: resolvedPdfFilename || undefined,
    marketplaceProduct: marketplaceProduct || undefined,
    customNotes: marketplaceProduct?.customNotes || stateAuditData?.customNotes || undefined,
  };
}

export interface EnsuredExpertPdfInfo {
  pdfUrl?: string;
  pdfId?: string;
  directCloudUrl?: string;
  pdfFilename?: string;
}

export async function ensureExpertSelectionPdf(params: {
  telegramId?: string | number | null;
  marketplaceProduct?: any;
  selectedPlanDetails?: any;
  selectedPlan?: string;
  fromAISeller?: boolean;
  modalCtx?: {
    companyName?: string;
    fullName?: string;
    contactValue?: string;
    contactMethod?: string;
    additionalNote?: string;
  };
}): Promise<EnsuredExpertPdfInfo | null> {
  const { telegramId, marketplaceProduct, selectedPlanDetails, selectedPlan, fromAISeller, modalCtx } = params;

  try {
    const userUid = telegramId
      ? String(telegramId)
      : (localStorage.getItem('sav_user_uid') || undefined);
    const noteOverride = Boolean(modalCtx?.additionalNote && modalCtx.additionalNote.trim());
    const modalCompanyClean = (modalCtx?.companyName || '').trim().toLowerCase();

    if (marketplaceProduct) {
      if (!noteOverride && !modalCompanyClean && (marketplaceProduct.pdfUrl || marketplaceProduct.pdfId)) {
        return {
          pdfUrl: marketplaceProduct.pdfUrl,
          pdfId: marketplaceProduct.pdfId,
          directCloudUrl: marketplaceProduct.directCloudUrl,
          pdfFilename: marketplaceProduct.pdfFilename,
        };
      }
      if (!noteOverride) {
        try {
          const cachedMp = sessionStorage.getItem('sav-marketplace-last-pdf');
          if (cachedMp) {
            const parsed = JSON.parse(cachedMp);
            const cachedComp = String(parsed?.company || '').trim().toLowerCase();
            const companyMatches = !modalCompanyClean || !cachedComp || cachedComp === modalCompanyClean;
            if (parsed?.pdfUrl && companyMatches && (!marketplaceProduct.productId || parsed.productId === marketplaceProduct.productId)) {
              return {
                pdfUrl: parsed.pdfUrl,
                pdfId: parsed.pdfId,
                directCloudUrl: parsed.directCloudUrl,
                pdfFilename: parsed.filename,
              };
            }
          }
        } catch {}
      }

      const matchedProduct =
        INITIAL_MARKETPLACE_ITEMS.find((item) => item.id === marketplaceProduct.productId) ||
        ({
          id: marketplaceProduct.productId || 'mp_custom',
          name: marketplaceProduct.productName || 'ИИ-решение SAV AI',
          category: marketplaceProduct.productCategory || 'ИИ-Ассистент',
          shortDescription: marketplaceProduct.shortDescription || 'Автономный интеллектуальный ассистент SAV AI.',
          fullDescription: marketplaceProduct.shortDescription || '',
          price: Number(marketplaceProduct.price) || 3600,
          imageUrl: marketplaceProduct.productImage || '',
        } as any);

      const mpPdf = await generateProductProposalPdf({
        product: matchedProduct,
        selectedVariant: marketplaceProduct.selectedTariff
          ? ({
              id: 'selected',
              name: marketplaceProduct.selectedTariff,
              price: Number(marketplaceProduct.price) || 3600,
            } as any)
          : undefined,
        paymentModel: marketplaceProduct.paymentModel,
        activeSelectedPrice: Number(marketplaceProduct.price) || undefined,
        companyName: modalCtx?.companyName?.trim() || undefined,
        customNotes: modalCtx?.additionalNote?.trim() || marketplaceProduct.customNotes || undefined,
        userUid,
        downloadFile: false,
      });
      if (mpPdf?.pdfUrl || mpPdf?.pdfId) {
        try {
          sessionStorage.setItem('sav-marketplace-last-pdf', JSON.stringify({
            productId: marketplaceProduct.productId || matchedProduct.id,
            pdfUrl: mpPdf.pdfUrl,
            pdfId: mpPdf.pdfId,
            directCloudUrl: mpPdf.directCloudUrl,
            filename: mpPdf.filename,
          }));
        } catch {}
        return {
          pdfUrl: mpPdf.pdfUrl,
          pdfId: mpPdf.pdfId,
          directCloudUrl: mpPdf.directCloudUrl,
          pdfFilename: mpPdf.filename,
        };
      }
      return null;
    }

    if (!noteOverride) {
      const existingPlanPdfUrl = selectedPlanDetails?.pdfUrl;
      const existingPlanPdfId = selectedPlanDetails?.pdfId;
      if ((existingPlanPdfUrl || existingPlanPdfId) && !modalCompanyClean) {
        return {
          pdfUrl: existingPlanPdfUrl,
          pdfId: existingPlanPdfId,
          directCloudUrl: selectedPlanDetails?.directCloudUrl,
          pdfFilename: selectedPlanDetails?.pdfFilename,
        };
      }

      try {
        const cachedSeller = sessionStorage.getItem('sav-ai-seller-last-pdf');
        if (cachedSeller) {
          const parsed = JSON.parse(cachedSeller);
          const cachedComp = String(parsed?.company || '').trim().toLowerCase();
          const companyMatches = !modalCompanyClean || !cachedComp || cachedComp === modalCompanyClean;
          if (parsed?.pdfUrl && companyMatches) {
            return {
              pdfUrl: parsed.pdfUrl,
              pdfId: parsed.pdfId,
              directCloudUrl: parsed.directCloudUrl,
              pdfFilename: parsed.filename,
            };
          }
        }
      } catch {}
    }

    const storedPlansRaw = sessionStorage.getItem('sav-plans');
    const storedBizRaw = sessionStorage.getItem('sav-business-info');
    if (fromAISeller || storedPlansRaw || storedBizRaw) {
      const parsedPlans = storedPlansRaw ? JSON.parse(storedPlansRaw) : [];
      const parsedBiz = storedBizRaw ? JSON.parse(storedBizRaw) : null;
      if (Array.isArray(parsedPlans) && parsedPlans.length > 0) {
        const targetPlanName =
          selectedPlanDetails?.package ||
          selectedPlan ||
          sessionStorage.getItem('sav-selected-plan');
        const singlePlan =
          parsedPlans.find((p: any) => p.package === targetPlanName) || parsedPlans[0] || null;
        const paymentType =
          (sessionStorage.getItem('sav-payment-type') as 'monthly' | 'onetime' | null) || 'monthly';
        const companyName =
          modalCtx?.companyName?.trim() ||
          sessionStorage.getItem('sav-company-name') ||
          parsedBiz?.company_name ||
          parsedBiz?.companyName ||
          'Ваш бизнес';
        const sellerPdf = await generatePresentationPdf({
          companyName,
          businessInfo: parsedBiz,
          businessDescription: sessionStorage.getItem('sav-business-description') || parsedBiz?.description,
          customNotes: modalCtx?.additionalNote?.trim() || undefined,
          plans: parsedPlans,
          singlePlan,
          paymentType,
          imageUrl: selectedPlanDetails?.imageUrl || parsedBiz?.image_url || parsedBiz?.imageUrl,
          userUid,
          downloadFile: false,
        });
        if (sellerPdf?.pdfUrl || sellerPdf?.pdfId) {
          try {
            sessionStorage.setItem('sav-ai-seller-last-pdf', JSON.stringify({
              pdfUrl: sellerPdf.pdfUrl,
              pdfId: sellerPdf.pdfId,
              directCloudUrl: sellerPdf.directCloudUrl,
              filename: sellerPdf.filename,
            }));
          } catch {}
          return {
            pdfUrl: sellerPdf.pdfUrl,
            pdfId: sellerPdf.pdfId,
            directCloudUrl: sellerPdf.directCloudUrl,
            pdfFilename: sellerPdf.filename,
          };
        }
      }
    }
  } catch (err) {
    console.warn('[ExpertSelection ensurePdf note]', err);
  }
  return null;
}

