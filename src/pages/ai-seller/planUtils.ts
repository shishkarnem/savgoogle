import { PlanData, BusinessInfo } from '@/types';

export type PaymentType = 'monthly' | 'onetime';

export interface CalculationHistoryItem {
  id: string;
  timestamp: number;
  companyName: string;
  sphere?: string;
  segment?: string;
  category?: string;
  businessDescription?: string;
  imageUrl?: string;
  plans: PlanData[];
}

export interface StoredBusinessInfoResult {
  type: string | null;
  classification: string | null;
  businessDescription: string | null;
  companyName: string | null;
  raw: BusinessInfo | null;
  imageUrl?: string | null;
}

export function loadStoredBusinessInfo(): StoredBusinessInfoResult {
  const stored = sessionStorage.getItem('sav-business-info');
  const businessDescription = sessionStorage.getItem('sav-business-description');
  const storedCompany =
    sessionStorage.getItem('sav-company-name') ||
    sessionStorage.getItem('sav-project-name') ||
    localStorage.getItem('sav_company_name') ||
    localStorage.getItem('sav_project_name');

  if (!stored) {
    return {
      type: null,
      classification: null,
      businessDescription: businessDescription || null,
      companyName: storedCompany || null,
      raw: null,
      imageUrl: null
    };
  }

  try {
    const info: BusinessInfo = JSON.parse(stored);
    const companyName = info.company_name || (info as any).companyName || storedCompany || null;
    return {
      type: `${info.segment} / ${info.category} / ${info.sphere}`,
      classification: info.description || null,
      businessDescription: businessDescription || info.description || null,
      companyName,
      raw: info,
      imageUrl: info.image_url || null
    };
  } catch {
    return {
      type: null,
      classification: null,
      businessDescription: businessDescription || null,
      companyName: storedCompany || null,
      raw: null,
      imageUrl: null
    };
  }
}

export function calculatePlanPriceDetails(
  plan: PlanData,
  currentPaymentType: PaymentType,
  discountPercent: number,
  applyDiscount: (n: number) => number
) {
  const monthlyBase =
    plan.monthlyPrice ||
    (currentPaymentType === 'monthly' ? plan.priceMonth : Math.round(plan.priceMonth * 0.2)) ||
    10000;
  const onetimeBase =
    plan.onetimePrice ||
    (currentPaymentType === 'onetime' ? plan.priceMonth : Math.round(monthlyBase / 0.2)) ||
    50000;

  const isOnetime = currentPaymentType === 'onetime';
  const currentBase = isOnetime ? onetimeBase : monthlyBase;
  const altBase = isOnetime ? monthlyBase : onetimeBase;

  const hasDiscount = discountPercent > 0;
  const currentFinal = hasDiscount ? applyDiscount(currentBase) : currentBase;
  const altFinal = hasDiscount ? applyDiscount(altBase) : altBase;

  return {
    monthlyBase,
    onetimeBase,
    currentBase,
    currentFinal,
    altBase,
    altFinal,
    hasDiscount,
    discountPercent,
    currentSuffix: isOnetime ? ' ₽' : ' ₽/мес',
    altSuffix: isOnetime ? ' ₽/мес' : ' ₽'
  };
}

export interface SellerPdfCacheInfo {
  filename?: string;
  pdfUrl?: string;
  pdfId?: string;
  directCloudUrl?: string;
  configKey?: string;
}

export function buildSellerPdfConfigKey(params: {
  companyName?: string | null;
  planPackage?: string | null;
  paymentType: PaymentType;
  discountPercent?: number;
  imageUrl?: string | null;
  customNotes?: string | null;
}): string {
  return [
    (params.companyName || '').trim(),
    (params.planPackage || 'all').trim(),
    params.paymentType,
    String(params.discountPercent || 0),
    (params.imageUrl || '').trim().slice(-40),
    (params.customNotes || '').trim().slice(0, 80)
  ].join('|');
}

export function buildSellerAuditInitialData(params: {
  auditTargetPlan: PlanData | null;
  paymentType: PaymentType;
  discountPercent: number;
  applyDiscount: (n: number) => number;
  generatedImage: string;
  businessInfo: StoredBusinessInfoResult;
  lastPdfInfo: SellerPdfCacheInfo | null;
  expectedPdfKey: string;
}) {
  const {
    auditTargetPlan,
    paymentType,
    discountPercent,
    applyDiscount,
    generatedImage,
    businessInfo,
    lastPdfInfo,
    expectedPdfKey
  } = params;

  const isPdfFresh = lastPdfInfo?.configKey === expectedPdfKey;
  const companyName =
    businessInfo.companyName ||
    (businessInfo.raw as any)?.companyName ||
    (businessInfo.raw as any)?.company_name ||
    sessionStorage.getItem('sav-company-name') ||
    undefined;

  return {
    source: 'ai_seller_plans',
    tariffName:
      auditTargetPlan?.custom_title ||
      auditTargetPlan?.name ||
      (auditTargetPlan ? `Тариф ${auditTargetPlan.package}` : undefined),
    tariffPackage: auditTargetPlan?.package,
    tariffDescription: auditTargetPlan?.custom_description || auditTargetPlan?.fullDescription,
    tariffFeatures: auditTargetPlan ? (auditTargetPlan.baseFeatures || auditTargetPlan.features) : undefined,
    blueprintMarkdown: auditTargetPlan?.full_blueprint_markdown || auditTargetPlan?.blueprintMarkdown,
    price: auditTargetPlan
      ? calculatePlanPriceDetails(auditTargetPlan, paymentType, discountPercent, applyDiscount).currentFinal
      : undefined,
    discountPercent,
    paymentType,
    imageUrl: generatedImage || businessInfo.imageUrl || undefined,
    pdfUrl: isPdfFresh ? lastPdfInfo?.pdfUrl : undefined,
    pdfId: isPdfFresh ? lastPdfInfo?.pdfId : undefined,
    directCloudUrl: isPdfFresh ? lastPdfInfo?.directCloudUrl : undefined,
    pdfFilename: isPdfFresh ? lastPdfInfo?.filename : undefined,
    businessInfo: {
      sphere: businessInfo.raw?.sphere || undefined,
      segment: businessInfo.raw?.segment || undefined,
      category: businessInfo.raw?.category || undefined,
      companyName,
      description: businessInfo.businessDescription || businessInfo.raw?.description || undefined,
      userInput: businessInfo.raw?.userInput || undefined,
      imageUrl: generatedImage || businessInfo.imageUrl || undefined
    }
  };
}

export function mergePlansWithSession(calculated: PlanData[], paymentType: PaymentType): PlanData[] {
  const stored = sessionStorage.getItem('sav-plans');
  if (!stored) return calculated;
  try {
    const storedPlans: PlanData[] = JSON.parse(stored);
    return calculated.map((cp) => {
      const sp = storedPlans.find(
        (p) => p.package === cp.package || p.package?.toLowerCase() === cp.package?.toLowerCase()
      );
      const monthly =
        cp.monthlyPrice ||
        sp?.monthlyPrice ||
        (paymentType === 'monthly' ? cp.priceMonth : Math.round(cp.priceMonth * 0.2));
      const onetime =
        cp.onetimePrice ||
        sp?.onetimePrice ||
        (paymentType === 'onetime' ? cp.priceMonth : Math.round(monthly / 0.2));
      const currentPrice = paymentType === 'onetime' ? onetime : monthly;

      if (sp) {
        return {
          ...cp,
          name: sp.name || sp.custom_title || cp.name,
          custom_title: sp.custom_title || sp.name || cp.name,
          fullDescription: sp.fullDescription || sp.custom_description || cp.fullDescription,
          custom_description: sp.custom_description || sp.fullDescription || cp.fullDescription,
          key_benefits:
            sp.key_benefits && sp.key_benefits.length > 0
              ? sp.key_benefits
              : sp.features
                ? sp.features.slice(0, 4)
                : [],
          features: sp.features && sp.features.length > 0 ? sp.features : cp.features,
          baseFeatures: cp.baseFeatures || sp.baseFeatures || cp.features,
          messengerOptions: cp.messengerOptions || sp.messengerOptions,
          duration: cp.duration || sp.duration,
          roiHighlight: sp.roiHighlight || sp.roi_highlight || cp.roiHighlight,
          roi_highlight: sp.roi_highlight || sp.roiHighlight || cp.roiHighlight,
          blueprintMarkdown: sp.blueprintMarkdown || sp.full_blueprint_markdown || cp.blueprintMarkdown,
          full_blueprint_markdown:
            sp.full_blueprint_markdown || sp.blueprintMarkdown || cp.blueprintMarkdown,
          monthlyPrice: monthly,
          onetimePrice: onetime,
          priceMonth: currentPrice
        };
      }
      return {
        ...cp,
        custom_title: cp.name,
        custom_description: cp.fullDescription,
        baseFeatures: cp.baseFeatures || cp.features,
        monthlyPrice: monthly,
        onetimePrice: onetime,
        priceMonth: currentPrice
      };
    });
  } catch {
    return calculated;
  }
}

