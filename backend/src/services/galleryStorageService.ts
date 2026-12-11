import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { getOne, runSql } from '../db/database';
import { executeProTalkQuery } from '../db/protalk/client';

const TEMP_FALLBACK_UPLOADS_DIR = path.join(os.tmpdir(), 'sav_uploads');

const UPLOAD_URL = 'https://file.pro-talk.ru/tgf';
const DEFAULT_UPLOAD_TOKEN =
  process.env.PROTALK_UPLOAD_TOKEN ||
  'b2RdUnRrWlFha1h3GHMhU2Y5GCsuGxAULisQKl0tNCo3BTJ4FSNQGCwLFxRuPRQYaGtdWGtjUgVvAH9YAmk';

export function normalizeFileUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://filestore.pro-talk.ru/')) {
    return `https://file.pro-talk.ru/tgf/${trimmed.slice('https://filestore.pro-talk.ru/'.length)}`;
  }
  if (trimmed.startsWith('http://filestore.pro-talk.ru/')) {
    return `https://file.pro-talk.ru/tgf/${trimmed.slice('http://filestore.pro-talk.ru/'.length)}`;
  }
  return trimmed;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function generateFileKey(len = 8): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let key = '';
  for (let i = 0; i < len; i++) {
    key += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return key;
}

export function transliterateFilename(filename: string): string {
  const map: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh',
    з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
    п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts',
    ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
    А: 'a', Б: 'b', В: 'v', Г: 'g', Д: 'd', Е: 'e', Ё: 'yo', Ж: 'zh',
    З: 'z', И: 'i', Й: 'y', К: 'k', Л: 'l', М: 'm', Н: 'n', О: 'o',
    П: 'p', Р: 'r', С: 's', Т: 't', У: 'u', Ф: 'f', Х: 'h', Ц: 'ts',
    Ч: 'ch', Ш: 'sh', Щ: 'sch', Ъ: '', Ы: 'y', Ь: '', Э: 'e', Ю: 'yu', Я: 'ya'
  };

  const lastDot = filename.lastIndexOf('.');
  const baseName = lastDot !== -1 ? filename.slice(0, lastDot) : filename;
  const ext = lastDot !== -1 ? filename.slice(lastDot).toLowerCase() : '';

  const transliterated = baseName
    .split('')
    .map(ch => (map[ch] !== undefined ? map[ch] : ch))
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  return `${transliterated || 'file'}${ext}`;
}

export async function generateUniqueSlug(rawName: string): Promise<string> {
  const cleanSlug = transliterateFilename(rawName);
  const lastDot = cleanSlug.lastIndexOf('.');
  const base = lastDot !== -1 ? cleanSlug.slice(0, lastDot) : cleanSlug;
  const ext = lastDot !== -1 ? cleanSlug.slice(lastDot) : '';

  let candidate = cleanSlug;
  let counter = 1;
  while (true) {
    const existing = await getOne('SELECT id FROM file_storage WHERE slug = ? LIMIT 1', [candidate]).catch(() => null);
    if (!existing) break;
    candidate = `${base}-${counter}${ext}`;
    counter++;
  }
  return candidate;
}

export function detectDefaultFolderId(filename: string, mimeType: string, requestedFolderId?: any): number {
  if (requestedFolderId !== undefined && requestedFolderId !== null && requestedFolderId !== '' && requestedFolderId !== 'null') {
    const num = Number(requestedFolderId);
    if (!Number.isNaN(num) && num > 0) return num;
  }
  const lowerName = (filename || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();
  if (lowerMime.startsWith('audio/') || lowerName.endsWith('.webm') || lowerName.endsWith('.ogg') || lowerName.endsWith('.mp3') || lowerName.endsWith('.wav')) {
    return 3;
  }
  if (lowerMime.includes('pdf') || lowerName.endsWith('.pdf') || lowerName.endsWith('.doc') || lowerName.endsWith('.docx') || lowerName.endsWith('.txt')) {
    return 5;
  }
  if (lowerMime.startsWith('image/')) {
    return 4;
  }
  return 5;
}

export async function syncFileStorageSequence(): Promise<void> {
  await executeProTalkQuery(
    `SELECT setval('file_storage_id_seq', COALESCE((SELECT MAX(id) FROM file_storage), 0) + 1, false);`
  ).catch(() => {});
}

export function getPublicAppBaseUrl(explicitBaseUrl?: string): string {
  const envUrl = process.env.APP_URL || process.env.PUBLIC_URL || process.env.APP_HOST;
  let normalizedEnvUrl = '';
  if (envUrl) {
    if (/^https?:\/\//i.test(envUrl)) {
      normalizedEnvUrl = envUrl.replace(/\/+$/, '');
    } else {
      const proto = envUrl.includes('localhost') || envUrl.includes('127.0.0.1') ? 'http' : 'https';
      normalizedEnvUrl = `${proto}://${envUrl.replace(/\/+$/, '')}`;
    }
  }

  if (explicitBaseUrl && /^https?:\/\//i.test(explicitBaseUrl)) {
    const cleanExplicit = explicitBaseUrl.replace(/\/+$/, '');
    const isExplicitLocal = /\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(cleanExplicit);
    if (!isExplicitLocal) {
      return cleanExplicit;
    }
    if (normalizedEnvUrl && !/localhost|127\.0\.0\.1/i.test(normalizedEnvUrl)) {
      return normalizedEnvUrl;
    }
    return cleanExplicit;
  }

  return normalizedEnvUrl || 'https://sav-ai.ru';
}

export interface SaveToGalleryResult {
  fileId: number | null;
  fileKey: string;
  slug: string;
  filename: string;
  directCloudUrl: string;
  galleryUrl: string;
  shortUrl: string;
  localPath: string;
  sizeBytes: number;
  sizeFormatted: string;
  deduplicated?: boolean;
}

export function computeBufferHash16(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
}

function appendTagsToDescription(baseDescription: string | undefined, tags: string[]): string | null {
  let desc = (baseDescription || '').trim();
  for (const tag of tags) {
    const cleanTag = tag.trim();
    if (!cleanTag) continue;
    if (!desc) {
      desc = cleanTag;
    } else if (!desc.includes(cleanTag)) {
      desc = `${desc} ${cleanTag}`;
    }
  }
  return desc || null;
}

function mapExistingRowToGalleryResult(row: any, fallbackFilename: string, fallbackSize: number, baseUrl?: string): SaveToGalleryResult {
  const base = getPublicAppBaseUrl(baseUrl);
  const existingFileKey = String(row.file_key || generateFileKey(8));
  const existingFilename = String(row.filename || row.name || fallbackFilename);
  const existingSlug = String(row.slug || transliterateFilename(existingFilename));
  const resolvedSize = Number(row.size_bytes || row.file_size || fallbackSize || 0);
  const cloud = normalizeFileUrl(row.url || row.original_url || '');
  const shortUrl = row.id ? `/file/${row.id}/${existingSlug}` : `/file/${existingFileKey}/${existingSlug}`;
  const galleryUrl = `${base}${shortUrl}`;
  return {
    fileId: row.id ? Number(row.id) : null,
    fileKey: existingFileKey,
    slug: existingSlug,
    filename: existingFilename,
    directCloudUrl: cloud || galleryUrl,
    galleryUrl,
    shortUrl,
    localPath: '',
    sizeBytes: resolvedSize,
    sizeFormatted: formatFileSize(resolvedSize),
    deduplicated: true
  };
}

export async function findExistingGalleryFile(options: {
  shaTag?: string;
  tgUidTag?: string;
  filename?: string;
  mimeType?: string;
  sizeBytes?: number;
  allowNameSizeFallback?: boolean;
}): Promise<any | null> {
  const { shaTag, tgUidTag, filename, mimeType, sizeBytes, allowNameSizeFallback } = options;

  // 1. Exact content hash + size match (zero false positives across any filename)
  if (shaTag && sizeBytes && sizeBytes > 0) {
    const bySha = await getOne<any>(
      `SELECT id, file_key, slug, filename, name, url, original_url, size_bytes, file_size, mime_type, description
       FROM file_storage
       WHERE (size_bytes = ? OR file_size = ?)
         AND description LIKE ?
         AND (url LIKE 'https://%' OR original_url LIKE 'https://%')
       ORDER BY id ASC
       LIMIT 1`,
      [sizeBytes, sizeBytes, `%${shaTag}%`]
    ).catch(() => null);
    if (bySha?.id) return bySha;
  }

  // 2. Exact Telegram file_unique_id tag match
  if (tgUidTag) {
    const byTgUid = await getOne<any>(
      `SELECT id, file_key, slug, filename, name, url, original_url, size_bytes, file_size, mime_type, description
       FROM file_storage
       WHERE description LIKE ?
         AND (url LIKE 'https://%' OR original_url LIKE 'https://%')
       ORDER BY id ASC
       LIMIT 1`,
      [`%${tgUidTag}%`]
    ).catch(() => null);
    if (byTgUid?.id) return byTgUid;
  }

  // 3. Deterministic filename + exact byte size + mime_type (catches legacy rows saved before sha256 tagging)
  if (allowNameSizeFallback && filename && sizeBytes && sizeBytes > 0) {
    const byNameSize = mimeType
      ? await getOne<any>(
          `SELECT id, file_key, slug, filename, name, url, original_url, size_bytes, file_size, mime_type, description
           FROM file_storage
           WHERE (name = ? OR filename = ?)
             AND (size_bytes = ? OR file_size = ?)
             AND mime_type = ?
             AND (url LIKE 'https://%' OR original_url LIKE 'https://%')
           ORDER BY id ASC
           LIMIT 1`,
          [filename, filename, sizeBytes, sizeBytes, mimeType]
        ).catch(() => null)
      : await getOne<any>(
          `SELECT id, file_key, slug, filename, name, url, original_url, size_bytes, file_size, mime_type, description
           FROM file_storage
           WHERE (name = ? OR filename = ?)
             AND (size_bytes = ? OR file_size = ?)
             AND (url LIKE 'https://%' OR original_url LIKE 'https://%')
           ORDER BY id ASC
           LIMIT 1`,
          [filename, filename, sizeBytes, sizeBytes]
        ).catch(() => null);
    if (byNameSize?.id) return byNameSize;
  }

  return null;
}

const inFlightGallerySaves = new Map<string, Promise<SaveToGalleryResult>>();

export function isValidPdfBuffer(buf: Buffer | null | undefined): buf is Buffer {
  if (!buf || !Buffer.isBuffer(buf) || buf.length < 200) return false;
  return buf.subarray(0, 5).toString('latin1') === '%PDF-';
}

async function uploadToProTalkGateway(
  buffer: Buffer,
  filename: string,
  mimeType: string,
  preserveAlpha: boolean,
  uploadToken: string
): Promise<string> {
  const attempt = async (): Promise<string> => {
    const formData = new FormData();
    const blob = new Blob([buffer], { type: mimeType });
    formData.append('file', blob, filename);

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    try {
      const resp = await fetch(UPLOAD_URL, {
        method: 'POST',
        headers: {
          'X-Upload-Token': uploadToken,
          'X-Preserve-Alpha': preserveAlpha ? 'true' : 'false'
        },
        body: formData,
        signal: ctrl.signal
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 120)}`);
      }
      const text = await resp.text();
      if (text.startsWith('http://') || text.startsWith('https://')) {
        return normalizeFileUrl(text.trim());
      }
      const parsed = JSON.parse(text);
      const parsedUrl = normalizeFileUrl(parsed?.url || parsed?.file_url || parsed?.link || '');
      if (parsedUrl.startsWith('http')) return parsedUrl;
      throw new Error(`Unexpected ProTalk response: ${text.slice(0, 120)}`);
    } finally {
      clearTimeout(timer);
    }
  };

  for (let i = 0; i < 2; i++) {
    try {
      const url = await attempt();
      if (url) return url;
    } catch (err: any) {
      console.warn(`[GalleryStorage] ProTalk gateway attempt ${i + 1}/2 failed (${filename}):`, err?.message || err);
      if (i === 0) {
        await new Promise((r) => setTimeout(r, 900));
      }
    }
  }
  return '';
}

export async function saveBufferToGallery(options: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  folderId?: number | null;
  ownerId?: string;
  description?: string;
  baseUrl?: string;
  preserveAlpha?: boolean;
  uploadToken?: string;
  dedupeByNameAndSize?: boolean;
}): Promise<SaveToGalleryResult> {
  if (!options.buffer || options.buffer.length === 0) {
    throw new Error('Cannot save empty file buffer to gallery');
  }

  const shaHash = computeBufferHash16(options.buffer);
  const flightKey = `sha:${shaHash}:${options.buffer.length}`;
  const existingFlight = inFlightGallerySaves.get(flightKey);
  if (existingFlight) {
    return existingFlight;
  }

  const promise = performSaveBufferToGallery(options, shaHash).finally(() => {
    if (inFlightGallerySaves.get(flightKey) === promise) {
      inFlightGallerySaves.delete(flightKey);
    }
  });
  inFlightGallerySaves.set(flightKey, promise);
  return promise;
}

async function performSaveBufferToGallery(
  options: {
    buffer: Buffer;
    filename: string;
    mimeType: string;
    folderId?: number | null;
    ownerId?: string;
    description?: string;
    baseUrl?: string;
    preserveAlpha?: boolean;
    uploadToken?: string;
    dedupeByNameAndSize?: boolean;
  },
  shaHash: string
): Promise<SaveToGalleryResult> {
  const filename = (options.filename || `file_${Date.now()}`).trim();
  const mimeType = options.mimeType || 'application/octet-stream';
  const effectiveFolderId = detectDefaultFolderId(filename, mimeType, options.folderId);
  const base = getPublicAppBaseUrl(options.baseUrl);
  const sizeBytes = options.buffer.length;
  const sizeFormatted = formatFileSize(sizeBytes);
  const preserveAlpha = options.preserveAlpha !== false;
  const ownerId = options.ownerId && String(options.ownerId).trim() ? String(options.ownerId).trim() : '169262990';
  const uploadToken = options.uploadToken || DEFAULT_UPLOAD_TOKEN;

  const shaTag = `[sha256:${shaHash}]`;
  const tgUidMatch = (options.description || '').match(/\[tg_uid:[^\]]+\]/);
  const tgUidTag = tgUidMatch ? tgUidMatch[0] : undefined;
  const allowNameSizeFallback = Boolean(
    options.dedupeByNameAndSize ||
      filename.startsWith('tg_') ||
      filename.startsWith('ai_seller_') ||
      (options.description || '').startsWith('Telegram')
  );
  const finalDescription = appendTagsToDescription(options.description, [shaTag]);

  // 1. Pre-upload deduplication check (saves bandwidth & prevents duplicate files on ProTalk gateway)
  const preExisting = await findExistingGalleryFile({
    shaTag,
    tgUidTag,
    filename,
    mimeType,
    sizeBytes,
    allowNameSizeFallback
  });
  if (preExisting?.id) {
    return mapExistingRowToGalleryResult(preExisting, filename, sizeBytes, base);
  }

  const cloudUrl = await uploadToProTalkGateway(
    options.buffer,
    filename,
    mimeType,
    preserveAlpha,
    uploadToken
  );

  if (cloudUrl) {
    const existingByUrl = await getOne<any>(
      'SELECT id, file_key, slug, filename, name, url, original_url, size_bytes, file_size FROM file_storage WHERE url = ? OR original_url = ? LIMIT 1',
      [cloudUrl, cloudUrl]
    ).catch(() => null);

    if (existingByUrl?.id) {
      return mapExistingRowToGalleryResult(existingByUrl, filename, sizeBytes, base);
    }

    // 2. Post-upload cross-process race guard: re-check if another instance finished inserting the same file while we uploaded
    const raceExisting = await findExistingGalleryFile({
      shaTag,
      tgUidTag,
      filename,
      mimeType,
      sizeBytes,
      allowNameSizeFallback
    });
    if (raceExisting?.id) {
      return mapExistingRowToGalleryResult(raceExisting, filename, sizeBytes, base);
    }
  }

  let resolvedSlug = await generateUniqueSlug(filename);
  let resolvedFileKey = generateFileKey(8);
  let localPath = '';

  if (!cloudUrl) {
    if (!fs.existsSync(TEMP_FALLBACK_UPLOADS_DIR)) {
      fs.mkdirSync(TEMP_FALLBACK_UPLOADS_DIR, { recursive: true });
    }
    localPath = path.join(TEMP_FALLBACK_UPLOADS_DIR, `${resolvedFileKey}_${resolvedSlug}`);
    fs.writeFileSync(localPath, options.buffer);
  }

  const storedOriginalUrl = cloudUrl || `local://${localPath}`;

  if (effectiveFolderId === 5) {
    await runSql(`INSERT INTO file_folders (id, name, color) VALUES (5, 'Документы и ТЗ', '#E7C768') ON CONFLICT (id) DO NOTHING`).catch(() => {});
  } else if (effectiveFolderId === 3) {
    await runSql(`INSERT INTO file_folders (id, name, color) VALUES (3, 'Голосовые', '#E7C768') ON CONFLICT (id) DO NOTHING`).catch(() => {});
  }

  let fileId: number | null = null;
  const insertSql = `INSERT INTO file_storage (
        id, file_key, name, filename, slug, url, original_url, mime_type,
        file_size, size_bytes, size_formatted, preserve_alpha, folder_id, owner_id, description, created_at, updated_at
      ) VALUES (
        nextval('file_storage_id_seq'), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      ON CONFLICT (url) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP,
        description = COALESCE(EXCLUDED.description, file_storage.description)`;
  const insertParams = [
    resolvedFileKey,
    filename,
    filename,
    resolvedSlug,
    storedOriginalUrl,
    storedOriginalUrl,
    mimeType,
    sizeBytes,
    sizeBytes,
    sizeFormatted,
    preserveAlpha,
    effectiveFolderId,
    ownerId,
    finalDescription
  ];

  try {
    try {
      await runSql(insertSql, insertParams);
    } catch (firstErr: any) {
      const msg = String(firstErr?.message || '');
      if (msg.includes('file_storage_pkey') || /Key \(id\)=/i.test(msg)) {
        await syncFileStorageSequence();
        await runSql(insertSql, insertParams);
      } else {
        throw firstErr;
      }
    }

    const created = await getOne<any>(
      'SELECT id, file_key, slug FROM file_storage WHERE file_key = ? OR url = ? LIMIT 1',
      [resolvedFileKey, storedOriginalUrl]
    );
    if (created?.id) {
      fileId = Number(created.id);
      if (created.file_key && created.file_key !== resolvedFileKey) {
        const canonicalSlug = String(created.slug || resolvedSlug);
        if (localPath && !cloudUrl) {
          const canonicalPath = path.join(TEMP_FALLBACK_UPLOADS_DIR, `${created.file_key}_${canonicalSlug}`);
          if (!fs.existsSync(canonicalPath) && fs.existsSync(localPath)) {
            fs.renameSync(localPath, canonicalPath);
          } else if (fs.existsSync(localPath) && localPath !== canonicalPath) {
            fs.unlinkSync(localPath);
          }
          localPath = canonicalPath;
        }
        resolvedFileKey = String(created.file_key);
        resolvedSlug = canonicalSlug;
      }
    }
  } catch (dbErr: any) {
    console.error('[GalleryStorage] DB insert error:', dbErr?.message || dbErr);
    await runSql(`INSERT INTO system_logs (id, level, source, message) VALUES (?, 'WARN', 'GALLERY_STORAGE', ?)`, [
      `log_gal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      `DB insert failed for ${filename} (${resolvedFileKey}): ${dbErr?.message || dbErr}`
    ]).catch(() => {});
  }

  const shortUrl = fileId ? `/file/${fileId}/${resolvedSlug}` : `/file/${resolvedFileKey}/${resolvedSlug}`;
  const galleryUrl = `${base}${shortUrl}`;

  return {
    fileId,
    fileKey: resolvedFileKey,
    slug: resolvedSlug,
    filename,
    directCloudUrl: cloudUrl || galleryUrl,
    galleryUrl,
    shortUrl,
    localPath,
    sizeBytes,
    sizeFormatted,
    deduplicated: false
  };
}

async function fetchValidPdfFromUrl(url: string): Promise<Buffer | null> {
  if (!url || !url.startsWith('http')) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const resp = await fetch(normalizeFileUrl(url), { signal: ctrl.signal });
    if (!resp.ok) return null;
    const buf = Buffer.from(await resp.arrayBuffer());
    return isValidPdfBuffer(buf) ? buf : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolvePdfArtifactForNotification(options: {
  pdfUrl?: string;
  directCloudUrl?: string;
  pdfId?: string;
  pdfFilename?: string;
  pdfBase64?: string;
  ownerId?: string;
  description?: string;
}): Promise<{
  pdfBuffer: Buffer | null;
  pdfUrl: string;
  directCloudUrl: string;
  pdfFilename: string;
}> {
  const publicBaseUrl = getPublicAppBaseUrl();
  const toPublicUrl = (u: string): string => {
    const clean = (u || '').trim();
    if (!clean) return '';
    if (clean.startsWith('/')) return `${publicBaseUrl}${clean}`;
    return normalizeFileUrl(clean);
  };

  let pdfUrl = toPublicUrl(options.pdfUrl || '');
  let directCloudUrl = toPublicUrl(options.directCloudUrl || '');
  const pdfId = String(options.pdfId || '').trim();
  let pdfFilename = String(options.pdfFilename || `KP_SAV_AI_${Date.now()}.pdf`).trim();
  if (!pdfFilename.toLowerCase().endsWith('.pdf')) pdfFilename = `${pdfFilename}.pdf`;
  let pdfBuffer: Buffer | null = null;

  const rawPdfBase64 = String(options.pdfBase64 || '').trim();
  if (rawPdfBase64.length > 100) {
    try {
      const b64 = rawPdfBase64.includes('base64,') ? rawPdfBase64.split('base64,')[1] : rawPdfBase64;
      const decoded = Buffer.from(b64, 'base64');
      if (isValidPdfBuffer(decoded)) {
        pdfBuffer = decoded;
        if (!pdfUrl) {
          const savedPdf = await saveBufferToGallery({
            buffer: pdfBuffer,
            filename: pdfFilename,
            mimeType: 'application/pdf',
            folderId: 5,
            ownerId: options.ownerId && /^\d+$/.test(options.ownerId) ? options.ownerId : '169262990',
            description: options.description || 'КП PDF',
            baseUrl: publicBaseUrl,
            preserveAlpha: false
          });
          pdfUrl = toPublicUrl(savedPdf.galleryUrl || savedPdf.directCloudUrl);
          if (!directCloudUrl && savedPdf.directCloudUrl) {
            directCloudUrl = toPublicUrl(savedPdf.directCloudUrl);
          }
        }
      }
    } catch (e) {
      console.warn('[PDF resolve base64 warning]', e);
    }
  }

  // Check sav_user_calculations by explicit pdfId OR view-pdf URL
  const viewPdfMatch = pdfUrl.match(/\/view-pdf\/([^/?#]+)/);
  const calcLookupId = pdfId || (viewPdfMatch ? viewPdfMatch[1] : '');
  if ((!pdfUrl || !pdfBuffer || !directCloudUrl) && calcLookupId) {
    try {
      const calcRow = await getOne<any>('SELECT * FROM sav_user_calculations WHERE id = ? LIMIT 1', [calcLookupId]);
      if (calcRow?.data) {
        const parsed = typeof calcRow.data === 'string' ? JSON.parse(calcRow.data) : calcRow.data;
        if ((!pdfUrl || viewPdfMatch) && (parsed.galleryUrl || parsed.directCloudUrl)) {
          pdfUrl = toPublicUrl(parsed.galleryUrl || parsed.directCloudUrl);
        }
        if (!directCloudUrl && parsed.directCloudUrl) {
          directCloudUrl = toPublicUrl(parsed.directCloudUrl);
        }
        if (parsed.filename) pdfFilename = parsed.filename;
        if (!pdfBuffer && parsed.pdfBase64) {
          const b64 = String(parsed.pdfBase64).includes('base64,')
            ? String(parsed.pdfBase64).split('base64,')[1]
            : String(parsed.pdfBase64);
          const decoded = Buffer.from(b64, 'base64');
          if (isValidPdfBuffer(decoded)) pdfBuffer = decoded;
        }
        if (!pdfBuffer && parsed.fileId) {
          const fRow = await getOne<any>('SELECT * FROM file_storage WHERE id = ? LIMIT 1', [Number(parsed.fileId)]).catch(() => null);
          if (fRow) {
            if (!directCloudUrl && fRow.original_url?.startsWith('http')) {
              directCloudUrl = normalizeFileUrl(fRow.original_url);
            }
            const localCandidate = fRow.original_url?.startsWith('local://')
              ? fRow.original_url.replace('local://', '')
              : path.join(TEMP_FALLBACK_UPLOADS_DIR, `${fRow.file_key}_${fRow.slug}`);
            if (fs.existsSync(localCandidate)) {
              const diskBuf = fs.readFileSync(localCandidate);
              if (isValidPdfBuffer(diskBuf)) pdfBuffer = diskBuf;
            }
            if (!pdfBuffer && fRow.original_url?.startsWith('http')) {
              pdfBuffer = await fetchValidPdfFromUrl(fRow.original_url);
            }
          }
        }
      }
    } catch {}
  }

  // Check file_storage by /file/:idOrKey/:slug URL
  if ((!pdfBuffer || !directCloudUrl) && pdfUrl) {
    try {
      const idOrKeyMatch = pdfUrl.match(/\/files?\/([^/?#]+)/);
      if (idOrKeyMatch) {
        const keyOrId = idOrKeyMatch[1];
        const fRow = /^\d+$/.test(keyOrId)
          ? await getOne<any>('SELECT * FROM file_storage WHERE id = ? LIMIT 1', [parseInt(keyOrId, 10)])
          : await getOne<any>('SELECT * FROM file_storage WHERE file_key = ? OR slug = ? LIMIT 1', [keyOrId, keyOrId]);

        if (fRow) {
          if (fRow.original_url?.startsWith('http') && !directCloudUrl) {
            directCloudUrl = normalizeFileUrl(fRow.original_url);
          }
          if (!pdfBuffer) {
            const diskBackup = fRow.original_url?.startsWith('local://')
              ? fRow.original_url.replace('local://', '')
              : fRow.file_key && fRow.slug
                ? path.join(TEMP_FALLBACK_UPLOADS_DIR, `${fRow.file_key}_${fRow.slug}`)
                : '';

            if (diskBackup && fs.existsSync(diskBackup)) {
              const diskBuf = fs.readFileSync(diskBackup);
              if (isValidPdfBuffer(diskBuf)) pdfBuffer = diskBuf;
            }
            if (!pdfBuffer && fRow.original_url?.startsWith('http')) {
              pdfBuffer = await fetchValidPdfFromUrl(fRow.original_url);
            }
          }
        }
      } else if (!pdfBuffer && pdfUrl.startsWith('http') && !pdfUrl.includes('/view-pdf/')) {
        const fRowByUrl = await getOne<any>(
          'SELECT * FROM file_storage WHERE original_url = ? OR url = ? ORDER BY id DESC LIMIT 1',
          [pdfUrl, pdfUrl]
        ).catch(() => null);
        if (fRowByUrl?.file_key && fRowByUrl?.slug) {
          const diskBackup = path.join(TEMP_FALLBACK_UPLOADS_DIR, `${fRowByUrl.file_key}_${fRowByUrl.slug}`);
          if (fs.existsSync(diskBackup)) {
            const diskBuf = fs.readFileSync(diskBackup);
            if (isValidPdfBuffer(diskBuf)) pdfBuffer = diskBuf;
          }
        }
        if (!pdfBuffer) {
          pdfBuffer = await fetchValidPdfFromUrl(pdfUrl);
        }
      }
    } catch (dlErr) {
      console.warn('[PDF resolve storage warning]', dlErr);
    }
  }

  if (!pdfBuffer && directCloudUrl && directCloudUrl.startsWith('http')) {
    const fRowDirect = await getOne<any>(
      'SELECT * FROM file_storage WHERE original_url = ? OR url = ? ORDER BY id DESC LIMIT 1',
      [directCloudUrl, directCloudUrl]
    ).catch(() => null);
    if (fRowDirect?.file_key && fRowDirect?.slug) {
      const diskBackup = path.join(TEMP_FALLBACK_UPLOADS_DIR, `${fRowDirect.file_key}_${fRowDirect.slug}`);
      if (fs.existsSync(diskBackup)) {
        const diskBuf = fs.readFileSync(diskBackup);
        if (isValidPdfBuffer(diskBuf)) pdfBuffer = diskBuf;
      }
    }
    if (!pdfBuffer) {
      pdfBuffer = await fetchValidPdfFromUrl(directCloudUrl);
    }
  }

  return { pdfBuffer, pdfUrl, directCloudUrl, pdfFilename };
}

function detectImageMimeFromBuffer(buf: Buffer): { mimeType: string; ext: string } | null {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mimeType: 'image/png', ext: 'png' };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { mimeType: 'image/webp', ext: 'webp' };
  }
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') {
    return { mimeType: 'image/gif', ext: 'gif' };
  }
  return null;
}

export async function resolveImageAttachmentForRichMessage(rawImageUrl?: string | null): Promise<{
  buffer: Buffer;
  filename: string;
  mimeType: string;
} | null> {
  const clean = (rawImageUrl || '').trim();
  if (!clean) return null;

  let candidateUrl = normalizeFileUrl(clean);
  let imgBuf: Buffer | null = null;
  let baseFilename = `concept_${Date.now()}`;

  try {
    let fRow: any = null;
    const idOrKeyMatch = candidateUrl.match(/\/files?\/([^/?#]+)/i);
    if (idOrKeyMatch) {
      const keyOrId = idOrKeyMatch[1];
      fRow = /^\d+$/.test(keyOrId)
        ? await getOne<any>('SELECT * FROM file_storage WHERE id = ? LIMIT 1', [parseInt(keyOrId, 10)])
        : await getOne<any>('SELECT * FROM file_storage WHERE file_key = ? OR slug = ? LIMIT 1', [keyOrId, keyOrId]);
    }
    if (!fRow && (candidateUrl.startsWith('http://') || candidateUrl.startsWith('https://'))) {
      const altUrl = candidateUrl.replace('https://file.pro-talk.ru/tgf/', 'https://filestore.pro-talk.ru/');
      fRow = await getOne<any>(
        'SELECT * FROM file_storage WHERE original_url = ? OR url = ? OR original_url = ? OR url = ? ORDER BY id DESC LIMIT 1',
        [candidateUrl, candidateUrl, altUrl, altUrl]
      );
    }

    if (fRow) {
      if (fRow.slug) baseFilename = String(fRow.slug).replace(/\.[^.]+$/, '');
      const diskBackup = fRow.original_url?.startsWith('local://')
        ? fRow.original_url.replace('local://', '')
        : fRow.file_key && fRow.slug
          ? path.join(TEMP_FALLBACK_UPLOADS_DIR, `${fRow.file_key}_${fRow.slug}`)
          : '';

      if (diskBackup && fs.existsSync(diskBackup)) {
        const diskBytes = fs.readFileSync(diskBackup);
        if (detectImageMimeFromBuffer(diskBytes)) imgBuf = diskBytes;
      }
      if (!imgBuf && fRow.original_url?.startsWith('http')) {
        candidateUrl = normalizeFileUrl(fRow.original_url);
      }
    }
  } catch (err) {
    console.warn('[Image DB resolve note]', err);
  }

  if (!imgBuf && candidateUrl.startsWith('http')) {
    for (let attempt = 0; attempt < 2 && !imgBuf; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      try {
        const resp = await fetch(candidateUrl, { signal: ctrl.signal, redirect: 'follow' });
        if (resp.ok) {
          const fetched = Buffer.from(await resp.arrayBuffer());
          if (detectImageMimeFromBuffer(fetched)) imgBuf = fetched;
        }
      } catch (fetchErr: any) {
        console.warn(`[Image HTTP resolve attempt ${attempt + 1}/2] ${candidateUrl.slice(0, 70)}:`, fetchErr?.message || fetchErr);
      } finally {
        clearTimeout(timer);
      }
    }
  }

  if (!imgBuf) return null;
  const detected = detectImageMimeFromBuffer(imgBuf);
  if (!detected) return null;
  return {
    buffer: imgBuf,
    filename: `${baseFilename}.${detected.ext}`,
    mimeType: detected.mimeType
  };
}


