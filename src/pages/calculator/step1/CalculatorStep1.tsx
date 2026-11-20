import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { DIRECT_ASSETS } from '@/utils/fileStorage';
import { RefreshCw, UserCheck, Eye } from 'lucide-react';
import Header from '@/components/Header';
import Rivets from '@/components/Rivets';
import GlobalFooter from '@/components/GlobalFooter';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import { useCities } from '@/hooks/useCities';
import { useTelegramAuth } from '@/contexts/TelegramAuthContext';
import { useToast } from '@/hooks/use-toast';
import { useActionTracker } from '@/hooks/useActionTracker';
import { useLeadTracker } from '@/hooks/useLeadTracker';
import { usePromoCode } from '@/hooks/usePromoCode';
import { ProTalkCountdownOverlay } from '@/components/ProTalkCountdownOverlay';
import { GoogleDocLinkModal } from '@/components/calculator/GoogleDocLinkModal';
import { protalkDb } from '@/integrations/protalk/client';
import { getUserUid } from '@/lib/uidHelper';
import ExpertDetailModal from '@/components/ExpertDetailModal';
import CalculatorTabs from '@/components/CalculatorTabs';
import MobileCalculatorStep1View from '@/components/mobile/MobileCalculatorStep1View';
import PageSeo, { buildBreadcrumbJsonLd, getCanonicalOrigin } from '@/components/common/PageSeo';
import {
  DEFAULT_STEP1_FUNCTIONALITY,
  FALLBACK_CITIES,
  SALARY_PRESETS,
  DEPARTMENTS,
  Step1FormData,
  UploadedStep1File,
  formatExpertDisplayName,
  getDepartmentCoeff,
  loadInitialStep1Data,
  normalizeStep1City,
  normalizeStep1Department,
  pageVariants,
  persistStep1State
} from './step1Constants';
import { useStep1AiActions } from './useStep1AiActions';
import { Step1TzAndFormSections } from './Step1TzAndFormSections';
import { Step1DepartmentAndFooter } from './Step1DepartmentAndFooter';

export const CalculatorStep1: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: citiesData, isLoading: citiesLoading } = useCities();
  const { profile: telegramProfile, referralPromo } = useTelegramAuth();
  const { trackAction, saveSessionData } = useActionTracker('calculator');
  const { updateLead, existingLead, isLoaded: leadLoaded } = useLeadTracker();
  const { isChecking: isPromoChecking, promoResult, checkPromo } = usePromoCode();

  const initialSnapshot = useMemo(() => loadInitialStep1Data(), []);
  const didMountPersistRef = useRef(false);

  const [previouslySelectedExpert, setPreviouslySelectedExpert] = useState<any>(null);
  const [detailedExpertModal, setDetailedExpertModal] = useState<any>(null);
  const [aiVoiceText, setAiVoiceText] = useState(initialSnapshot.initialVoiceText);
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [aiParsedSummary, setAiParsedSummary] = useState<string | null>(null);
  const [tzViewMode, setTzViewMode] = useState<'edit' | 'markdown'>(initialSnapshot.tzViewMode);
  const [aiOverlayTitle, setAiOverlayTitle] = useState<string>('Интеллектуальный анализ документа и ТЗ');
  const [aiStageType, setAiStageType] = useState<string>('document_recognition');

  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<UploadedStep1File | null>(initialSnapshot.uploadedFile);
  const [isRecognizingDoc, setIsRecognizingDoc] = useState(false);
  const [isRecognizingDocTz, setIsRecognizingDocTz] = useState(false);
  const [showCountdownOverlay, setShowCountdownOverlay] = useState(false);
  const [isGoogleDocModalOpen, setIsGoogleDocModalOpen] = useState(false);

  const [formData, setFormData] = useState<Step1FormData>(initialSnapshot.formData);

  useEffect(() => {
    trackAction('visit_page', { page: '/calculator/step1' });
    if (initialSnapshot.formData.promoCode) {
      checkPromo(initialSnapshot.formData.promoCode);
    }
  }, []);

  useEffect(() => {
    if (!didMountPersistRef.current) {
      didMountPersistRef.current = true;
      return;
    }
    persistStep1State(formData, tzViewMode);
  }, [formData, tzViewMode]);

  useEffect(() => {
    if (leadLoaded && existingLead) {
      setFormData((prev) => {
        const isDefaultOrEmptyFunc =
          !prev.functionality.trim() || prev.functionality.trim() === DEFAULT_STEP1_FUNCTIONALITY;
        const resolvedFunc = isDefaultOrEmptyFunc && existingLead.functionality
          ? existingLead.functionality
          : prev.functionality;
        return {
          ...prev,
          fullName: prev.fullName || existingLead.full_name || prev.fullName,
          company: prev.company || existingLead.project || prev.company,
          product: prev.product || existingLead.product || prev.product,
          city: prev.city || existingLead.city || prev.city,
          department: normalizeStep1Department(prev.department || existingLead.department, prev.department),
          employeeCount:
            prev.employeeCount && prev.employeeCount !== '2'
              ? prev.employeeCount
              : existingLead.employees_count || (existingLead as any).employee_count || prev.employeeCount,
          averageSalary:
            prev.averageSalary && prev.averageSalary !== '65000'
              ? prev.averageSalary
              : existingLead.avg_salary
                ? String(existingLead.avg_salary)
                : (existingLead as any).salary
                  ? String((existingLead as any).salary)
                  : prev.averageSalary,
          maintenance: prev.maintenance || existingLead.service || prev.maintenance,
          contactValue: prev.contactValue || existingLead.phone || prev.contactValue,
          contactType: prev.contactType || (existingLead.phone?.startsWith('@') ? 'Telegram' : prev.contactType),
          functionality: resolvedFunc,
          promoCode: prev.promoCode || existingLead.promo || prev.promoCode,
          uploadedDocUrl: prev.uploadedDocUrl || (existingLead as any).uploaded_doc_url || prev.uploadedDocUrl,
          uploadedDocName: prev.uploadedDocName || (existingLead as any).uploaded_doc_name || prev.uploadedDocName
        };
      });
      if (existingLead.promo && !formData.promoCode) checkPromo(existingLead.promo);
    }
  }, [leadLoaded, existingLead]);

  useEffect(() => {
    if (referralPromo && !formData.promoCode) {
      setFormData((prev) => ({ ...prev, promoCode: referralPromo }));
      checkPromo(referralPromo);
    }
  }, [referralPromo]);

  useEffect(() => {
    if (telegramProfile) {
      const tgName = [telegramProfile.first_name, telegramProfile.last_name].filter(Boolean).join(' ');
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || tgName,
        contactValue:
          prev.contactValue ||
          (telegramProfile.username ? `@${telegramProfile.username}` : telegramProfile.phone_number || prev.contactValue),
        contactType: prev.contactType || (telegramProfile.username ? 'Telegram' : 'Телефон')
      }));
    }
  }, [telegramProfile]);

  useEffect(() => {
    const detectExpert = async () => {
      try {
        const savedRaw = sessionStorage.getItem('sav-calculator-data') || localStorage.getItem('sav_calculator_data');
        const savedExpertRaw = sessionStorage.getItem('sav-selected-expert') || localStorage.getItem('sav-selected-expert');
        let candidateId = '';
        let candidateName = '';
        let candidateExpertObj: any = null;

        if (savedExpertRaw) {
          try {
            const parsed = JSON.parse(savedExpertRaw);
            if (parsed && (parsed.id || parsed.pseudonym || parsed.name)) {
              candidateExpertObj = parsed;
              candidateId = String(parsed.id || '');
              candidateName = parsed.pseudonym || parsed.name || '';
            }
          } catch {}
        }

        if (!candidateId && savedRaw) {
          try {
            const parsed = JSON.parse(savedRaw);
            if (parsed) {
              candidateId = String(parsed.selectedExpertId || parsed.matchedExpertId || '');
              candidateName = parsed.selectedExpert || parsed.matchedExpertName || '';
            }
          } catch {}
        }

        if (!candidateId && existingLead?.selected_expert) candidateName = existingLead.selected_expert;

        if (candidateId || candidateName) {
          const { data: expertsList } = await (protalkDb as any).from('sav_experts').select('*');
          if (Array.isArray(expertsList) && expertsList.length > 0) {
            const found = expertsList.find(
              (e) =>
                (candidateId && String(e.id) === candidateId) ||
                (candidateName &&
                  ((e.pseudonym && candidateName.includes(e.pseudonym)) ||
                    (e.name && candidateName.includes(e.name)) ||
                    `${e.greeting || ''}${e.pseudonym || ''}`.trim() === candidateName.trim()))
            );
            if (found) {
              setPreviouslySelectedExpert(found);
              return;
            }
          }
          if (candidateExpertObj) {
            setPreviouslySelectedExpert(candidateExpertObj);
            return;
          }
          if (candidateName) {
            setPreviouslySelectedExpert({
              id: candidateId || 'matched',
              name: candidateName,
              pseudonym: candidateName,
              greeting: '',
              role: 'Эксперт-интегратор SAV AI',
              specialization: 'Интеллектуальная автоматизация',
              photo_url: DIRECT_ASSETS.MS_VIOLET
            });
          }
        }
      } catch (err) {
        console.warn('Error detecting previous expert:', err);
      }
    };
    detectExpert();
  }, [existingLead?.selected_expert]);

  const citiesWithSalary =
    citiesData && citiesData.length > 0
      ? citiesData
      : FALLBACK_CITIES.map((name, i) => ({ id: `fallback-${i}`, name, avg_salary: null }));

  const calculateSalaryForCityAndDept = (cityName: string, deptValue: string, directAvgSalary?: number | null) => {
    let baseSalary = directAvgSalary;
    if (!baseSalary) {
      const normalized = normalizeStep1City(cityName, citiesWithSalary, cityName || 'Москва');
      const foundCity = citiesWithSalary.find(
        (c) => c.name.toLowerCase() === normalized.name.toLowerCase() && typeof c.avg_salary === 'number' && c.avg_salary > 0
      );
      baseSalary =
        normalized.avgSalary ??
        (foundCity && typeof foundCity.avg_salary === 'number' && foundCity.avg_salary > 0
          ? foundCity.avg_salary
          : 65000);
    }
    const coeff = getDepartmentCoeff(deptValue);
    return { baseSalary, calculated: Math.round((baseSalary * coeff) / 500) * 500 };
  };

  const handleCitySelect = (cityName: string, avgSalary: number | null) => {
    const { baseSalary, calculated } = calculateSalaryForCityAndDept(cityName, formData.department, avgSalary);
    setFormData((prev) => ({ ...prev, city: cityName, avgSalary: baseSalary, averageSalary: String(calculated) }));
    updateLead({ city: cityName, salary: calculated });
  };

  const handleDepartmentSelect = (deptValue: string) => {
    const canonicalDept = normalizeStep1Department(deptValue);
    const { baseSalary, calculated } = calculateSalaryForCityAndDept(formData.city, canonicalDept, formData.avgSalary);
    setFormData((prev) => ({ ...prev, department: canonicalDept, avgSalary: baseSalary, averageSalary: String(calculated) }));
    updateLead({ department: canonicalDept, salary: calculated });
  };

  const aiActions = useStep1AiActions({
    formData,
    setFormData,
    uploadedFile,
    setUploadedFile,
    aiVoiceText,
    setAiVoiceText,
    setIsAiProcessing,
    setAiParsedSummary,
    setTzViewMode,
    setAiOverlayTitle,
    setAiStageType,
    setIsUploadingDoc,
    setIsRecognizingDoc,
    setIsRecognizingDocTz,
    setShowCountdownOverlay,
    setIsGoogleDocModalOpen,
    fileInputRef,
    telegramProfile,
    citiesWithSalary,
    calculateSalaryForCityAndDept,
    checkPromo,
    updateLead,
    toast
  });

  const promoDebounceRef = useRef<any>(null);
  const handlePromoChange = (raw: string) => {
    const clean = raw.toUpperCase().replace(/[^A-Z0-9А-Я_\-]/gi, '');
    setFormData((prev) => ({ ...prev, promoCode: clean }));
    if (promoDebounceRef.current) clearTimeout(promoDebounceRef.current);
    if (!clean.trim()) {
      checkPromo('');
      updateLead({ promo: '' });
      return;
    }
    promoDebounceRef.current = setTimeout(() => {
      checkPromo(clean);
      updateLead({ promo: clean });
    }, 280);
  };

  const parsedEmployees = Math.max(1, parseInt(formData.employeeCount) || 1);
  const parsedSalary = parseInt(formData.averageSalary.replace(/\s+/g, '')) || 65000;
  const currentMonthlyFot = parsedEmployees * parsedSalary;
  const currentAnnualFot = currentMonthlyFot * 12;

  const isContactValid = formData.contactValue.trim().length >= 3;
  const canProceed =
    formData.fullName.trim().length > 0 &&
    formData.company.trim().length > 0 &&
    formData.product.trim().length > 0 &&
    formData.city.trim().length > 0 &&
    isContactValid &&
    formData.functionality.trim().length > 0 &&
    parsedEmployees >= 1 &&
    parsedSalary > 0;

  const handleNext = async () => {
    if (!canProceed) {
      if (!isContactValid) {
        toast({
          title: 'Укажите способ связи',
          description: 'Пожалуйста, введите ваш контакт (Telegram, WhatsApp, телефон или email) для получения сметы.'
        });
      }
      return;
    }

    trackAction('next_step', { page: '/calculator/step1', value: formData.company });
    const saved = sessionStorage.getItem('sav-calculator-data');
    const existing = saved ? JSON.parse(saved) : {};
    const merged = {
      ...existing,
      ...formData,
      employeeCount: String(parsedEmployees),
      averageSalary: String(parsedSalary),
      uploadedDocUrl: uploadedFile?.url || formData.uploadedDocUrl,
      uploadedDocName: uploadedFile?.name || formData.uploadedDocName,
      step: 'step1'
    };

    saveSessionData(merged as any);
    sessionStorage.setItem('sav-calculator-data', JSON.stringify(merged));
    localStorage.setItem('sav_calculator_data', JSON.stringify(merged));
    localStorage.setItem('sav-calculator-data', JSON.stringify(merged));

    updateLead({
      full_name: formData.fullName,
      project: formData.company,
      product: formData.product,
      city: formData.city,
      phone: formData.contactValue,
      department: formData.department,
      service: formData.maintenance,
      functionality: formData.functionality,
      promo: formData.promoCode || undefined,
      avg_salary: String(parsedSalary),
      employees_count: String(parsedEmployees)
    });

    if (previouslySelectedExpert) {
      const expertDisplayName = formatExpertDisplayName(previouslySelectedExpert);
      const withExpert = {
        ...merged,
        selectedExpertId: String(previouslySelectedExpert.id || ''),
        selectedExpert: expertDisplayName,
        matchedExpertId: String(previouslySelectedExpert.id || ''),
        matchedExpertName: expertDisplayName,
        selectedExpertPhoto: previouslySelectedExpert.photo_url,
        selectedExpertRole: previouslySelectedExpert.role,
        step: 'step3'
      };
      sessionStorage.setItem('sav-calculator-data', JSON.stringify(withExpert));
      saveSessionData(withExpert as any);
      updateLead({ selected_expert: expertDisplayName });
      navigate('/calculator/step3');
      return;
    }

    setAiOverlayTitle('ИИ-подбор персонального эксперта-куратора');
    setAiStageType('expert_matching');
    setShowCountdownOverlay(true);

    try {
      const resp = await fetch('/api/v1/ai/calculator/expert-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: formData.company,
          product: formData.product,
          department: formData.department,
          tzText: formData.functionality,
          userUid: getUserUid()
        })
      });
      const data = await resp.json();
      const matchObj = data.data || data;
      if (matchObj && (matchObj.expertId || matchObj.expertName)) {
        const withExpert = {
          ...merged,
          matchedExpertId: matchObj.expertId,
          matchedExpertName: matchObj.expertName || 'Ms.Violet',
          selectedExpert: matchObj.expertName || 'Ms.Violet',
          selectedExpertId: matchObj.expertId,
          matchScore: matchObj.matchScore || 97,
          matchReason:
            matchObj.matchReason ||
            `Критерии: ${matchObj.expertName || 'Ms.Violet'} наиболее подходит для проекта компании «${formData.company || 'клиента'}».`
        };
        sessionStorage.setItem('sav-calculator-data', JSON.stringify(withExpert));
        saveSessionData(withExpert as any);
      }
    } catch (err) {
      console.warn('AI Expert match warning:', err);
    } finally {
      setShowCountdownOverlay(false);
      navigate('/calculator/step2');
    }
  };

  const calcOrigin = getCanonicalOrigin();
  const calcJsonLd = [
    {
      '@type': 'WebApplication',
      name: 'Калькулятор окупаемости SAV AI',
      url: `${calcOrigin}/calculator`,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'All',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'RUB' }
    },
    buildBreadcrumbJsonLd([
      { name: 'Главная', path: '/' },
      { name: 'Калькулятор окупаемости ИИ', path: '/calculator' }
    ])
  ];

  return (
    <div className="min-h-screen flex flex-col items-center p-3 sm:p-6 md:p-8 bg-transparent">
      <PageSeo
        title="Онлайн-калькулятор окупаемости и сметы ИИ-сотрудников — SAV AI"
        description="Рассчитайте экономию ФОТ и смету внедрения ИИ-агента для 228 городов России. Генерация ТЗ и коммерческого предложения в PDF онлайн."
        keywords="калькулятор окупаемости ИИ, смета на разработку чат-бота, расчет экономии ФОТ, SAV AI"
        canonicalPath="/calculator"
        jsonLd={calcJsonLd}
      />
      <Header onLogoClick={() => navigate('/')} />

      {showCountdownOverlay && (
        <ProTalkCountdownOverlay
          maxSeconds={100}
          title={aiOverlayTitle}
          badgeText="Нейросетевой анализ SAV AI"
          stagesType={aiStageType}
          companyName={formData.company}
          department={formData.department}
          employeeCount={formData.employeeCount}
          businessDescription={uploadedFile?.name || formData.company || formData.functionality || 'Техническое задание'}
          onCancel={() => setShowCountdownOverlay(false)}
        />
      )}

      <div className="w-full md:hidden flex-1 flex flex-col overflow-hidden">
        <div className="w-full max-w-md mx-auto px-2 pt-1">
          <CalculatorTabs
            currentData={formData}
            currentStep="step1"
            onDataLoaded={(newData) => {
              const nextFunc = typeof newData?.functionality === 'string' ? newData.functionality : '';
              setFormData((prev) => ({
                ...prev,
                ...newData,
                department: normalizeStep1Department(newData?.department, 'Отдел продаж')
              }));
              setAiVoiceText(nextFunc);
              const isMd = nextFunc.includes('## ') || nextFunc.includes('### ') || /^#\s+/m.test(nextFunc);
              setTzViewMode(isMd ? 'markdown' : 'edit');
            }}
          />
        </div>
        <MobileCalculatorStep1View
          formData={formData}
          setFormData={setFormData}
          citiesData={citiesWithSalary}
          citiesLoading={citiesLoading}
          onCitySelect={handleCitySelect}
          onDepartmentSelect={handleDepartmentSelect}
          onProcessVoiceWithAI={aiActions.handleProcessVoiceWithAI}
          onGenerateDetailedTz={aiActions.handleGenerateDetailedTz}
          isAiProcessing={isAiProcessing}
          onNext={handleNext}
          departments={DEPARTMENTS}
          salaryPresets={SALARY_PRESETS}
        />
      </div>

      <main className="hidden md:block w-full max-w-6xl flex-grow pt-2">
        <CalculatorTabs
          currentData={formData}
          currentStep="step1"
          onDataLoaded={(newData) => {
            const nextFunc = typeof newData?.functionality === 'string' ? newData.functionality : '';
            setFormData((prev) => ({
              ...prev,
              ...newData,
              department: normalizeStep1Department(newData?.department, 'Отдел продаж')
            }));
            setAiVoiceText(nextFunc);
            const isMd = nextFunc.includes('## ') || nextFunc.includes('### ') || /^#\s+/m.test(nextFunc);
            setTzViewMode(isMd ? 'markdown' : 'edit');
          }}
        />

        <motion.div
          variants={pageVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.25 }}
          className="w-full"
        >
          <div className="relative mb-6 text-center">
            <RealisticSmokeBackdrop speed="fast" opacity={0.62} className="-top-6 -left-10 w-[calc(100%+80px)] h-[130px]" />
            <h2 className="text-2xl sm:text-3xl md:text-5xl font-extrabold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent drop-shadow-lg tracking-tight">
              Расчёт сметы ИИ-приложения
            </h2>
            <p className="text-sm sm:text-base text-zinc-300 mt-1 max-w-2xl mx-auto">
              Шаг 1 из 3: Анкета проекта, техническое задание и параметры автоматизируемого отдела
            </p>
          </div>

          <div className="w-full max-w-4xl mx-auto mb-6">
            <div className="flex justify-between text-sm text-amber-200/90 font-medium mb-1.5 px-1">
              <span>Шаг 1: Анкета проекта, ТЗ и отдел</span>
              <span>33%</span>
            </div>
            <div className="h-3 liquid-bubble-plate rounded-full overflow-hidden border border-amber-400/40 p-0.5 relative shadow-inner">
              <div
                className="h-full rounded-full liquid-bubble-gold transition-all duration-500 shadow-[0_0_15px_rgba(231,199,104,0.6)] relative"
                style={{ width: '33.33%' }}
              >
                <span className="liquid-bubble-glare" />
              </div>
            </div>
          </div>

          {previouslySelectedExpert && (
            <div className="w-full mb-6 p-4 sm:p-5 rounded-2xl liquid-bubble-plate border border-amber-400/35 shadow-2xl relative overflow-hidden">
              <span className="liquid-bubble-glare" />
              <RealisticSmokeBackdrop speed="normal" opacity={0.35} className="-top-4 -left-4 w-[calc(100%+32px)] h-[80px]" />
              <Rivets />
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border border-amber-400/50 bg-black/80 shrink-0 shadow-[0_0_15px_rgba(231,199,104,0.3)]">
                    {previouslySelectedExpert.photo_url ? (
                      <img
                        src={previouslySelectedExpert.photo_url}
                        alt={formatExpertDisplayName(previouslySelectedExpert)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserCheck className="w-8 h-8 m-auto text-amber-400 mt-3 sm:mt-4" />
                    )}
                    <div className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse border border-black" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm px-2.5 py-0.5 rounded-full liquid-bubble-secondary border border-amber-400/35 text-amber-300 font-medium">
                        Закрепленный эксперт проекта
                      </span>
                    </div>
                    <h4 className="text-base sm:text-lg font-bold text-white mt-1">
                      {formatExpertDisplayName(previouslySelectedExpert)}
                    </h4>
                    <p className="text-sm text-zinc-300">
                      {previouslySelectedExpert.role || 'Эксперт-интегратор SAV AI'} • 98% совместимость с проектом
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setDetailedExpertModal(previouslySelectedExpert)}
                    className="liquid-bubble-secondary relative overflow-hidden px-3.5 py-2 rounded-xl text-sm font-semibold text-amber-200 border border-amber-400/30 transition-all flex items-center gap-1.5 cursor-pointer shadow-[0_0_10px_rgba(231,199,104,0.2)] hover:scale-[1.02] active:scale-95"
                  >
                    <span className="liquid-bubble-glare" />
                    <Eye className="w-4 h-4 text-amber-400 relative z-10" />
                    <span className="relative z-10">Подробнее</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/calculator/step2')}
                    className="liquid-bubble-secondary relative overflow-hidden px-3.5 py-2 rounded-xl text-sm font-semibold text-amber-200 border border-amber-400/40 transition-all flex items-center gap-1.5 cursor-pointer shadow-[0_0_12px_rgba(231,199,104,0.25)] hover:scale-[1.02] active:scale-95"
                  >
                    <span className="liquid-bubble-glare" />
                    <RefreshCw className="w-3.5 h-3.5 text-amber-400 relative z-10" />
                    <span className="relative z-10">Выбрать другого эксперта</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <Step1TzAndFormSections
            formData={formData}
            setFormData={setFormData}
            tzViewMode={tzViewMode}
            setTzViewMode={setTzViewMode}
            aiVoiceText={aiVoiceText}
            setAiVoiceText={setAiVoiceText}
            isAiProcessing={isAiProcessing}
            aiParsedSummary={aiParsedSummary}
            uploadedFile={uploadedFile}
            setUploadedFile={setUploadedFile}
            isUploadingDoc={isUploadingDoc}
            isRecognizingDoc={isRecognizingDoc}
            isRecognizingDocTz={isRecognizingDocTz}
            fileInputRef={fileInputRef}
            handleFileUpload={aiActions.handleFileUpload}
            setIsGoogleDocModalOpen={setIsGoogleDocModalOpen}
            handleRecognizeDocTz={aiActions.handleRecognizeDocTz}
            handleProcessVoiceWithAI={aiActions.handleProcessVoiceWithAI}
            handleGenerateDetailedTz={aiActions.handleGenerateDetailedTz}
            citiesWithSalary={citiesWithSalary}
            citiesLoading={citiesLoading}
            handleCitySelect={handleCitySelect}
            isContactValid={isContactValid}
            parsedEmployees={parsedEmployees}
            parsedSalary={parsedSalary}
            currentMonthlyFot={currentMonthlyFot}
            currentAnnualFot={currentAnnualFot}
            isPromoChecking={isPromoChecking}
            promoResult={promoResult}
            handlePromoChange={handlePromoChange}
            updateLead={updateLead}
          />

          <Step1DepartmentAndFooter
            formData={formData}
            setFormData={setFormData}
            handleDepartmentSelect={handleDepartmentSelect}
            updateLead={updateLead}
            canProceed={canProceed}
            previouslySelectedExpert={previouslySelectedExpert}
            handleNext={handleNext}
          />
        </motion.div>
      </main>

      <ExpertDetailModal
        isOpen={!!detailedExpertModal}
        expert={detailedExpertModal}
        onClose={() => setDetailedExpertModal(null)}
        onSelect={() => {
          setDetailedExpertModal(null);
          navigate('/calculator/step2');
        }}
        isSelected={true}
      />

      <GoogleDocLinkModal
        isOpen={isGoogleDocModalOpen}
        onClose={() => setIsGoogleDocModalOpen(false)}
        onSubmit={aiActions.handleGoogleDocModalSubmit}
        isLoading={isRecognizingDocTz}
      />

      <div className="hidden md:block w-full">
        <GlobalFooter />
      </div>
    </div>
  );
};

export default CalculatorStep1;
