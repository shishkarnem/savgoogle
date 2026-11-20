import html2canvas from 'html2canvas';
import { DIRECT_ASSETS } from './fileStorage';

/**
 * Shared PDF media, image cover cropping, canvas rendering, validation,
 * and ProTalk gallery upload helpers used across AI Seller, Marketplace, and Calculator PDFs.
 */

let cachedLogoDataUrl: string | null = null;

export const OFFICIAL_LOGO_URL = DIRECT_ASSETS.LOGO;
export const FALLBACK_REMOTE_LOGO_URL = DIRECT_ASSETS.LOGO;

const INLINE_SVG_LOGO_FALLBACK =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">' +
      '<circle cx="50" cy="50" r="45" fill="#0F0F12" stroke="#F59E0B" stroke-width="4"/>' +
      '<text x="50" y="58" font-family="sans-serif" font-size="24" font-weight="900" fill="#FBBF24" text-anchor="middle">SAV</text>' +
      '</svg>'
  );

const imageDataUrlCache = new Map<string, string>();
const croppedImageCache = new Map<string, string>();

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function isInvalidImageUrl(raw: string): boolean {
  const lower = raw.toLowerCase();
  return (
    !lower ||
    lower.includes('docs.fal.ai/errors') ||
    lower.includes('content_policy_violation') ||
    lower === 'null' ||
    lower === 'undefined'
  );
}

async function decodeImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function preloadPdfImageAsDataUrl(
  url?: string | null,
  fallbackUrl?: string | null
): Promise<string | null> {
  const raw = (url || '').trim();
  if (!raw || isInvalidImageUrl(raw)) {
    return fallbackUrl && fallbackUrl !== raw ? preloadPdfImageAsDataUrl(fallbackUrl, null) : null;
  }
  if (raw.startsWith('data:image/')) return raw;

  const normalized = raw.replace(/^https?:\/\/filestore\.pro-talk\.ru\//i, 'https://file.pro-talk.ru/tgf/');
  if (imageDataUrlCache.has(normalized)) {
    return imageDataUrlCache.get(normalized)!;
  }

  const proxyUrl = `/api/v1/ai/calculator/proxy-image?url=${encodeURIComponent(normalized)}`;
  const candidates = [normalized, proxyUrl];

  for (const target of candidates) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      const res = await fetch(target, { mode: 'cors', signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const blob = await res.blob();
      const mime = (blob.type || '').toLowerCase();
      if (mime && !mime.startsWith('image/') && !mime.includes('octet-stream')) {
        continue;
      }
      if (blob.size < 64) continue;
      const dataUrl = await blobToDataUrl(blob);
      if (!dataUrl.startsWith('data:image/')) continue;
      const decoded = await decodeImageFromDataUrl(dataUrl);
      if (!decoded) continue;
      imageDataUrlCache.set(normalized, dataUrl);
      return dataUrl;
    } catch {}
  }

  if (fallbackUrl && fallbackUrl !== raw && fallbackUrl !== normalized) {
    return preloadPdfImageAsDataUrl(fallbackUrl, null);
  }
  return null;
}

/**
 * Center-crops any preloaded image DataURL to exact target pixel aspect ratio (`object-fit: cover` equivalent),
 * eliminating html2canvas 1.4.1 stretching artifacts.
 */
export async function cropImageDataUrlToBox(
  dataUrl: string | null,
  targetWidth: number,
  targetHeight: number,
  scaleFactor = 2
): Promise<string | null> {
  if (!dataUrl) return null;
  const cacheKey = `${targetWidth}x${targetHeight}:${dataUrl.slice(0, 64)}:${dataUrl.length}`;
  if (croppedImageCache.has(cacheKey)) {
    return croppedImageCache.get(cacheKey)!;
  }

  const img = await decodeImageFromDataUrl(dataUrl);
  if (!img) return dataUrl;

  const outW = Math.round(targetWidth * scaleFactor);
  const outH = Math.round(targetHeight * scaleFactor);
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = outW / outH;

  let drawW = outW;
  let drawH = outH;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > boxRatio) {
    drawH = outH;
    drawW = Math.round(outH * imgRatio);
    offsetX = Math.round((outW - drawW) / 2);
  } else {
    drawW = outW;
    drawH = Math.round(outW / imgRatio);
    offsetY = Math.round((outH - drawH) / 2);
  }

  ctx.fillStyle = '#09090d';
  ctx.fillRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

  const cropped = canvas.toDataURL('image/jpeg', 0.92);
  croppedImageCache.set(cacheKey, cropped);
  return cropped;
}

export async function getSavAiLogoDataUrl(): Promise<string> {
  if (cachedLogoDataUrl) {
    return cachedLogoDataUrl;
  }

  const resolved = await preloadPdfImageAsDataUrl(OFFICIAL_LOGO_URL);
  if (resolved) {
    cachedLogoDataUrl = resolved;
    return resolved;
  }

  return INLINE_SVG_LOGO_FALLBACK;
}

export async function waitForElementMedia(root: HTMLElement): Promise<void> {
  if (document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready.catch(() => {}),
      new Promise((r) => setTimeout(r, 1200))
    ]);
  }

  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          const done = () => {
            if (img.naturalWidth === 0 && !img.src.startsWith('data:image/svg+xml')) {
              img.style.display = 'none';
            }
            resolve();
          };
          if (img.complete) {
            if (typeof img.decode === 'function') {
              img.decode().then(done).catch(done);
            } else {
              done();
            }
            return;
          }
          const timer = setTimeout(done, 4000);
          img.addEventListener(
            'load',
            () => {
              clearTimeout(timer);
              if (typeof img.decode === 'function') {
                img.decode().then(done).catch(done);
              } else {
                done();
              }
            },
            { once: true }
          );
          img.addEventListener(
            'error',
            () => {
              clearTimeout(timer);
              done();
            },
            { once: true }
          );
        })
    )
  );

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

function verifyCanvasNotBlank(canvas: HTMLCanvasElement): boolean {
  if (!canvas || canvas.width < 10 || canvas.height < 10) return false;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  try {
    const sampleCols = 10;
    const sampleRows = 14;
    const stepX = Math.max(1, Math.floor(canvas.width / sampleCols));
    const stepY = Math.max(1, Math.floor(canvas.height / sampleRows));
    const corner = ctx.getImageData(2, 2, 1, 1).data;
    let diffCount = 0;

    for (let y = 10; y < canvas.height - 10; y += stepY) {
      for (let x = 10; x < canvas.width - 10; x += stepX) {
        const px = ctx.getImageData(x, y, 1, 1).data;
        const delta =
          Math.abs(px[0] - corner[0]) +
          Math.abs(px[1] - corner[1]) +
          Math.abs(px[2] - corner[2]);
        if (delta > 12) {
          diffCount++;
          if (diffCount >= 4) return true;
        }
      }
    }
    return false;
  } catch {
    return true;
  }
}

export async function renderPdfPageToCanvas(
  pageEl: HTMLElement,
  options: { backgroundColor: string; scale?: number; width?: number; height?: number }
): Promise<HTMLCanvasElement> {
  const width = options.width ?? 794;
  const height = options.height ?? 1123;
  const scale = options.scale ?? 1.5;

  await waitForElementMedia(pageEl);

  const capture = async (): Promise<HTMLCanvasElement> =>
    html2canvas(pageEl, {
      scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: options.backgroundColor,
      scrollX: 0,
      scrollY: 0,
      x: 0,
      y: 0,
      width,
      height,
      windowWidth: width,
      windowHeight: height,
      logging: false,
      onclone: (clonedDoc, clonedEl) => {
        try {
          clonedDoc.defaultView?.scrollTo(0, 0);
        } catch {}

        clonedDoc.documentElement.style.margin = '0px';
        clonedDoc.documentElement.style.padding = '0px';
        clonedDoc.body.style.margin = '0px';
        clonedDoc.body.style.padding = '0px';
        clonedDoc.body.style.overflow = 'visible';

        const parent = clonedEl.parentElement;
        if (parent) {
          parent.style.position = 'fixed';
          parent.style.left = '0px';
          parent.style.top = '0px';
          parent.style.right = 'auto';
          parent.style.bottom = 'auto';
          parent.style.margin = '0px';
          parent.style.padding = '0px';
          parent.style.width = `${width}px`;
          parent.style.height = `${height}px`;
          parent.style.opacity = '1';
          parent.style.visibility = 'visible';
          parent.style.transform = 'none';
          parent.style.zIndex = '999999';
          parent.style.overflow = 'visible';

          Array.from(parent.children).forEach((ch) => {
            if (ch !== clonedEl && ch instanceof HTMLElement) {
              ch.style.display = 'none';
            }
          });
        }

        clonedEl.style.position = 'relative';
        clonedEl.style.left = '0px';
        clonedEl.style.top = '0px';
        clonedEl.style.margin = '0px';
        clonedEl.style.opacity = '1';
        clonedEl.style.visibility = 'visible';
        clonedEl.style.transform = 'none';

        // Strip CSS filters that cause html2canvas blanking
        clonedEl.querySelectorAll<HTMLElement>('*').forEach((node) => {
          if ((node.style as any).backdropFilter) {
            (node.style as any).backdropFilter = 'none';
          }
          if ((node.style as any).WebkitBackdropFilter) {
            (node.style as any).WebkitBackdropFilter = 'none';
          }
          if (node.style.filter) {
            node.style.filter = 'none';
          }
        });
      }
    });

  let canvas = await capture();
  if (!verifyCanvasNotBlank(canvas)) {
    const parent = pageEl.parentElement;
    const prevLeft = parent?.style.left;
    const prevOpacity = parent?.style.opacity;
    if (parent) {
      parent.style.left = '0px';
      parent.style.top = '0px';
      parent.style.opacity = '0.01';
    }
    await new Promise((r) => setTimeout(r, 90));
    canvas = await capture();
    if (parent) {
      if (prevLeft !== undefined) parent.style.left = prevLeft;
      if (prevOpacity !== undefined) parent.style.opacity = prevOpacity;
    }
  }

  return canvas;
}

export async function verifyPdfBlobValid(blob: Blob): Promise<boolean> {
  if (!blob || blob.size < 500) return false;
  try {
    const headerBuf = await blob.slice(0, 5).arrayBuffer();
    const header = String.fromCharCode(...new Uint8Array(headerBuf));
    return header === '%PDF-';
  } catch {
    return false;
  }
}

export interface GalleryPdfUploadResponse {
  success: boolean;
  fileId?: number;
  fileKey?: string;
  pdfId?: string;
  pdfUrl?: string;
  directCloudUrl?: string;
  shortUrl?: string;
  filename: string;
  error?: string;
}

export async function uploadPdfBlobToGallery(params: {
  blob: Blob;
  filename: string;
  company?: string;
  userUid?: string;
  calculationType?: string;
  calculationData?: Record<string, any>;
}): Promise<GalleryPdfUploadResponse> {
  const isValid = await verifyPdfBlobValid(params.blob);
  if (!isValid) {
    return {
      success: false,
      filename: params.filename,
      error: 'Сформированный PDF пуст или не содержит валидный заголовок %PDF-'
    };
  }

  const runAttempt = async (): Promise<GalleryPdfUploadResponse> => {
    const fd = new FormData();
    fd.append('file', params.blob, params.filename);
    fd.append('filename', params.filename);
    if (params.company) fd.append('company', params.company);
    if (params.userUid) fd.append('userUid', params.userUid);
    if (params.calculationType) fd.append('calculationType', params.calculationType);
    if (params.calculationData) {
      fd.append('calculationData', JSON.stringify(params.calculationData));
    }

    const res = await fetch('/api/v1/ai/calculator/upload-pdf', {
      method: 'POST',
      body: fd
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.fileId) {
      throw new Error(json?.error || `HTTP ${res.status}`);
    }
    return {
      success: true,
      fileId: Number(json.fileId),
      fileKey: json.fileKey || undefined,
      pdfId: json.id || String(json.fileId),
      pdfUrl: json.pdfUrl || undefined,
      directCloudUrl: json.directCloudUrl || undefined,
      shortUrl: json.shortUrl || undefined,
      filename: json.filename || params.filename
    };
  };

  let lastErr: any = null;
  for (let i = 0; i < 2; i++) {
    try {
      return await runAttempt();
    } catch (err: any) {
      lastErr = err;
      if (i === 0) await new Promise((r) => setTimeout(r, 800));
    }
  }

  return {
    success: false,
    filename: params.filename,
    error: lastErr?.message || 'Ошибка загрузки PDF в галерею'
  };
}
