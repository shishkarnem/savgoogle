import {
  PDF_CONTENT_MAX_HEIGHT,
  PdfPageShell,
  escapePdfHtml,
  getPdfRivetsHtml
} from './pdfTheme';

export interface TzDomElement {
  kind: 'heading' | 'item' | 'spacer';
  html: string;
}

function cleanBoilerplateAndHtml(raw: string): string {
  if (!raw) return '';
  let text = String(raw)
    .replace(/<\/?details[^>]*>/gi, '\n')
    .replace(/<\/?summary[^>]*>/gi, '\n')
    .replace(/\f/g, '\n')
    .replace(/<!--\s*page\s*break\s*-->/gi, '\n')
    .replace(/<div[^>]*page-break[^>]*>[\s\S]*?<\/div>/gi, '\n')
    .replace(/\[\s*Разрыв\s+страницы\s*\]/gi, '\n')
    .replace(/^[-—_]{3,}\s*(?:Разрыв\s+страницы)?\s*[-—_]{3,}$/gim, '')
    .replace(/^info\|#\|.*?\|#\|/gi, '')
    .replace(/info\|#\|/gi, '')
    .replace(/\|#\|/gi, '')
    .replace(/Материалы и видеообзор решения[\s\S]*?(?=<\/div>|$)/gi, '')
    .replace(/ТАРИФЫ ОТЛИЧАЮТСЯ ФУНКЦИОНАЛОМ[\s\S]*?(?=<\/div>|$)/gi, '')
    .replace(/Подробнее на вкладке Тарифы[\s\S]*?(?=<\/div>|$)/gi, '')
    .replace(/Вы можете подобрать любой удобный Тариф на выбор:[\s\S]*?(?=<\/div>|$)/gi, '')
    .replace(/Либо заказать БЕСПЛАТНЫЙ АУДИТ вашей текущей системы[\s\S]*?(?=<\/div>|$)/gi, '')
    .replace(/Консультация по ссылке[\s\S]*?(?=<\/div>|$)/gi, '')
    .replace(/Примеры ботов в плейлисте VK[\s\S]*?(?=<\/div>|$)/gi, '')
    .replace(/Примеры ботов в плейлисте YouTube[\s\S]*?(?=<\/div>|$)/gi, '');

  // Convert common HTML tags to clean markdown-like lines while preserving meaningful structure
  text = text
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
    .replace(/<h[4-6][^>]*>([\s\S]*?)<\/h[4-6]>/gi, '\n#### $1\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n• $1\n')
    .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, '**$1**')
    .replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, '_$1_')
    .replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, '_$1_')
    .replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|ul|ol|section|article|tr)[^>]*>/gi, '\n')
    .replace(/<td[^>]*>([\s\S]*?)<\/td>/gi, ' $1 | ')
    .replace(/<th[^>]*>([\s\S]*?)<\/th>/gi, ' **$1** | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');

  return text
    .replace(/^(?:\s*[-*_]\s*){3,}$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatInlineTokens(escapedLine: string): string {
  return escapedLine
    .replace(/\*\*([^*]+)\*\*/g, '<strong style="color: #ffffff; font-weight: 700;">$1</strong>')
    .replace(/(?<!\w)_([^_]+)_(?!\w)/g, '<em style="color: #fde68a;">$1</em>')
    .replace(
      /`([^`]+)`/g,
      '<code style="background: rgba(245, 158, 11, 0.16); padding: 1px 6px; border-radius: 4px; font-family: monospace; font-size: 14px; color: #fbbf24;">$1</code>'
    )
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" style="color: #fbbf24; text-decoration: underline;">$1</a>'
    );
}

function splitLongParagraph(line: string, maxChars = 460): string[] {
  if (line.length <= maxChars) return [line];
  const chunks: string[] = [];
  let rest = line;
  while (rest.length > maxChars) {
    let idx = rest.lastIndexOf('. ', maxChars);
    if (idx < maxChars * 0.45) idx = rest.lastIndexOf(' ', maxChars);
    if (idx < maxChars * 0.35) idx = maxChars;
    else if (rest[idx] === '.') idx += 1;
    chunks.push(rest.slice(0, idx).trim());
    rest = rest.slice(idx).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

/**
 * Converts long Markdown/HTML Technical Assignment text into granular line-by-line DOM items
 * with guaranteed minimum 14px font size so dynamic pagination distributes cleanly across A4 pages.
 */
export function parseRichTextToTzElements(rawText: string): TzDomElement[] {
  const cleaned = cleanBoilerplateAndHtml(rawText);
  if (!cleaned) return [];

  const rawLines = cleaned.split(/\r?\n/);
  const elements: TzDomElement[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (elements.length > 0 && elements[elements.length - 1].kind !== 'spacer') {
        elements.push({ kind: 'spacer', html: '<div style="height: 5px;"></div>' });
      }
      continue;
    }

    if (/^#\s+/.test(trimmed)) {
      const h = formatInlineTokens(escapePdfHtml(trimmed.replace(/^#\s+/, '').trim()));
      elements.push({
        kind: 'heading',
        html: `<div style="font-size: 16.5px; font-weight: 800; color: #fbbf24; margin: 6px 0 4px 0; border-bottom: 1.5px solid rgba(245, 158, 11, 0.38); padding-bottom: 4px; line-height: 1.3;">${h}</div>`
      });
      continue;
    }

    if (/^##\s+/.test(trimmed)) {
      const h = formatInlineTokens(escapePdfHtml(trimmed.replace(/^##\s+/, '').trim()));
      elements.push({
        kind: 'heading',
        html: `<div style="font-size: 15.5px; font-weight: 800; color: #fde68a; margin: 6px 0 4px 0; border-bottom: 1px solid rgba(245, 158, 11, 0.25); padding-bottom: 3px; line-height: 1.3;">${h}</div>`
      });
      continue;
    }

    if (/^###\s+/.test(trimmed)) {
      const h = formatInlineTokens(escapePdfHtml(trimmed.replace(/^###\s+/, '').trim()));
      elements.push({
        kind: 'heading',
        html: `<div style="font-size: 15px; font-weight: 700; color: #fbbf24; margin: 5px 0 3px 0; line-height: 1.35;">${h}</div>`
      });
      continue;
    }

    if (/^####\s+/.test(trimmed)) {
      const h = formatInlineTokens(escapePdfHtml(trimmed.replace(/^####\s+/, '').trim()));
      elements.push({
        kind: 'heading',
        html: `<div style="font-size: 14.5px; font-weight: 700; color: #ffffff; margin: 4px 0 2px 0; line-height: 1.35;">${h}</div>`
      });
      continue;
    }

    if (trimmed.startsWith('>')) {
      const q = formatInlineTokens(escapePdfHtml(trimmed.replace(/^>\s*/, '').trim()));
      elements.push({
        kind: 'item',
        html: `<div style="border-left: 3px solid #fbbf24; padding-left: 12px; margin: 4px 0; color: #e4e4e7; font-style: italic; font-size: 14px; line-height: 1.48; word-break: break-word;">${q}</div>`
      });
      continue;
    }

    if (/^[-*•✦🔹✅⚡📌⭐—]\s+/.test(trimmed)) {
      const itemBody = formatInlineTokens(escapePdfHtml(trimmed.replace(/^[-*•✦🔹✅⚡📌⭐—]\s+/, '').replace(/[;,]+$/, '').trim()));
      elements.push({
        kind: 'item',
        html: `<div style="display: flex; align-items: flex-start; gap: 8px; margin: 2px 0 3px 0; line-height: 1.46;"><span style="color: #fbbf24; font-weight: 800; font-size: 14px; line-height: 1.46; flex-shrink: 0;">•</span><span style="flex: 1; min-width: 0; color: #f4f4f5; font-size: 14px; line-height: 1.46; word-break: break-word; overflow-wrap: anywhere;">${itemBody}</span></div>`
      });
      continue;
    }

    const numMatch = trimmed.match(/^(\d+)[\.\)]\s+(.*)$/);
    if (numMatch) {
      const num = numMatch[1];
      const itemBody = formatInlineTokens(escapePdfHtml(numMatch[2].replace(/[;,]+$/, '').trim()));
      elements.push({
        kind: 'item',
        html: `<div style="display: flex; align-items: flex-start; gap: 8px; margin: 2px 0 3px 0; line-height: 1.46;"><span style="color: #fbbf24; font-weight: 700; font-size: 14px; line-height: 1.46; min-width: 22px; flex-shrink: 0;">${num}.</span><span style="flex: 1; min-width: 0; color: #f4f4f5; font-size: 14px; line-height: 1.46; word-break: break-word; overflow-wrap: anywhere;">${itemBody}</span></div>`
      });
      continue;
    }

    const isShortColonHeading =
      trimmed.length < 75 &&
      (trimmed.endsWith(':') || /^(возможности|функции|преимущества|архитектура|сценарии|интеграции|описание|стек|результат|идеально подходит)/i.test(trimmed));

    if (isShortColonHeading) {
      elements.push({
        kind: 'heading',
        html: `<div style="font-size: 15px; font-weight: 800; color: #fde68a; margin: 5px 0 3px 0; line-height: 1.35;">${formatInlineTokens(escapePdfHtml(trimmed))}</div>`
      });
      continue;
    }

    for (const part of splitLongParagraph(trimmed)) {
      const p = formatInlineTokens(escapePdfHtml(part.replace(/[;,]+$/, '').trim()));
      elements.push({
        kind: 'item',
        html: `<div style="margin: 2px 0 4px 0; line-height: 1.48; color: #e4e4e7; font-size: 14px; word-break: break-word;">${p}</div>`
      });
    }
  }

  return elements;
}

function createTzCardShell(): { card: HTMLDivElement; body: HTMLDivElement } {
  const card = document.createElement('div');
  card.style.position = 'relative';
  card.style.background = 'rgba(18, 18, 24, 0.9)';
  card.style.border = '1.5px solid rgba(245, 158, 11, 0.42)';
  card.style.borderRadius = '14px';
  card.style.padding = '14px 18px';
  card.style.boxSizing = 'border-box';
  card.style.width = '100%';
  card.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.45)';
  card.innerHTML = getPdfRivetsHtml();

  const body = document.createElement('div');
  body.style.width = '100%';
  body.style.boxSizing = 'border-box';
  card.appendChild(body);
  return { card, body };
}

/**
 * Appends full Technical Assignment / Specification at the END of any KP PDF,
 * measuring real DOM heights in the A4 staging area and gracefully creating as many
 * continuation pages as required so ZERO text is clipped or truncated.
 */
export function appendPaginatedTzToPages(options: {
  stagingContainer: HTMLElement;
  pages: HTMLElement[];
  sectionHeading: string;
  continuationHeading?: string;
  tzText: string;
  createPage: (pageNumber: number) => PdfPageShell;
  maxContentHeight?: number;
}): void {
  const {
    stagingContainer,
    pages,
    sectionHeading,
    continuationHeading = 'Техническое задание (продолжение)',
    tzText,
    createPage,
    maxContentHeight = PDF_CONTENT_MAX_HEIGHT
  } = options;

  const elements = parseRichTextToTzElements(
    tzText || 'Техническое задание сформировано на платформе SAV AI и готово к реализации.'
  );
  if (elements.length === 0) return;

  const spawnTzPage = (isFirst: boolean): { shell: PdfPageShell; cardBody: HTMLDivElement } => {
    const pageNumber = pages.length + 1;
    const shell = createPage(pageNumber);
    stagingContainer.appendChild(shell.page);
    pages.push(shell.page);

    const titleEl = document.createElement('div');
    titleEl.style.fontSize = '16.5px';
    titleEl.style.fontWeight = '800';
    titleEl.style.color = '#fbbf24';
    titleEl.style.marginBottom = '10px';
    titleEl.style.lineHeight = '1.3';
    titleEl.textContent = isFirst ? sectionHeading : continuationHeading;
    shell.contentInner.appendChild(titleEl);

    const { card, body } = createTzCardShell();
    shell.contentInner.appendChild(card);
    return { shell, cardBody: body };
  };

  let current = spawnTzPage(true);

  for (let i = 0; i < elements.length; i++) {
    const elSpec = elements[i];

    // Skip trailing spacer at start of a fresh card
    if (elSpec.kind === 'spacer' && current.cardBody.children.length === 0) {
      continue;
    }

    const node = document.createElement('div');
    node.innerHTML = elSpec.html;
    const renderedNode = (node.firstElementChild as HTMLElement) || node;
    current.cardBody.appendChild(renderedNode);

    const isOverflow = current.shell.contentInner.offsetHeight > maxContentHeight;
    const hasExistingItems = current.cardBody.children.length > 1;

    if (isOverflow && hasExistingItems) {
      current.cardBody.removeChild(renderedNode);

      // If previous item in old card was an orphan heading right before breaking, move it to next page too
      let movedHeading: HTMLElement | null = null;
      if (current.cardBody.children.length > 1) {
        const prevChild = current.cardBody.lastElementChild as HTMLElement | null;
        if (prevChild?.dataset.tzKind === 'heading') {
          current.cardBody.removeChild(prevChild);
          movedHeading = prevChild;
        }
      }

      current = spawnTzPage(false);
      if (movedHeading) {
        current.cardBody.appendChild(movedHeading);
      }
      if (elSpec.kind !== 'spacer') {
        renderedNode.dataset.tzKind = elSpec.kind;
        current.cardBody.appendChild(renderedNode);
      }
      continue;
    }

    renderedNode.dataset.tzKind = elSpec.kind;

    // Prevent headings from sitting near bottom of page with zero room for the next item
    if (elSpec.kind === 'heading' && i + 1 < elements.length && current.cardBody.children.length > 1) {
      const remainingPx = maxContentHeight - current.shell.contentInner.offsetHeight;
      if (remainingPx < 36) {
        current.cardBody.removeChild(renderedNode);
        current = spawnTzPage(false);
        current.cardBody.appendChild(renderedNode);
      }
    }
  }
}
