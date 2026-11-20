import jsPDF from 'jspdf';
import { renderPdfPageToCanvas, verifyPdfBlobValid } from '../pdfLogoHelper';

export const PDF_PAGE_WIDTH = 794;
export const PDF_PAGE_HEIGHT = 1123;
export const PDF_CONTENT_MAX_HEIGHT = 910;

export function escapePdfHtml(raw: unknown): string {
  if (raw === undefined || raw === null) return '';
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getPdfRivetsHtml(): string {
  const r =
    'position: absolute; width: 7px; height: 7px; border-radius: 50%; ' +
    'background: radial-gradient(circle at 35% 35%, #fde68a, #d97706 70%, #78350f 100%); ' +
    'box-shadow: 1px 1px 2px rgba(0,0,0,0.85); opacity: 0.85; z-index: 5; pointer-events: none;';
  return `
    <div style="${r} top: 6px; left: 6px;"></div>
    <div style="${r} top: 6px; right: 6px;"></div>
    <div style="${r} bottom: 6px; left: 6px;"></div>
    <div style="${r} bottom: 6px; right: 6px;"></div>
  `;
}

export function createPdfStagingContainer(id = 'sav-pdf-staging'): HTMLDivElement {
  const container = document.createElement('div');
  container.id = id;
  container.style.position = 'fixed';
  container.style.left = '-14000px';
  container.style.top = '0px';
  container.style.width = `${PDF_PAGE_WIDTH}px`;
  container.style.pointerEvents = 'none';
  container.style.zIndex = '-1000';
  container.style.overflow = 'visible';
  container.style.boxSizing = 'border-box';
  container.style.fontFamily =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  container.style.color = '#ffffff';
  document.body.appendChild(container);
  return container;
}

export interface PdfPageShellOptions {
  pageNumber: number;
  title: string;
  subtitle: string;
  rightTop: string;
  rightBottom?: string;
  logoDataUrl: string;
  bgDataUrl?: string | null;
}

export interface PdfPageShell {
  page: HTMLDivElement;
  content: HTMLDivElement;
  contentInner: HTMLDivElement;
}

export function createLiquidGlassPdfPage(opts: PdfPageShellOptions): PdfPageShell {
  const page = document.createElement('div');
  page.style.width = `${PDF_PAGE_WIDTH}px`;
  page.style.height = `${PDF_PAGE_HEIGHT}px`;
  page.style.minHeight = `${PDF_PAGE_HEIGHT}px`;
  page.style.maxHeight = `${PDF_PAGE_HEIGHT}px`;
  page.style.boxSizing = 'border-box';
  page.style.padding = '26px 32px 22px 32px';
  page.style.position = 'relative';
  page.style.display = 'flex';
  page.style.flexDirection = 'column';
  page.style.justifyContent = 'space-between';
  page.style.overflow = 'hidden';
  page.style.color = '#ffffff';
  page.style.fontFamily =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  page.style.fontSize = '14px';
  page.style.lineHeight = '1.5';

  if (opts.bgDataUrl) {
    page.style.backgroundColor = '#0a0a0e';
    page.style.backgroundImage = `linear-gradient(180deg, rgba(10, 10, 14, 0.88) 0%, rgba(14, 14, 20, 0.93) 50%, rgba(10, 10, 14, 0.95) 100%), url("${opts.bgDataUrl}")`;
    page.style.backgroundSize = 'cover';
    page.style.backgroundPosition = 'center';
  } else {
    page.style.backgroundColor = '#0a0a0e';
    page.style.backgroundImage =
      'radial-gradient(circle at 12% 10%, rgba(245, 158, 11, 0.12) 0%, transparent 48%), ' +
      'radial-gradient(circle at 88% 90%, rgba(245, 158, 11, 0.08) 0%, transparent 48%)';
  }

  const topBar = document.createElement('div');
  topBar.style.borderBottom = '1.5px solid rgba(245, 158, 11, 0.45)';
  topBar.style.paddingBottom = '10px';
  topBar.style.marginBottom = '12px';
  topBar.style.display = 'flex';
  topBar.style.alignItems = 'center';
  topBar.style.justifyContent = 'space-between';
  topBar.style.flexShrink = '0';

  topBar.innerHTML = `
    <div style="display: flex; align-items: center; gap: 12px; min-width: 0;">
      <a href="https://t.me/SAV_AIbot" style="display: flex; align-items: center; text-decoration: none; flex-shrink: 0;">
        <img src="${opts.logoDataUrl}" style="height: 42px; width: auto; max-width: 130px; object-fit: contain; display: block;" alt="SAV AI" />
      </a>
      <div style="min-width: 0;">
        <div style="font-size: 16.5px; font-weight: 800; color: #fbbf24; line-height: 1.25;">
          ${opts.title}
        </div>
        <div style="font-size: 14px; color: #d4d4d8; margin-top: 2px; line-height: 1.3;">
          ${opts.subtitle}
        </div>
      </div>
    </div>
    <div style="text-align: right; flex-shrink: 0; margin-left: 12px;">
      <div style="font-size: 14px; color: #fde68a; font-weight: 700; font-family: monospace;">${opts.rightTop}</div>
      ${opts.rightBottom ? `<div style="font-size: 14px; color: #a1a1aa; margin-top: 2px;">${opts.rightBottom}</div>` : ''}
    </div>
  `;

  const content = document.createElement('div');
  content.style.flex = '1';
  content.style.minHeight = '0';
  content.style.overflow = 'hidden';
  content.style.display = 'flex';
  content.style.flexDirection = 'column';
  content.style.justifyContent = 'flex-start';

  const contentInner = document.createElement('div');
  contentInner.style.width = '100%';
  contentInner.style.display = 'flex';
  contentInner.style.flexDirection = 'column';
  content.appendChild(contentInner);

  const footerBar = document.createElement('div');
  footerBar.style.borderTop = '1px solid rgba(255, 255, 255, 0.18)';
  footerBar.style.paddingTop = '8px';
  footerBar.style.marginTop = '8px';
  footerBar.style.display = 'flex';
  footerBar.style.alignItems = 'center';
  footerBar.style.justifyContent = 'space-between';
  footerBar.style.fontSize = '14px';
  footerBar.style.color = '#cbd5e1';
  footerBar.style.flexShrink = '0';

  footerBar.innerHTML = `
    <span>
      <a href="https://sav-ai.ru" style="color: #e4e4e7; text-decoration: none;">SAV AI • sav-ai.ru</a>
    </span>
    <span data-pdf-page-counter="${opts.pageNumber}" style="color: #fbbf24; font-weight: 700;">
      Страница ${opts.pageNumber}
    </span>
    <span>
      <a href="https://t.me/SAV_AIbot" style="color: #fbbf24; text-decoration: underline;">@SAV_AIbot</a> •
      <a href="https://t.me/shishkarnem" style="color: #fde68a; text-decoration: underline;">@shishkarnem</a>
    </span>
  `;

  page.appendChild(topBar);
  page.appendChild(content);
  page.appendChild(footerBar);

  return { page, content, contentInner };
}

export function updatePdfTotalPageNumbers(pages: HTMLElement[]): void {
  const total = pages.length;
  pages.forEach((pageEl, idx) => {
    const counter = pageEl.querySelector<HTMLElement>('[data-pdf-page-counter]');
    if (counter) {
      counter.textContent = `Страница ${idx + 1} из ${total}`;
    }
  });
}

export async function renderPagesToPdfOutput(
  pages: HTMLElement[],
  options: {
    filename: string;
    backgroundColor?: string;
    downloadFile?: boolean;
    onProgress?: (percent: number, stage: string) => void;
    progressStart?: number;
    progressEnd?: number;
  }
): Promise<{
  blob: Blob;
  filename: string;
  downloadUrl: string;
  pdfBase64: string;
}> {
  updatePdfTotalPageNumbers(pages);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  const pStart = options.progressStart ?? 60;
  const pEnd = options.progressEnd ?? 95;

  for (let i = 0; i < pages.length; i++) {
    const pageEl = pages[i];
    const pct = Math.round(pStart + ((i + 1) / Math.max(1, pages.length)) * (pEnd - pStart));
    options.onProgress?.(pct, `Рендеринг страницы ${i + 1} из ${pages.length}...`);

    const canvas = await renderPdfPageToCanvas(pageEl, {
      backgroundColor: options.backgroundColor || '#0a0a0e',
      scale: 1.5
    });

    if (i > 0) doc.addPage();
    const imgData = canvas.toDataURL('image/jpeg', 0.84);
    doc.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');

    const pageRect = pageEl.getBoundingClientRect();
    if (pageRect.width > 0 && pageRect.height > 0) {
      pageEl.querySelectorAll('a[href]').forEach((linkEl) => {
        const href = linkEl.getAttribute('href');
        if (!href || !/^https?:\/\//i.test(href)) return;
        const r = linkEl.getBoundingClientRect();
        const x = ((r.left - pageRect.left) / pageRect.width) * 210;
        const y = ((r.top - pageRect.top) / pageRect.height) * 297;
        const w = (r.width / pageRect.width) * 210;
        const h = (r.height / pageRect.height) * 297;
        if (w > 0 && h > 0) {
          doc.link(x, y, w, h, { url: href });
        }
      });
    }
  }

  const pdfBlob = doc.output('blob');
  const isValid = await verifyPdfBlobValid(pdfBlob);
  if (!isValid) {
    throw new Error('Сформированный PDF-файл пуст или поврежден');
  }

  if (options.downloadFile) {
    doc.save(options.filename);
  }

  const downloadUrl = URL.createObjectURL(pdfBlob);
  const pdfBase64 = pdfBlob.size <= 3_000_000 ? doc.output('datauristring') : '';

  return {
    blob: pdfBlob,
    filename: options.filename,
    downloadUrl,
    pdfBase64
  };
}
