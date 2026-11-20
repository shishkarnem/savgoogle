import { DIRECT_ASSETS } from './fileStorage';
import {
  cropImageDataUrlToBox,
  getSavAiLogoDataUrl,
  preloadPdfImageAsDataUrl
} from './pdfLogoHelper';
import {
  PDF_CONTENT_MAX_HEIGHT,
  PdfPageShell,
  createLiquidGlassPdfPage,
  createPdfStagingContainer,
  escapePdfHtml,
  getPdfRivetsHtml,
  renderPagesToPdfOutput
} from './pdf/pdfTheme';
import { appendPaginatedTzToPages } from './pdf/pdfTzPaginator';

export interface EstimatePdfData {
  company: string;
  department: string;
  employeeCount: number;
  averageSalary: number;
  currentAnnualFot: number;
  finalBotCost: number;
  annualSavings: number;
  paybackDays: number;
  selectedExpert: string;
  promoCode?: string;
  tzFunctions: string[];
  tzText: string;
  city?: string;
  imageUrl?: string;
  fullName?: string;
  contactValue?: string;
  contactType?: string;
  product?: string;
  maintenance?: string;
  uploadedDocName?: string;
}

const BACKGROUND_URL = DIRECT_ASSETS.STEAM_MOBILE_POSTER;
const FALLBACK_CONCEPT_URL = DIRECT_ASSETS.STEAM_CITY_POSTER;

export async function generateEstimatePdf(
  data: EstimatePdfData,
  onProgress?: (percent: number, stage: string) => void
): Promise<{
  blob: Blob;
  filename: string;
  downloadUrl: string;
  pdfBase64: string;
}> {
  const notify = (p: number, s: string) => onProgress?.(p, s);

  notify(5, 'Инициализация параметров сметы и расчетов...');
  const count = Math.max(1, data.employeeCount || 1);
  const salaryFormatted = (data.averageSalary || 0).toLocaleString('ru-RU');
  const fotFormatted = (data.currentAnnualFot || 0).toLocaleString('ru-RU');
  const costFormatted = (data.finalBotCost || 0).toLocaleString('ru-RU');
  const savingsFormatted = (data.annualSavings || 0).toLocaleString('ru-RU');
  const paybackFormatted = data.paybackDays ? `~${data.paybackDays} дн.` : '1–2 мес.';
  const dateFormatted = new Date().toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
  const docNumber = `SAV-AI-${Date.now().toString().slice(-6)}`;

  const companyDisplay = (data.company || '').trim() || 'Клиент';
  const departmentDisplay = (data.department || '').trim() || 'Отдел продаж';

  notify(15, 'Загрузка фирменного логотипа и визуального концепта...');
  const [logoDataUrl, bgDataUrl, rawConceptDataUrl] = await Promise.all([
    getSavAiLogoDataUrl(),
    preloadPdfImageAsDataUrl(BACKGROUND_URL),
    preloadPdfImageAsDataUrl(data.imageUrl || FALLBACK_CONCEPT_URL, FALLBACK_CONCEPT_URL)
  ]);

  const conceptCroppedUrl = await cropImageDataUrlToBox(rawConceptDataUrl, 694, 390, 2);

  notify(30, 'Подготовка структуры документа и модулей...');

  const rawFunctions =
    data.tzFunctions && data.tzFunctions.length > 0
      ? data.tzFunctions
      : Array.from({ length: count }).map(
          (_, i) => `Автономная роботизация задач сотрудника ${i + 1} подразделения «${departmentDisplay}»`
        );

  const cleanFunctions = rawFunctions.map((fn, idx) => {
    if (typeof fn !== 'string' || !fn.trim()) {
      return `Автономный модуль ${idx + 1}: выполнение обязанностей сотрудника подразделения «${departmentDisplay}»`;
    }
    return fn
      .trim()
      .replace(/^[-•*]\s*/, '')
      .replace(/^\d+[\.\)]\s*/, '')
      .replace(/[;,]+$/, '')
      .trim();
  });

  const stagingContainer = createPdfStagingContainer('sav-estimate-pdf-staging');
  const pages: HTMLElement[] = [];

  const createEstimatePage = (pageNumber: number, subtitleText?: string): PdfPageShell =>
    createLiquidGlassPdfPage({
      pageNumber,
      title: pageNumber === 1 ? 'SAV AI • Смета и коммерческое предложение' : 'SAV AI • Смета и техническое задание',
      subtitle:
        subtitleText ||
        (pageNumber === 1
          ? 'Автономное веб-приложение React 18 + BD ProTalk (PostgreSQL)'
          : `Заказчик: «${escapePdfHtml(companyDisplay)}» • ${escapePdfHtml(departmentDisplay)}`),
      rightTop: dateFormatted,
      rightBottom: docNumber,
      logoDataUrl,
      bgDataUrl
    });

  try {
    // ================= PAGE 1: COVER, 16:9 CONCEPT IMAGE & EXECUTIVE PASSPORT =================
    notify(40, 'Верстка титульного листа и паспорта проекта...');
    const p1 = createEstimatePage(1);
    stagingContainer.appendChild(p1.page);
    pages.push(p1.page);

    let contactLink = '';
    const rawContact = (data.contactValue || '').trim();
    if (rawContact) {
      if (rawContact.startsWith('@')) {
        contactLink = `https://t.me/${rawContact.replace(/^@+/, '')}`;
      } else if (rawContact.includes('@')) {
        contactLink = `mailto:${rawContact}`;
      } else {
        const digits = rawContact.replace(/\D/g, '');
        if (digits.length >= 10) {
          contactLink = `tel:+${digits}`;
        }
      }
    }

    const expertClean = (data.selectedExpert || 'Алексей Шишканов (Dr.White)').trim();
    const expertLink = 'https://t.me/shishkarnem';

    const conceptHtml = conceptCroppedUrl
      ? `
        <div style="position: relative; margin-bottom: 14px; border: 1.5px solid rgba(245, 158, 11, 0.45); border-radius: 12px; overflow: hidden; background: rgba(15, 15, 20, 0.9); box-shadow: 0 8px 28px rgba(0,0,0,0.5);">
          ${getPdfRivetsHtml()}
          <div style="padding: 8px 14px; background: rgba(245, 158, 11, 0.14); border-bottom: 1px solid rgba(245, 158, 11, 0.28); font-size: 14px; font-weight: 700; color: #fbbf24; display: flex; align-items: center; justify-content: space-between;">
            <span>Архитектурный концепт интерфейса (16:9)</span>
            <span style="font-size: 14px; color: #fde68a; font-family: monospace;">React 18 • BD ProTalk</span>
          </div>
          <div style="padding: 8px; background: #070709;">
            <img src="${conceptCroppedUrl}" style="width: 100%; height: 378px; object-fit: cover; display: block; border-radius: 8px;" alt="Концепт ИИ-приложения" />
          </div>
        </div>
      `
      : '';

    p1.contentInner.innerHTML = `
      <div style="margin-bottom: 12px; text-align: center;">
        <div style="font-size: 21px; font-weight: 900; color: #fbbf24; line-height: 1.25; margin-bottom: 4px;">
          Коммерческое предложение и смета на разработку ИИ-приложения
        </div>
        <div style="font-size: 15px; color: #e4e4e7;">
          Автоматизация подразделения «<strong style="color: #ffffff;">${escapePdfHtml(departmentDisplay)}</strong>» компании «<strong style="color: #ffffff;">${escapePdfHtml(companyDisplay)}</strong>»
        </div>
      </div>

      ${conceptHtml}

      <div style="position: relative; background: rgba(20, 20, 26, 0.9); border: 1.5px solid rgba(245, 158, 11, 0.45); border-radius: 12px; padding: 14px 18px; margin-bottom: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.4);">
        ${getPdfRivetsHtml()}
        <div style="font-size: 15px; font-weight: 800; color: #fbbf24; margin-bottom: 8px; border-bottom: 1px solid rgba(245, 158, 11, 0.25); padding-bottom: 5px; display: flex; align-items: center; justify-content: space-between;">
          <span>Исполнительный паспорт проекта</span>
          <span style="font-size: 14px; color: #fde68a; font-family: monospace;">Расчет подготовлен</span>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 20px; font-size: 14px; line-height: 1.4;">
          <div><strong style="color: #fbbf24;">Компания:</strong> <span style="color: #ffffff;">${escapePdfHtml(companyDisplay)}</span></div>
          <div><strong style="color: #fbbf24;">Подразделение:</strong> <span style="color: #ffffff;">${escapePdfHtml(departmentDisplay)}</span></div>
          ${data.product ? `<div><strong style="color: #fbbf24;">Продукт / услуга:</strong> <span style="color: #ffffff;">${escapePdfHtml(data.product)}</span></div>` : ''}
          <div><strong style="color: #fbbf24;">Город:</strong> <span style="color: #ffffff;">${escapePdfHtml(data.city || 'РФ')}</span></div>
          <div>
            <strong style="color: #fbbf24;">Эксперт-куратор:</strong>
            <a href="${expertLink}" style="color: #ffffff; text-decoration: underline; font-weight: 600;">${escapePdfHtml(expertClean)}</a>
          </div>
          ${data.fullName ? `<div><strong style="color: #fbbf24;">Контактное лицо:</strong> <span style="color: #ffffff;">${escapePdfHtml(data.fullName)}</span></div>` : ''}
          ${rawContact ? `
            <div>
              <strong style="color: #fbbf24;">Контакт (${escapePdfHtml(data.contactType || 'Telegram')}):</strong>
              ${contactLink ? `<a href="${contactLink}" style="color: #fde68a; text-decoration: underline; font-family: monospace;">${escapePdfHtml(rawContact)}</a>` : `<span style="color: #ffffff; font-family: monospace;">${escapePdfHtml(rawContact)}</span>`}
            </div>
          ` : ''}
          ${data.promoCode ? `<div><strong style="color: #fbbf24;">Промокод:</strong> <span style="color: #fde68a; font-family: monospace;">${escapePdfHtml(data.promoCode)} (скидка 5%)</span></div>` : ''}
          <div><strong style="color: #fbbf24;">Сопровождение 24/7:</strong> <span style="color: #ffffff;">${escapePdfHtml(data.maintenance || 'Да (включено)')}</span></div>
          ${data.uploadedDocName ? `<div><strong style="color: #fbbf24;">Файл клиента:</strong> <span style="color: #ffffff;">${escapePdfHtml(data.uploadedDocName)}</span></div>` : ''}
        </div>
      </div>

      <div style="position: relative; background: rgba(20, 20, 26, 0.88); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 10px; padding: 12px 16px;">
        ${getPdfRivetsHtml()}
        <div style="font-size: 14px; color: #e4e4e7; line-height: 1.5;">
          Документ включает финансовое обоснование, смету внедрения (${costFormatted} ₽), список автономных модулей замещения штата и полное техническое задание (в конце документа) на базе стека React 18, PostgreSQL BD ProTalk и Telegram Bot API.
        </div>
      </div>
    `;

    // ================= PAGE 2+: FINANCIAL CALCULATIONS, MODULES & STACK =================
    notify(52, 'Формирование финансового расчета и модулей...');
    let p2Shell = createEstimatePage(2, 'Финансовая модель, автономные модули и гарантии');
    stagingContainer.appendChild(p2Shell.page);
    pages.push(p2Shell.page);

    const kpiSection = document.createElement('div');
    kpiSection.style.marginBottom = '12px';
    kpiSection.innerHTML = `
      <div style="font-size: 16px; font-weight: 800; color: #fbbf24; margin-bottom: 8px; display: flex; align-items: center; justify-content: space-between;">
        <span>1. Финансовый расчет и экономический эффект</span>
        <span style="font-size: 14px; color: #cbd5e1; font-weight: 500;">Отдел: ${count} чел.</span>
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 9px;">
        <div style="position: relative; background: rgba(22, 22, 28, 0.85); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 10px; padding: 10px 14px;">
          ${getPdfRivetsHtml()}
          <div style="color: #cbd5e1; font-size: 14px;">Заменяемых сотрудников</div>
          <div style="font-size: 18px; font-weight: 800; color: #ffffff; margin-top: 2px;">${count} чел.</div>
        </div>
        <div style="position: relative; background: rgba(22, 22, 28, 0.85); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 10px; padding: 10px 14px;">
          ${getPdfRivetsHtml()}
          <div style="color: #cbd5e1; font-size: 14px;">Средняя заработная плата</div>
          <div style="font-size: 18px; font-weight: 800; color: #ffffff; margin-top: 2px;">${salaryFormatted} ₽/мес.</div>
        </div>
        <div style="position: relative; background: rgba(22, 22, 28, 0.85); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 10px; padding: 10px 14px;">
          ${getPdfRivetsHtml()}
          <div style="color: #cbd5e1; font-size: 14px;">Текущий годовой ФОТ отдела</div>
          <div style="font-size: 18px; font-weight: 800; color: #ffffff; margin-top: 2px;">${fotFormatted} ₽/год</div>
        </div>
        <div style="position: relative; background: rgba(245, 158, 11, 0.16); border: 1.5px solid rgba(245, 158, 11, 0.55); border-radius: 10px; padding: 10px 14px;">
          ${getPdfRivetsHtml()}
          <div style="color: #fbbf24; font-size: 14px; font-weight: 700;">Стоимость внедрения под ключ</div>
          <div style="font-size: 19px; font-weight: 900; color: #fde68a; margin-top: 2px;">${costFormatted} ₽</div>
        </div>
        <div style="position: relative; background: rgba(245, 158, 11, 0.12); border: 1.5px solid rgba(245, 158, 11, 0.45); border-radius: 10px; padding: 10px 14px;">
          ${getPdfRivetsHtml()}
          <div style="color: #fbbf24; font-size: 14px; font-weight: 700;">Чистая годовая экономия ФОТ</div>
          <div style="font-size: 19px; font-weight: 900; color: #ffffff; margin-top: 2px;">${savingsFormatted} ₽/год</div>
        </div>
        <div style="position: relative; background: rgba(22, 22, 28, 0.85); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 10px; padding: 10px 14px;">
          ${getPdfRivetsHtml()}
          <div style="color: #cbd5e1; font-size: 14px;">Срок полной окупаемости</div>
          <div style="font-size: 18px; font-weight: 800; color: #ffffff; margin-top: 2px;">${paybackFormatted}</div>
        </div>
      </div>
    `;
    p2Shell.contentInner.appendChild(kpiSection);

    const modulesHeading = document.createElement('div');
    modulesHeading.style.fontSize = '16px';
    modulesHeading.style.fontWeight = '800';
    modulesHeading.style.color = '#fbbf24';
    modulesHeading.style.marginBottom = '8px';
    modulesHeading.textContent = `2. Автономные модули системы (${cleanFunctions.length} шт.):`;
    p2Shell.contentInner.appendChild(modulesHeading);

    // Dynamically paginate ALL autonomous modules (zero truncation)
    for (let idx = 0; idx < cleanFunctions.length; idx++) {
      const fnCard = document.createElement('div');
      fnCard.style.position = 'relative';
      fnCard.style.background = 'rgba(22, 22, 28, 0.82)';
      fnCard.style.border = '1px solid rgba(245, 158, 11, 0.34)';
      fnCard.style.borderRadius = '9px';
      fnCard.style.padding = '8px 14px';
      fnCard.style.marginBottom = '7px';
      fnCard.innerHTML = `
        ${getPdfRivetsHtml()}
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 2px;">
          <span style="color: #fbbf24; font-weight: 700; font-size: 14px;">Модуль ${idx + 1} • Роль сотрудника ${idx + 1}</span>
          <span style="color: #cbd5e1; font-size: 14px; font-family: monospace;">24/7</span>
        </div>
        <div style="color: #ffffff; font-size: 14px; line-height: 1.45; word-break: break-word;">
          ${escapePdfHtml(cleanFunctions[idx])}
        </div>
      `;
      p2Shell.contentInner.appendChild(fnCard);

      if (p2Shell.contentInner.offsetHeight > PDF_CONTENT_MAX_HEIGHT - 160 && idx > 0) {
        p2Shell.contentInner.removeChild(fnCard);
        p2Shell = createEstimatePage(pages.length + 1, 'Автономные модули и гарантии платформы');
        stagingContainer.appendChild(p2Shell.page);
        pages.push(p2Shell.page);

        const contTitle = document.createElement('div');
        contTitle.style.fontSize = '16px';
        contTitle.style.fontWeight = '800';
        contTitle.style.color = '#fbbf24';
        contTitle.style.marginBottom = '8px';
        contTitle.textContent = '2. Автономные модули системы (продолжение):';
        p2Shell.contentInner.appendChild(contTitle);
        p2Shell.contentInner.appendChild(fnCard);
      }
    }

    const guaranteesCard = document.createElement('div');
    guaranteesCard.style.position = 'relative';
    guaranteesCard.style.background = 'rgba(22, 22, 28, 0.88)';
    guaranteesCard.style.border = '1.5px solid rgba(245, 158, 11, 0.42)';
    guaranteesCard.style.borderRadius = '10px';
    guaranteesCard.style.padding = '12px 16px';
    guaranteesCard.style.marginTop = '6px';
    guaranteesCard.innerHTML = `
      ${getPdfRivetsHtml()}
      <div style="font-size: 15px; font-weight: 800; color: #fbbf24; margin-bottom: 5px;">
        Архитектурный стек и гарантии SAV AI:
      </div>
      <div style="font-size: 14px; color: #e4e4e7; line-height: 1.5;">
        <div>• <strong style="color: #ffffff;">Интерфейс:</strong> React 18, дизайн Liquid Glass Apple, адаптация под ПК и смартфоны.</div>
        <div>• <strong style="color: #ffffff;">База данных:</strong> Защищенная PostgreSQL BD ProTalk с серверной фиксацией состояния.</div>
        <div>• <strong style="color: #ffffff;">Интеграции:</strong> Telegram Bot API, AmoCRM, Bitrix24, веб-виджеты и мгновенные оповещения.</div>
        <div>• <strong style="color: #ffffff;">Гарантии:</strong> Фиксация сроков, стоимости и SLA-сопровождения 24/7 в договоре.</div>
      </div>
    `;
    p2Shell.contentInner.appendChild(guaranteesCard);

    if (p2Shell.contentInner.offsetHeight > PDF_CONTENT_MAX_HEIGHT) {
      p2Shell.contentInner.removeChild(guaranteesCard);
      p2Shell = createEstimatePage(pages.length + 1, 'Архитектурный стек и гарантии платформы');
      stagingContainer.appendChild(p2Shell.page);
      pages.push(p2Shell.page);
      p2Shell.contentInner.appendChild(guaranteesCard);
    }

    // ================= FINAL PAGES: FULL LARGE TZ AT THE VERY END =================
    notify(65, 'Разбиение полного текста ТЗ по страницам...');
    const fallbackTz = `# Техническое задание для компании «${companyDisplay}»\n\n## 1. Назначение проекта\nАвтоматизация подразделения «${departmentDisplay}» (${count} чел., продукт: ${data.product || 'услуги компании'}).\n\n## 2. Функциональный контур\n${cleanFunctions.map((f, i) => `${i + 1}. ${f}`).join('\n')}`;

    appendPaginatedTzToPages({
      stagingContainer,
      pages,
      sectionHeading: '3. Подробное техническое задание (ТЗ)',
      continuationHeading: '3. Техническое задание (продолжение)',
      tzText: (data.tzText || '').trim() || fallbackTz,
      createPage: (num) =>
        createEstimatePage(num, `Техническое задание • «${escapePdfHtml(companyDisplay)}»`)
    });

    const output = await renderPagesToPdfOutput(pages, {
      filename: `SAV_AI_Smeta_${companyDisplay.replace(/[^\wа-яА-ЯёЁ]+/g, '_')}_${Date.now()}.pdf`,
      backgroundColor: '#0a0a0e',
      downloadFile: false,
      onProgress: (p, s) => notify(p, s),
      progressStart: 75,
      progressEnd: 96
    });

    notify(100, 'Смета успешно сформирована!');
    return output;
  } finally {
    if (document.body.contains(stagingContainer)) {
      document.body.removeChild(stagingContainer);
    }
  }
}
