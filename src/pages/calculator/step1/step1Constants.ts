import { formatExpertFullTitle } from '@/utils/expertUtils';
import {
  getActiveCalculationId,
  loadSavedCalculations,
  persistCurrentCalculation
} from '@/utils/calculatorStorage';

export const DEFAULT_STEP1_FUNCTIONALITY =
  'Автоматизация обработки входящих обращений, квалификация лидов и интеграция с CRM 24/7';

export const FALLBACK_CITIES = [
  'Москва',
  'Санкт-Петербург',
  'Новосибирск',
  'Екатеринбург',
  'Казань',
  'Нижний Новгород',
  'Челябинск',
  'Самара',
  'Омск',
  'Ростов-на-Дону'
];

export const SALARY_PRESETS = [45000, 65000, 85000, 110000, 150000];

export const DEPARTMENTS = [
  {
    value: 'Отдел продаж',
    label: 'Отдел продаж',
    icon: '🛒',
    coeff: 1.0,
    description: 'Обработка лидов, квалификация, автодожим и бесшовная интеграция с CRM 24/7'
  },
  {
    value: 'Отдел найма',
    label: 'Отдел найма (HR)',
    icon: '👥',
    coeff: 0.95,
    description: 'Первичный отклик кандидатов, скрининг резюме, автособеседования и тестирование'
  },
  {
    value: 'Call-центр',
    label: 'Call-центр',
    icon: '📞',
    coeff: 0.8,
    description: 'Консультации клиентов, обработка входящих звонков/чатов и запись на встречи'
  },
  {
    value: 'Отдел разработки',
    label: 'Отдел разработки',
    icon: '💻',
    coeff: 1.45,
    description: 'Написание и аудит кода, развертывание баз данных PostgreSQL, интеграции API и микросервисов'
  },
  {
    value: 'Отдел маркетинга',
    label: 'Отдел маркетинга',
    icon: '📈',
    coeff: 1.1,
    description: 'Генерация офферов, автокреативы, сквозная аналитика и таргетированные рассылки'
  },
  {
    value: 'Копирайтинг',
    label: 'Копирайтинг',
    icon: '✍️',
    coeff: 0.85,
    description: 'Рерайт, подготовка экспертных статей, кросспостинг и ведение контент-плана'
  },
  {
    value: 'Делопроизводство',
    label: 'Делопроизводство',
    icon: '📄',
    coeff: 0.7,
    description: 'Формирование договоров, актов, счетов, распознавание и архивный учет'
  },
  {
    value: 'Юридический отдел',
    label: 'Юридический отдел',
    icon: '⚖️',
    coeff: 1.05,
    description: 'Экспресс-аудит контрактов, правовой анализ рисков и претензионная работа'
  }
];

export const formatExpertDisplayName = (exp: any): string => formatExpertFullTitle(exp);

export const pageVariants = {
  initial: { opacity: 0, y: 15, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -10, filter: 'blur(4px)' }
};

export interface Step1FormData {
  fullName: string;
  company: string;
  product: string;
  city: string;
  contactType: string;
  contactValue: string;
  comment: string;
  avgSalary: number | null;
  employeeCount: string;
  averageSalary: string;
  department: string;
  maintenance: string;
  functionality: string;
  uploadedDocUrl: string;
  uploadedDocName: string;
  promoCode: string;
}

export interface UploadedStep1File {
  name: string;
  url: string;
  size?: number;
  id?: number | string;
  base64?: string;
  mimeType?: string;
}

export function coerceStep1Text(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed && trimmed.toLowerCase() !== 'null' && trimmed.toLowerCase() !== 'undefined'
      ? trimmed
      : fallback;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    const parts = value.map((item) => coerceStep1Text(item, '')).filter(Boolean);
    return parts.length > 0 ? parts.join('\n\n') : fallback;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const candidate = obj.text ?? obj.description ?? obj.title ?? obj.name ?? obj.value ?? obj.summary;
    if (candidate !== undefined) return coerceStep1Text(candidate, fallback);
    const entries = Object.values(obj).map((v) => coerceStep1Text(v, '')).filter(Boolean);
    return entries.length > 0 ? entries.join('\n') : fallback;
  }
  return fallback;
}

export function normalizeStep1Department(rawDept?: unknown, fallback = 'Отдел продаж'): string {
  const text = coerceStep1Text(rawDept, '').replace(/\s*\n+\s*/g, ' ').trim();
  if (!text) return fallback;
  const lower = text.toLowerCase().replace(/^сall/i, 'call');
  const exact = DEPARTMENTS.find((d) => d.value.toLowerCase().replace(/^сall/i, 'call') === lower);
  if (exact) return exact.value;
  if (lower.includes('найм') || lower.includes('hr') || lower.includes('рекрут') || lower.includes('кадр')) return 'Отдел найма';
  if (lower.includes('call') || lower.includes('колл') || lower.includes('звон')) return 'Call-центр';
  if (lower.includes('разработ') || /\bit\b/.test(lower) || lower.includes('програм')) return 'Отдел разработки';
  if (lower.includes('маркетинг') || lower.includes('реклам') || lower.includes('таргет')) return 'Отдел маркетинга';
  if (lower.includes('копирайт') || lower.includes('контент') || lower.includes('стать')) return 'Копирайтинг';
  if (lower.includes('делопроизвод') || lower.includes('документ') || lower.includes('архив')) return 'Делопроизводство';
  if (lower.includes('юрид') || lower.includes('прав')) return 'Юридический отдел';
  if (lower.includes('продаж') || lower.includes('лид') || lower.includes('crm')) return 'Отдел продаж';
  return fallback;
}

export function normalizeStep1ContactType(rawType: unknown, contactValue?: string, fallback = 'Telegram'): string {
  const text = coerceStep1Text(rawType, '').replace(/\s*\n+\s*/g, ' ').toLowerCase();
  const cv = (contactValue || '').trim();
  const combined = `${text} ${cv.toLowerCase()}`;
  if (combined.includes('whatsapp') || combined.includes('ватсап') || combined.includes('вотсап')) return 'WhatsApp';
  if (combined.includes('telegram') || combined.includes('телеграм') || combined.includes('тг') || cv.startsWith('@')) return 'Telegram';
  if (combined.includes('email') || combined.includes('почт') || /@[^@\s]+\.[^@\s]+/.test(cv)) return 'Email';
  if (combined.includes('max') || combined.includes('макс')) return 'MAX';
  if (combined.includes('сетка') || combined.includes('setka')) return 'Сетка';
  if (combined.includes('вконтакте') || combined.includes('vk.com') || /\bvk\b/.test(combined)) return 'ВКонтакте';
  if (combined.includes('телефон') || combined.includes('звон') || combined.includes('phone') || /\+?\d[\d\s()-]{6,}/.test(cv)) return 'Телефон';
  return fallback || 'Telegram';
}

export function normalizeStep1City(
  rawCity: unknown,
  cities: Array<{ name: string; avg_salary: number | null }>,
  fallbackCity = 'Москва'
): { name: string; avgSalary: number | null } {
  const raw = coerceStep1Text(rawCity, '').replace(/\s*\n+\s*/g, ' ').replace(/^г\.?\s+/i, '').trim();
  const target = raw && !['не указан', 'не указано', 'нет'].includes(raw.toLowerCase()) ? raw : fallbackCity;
  const lower = target.toLowerCase();

  const exactWithSalary = cities.find(
    (c) => c.name.toLowerCase() === lower && typeof c.avg_salary === 'number' && c.avg_salary > 0
  );
  if (exactWithSalary) return { name: exactWithSalary.name, avgSalary: exactWithSalary.avg_salary };

  const exactAny = cities.find((c) => c.name.toLowerCase() === lower);
  if (exactAny) return { name: exactAny.name, avgSalary: exactAny.avg_salary ?? null };

  const stemmed = lower.replace(/[аеиоуыь]$/, '');
  if (stemmed.length >= 4) {
    const stemWithSalary = cities.find((c) => {
      const n = c.name.toLowerCase();
      return (n === stemmed || (n.startsWith(stemmed) && Math.abs(n.length - lower.length) <= 2)) && typeof c.avg_salary === 'number' && c.avg_salary > 0;
    });
    if (stemWithSalary) return { name: stemWithSalary.name, avgSalary: stemWithSalary.avg_salary };
  }

  const formatted = !/[A-ZА-ЯЁ]/.test(target)
    ? target.charAt(0).toUpperCase() + target.slice(1)
    : target;
  return { name: formatted, avgSalary: null };
}

export function getDepartmentCoeff(deptValue: string): number {
  const canonical = normalizeStep1Department(deptValue);
  const dept = DEPARTMENTS.find((d) => d.value === canonical);
  return dept?.coeff ?? 1.0;
}

export function initialSharedTzFromStorage(): string {
  if (typeof window === 'undefined') return '';
  return (
    sessionStorage.getItem('sav-calculator-tz') ||
    localStorage.getItem('sav_calculator_tz') ||
    sessionStorage.getItem('sav-calculator-dictation') ||
    sessionStorage.getItem('sav-business-description') ||
    ''
  );
}

export function loadInitialStep1Data(): {
  formData: Step1FormData;
  uploadedFile: UploadedStep1File | null;
  tzViewMode: 'edit' | 'markdown';
  initialVoiceText: string;
} {
  const defaultForm: Step1FormData = {
    fullName: '',
    company: '',
    product: '',
    city: '',
    contactType: 'Telegram',
    contactValue: '',
    comment: '',
    avgSalary: null,
    employeeCount: '2',
    averageSalary: '65000',
    department: 'Отдел продаж',
    maintenance: 'Да',
    functionality: DEFAULT_STEP1_FUNCTIONALITY,
    uploadedDocUrl: '',
    uploadedDocName: '',
    promoCode: ''
  };

  if (typeof window === 'undefined') {
    return { formData: defaultForm, uploadedFile: null, tzViewMode: 'edit', initialVoiceText: '' };
  }

  let parsed: any = null;
  const savedRaw =
    sessionStorage.getItem('sav-calculator-data') ||
    localStorage.getItem('sav_calculator_data') ||
    localStorage.getItem('sav-calculator-data');
  if (savedRaw) {
    try {
      parsed = JSON.parse(savedRaw);
    } catch {}
  }

  if (!parsed) {
    try {
      const activeId = getActiveCalculationId();
      const calcs = loadSavedCalculations();
      const activeCalc = (activeId && calcs.find((c) => c.id === activeId)) || calcs[0];
      if (activeCalc?.data) parsed = activeCalc.data;
    } catch {}
  }

  const storedCompany =
    sessionStorage.getItem('sav-company-name') ||
    sessionStorage.getItem('sav-project-name') ||
    localStorage.getItem('sav_company_name') ||
    localStorage.getItem('sav_project_name') ||
    '';

  const storedComment =
    sessionStorage.getItem('sav-calculator-comment') ||
    localStorage.getItem('sav_calculator_comment') ||
    '';

  const passedTz = initialSharedTzFromStorage();
  const tzUpdatedAt = Number(localStorage.getItem('sav_calculator_tz_updated_at') || 0);
  const dataUpdatedAt = Number(localStorage.getItem('sav_calculator_data_updated_at') || 0);

  let resolvedFunc = DEFAULT_STEP1_FUNCTIONALITY;
  if (parsed && typeof parsed.functionality === 'string') {
    const savedFunc = parsed.functionality;
    if (tzUpdatedAt > dataUpdatedAt && passedTz.trim().length > 0) {
      resolvedFunc = passedTz;
    } else if (
      (!savedFunc.trim() || savedFunc.trim() === DEFAULT_STEP1_FUNCTIONALITY) &&
      passedTz.trim().length > 0 &&
      passedTz.trim() !== DEFAULT_STEP1_FUNCTIONALITY
    ) {
      resolvedFunc = passedTz;
    } else {
      resolvedFunc = savedFunc;
    }
  } else if (passedTz.trim().length > 0) {
    resolvedFunc = passedTz;
  }

  const resolvedProduct =
    (parsed?.product && String(parsed.product).trim()) ||
    (resolvedFunc && resolvedFunc !== DEFAULT_STEP1_FUNCTIONALITY ? resolvedFunc : '');

  const formData: Step1FormData = {
    ...defaultForm,
    ...(parsed || {}),
    fullName: coerceStep1Text(parsed?.fullName, defaultForm.fullName),
    company: coerceStep1Text(parsed?.company, '') || storedCompany || defaultForm.company,
    product: resolvedProduct,
    city: coerceStep1Text(parsed?.city, defaultForm.city),
    contactType: coerceStep1Text(parsed?.contactType, defaultForm.contactType),
    contactValue: coerceStep1Text(parsed?.contactValue, defaultForm.contactValue),
    comment: coerceStep1Text(parsed?.comment, '') || storedComment || defaultForm.comment,
    avgSalary: typeof parsed?.avgSalary === 'number' ? parsed.avgSalary : null,
    employeeCount: String(parsed?.employeeCount || defaultForm.employeeCount),
    averageSalary: String(parsed?.averageSalary || parsed?.salary || defaultForm.averageSalary),
    department: normalizeStep1Department(parsed?.department, defaultForm.department),
    maintenance: coerceStep1Text(parsed?.maintenance, defaultForm.maintenance),
    functionality: resolvedFunc,
    uploadedDocUrl: coerceStep1Text(parsed?.uploadedDocUrl, ''),
    uploadedDocName: coerceStep1Text(parsed?.uploadedDocName, ''),
    promoCode: coerceStep1Text(parsed?.promoCode, '')
  };

  const uploadedFile: UploadedStep1File | null = formData.uploadedDocUrl
    ? {
        name: formData.uploadedDocName || 'Прикрепленный документ ТЗ',
        url: formData.uploadedDocUrl
      }
    : null;

  const savedMode =
    sessionStorage.getItem('sav-calculator-tz-mode') ||
    localStorage.getItem('sav_calculator_tz_mode');
  const looksLikeMarkdown =
    resolvedFunc.includes('## ') || resolvedFunc.includes('### ') || /^#\s+/m.test(resolvedFunc);
  const tzViewMode: 'edit' | 'markdown' =
    savedMode === 'markdown' || savedMode === 'edit'
      ? savedMode
      : looksLikeMarkdown
        ? 'markdown'
        : 'edit';

  const initialVoiceText =
    passedTz || (resolvedFunc && resolvedFunc !== DEFAULT_STEP1_FUNCTIONALITY ? resolvedFunc : '');

  return { formData, uploadedFile, tzViewMode, initialVoiceText };
}

export function persistStep1State(
  formData: Step1FormData,
  tzViewMode?: 'edit' | 'markdown',
  syncTabs = true
): void {
  if (typeof window === 'undefined') return;
  try {
    const rawExisting =
      sessionStorage.getItem('sav-calculator-data') ||
      localStorage.getItem('sav_calculator_data') ||
      localStorage.getItem('sav-calculator-data');
    const existing = rawExisting ? JSON.parse(rawExisting) : {};
    const merged = {
      ...existing,
      ...formData
    };
    const serialized = JSON.stringify(merged);
    sessionStorage.setItem('sav-calculator-data', serialized);
    localStorage.setItem('sav_calculator_data', serialized);
    localStorage.setItem('sav-calculator-data', serialized);
    localStorage.setItem('sav_calculator_data_updated_at', String(Date.now()));

    const funcVal = typeof formData.functionality === 'string' ? formData.functionality : '';
    sessionStorage.setItem('sav-calculator-tz', funcVal);
    sessionStorage.setItem('sav-calculator-dictation', funcVal);
    localStorage.setItem('sav_calculator_tz', funcVal);
    if (funcVal.trim()) {
      sessionStorage.setItem('sav-business-description', funcVal);
    } else {
      sessionStorage.removeItem('sav-business-description');
    }

    if (formData.comment) {
      sessionStorage.setItem('sav-calculator-comment', formData.comment);
      localStorage.setItem('sav_calculator_comment', formData.comment);
    } else {
      sessionStorage.removeItem('sav-calculator-comment');
      localStorage.removeItem('sav_calculator_comment');
    }

    if (formData.company) {
      sessionStorage.setItem('sav-company-name', formData.company);
      localStorage.setItem('sav_company_name', formData.company);
    }

    if (tzViewMode) {
      sessionStorage.setItem('sav-calculator-tz-mode', tzViewMode);
      localStorage.setItem('sav_calculator_tz_mode', tzViewMode);
    }

    if (syncTabs) {
      persistCurrentCalculation(merged, existing.step || 'step1');
    }
  } catch {}
}
