import fs from 'fs';
import * as jsPdfMod from 'jspdf';
import { resolveImageAttachmentForRichMessage } from '../galleryStorageService';

export const SAV_AI_LOGO_URL =
  'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQPNAo8Oj10IBklWVxwMSkNdChQeBB-flBTZhEuFz0ZEyMUKD0sKx1nVlEKfhxRRmI8TStXIAc4NRQmEVBrZVICawB2UgdrCjgNKQkRJBVyNhwhaT8nQz0CdhBRAyAcKD4sGAMiDDQMAzouHg5oB3dWCmN4.png';

export const SAV_AI_HERO_POSTER_URL =
  'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQMJH0GOjgMOTE_BA9wETwiCzYmBQ95AyhoBSJLMhgZEyQdKwssKyoEUnQKdGsEfDonABIYETY4NRQmEV9uZlUAaA11VQJrCjgDAzkkAVczLRouDiMXfQxTNBdFGT8aIyw2ZyIcIQsIKjIuHhtsBXZSBGZ5T3FP.png';

let cachedRegularFontB64: string | null | undefined;
let cachedBoldFontB64: string | null | undefined;

export interface PdfRasterAsset {
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

const cachedAssets = new Map<string, PdfRasterAsset | null>();

function loadSystemFontBase64(fontPath: string): string | null {
  try {
    if (fs.existsSync(fontPath)) {
      return fs.readFileSync(fontPath).toString('base64');
    }
  } catch {}
  return null;
}

export function getDejaVuFonts(): { regular: string | null; bold: string | null } {
  if (cachedRegularFontB64 === undefined) {
    cachedRegularFontB64 = loadSystemFontBase64('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf');
  }
  if (cachedBoldFontB64 === undefined) {
    cachedBoldFontB64 = loadSystemFontBase64('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf');
  }
  return { regular: cachedRegularFontB64, bold: cachedBoldFontB64 };
}

export function createCyrillicJsPdf(): { doc: any; fontName: string; pageWidth: number; pageHeight: number } {
  const JsPDF = (jsPdfMod as any).jsPDF || (jsPdfMod as any).default;
  const doc = new JsPDF({ unit: 'pt', format: 'a4', compress: true });
  const fonts = getDejaVuFonts();
  let fontName = 'helvetica';

  if (fonts.regular) {
    doc.addFileToVFS('DejaVuSans.ttf', fonts.regular);
    doc.addFont('DejaVuSans.ttf', 'DejaVuSans', 'normal');
    if (fonts.bold) {
      doc.addFileToVFS('DejaVuSans-Bold.ttf', fonts.bold);
      doc.addFont('DejaVuSans-Bold.ttf', 'DejaVuSans', 'bold');
    }
    fontName = 'DejaVuSans';
  }

  return {
    doc,
    fontName,
    pageWidth: doc.internal.pageSize.getWidth(),
    pageHeight: doc.internal.pageSize.getHeight()
  };
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) return null;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (!width || !height) return null;
  return { width, height };
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buf[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) break;
    const len = buf.readUInt16BE(offset + 2);
    if (len < 2 || offset + 2 + len > buf.length) break;
    if (
      marker === 0xc0 ||
      marker === 0xc1 ||
      marker === 0xc2 ||
      marker === 0xc3
    ) {
      if (offset + 9 <= buf.length) {
        const height = buf.readUInt16BE(offset + 5);
        const width = buf.readUInt16BE(offset + 7);
        if (width > 0 && height > 0) return { width, height };
      }
      break;
    }
    offset += 2 + len;
  }
  return null;
}

export async function loadPdfRasterAsset(url?: string | null, fallbackUrl?: string | null): Promise<PdfRasterAsset | null> {
  const candidates = [url, fallbackUrl].map(u => String(u || '').trim()).filter(Boolean);
  for (let idx = 0; idx < candidates.length; idx++) {
    const candidate = candidates[idx];
    if (cachedAssets.has(candidate)) {
      const hit = cachedAssets.get(candidate);
      if (hit) return hit;
    }

    try {
      const resolved = await resolveImageAttachmentForRichMessage(candidate);
      if (!resolved?.buffer) {
        if (idx === 0 && candidates.length > 1) {
          console.warn('[KP PDF ImageLoader] Primary image did not resolve, falling back:', candidate.slice(0, 90));
        }
        continue;
      }
      const pngDim = parsePngDimensions(resolved.buffer);
      if (pngDim) {
        const asset: PdfRasterAsset = {
          dataUrl: `data:image/png;base64,${resolved.buffer.toString('base64')}`,
          format: 'PNG',
          width: pngDim.width,
          height: pngDim.height
        };
        cachedAssets.set(candidate, asset);
        return asset;
      }
      const jpgDim = parseJpegDimensions(resolved.buffer);
      if (jpgDim) {
        const asset: PdfRasterAsset = {
          dataUrl: `data:image/jpeg;base64,${resolved.buffer.toString('base64')}`,
          format: 'JPEG',
          width: jpgDim.width,
          height: jpgDim.height
        };
        cachedAssets.set(candidate, asset);
        return asset;
      }
    } catch (err) {
      console.warn('[KP PDF ImageLoader] Error decoding image candidate:', candidate.slice(0, 90), err);
    }
  }
  return null;
}

export function drawFittedImageInBox(
  doc: any,
  asset: PdfRasterAsset,
  x: number,
  y: number,
  boxW: number,
  boxH: number,
  mode: 'contain' | 'cover' = 'contain'
): void {
  const imgRatio = asset.width / Math.max(1, asset.height);
  const boxRatio = boxW / Math.max(1, boxH);

  let drawW = boxW;
  let drawH = boxH;
  if (mode === 'contain') {
    if (imgRatio > boxRatio) {
      drawW = boxW;
      drawH = boxW / imgRatio;
    } else {
      drawH = boxH;
      drawW = boxH * imgRatio;
    }
  } else {
    if (imgRatio > boxRatio) {
      drawW = boxW;
      drawH = Math.min(boxH, boxW / imgRatio);
    } else {
      drawH = boxH;
      drawW = Math.min(boxW, boxH * imgRatio);
    }
  }

  const dx = x + (boxW - drawW) / 2;
  const dy = y + (boxH - drawH) / 2;
  try {
    doc.addImage(asset.dataUrl, asset.format, dx, dy, drawW, drawH, undefined, 'FAST');
  } catch {}
}

export function drawCardRivets(doc: any, x: number, y: number, w: number, h: number): void {
  const offset = 6;
  const corners = [
    [x + offset, y + offset],
    [x + w - offset, y + offset],
    [x + offset, y + h - offset],
    [x + w - offset, y + h - offset]
  ];
  for (const [cx, cy] of corners) {
    doc.setFillColor(245, 158, 11);
    doc.circle(cx, cy, 2.1, 'F');
    doc.setFillColor(254, 243, 199);
    doc.circle(cx - 0.5, cy - 0.5, 0.8, 'F');
  }
}

export function paintLiquidGlassPageShell(opts: {
  doc: any;
  fontName: string;
  pageWidth: number;
  pageHeight: number;
  pageNum: number;
  title: string;
  subtitle: string;
  rightTop: string;
  rightBottom?: string;
  logo: PdfRasterAsset | null;
}): number {
  const { doc, fontName, pageWidth, pageHeight, pageNum, title, subtitle, rightTop, rightBottom, logo } = opts;
  const margin = 32;

  // Deep obsidian background + subtle Liquid Glass corner glows
  doc.setFillColor(10, 10, 14);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  doc.setFillColor(24, 18, 10);
  doc.circle(pageWidth * 0.14, pageHeight * 0.12, 130, 'F');
  doc.setFillColor(18, 16, 26);
  doc.circle(pageWidth * 0.86, pageHeight * 0.86, 150, 'F');

  // Outer Liquid Glass border frame
  doc.setDrawColor(217, 159, 28);
  doc.setLineWidth(1.1);
  doc.roundedRect(18, 18, pageWidth - 36, pageHeight - 36, 10, 10, 'S');

  // Header Logo
  const textStartX = logo ? margin + 48 : margin;
  if (logo) {
    doc.setFillColor(18, 19, 26);
    doc.setDrawColor(245, 158, 11);
    doc.setLineWidth(0.7);
    doc.roundedRect(margin, 28, 40, 40, 8, 8, 'FD');
    drawFittedImageInBox(doc, logo, margin + 4, 32, 32, 32, 'contain');
    try {
      doc.link(margin, 28, 40, 40, { url: 'https://t.me/SAV_AIbot' });
    } catch {}
  }

  doc.setFont(fontName, 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(251, 191, 36);
  doc.text(title, textStartX, 44, { maxWidth: 310 });

  doc.setFont(fontName, 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(212, 212, 216);
  doc.text(subtitle, textStartX, 60, { maxWidth: 310 });

  // Right header metadata
  doc.setFont(fontName, 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(253, 230, 138);
  doc.text(rightTop, pageWidth - margin, 44, { align: 'right' });

  if (rightBottom) {
    doc.setFont(fontName, 'normal');
    doc.setFontSize(10);
    doc.setTextColor(180, 182, 195);
    doc.text(rightBottom, pageWidth - margin, 60, { align: 'right' });
  }

  // Gold header divider
  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(1.0);
  doc.line(margin, 76, pageWidth - margin, 76);

  // Footer bar
  const footerY = pageHeight - 28;
  doc.setDrawColor(75, 78, 92);
  doc.setLineWidth(0.6);
  doc.line(margin, footerY - 12, pageWidth - margin, footerY - 12);

  doc.setFont(fontName, 'normal');
  doc.setFontSize(10);
  doc.setTextColor(212, 212, 216);
  doc.text('SAV AI • sav-ai.ru', margin, footerY);
  try {
    doc.link(margin, footerY - 10, 110, 14, { url: 'https://sav-ai.ru' });
  } catch {}

  doc.setFont(fontName, 'bold');
  doc.setTextColor(251, 191, 36);
  doc.text(`Страница ${pageNum}`, pageWidth / 2, footerY, { align: 'center' });

  doc.setFont(fontName, 'normal');
  doc.setTextColor(253, 230, 138);
  doc.text('@SAV_AIbot • @shishkarnem', pageWidth - margin, footerY, { align: 'right' });
  try {
    doc.link(pageWidth - margin - 140, footerY - 10, 140, 14, { url: 'https://t.me/SAV_AIbot' });
  } catch {}

  return 92; // Next available content Y coordinate
}
