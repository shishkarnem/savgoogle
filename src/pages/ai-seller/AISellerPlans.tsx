import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { PlanData, BusinessInfo } from '@/types';
import { FALLBACK_PLANS } from '@/constants';
import Header from '@/components/Header';
import Rivets from '@/components/Rivets';
import GlassBubbleButton from '@/components/GlassBubbleButton';
import GlobalFooter from '@/components/GlobalFooter';
import PageSeo, { buildBreadcrumbJsonLd } from '@/components/common/PageSeo';
import AuditSubmittedBanner, { AuditSubmittedBannerData } from '@/components/common/AuditSubmittedBanner';
import {
  Repeat,
  Zap,
  ChevronLeft,
  Tag,
  ShieldCheck,
  UserCheck,
  Download,
  History,
  Loader2 as PromoLoader
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTelegramAuth } from '@/contexts/TelegramAuthContext';
import { useActionTracker } from '@/hooks/useActionTracker';
import { usePromoCode } from '@/hooks/usePromoCode';
import { Input } from '@/components/ui/input';
import { useLeadTracker } from '@/hooks/useLeadTracker';
import { fetchPlansFromDatabase } from '@/services/sheetService';
import BusinessAuditModal from '@/components/BusinessAuditModal';
import { splitNumberedList } from '@/utils/textUtils';
import { generatePresentationPdf } from '@/utils/presentationPdf';
import { useToast } from '@/hooks/use-toast';
import { PlanDetailsModal, DEFAULT_ALL_CHANNELS } from './PlanDetailsModal';
import { SellerPdfProgressCard } from './SellerPdfProgressCard';
import { PlanCard } from './PlanCard';
import {
  PaymentType,
  CalculationHistoryItem,
  SellerPdfCacheInfo,
  loadStoredBusinessInfo,
  calculatePlanPriceDetails,
  buildSellerPdfConfigKey,
  buildSellerAuditInitialData,
  mergePlansWithSession
} from './planUtils';

const pageVariants = {
  initial: { opacity: 0, y: 20, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -10, filter: 'blur(4px)' },
};

const AISellerPlans: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { referralPromo, user: tgUser } = useTelegramAuth();
  const [plans, setPlans] = useState<PlanData[]>([]);
  const [selectedPlanModal, setSelectedPlanModal] = useState<PlanData | null>(null);
  const [paymentType, setPaymentType] = useState<PaymentType>('monthly');
  const [generatedImage, setGeneratedImage] = useState<string>('');

  // History Carousel State
  const [calcHistory, setCalcHistory] = useState<CalculationHistoryItem[]>([]);
  const [activeHistoryIndex, setActiveHistoryIndex] = useState<number>(0);
  
  // Accordion state for "Краткое описание" and "Опции" on plan cards
  const [expandedDescriptions, setExpandedDescriptions] = useState<Record<string, boolean>>({});
  const [expandedOptions, setExpandedOptions] = useState<Record<string, boolean>>({});

  // Multi-select channels state for the detailed modal
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  const [isChannelsDropdownOpen, setIsChannelsDropdownOpen] = useState<boolean>(true);

  // PDF Export loading state and progress tracking
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [pdfProgress, setPdfProgress] = useState<number>(0);
  const [pdfStatusText, setPdfStatusText] = useState<string>('');
  const [downloadingPlanId, setDownloadingPlanId] = useState<string | null>(null);
  const [clickPosition, setClickPosition] = useState<{ x: number; y: number } | null>(null);
  const [lastPdfInfo, setLastPdfInfo] = useState<SellerPdfCacheInfo | null>(() => {
    try {
      const raw = sessionStorage.getItem('sav-ai-seller-last-pdf');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Free Business Audit Modal & Submitted Banner State
  const [isAuditModalOpen, setIsAuditModalOpen] = useState<boolean>(false);
  const [auditTargetPlan, setAuditTargetPlan] = useState<PlanData | null>(null);
  const [submittedAuditBanner, setSubmittedAuditBanner] = useState<AuditSubmittedBannerData | null>(() => {
    try {
      const raw = sessionStorage.getItem('sav-ai-seller-audit-submitted');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const inFlightPdfMapRef = useRef<
    Map<string, Promise<{ pdfUrl?: string; pdfId?: string; directCloudUrl?: string; pdfFilename?: string } | null>>
  >(new Map());

  const { trackAction } = useActionTracker('ai_seller');
  const { promoCode, setPromoCode, isChecking, promoResult, checkPromo, applyDiscount } = usePromoCode();
  const { updateLead, existingLead, isLoaded: leadLoaded } = useLeadTracker();

  const toggleDescExpand = (pkg: string) => {
    setExpandedDescriptions(prev => ({ ...prev, [pkg]: !prev[pkg] }));
  };

  const toggleOptionsExpand = (pkg: string) => {
    setExpandedOptions(prev => ({ ...prev, [pkg]: !prev[pkg] }));
  };

  const toggleChannelSelection = (ch: string) => {
    setSelectedChannels(prev => 
      prev.includes(ch) ? prev.filter(c => c !== ch) : [...prev, ch]
    );
  };

  // Load calculations history from localStorage
  useEffect(() => {
    try {
      const histRaw = localStorage.getItem('sav_user_calculations_history');
      if (histRaw) {
        const parsed = JSON.parse(histRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCalcHistory(parsed);
        }
      }
    } catch (e) {
      console.warn('Failed to parse calculations history:', e);
    }
  }, []);

  const handleSelectCalculation = (item: CalculationHistoryItem, index: number) => {
    setActiveHistoryIndex(index);
    if (item.plans && item.plans.length > 0) {
      setPlans(item.plans);
      sessionStorage.setItem('sav-plans', JSON.stringify(item.plans));
    }
    if (item.imageUrl) {
      setGeneratedImage(item.imageUrl);
    }
    if (item.companyName) {
      sessionStorage.setItem('sav-company-name', item.companyName);
    }
    if (item.businessDescription) {
      sessionStorage.setItem('sav-business-description', item.businessDescription);
    }
    if (item.sphere && item.segment && item.category) {
      const info: BusinessInfo = {
        company_name: item.companyName,
        sphere: item.sphere as any,
        segment: item.segment as any,
        category: item.category as any,
        description: item.businessDescription || '',
        praise: '',
        image_url: item.imageUrl
      };
      sessionStorage.setItem('sav-business-info', JSON.stringify(info));
    }
    setLastPdfInfo(null);
    sessionStorage.removeItem('sav-ai-seller-last-pdf');
    setSubmittedAuditBanner(null);
    sessionStorage.removeItem('sav-ai-seller-audit-submitted');
    trackAction('switch_calculation_history', { page: '/ai-seller/plans', calcId: item.id });
  };

  const getBusinessInfo = loadStoredBusinessInfo;

  useEffect(() => {
    const bInfo = getBusinessInfo();
    if (bInfo.imageUrl) {
      setGeneratedImage(bInfo.imageUrl);
    }
  }, []);

  // Auto-fill promo from referral code
  useEffect(() => {
    if (referralPromo && !promoCode) {
      setPromoCode(referralPromo);
      checkPromo(referralPromo);
    }
  }, [referralPromo]);

  // Pre-fill promo from existing lead
  useEffect(() => {
    if (leadLoaded && existingLead?.promo && !promoCode && !referralPromo) {
      setPromoCode(existingLead.promo);
      checkPromo(existingLead.promo);
    }
  }, [leadLoaded, existingLead]);

  const loadTariffs = async (pType: PaymentType) => {
    const bInfo = getBusinessInfo();
    let calculated: PlanData[] = [];
    if (bInfo.raw) {
      calculated = await fetchPlansFromDatabase({
        sphere: bInfo.raw.sphere,
        segment: bInfo.raw.segment,
        category: bInfo.raw.category,
        paymentType: pType
      });
    } else {
      calculated = FALLBACK_PLANS;
    }

    setPlans(mergePlansWithSession(calculated, pType));
  };

  useEffect(() => {
    loadTariffs(paymentType);
  }, [paymentType]);

  useEffect(() => {
    trackAction('view_plans', { page: '/ai-seller/plans' });
  }, []);

  const displayPlans = plans.length > 0 ? plans : FALLBACK_PLANS;

  const handlePaymentTypeToggle = (type: PaymentType) => {
    setPaymentType(type);
    sessionStorage.setItem('sav-payment-type', type);
    if (selectedPlanModal) {
      const updated = displayPlans.find(p => p.package === selectedPlanModal.package);
      if (updated) {
        setSelectedPlanModal(updated);
      }
    }
  };

  const handleOpenBlueprint = (plan: PlanData) => {
    setSelectedPlanModal(plan);
    trackAction('open_blueprint_modal', { page: '/ai-seller/plans', value: plan.package });

    // Initialize selected channels for this plan
    let planChannels = splitNumberedList(plan.messengerOptions);
    if (planChannels.length === 0) {
      planChannels = DEFAULT_ALL_CHANNELS.slice(0, 4);
    }
    setSelectedChannels(planChannels);

    const prices = getPlanPriceDetails(plan, paymentType);
    updateLead({
      tariff: plan.package,
      tariff_sum: String(prices.currentBase),
      tariff_sale: String(prices.currentFinal),
      sale_percent: prices.discountPercent,
    });
  };

  const getCurrentConfigKey = (planPackage?: string | null) => {
    const bInfo = getBusinessInfo();
    const companyName = (bInfo.raw as any)?.companyName || (bInfo.raw as any)?.company_name || bInfo.companyName || 'Бизнес';
    const discountPercent = promoResult?.isValid ? (promoResult.discountPercent || 0) : 0;
    return buildSellerPdfConfigKey({
      companyName,
      planPackage: planPackage || 'all',
      paymentType,
      discountPercent,
      imageUrl: generatedImage || bInfo.imageUrl
    });
  };

  const ensureSellerPdfForPlan = async (
    targetPlan?: PlanData | null,
    downloadFile = false,
    modalCtx?: {
      companyName?: string;
      additionalNote?: string;
      isNoteModified?: boolean;
      onProgress?: (progress: number, statusText: string) => void;
    }
  ) => {
    const bInfo = getBusinessInfo();
    const discountPercent = promoResult?.isValid ? (promoResult.discountPercent || 0) : 0;
    const companyName =
      (modalCtx?.companyName || '').trim() ||
      (bInfo.raw as any)?.companyName ||
      (bInfo.raw as any)?.company_name ||
      bInfo.companyName ||
      'Бизнес';
    const effectiveImg = generatedImage || bInfo.imageUrl;
    const customNotes = modalCtx?.isNoteModified ? (modalCtx?.additionalNote || '').trim() : '';
    const configKey = buildSellerPdfConfigKey({
      companyName,
      planPackage: targetPlan?.package || 'all',
      paymentType,
      discountPercent,
      imageUrl: effectiveImg,
      customNotes
    });

    if (!downloadFile) {
      if (lastPdfInfo?.configKey === configKey && (lastPdfInfo.pdfUrl || lastPdfInfo.pdfId)) {
        return {
          pdfUrl: lastPdfInfo.pdfUrl,
          pdfId: lastPdfInfo.pdfId,
          directCloudUrl: lastPdfInfo.directCloudUrl,
          pdfFilename: lastPdfInfo.filename
        };
      }
      try {
        const storedPdfRaw = sessionStorage.getItem('sav-ai-seller-last-pdf');
        if (storedPdfRaw) {
          const parsedPdf = JSON.parse(storedPdfRaw);
          if (parsedPdf?.configKey === configKey && (parsedPdf.pdfUrl || parsedPdf.pdfId)) {
            return {
              pdfUrl: parsedPdf.pdfUrl,
              pdfId: parsedPdf.pdfId,
              directCloudUrl: parsedPdf.directCloudUrl,
              pdfFilename: parsedPdf.filename
            };
          }
        }
      } catch {}

      const activePromise = inFlightPdfMapRef.current.get(configKey);
      if (activePromise) {
        return activePromise;
      }
    }

    const runPromise = (async () => {
      const userUid = tgUser?.id ? String(tgUser.id) : (localStorage.getItem('sav_user_uid') || undefined);
      const uploaded = await generatePresentationPdf({
        companyName,
        businessInfo: bInfo.raw,
        businessDescription: bInfo.businessDescription,
        customNotes: customNotes || undefined,
        plans: displayPlans,
        singlePlan: targetPlan || undefined,
        paymentType,
        discountPercent,
        imageUrl: effectiveImg,
        userUid,
        downloadFile,
        configKey,
        onProgress: (progress, statusText) => {
          setPdfProgress(progress);
          setPdfStatusText(statusText);
          modalCtx?.onProgress?.(progress, statusText);
        }
      });

      if (uploaded?.pdfUrl || uploaded?.pdfId) {
        const cacheInfo: SellerPdfCacheInfo = {
          filename: uploaded.filename,
          pdfUrl: uploaded.pdfUrl,
          pdfId: uploaded.pdfId,
          directCloudUrl: uploaded.directCloudUrl,
          configKey
        };
        setLastPdfInfo(cacheInfo);
        if (downloadFile) {
          toast({
            title: 'PDF-презентация сохранена!',
            description: 'Файл скачан и загружен в файловое хранилище SAV AI.'
          });
        }
        return {
          pdfUrl: uploaded.pdfUrl,
          pdfId: uploaded.pdfId,
          directCloudUrl: uploaded.directCloudUrl,
          pdfFilename: uploaded.filename
        };
      }
      if (downloadFile && uploaded?.uploadError) {
        toast({
          title: 'PDF скачан, но не загружен в облако',
          description: uploaded.uploadError
        });
      }
      return null;
    })();

    if (!downloadFile) {
      inFlightPdfMapRef.current.set(configKey, runPromise);
      try {
        return await runPromise;
      } finally {
        inFlightPdfMapRef.current.delete(configKey);
      }
    }
    return runPromise;
  };

  const handleSelectExpertForPlan = async (plan: PlanData) => {
    const prices = getPlanPriceDetails(plan, paymentType);
    let pdfMeta: { pdfUrl?: string; pdfId?: string; directCloudUrl?: string; pdfFilename?: string } | null = null;
    try {
      pdfMeta = await ensureSellerPdfForPlan(plan, false);
    } catch (e) {
      console.warn('Background seller PDF generation before expert selection failed:', e);
    }
    const planDetailsPayload = {
      package: plan.package,
      tariffName: plan.custom_title || plan.name || `Тариф «${plan.package}»`,
      tariffDescription: plan.custom_description || plan.fullDescription || '',
      tariffFeatures: plan.baseFeatures || plan.features || [],
      price: prices.currentFinal,
      basePrice: prices.currentBase,
      discountPercent: prices.discountPercent,
      paymentType,
      channels: selectedChannels,
      imageUrl: generatedImage || getBusinessInfo().imageUrl || undefined,
      pdfUrl: pdfMeta?.pdfUrl,
      pdfId: pdfMeta?.pdfId,
      directCloudUrl: pdfMeta?.directCloudUrl,
      pdfFilename: pdfMeta?.pdfFilename,
    };

    sessionStorage.setItem('sav-selected-plan', plan.package);
    sessionStorage.setItem('sav-selected-plan-details', JSON.stringify(planDetailsPayload));
    sessionStorage.setItem('sav-payment-type', paymentType);
    if (selectedChannels.length > 0) {
      sessionStorage.setItem('sav-selected-channels', JSON.stringify(selectedChannels));
    }
    trackAction('select_expert_from_plan', { page: '/ai-seller/plans', tariff: plan.package });
    navigate('/experts', {
      state: { fromAISeller: true, selectedPlan: plan.package, selectedPlanDetails: planDetailsPayload }
    });
  };

  const handleOpenAuditModal = (plan?: PlanData) => {
    setAuditTargetPlan(plan || null);
    setIsAuditModalOpen(true);
    trackAction('open_audit_modal', { page: '/ai-seller/plans', tariff: plan?.package || 'general' });
  };

  // Generate & Download PDF Presentation
  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    setPdfProgress(0);
    setPdfStatusText('Инициализация экспорта всех тарифов...');
    trackAction('download_pdf_presentation', { page: '/ai-seller/plans' });
    try {
      await ensureSellerPdfForPlan(null, true);
    } catch (e: any) {
      console.error('Failed to generate PDF presentation:', e);
      toast({
        title: 'Ошибка формирования PDF',
        description: e?.message || 'Пожалуйста, попробуйте еще раз.'
      });
    } finally {
      setTimeout(() => {
        setIsGeneratingPdf(false);
        setPdfProgress(0);
        setPdfStatusText('');
      }, 700);
    }
  };

  // Generate & Download PDF for a single plan
  const handleDownloadSinglePlanPdf = async (plan: PlanData) => {
    setDownloadingPlanId(plan.package);
    setPdfProgress(0);
    setPdfStatusText(`Инициализация экспорта тарифа «${plan.package}»...`);
    trackAction('download_single_plan_pdf', { page: '/ai-seller/plans', tariff: plan.package });
    try {
      await ensureSellerPdfForPlan(plan, true);
    } catch (e: any) {
      console.error('Failed to generate single plan PDF:', e);
      toast({
        title: 'Ошибка формирования PDF',
        description: e?.message || 'Пожалуйста, попробуйте еще раз.'
      });
    } finally {
      setTimeout(() => {
        setDownloadingPlanId(null);
        setPdfProgress(0);
        setPdfStatusText('');
      }, 700);
    }
  };

  const getPlanPriceDetails = (plan: PlanData, currentPaymentType: PaymentType) => {
    const discountPercent = promoResult?.isValid ? (promoResult.discountPercent || 0) : 0;
    return calculatePlanPriceDetails(plan, currentPaymentType, discountPercent, applyDiscount);
  };

  const businessInfo = getBusinessInfo();

  return (
    <div className="min-h-screen text-white font-sans relative pb-20 select-none">
      <PageSeo
        title="Тарифы ИИ-продавца SAV AI — Лайт, Эконом, Стандарт, Премиум, VIP"
        description="Сравнение тарифов автономного ИИ-продавца: абонентская плата от 3 600 ₽/мес или разработка под ключ с интеграцией CRM."
        keywords="тарифы ИИ продавец, стоимость чат-бота, Лайт Эконом Стандарт Премиум VIP SAV AI"
        canonicalPath="/ai-seller/plans"
        jsonLd={buildBreadcrumbJsonLd([
          { name: 'Главная', path: '/' },
          { name: 'Тарифы ИИ-продавца', path: '/ai-seller/plans' }
        ])}
      />
      <Header />

      <main className="container mx-auto px-4 pt-6 max-w-6xl">
        <motion.div
          variants={pageVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className="space-y-6"
        >
          {/* Top Bar Navigation & Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
            <button
              onClick={() => navigate('/ai-seller/result')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-amber-200 hover:text-white px-4 py-2.5 rounded-xl border border-white/20 bg-black/60 hover:bg-white/10 backdrop-blur-2xl transition-all cursor-pointer shadow-sm min-h-[44px]"
            >
              <ChevronLeft className="w-4 h-4 text-amber-300" />
              <span>Сменить сегмент</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* PDF Presentation Download Button styled with Liquid Glass gradient */}
              <GlassBubbleButton
                variant="secondary"
                size="sm"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setClickPosition({
                    x: Math.min(window.innerWidth - 350, Math.max(16, rect.left - 40)),
                    y: Math.min(window.innerHeight - 170, Math.max(16, rect.bottom + 10))
                  });
                  handleDownloadPdf();
                }}
                disabled={isGeneratingPdf}
                icon={isGeneratingPdf ? <PromoLoader className="w-4 h-4 text-amber-300 animate-spin" /> : <Download className="w-4 h-4 text-amber-300" />}
                className="border border-amber-400/40 text-amber-200 hover:text-white"
                title="Скачать все тарифы и полную документацию в PDF"
              >
                <span>{isGeneratingPdf ? `Формирование (${pdfProgress}%)` : 'Скачать всё'}</span>
              </GlassBubbleButton>
            </div>
          </div>

          <SellerPdfProgressCard
            isVisible={Boolean(isGeneratingPdf || downloadingPlanId)}
            downloadingPlanId={downloadingPlanId}
            pdfStatusText={pdfStatusText}
            pdfProgress={pdfProgress}
            clickPosition={clickPosition}
          />

          <AuditSubmittedBanner
            data={submittedAuditBanner}
            onDismiss={() => {
              setSubmittedAuditBanner(null);
              sessionStorage.removeItem('sav-ai-seller-audit-submitted');
            }}
          />

          {/* Multiple Calculations History Carousel / Switcher */}
          {calcHistory.length > 1 && (
            <div className="p-4 rounded-2xl border border-amber-400/30 bg-black/70 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] relative overflow-hidden text-left">
              <Rivets />
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
                  <History className="w-4 h-4 text-amber-300" />
                  <span>История расчетов ({calcHistory.length}):</span>
                </div>
                <div className="text-sm text-white/60">
                  Переключение между вашими расчетами
                </div>
              </div>

              {/* Responsive vertical stack on mobile, wrapped Liquid Glass bubbles on desktop */}
              <div className="flex flex-col sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {calcHistory.map((item, idx) => {
                  const isActive = idx === activeHistoryIndex;
                  const itemDate = new Date(item.timestamp).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit'
                  });

                  return (
                    <button
                      key={item.id || idx}
                      type="button"
                      onClick={() => handleSelectCalculation(item, idx)}
                      className={`w-full p-3 rounded-xl border text-left transition-all backdrop-blur-xl cursor-pointer min-w-0 ${
                        isActive
                          ? 'border-amber-300/90 bg-amber-400/20 shadow-[0_0_14px_rgba(251,191,36,0.25)]'
                          : 'border-white/15 bg-black/50 hover:border-white/30 hover:bg-black/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1 min-w-0">
                        <span className="text-sm font-semibold text-amber-300 truncate">
                          {item.companyName || 'Бизнес'}
                        </span>
                        <span className="text-sm text-white/50 shrink-0">
                          {itemDate}
                        </span>
                      </div>
                      <div className="text-sm text-white/80 truncate">
                        {item.sphere || item.segment || 'Спецификация ИИ'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Business Info Header Banner */}
          {businessInfo.type && (
            <div className="p-5 md:p-6 rounded-2xl border border-amber-400/30 bg-black/70 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] relative overflow-hidden text-left">
              <Rivets />
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="text-sm font-semibold tracking-wider text-amber-300/80">
                    Рассчитано для вашей ниши
                  </div>
                  <h2 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                    {businessInfo.type}
                  </h2>
                  {businessInfo.businessDescription && (
                    <p className="text-sm text-white/90 leading-relaxed font-normal pt-1">
                      {businessInfo.businessDescription}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0">
                  <GlassBubbleButton
                    variant="gold"
                    size="md"
                    onClick={() => handleOpenAuditModal()}
                    className="w-full sm:w-auto text-sm font-bold"
                  >
                    Бесплатный аудит бизнеса
                  </GlassBubbleButton>
                </div>
              </div>
            </div>
          )}

          {/* Payment Model Selector */}
          <div className="flex justify-center">
            <div className="inline-flex p-1.5 rounded-2xl border border-amber-400/30 bg-black/70 backdrop-blur-xl shadow-lg">
              <button
                onClick={() => handlePaymentTypeToggle('monthly')}
                className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                  paymentType === 'monthly'
                    ? 'bg-amber-400/25 border border-amber-300 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                    : 'text-white/70 hover:text-white border border-transparent'
                }`}
              >
                <Repeat className="w-4 h-4 text-amber-300" />
                <span>Ежемесячно</span>
              </button>

              <button
                onClick={() => handlePaymentTypeToggle('onetime')}
                className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                  paymentType === 'onetime'
                    ? 'bg-amber-400/25 border border-amber-300 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                    : 'text-white/70 hover:text-white border border-transparent'
                }`}
              >
                <Zap className="w-4 h-4 text-amber-300" />
                <span>Под ключ</span>
              </button>
            </div>
          </div>

          {/* Promo Code Box */}
          <div className="p-4 sm:p-5 rounded-2xl border border-amber-400/25 bg-black/70 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] relative overflow-hidden text-left">
            <Rivets />
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Tag className="w-4 h-4 text-amber-300" />
                <label className="text-sm font-semibold text-white">Промокод партнера</label>
                {promoResult?.isValid && (
                  <span className="text-sm px-3 py-0.5 rounded-full border border-amber-300/50 text-amber-200 bg-amber-400/20 font-semibold">
                    Скидка {promoResult.discountPercent}% активна ({promoResult.partnerName || 'Партнер'})
                  </span>
                )}
              </div>

              <div className="flex gap-2 w-full sm:w-auto">
                <Input
                  placeholder="Промокод"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  className="bg-black/60 border-white/20 text-white placeholder:text-white/40 text-sm h-10 rounded-xl sm:w-48"
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    checkPromo(promoCode);
                    setTimeout(() => {
                      if (promoCode.trim()) updateLead({ promo: promoCode.trim() });
                    }, 1000);
                  }}
                  disabled={isChecking || !promoCode.trim()}
                  className="shrink-0 h-10 px-4 border-amber-300/40 text-amber-200 hover:bg-black/80 text-sm font-semibold rounded-xl"
                >
                  {isChecking ? <PromoLoader className="w-3.5 h-3.5 animate-spin" /> : 'Применить'}
                </Button>
              </div>
            </div>
          </div>

          {/* Plan Cards Grid - Compact Order requested by user */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {displayPlans.map((p, idx) => (
              <PlanCard
                key={idx}
                plan={p}
                paymentType={paymentType}
                prices={getPlanPriceDetails(p, paymentType)}
                isDescOpen={Boolean(expandedDescriptions[p.package])}
                isOptionsOpen={Boolean(expandedOptions[p.package])}
                downloadingPlanId={downloadingPlanId}
                onToggleDescExpand={toggleDescExpand}
                onToggleOptionsExpand={toggleOptionsExpand}
                onOpenBlueprint={handleOpenBlueprint}
                onSelectExpert={handleSelectExpertForPlan}
                onDownloadSinglePlanPdf={handleDownloadSinglePlanPdf}
                onOpenAuditModal={handleOpenAuditModal}
                setClickPosition={setClickPosition}
              />
            ))}
          </div>

          {/* Bottom Actions */}
          <div className="flex flex-col sm:flex-row justify-center gap-4 pt-4">
            <GlassBubbleButton 
              variant="secondary"
              size="lg"
              onClick={() => navigate('/ai-seller/result')}
              className="px-8 flex items-center justify-center gap-2"
            >
              <ChevronLeft className="w-5 h-5 text-amber-300" />
              <span>Сменить сегмент</span>
            </GlassBubbleButton>

            <GlassBubbleButton 
              variant="gold"
              size="lg"
              onClick={() => handleOpenAuditModal()}
              className="px-8 flex items-center justify-center gap-2 font-bold"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>Бесплатный аудит бизнеса</span>
            </GlassBubbleButton>

            <GlassBubbleButton 
              variant="secondary"
              size="lg"
              onClick={() => handleSelectExpertForPlan(selectedPlanModal || displayPlans[0])}
              className="px-8 flex items-center justify-center gap-2"
            >
              <UserCheck className="w-5 h-5 text-amber-300" />
              <span>Каталог экспертов</span>
            </GlassBubbleButton>

            <GlassBubbleButton 
              variant="secondary"
              size="lg"
              onClick={() => navigate('/calculator')}
              className="px-8"
            >
              Пересчитать в калькуляторе
            </GlassBubbleButton>
          </div>
        </motion.div>
      </main>

      {/* ========================================================================= */}
      {/* DETAILED SPECIFICATION MODAL (Раскрытая карточка со спецификацией)         */}
      {/* ========================================================================= */}
      <PlanDetailsModal
        selectedPlanModal={selectedPlanModal}
        setSelectedPlanModal={setSelectedPlanModal}
        generatedImage={generatedImage}
        paymentType={paymentType}
        handlePaymentTypeToggle={handlePaymentTypeToggle}
        getPlanPriceDetails={getPlanPriceDetails}
        selectedChannels={selectedChannels}
        toggleChannelSelection={toggleChannelSelection}
        isChannelsDropdownOpen={isChannelsDropdownOpen}
        setIsChannelsDropdownOpen={setIsChannelsDropdownOpen}
        downloadingPlanId={downloadingPlanId}
        setClickPosition={setClickPosition}
        handleDownloadSinglePlanPdf={handleDownloadSinglePlanPdf}
        handleSelectExpertForPlan={handleSelectExpertForPlan}
        handleOpenAuditModal={handleOpenAuditModal}
      />

      {/* Free Business Audit Modal */}
      <BusinessAuditModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
        ensurePdf={(ctx) => ensureSellerPdfForPlan(auditTargetPlan, false, ctx)}
        onAuditSubmitted={(submittedData) => {
          const bannerData: AuditSubmittedBannerData = {
            leadId: submittedData.leadId,
            contactMethodLabel: submittedData.contactMethodLabel || 'Контакт',
            contactValue: submittedData.contactValue || '',
            companyName: submittedData.businessInfo?.companyName || businessInfo.companyName || undefined,
            tariffName: submittedData.tariffName,
            pdfUrl: submittedData.pdfUrl,
            submittedAt: Date.now()
          };
          setSubmittedAuditBanner(bannerData);
          try {
            sessionStorage.setItem('sav-ai-seller-audit-submitted', JSON.stringify(bannerData));
          } catch {}
        }}
        initialData={buildSellerAuditInitialData({
          auditTargetPlan,
          paymentType,
          discountPercent: promoResult?.isValid ? (promoResult.discountPercent || 0) : 0,
          applyDiscount,
          generatedImage,
          businessInfo,
          lastPdfInfo,
          expectedPdfKey: getCurrentConfigKey(auditTargetPlan?.package)
        })}
      />

      {/* Global Footer */}
      <GlobalFooter />
    </div>
  );
};

export default AISellerPlans;
