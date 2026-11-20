import { PlanData, BusinessInfo } from '@/types';
import { DIRECT_ASSETS } from './fileStorage';
import {
  cropImageDataUrlToBox,
  getSavAiLogoDataUrl,
  preloadPdfImageAsDataUrl,
  uploadPdfBlobToGallery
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

export interface PdfExportOptions {
  companyName: string;
  businessInfo?: BusinessInfo | null;
  businessDescription?: string | null;
  customNotes?: string | null;
  plans: PlanData[];
  paymentType: 'monthly' | 'onetime';
  discountPercent?: number;
  imageUrl?: string | null;
  singlePlan?: PlanData | null;
  userUid?: string;
  downloadFile?: boolean;
  configKey?: string;
  onProgress?: (progress: number, statusText: string) => void;
}

export interface GeneratedPdfUploadResult {
  filename: string;
  pdfUrl?: string;
  pdfId?: string;
  fileId?: number;
  directCloudUrl?: string;
  pdfBase64?: string;
  uploadError?: string;
  configKey?: string;
}

const FALLBACK_BANNER = DIRECT_ASSETS.STEAM_CITY_POSTER;
const BG_TEXTURE_URL = DIRECT_ASSETS.STEAM_MOBILE_POSTER;

function splitNumberedList(items?: string | string[]): string[] {
  if (!items) return [];
  if (Array.isArray(items)) return items.map((it) => String(it).trim()).filter(Boolean);
  return String(items)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export async function generatePresentationPdf({
  companyName,
  businessInfo,
  businessDescription,
  customNotes,
  plans,
  paymentType,
  discountPercent = 0,
  imageUrl,
  singlePlan = null,
  userUid,
  downloadFile = true,
  configKey,
  onProgress
}: PdfExportOptions): Promise<GeneratedPdfUploadResult> {
  onProgress?.(5, 'Подготовка структуры коммерческого предложения...');

  const cleanCompany = (companyName || '').trim() || 'Ваша компания';
  const cleanSphere = (businessInfo?.sphere || 'Торговля и услуги').trim();
  const cleanCategory = (businessInfo?.category || 'Коммерческий продукт').trim();
  const cleanSegment = (businessInfo?.segment || 'B2C').trim();
  const cleanDesc = (
    businessDescription ||
    businessInfo?.description ||
    'Автоматизация воронки продаж, квалификация лидов 24/7 и интеграция с CRM.'
  ).trim();
  const cleanCustomNotes = (customNotes || '').trim();
  const dateStr = new Date().toLocaleDateString('ru-RU');

  const applyDiscount = (price: number) =>
    discountPercent > 0 ? Math.round(price * (1 - discountPercent / 100)) : price;

  onProgress?.(12, 'Загрузка логотипа и концепт-иллюстрации...');
  const [logoDataUrl, bgDataUrl, rawBannerUrl] = await Promise.all([
    getSavAiLogoDataUrl(),
    preloadPdfImageAsDataUrl(BG_TEXTURE_URL),
    preloadPdfImageAsDataUrl(imageUrl || FALLBACK_BANNER, FALLBACK_BANNER)
  ]);

  const bannerCroppedUrl = await cropImageDataUrlToBox(rawBannerUrl, 728, 392, 2);

  const stagingContainer = createPdfStagingContainer('sav-seller-pdf-staging');
  const pages: HTMLElement[] = [];

  const createSellerPage = (pageNumber: number, title: string, subtitle: string): PdfPageShell =>
    createLiquidGlassPdfPage({
      pageNumber,
      title,
      subtitle,
      rightTop: `Дата: ${dateStr}`,
      rightBottom: `«${escapePdfHtml(cleanCompany)}»`,
      logoDataUrl,
      bgDataUrl
    });

  const buildStagesAndContactsHtml = (extraNotes: string) => `
    <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 14px; padding: 14px 18px; margin-bottom: 12px;">
      ${getPdfRivetsHtml()}
      <div style="font-size: 15.5px; font-weight: 800; color: #fde68a; margin-bottom: 10px;">5 этапов запуска проекта:</div>
      <div style="display: flex; flex-direction: column; gap: 8px;">
        ${[
          ['1', 'Сбор базы знаний и аудит процессов', 'Анализ регламентов, каталога товаров/услуг и скриптов продаж (1–2 дня).'],
          ['2', 'Проектирование нейросетевых сценариев', 'Квалификация лидов, отработка возражений, автодожим и расчет цен (2 дня).'],
          ['3', 'Интеграция каналов и CRM', 'Подключение Telegram, WhatsApp, веб-чата, AmoCRM и Bitrix24 (2–3 дня).'],
          ['4', 'Тестирование и тюнинг точности', 'Закрытое тестирование на реальных диалогах и калибровка ответов (1 день).'],
          ['5', 'Запуск в промышленную эксплуатацию', 'Передача доступов, обучение команды и подключение аналитики (1 день).']
        ]
          .map(
            ([num, stepTitle, stepDesc]) => `
            <div style="display: flex; gap: 10px; align-items: flex-start;">
              <div style="background: linear-gradient(135deg, #fde68a, #f59e0b); color: #09090b; font-weight: 800; font-size: 14px; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">${num}</div>
              <div>
                <div style="font-size: 14px; font-weight: 700; color: #ffffff;">${stepTitle}</div>
                <div style="font-size: 14px; color: #d4d4d8; line-height: 1.4;">${stepDesc}</div>
              </div>
            </div>
          `
          )
          .join('')}
      </div>
    </div>

    <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 14px; padding: 14px 18px; margin-bottom: 12px;">
      ${getPdfRivetsHtml()}
      <div style="font-size: 15px; font-weight: 800; color: #fde68a; margin-bottom: 6px;">Гарантии SAV AI:</div>
      <div style="display: flex; flex-direction: column; gap: 4px; font-size: 14px; color: #f4f4f5; line-height: 1.45;">
        <div>• Бесперебойная работа 24/7 со скоростью ответа до 2 секунд.</div>
        <div>• Защищенное хранение баз данных BD ProTalk (PostgreSQL) с шифрованием SSL.</div>
        <div>• Ежемесячное обновление токенов (докупка 600 ₽ за 10 млн токенов на ~5 000 сообщений).</div>
        <div>• Полная передача настроек и сценариев при покупке «Под ключ».</div>
      </div>
    </div>

    ${
      extraNotes
        ? `
      <div style="position: relative; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 14px; padding: 12px 18px; margin-bottom: 12px;">
        ${getPdfRivetsHtml()}
        <div style="font-size: 14.5px; font-weight: 800; color: #fbbf24; margin-bottom: 4px;">Комментарий и пожелания клиента:</div>
        <div style="font-size: 14px; color: #ffffff; line-height: 1.45; white-space: pre-wrap;">${escapePdfHtml(extraNotes.slice(0, 600))}</div>
      </div>
    `
        : ''
    }

    <div style="position: relative; background: rgba(18, 18, 24, 0.95); border: 1.5px solid rgba(245, 158, 11, 0.55); border-radius: 14px; padding: 12px 18px; display: flex; justify-content: space-between; align-items: center;">
      ${getPdfRivetsHtml()}
      <div>
        <div style="font-size: 15px; font-weight: 800; color: #fde68a;">Согласование и запуск</div>
        <div style="font-size: 14px; color: #e4e4e7; margin-top: 2px;">Официальный портал: <a href="https://sav-ai.ru" style="color: #fbbf24; text-decoration: underline;">sav-ai.ru</a></div>
      </div>
      <div style="text-align: right; font-size: 14px; color: #ffffff;">
        <div>Бот: <a href="https://t.me/SAV_AIbot" style="color: #fbbf24; text-decoration: underline; font-weight: 700;">@SAV_AIbot</a></div>
        <div>Куратор: <a href="https://t.me/shishkarnem" style="color: #fde68a; text-decoration: underline; font-weight: 700;">@shishkarnem</a></div>
      </div>
    </div>
  `;

  try {
    if (singlePlan) {
      const monthlyBase = singlePlan.monthlyPrice || singlePlan.priceMonth || 10000;
      const onetimeBase = singlePlan.onetimePrice || Math.round(monthlyBase / 0.2);
      const finalMonthly = applyDiscount(monthlyBase);
      const finalOnetime = applyDiscount(onetimeBase);
      const allFeatures = splitNumberedList(singlePlan.baseFeatures || singlePlan.features || []);
      const benefits = Array.isArray(singlePlan.key_benefits) ? singlePlan.key_benefits : [];
      const customTitle = singlePlan.custom_title || singlePlan.name || `SAV AI Продавец ${singlePlan.package}`;
      const customDesc =
        singlePlan.custom_description ||
        singlePlan.fullDescription ||
        'Автономный комплекс квалификации клиентов, автодожима и закрытия сделок.';
      const roiVal =
        singlePlan.roi_highlight ||
        singlePlan.roiHighlight ||
        'Окупаемость решения в первый месяц работы при текущем потоке обращений.';
      const blueprintMd = (singlePlan.full_blueprint_markdown || singlePlan.blueprintMarkdown || '').trim();

      // PAGE 1: Business Profile + 16:9 Banner + Tariff Card
      const p1 = createSellerPage(
        1,
        `Тариф «${escapePdfHtml(singlePlan.package)}» — Персональное КП`,
        `Решение для «${escapePdfHtml(cleanCompany)}»`
      );
      stagingContainer.appendChild(p1.page);
      pages.push(p1.page);

      p1.contentInner.innerHTML = `
        <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(245, 158, 11, 0.42); border-radius: 14px; padding: 12px 16px; margin-bottom: 12px;">
          ${getPdfRivetsHtml()}
          <div style="font-size: 14.5px; font-weight: 800; color: #fbbf24; margin-bottom: 4px;">Параметры бизнеса и интеграции</div>
          <div style="font-size: 14px; color: #ffffff; line-height: 1.45; margin-bottom: 4px;">
            <strong>Компания:</strong> «${escapePdfHtml(cleanCompany)}» &nbsp;|&nbsp; <strong>Сфера:</strong> ${escapePdfHtml(cleanSphere)} &nbsp;|&nbsp; <strong>Сегмент:</strong> ${escapePdfHtml(cleanSegment)} &nbsp;|&nbsp; <strong>Категория:</strong> ${escapePdfHtml(cleanCategory)}
          </div>
          <div style="font-size: 14px; color: #e4e4e7; line-height: 1.45;">
            ${escapePdfHtml(cleanDesc.slice(0, 260))}${cleanDesc.length > 260 ? '...' : ''}
          </div>
        </div>

        ${
          bannerCroppedUrl
            ? `
          <div style="position: relative; border-radius: 14px; overflow: hidden; border: 1.5px solid rgba(245, 158, 11, 0.48); margin-bottom: 12px; background: #070709;">
            ${getPdfRivetsHtml()}
            <img src="${bannerCroppedUrl}" style="width: 100%; height: 374px; object-fit: cover; display: block;" alt="Визуальная концепция ИИ-продавца" />
            <div style="background: rgba(10, 10, 14, 0.92); border-top: 1px solid rgba(245, 158, 11, 0.3); padding: 8px 14px; font-size: 14px; color: #fde68a; font-weight: 700;">
              Визуальный концепт ИИ-продавца для «${escapePdfHtml(cleanCompany)}» (Формат 16:9)
            </div>
          </div>
        `
            : ''
        }

        <div style="position: relative; background: rgba(18, 18, 24, 0.92); border: 1.5px solid rgba(245, 158, 11, 0.52); border-radius: 14px; padding: 14px 18px;">
          ${getPdfRivetsHtml()}
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 6px;">
            <div style="font-size: 17px; font-weight: 800; color: #fde68a;">${escapePdfHtml(customTitle)}</div>
            <div style="font-size: 14px; font-weight: 700; color: #fbbf24; background: rgba(245, 158, 11, 0.16); border: 1px solid rgba(245, 158, 11, 0.42); padding: 3px 12px; border-radius: 14px; flex-shrink: 0;">
              Срок: ${escapePdfHtml(singlePlan.duration || '3–5 дней')}
            </div>
          </div>
          <div style="font-size: 14px; color: #e4e4e7; line-height: 1.45; margin-bottom: 8px;">
            ${escapePdfHtml(customDesc)}
          </div>
          ${
            benefits.length > 0
              ? `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; padding: 8px 10px; border-radius: 10px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.25);">
              ${benefits
                .slice(0, 4)
                .map(
                  (b) =>
                    `<div style="display: flex; gap: 6px; font-size: 14px; color: #ffffff; line-height: 1.35;"><span style="color: #fbbf24; font-weight: 800;">•</span><span>${escapePdfHtml(b)}</span></div>`
                )
                .join('')}
            </div>
          `
              : ''
          }
          <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255, 255, 255, 0.14); padding-top: 8px;">
            <div style="font-size: 14px; color: #e4e4e7;">
              Выбранный формат: <strong style="color: #ffffff;">${paymentType === 'onetime' ? 'Под ключ' : 'Ежемесячно'}</strong>
              ${discountPercent > 0 ? `<span style="color: #fbbf24; margin-left: 6px;">(Скидка ${discountPercent}%)</span>` : ''}
            </div>
            <div style="font-size: 18px; font-weight: 900; color: #fde68a;">
              ${paymentType === 'onetime' ? `${finalOnetime.toLocaleString('ru-RU')} ₽` : `${finalMonthly.toLocaleString('ru-RU')} ₽/мес`}
            </div>
          </div>
        </div>
      `;

      // PAGE 2: Modules, Limits, ROI & Investment Terms
      const p2 = createSellerPage(
        2,
        `Включенные опции и экономика`,
        `Тариф «${escapePdfHtml(singlePlan.package)}»`
      );
      stagingContainer.appendChild(p2.page);
      pages.push(p2.page);

      p2.contentInner.innerHTML = `
        <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 14px; padding: 14px 18px; margin-bottom: 12px;">
          ${getPdfRivetsHtml()}
          <div style="font-size: 15.5px; font-weight: 800; color: #fde68a; margin-bottom: 8px;">
            Включенные опции и модули (${allFeatures.length}):
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 7px;">
            ${allFeatures
              .slice(0, 14)
              .map(
                (f) => `
              <div style="display: flex; align-items: flex-start; gap: 7px; font-size: 14px; color: #ffffff; line-height: 1.4;">
                <span style="color: #fbbf24; font-weight: 800; flex-shrink: 0;">•</span>
                <span>${escapePdfHtml(f)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 14px; padding: 14px 18px; margin-bottom: 12px;">
          ${getPdfRivetsHtml()}
          <div style="font-size: 15px; font-weight: 800; color: #fde68a; margin-bottom: 6px;">Расходные ресурсы и лимиты в тарифе:</div>
          <div style="display: flex; flex-direction: column; gap: 5px; font-size: 14px; color: #e4e4e7; line-height: 1.45;">
            <div>• <strong style="color: #ffffff;">Базовый пакет:</strong> от 10–50 млн токенов (от 5 000 до 25 000+ сообщений ежемесячно).</div>
            <div>• <strong style="color: #ffffff;">Дополнительный пакет:</strong> докупка 600 ₽ за каждые 10 млн токенов (~5 000 сообщений), не сгорают.</div>
            <div>• <strong style="color: #ffffff;">Каналы интеграции:</strong> Telegram, WhatsApp, веб-чат, соцсети и синхронизация с CRM.</div>
          </div>
        </div>

        <div style="position: relative; background: rgba(245, 158, 11, 0.12); border: 1.5px solid rgba(245, 158, 11, 0.45); border-radius: 14px; padding: 14px 18px; margin-bottom: 12px;">
          ${getPdfRivetsHtml()}
          <div style="font-size: 14px; color: #fbbf24; font-weight: 700; margin-bottom: 3px;">Прогнозная окупаемость и экономический эффект:</div>
          <div style="font-size: 14.5px; font-weight: 700; color: #fde68a; line-height: 1.45;">
            ${escapePdfHtml(roiVal)}
          </div>
        </div>

        <div style="position: relative; background: rgba(18, 18, 24, 0.95); border: 1.5px solid rgba(245, 158, 11, 0.55); border-radius: 14px; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center;">
          ${getPdfRivetsHtml()}
          <div>
            <div style="font-size: 15px; color: #fbbf24; font-weight: 800;">Инвестиции в проект</div>
            <div style="font-size: 14px; color: #e4e4e7; margin-top: 2px;">
              Выбранный формат: <strong style="color: #ffffff;">${paymentType === 'onetime' ? 'Единоразово под ключ' : 'Ежемесячная подписка'}</strong>
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 18px; font-weight: 900; color: #fde68a;">
              ${finalMonthly.toLocaleString('ru-RU')} ₽/мес
            </div>
            <div style="font-size: 14px; color: #ffffff; margin-top: 2px;">
              или ${finalOnetime.toLocaleString('ru-RU')} ₽ под ключ
            </div>
          </div>
        </div>
      `;

      // PAGE 3: Launch Stages, Guarantees & Contacts
      const p3 = createSellerPage(3, 'Этапы запуска и гарантии внедрения', 'Согласование и старт');
      stagingContainer.appendChild(p3.page);
      pages.push(p3.page);
      p3.contentInner.innerHTML = buildStagesAndContactsHtml(cleanCustomNotes);

      // PAGES 4..N (AT THE VERY END): FULL ARCHITECTURAL BLUEPRINT / TZ
      const defaultBlueprint = [
        `# Техническое задание: Тариф «${singlePlan.package}» для «${cleanCompany}»`,
        `## 1. Бизнес-задачи\n${cleanDesc}`,
        cleanCustomNotes ? `## 2. Индивидуальные пожелания заказчика\n${cleanCustomNotes}` : '',
        `## 3. Функциональный состав нейросетевого комплекса\n${allFeatures.map((f, idx) => `${idx + 1}. ${f}`).join('\n')}`
      ]
        .filter(Boolean)
        .join('\n\n');

      const combinedTzText = [
        blueprintMd,
        cleanDesc && !blueprintMd.includes(cleanDesc.slice(0, 40)) ? `## Описание бизнес-процессов заказчика\n${cleanDesc}` : '',
        cleanCustomNotes ? `## Комментарий и дополнительные требования\n${cleanCustomNotes}` : ''
      ]
        .filter(Boolean)
        .join('\n\n') || defaultBlueprint;

      appendPaginatedTzToPages({
        stagingContainer,
        pages,
        sectionHeading: `Подробное ТЗ и архитектура: Тариф «${singlePlan.package}»`,
        continuationHeading: `Подробное ТЗ: Тариф «${singlePlan.package}» (продолжение)`,
        tzText: combinedTzText,
        createPage: (num) => createSellerPage(num, 'Техническое задание и сценарии ИИ', `Тариф «${escapePdfHtml(singlePlan.package)}»`)
      });
    } else {
      // ==================== COMPREHENSIVE ALL-PLANS PDF ====================
      const p1 = createSellerPage(1, 'SAV AI • Коммерческое предложение', 'Полный каталог тарифов ИИ-продавца');
      stagingContainer.appendChild(p1.page);
      pages.push(p1.page);

      p1.contentInner.innerHTML = `
        <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1.5px solid rgba(245, 158, 11, 0.48); border-radius: 14px; padding: 16px 20px; margin-bottom: 12px;">
          ${getPdfRivetsHtml()}
          <div style="font-size: 14px; font-weight: 700; color: #fbbf24; margin-bottom: 4px;">Индивидуальное архитектурное решение</div>
          <div style="font-size: 21px; font-weight: 900; color: #fde68a; margin-bottom: 6px; line-height: 1.25;">
            Архитектура ИИ-продавца для «${escapePdfHtml(cleanCompany)}»
          </div>
          <div style="font-size: 14px; color: #e4e4e7; display: flex; gap: 14px; flex-wrap: wrap;">
            <span><strong>Сфера:</strong> ${escapePdfHtml(cleanSphere)}</span>
            <span><strong>Сегмент:</strong> ${escapePdfHtml(cleanSegment)}</span>
            <span><strong>Категория:</strong> ${escapePdfHtml(cleanCategory)}</span>
          </div>
        </div>

        ${
          bannerCroppedUrl
            ? `
          <div style="position: relative; border-radius: 14px; overflow: hidden; border: 1.5px solid rgba(245, 158, 11, 0.45); margin-bottom: 12px; background: #070709;">
            ${getPdfRivetsHtml()}
            <img src="${bannerCroppedUrl}" style="width: 100%; height: 392px; object-fit: cover; display: block;" alt="Визуализация решения" />
            <div style="background: rgba(10, 10, 14, 0.92); border-top: 1px solid rgba(245, 158, 11, 0.3); padding: 8px 16px; font-size: 14px; color: #fde68a; font-weight: 700;">
              Концепция ИИ-продавца для «${escapePdfHtml(cleanCompany)}» (Формат 16:9)
            </div>
          </div>
        `
            : ''
        }

        <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(245, 158, 11, 0.32); border-radius: 14px; padding: 14px 18px;">
          ${getPdfRivetsHtml()}
          <div style="font-size: 15px; font-weight: 800; color: #fbbf24; margin-bottom: 5px;">Цели внедрения и задачи автоматизации:</div>
          <div style="font-size: 14px; color: #f4f4f5; line-height: 1.5;">
            ${escapePdfHtml(cleanDesc)}
          </div>
        </div>
      `;

      // Individual Plan Spec Cards Pages
      plans.forEach((p, idx) => {
        const shell = createSellerPage(
          pages.length + 1,
          `Тариф «${escapePdfHtml(p.package)}» — Спецификация`,
          `Пакет ${idx + 1} из ${plans.length}`
        );
        stagingContainer.appendChild(shell.page);
        pages.push(shell.page);

        const mBase = p.monthlyPrice || p.priceMonth || 10000;
        const oBase = p.onetimePrice || Math.round(mBase / 0.2);
        const fM = applyDiscount(mBase);
        const fO = applyDiscount(oBase);
        const allFeat = splitNumberedList(p.baseFeatures || p.features || []);
        const benefits = Array.isArray(p.key_benefits) ? p.key_benefits : [];
        const descText =
          p.custom_description || p.fullDescription || 'Автономный комплекс квалификации клиентов и закрытия сделок.';
        const roiText = p.roi_highlight || p.roiHighlight;

        shell.contentInner.innerHTML = `
          <div style="position: relative; background: rgba(18, 18, 24, 0.92); border: 1.5px solid rgba(245, 158, 11, 0.5); border-radius: 14px; padding: 14px 18px; margin-bottom: 12px;">
            ${getPdfRivetsHtml()}
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; gap: 10px;">
              <div>
                <span style="font-size: 18px; font-weight: 800; color: #fde68a;">Тариф «${escapePdfHtml(p.package)}»</span>
                ${(p.custom_title || p.name) && (p.custom_title || p.name) !== p.package ? `<span style="font-size: 14px; font-weight: 600; color: #ffffff; margin-left: 8px;">— ${escapePdfHtml(p.custom_title || p.name)}</span>` : ''}
              </div>
              <span style="font-size: 14px; font-weight: 700; color: #fbbf24; background: rgba(245, 158, 11, 0.16); border: 1px solid rgba(245, 158, 11, 0.42); padding: 3px 10px; border-radius: 12px; flex-shrink: 0;">
                Срок: ${escapePdfHtml(p.duration || '3–5 дней')}
              </span>
            </div>
            <div style="font-size: 14px; color: #e4e4e7; line-height: 1.45; margin-bottom: 8px;">
              ${escapePdfHtml(descText)}
            </div>
            ${
              benefits.length > 0
                ? `
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 8px 10px; border-radius: 10px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.25);">
                ${benefits
                  .slice(0, 4)
                  .map(
                    (b) =>
                      `<div style="display: flex; gap: 6px; font-size: 14px; color: #ffffff; line-height: 1.35;"><span style="color: #fbbf24; font-weight: 800;">•</span><span>${escapePdfHtml(b)}</span></div>`
                  )
                  .join('')}
              </div>
            `
                : ''
            }
          </div>

          <div style="position: relative; background: rgba(18, 18, 24, 0.88); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 12px; padding: 12px 16px; margin-bottom: 12px;">
            ${getPdfRivetsHtml()}
            <div style="font-size: 15px; font-weight: 800; color: #fbbf24; margin-bottom: 8px;">
              Включенные модули и функциональные блоки (${allFeat.length}):
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
              ${allFeat
                .slice(0, 14)
                .map(
                  (f) => `
                <div style="display: flex; align-items: flex-start; gap: 6px; font-size: 14px; color: #ffffff; line-height: 1.38;">
                  <span style="color: #fbbf24; font-weight: 800; flex-shrink: 0;">•</span>
                  <span>${escapePdfHtml(f)}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          ${
            roiText
              ? `
            <div style="position: relative; font-size: 14px; color: #fde68a; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 12px; padding: 10px 14px; margin-bottom: 12px;">
              ${getPdfRivetsHtml()}
              <strong>Окупаемость:</strong> ${escapePdfHtml(roiText)}
            </div>
          `
              : ''
          }

          <div style="position: relative; background: rgba(18, 18, 24, 0.95); border: 1.5px solid rgba(245, 158, 11, 0.45); border-radius: 12px; padding: 12px 18px; display: flex; justify-content: space-between; align-items: center;">
            ${getPdfRivetsHtml()}
            <div style="font-size: 16px; font-weight: 800; color: #fde68a;">
              Абонплата: ${fM.toLocaleString('ru-RU')} ₽/мес
            </div>
            <div style="font-size: 15px; font-weight: 700; color: #ffffff;">
              Под ключ: ${fO.toLocaleString('ru-RU')} ₽
            </div>
          </div>
        `;
      });

      // Summary Comparison Table + Roadmap Page
      const summaryPage = createSellerPage(
        pages.length + 1,
        'Сводная таблица тарифов и этапы запуска',
        'SAV AI Platform'
      );
      stagingContainer.appendChild(summaryPage.page);
      pages.push(summaryPage.page);

      summaryPage.contentInner.innerHTML = `
        <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 14px; padding: 12px 16px; margin-bottom: 12px;">
          ${getPdfRivetsHtml()}
          <div style="font-size: 15px; font-weight: 800; color: #fde68a; margin-bottom: 6px;">Сводное сравнение тарифов:</div>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; text-align: left;">
            <thead>
              <tr style="border-bottom: 1.5px solid rgba(245, 158, 11, 0.42); color: #fbbf24;">
                <th style="padding: 5px 6px;">Тариф</th>
                <th style="padding: 5px 6px;">В месяц</th>
                <th style="padding: 5px 6px;">Под ключ</th>
                <th style="padding: 5px 6px;">Срок</th>
              </tr>
            </thead>
            <tbody>
              ${plans
                .slice(0, 5)
                .map((p) => {
                  const mBase = p.monthlyPrice || p.priceMonth || 10000;
                  const oBase = p.onetimePrice || Math.round(mBase / 0.2);
                  return `
                    <tr style="border-bottom: 1px solid rgba(255, 255, 255, 0.1);">
                      <td style="padding: 5px 6px; color: #fde68a; font-weight: 700;">${escapePdfHtml(p.package)}</td>
                      <td style="padding: 5px 6px; color: #ffffff;">${applyDiscount(mBase).toLocaleString('ru-RU')} ₽</td>
                      <td style="padding: 5px 6px; color: #ffffff;">${applyDiscount(oBase).toLocaleString('ru-RU')} ₽</td>
                      <td style="padding: 5px 6px; color: #d4d4d8;">${escapePdfHtml(p.duration || '3–5 дн.')}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
        ${buildStagesAndContactsHtml(cleanCustomNotes)}
      `;

      // Guard if summary + stages exceeded height
      if (summaryPage.contentInner.offsetHeight > PDF_CONTENT_MAX_HEIGHT) {
        summaryPage.contentInner.innerHTML = summaryPage.contentInner.firstElementChild?.outerHTML || '';
        const stagesPage = createSellerPage(pages.length + 1, 'Этапы внедрения и гарантии', 'Согласование и старт');
        stagingContainer.appendChild(stagesPage.page);
        pages.push(stagesPage.page);
        stagesPage.contentInner.innerHTML = buildStagesAndContactsHtml(cleanCustomNotes);
      }

      // FINAL PAGES (AT THE VERY END): ALL BLUEPRINTS / TECHNICAL SPECIFICATIONS PAGINATED
      const allBlueprintsCombined = plans
        .map((p) => {
          const bp = (p.full_blueprint_markdown || p.blueprintMarkdown || '').trim();
          if (!bp) return `## Тариф «${p.package}»\n${p.custom_description || p.fullDescription || ''}`;
          return `# Архитектурный план: Тариф «${p.package}»\n\n${bp}`;
        })
        .join('\n\n');

      appendPaginatedTzToPages({
        stagingContainer,
        pages,
        sectionHeading: 'Подробные технические задания и сценарии по тарифам',
        continuationHeading: 'Технические задания по тарифам (продолжение)',
        tzText: [
          allBlueprintsCombined,
          cleanCustomNotes ? `# Дополнительные пожелания заказчика\n${cleanCustomNotes}` : ''
        ]
          .filter(Boolean)
          .join('\n\n'),
        createPage: (num) => createSellerPage(num, 'Технические задания и сценарии ИИ', `«${escapePdfHtml(cleanCompany)}»`)
      });
    }

    const filenameTariff = singlePlan ? `_Тариф_${singlePlan.package}` : '_Все_тарифы';
    const filename = `SAV_AI_Презентация${filenameTariff}_${cleanCompany.replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_')}.pdf`;

    const rendered = await renderPagesToPdfOutput(pages, {
      filename,
      backgroundColor: '#0a0a0e',
      downloadFile: downloadFile !== false,
      onProgress: (p, s) => onProgress?.(p, s),
      progressStart: 35,
      progressEnd: 95
    });

    onProgress?.(97, 'Загрузка КП в файловое хранилище SAV AI...');

    const uploadResult = await uploadPdfBlobToGallery({
      blob: rendered.blob,
      filename,
      company: cleanCompany,
      userUid,
      calculationType: 'AI_SELLER_KP_PDF',
      calculationData: {
        calculationType: 'AI_SELLER_KP_PDF',
        companyName: cleanCompany,
        paymentType,
        discountPercent,
        selectedPlan: singlePlan?.package || 'Все тарифы',
        configKey,
        date: new Date().toISOString()
      }
    });

    if (uploadResult.success && uploadResult.pdfUrl) {
      try {
        sessionStorage.setItem(
          'sav-ai-seller-last-pdf',
          JSON.stringify({
            filename,
            pdfUrl: uploadResult.pdfUrl,
            pdfId: uploadResult.pdfId,
            fileId: uploadResult.fileId,
            directCloudUrl: uploadResult.directCloudUrl,
            company: cleanCompany,
            plan: singlePlan?.package || 'Все тарифы',
            configKey,
            updatedAt: Date.now()
          })
        );
      } catch {}

      onProgress?.(100, 'Коммерческое предложение успешно сформировано!');
      return {
        filename,
        pdfUrl: uploadResult.pdfUrl,
        pdfId: uploadResult.pdfId,
        fileId: uploadResult.fileId,
        directCloudUrl: uploadResult.directCloudUrl,
        configKey
      };
    }

    const uploadError = uploadResult.error || 'Не удалось сохранить КП в хранилище';
    onProgress?.(100, 'PDF сохранен локально (ошибка загрузки в облако)');
    return {
      filename,
      pdfBase64: rendered.pdfBase64 || undefined,
      uploadError,
      configKey
    };
  } finally {
    if (document.body.contains(stagingContainer)) {
      document.body.removeChild(stagingContainer);
    }
  }
}
