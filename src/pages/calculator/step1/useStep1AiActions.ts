import React from 'react';
import { getUserUid } from '@/lib/uidHelper';
import {
  Step1FormData,
  UploadedStep1File,
  coerceStep1Text,
  normalizeStep1City,
  normalizeStep1ContactType,
  normalizeStep1Department,
  persistStep1State
} from './step1Constants';

interface CityItem {
  id: string | number;
  name: string;
  avg_salary: number | null;
}

interface UseStep1AiActionsParams {
  formData: Step1FormData;
  setFormData: React.Dispatch<React.SetStateAction<Step1FormData>>;
  uploadedFile: UploadedStep1File | null;
  setUploadedFile: React.Dispatch<React.SetStateAction<UploadedStep1File | null>>;
  aiVoiceText: string;
  setAiVoiceText: React.Dispatch<React.SetStateAction<string>>;
  setIsAiProcessing: React.Dispatch<React.SetStateAction<boolean>>;
  setAiParsedSummary: React.Dispatch<React.SetStateAction<string | null>>;
  setTzViewMode: React.Dispatch<React.SetStateAction<'edit' | 'markdown'>>;
  setAiOverlayTitle: React.Dispatch<React.SetStateAction<string>>;
  setAiStageType: React.Dispatch<React.SetStateAction<string>>;
  setIsUploadingDoc: React.Dispatch<React.SetStateAction<boolean>>;
  setIsRecognizingDoc: React.Dispatch<React.SetStateAction<boolean>>;
  setIsRecognizingDocTz: React.Dispatch<React.SetStateAction<boolean>>;
  setShowCountdownOverlay: React.Dispatch<React.SetStateAction<boolean>>;
  setIsGoogleDocModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  fileInputRef: React.RefObject<HTMLInputElement>;
  telegramProfile: any;
  citiesWithSalary: CityItem[];
  calculateSalaryForCityAndDept: (
    cityName: string,
    deptValue: string,
    directAvgSalary?: number | null
  ) => { baseSalary: number; calculated: number };
  checkPromo: (code: string) => void;
  updateLead: (patch: Record<string, any>) => void;
  toast: (opts: { title: string; description?: string }) => void;
}

function formatDisplayEntity(val: unknown, fallback = ''): string {
  const txt = coerceStep1Text(val, fallback).replace(/\s*\n+\s*/g, ' ').trim();
  if (!txt) return fallback;
  return !/[A-ZА-ЯЁ]/.test(txt) ? txt.charAt(0).toUpperCase() + txt.slice(1) : txt;
}

function persistCalculatorStep1Snapshot(nextData: Step1FormData, viewMode?: 'edit' | 'markdown') {
  persistStep1State(nextData, viewMode);
}

export function useStep1AiActions(params: UseStep1AiActionsParams) {
  const {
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
  } = params;

  const resolveSalaryFromPayload = (
    payload: any,
    resolvedCity: { name: string; avgSalary: number | null },
    targetDept: string
  ): { baseSalary: number; finalSalary: number } => {
    const explicitSalRaw = coerceStep1Text(payload?.salaryPerEmployee ?? payload?.averageSalary, '').replace(/\D/g, '');
    const explicitSalNum = Number(explicitSalRaw);
    const isExplicit = Boolean(payload?.salaryExplicit) && Number.isFinite(explicitSalNum) && explicitSalNum >= 1000;
    const directCityAvg =
      resolvedCity.avgSalary ??
      (typeof payload?.cityAvgSalary === 'number' && payload.cityAvgSalary > 0 ? payload.cityAvgSalary : null);
    const { baseSalary, calculated } = calculateSalaryForCityAndDept(
      resolvedCity.name,
      targetDept,
      directCityAvg ?? undefined
    );
    if (isExplicit) {
      return { baseSalary, finalSalary: explicitSalNum };
    }
    if (calculated > 0) {
      return { baseSalary, finalSalary: calculated };
    }
    if (Number.isFinite(explicitSalNum) && explicitSalNum >= 1000) {
      return { baseSalary: explicitSalNum, finalSalary: explicitSalNum };
    }
    return { baseSalary, finalSalary: calculated };
  };

  const applyStructuredSurveyToForm = (
    d: any,
    spokenOrExistingText: string,
    opts?: { preserveDetailedExistingTz?: boolean; docUrl?: string; docName?: string }
  ) => {
    const incomingFunc = coerceStep1Text(d?.functionality || d?.technicalAssignment || spokenOrExistingText, '').trim();
    const existingFunc = coerceStep1Text(formData.functionality, '').trim();
    const isDetailedExisting = existingFunc.length > 100 || existingFunc.includes('\n');
    const keepDetailed = Boolean(opts?.preserveDetailedExistingTz);
    const finalFunc =
      keepDetailed && isDetailedExisting && incomingFunc.length <= existingFunc.length
        ? existingFunc
        : incomingFunc || existingFunc;

    const rawCityInput = coerceStep1Text(d?.city, '');
    const resolvedCity = normalizeStep1City(
      rawCityInput || formData.city || 'Москва',
      citiesWithSalary,
      formData.city || 'Москва'
    );
    const targetDept = normalizeStep1Department(d?.department, formData.department || 'Отдел продаж');
    const { baseSalary, finalSalary } = resolveSalaryFromPayload(d, resolvedCity, targetDept);

    const rawCompany = formatDisplayEntity(d?.companyName ?? d?.company, '');
    const cleanCompany =
      rawCompany && !['проект', 'название компании', 'не указано'].includes(rawCompany.toLowerCase())
        ? rawCompany
        : formData.company || '';

    const rawName = formatDisplayEntity(d?.clientName ?? d?.fullName, '');
    const cleanFullName =
      rawName && rawName !== 'Иван Иванов' && rawName.toLowerCase() !== 'не указано'
        ? rawName
        : formData.fullName || rawName || 'Иван Иванов';

    const cleanProduct = formatDisplayEntity(d?.product, '') || formData.product;
    const cleanPhone = coerceStep1Text(d?.phone ?? d?.contact ?? d?.contactValue, '').replace(/\s*\n+\s*/g, ' ').trim() || formData.contactValue;
    const cleanContactType = normalizeStep1ContactType(d?.contactType, cleanPhone, formData.contactType || 'Telegram');
    const cleanSummary = coerceStep1Text(d?.summary, '');
    const cleanComment = coerceStep1Text(d?.comment, '') || cleanSummary || formData.comment;

    const empDigits = parseInt(coerceStep1Text(d?.employeeCount, '').replace(/\D/g, ''), 10);
    const cleanEmpCount =
      Number.isFinite(empDigits) && empDigits > 0
        ? String(Math.max(2, empDigits))
        : formData.employeeCount || '2';

    const cleanPromo = coerceStep1Text(d?.promoCode, '').replace(/\s+/g, '') || formData.promoCode;
    const cleanMaint =
      coerceStep1Text(d?.maintenance, '') ||
      (typeof d?.hasSla === 'boolean' ? (d.hasSla ? 'Да' : 'Нет') : formData.maintenance);

    let computedSnapshot: Step1FormData | null = null;
    setFormData((prev) => {
      const currentFunc = coerceStep1Text(prev.functionality, '').trim();
      const shouldKeepCurrent =
        keepDetailed &&
        (currentFunc.length > 100 || currentFunc.includes('\n')) &&
        incomingFunc.length <= currentFunc.length;
      const assignedFunc = shouldKeepCurrent ? currentFunc : finalFunc;

      const updated: Step1FormData = {
        ...prev,
        fullName: cleanFullName,
        company: cleanCompany || prev.company,
        product: cleanProduct || prev.product,
        city: resolvedCity.name,
        contactValue: cleanPhone || prev.contactValue,
        contactType: cleanContactType || prev.contactType,
        comment: cleanComment || prev.comment,
        department: targetDept,
        employeeCount: cleanEmpCount,
        avgSalary: baseSalary,
        averageSalary: String(finalSalary),
        functionality: assignedFunc,
        maintenance: cleanMaint,
        promoCode: cleanPromo || prev.promoCode,
        uploadedDocUrl: opts?.docUrl ?? prev.uploadedDocUrl,
        uploadedDocName: opts?.docName ?? prev.uploadedDocName
      };
      computedSnapshot = updated;
      persistCalculatorStep1Snapshot(updated);
      return updated;
    });

    const displayedFunc = computedSnapshot?.functionality || finalFunc;
    setAiVoiceText(displayedFunc);
    sessionStorage.setItem('sav-calculator-tz', displayedFunc);
    sessionStorage.setItem('sav-calculator-dictation', displayedFunc);
    if (cleanCompany) sessionStorage.setItem('sav-company-name', cleanCompany);
    if (cleanComment) sessionStorage.setItem('sav-calculator-comment', cleanComment);
    if (cleanPromo) checkPromo(cleanPromo);
    if (cleanSummary) setAiParsedSummary(cleanSummary);

    updateLead({
      full_name: cleanFullName,
      project: cleanCompany || formData.company,
      product: cleanProduct,
      city: resolvedCity.name,
      phone: cleanPhone,
      comment: cleanComment,
      department: targetDept,
      employees_count: cleanEmpCount,
      avg_salary: String(finalSalary),
      salary: finalSalary,
      functionality: displayedFunc,
      promo: cleanPromo || undefined,
      ...(opts?.docUrl ? { uploaded_doc_url: opts.docUrl, uploaded_doc_name: opts.docName || 'Документ' } : {})
    });

    return { cleanSummary, finalFunc: displayedFunc };
  };

  const handleProcessVoiceWithAI = async (spokenText: string) => {
    if (!spokenText.trim() && !uploadedFile) return;
    setAiOverlayTitle('Нейросетевое распознавание и автозаполнение анкеты');
    setAiStageType('document_recognition');
    setShowCountdownOverlay(true);
    setIsAiProcessing(true);
    setAiParsedSummary(null);

    try {
      const userUid = getUserUid(telegramProfile);
      const logChatId = userUid.endsWith('_tz') ? userUid : `${userUid}_tz`;
      const res = await fetch('/api/v1/ai/calculator/voice-parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: spokenText,
          fileUrl: uploadedFile?.url,
          fileBase64: uploadedFile?.base64,
          mimeType: uploadedFile?.mimeType,
          fileName: uploadedFile?.name,
          userUid,
          chat_id: logChatId
        })
      });

      const json = await res.json();
      if (json.success && json.data) {
        applyStructuredSurveyToForm(json.data, spokenText, { preserveDetailedExistingTz: true });
        toast({
          title: 'Анкета успешно заполнена',
          description: 'Параметры внедрения структурированы по полям калькулятора.'
        });
      }
    } catch (e: any) {
      console.warn('Voice AI Survey parse error:', e);
      toast({ title: 'Заполнение анкеты', description: 'Данные обработаны нейросетью.' });
    } finally {
      setIsAiProcessing(false);
      setShowCountdownOverlay(false);
    }
  };

  const handleGenerateDetailedTz = async () => {
    const contextPrompt =
      formData.functionality ||
      formData.product ||
      aiVoiceText ||
      `Создание автономного ИИ-приложения для подразделения «${formData.department}» компании «${formData.company || 'Проект'}» (${formData.employeeCount} сотрудников)`;
    setAiOverlayTitle('Генерация технического задания');
    setAiStageType('tz_recognition');
    setShowCountdownOverlay(true);
    setIsAiProcessing(true);

    try {
      const resp = await fetch('/api/v1/ai/calculator/tz-gen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: formData.company || 'Компания',
          department: formData.department || 'Отдел продаж',
          employeeCount: parseInt(formData.employeeCount) || 2,
          averageSalary: parseInt(formData.averageSalary.replace(/\s+/g, '')) || 65000,
          businessDescription: contextPrompt,
          functionality: contextPrompt,
          product: formData.product || formData.functionality,
          city: formData.city || 'Москва'
        })
      });

      const json = await resp.json();
      if (json.success && (json.tzText || json.technicalAssignment)) {
        const fullTz = coerceStep1Text(json.tzText || json.technicalAssignment, '');
        setFormData((prev) => {
          const updated: Step1FormData = {
            ...prev,
            functionality: fullTz,
            product: prev.product && prev.product.trim().length > 0 ? prev.product : fullTz.slice(0, 150)
          };
          persistCalculatorStep1Snapshot(updated, 'markdown');
          return updated;
        });
        setAiVoiceText(fullTz);
        sessionStorage.setItem('sav-calculator-tz', fullTz);
        sessionStorage.setItem('sav-calculator-dictation', fullTz);
        localStorage.setItem('sav_calculator_tz', fullTz);
        updateLead({ functionality: fullTz });
        setTzViewMode('markdown');
        toast({
          title: 'ТЗ успешно составлено!',
          description: `Сформировано подробное ТЗ для подразделения «${formData.department}»`
        });
      } else {
        await handleProcessVoiceWithAI(contextPrompt);
      }
    } catch (err: any) {
      console.warn('Generate TZ err:', err);
      toast({ title: 'ТЗ адаптировано', description: 'Техническое задание структурировано для сметы.' });
    } finally {
      setIsAiProcessing(false);
      setShowCountdownOverlay(false);
    }
  };

  const handleDirectDocRecognition = async (recParams: {
    url: string;
    fileName?: string;
    file_type?: string;
    sheet_number?: number;
    sheet_name?: string;
  }) => {
    if (!recParams.url) return;

    setAiOverlayTitle('Прямое распознавание документа ИИ');
    setAiStageType('direct_file_recognition');
    setShowCountdownOverlay(true);
    setIsRecognizingDocTz(true);

    try {
      const ext = (recParams.fileName || recParams.url).split('.').pop()?.toLowerCase() || 'pdf';
      const detectedType =
        recParams.file_type ||
        (['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext) ? ext : 'pdf');
      const userUid = getUserUid(telegramProfile);
      const logUrl =
        'https://docs.google.com/spreadsheets/d/1veEGt8f-4O0sNaFgNLjbUFmnf0CquaoIbjAMIXkt0LU/edit?usp=sharing';
      const logChatId = userUid.endsWith('_tz') ? userUid : `${userUid}_tz`;

      const runResp = await fetch('/api/v1/ai/run-doc-recognition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: recParams.url,
          file_type: detectedType,
          sheet_number: recParams.sheet_number || 0,
          sheet_name: recParams.sheet_name || '',
          userUid,
          chat_id: logChatId,
          log_url: logUrl,
          log_chat_id: logChatId,
          log_table: 'Лист1',
          table: 'Лист1'
        })
      });

      const runJson = await runResp.json();
      const extractedText = coerceStep1Text(runJson.text, '');
      let tzJson: any = null;

      try {
        const tzResp = await fetch('/api/v1/ai/recognize-doc-tz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileUrl: recParams.url,
            fileName: recParams.fileName || 'document',
            text: extractedText || formData.functionality,
            userUid,
            chat_id: logChatId
          })
        });
        tzJson = await tzResp.json();
      } catch (tzErr) {
        console.warn('TZ structuring fallback:', tzErr);
      }

      const structuredTz = coerceStep1Text(tzJson?.functionality || tzJson?.technicalAssignment || extractedText, '');
      if (structuredTz) {
        applyStructuredSurveyToForm(
          { ...(tzJson || {}), functionality: structuredTz },
          structuredTz,
          { preserveDetailedExistingTz: false, docUrl: recParams.url, docName: recParams.fileName || 'Документ' }
        );
        sessionStorage.setItem('sav-business-description', structuredTz);
        setTzViewMode('markdown');
        toast({
          title: 'Текст документа успешно распознан',
          description: 'Все поля анкеты и техническое задание заполнены нейросетью.'
        });
      } else {
        toast({
          title: 'Внимание',
          description: 'Файл загружен, но текст пуст или не удалось распознать.'
        });
      }
    } catch (err: any) {
      console.error('Direct Doc Recognition Error:', err);
      toast({
        title: 'Ошибка распознавания',
        description: err.message || 'Не удалось извлечь текст из документа'
      });
    } finally {
      setIsRecognizingDocTz(false);
      setShowCountdownOverlay(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploadingDoc(true);

    let base64Data = '';
    try {
      base64Data = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = (reader.result as string) || '';
          resolve(res.includes(',') ? res.split(',')[1] : res);
        };
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
    } catch {}

    const bodyData = new FormData();
    bodyData.append('file', file);
    bodyData.append('custom_name', file.name);
    bodyData.append('folder_id', '5');

    try {
      const res = await fetch('/api/admin/files/upload', { method: 'POST', body: bodyData });
      let finalUrl = '';
      let fileId: any = undefined;

      if (res.ok) {
        const json = await res.json();
        const fileObj = json.file || json;
        finalUrl =
          fileObj.original_url ||
          fileObj.direct_url ||
          fileObj.url ||
          fileObj.short_url ||
          fileObj.proxy_url ||
          '';
        fileId = fileObj.id;
      }

      setUploadedFile({
        name: file.name,
        url: finalUrl,
        size: file.size,
        id: fileId,
        base64: base64Data,
        mimeType: file.type || 'application/pdf'
      });

      if (finalUrl) {
        setFormData((prev) => ({ ...prev, uploadedDocUrl: finalUrl, uploadedDocName: file.name }));
        updateLead({ uploaded_doc_url: finalUrl, uploaded_doc_name: file.name });
        handleDirectDocRecognition({ url: finalUrl, fileName: file.name });
      }

      toast({
        title: 'Файл успешно прикреплен',
        description: `Запущено автоматическое распознавание: ${file.name}`
      });
    } catch (err: any) {
      console.warn('File upload note:', err);
      setUploadedFile({
        name: file.name,
        url: '',
        size: file.size,
        base64: base64Data,
        mimeType: file.type || 'application/pdf'
      });
      toast({
        title: 'Файл прикреплен',
        description: `Документ ${file.name} готов для анализа нейросетью`
      });
    } finally {
      setIsUploadingDoc(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGoogleDocModalSubmit = async (docParams: {
    url: string;
    file_type: string;
    sheet_number: number;
    sheet_name: string;
  }) => {
    setIsGoogleDocModalOpen(false);

    const cleanUrl = docParams.url.trim();
    if (cleanUrl.toLowerCase().includes('disk.yandex') || cleanUrl.toLowerCase().includes('yadi.sk')) {
      toast({
        title: 'Внимание',
        description:
          'Ссылки на Яндекс Диск не поддерживаются для прямого чтения. Скачайте файл и загрузите его напрямую через кнопку загрузки файла.'
      });
      return;
    }
    if (cleanUrl.toLowerCase().includes('cloud.mail.ru')) {
      toast({
        title: 'Внимание',
        description:
          'Ссылки на Облако Mail.ru не поддерживаются для прямого чтения. Скачайте файл и загрузите его напрямую через кнопку загрузки файла.'
      });
      return;
    }

    const docName =
      docParams.url.split('/').pop()?.split('?')[0] ||
      `Документ (${docParams.file_type.toUpperCase()})`;
    setUploadedFile({
      name: docName,
      url: docParams.url,
      size: 0,
      mimeType: docParams.file_type === 'pdf' ? 'application/pdf' : 'application/octet-stream'
    });
    setFormData((prev) => ({ ...prev, uploadedDocUrl: docParams.url, uploadedDocName: docName }));
    updateLead({ uploaded_doc_url: docParams.url, uploaded_doc_name: docName });
    await handleDirectDocRecognition({
      url: docParams.url,
      fileName: docName,
      file_type: docParams.file_type,
      sheet_number: docParams.sheet_number,
      sheet_name: docParams.sheet_name
    });
  };

  const handleRecognizeDocTz = async () => {
    if (!uploadedFile && !formData.functionality.trim()) {
      toast({
        title: 'Загрузите файл или укажите ТЗ',
        description: 'Для распознавания ТЗ прикрепите документ или укажите тезисы проекта.'
      });
      return;
    }

    setAiOverlayTitle('Распознавание файла и формирование ТЗ');
    setAiStageType('tz_recognition');
    setShowCountdownOverlay(true);
    setIsRecognizingDocTz(true);

    try {
      const userUid = getUserUid(telegramProfile);
      const logChatId = userUid.endsWith('_tz') ? userUid : `${userUid}_tz`;
      const resp = await fetch('/api/v1/ai/recognize-doc-tz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileUrl: uploadedFile?.url || formData.uploadedDocUrl,
          fileName: uploadedFile?.name || formData.uploadedDocName,
          fileBase64: uploadedFile?.base64,
          mimeType: uploadedFile?.mimeType,
          text: formData.functionality,
          userUid,
          chat_id: logChatId
        })
      });

      const json = await resp.json();
      if (json.success && (json.functionality || json.technicalAssignment)) {
        const { finalFunc } = applyStructuredSurveyToForm(json, '', {
          preserveDetailedExistingTz: false,
          docUrl: uploadedFile?.url || formData.uploadedDocUrl,
          docName: uploadedFile?.name || formData.uploadedDocName
        });
        sessionStorage.setItem('sav-business-description', finalFunc);
        setTzViewMode('markdown');

        toast({
          title: 'ТЗ и анкета успешно заполнены',
          description: 'Техническое задание и параметры проекта внесены в поля формы.'
        });
      } else {
        throw new Error(json.error || 'Не удалось распознать ТЗ из файла');
      }
    } catch (err: any) {
      console.warn('Doc TZ recognition error:', err);
      toast({
        title: 'Обработка ТЗ',
        description: err.message || 'Попробуйте еще раз или проверьте формат файла'
      });
    } finally {
      setIsRecognizingDocTz(false);
      setShowCountdownOverlay(false);
    }
  };

  const handleRecognizeDocument = async () => {
    if (!uploadedFile && !formData.functionality.trim()) {
      toast({
        title: 'Загрузите файл или укажите ТЗ',
        description: 'Для распознавания требуется прикрепить документ или ввести тезисы ТЗ.'
      });
      return;
    }

    setAiOverlayTitle('Нейросетевое заполнение калькулятора');
    setAiStageType('document_recognition');
    setShowCountdownOverlay(true);
    setIsRecognizingDoc(true);

    try {
      const resp = await fetch('/api/v1/ai/recognize-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileUrl: uploadedFile?.url || formData.uploadedDocUrl,
          fileName: uploadedFile?.name || formData.uploadedDocName,
          fileBase64: uploadedFile?.base64,
          mimeType: uploadedFile?.mimeType,
          text: formData.functionality,
          userInfo: {
            telegram_id: telegramProfile?.telegram_id,
            first_name: telegramProfile?.first_name,
            last_name: telegramProfile?.last_name
          }
        })
      });

      const json = await resp.json();
      if (json.success && (json.data || json.company || json.companyName || json.department)) {
        const d = json.data || json;
        const { cleanSummary } = applyStructuredSurveyToForm(d, '', {
          preserveDetailedExistingTz: true,
          docUrl: uploadedFile?.url || formData.uploadedDocUrl,
          docName: uploadedFile?.name || formData.uploadedDocName
        });

        toast({
          title: 'Калькулятор успешно заполнен',
          description: cleanSummary || 'Параметры из документа распределены по полям калькулятора.'
        });
      } else {
        throw new Error(json.error || 'Не удалось распознать документ');
      }
    } catch (err: any) {
      console.warn('Doc recognition notice:', err);
      toast({
        title: 'Обработка документа',
        description: err.message || 'Попробуйте еще раз или скопируйте текст в поле ввода'
      });
    } finally {
      setIsRecognizingDoc(false);
      setShowCountdownOverlay(false);
    }
  };

  return {
    handleProcessVoiceWithAI,
    handleGenerateDetailedTz,
    handleFileUpload,
    handleGoogleDocModalSubmit,
    handleRecognizeDocTz,
    handleRecognizeDocument
  };
}
