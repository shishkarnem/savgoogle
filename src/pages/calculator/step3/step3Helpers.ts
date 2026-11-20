export const DEPARTMENT_LABELS: Record<string, string> = {
  sales: 'Отдел продаж',
  hr: 'Отдел найма',
  callcenter: 'Call-центр',
  dev: 'Отдел разработки',
  marketing: 'Отдел маркетинга',
  copywriting: 'Копирайтинг',
  docs: 'Делопроизводство',
  legal: 'Юридический отдел'
};

export const DEPARTMENT_COEFFICIENTS: Record<string, number> = {
  'Отдел разработки': 1.45,
  'Отдел маркетинга': 1.10,
  'Юридический отдел': 1.05,
  'Отдел продаж': 1.00,
  'Отдел найма': 0.95,
  'Копирайтинг': 0.85,
  'Сall-центр': 0.80,
  'Call-центр': 0.80,
  'Делопроизводство': 0.70,
};

export const FORM_URL = 'https://docs.google.com/forms/d/13OVMyrJAhOJiaeoa_UB1VV_htOgaj-DlnCRUb3K-h8M/edit';
export const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxnQHoV6xKTbWyA1uA329B4YtX_X1OXpOUxLFdaaOoeZHHsnvy_-PDONkZNMo7KVgGs/exec';

export interface FormDataState {
  fullName: string;
  company: string;
  product: string;
  city: string;
  avgSalary: number | null;
  employeeCount: string;
  averageSalary: string;
  department: string;
  functionality: string;
  maintenance: string;
  contactType: string;
  contactValue: string;
  selectedExpertId?: string;
  selectedExpert?: string;
  promoCode?: string;
  tzText?: string;
  tzFunctions?: string[];
  imageUrl?: string;
  uploadedDocUrl?: string;
  uploadedDocName?: string;
  pdfUrl?: string;
  pdfId?: string;
  directCloudUrl?: string;
  pdfFilename?: string;
  pdfSignature?: string;
}

export const pageVariants = {
  initial: { opacity: 0, y: 15, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -10, filter: 'blur(4px)' },
};

export const getDeptFallbackFunctions = (dept: string): string[] => {
  const map: Record<string, string[]> = {
    'Отдел продаж': [
      'Автономная квалификация входящих лидов и выявление потребностей 24/7',
      'Интерактивный расчет сметы и формирование коммерческих предложений',
      'Автоматический дожим клиентов, отработка типовых возражений и выставление счетов',
      'Синхронизация сделок с CRM-системой (AmoCRM/Битрикс24) и ведение истории контактов',
      'Контроль повторных продаж и сбор обратной связи от постоянных клиентов',
      'Формирование аналитических отчетов по конверсии и выручке для руководства'
    ],
    'Отдел найма': [
      'Первичный автоматический скрининг входящих резюме и откликов соискателей',
      'Интерактивное собеседование в чате и проверка профессиональных навыков',
      'Автоматическая выдача и проверка тестовых заданий кандидатов',
      'Онбординг новых сотрудников и ответы по регламентам компании',
      'Сбор пакета документов и передача профилей финалистов руководителю',
      'Ведение базы кадрового резерва и повторный контакт с соискателями'
    ],
    'Сall-центр': [
      'Круглосуточный прием и обработка входящих текстовых и голосовых обращений',
      'Маршрутизация нестандартных вопросов на дежурного оператора',
      'Запись клиентов на консультации и подтверждение визитов в календаре',
      'Информирование о статусе заказов, доставки и готовности документов',
      'Сбор NPS и контроль удовлетворенности качеством сервиса',
      'Автоматизированная рассылка сервисных напоминаний и триггерных сообщений'
    ],
    'Call-центр': [
      'Круглосуточный прием и обработка входящих текстовых и голосовых обращений',
      'Маршрутизация нестандартных вопросов на дежурного оператора',
      'Запись клиентов на консультации и подтверждение визитов в календаре',
      'Информирование о статусе заказов, доставки и готовности документов',
      'Сбор NPS и контроль удовлетворенности качеством сервиса',
      'Автоматизированная рассылка сервисных напоминаний и триггерных сообщений'
    ],
    'Отдел маркетинга': [
      'Генерация продающих офферов, креативов и рекламных текстов под целевую аудиторию',
      'Сквозной анализ эффективности каналов трафика и конверсий',
      'Сегментация клиентской базы и запуск персонализированных триггерных рассылок',
      'A/B тестирование лид-магнитов и посадочных страниц',
      'Мониторинг цен и предложений прямых конкурентов в нише',
      'Автоматизированное ведение контент-плана и публикация материалов'
    ],
    'Отдел разработки': [
      'Автоматическая генерация и проверка серверного кода и SQL-запросов',
      'Развертывание и мониторинг баз данных React + BD ProTalk (PostgreSQL)',
      'Интеграция сторонних API сервисов, платежных шлюзов и Telegram Bot API',
      'Мониторинг серверных логов и диагностика системных процессов 24/7',
      'Автоматическое тестирование пользовательских сценариев',
      'Формирование технической документации и архитектурных спецификаций'
    ],
    'Делопроизводство': [
      'Автоматическое формирование типовых договоров, счетов и актов',
      'Распознавание реквизитов и проверка корректности входящих документов',
      'Регистрация входящей и исходящей корреспонденции в базе BD ProTalk',
      'Контроль сроков действия договоров и оплат',
      'Подготовка архивов документов по запросу бухгалтерии',
      'Отправка документов клиентам по Telegram и E-mail'
    ],
    'Юридический отдел': [
      'Экспресс-аудит договоров на скрытые юридические и финансовые риски',
      'Сверка условий контрактов с правовыми базами и регламентами',
      'Автоматизированная подготовка типовых претензий и допсоглашений',
      'Консультирование клиентов и менеджеров по правовым вопросам',
      'Мониторинг изменений законодательства в сфере деятельности компании',
      'Ведение реестра доверенностей и юридически значимых действий'
    ],
    'Копирайтинг': [
      'Рерайт и уникализация текстов под тональность бренда',
      'Создание статей, кейсов и экспертных публикаций для блога',
      'Адаптация материалов для кросспостинга в Telegram и соцсети',
      'Написание цепочек прогревающих писем для e-mail маркетинга',
      'SEO-оптимизация описаний карточек товаров и услуг',
      'Корректура и стилистическая вычитка корпоративных текстов'
    ]
  };
  return map[dept] || map['Отдел продаж'];
};

export function loadInitialStep3Data(cleanTzTextWithoutPageBreaks: (t: string) => string): FormDataState {
  const defaults: FormDataState = {
    fullName: '',
    company: '',
    product: '',
    city: 'Москва',
    avgSalary: null,
    employeeCount: '2',
    averageSalary: '75000',
    department: 'Отдел продаж',
    functionality: '',
    maintenance: 'Да',
    contactType: 'Telegram',
    contactValue: '',
    selectedExpertId: '',
    selectedExpert: 'Алексей Шишканов (Dr.White)',
    promoCode: '',
    tzText: '',
    tzFunctions: [],
    imageUrl: '',
    uploadedDocUrl: '',
    uploadedDocName: '',
  };

  if (typeof window === 'undefined') return defaults;

  try {
    const raw =
      sessionStorage.getItem('sav-calculator-data') ||
      localStorage.getItem('sav_calculator_data') ||
      localStorage.getItem('sav-calculator-data');
    const parsed = raw ? JSON.parse(raw) : {};

    const company =
      parsed.company ||
      parsed.companyName ||
      parsed.project ||
      sessionStorage.getItem('sav-company-name') ||
      sessionStorage.getItem('sav-project-name') ||
      localStorage.getItem('sav_company_name') ||
      localStorage.getItem('sav_project_name') ||
      '';

    const tzOrFunc = cleanTzTextWithoutPageBreaks(
      parsed.functionality ||
        parsed.technicalAssignment ||
        parsed.tzText ||
        sessionStorage.getItem('sav-calculator-tz') ||
        sessionStorage.getItem('sav-calculator-dictation') ||
        sessionStorage.getItem('sav-business-description') ||
        ''
    );

    const contactValue =
      parsed.contactValue ||
      parsed.phone ||
      parsed.contact ||
      sessionStorage.getItem('sav-user-phone') ||
      localStorage.getItem('sav_contact_value') ||
      localStorage.getItem('sav_user_phone') ||
      '';
    const contactType = parsed.contactType || (contactValue.startsWith('@') ? 'Telegram' : 'Телефон');

    const fullName =
      parsed.fullName ||
      parsed.clientName ||
      parsed.full_name ||
      sessionStorage.getItem('sav-user-name') ||
      localStorage.getItem('sav_user_name') ||
      '';

    const product = parsed.product || '';
    const departmentRaw = parsed.department || defaults.department;
    const department = DEPARTMENT_LABELS[departmentRaw] || departmentRaw || defaults.department;

    return {
      ...defaults,
      ...parsed,
      fullName: fullName || defaults.fullName,
      company: company || defaults.company,
      product: product || defaults.product,
      functionality: tzOrFunc || defaults.functionality,
      department,
      employeeCount: String(parsed.employeeCount || defaults.employeeCount),
      averageSalary: String(parsed.averageSalary || parsed.salary || defaults.averageSalary),
      city: parsed.city || defaults.city,
      maintenance: parsed.maintenance || parsed.service || defaults.maintenance,
      contactType,
      contactValue,
      promoCode: parsed.promoCode || parsed.promo || '',
      selectedExpertId: parsed.selectedExpertId || defaults.selectedExpertId,
      selectedExpert: parsed.selectedExpert || defaults.selectedExpert,
      tzText: cleanTzTextWithoutPageBreaks(parsed.tzText || ''),
      tzFunctions: Array.isArray(parsed.tzFunctions) ? parsed.tzFunctions : [],
      imageUrl: parsed.imageUrl || '',
      uploadedDocUrl: parsed.uploadedDocUrl || '',
      uploadedDocName: parsed.uploadedDocName || '',
    };
  } catch (e) {
    console.warn('[loadInitialStep3Data] Error:', e);
  }
  return defaults;
}

export function calculateStep3Roi(formData: FormDataState) {
  const employees = Math.max(1, parseInt(formData.employeeCount) || 1);
  const salary = parseInt(String(formData.averageSalary).replace(/\s+/g, '')) || 75000;
  const currentMonthlyFot = employees * salary;
  const currentAnnualFot = currentMonthlyFot * 12;

  const baseDevCost = employees * salary;
  const hasPromo = Boolean(formData.promoCode && formData.promoCode.trim().length > 0);
  const promoDiscount = hasPromo ? Math.round(baseDevCost * 0.05) : 0;
  const finalBotCost = baseDevCost - promoDiscount;

  const isMaintenanceActive =
    formData.maintenance === 'Да' || formData.maintenance === '10%' || formData.maintenance === 'true';
  const monthlyMaintenanceCost = isMaintenanceActive ? Math.round(baseDevCost * 0.1) : 0;
  const annualMaintenanceCost = monthlyMaintenanceCost * 12;

  const integrationServiceMonthly = 2900;
  const tokensPerAiMonthly = Math.round(salary * 0.15);
  const replacedStaffCount = Math.max(1, employees - 1);
  const monthlyTokensTotal = tokensPerAiMonthly * replacedStaffCount;
  const monthlySoftCost = integrationServiceMonthly + monthlyTokensTotal;
  const annualSoftCost = monthlySoftCost * 12;

  const monthlyHumanSupport = salary;
  const annualHumanSupport = monthlyHumanSupport * 12;

  const monthlyGrossSavings = replacedStaffCount * salary;
  const monthlyOngoingExpenses = monthlyMaintenanceCost + monthlySoftCost;
  const monthlyNetBenefit = Math.max(1000, monthlyGrossSavings - monthlyOngoingExpenses);
  const paybackMonths = +(finalBotCost / monthlyNetBenefit).toFixed(1);
  const paybackDays = Math.max(14, Math.round(paybackMonths * 30));

  const firstYearTotalExpenses = finalBotCost + annualMaintenanceCost + annualSoftCost + annualHumanSupport;
  const annualSavingsYear1 = Math.max(0, currentAnnualFot - firstYearTotalExpenses);
  const subsequentYearTotalExpenses = annualMaintenanceCost + annualSoftCost + annualHumanSupport;
  const annualSavingsSubsequent = Math.max(0, currentAnnualFot - subsequentYearTotalExpenses);

  return {
    employees,
    salary,
    currentMonthlyFot,
    currentAnnualFot,
    baseDevCost,
    hasPromo,
    promoDiscount,
    finalBotCost,
    isMaintenanceActive,
    monthlyMaintenanceCost,
    annualMaintenanceCost,
    integrationServiceMonthly,
    monthlyTokensTotal,
    monthlySoftCost,
    annualSoftCost,
    monthlyHumanSupport,
    monthlyNetBenefit,
    paybackMonths,
    paybackDays,
    annualSavingsYear1,
    annualSavingsSubsequent,
    annualSavings: annualSavingsYear1
  };
}

export function buildCalculatorPdfSignature(
  formData: FormDataState,
  roi: { employees: number; finalBotCost: number; annualSavings: number; paybackDays: number }
): string {
  const fnsKey = Array.isArray(formData.tzFunctions) ? formData.tzFunctions.join(';;') : '';
  const tzKey = String(formData.tzText || '').trim();
  return [
    formData.company || '',
    formData.department || '',
    formData.product || '',
    formData.city || '',
    roi.employees,
    roi.finalBotCost,
    roi.annualSavings,
    roi.paybackDays,
    formData.selectedExpert || '',
    formData.promoCode || '',
    formData.contactValue || '',
    formData.maintenance || '',
    formData.imageUrl || '',
    `${tzKey.length}:${tzKey.slice(0, 120)}:${tzKey.slice(-80)}`,
    fnsKey
  ].join('|');
}
