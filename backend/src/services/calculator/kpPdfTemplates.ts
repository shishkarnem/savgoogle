import {
  SAV_AI_HERO_POSTER_URL,
  SAV_AI_LOGO_URL,
  createCyrillicJsPdf,
  drawCardRivets,
  drawFittedImageInBox,
  loadPdfRasterAsset,
  paintLiquidGlassPageShell,
  PdfRasterAsset
} from './kpPdfImageLoader';

export interface ServerRegistrationPdfInput {
  fio: string;
  statusLabel: string;
  isExpert: boolean;
  promo?: string;
  telegram?: string;
  telegramId?: string | number | null;
  email?: string;
  phone?: string;
  displayPseudo?: string;
  spheres?: string;
  tools?: string;
  cases?: string;
  other?: string;
  photoUrl?: string | null;
  tzText: string;
}

export interface ServerCommercialPdfInput {
  title: string;
  subtitle: string;
  category?: string;
  companyName: string;
  clientName: string;
  contactText: string;
  channel?: string;
  imageUrl?: string | null;
  priceText?: string;
  paymentModelText?: string;
  savingsText?: string;
  paybackText?: string;
  expertName?: string;
  promoCode?: string;
  metaRows: Array<[string, string]>;
  kpiBoxes: Array<{ label: string; value: string; accent?: boolean }>;
  calculationRows?: Array<{ label: string; value: string; accent?: boolean }>;
  features: string[];
  tzText: string;
}

function drawGlassBox(
  doc: any,
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: { accent?: boolean; radius?: number }
): void {
  const accent = Boolean(opts?.accent);
  const radius = opts?.radius ?? 8;
  if (accent) {
    doc.setFillColor(34, 26, 14);
    doc.setDrawColor(245, 158, 11);
    doc.setLineWidth(1.0);
  } else {
    doc.setFillColor(18, 20, 28);
    doc.setDrawColor(161, 161, 175);
    doc.setLineWidth(0.65);
  }
  doc.roundedRect(x, y, w, h, radius, radius, 'FD');
  drawCardRivets(doc, x, y, w, h);
}

function drawMarkdownTzPages(opts: {
  doc: any;
  fontName: string;
  pageWidth: number;
  pageHeight: number;
  startPageNum: number;
  sectionTitle: string;
  tzText: string;
  shellHeader: { title: string; subtitle: string; rightTop: string; rightBottom?: string; logo: PdfRasterAsset | null };
}): void {
  const { doc, fontName, pageWidth, pageHeight, tzText, sectionTitle, shellHeader } = opts;
  const margin = 32;
  const contentWidth = pageWidth - margin * 2;
  const innerX = margin + 16;
  const innerW = contentWidth - 32;
  const maxY = pageHeight - 58;

  let pageNum = opts.startPageNum;
  const spawnPage = (isFirst: boolean): number => {
    doc.addPage();
    let y = paintLiquidGlassPageShell({
      doc,
      fontName,
      pageWidth,
      pageHeight,
      pageNum,
      title: shellHeader.title,
      subtitle: shellHeader.subtitle,
      rightTop: shellHeader.rightTop,
      rightBottom: shellHeader.rightBottom,
      logo: shellHeader.logo
    });

    doc.setFont(fontName, 'bold');
    doc.setFontSize(14);
    doc.setTextColor(251, 191, 36);
    doc.text(isFirst ? sectionTitle : `${sectionTitle} (продолжение)`, margin, y + 6);
    y += 18;

    drawGlassBox(doc, margin, y, contentWidth, maxY - y, { accent: true, radius: 10 });
    return y + 18;
  };

  let y = spawnPage(true);
  const lines = String(tzText || 'Техническое задание сформировано на платформе SAV AI.')
    .replace(/\r\n/g, '\n')
    .split('\n');

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      y += 6;
      continue;
    }

    const isH1 = /^#\s+/.test(trimmed);
    const isH2 = /^##\s+/.test(trimmed);
    const isH3 = /^#{3,6}\s+/.test(trimmed);
    const isBullet = /^[-*•✦🔹✅⚡📌⭐—]\s+/.test(trimmed);
    const numMatch = trimmed.match(/^(\d+[\.\)])\s+(.*)$/);
    const isQuote = trimmed.startsWith('>');

    let cleanText = trimmed
      .replace(/^#+\s*/, '')
      .replace(/^[-*•✦🔹✅⚡📌⭐—]\s+/, '')
      .replace(/^>\s*/, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1');

    if (numMatch) {
      cleanText = `${numMatch[1]} ${numMatch[2].replace(/\*\*([^*]+)\*\*/g, '$1')}`;
    } else if (isBullet) {
      cleanText = `• ${cleanText}`;
    }

    const fontSize = isH1 ? 13 : isH2 ? 12 : isH3 ? 11.2 : 10.2;
    const lineHeight = isH1 ? 17 : isH2 ? 16 : 14.5;
    const isBold = isH1 || isH2 || isH3;

    doc.setFont(fontName, isBold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);

    const textW = isQuote ? innerW - 14 : innerW;
    const wrapped: string[] = doc.splitTextToSize(cleanText, textW);

    for (let li = 0; li < wrapped.length; li++) {
      if (y + lineHeight > maxY - 12) {
        pageNum++;
        y = spawnPage(false);
        doc.setFont(fontName, isBold ? 'bold' : 'normal');
        doc.setFontSize(fontSize);
      }

      if (isH1) doc.setTextColor(251, 191, 36);
      else if (isH2) doc.setTextColor(253, 230, 138);
      else if (isH3) doc.setTextColor(255, 255, 255);
      else if (isQuote) doc.setTextColor(228, 228, 231);
      else doc.setTextColor(244, 244, 245);

      if (isQuote && li === 0) {
        doc.setDrawColor(251, 191, 36);
        doc.setLineWidth(2);
        doc.line(innerX + 2, y - 9, innerX + 2, y + wrapped.length * lineHeight - 6);
      }

      doc.text(wrapped[li], isQuote ? innerX + 10 : innerX, y);
      y += lineHeight;
    }

    if (isH1 || isH2) {
      if (y < maxY - 14) {
        doc.setDrawColor(245, 158, 11);
        doc.setLineWidth(0.5);
        doc.line(innerX, y - lineHeight + 13, innerX + innerW, y - lineHeight + 13);
      }
      y += 4;
    } else {
      y += 2;
    }
  }
}

export async function buildServerRegistrationLiquidGlassPdf(input: ServerRegistrationPdfInput): Promise<Buffer> {
  const [logo, heroAsset] = await Promise.all([
    loadPdfRasterAsset(SAV_AI_LOGO_URL),
    loadPdfRasterAsset(input.photoUrl || SAV_AI_HERO_POSTER_URL, SAV_AI_HERO_POSTER_URL)
  ]);

  const { doc, fontName, pageWidth, pageHeight } = createCyrillicJsPdf();
  const margin = 32;
  const contentWidth = pageWidth - margin * 2;
  const dateStr = new Date().toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric' });
  const heroTitle = input.isExpert ? (input.displayPseudo || input.fio) : input.fio;

  const shellHeader = {
    title: input.isExpert ? 'SAV AI • Досье и ТЗ эксперта' : 'SAV AI • Партнёрское КП и регламент',
    subtitle: `${input.statusLabel} • ${heroTitle}`,
    rightTop: dateStr,
    rightBottom: input.promo ? `Промокод: ${input.promo}` : input.statusLabel,
    logo
  };

  // ================= PAGE 1: HERO, VISUAL & EXECUTIVE PASSPORT =================
  let y = paintLiquidGlassPageShell({ doc, fontName, pageWidth, pageHeight, pageNum: 1, ...shellHeader });

  // Status badges row
  const badges = [input.statusLabel, input.promo ? `Промокод: ${input.promo}` : '', 'SAV AI • Верифицирован'].filter(Boolean);
  let bx = margin;
  for (let i = 0; i < badges.length; i++) {
    const label = badges[i];
    doc.setFont(fontName, 'bold');
    doc.setFontSize(9.5);
    const bw = Math.min(200, doc.getTextWidth(label) + 18);
    if (i === 0) {
      doc.setFillColor(42, 30, 12);
      doc.setDrawColor(245, 158, 11);
      doc.setTextColor(253, 230, 138);
    } else {
      doc.setFillColor(24, 26, 36);
      doc.setDrawColor(161, 161, 175);
      doc.setTextColor(255, 255, 255);
    }
    doc.roundedRect(bx, y, bw, 20, 6, 6, 'FD');
    doc.text(label, bx + 9, y + 13.5);
    bx += bw + 8;
  }
  y += 30;

  // Main Headline
  doc.setFont(fontName, 'bold');
  doc.setFontSize(17);
  doc.setTextColor(251, 191, 36);
  doc.text(heroTitle, margin, y + 8, { maxWidth: contentWidth });
  y += 22;

  doc.setFont(fontName, 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(228, 228, 231);
  const introSub = input.isExpert
    ? 'Сертифицированный архитектор и разработчик автономных ИИ-решений для бизнеса на платформе SAV AI.'
    : 'Официальный партнёр-резидент экосистемы SAV AI со скидкой 5% для клиентов и автогенерацией КП.';
  const subLines: string[] = doc.splitTextToSize(introSub, contentWidth);
  doc.text(subLines, margin, y + 6);
  y += subLines.length * 14 + 12;

  // Two-column row: Left Hero Image (200pt) | Right Passport Card
  const leftW = 200;
  const gap = 12;
  const rightX = margin + leftW + gap;
  const rightW = contentWidth - leftW - gap;
  const topBlockH = 215;

  drawGlassBox(doc, margin, y, leftW, topBlockH, { accent: true, radius: 10 });
  if (heroAsset) {
    drawFittedImageInBox(doc, heroAsset, margin + 8, y + 8, leftW - 16, topBlockH - 16, 'contain');
  }

  drawGlassBox(doc, rightX, y, rightW, topBlockH, { accent: false, radius: 10 });
  doc.setFont(fontName, 'bold');
  doc.setFontSize(12);
  doc.setTextColor(251, 191, 36);
  doc.text('Паспорт участника экосистемы', rightX + 14, y + 22);
  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(0.6);
  doc.line(rightX + 14, y + 29, rightX + rightW - 14, y + 29);

  const passRows: Array<[string, string]> = [
    ['ФИО', input.fio || 'Не указано'],
    ['Статус', input.statusLabel],
    ['Промокод', input.promo || '—'],
    ['Telegram', input.telegram || 'не указан'],
    ['Telegram ID', input.telegramId ? String(input.telegramId) : 'не указан'],
    ['Email', input.email || '—'],
    ['Телефон', input.phone || '—']
  ];
  if (input.isExpert && input.displayPseudo) passRows.splice(1, 0, ['Псевдоним', input.displayPseudo]);

  let py = y + 46;
  for (const [lbl, val] of passRows) {
    doc.setFont(fontName, 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(251, 191, 36);
    doc.text(`${lbl}:`, rightX + 14, py);
    doc.setFont(fontName, 'normal');
    doc.setTextColor(255, 255, 255);
    const valLines = doc.splitTextToSize(String(val), rightW - 110);
    doc.text(valLines[0] || '—', rightX + 102, py);
    py += 20;
  }
  y += topBlockH + 14;

  // Overview Summary Card
  drawGlassBox(doc, margin, y, contentWidth, 92, { accent: true, radius: 10 });
  doc.setFont(fontName, 'bold');
  doc.setFontSize(12);
  doc.setTextColor(253, 230, 138);
  doc.text(input.isExpert ? 'Контур работы сертифицированного эксперта' : 'Условия и преимущества партнёра SAV AI', margin + 16, y + 22);
  doc.setFont(fontName, 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(244, 244, 245);
  const overviewTxt = input.isExpert
    ? 'Эксперт получает квалифицированные заявки из ИИ-калькулятора сметы, маркетплейса и ИИ-продавца с готовым ТЗ, сметой ROI и оформленным КП в формате PDF, а также приоритетное подключение к клиентам.'
    : 'Партнёр получает индивидуальный промокод (скидка 5% клиенту), отслеживание переходов в Mini App и автоматические Rich-уведомления в Telegram по каждому расчёту сметы и заявке.';
  doc.text(doc.splitTextToSize(overviewTxt, contentWidth - 32), margin + 16, y + 42);
  y += 108;

  // Highlighted KPI cards at bottom of Page 1
  const kpiW = (contentWidth - 10) / 2;
  const kpis = input.isExpert
    ? [
        { k: 'Отраслевые сферы', v: input.spheres || 'Продажи, HR, сервис' },
        { k: 'Технологический стек', v: input.tools || 'React 18, PostgreSQL, Bot API' }
      ]
    : [
        { k: 'Персональный промокод', v: input.promo || 'Активирован' },
        { k: 'Клиентская скидка', v: '5% на разработку и внедрение' }
      ];
  kpis.forEach((item, idx) => {
    const kx = margin + idx * (kpiW + 10);
    drawGlassBox(doc, kx, y, kpiW, 68, { accent: idx === 0, radius: 10 });
    doc.setFont(fontName, 'bold');
    doc.setFontSize(10);
    doc.setTextColor(251, 191, 36);
    doc.text(item.k, kx + 14, y + 22);
    doc.setFont(fontName, 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(255, 255, 255);
    doc.text(doc.splitTextToSize(item.v, kpiW - 28).slice(0, 2), kx + 14, y + 40);
  });

  // ================= PAGE 2+: PAGINATED FULL TZ / REGULATION =================
  drawMarkdownTzPages({
    doc,
    fontName,
    pageWidth,
    pageHeight,
    startPageNum: 2,
    sectionTitle: input.isExpert ? 'Компетенции, кейсы и регламент эксперта' : 'Регламент партнёра и коммерческие условия',
    tzText: input.tzText,
    shellHeader
  });

  return Buffer.from(doc.output('arraybuffer'));
}

export async function buildServerCommercialLiquidGlassPdf(input: ServerCommercialPdfInput): Promise<Buffer> {
  const [logo, heroAsset] = await Promise.all([
    loadPdfRasterAsset(SAV_AI_LOGO_URL),
    loadPdfRasterAsset(input.imageUrl || SAV_AI_HERO_POSTER_URL, SAV_AI_HERO_POSTER_URL)
  ]);

  const { doc, fontName, pageWidth, pageHeight } = createCyrillicJsPdf();
  const margin = 32;
  const contentWidth = pageWidth - margin * 2;
  const dateStr = new Date().toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric' });

  const shellHeader = {
    title: 'SAV AI • Коммерческое предложение',
    subtitle: input.subtitle || `Заказчик: ${input.companyName}`,
    rightTop: dateStr,
    rightBottom: input.companyName,
    logo
  };

  // ================= PAGE 1: COVER, HERO IMAGE, PASSPORT & KPI =================
  let y = paintLiquidGlassPageShell({ doc, fontName, pageWidth, pageHeight, pageNum: 1, ...shellHeader });

  // Main Headline
  doc.setFont(fontName, 'bold');
  doc.setFontSize(16);
  doc.setTextColor(251, 191, 36);
  const headLines: string[] = doc.splitTextToSize(input.title, contentWidth);
  doc.text(headLines.slice(0, 2), margin, y + 8);
  y += Math.min(2, headLines.length) * 18 + 6;

  // Hero Image Box (16:9 concept visual + footer bar)
  const heroH = 212;
  drawGlassBox(doc, margin, y, contentWidth, heroH, { accent: true, radius: 10 });
  if (heroAsset) {
    drawFittedImageInBox(doc, heroAsset, margin + 8, y + 8, contentWidth - 16, heroH - 32, 'contain');
  }
  doc.setFillColor(24, 18, 10);
  doc.rect(margin + 14, y + heroH - 22, contentWidth - 28, 16, 'F');
  doc.setFont(fontName, 'bold');
  doc.setFontSize(8.6);
  doc.setTextColor(253, 230, 138);
  const heroFooterTxt = doc.splitTextToSize(
    `Визуальная концепция для «${input.companyName}» (16:9 • React 18 + BD ProTalk)`,
    contentWidth - 38
  )[0];
  doc.text(heroFooterTxt || '', margin + 18, y + heroH - 11);
  y += heroH + 10;

  // Executive Passport Card
  const passportRows = input.metaRows.slice(0, 10);
  const rowCount = Math.ceil(passportRows.length / 2);
  const passportH = Math.max(88, 34 + rowCount * 20);
  drawGlassBox(doc, margin, y, contentWidth, passportH, { accent: false, radius: 10 });
  doc.setFont(fontName, 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(251, 191, 36);
  doc.text('Паспорт коммерческого предложения', margin + 14, y + 19);
  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(0.6);
  doc.line(margin + 14, y + 25, pageWidth - margin - 14, y + 25);

  const halfW = (contentWidth - 36) / 2;
  passportRows.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const rx = margin + 14 + col * (halfW + 8);
    const ry = y + 40 + row * 19;
    doc.setFont(fontName, 'bold');
    doc.setFontSize(9.1);
    doc.setTextColor(251, 191, 36);
    const labelStr = `${label}:`;
    doc.text(labelStr, rx, ry);
    const labelW = doc.getTextWidth(labelStr) + 6;
    doc.setFont(fontName, 'normal');
    doc.setTextColor(255, 255, 255);
    const clipped = doc.splitTextToSize(String(val || '—'), Math.max(60, halfW - labelW - 4))[0] || '—';
    doc.text(clipped, rx + labelW, ry);
  });
  y += passportH + 10;

  // KPI Grid (supports 1..6 cards cleanly, full width when single card on last row)
  const kpis = input.kpiBoxes.slice(0, 6);
  if (kpis.length > 0) {
    const rowsTotal = Math.ceil(kpis.length / 2);
    const availH = pageHeight - 46 - y;
    const boxH = Math.min(54, Math.max(40, Math.floor((availH - (rowsTotal - 1) * 7) / rowsTotal)));
    const halfKpiW = (contentWidth - 10) / 2;
    kpis.forEach((box, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const isOddLast = idx === kpis.length - 1 && kpis.length % 2 === 1;
      const w = isOddLast ? contentWidth : halfKpiW;
      const bx = margin + col * (halfKpiW + 10);
      const by = y + row * (boxH + 7);
      if (by + boxH > pageHeight - 42) return;
      drawGlassBox(doc, bx, by, w, boxH, { accent: Boolean(box.accent), radius: 9 });
      doc.setFont(fontName, 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(box.accent ? 251 : 212, box.accent ? 191 : 212, box.accent ? 36 : 216);
      doc.text(box.label, bx + 12, by + 17);
      doc.setFont(fontName, 'bold');
      doc.setFontSize(12.5);
      doc.setTextColor(255, 255, 255);
      doc.text(String(box.value), bx + 12, by + 35, { maxWidth: w - 24 });
    });
  }

  // ================= PAGE 2+: CALCULATION BREAKDOWN, MODULES & GUARANTEES =================
  const calcRows = Array.isArray(input.calculationRows) ? input.calculationRows : [];
  const featureItems = Array.isArray(input.features) ? input.features.filter(Boolean) : [];
  let nextPageNum = 2;

  if (calcRows.length > 0 || featureItems.length > 0) {
    doc.addPage();
    let y2 = paintLiquidGlassPageShell({
      doc,
      fontName,
      pageWidth,
      pageHeight,
      pageNum: nextPageNum,
      ...shellHeader,
      subtitle: calcRows.length > 0
        ? 'Финансовый расчёт, модули и гарантии'
        : 'Функциональные модули и гарантии'
    });
    nextPageNum++;

    const page2MaxY = pageHeight - 52;

    if (calcRows.length > 0) {
      doc.setFont(fontName, 'bold');
      doc.setFontSize(13.5);
      doc.setTextColor(251, 191, 36);
      doc.text('1. Детальный расчёт сметы и окупаемости (ROI)', margin, y2 + 6);
      y2 += 16;

      const calcHalfW = (contentWidth - 10) / 2;
      const calcBoxH = 38;
      for (let i = 0; i < calcRows.length; i++) {
        const cr = calcRows[i];
        const col = i % 2;
        const row = Math.floor(i / 2);
        const isOddLast = i === calcRows.length - 1 && calcRows.length % 2 === 1;
        const w = isOddLast ? contentWidth : calcHalfW;
        const cx = margin + col * (calcHalfW + 10);
        const cy = y2 + row * (calcBoxH + 6);
        drawGlassBox(doc, cx, cy, w, calcBoxH, { accent: Boolean(cr.accent), radius: 7 });
        doc.setFont(fontName, 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(cr.accent ? 251 : 200, cr.accent ? 191 : 200, cr.accent ? 36 : 210);
        doc.text(cr.label, cx + 10, cy + 14, { maxWidth: w - 20 });
        doc.setFont(fontName, 'bold');
        doc.setFontSize(10.8);
        doc.setTextColor(255, 255, 255);
        doc.text(String(cr.value), cx + 10, cy + 29, { maxWidth: w - 20 });
      }
      const calcRowLines = Math.ceil(calcRows.length / 2);
      y2 += calcRowLines * (calcBoxH + 6) + 10;
    }

    if (featureItems.length > 0) {
      const modTitle = calcRows.length > 0
        ? `2. Ключевые модули и возможности решения (${featureItems.length} шт.)`
        : `Ключевые модули и возможности решения (${featureItems.length} шт.)`;
      doc.setFont(fontName, 'bold');
      doc.setFontSize(13.5);
      doc.setTextColor(251, 191, 36);
      doc.text(modTitle, margin, y2 + 6);
      y2 += 16;

      for (let i = 0; i < featureItems.length; i++) {
        const fText = String(featureItems[i])
          .replace(/^\s*(?:\d+[\.\)]\s*)+/, '')
          .replace(/\*\*([^*]+)\*\*/g, '$1')
          .trim();
        const wrapped: string[] = doc.splitTextToSize(fText, contentWidth - 46);
        const cardH = Math.max(34, wrapped.length * 13.5 + 16);
        if (y2 + cardH > page2MaxY) {
          doc.addPage();
          y2 = paintLiquidGlassPageShell({
            doc,
            fontName,
            pageWidth,
            pageHeight,
            pageNum: nextPageNum,
            ...shellHeader,
            subtitle: 'Ключевые модули решения (продолжение) и гарантии'
          });
          nextPageNum++;
          doc.setFont(fontName, 'bold');
          doc.setFontSize(13.5);
          doc.setTextColor(251, 191, 36);
          doc.text('Ключевые модули решения (продолжение)', margin, y2 + 6);
          y2 += 16;
        }
        drawGlassBox(doc, margin, y2, contentWidth, cardH, { accent: i % 2 === 0, radius: 8 });
        doc.setFont(fontName, 'bold');
        doc.setFontSize(10);
        doc.setTextColor(251, 191, 36);
        doc.text(`${i + 1}.`, margin + 12, y2 + 18);
        doc.setFont(fontName, 'normal');
        doc.setTextColor(255, 255, 255);
        doc.text(wrapped, margin + 28, y2 + 18);
        y2 += cardH + 6;
      }
    }

    const guaranteesH = 98;
    if (y2 + guaranteesH > page2MaxY) {
      doc.addPage();
      y2 = paintLiquidGlassPageShell({
        doc,
        fontName,
        pageWidth,
        pageHeight,
        pageNum: nextPageNum,
        ...shellHeader,
        subtitle: 'Архитектурный стек и гарантии платформы SAV AI'
      });
      nextPageNum++;
    }

    drawGlassBox(doc, margin, y2 + 4, contentWidth, guaranteesH, { accent: true, radius: 10 });
    doc.setFont(fontName, 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(253, 230, 138);
    doc.text('Архитектурный стек и гарантии платформы SAV AI', margin + 14, y2 + 22);
    doc.setFont(fontName, 'normal');
    doc.setFontSize(9.8);
    doc.setTextColor(244, 244, 245);
    [
      '• Интерфейс: React 18 в стиле Liquid Glass Apple с адаптацией под ПК и смартфоны.',
      '• База данных: PostgreSQL BD ProTalk с серверной фиксацией заявок и смет.',
      '• Интеграции: Telegram Bot API, amoCRM, Битрикс24, онлайн-чат и автоуведомления.',
      '• Гарантии: фиксация сроков, стоимости и SLA-сопровождения 24/7.'
    ].forEach((g, idx) => doc.text(g, margin + 14, y2 + 40 + idx * 14));
  }

  // ================= PAGE 3+: PAGINATED FULL TZ =================
  drawMarkdownTzPages({
    doc,
    fontName,
    pageWidth,
    pageHeight,
    startPageNum: nextPageNum,
    sectionTitle: 'Подробное техническое задание и спецификация',
    tzText: input.tzText,
    shellHeader
  });

  return Buffer.from(doc.output('arraybuffer'));
}
