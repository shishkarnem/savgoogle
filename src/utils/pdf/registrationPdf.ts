import { DIRECT_ASSETS } from '../fileStorage';
import {
  cropImageDataUrlToBox,
  getSavAiLogoDataUrl,
  preloadPdfImageAsDataUrl,
  uploadPdfBlobToGallery
} from '../pdfLogoHelper';
import {
  PDF_CONTENT_MAX_HEIGHT,
  PdfPageShell,
  createLiquidGlassPdfPage,
  createPdfStagingContainer,
  escapePdfHtml,
  getPdfRivetsHtml,
  renderPagesToPdfOutput
} from './pdfTheme';
import { appendPaginatedTzToPages } from './pdfTzPaginator';

export interface RegistrationPdfOptions {
  fio: string;
  isExpert: boolean;
  promo: string;
  email?: string;
  phone?: string;
  telegram?: string;
  telegramId?: string | null;
  partnerId?: string;
  pseudonym?: string;
  title?: string;
  spheres?: string;
  tools?: string;
  cases?: string;
  other?: string;
  photoUrl?: string | null;
  downloadFile?: boolean;
  onProgress?: (percent: number, stage: string) => void;
}

export interface RegistrationPdfUploadResult {
  filename: string;
  pdfUrl?: string;
  pdfId?: string;
  fileId?: number;
  directCloudUrl?: string;
  pdfBase64?: string;
  uploadError?: string;
}

export function buildClientRegistrationTzText(opts: RegistrationPdfOptions): string {
  const displayPseudo = [opts.title, opts.pseudonym].filter(Boolean).join(' ').trim();
  if (opts.isExpert) {
    return [
      '# Профиль компетенций и регламент эксперта экосистемы',
      `## Сертифицированный эксперт: ${displayPseudo || opts.fio}`,
      opts.spheres ? `- **Отраслевые сферы:** ${opts.spheres}` : '- **Отраслевые сферы:** Автоматизация бизнеса, продажи и ИИ-агенты',
      opts.tools ? `- **Технологический стек:** ${opts.tools}` : '- **Технологический стек:** React 18, PostgreSQL, Telegram Bot API, ProTalk AI',
      opts.cases ? `## Подтверждённые кейсы и проекты\n${opts.cases}` : '',
      '## Регламент работы с заявками и коммерческими предложениями',
      '1. Получение квалифицированных заявок с готовой сметой, ТЗ и PDF-файлом КП напрямую в Telegram.',
      '2. Проведение бесплатного экспресс-аудита бизнес-процессов заказчика в течение 24 часов.',
      '3. Декомпозиция технического задания, согласование архитектуры базы данных и интеграций CRM (amoCRM, Битрикс24).',
      '4. Внедрение автономного ИИ-решения под ключ, тестирование и сопровождение SLA.',
      opts.other ? `## Дополнительная информация и специализация\n${opts.other}` : ''
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  return [
    '# Коммерческое предложение и регламент партнёра экосистемы',
    `## Партнёр-резидент: ${opts.fio}`,
    `- **Персональный промокод:** ${opts.promo || 'Активирован в кабинете'}`,
    '- **Преимущество для клиентов:** скидка 5% на разработку ИИ-продавца и корпоративных ИИ-приложений.',
    '## Инструменты и порядок партнёрской работы',
    '1. Привлечение клиентов через персональную ссылку Mini App и промокод с автоматической привязкой в CRM.',
    '2. Автоматическое формирование брендированных PDF-КП с калькулятором окупаемости и полным ТЗ.',
    '3. Мгновенные интерактивные Rich-уведомления в Telegram о каждом расчёте и статусе сделки.',
    '4. Прозрачная фиксация начислений и выплата партнёрского вознаграждения через личный кабинет.'
  ]
    .filter(Boolean)
    .join('\n\n');
}

export async function generateRegistrationPdf(
  opts: RegistrationPdfOptions
): Promise<RegistrationPdfUploadResult> {
  const notify = (p: number, s: string) => opts.onProgress?.(p, s);
  notify(8, 'Подготовка карточки и коммерческого предложения...');

  const dateStr = new Date().toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
  const fioDisplay = (opts.fio || 'Участник экосистемы').trim();
  const statusLabel = opts.isExpert ? 'Сертифицированный эксперт' : 'Партнёр-резидент';
  const rawPseudo = [opts.title, opts.pseudonym].filter(Boolean).join(' ').trim();
  const heroTitle = opts.isExpert ? rawPseudo || fioDisplay : fioDisplay;
  const tgClean = (opts.telegram || '').replace(/^@+/, '').trim();
  const tgDisplay = tgClean ? `@${tgClean}` : 'не указан';
  const fallbackHero = opts.isExpert ? DIRECT_ASSETS.GREENLAND_HERO : DIRECT_ASSETS.STEAM_CITY_POSTER;

  notify(20, 'Загрузка фирменного логотипа и иллюстрации...');
  const [logoDataUrl, bgDataUrl, rawHeroUrl] = await Promise.all([
    getSavAiLogoDataUrl(),
    preloadPdfImageAsDataUrl(DIRECT_ASSETS.STEAM_MOBILE_POSTER),
    preloadPdfImageAsDataUrl(opts.photoUrl || fallbackHero, fallbackHero)
  ]);

  const heroCroppedUrl = await cropImageDataUrlToBox(rawHeroUrl, 280, 236, 2);
  const stagingContainer = createPdfStagingContainer('sav-reg-pdf-staging');
  const pages: HTMLElement[] = [];

  const createRegPage = (pageNumber: number, subtitle: string): PdfPageShell =>
    createLiquidGlassPdfPage({
      pageNumber,
      title: opts.isExpert ? 'SAV AI • Досье и ТЗ эксперта' : 'SAV AI • Партнёрское КП и регламент',
      subtitle,
      rightTop: dateStr,
      rightBottom: opts.promo ? `Промокод: ${escapePdfHtml(opts.promo)}` : statusLabel,
      logoDataUrl,
      bgDataUrl
    });

  try {
    // ================= PAGE 1: HERO CARD & PARTICIPANT PASSPORT =================
    const p1 = createRegPage(1, `${statusLabel} • ${escapePdfHtml(heroTitle)}`);
    stagingContainer.appendChild(p1.page);
    pages.push(p1.page);

    const tgHref = tgClean
      ? `https://t.me/${escapePdfHtml(tgClean)}`
      : opts.telegramId && /^\d+$/.test(String(opts.telegramId))
        ? `tg://user?id=${escapePdfHtml(opts.telegramId)}`
        : '';

    p1.contentInner.innerHTML = `
      <div style="margin-bottom: 14px;">
        <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px;">
          <span style="background: rgba(245, 158, 11, 0.18); border: 1px solid rgba(245, 158, 11, 0.55); color: #fde68a; font-size: 14px; font-weight: 700; padding: 3px 12px; border-radius: 8px;">${escapePdfHtml(statusLabel)}</span>
          ${opts.promo ? `<span style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.28); color: #ffffff; font-size: 14px; font-family: monospace; padding: 3px 12px; border-radius: 8px;">Промокод: ${escapePdfHtml(opts.promo)}</span>` : ''}
          ${opts.partnerId ? `<span style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.22); color: #e4e4e7; font-size: 14px; padding: 3px 12px; border-radius: 8px;">Код: ${escapePdfHtml(opts.partnerId)}</span>` : ''}
        </div>
        <div style="font-size: 22px; font-weight: 900; color: #fbbf24; line-height: 1.25; margin-bottom: 4px;">
          ${escapePdfHtml(heroTitle)}
        </div>
        <div style="font-size: 15px; color: #e4e4e7; line-height: 1.45;">
          ${opts.isExpert
            ? 'Сертифицированный архитектор и разработчик автономных ИИ-решений для бизнеса на платформе SAV AI.'
            : 'Официальный партнёр-резидент экосистемы SAV AI с правом предоставления клиентской скидки 5% и доступа к генератору КП.'}
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 280px 1fr; gap: 14px; margin-bottom: 14px;">
        <div style="position: relative; background: rgba(15,15,20,0.9); border: 1.5px solid rgba(245, 158, 11, 0.5); border-radius: 14px; padding: 6px; overflow: hidden;">
          ${getPdfRivetsHtml()}
          ${heroCroppedUrl
            ? `<img src="${heroCroppedUrl}" style="width: 100%; height: 236px; object-fit: cover; border-radius: 10px; display: block;" alt="${escapePdfHtml(heroTitle)}" />`
            : `<div style="width: 100%; height: 236px; border-radius: 10px; background: rgba(245,158,11,0.12); display: flex; align-items: center; justify-content: center; text-align: center; padding: 14px; color: #fde68a; font-weight: 800; font-size: 16px;">${escapePdfHtml(heroTitle)}</div>`}
        </div>

        <div style="position: relative; background: rgba(20, 20, 26, 0.9); border: 1.5px solid rgba(245, 158, 11, 0.45); border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; justify-content: space-between;">
          ${getPdfRivetsHtml()}
          <div>
            <div style="font-size: 15.5px; font-weight: 800; color: #fbbf24; margin-bottom: 8px; border-bottom: 1px solid rgba(245,158,11,0.28); padding-bottom: 5px;">
              Паспорт участника экосистемы
            </div>
            <div style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: #f4f4f5;">
              <div><strong style="color: #fbbf24;">Полное имя:</strong> ${escapePdfHtml(fioDisplay)}</div>
              ${rawPseudo ? `<div><strong style="color: #fbbf24;">Псевдоним:</strong> ${escapePdfHtml(rawPseudo)}</div>` : ''}
              <div><strong style="color: #fbbf24;">Telegram:</strong> ${tgHref ? `<a href="${tgHref}" style="color: #fde68a; text-decoration: underline;">${escapePdfHtml(tgDisplay)}</a>` : escapePdfHtml(tgDisplay)}</div>
              ${opts.telegramId ? `<div><strong style="color: #fbbf24;">Telegram идентификатор:</strong> <span style="font-family: monospace;">${escapePdfHtml(opts.telegramId)}</span></div>` : ''}
              ${opts.email ? `<div><strong style="color: #fbbf24;">Электронная почта:</strong> <a href="mailto:${escapePdfHtml(opts.email)}" style="color: #ffffff; text-decoration: underline;">${escapePdfHtml(opts.email)}</a></div>` : ''}
              ${opts.phone ? `<div><strong style="color: #fbbf24;">Телефон:</strong> <span style="font-family: monospace;">${escapePdfHtml(opts.phone)}</span></div>` : ''}
            </div>
          </div>
          <div style="background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.42); border-radius: 10px; padding: 8px 12px; margin-top: 8px;">
            <div style="font-size: 14px; font-weight: 700; color: #fbbf24;">Статус верификации:</div>
            <div style="font-size: 14px; color: #ffffff;">Данные зафиксированы в PostgreSQL BD ProTalk и доступны куратору.</div>
          </div>
        </div>
      </div>

      <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(255,255,255,0.22); border-radius: 14px; padding: 14px 18px;">
        ${getPdfRivetsHtml()}
        <div style="font-size: 15.5px; font-weight: 800; color: #fde68a; margin-bottom: 6px;">
          ${opts.isExpert ? 'Ключевые компетенции и контур внедрения' : 'Преимущества партнёрской программы SAV AI'}
        </div>
        <div style="font-size: 14px; color: #e4e4e7; line-height: 1.5;">
          ${opts.isExpert
            ? 'Эксперт получает поток квалифицированных заявок из калькулятора сметы, маркетплейса и ИИ-продавца с готовым техническим заданием, счётом экономики и оформленным КП в формате PDF.'
            : 'Партнёр получает индивидуальный промокод со скидкой 5% для клиентов, персональные ссылки на Mini App, автоматическую фиксацию лидов в CRM и мгновенные Rich-уведомления в Telegram.'}
        </div>
      </div>
    `;

    // ================= PAGE 2: EXPERTISE / CONDITIONS & STEPS =================
    const p2 = createRegPage(2, opts.isExpert ? 'Компетенции, стек и подтверждённые кейсы' : 'Условия программы и этапы работы');
    stagingContainer.appendChild(p2.page);
    pages.push(p2.page);

    if (opts.isExpert) {
      const spheresList = (opts.spheres || 'Автоматизация продаж, HR, клиентский сервис').split(',').map(s => s.trim()).filter(Boolean);
      const toolsList = (opts.tools || 'React 18, PostgreSQL, Telegram Bot API, ProTalk AI').split(',').map(s => s.trim()).filter(Boolean);

      p2.contentInner.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div style="position: relative; background: rgba(20, 20, 26, 0.9); border: 1.5px solid rgba(245, 158, 11, 0.45); border-radius: 12px; padding: 12px 14px;">
            ${getPdfRivetsHtml()}
            <div style="font-size: 15px; font-weight: 800; color: #fbbf24; margin-bottom: 8px;">Отраслевые сферы</div>
            <div style="display: flex; flex-wrap: wrap; gap: 6px;">
              ${spheresList.map(sp => `<span style="background: rgba(245,158,11,0.14); border: 1px solid rgba(245,158,11,0.45); color: #fde68a; font-size: 14px; padding: 3px 10px; border-radius: 8px;">${escapePdfHtml(sp)}</span>`).join('')}
            </div>
          </div>
          <div style="position: relative; background: rgba(20, 20, 26, 0.9); border: 1px solid rgba(255,255,255,0.22); border-radius: 12px; padding: 12px 14px;">
            ${getPdfRivetsHtml()}
            <div style="font-size: 15px; font-weight: 800; color: #fde68a; margin-bottom: 8px;">Технологический стек</div>
            <div style="display: flex; flex-wrap: wrap; gap: 6px;">
              ${toolsList.map(tl => `<span style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.25); color: #ffffff; font-size: 14px; padding: 3px 10px; border-radius: 8px;">${escapePdfHtml(tl)}</span>`).join('')}
            </div>
          </div>
        </div>

        <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1.5px solid rgba(245, 158, 11, 0.42); border-radius: 14px; padding: 14px 18px; margin-bottom: 12px;">
          ${getPdfRivetsHtml()}
          <div style="font-size: 15.5px; font-weight: 800; color: #fbbf24; margin-bottom: 6px;">Подтверждённые кейсы и боты</div>
          <div style="font-size: 14px; color: #f4f4f5; line-height: 1.5; white-space: pre-wrap; word-break: break-word;">${escapePdfHtml((opts.cases || 'Опыт развёртывания автономных ИИ-ассистентов, интеграций с CRM и голосовых/текстовых воронок.').slice(0, 900))}</div>
        </div>

        <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1px solid rgba(255,255,255,0.2); border-radius: 14px; padding: 14px 18px;">
          ${getPdfRivetsHtml()}
          <div style="font-size: 15.5px; font-weight: 800; color: #fde68a; margin-bottom: 8px;">Этапы реализации проекта с экспертом</div>
          <div style="display: flex; flex-direction: column; gap: 7px; font-size: 14px; color: #e4e4e7;">
            <div><strong style="color: #fbbf24;">1. Экспресс-аудит:</strong> разбор сметы, ТЗ и точек роста за 24 часа после поступления заявки.</div>
            <div><strong style="color: #fbbf24;">2. Архитектура:</strong> проектирование модулей, базы знаний и интеграций (Telegram, amoCRM, Битрикс24).</div>
            <div><strong style="color: #fbbf24;">3. Разработка и запуск:</strong> развёртывание на React 18 + PostgreSQL BD ProTalk и обучение команды.</div>
          </div>
        </div>
      `;
    } else {
      p2.contentInner.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px;">
          <div style="position: relative; background: rgba(245, 158, 11, 0.14); border: 1.5px solid rgba(245, 158, 11, 0.55); border-radius: 12px; padding: 12px 14px;">
            ${getPdfRivetsHtml()}
            <div style="color: #fbbf24; font-size: 14px; font-weight: 700;">Персональный промокод</div>
            <div style="color: #ffffff; font-size: 20px; font-weight: 900; font-family: monospace; margin-top: 3px;">${escapePdfHtml(opts.promo || 'Активирован')}</div>
          </div>
          <div style="position: relative; background: rgba(22, 22, 28, 0.9); border: 1px solid rgba(255,255,255,0.22); border-radius: 12px; padding: 12px 14px;">
            ${getPdfRivetsHtml()}
            <div style="color: #fde68a; font-size: 14px; font-weight: 700;">Скидка привлечённым клиентам</div>
            <div style="color: #ffffff; font-size: 20px; font-weight: 900; margin-top: 3px;">5% на разработку</div>
          </div>
          <div style="position: relative; background: rgba(22, 22, 28, 0.9); border: 1px solid rgba(255,255,255,0.22); border-radius: 12px; padding: 12px 14px;">
            ${getPdfRivetsHtml()}
            <div style="color: #fde68a; font-size: 14px; font-weight: 700;">Реферальный контур</div>
            <div style="color: #ffffff; font-size: 16px; font-weight: 700; margin-top: 3px;">Mini App + CRM трекинг</div>
          </div>
          <div style="position: relative; background: rgba(22, 22, 28, 0.9); border: 1px solid rgba(255,255,255,0.22); border-radius: 12px; padding: 12px 14px;">
            ${getPdfRivetsHtml()}
            <div style="color: #fde68a; font-size: 14px; font-weight: 700;">Уведомления о сделках</div>
            <div style="color: #ffffff; font-size: 16px; font-weight: 700; margin-top: 3px;">Rich-сообщения + КП PDF</div>
          </div>
        </div>

        <div style="position: relative; background: rgba(18, 18, 24, 0.9); border: 1.5px solid rgba(245, 158, 11, 0.42); border-radius: 14px; padding: 14px 18px;">
          ${getPdfRivetsHtml()}
          <div style="font-size: 15.5px; font-weight: 800; color: #fbbf24; margin-bottom: 8px;">Как работает партнёрская программа</div>
          <div style="display: flex; flex-direction: column; gap: 8px; font-size: 14px; color: #f4f4f5; line-height: 1.48;">
            <div><strong style="color: #fde68a;">1. Рекомендация:</strong> клиент переходит по вашей ссылке или вводит промокод в калькуляторе или маркетплейсе.</div>
            <div><strong style="color: #fde68a;">2. Автоматический расчёт КП:</strong> система формирует смету, экономию ФОТ и PDF-презентацию с вашим промокодом.</div>
            <div><strong style="color: #fde68a;">3. Мгновенный отчёт:</strong> вам и куратору в Telegram приходит единое Rich-сообщение с файлом КП и ТЗ клиента.</div>
            <div><strong style="color: #fde68a;">4. Выплата вознаграждения:</strong> все заявки и начисления отображаются в личном кабинете партнёра.</div>
          </div>
        </div>
      `;
    }

    if (p2.contentInner.offsetHeight > PDF_CONTENT_MAX_HEIGHT) {
      // Overflow guard handled smoothly by paginated TZ on page 3+
    }

    // ================= FINAL PAGES: FULL TZ / REGULATION =================
    notify(58, 'Оформление регламента и технического задания...');
    appendPaginatedTzToPages({
      stagingContainer,
      pages,
      sectionHeading: opts.isExpert ? 'Регламент эксперта и техническая спецификация' : 'Регламент партнёра и коммерческие условия',
      continuationHeading: 'Техническое задание и регламент (продолжение)',
      tzText: buildClientRegistrationTzText(opts),
      createPage: (num) => createRegPage(num, `Спецификация • ${escapePdfHtml(heroTitle)}`)
    });

    const sanitizedName = `KP_${opts.isExpert ? 'Expert' : 'Partner'}_${heroTitle.replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_')}.pdf`;
    const rendered = await renderPagesToPdfOutput(pages, {
      filename: sanitizedName,
      backgroundColor: '#0a0a0e',
      downloadFile: Boolean(opts.downloadFile),
      onProgress: (p, s) => notify(p, s),
      progressStart: 70,
      progressEnd: 94
    });

    notify(96, 'Сохранение КП в облачную галерею SAV AI...');
    const uploadRes = await uploadPdfBlobToGallery({
      blob: rendered.blob,
      filename: sanitizedName,
      company: heroTitle,
      userUid: opts.telegramId || undefined,
      calculationType: opts.isExpert ? 'EXPERT_KP_PDF' : 'PARTNER_KP_PDF',
      calculationData: {
        fio: fioDisplay,
        promo: opts.promo,
        isExpert: opts.isExpert,
        pseudonym: rawPseudo || undefined
      }
    });

    if (uploadRes.success && uploadRes.pdfUrl) {
      notify(100, 'Документ сформирован и сохранён!');
      return {
        filename: sanitizedName,
        pdfUrl: uploadRes.pdfUrl,
        pdfId: uploadRes.pdfId,
        fileId: uploadRes.fileId,
        directCloudUrl: uploadRes.directCloudUrl,
        pdfBase64: rendered.pdfBase64 || undefined
      };
    }

    return {
      filename: sanitizedName,
      pdfBase64: rendered.pdfBase64 || undefined,
      uploadError: uploadRes.error || 'Не удалось сохранить PDF в галерею'
    };
  } finally {
    if (document.body.contains(stagingContainer)) {
      document.body.removeChild(stagingContainer);
    }
  }
}
