import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, Check, FileText, Image as ImageIcon, Cpu, Edit3, Plus } from 'lucide-react';
import Header from '@/components/Header';
import Rivets from '@/components/Rivets';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import { ProTalkCountdownOverlay } from '@/components/ProTalkCountdownOverlay';
import { protalkDb } from '@/integrations/protalk/client';
import { Expert } from '@/components/ExpertCard';
import ExpertDetailModal from '@/components/ExpertDetailModal';
import GlobalFooter from '@/components/GlobalFooter';
import { useToast } from '@/hooks/use-toast';
import { useTelegramAuth } from '@/contexts/TelegramAuthContext';
import { useActionTracker } from '@/hooks/useActionTracker';
import { useLeadTracker } from '@/hooks/useLeadTracker';
import { generateEstimatePdf } from '@/utils/generateEstimatePdf';
import { uploadPdfBlobToGallery } from '@/utils/pdfLogoHelper';
import CalculatorTabs from '@/components/CalculatorTabs';
import { startNewCalculation } from '@/utils/calculatorStorage';
import { cleanTzTextWithoutPageBreaks } from '@/utils/formatTzMarkdown';
import ReactMarkdown from 'react-markdown';
import { getUserUid as resolveUserUidHelper } from '@/lib/uidHelper';
import { formatExpertFullTitle, normalizeAssetUrl } from '@/utils/expertUtils';
import {
  DEPARTMENT_LABELS,
  FORM_URL,
  SCRIPT_URL,
  FormDataState,
  pageVariants,
  getDeptFallbackFunctions,
  loadInitialStep3Data,
  calculateStep3Roi,
  buildCalculatorPdfSignature
} from './step3Helpers';
import { Step3CompleteView } from './Step3CompleteView';
import { Step3EstimatePanel } from './Step3EstimatePanel';

export const CalculatorStep3: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { profile: telegramProfile } = useTelegramAuth();
  const { trackAction, saveSessionData } = useActionTracker('calculator');
  const { updateLead, existingLead, isLoaded: leadLoaded } = useLeadTracker();

  const [formData, setFormData] = useState<FormDataState>(() =>
    loadInitialStep3Data(cleanTzTextWithoutPageBreaks)
  );
  const [experts, setExperts] = useState<Expert[]>([]);
  const [selectedExpertModal, setSelectedExpertModal] = useState<Expert | null>(null);

  const [isGeneratingCascade, setIsGeneratingCascade] = useState(() => {
    try {
      const saved = sessionStorage.getItem('sav-calculator-data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.tzText && parsed.imageUrl && parsed.tzFunctions && parsed.tzFunctions.length > 0) {
          return false;
        }
      }
    } catch {}
    return true;
  });
  const [isEditingTz, setIsEditingTz] = useState(false);
  const [editedTzText, setEditedTzText] = useState(() => formData.tzText || '');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(0);
  const [pdfStage, setPdfStage] = useState('');
  const [isComplete, setIsComplete] = useState(false);
  const [submitError, setSubmitError] = useState(false);

  const generationStartedRef = useRef(false);
  const lastSubmittedRef = useRef<string>('');
  const getUserUid = (): string => resolveUserUidHelper(telegramProfile);

  const handleStartNewCalculation = () => {
    startNewCalculation(formData, 'step3');
    toast({
      title: 'Новый расчет создан',
      description: 'Текущий расчет сохранен во вкладках. Вы можете вернуться к нему в любое время.'
    });
    navigate('/calculator/step1');
  };

  useEffect(() => {
    trackAction('visit_page', { page: '/calculator/step3' });
  }, []);

  useEffect(() => {
    const fetchExperts = async () => {
      try {
        const { data, error } = await protalkDb
          .from('sav_experts')
          .select('*')
          .eq('status', 'active')
          .order('created_at', { ascending: true });
        if (!error && data && data.length > 0) {
          setExperts(
            data.map((e: any) => ({
              ...e,
              photo_url: normalizeAssetUrl(e.photo_url) || e.photo_url
            }))
          );
        }
      } catch (err) {
        console.warn('Error loading experts:', err);
      }
    };
    fetchExperts();
  }, []);

  useEffect(() => {
    if (leadLoaded && existingLead) {
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || existingLead.full_name || prev.fullName,
        company: prev.company || existingLead.project || prev.company,
        product: prev.product || existingLead.product || prev.product,
        city: prev.city || existingLead.city || prev.city,
        department: prev.department || existingLead.department || prev.department,
        functionality: prev.functionality || existingLead.functionality || prev.functionality,
        maintenance: prev.maintenance || existingLead.service || prev.maintenance,
        promoCode: prev.promoCode || existingLead.promo || prev.promoCode
      }));
    }
  }, [leadLoaded, existingLead]);

  const roi = calculateStep3Roi(formData);

  useEffect(() => {
    if (generationStartedRef.current) return;
    if (formData.tzText && formData.tzFunctions && formData.tzFunctions.length > 0 && formData.imageUrl) {
      setIsGeneratingCascade(false);
      return;
    }

    generationStartedRef.current = true;
    let isCancelled = false;

    const runCascade = async () => {
      setIsGeneratingCascade(true);
      let generatedImg = formData.imageUrl || '';
      let generatedTz = formData.tzText || '';
      let generatedFns = formData.tzFunctions || [];
      const userUid = getUserUid();

      const companyTarget = (formData.company || 'Компания клиента').trim();
      const productTarget = (formData.product || 'Услуги и продукты компании').trim();
      const funcTarget = (
        formData.functionality || 'Автономная обработка задач и роботизация подразделения'
      ).trim();
      const deptTarget = formData.department || 'Отдел продаж';
      const empTarget = roi.employees;
      const cityTarget = formData.city || 'Москва';

      try {
        const [imgRes, tzRes] = await Promise.all([
          !generatedImg
            ? fetch('/api/v1/ai/generate-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  companyName: companyTarget,
                  businessDescription: `для роботизации подразделения «${deptTarget}» (${empTarget} сотрудников), продукт: "${productTarget}"`,
                  mode: 'app',
                  type: 'app',
                  userUid,
                  chat_id: userUid,
                  timeoutSeconds: 55
                })
              })
                .then((r) => r.json())
                .catch((err) => {
                  console.warn('[Parallel Image Gen Error]', err);
                  return null;
                })
            : Promise.resolve({ success: true, imageUrl: generatedImg }),

          !generatedTz || generatedFns.length === 0
            ? fetch('/api/v1/ai/calculator/tz-gen', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  companyName: companyTarget,
                  product: productTarget,
                  city: cityTarget,
                  department: deptTarget,
                  employeeCount: empTarget,
                  averageSalary: roi.salary,
                  salary: roi.salary,
                  functionality: funcTarget,
                  userUid,
                  chat_id: userUid
                })
              })
                .then((r) => r.json())
                .catch((err) => {
                  console.warn('[Parallel TZ Gen Error]', err);
                  return null;
                })
            : Promise.resolve({ success: true, tzText: generatedTz, functionsList: generatedFns })
        ]);

        if (imgRes && imgRes.success && imgRes.imageUrl) {
          generatedImg = imgRes.imageUrl;
        }
        if (tzRes && tzRes.success) {
          if (tzRes.tzText) generatedTz = tzRes.tzText;
          if (Array.isArray(tzRes.functionsList) && tzRes.functionsList.length > 0) {
            generatedFns = tzRes.functionsList;
          }
        }
      } catch (parallelErr) {
        console.warn('[Parallel Cascade Execution Note]', parallelErr);
      } finally {
        if (isCancelled) return;
        const deptList = getDeptFallbackFunctions(deptTarget);
        if (generatedFns.length !== empTarget) {
          if (generatedFns.length < empTarget) {
            const needed = empTarget - generatedFns.length;
            for (let i = 0; i < needed; i++) {
              const fallbackItem =
                deptList[(generatedFns.length + i) % deptList.length] ||
                `Автономный модуль ${generatedFns.length + i + 1}: роботизация задач подразделения`;
              generatedFns.push(fallbackItem);
            }
          } else {
            generatedFns = generatedFns.slice(0, empTarget);
          }
        }

        if (!generatedTz) {
          generatedTz = `# Техническое задание на разработку автономного ИИ-приложения\n\n### 1. Общие сведения\n- **Заказчик**: «${companyTarget}» (${cityTarget})\n- **Сфера / Продукт**: ${productTarget}\n- **Подразделение**: «${deptTarget}» (${empTarget} сотрудников)\n- **Архитектурный стек**: React 18 + BD ProTalk (PostgreSQL, Россия) + Telegram Bot API\n\n### 2. Ключевые автономные модули системы (${empTarget} функций — замещение ${empTarget} сотрудников):\n${generatedFns.map((fn, idx) => `${idx + 1}. **Модуль ${idx + 1}**: ${fn}`).join('\n')}\n\n### 3. Требования к интерфейсу и безопасности\n- Премиальный дизайн Liquid Glass Apple, адаптивный интерфейс для ПК и мобильных устройств.\n- Защищенная облачная база данных BD ProTalk (PostgreSQL) с авто-сохранением состояния и устойчивостью к сбоям.\n- Двустороннее логирование операций и мгновенные уведомления руководству.\n\n### 4. Экономический результат\n- Высвобождение фонда оплаты труда ${empTarget} сотрудников (${roi.currentAnnualFot.toLocaleString('ru-RU')} ₽ / год).\n- Окупаемость инвестиций за ~${roi.paybackDays} дней.`;
        }

        const sanitizedTz = cleanTzTextWithoutPageBreaks(generatedTz);
        setFormData((prev) => {
          const updated: FormDataState = {
            ...prev,
            imageUrl: generatedImg,
            tzText: sanitizedTz,
            tzFunctions: generatedFns,
            pdfUrl: undefined,
            pdfId: undefined,
            directCloudUrl: undefined,
            pdfFilename: undefined,
            pdfSignature: undefined
          };
          sessionStorage.setItem('sav-calculator-data', JSON.stringify(updated));
          return updated;
        });

        setEditedTzText(sanitizedTz);
        setIsGeneratingCascade(false);
      }
    };

    runCascade();
    return () => {
      isCancelled = true;
    };
  }, []);

  const handleSelectExpert = (expert: Expert) => {
    const name = formatExpertFullTitle(expert) || 'Dr.White';
    setFormData((prev) => {
      const updated: FormDataState = {
        ...prev,
        selectedExpertId: String(expert.id),
        selectedExpert: name,
        pdfUrl: undefined,
        pdfId: undefined,
        directCloudUrl: undefined,
        pdfFilename: undefined,
        pdfSignature: undefined
      };
      sessionStorage.setItem('sav-calculator-data', JSON.stringify(updated));
      return updated;
    });
    updateLead({ selected_expert: name });
    toast({ title: 'Эксперт назначен', description: `Куратором проекта выбран: ${name}` });
  };

  const handleSaveTzChanges = () => {
    setIsEditingTz(false);
    setFormData((prev) => {
      const updated: FormDataState = {
        ...prev,
        tzText: editedTzText,
        pdfUrl: undefined,
        pdfId: undefined,
        directCloudUrl: undefined,
        pdfFilename: undefined,
        pdfSignature: undefined
      };
      sessionStorage.setItem('sav-calculator-data', JSON.stringify(updated));
      return updated;
    });
    toast({ title: 'ТЗ обновлено', description: 'Ваши правки в техническое задание успешно сохранены.' });
  };

  const buildSubmissionSignature = (data: FormDataState) =>
    buildCalculatorPdfSignature(data, roi);

  const generateAndUploadPdfAsset = async (withLocalDownload: boolean) => {
    const pdfResult = await generateEstimatePdf(
      {
        company: formData.company || 'Клиент',
        department: DEPARTMENT_LABELS[formData.department] || formData.department || 'Отдел продаж',
        employeeCount: roi.employees,
        averageSalary: roi.salary,
        currentAnnualFot: roi.currentAnnualFot,
        finalBotCost: roi.finalBotCost,
        annualSavings: roi.annualSavings,
        paybackDays: roi.paybackDays,
        selectedExpert: formData.selectedExpert || 'Не выбран',
        promoCode: formData.promoCode,
        tzFunctions: formData.tzFunctions || [],
        tzText: formData.tzText || '',
        city: formData.city,
        imageUrl: formData.imageUrl,
        fullName: formData.fullName,
        contactValue: formData.contactValue,
        contactType: formData.contactType,
        product: formData.product,
        maintenance: formData.maintenance,
        uploadedDocName: formData.uploadedDocName
      },
      withLocalDownload
        ? (percent, stage) => {
            setPdfProgress(percent);
            setPdfStage(stage);
          }
        : undefined
    );

    if (withLocalDownload) {
      const link = document.createElement('a');
      link.href = pdfResult.downloadUrl;
      link.download = pdfResult.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    let serverPdfUrl = '';
    let serverPdfId = '';
    let directCloudUrl = '';
    let uploadError = '';

    const uploadResult = await uploadPdfBlobToGallery({
      blob: pdfResult.blob,
      filename: pdfResult.filename,
      company: formData.company,
      userUid: getUserUid(),
      calculationType: 'CALCULATOR_KP_PDF',
      calculationData: {
        ...formData,
        calculationType: 'CALCULATOR_KP_PDF',
        finalBotCost: roi.finalBotCost,
        annualSavings: roi.annualSavings,
        paybackDays: roi.paybackDays
      }
    });

    if (uploadResult.success && uploadResult.pdfUrl) {
      serverPdfUrl = uploadResult.pdfUrl;
      serverPdfId = uploadResult.pdfId || (uploadResult.fileId ? String(uploadResult.fileId) : '');
      directCloudUrl = uploadResult.directCloudUrl || '';
    } else {
      uploadError = uploadResult.error || 'Не удалось сохранить PDF в галерею';
    }

    const currentSig = buildCalculatorPdfSignature(formData, roi);
    setFormData((prev) => {
      const updated: FormDataState = {
        ...prev,
        pdfUrl: serverPdfUrl || prev.pdfUrl,
        pdfId: serverPdfId || prev.pdfId,
        directCloudUrl: directCloudUrl || prev.directCloudUrl,
        pdfFilename: pdfResult.filename,
        pdfSignature: serverPdfUrl || serverPdfId ? currentSig : prev.pdfSignature
      };
      sessionStorage.setItem('sav-calculator-data', JSON.stringify(updated));
      return updated;
    });

    return {
      filename: pdfResult.filename,
      pdfBase64: pdfResult.pdfBase64,
      pdfUrl: serverPdfUrl,
      pdfId: serverPdfId,
      directCloudUrl,
      uploadError
    };
  };

  const handleDownloadPdfAndNotify = async () => {
    setIsDownloadingPdf(true);
    setPdfProgress(5);
    setPdfStage('Инициализация сметы и расчетов...');
    trackAction('download_pdf', { page: '/calculator/step3', value: formData.company });

    try {
      const uploaded = await generateAndUploadPdfAsset(true);
      const sig = buildSubmissionSignature(formData);
      const chatId = getUserUid();

      const matchedExpert = experts.find(
        (e) =>
          (formData.selectedExpertId && String(e.id) === String(formData.selectedExpertId)) ||
          (formData.selectedExpert && formatExpertFullTitle(e) === formData.selectedExpert)
      );

      let submitOk = true;
      if (lastSubmittedRef.current !== sig) {
        const submitRes = await fetch('/api/v1/ai/calculator/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            fullName: formData.fullName || 'Клиент',
            company: formData.company || 'Проект автоматизации',
            product: formData.product || 'Услуги компании',
            city: formData.city || 'РФ',
            department: DEPARTMENT_LABELS[formData.department] || formData.department || 'Отдел продаж',
            employeeCount: String(roi.employees),
            averageSalary: String(roi.salary),
            selectedExpert: formData.selectedExpert || 'Не выбран',
            expert: matchedExpert
              ? {
                  id: String(matchedExpert.id),
                  name: formatExpertFullTitle(matchedExpert),
                  pseudonym: matchedExpert.pseudonym,
                  greeting: matchedExpert.greeting,
                  spheres: matchedExpert.spheres,
                  telegram: matchedExpert.telegram,
                  telegram_id: (matchedExpert as any).telegram_id
                }
              : undefined,
            functionality: cleanTzTextWithoutPageBreaks(formData.tzText || formData.functionality || 'Роботизация'),
            tzText: cleanTzTextWithoutPageBreaks(formData.tzText || ''),
            tzFunctions: formData.tzFunctions || [],
            maintenance: formData.maintenance || 'Да',
            promoCode: formData.promoCode || '',
            currentMonthlyFot: roi.currentMonthlyFot,
            currentAnnualFot: roi.currentAnnualFot,
            baseDevCost: roi.baseDevCost,
            promoDiscount: roi.promoDiscount,
            finalBotCost: roi.finalBotCost,
            monthlyMaintenanceCost: roi.monthlyMaintenanceCost,
            monthlyTokensTotal: roi.monthlyTokensTotal,
            monthlySoftCost: roi.monthlySoftCost,
            monthlyNetBenefit: roi.monthlyNetBenefit,
            paybackMonths: roi.paybackMonths,
            annualSavings: roi.annualSavings,
            paybackDays: roi.paybackDays,
            pdfUrl: uploaded.pdfUrl || undefined,
            pdfId: uploaded.pdfId || undefined,
            directCloudUrl: uploaded.directCloudUrl || undefined,
            pdfFilename: uploaded.filename,
            pdfBase64: uploaded.pdfUrl ? undefined : uploaded.pdfBase64,
            phone: formData.contactValue || telegramProfile?.phone || '',
            contactValue: formData.contactValue || telegramProfile?.phone || '',
            contactType: formData.contactType || 'Telegram',
            preferredChannel: formData.contactType || 'Telegram',
            uploadedDocUrl: formData.uploadedDocUrl || '',
            uploadedDocName: formData.uploadedDocName || '',
            imageUrl: formData.imageUrl || ''
          })
        });
        const submitJson = await submitRes.json().catch(() => null);
        submitOk = Boolean(submitRes.ok && submitJson?.success);
        if (submitOk) {
          lastSubmittedRef.current = sig;
        }
      }

      if (uploaded.uploadError && !uploaded.pdfUrl) {
        toast({
          title: 'PDF скачан, но не загружен в галерею',
          description: uploaded.uploadError
        });
      } else {
        toast({
          title: submitOk ? 'PDF смета сформирована!' : 'PDF скачан, ошибка отправки заявки',
          description: submitOk
            ? 'Файл загружен в галерею и отправлен в Telegram.'
            : 'PDF сохранен, но сервер не подтвердил отправку заявки в Telegram.'
        });
      }
    } catch (err) {
      console.error('PDF export error:', err);
      toast({ title: 'Ошибка генерации PDF', description: 'Пожалуйста, попробуйте еще раз.' });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleSubmitCalculation = async () => {
    trackAction('submit_calculator', { page: '/calculator/step3', value: formData.promoCode || 'no-promo' });
    const finalData = { ...formData, finalBotCost: roi.finalBotCost, annualSavings: roi.annualSavings, paybackDays: roi.paybackDays, step: 'submitted' };
    saveSessionData(finalData as any);
    updateLead({
      promo: formData.promoCode || undefined,
      selected_expert: formData.selectedExpert || 'Не выбран',
      service: formData.maintenance
    });

    const sig = buildSubmissionSignature(formData);
    const currentPdfSig = buildCalculatorPdfSignature(formData, roi);
    if (
      lastSubmittedRef.current === sig &&
      (formData.pdfUrl || formData.pdfId) &&
      formData.pdfSignature === currentPdfSig
    ) {
      setIsComplete(true);
      toast({ title: 'Смета и ТЗ уже отправлены!', description: 'PDF-документ и заявка сохранены и доставлены в Telegram.' });
      return;
    }

    setIsSubmitting(true);
    setIsComplete(true);
    const chatId = getUserUid();

    let resolvedPdfUrl = formData.pdfUrl || '';
    let resolvedPdfId = formData.pdfId || '';
    let resolvedDirectCloudUrl = formData.directCloudUrl || '';
    let resolvedPdfFilename = formData.pdfFilename || '';
    let fallbackPdfBase64: string | undefined;

    if ((!resolvedPdfUrl && !resolvedPdfId) || formData.pdfSignature !== currentPdfSig) {
      try {
        const uploaded = await generateAndUploadPdfAsset(false);
        resolvedPdfUrl = uploaded.pdfUrl || '';
        resolvedPdfId = uploaded.pdfId || '';
        resolvedDirectCloudUrl = uploaded.directCloudUrl || '';
        resolvedPdfFilename = uploaded.filename || '';
        if (!resolvedPdfUrl && !resolvedPdfId) {
          fallbackPdfBase64 = uploaded.pdfBase64;
        }
      } catch (pdfErr) {
        console.warn('[Auto PDF on submit warning]', pdfErr);
      }
    }

    const matchedExpert = experts.find(
      (e) =>
        (formData.selectedExpertId && String(e.id) === String(formData.selectedExpertId)) ||
        (formData.selectedExpert && formatExpertFullTitle(e) === formData.selectedExpert)
    );

    const payload = {
      chat_id: chatId,
      fullName: formData.fullName || '',
      company: formData.company || '',
      product: formData.product || '',
      city: formData.city || '',
      department: DEPARTMENT_LABELS[formData.department] || formData.department || 'Отдел продаж',
      employeeCount: String(roi.employees),
      averageSalary: String(roi.salary),
      selectedExpert: formData.selectedExpert || 'Не выбран',
      expert: matchedExpert
        ? {
            id: String(matchedExpert.id),
            name: formatExpertFullTitle(matchedExpert),
            pseudonym: matchedExpert.pseudonym,
            greeting: matchedExpert.greeting,
            spheres: matchedExpert.spheres,
            telegram: matchedExpert.telegram,
            telegram_id: (matchedExpert as any).telegram_id
          }
        : undefined,
      functionality: cleanTzTextWithoutPageBreaks(formData.tzText || formData.functionality || 'Роботизация'),
      tzText: cleanTzTextWithoutPageBreaks(formData.tzText || ''),
      tzFunctions: formData.tzFunctions || [],
      maintenance: formData.maintenance || 'Да',
      promoCode: formData.promoCode || '',
      currentMonthlyFot: roi.currentMonthlyFot,
      currentAnnualFot: roi.currentAnnualFot,
      baseDevCost: roi.baseDevCost,
      promoDiscount: roi.promoDiscount,
      finalBotCost: roi.finalBotCost,
      monthlyMaintenanceCost: roi.monthlyMaintenanceCost,
      monthlyTokensTotal: roi.monthlyTokensTotal,
      monthlySoftCost: roi.monthlySoftCost,
      monthlyNetBenefit: roi.monthlyNetBenefit,
      paybackMonths: roi.paybackMonths,
      annualSavings: roi.annualSavings,
      paybackDays: roi.paybackDays,
      pdfUrl: resolvedPdfUrl || undefined,
      pdfId: resolvedPdfId || undefined,
      directCloudUrl: resolvedDirectCloudUrl || undefined,
      pdfFilename: resolvedPdfFilename || undefined,
      pdfBase64: fallbackPdfBase64,
      phone: formData.contactValue || telegramProfile?.phone || '',
      contactValue: formData.contactValue || telegramProfile?.phone || '',
      contactType: formData.contactType || 'Telegram',
      preferredChannel: formData.contactType || 'Telegram',
      imageUrl: formData.imageUrl || '',
      uploadedDocUrl: formData.uploadedDocUrl || '',
      uploadedDocName: formData.uploadedDocName || ''
    };

    try {
      const submitRes = await fetch('/api/v1/ai/calculator/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const submitJson = await submitRes.json().catch(() => null);
      if (!submitRes.ok || !submitJson?.success) {
        throw new Error(submitJson?.error || `HTTP ${submitRes.status}`);
      }
      lastSubmittedRef.current = sig;

      try {
        await fetch(SCRIPT_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            formUrl: FORM_URL,
            chat_id: chatId,
            'ФИО': formData.fullName || '',
            'Компания': formData.company || '',
            'Продукт': formData.product || '',
            'Город': formData.city || '',
            'Подразделение': payload.department,
            'Сотрудников': String(roi.employees),
            'Средняя ЗП': String(roi.salary),
            'Выбранный эксперт': formData.selectedExpert || 'Не выбран',
            'Функционал': payload.functionality,
            'Обслуживание': formData.maintenance || 'Да',
            'Промокод': formData.promoCode || '',
            'Контакт': formData.contactValue || telegramProfile?.phone || '',
            'Канал связи': formData.contactType || 'Telegram',
            'Стоимость внедрения': `${roi.finalBotCost.toLocaleString('ru-RU')} ₽`,
            'Годовая экономия': `${roi.annualSavings.toLocaleString('ru-RU')} ₽`,
            'Окупаемость': `${roi.paybackDays} дней`,
            'PDF КП': resolvedPdfUrl || ''
          })
        });
      } catch (gScriptErr) {
        console.warn('Google Script backup notice:', gScriptErr);
      }

      const persistedState = { ...formData, ...payload, step: 'submitted' };
      sessionStorage.setItem('sav-calculator-data', JSON.stringify(persistedState));
      localStorage.setItem('sav_calculator_data', JSON.stringify(persistedState));
      localStorage.setItem('sav-calculator-data', JSON.stringify(persistedState));
      setSubmitError(false);

      toast({ title: 'Смета и ТЗ успешно сформированы!', description: 'Коммерческое предложение передано эксперту и выслано в Telegram.' });
    } catch (error) {
      console.error('Submit error:', error);
      setSubmitError(true);
      toast({ title: 'Ошибка отправки заявки', description: 'Не удалось доставить заявку на сервер. Попробуйте еще раз.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isComplete) {
    return (
      <Step3CompleteView
        formData={formData}
        setFormData={setFormData}
        submitError={submitError}
        isSubmitting={isSubmitting}
        finalBotCost={roi.finalBotCost}
        paybackDays={roi.paybackDays}
        annualSavings={roi.annualSavings}
        handleStartNewCalculation={handleStartNewCalculation}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center p-3 sm:p-6 md:p-8 bg-transparent">
      <Header onLogoClick={() => navigate('/')} />

      {isDownloadingPdf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl transition-all">
          <div className="relative w-full max-w-lg rounded-2xl liquid-bubble-plate border border-amber-400/60 p-6 sm:p-8 shadow-[0_0_50px_rgba(245,158,11,0.35)] space-y-6 overflow-hidden">
            <RealisticSmokeBackdrop speed="fast" opacity={0.65} className="-top-10 -left-10 w-[calc(100%+80px)] h-[120px]" />
            <Rivets />
            <span className="liquid-bubble-glare" />
            <div className="relative z-10 text-center space-y-2">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl liquid-bubble-secondary border border-amber-400/50 shadow-[0_0_20px_rgba(231,199,104,0.3)] mb-1">
                <FileText className="w-7 h-7 text-amber-400 animate-pulse" />
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent">
                Формирование PDF сметы
              </h3>
              <p className="text-sm text-zinc-300">
                Индивидуальная смета и техническое задание под ключ (React + PostgreSQL BD ProTalk)
              </p>
            </div>

            <div className="relative z-10 space-y-3">
              <div className="flex items-center justify-between text-sm font-mono">
                <span className="text-zinc-300 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span className="text-amber-200 font-sans">{pdfStage || 'Подготовка документа...'}</span>
                </span>
                <span className="text-lg font-bold text-amber-300">{pdfProgress}%</span>
              </div>
              <div className="h-4 rounded-full bg-black/80 border border-amber-400/40 p-0.5 relative overflow-hidden shadow-inner">
                <div
                  className="h-full rounded-full liquid-bubble-gold transition-all duration-300 relative shadow-[0_0_15px_rgba(245,158,11,0.7)]"
                  style={{ width: `${Math.max(5, Math.min(100, pdfProgress))}%` }}
                >
                  <span className="liquid-bubble-glare" />
                </div>
              </div>
              <p className="text-sm text-center text-zinc-400 pt-1">
                Пожалуйста, не закрывайте страницу. Идет сборка страниц A4 с высоким разрешением, интерактивными ссылками и расчетом.
              </p>
            </div>
          </div>
        </div>
      )}

      <ExpertDetailModal
        isOpen={Boolean(selectedExpertModal)}
        expert={selectedExpertModal}
        onClose={() => setSelectedExpertModal(null)}
        onSelect={(expert) => {
          handleSelectExpert(expert);
          setSelectedExpertModal(null);
        }}
        isSelected={String(selectedExpertModal?.id) === String(formData.selectedExpertId)}
      />

      {isGeneratingCascade ? (
        <div className="w-full flex-grow flex items-center justify-center relative min-h-[70vh]">
          <RealisticSmokeBackdrop speed="normal" opacity={0.5} className="fixed inset-0 w-full h-full pointer-events-none" />
          <ProTalkCountdownOverlay
            title="Формирование сметы, ТЗ и визуализации ИИ-приложения"
            badgeText="Каскадный синтез архитектуры SAV AI"
            stagesType="estimate_generation"
            companyName={formData.company}
            department={formData.department}
            employeeCount={roi.employees}
            expertName={formData.selectedExpert}
            maxSeconds={100}
            onCancel={() => setIsGeneratingCascade(false)}
          />
        </div>
      ) : (
        <main className="w-full max-w-6xl flex-grow pt-2">
          <CalculatorTabs
            currentData={formData}
            currentStep="step3"
            onDataLoaded={(newData) => setFormData((prev) => ({ ...prev, ...newData }))}
          />

          <motion.div
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.25 }}
            className="w-full space-y-6"
          >
            <div className="relative text-center">
              <RealisticSmokeBackdrop speed="fast" opacity={0.62} className="-top-6 -left-10 w-[calc(100%+80px)] h-[130px]" />
              <h2 className="text-2xl sm:text-3xl md:text-5xl font-extrabold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent drop-shadow-lg tracking-tight">
                Смета, ТЗ и визуализация ИИ-приложения
              </h2>
              <p className="text-sm sm:text-base text-zinc-300 mt-1 max-w-2xl mx-auto">
                Шаг 3 из 3: Индивидуальная разработка системы (React + PostgreSQL BD ProTalk), заменяющей отдел «{formData.department}» ({roi.employees} чел.)
              </p>
            </div>

            <div className="w-full max-w-4xl mx-auto">
              <div className="flex justify-between text-sm text-amber-200/90 font-medium mb-1.5 px-1">
                <span>Шаг 3: Смета разработки и утверждение ТЗ</span>
                <span>100%</span>
              </div>
              <div className="h-2.5 bg-black/60 backdrop-blur-md rounded-full overflow-hidden border border-white/10 p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 rounded-full transition-all duration-500 shadow-[0_0_12px_rgba(231,199,104,0.6)]"
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <div className="rounded-2xl bg-transparent backdrop-blur-2xl border border-amber-400/35 p-5 sm:p-7 shadow-2xl relative space-y-6 overflow-hidden">
              <RealisticSmokeBackdrop speed="normal" opacity={0.4} className="-top-4 -left-4 w-[calc(100%+32px)] h-[80px]" />
              <Rivets />

              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-400/20 pb-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-amber-100 via-yellow-200 to-amber-300 bg-clip-text text-transparent flex items-center gap-2">
                    <FileText className="w-5 h-5 text-amber-400" />
                    <span>1. Техническое задание и визуализация системы (React + PostgreSQL BD ProTalk)</span>
                  </h3>
                  <p className="text-sm text-zinc-300 mt-0.5">
                    Архитектурный проект и функциональная спецификация под процессы «{formData.company || 'Вашей компании'}»
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleStartNewCalculation}
                    className="liquid-bubble-secondary relative overflow-hidden px-4 py-2 rounded-xl text-amber-200 text-sm flex items-center gap-1.5 cursor-pointer transition-all hover:scale-[1.02] active:scale-95 shadow-[0_0_12px_rgba(231,199,104,0.2)]"
                    title="Сбросить поля и начать новый расчет с сохранением текущего во вкладках"
                  >
                    <span className="liquid-bubble-glare" />
                    <Plus className="w-4 h-4 text-amber-400 relative z-10" />
                    <span className="relative z-10">Новый расчет</span>
                  </button>

                  {isEditingTz ? (
                    <button
                      type="button"
                      onClick={handleSaveTzChanges}
                      className="liquid-bubble-gold relative overflow-hidden px-4 py-2 rounded-xl font-bold text-amber-950 text-sm flex items-center gap-1.5 shadow-[0_0_15px_rgba(231,199,104,0.45)] cursor-pointer hover:scale-[1.02] active:scale-95 transition-all"
                    >
                      <span className="liquid-bubble-glare" />
                      <Check className="w-4 h-4 text-amber-950 relative z-10" />
                      <span className="relative z-10">Сохранить правки</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditingTz(true)}
                      className="liquid-bubble-secondary relative overflow-hidden px-4 py-2 rounded-xl text-amber-200 hover:text-white text-sm flex items-center gap-1.5 cursor-pointer transition-all hover:scale-[1.02] active:scale-95 shadow-[0_0_10px_rgba(231,199,104,0.15)]"
                    >
                      <span className="liquid-bubble-glare" />
                      <Edit3 className="w-4 h-4 text-amber-400 relative z-10" />
                      <span className="relative z-10">Редактировать ТЗ</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-amber-400" />
                  <span>Пример интерфеса приложения</span>
                </div>

                <div className="liquid-bubble-plate rounded-2xl overflow-hidden aspect-video relative flex items-center justify-center shadow-[0_0_30px_rgba(0,0,0,0.8)] border border-amber-400/40">
                  <Rivets />
                  <span className="liquid-bubble-glare" />
                  {formData.imageUrl ? (
                    <img
                      src={formData.imageUrl}
                      alt="Пример интерфеса приложения"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover relative z-10"
                    />
                  ) : (
                    <div className="text-center p-6 space-y-3 relative z-10">
                      <Loader2 className="w-8 h-8 animate-spin text-amber-400 mx-auto" />
                      <p className="text-sm text-zinc-400">Генерация архитектурной визуализации интерфейса...</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-sm font-bold text-amber-200 flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-amber-400" />
                  <span>
                    Ключевые автономные функции приложения (
                    {formData.tzFunctions && formData.tzFunctions.length > 0 ? formData.tzFunctions.length : roi.employees} шт. по 1 на сотрудника):
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {(formData.tzFunctions && formData.tzFunctions.length > 0
                    ? formData.tzFunctions
                    : Array.from({ length: roi.employees })
                  ).map((fn, idx) => {
                    const cleanFn =
                      typeof fn === 'string'
                        ? fn.trim().replace(/^[-•*]\s*/, '').replace(/^\d+[\.\)]\s*/, '').replace(/[;,]+$/, '').trim()
                        : `Автоматизация задач сотрудника ${idx + 1} для подразделения ${formData.department}`;
                    return (
                      <div
                        key={idx}
                        className="liquid-bubble-plate p-4 rounded-xl space-y-1.5 hover:border-amber-400/60 transition-all relative overflow-hidden"
                      >
                        <Rivets />
                        <span className="liquid-bubble-glare" />
                        <div className="relative z-10 flex items-center justify-between text-sm text-amber-300 font-mono">
                          <span>Модуль {idx + 1} • Замещение сотрудника {idx + 1}</span>
                          <span className="text-zinc-400">Автономный режим 24/7</span>
                        </div>
                        <div className="relative z-10 text-sm sm:text-base font-medium text-white leading-snug">{cleanFn}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-zinc-300">Техническое задание</label>
                  {isEditingTz && (
                    <span className="text-sm text-amber-300/90 font-mono px-3 py-1 rounded-lg bg-black/50 border border-amber-400/20">
                      Режим редактирования
                    </span>
                  )}
                </div>

                {isEditingTz ? (
                  <textarea
                    rows={14}
                    value={editedTzText}
                    onChange={(e) => setEditedTzText(e.target.value)}
                    placeholder="Введите или отредактируйте техническое задание..."
                    className="w-full px-4 py-3 rounded-2xl bg-black/75 border border-amber-400/50 text-white font-mono text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-amber-400 leading-relaxed"
                  />
                ) : (
                  <div className="liquid-bubble-plate p-5 sm:p-6 rounded-2xl text-zinc-100 text-sm sm:text-base leading-relaxed max-h-[420px] overflow-y-auto space-y-3 prose prose-invert max-w-none shadow-inner relative">
                    <Rivets />
                    <span className="liquid-bubble-glare" />
                    <div className="relative z-10">
                      <ReactMarkdown
                        components={{
                          h1: ({ children }) => (
                            <h1 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 bg-clip-text text-transparent mt-4 mb-2 pb-1.5 border-b border-amber-400/30">
                              {children}
                            </h1>
                          ),
                          h2: ({ children }) => (
                            <h2 className="text-base sm:text-lg font-bold text-amber-200 mt-3 mb-1.5 flex items-center gap-1.5">{children}</h2>
                          ),
                          h3: ({ children }) => <h3 className="text-sm sm:text-base font-semibold text-amber-100 mt-2.5 mb-1">{children}</h3>,
                          p: ({ children }) => <p className="text-zinc-200 leading-relaxed my-1.5 text-sm sm:text-base">{children}</p>,
                          ul: ({ children }) => (
                            <ul className="space-y-1.5 my-2 pl-4 list-disc marker:text-amber-400 text-zinc-200 text-sm sm:text-base">{children}</ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="space-y-1.5 my-2 pl-4 list-decimal marker:text-amber-400 text-zinc-200 text-sm sm:text-base">{children}</ol>
                          ),
                          li: ({ children }) => <li className="pl-1 leading-snug">{children}</li>,
                          strong: ({ children }) => <strong className="font-bold text-amber-300">{children}</strong>,
                          em: ({ children }) => <em className="italic text-amber-100/90">{children}</em>,
                          blockquote: ({ children }) => (
                            <blockquote className="p-3 my-2 rounded-xl bg-amber-400/10 border-l-4 border-amber-400 text-amber-100 text-sm sm:text-base italic">
                              {children}
                            </blockquote>
                          ),
                          code: ({ children }) => (
                            <code className="px-2 py-0.5 rounded-lg bg-black/80 border border-amber-400/30 text-amber-300 font-mono text-sm">
                              {children}
                            </code>
                          )
                        }}
                      >
                        {formData.tzText || 'Формирование ТЗ...'}
                      </ReactMarkdown>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <Step3EstimatePanel
              formData={formData}
              setFormData={setFormData}
              experts={experts}
              setSelectedExpertModal={setSelectedExpertModal}
              roi={roi}
              isDownloadingPdf={isDownloadingPdf}
              isSubmitting={isSubmitting}
              handleDownloadPdfAndNotify={handleDownloadPdfAndNotify}
              handleSubmitCalculation={handleSubmitCalculation}
              handleStartNewCalculation={handleStartNewCalculation}
            />
          </motion.div>
        </main>
      )}

      <GlobalFooter />
    </div>
  );
};

export default CalculatorStep3;
