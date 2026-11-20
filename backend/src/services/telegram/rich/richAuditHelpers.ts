export interface CalculatorRoiSummary {
  employees: number;
  salary: number;
  currentMonthlyFot: number;
  currentAnnualFot: number;
  baseDevCost: number;
  hasPromo: boolean;
  promoDiscount: number;
  finalBotCost: number;
  isMaintenanceActive: boolean;
  monthlyMaintenanceCost: number;
  integrationServiceMonthly: number;
  tokensPerAiMonthly: number;
  replacedStaffCount: number;
  monthlyTokensTotal: number;
  monthlySoftCost: number;
  monthlyNetBenefit: number;
  paybackMonths: number;
  paybackDays: number;
  annualSavings: number;
  annualSavingsSubsequent: number;
}

const fmtRub = (n: number): string => `${Math.round(Number(n) || 0).toLocaleString('ru-RU')} ₽`;

export function computeCalculatorRoiSummary(calcData: any, promoCode?: string): CalculatorRoiSummary {
  const employees = Math.max(1, parseInt(String(calcData?.employeeCount || 1), 10) || 1);
  const salaryRaw = String(calcData?.averageSalary ?? calcData?.salary ?? 75000).replace(/\s+/g, '');
  const salary = Math.max(10000, parseInt(salaryRaw, 10) || 75000);

  const currentMonthlyFot = Number(calcData?.currentMonthlyFot) || employees * salary;
  const currentAnnualFot = Number(calcData?.currentAnnualFot) || currentMonthlyFot * 12;

  const baseDevCost = Number(calcData?.baseDevCost) || employees * salary;
  const hasPromo = Boolean(promoCode && promoCode.trim().length > 0);
  const promoDiscount =
    calcData?.promoDiscount !== undefined
      ? Number(calcData.promoDiscount) || 0
      : hasPromo
        ? Math.round(baseDevCost * 0.05)
        : 0;
  const finalBotCost =
    Number(calcData?.finalBotCost || calcData?.priceFinal || calcData?.monthlyCost) ||
    Math.max(0, baseDevCost - promoDiscount);

  const maintStr = String(calcData?.maintenance || 'Да').trim().toLowerCase();
  const isMaintenanceActive =
    maintStr === 'да' || maintStr === '10%' || maintStr === 'true' || maintStr.startsWith('да');
  const monthlyMaintenanceCost =
    calcData?.monthlyMaintenanceCost !== undefined
      ? Number(calcData.monthlyMaintenanceCost) || 0
      : isMaintenanceActive
        ? Math.round(baseDevCost * 0.1)
        : 0;

  const integrationServiceMonthly = 2900;
  const tokensPerAiMonthly = Math.round(salary * 0.15);
  const replacedStaffCount = Math.max(1, employees - 1);
  const monthlyTokensTotal =
    calcData?.monthlyTokensTotal !== undefined
      ? Number(calcData.monthlyTokensTotal) || 0
      : tokensPerAiMonthly * replacedStaffCount;
  const monthlySoftCost =
    calcData?.monthlySoftCost !== undefined
      ? Number(calcData.monthlySoftCost) || 0
      : integrationServiceMonthly + monthlyTokensTotal;

  const monthlyNetBenefit =
    Number(calcData?.monthlyNetBenefit) ||
    Math.max(1000, replacedStaffCount * salary - monthlyMaintenanceCost - monthlySoftCost);
  const paybackMonths =
    Number(calcData?.paybackMonths) || (monthlyNetBenefit > 0 ? +(finalBotCost / monthlyNetBenefit).toFixed(1) : 1);
  const paybackDays =
    Number(calcData?.paybackDays) || Math.max(14, Math.round(paybackMonths * 30));

  const firstYearExpenses = finalBotCost + monthlyMaintenanceCost * 12 + monthlySoftCost * 12 + salary * 12;
  const annualSavings =
    calcData?.annualSavings !== undefined && Number(calcData.annualSavings) > 0
      ? Number(calcData.annualSavings)
      : Math.max(0, currentAnnualFot - firstYearExpenses);

  const subsequentExpenses = monthlyMaintenanceCost * 12 + monthlySoftCost * 12 + salary * 12;
  const annualSavingsSubsequent = Math.max(0, currentAnnualFot - subsequentExpenses);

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
    integrationServiceMonthly,
    tokensPerAiMonthly,
    replacedStaffCount,
    monthlyTokensTotal,
    monthlySoftCost,
    monthlyNetBenefit,
    paybackMonths,
    paybackDays,
    annualSavings,
    annualSavingsSubsequent
  };
}

export function extractTzModules(
  rawTz: string,
  explicitFns?: any[],
  fallbackProduct?: string,
  fallbackDept?: string
): string[] {
  if (Array.isArray(explicitFns) && explicitFns.length > 0) {
    const cleaned = explicitFns
      .map((f) => String(f || '').trim())
      .filter((f) => f.length > 2);
    if (cleaned.length > 0) return cleaned;
  }

  if (rawTz && rawTz.trim()) {
    const lines = rawTz.replace(/\r\n/g, '\n').split('\n');
    const extracted: string[] = [];
    for (const rawLine of lines) {
      const t = rawLine.trim();
      const modMatch = t.match(/^(?:[-*•]\s*|\d+[\.\)]\s*)(?:\*\*?)?Модуль\s*\d*[^:]*:\*?\*?\s*(.+)$/i);
      if (modMatch && modMatch[1]) {
        extracted.push(modMatch[1].replace(/\*\*/g, '').trim());
        continue;
      }
      if (/^[-*•]\s+\*\*(?:Функция|Модуль|Этап|Интеграция)/i.test(t)) {
        extracted.push(t.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '').trim());
      }
    }
    if (extracted.length >= 2) return extracted.slice(0, 12);
  }

  const scope = [fallbackDept, fallbackProduct].filter(Boolean).join(' — ') || 'бизнес-процессов компании';
  return [
    `Автономный ИИ-ассистент 24/7 для направления «${scope}»: приём обращений и квалификация заявок`,
    'Интеграция с CRM (amoCRM / Битрикс24), Telegram Bot API и корпоративной базой знаний',
    'Автоматическая генерация коммерческих предложений PDF и смет в PostgreSQL BD ProTalk',
    'Сквозная аналитика эффективности, фиксация событий и мгновенные отчёты руководству'
  ];
}

export function buildPdfStructuredDetails(params: {
  isCalculator: boolean;
  calcData?: any;
  roi?: CalculatorRoiSummary | null;
  productTitle: string;
  realTariffTitle?: string;
  price: number;
  paymentType?: string;
  discountPercent?: number;
  nicheText?: string;
  clientName: string;
  company: string;
  channel: string;
  phoneOrContact: string;
  expertName: string;
  promo?: string;
  features: string[];
}): {
  metaRows: Array<[string, string]>;
  kpiBoxes: Array<{ label: string; value: string; accent?: boolean }>;
  calculationRows: Array<{ label: string; value: string; accent?: boolean }>;
} {
  const {
    isCalculator, calcData, roi, productTitle, realTariffTitle,
    price, paymentType, discountPercent, nicheText,
    clientName, company, channel, phoneOrContact, expertName, promo, features
  } = params;

  const metaRows: Array<[string, string]> = [
    ['Клиент', clientName],
    ['Компания', company],
    ['Продукт / Решение', String(calcData?.product || productTitle || realTariffTitle || 'ИИ-Решение SAV AI')],
    ...(isCalculator && calcData?.department ? [['Подразделение', String(calcData.department)] as [string, string]] : []),
    ...(!isCalculator && nicheText ? [['Сфера / Ниша', nicheText] as [string, string]] : []),
    ...(calcData?.city ? [['Город', String(calcData.city)] as [string, string]] : []),
    ['Канал / Контакт', `${channel}: ${phoneOrContact}`],
    ['Эксперт', expertName || 'Назначается'],
    ['Промокод', promo ? `${promo} (-5%)` : '—']
  ];

  if (isCalculator && roi) {
    const kpiBoxes: Array<{ label: string; value: string; accent?: boolean }> = [
      { label: 'Стоимость внедрения', value: fmtRub(roi.finalBotCost), accent: true },
      { label: 'Годовая экономия (1-й год)', value: `${fmtRub(roi.annualSavings)}/год`, accent: true },
      { label: 'Срок окупаемости', value: `~${roi.paybackDays} дн. (${roi.paybackMonths} мес.)` },
      { label: 'Заменяемый штат', value: `${roi.employees} чел. (ЗП ${fmtRub(roi.salary)})` }
    ];

    const calculationRows: Array<{ label: string; value: string; accent?: boolean }> = [
      { label: 'Базовая стоимость разработки', value: fmtRub(roi.baseDevCost) },
      {
        label: 'Скидка по промокоду',
        value: roi.promoDiscount > 0 ? `-${fmtRub(roi.promoDiscount)} (5%)` : '0 ₽ (не применён)'
      },
      { label: 'Итого к оплате за запуск', value: fmtRub(roi.finalBotCost), accent: true },
      {
        label: 'Текущий ФОТ отдела (мес. / год)',
        value: `${fmtRub(roi.currentMonthlyFot)}/мес • ${fmtRub(roi.currentAnnualFot)}/год`
      },
      {
        label: 'Серверное обслуживание SLA',
        value: roi.isMaintenanceActive ? `${fmtRub(roi.monthlyMaintenanceCost)}/мес (10%)` : 'Отключено (0 ₽)'
      },
      {
        label: 'Токены ИИ и сервис интеграций',
        value: `${fmtRub(roi.monthlySoftCost)}/мес (${fmtRub(roi.monthlyTokensTotal)} + 2 900 ₽)`
      },
      { label: 'Чистая выгода в месяц', value: `+${fmtRub(roi.monthlyNetBenefit)}/мес`, accent: true },
      { label: 'Экономия со 2-го года (год)', value: `${fmtRub(roi.annualSavingsSubsequent)}/год`, accent: true }
    ];

    return { metaRows, kpiBoxes, calculationRows };
  }

  const payLabel = paymentType === 'onetime' ? 'Единоразово под ключ' : 'Ежемесячная подписка';
  const kpiBoxes: Array<{ label: string; value: string; accent?: boolean }> = [
    {
      label: 'Стоимость решения',
      value: price > 0 ? fmtRub(price) : 'По согласованию ТЗ',
      accent: true
    },
    {
      label: 'Формат и тариф',
      value: realTariffTitle ? `${realTariffTitle} • ${payLabel}` : payLabel,
      accent: true
    },
    { label: 'Срок запуска', value: '5–10 рабочих дней' },
    { label: 'Модулей в спецификации', value: `${features.length} ключевых функций` }
  ];

  const calculationRows: Array<{ label: string; value: string; accent?: boolean }> = [
    { label: 'Решение / Тариф', value: realTariffTitle || productTitle || 'ИИ-Продавец SAV AI', accent: true },
    { label: 'Модель оплаты', value: payLabel },
    { label: 'Итоговая стоимость', value: price > 0 ? fmtRub(price) : 'Индивидуальная оценка', accent: true },
    {
      label: 'Промокод / Скидка',
      value: discountPercent && discountPercent > 0 ? `Скидка ${discountPercent}%` : (promo ? `Промокод ${promo}` : 'Базовые условия')
    },
    { label: 'Отраслевой контур', value: nicheText || 'B2C / B2B автоматизация' },
    { label: 'Срок запуска под ключ', value: '5–10 рабочих дней • SLA 24/7' }
  ];

  return { metaRows, kpiBoxes, calculationRows };
}
