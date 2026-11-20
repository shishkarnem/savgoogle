import {
  PROXY_PRESETS,
  cleanTelegramBaseUrl,
  normalizeTelegramBotToken,
  getTelegramBotConfigAsync
} from './telegramConfig';
import {
  splitTextIntoTelegramChunks,
  htmlToTelegramRichMarkdown,
  markdownToTelegramHtml
} from './telegramFormatting';

function isPermanentTelegramChatError(description?: string | null): boolean {
  if (!description) return false;
  return /chat not found|bot was blocked|user is deactivated|bot can't initiate conversation|chat was deleted/i.test(description);
}

/**
 * Send document / database backup via Telegram Bot API with proxy & fallback
 */
export async function sendTelegramDocument(options: {
  chatId: string | number;
  fileBuffer: Buffer | Uint8Array;
  filename: string;
  caption?: string;
  botToken?: string;
  apiBaseUrl?: string;
  timeoutMs?: number;
}): Promise<{ ok: boolean; result?: any; error?: string; usedFallback?: boolean; unreachableChat?: boolean }> {
  const config = await getTelegramBotConfigAsync();
  const token = normalizeTelegramBotToken(options.botToken || config.botToken);
  const rawBase = options.apiBaseUrl || config.apiBaseUrl || PROXY_PRESETS.dialog_ai;
  const primaryBase = cleanTelegramBaseUrl(rawBase);
  const timeoutMs = options.timeoutMs || 90000;
  const cleanChatId = String(options.chatId || config.adminTelegramId).trim();

  if (!token) return { ok: false, error: 'Bot token is missing' };
  const rawBuf = Buffer.isBuffer(options.fileBuffer) ? options.fileBuffer : Buffer.from(options.fileBuffer || []);
  if (rawBuf.length === 0) {
    return { ok: false, error: 'Document buffer is empty (0 bytes)' };
  }

  const lowerName = options.filename.toLowerCase();
  if (lowerName.endsWith('.pdf') && rawBuf.subarray(0, 5).toString('latin1') !== '%PDF-') {
    return { ok: false, error: 'Document buffer is not a valid PDF (%PDF- header missing)' };
  }

  const mimeType = lowerName.endsWith('.pdf')
    ? 'application/pdf'
    : lowerName.endsWith('.png')
      ? 'image/png'
      : lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')
        ? 'image/jpeg'
        : lowerName.endsWith('.webp')
          ? 'image/webp'
          : lowerName.endsWith('.docx')
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : lowerName.endsWith('.zip')
              ? 'application/zip'
              : lowerName.endsWith('.gz')
                ? 'application/gzip'
                : 'application/octet-stream';

  const buildFormData = (includeHtml = true) => {
    const fd = new FormData();
    fd.append('chat_id', cleanChatId);
    if (options.caption) {
      if (includeHtml) {
        fd.append('caption', options.caption.slice(0, 1020));
        fd.append('parse_mode', 'HTML');
      } else {
        const plainCaption = options.caption.replace(/<\/?[^>]+(>|$)/g, '').slice(0, 1020);
        fd.append('caption', plainCaption);
      }
    }
    const blob = new Blob([rawBuf], { type: mimeType });
    fd.append('document', blob, options.filename);
    return fd;
  };

  const trySendDoc = async (baseUrl: string, includeHtml: boolean) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${baseUrl}/bot${token}/sendDocument`, {
      method: 'POST',
      body: buildFormData(includeHtml),
      signal: controller.signal
    });
    clearTimeout(timer);
    const data: any = await res.json().catch(() => null);
    const apiOk = Boolean(res.ok && data?.ok);
    const docSize = data?.result?.document?.file_size;
    const isZeroBytePdf = apiOk && lowerName.endsWith('.pdf') && (!data?.result?.document || (typeof docSize === 'number' && docSize <= 0));
    return {
      ok: Boolean(apiOk && !isZeroBytePdf),
      result: data?.result,
      description: isZeroBytePdf
        ? 'Proxy returned empty/missing document'
        : data?.description || `HTTP ${res.status}`
    };
  };

  const primaryUrl = `${primaryBase}/bot${token}/sendDocument`;

  try {
    const first = await trySendDoc(primaryBase, true);
    if (first.ok) {
      console.log(`[Telegram Document Proxy] ✅ File sent (${options.filename}, ${rawBuf.length} bytes) via ${primaryBase}`);
      return { ok: true, result: first.result };
    }
    if (isPermanentTelegramChatError(first.description)) {
      console.info(`[Telegram Document Proxy] Chat ${cleanChatId} unreachable (${first.description}); skipped fallback.`);
      return { ok: false, error: first.description, unreachableChat: true };
    }
    if (/can't parse entities|unsupported start tag|entity/i.test(first.description)) {
      const plainPrimary = await trySendDoc(primaryBase, false);
      if (plainPrimary.ok) {
        console.log(`[Telegram Document Proxy] ✅ File sent (${options.filename}, ${rawBuf.length} bytes) via ${primaryBase} (plain caption fallback)`);
        return { ok: true, result: plainPrimary.result, usedFallback: true };
      }
    }
    throw new Error(first.description);
  } catch (err: any) {
    console.warn(`[Telegram Document Proxy] Primary failed (${primaryUrl}):`, err.message);

    const fallbackBase = primaryBase.includes('dialog.ai') ? 'https://api.telegram.org' : PROXY_PRESETS.dialog_ai;

    try {
      const fbRes = await trySendDoc(fallbackBase, true);
      if (fbRes.ok) {
        console.log(`[Telegram Document Proxy] ✅ File sent via fallback (${fallbackBase})`);
        return { ok: true, result: fbRes.result, usedFallback: true };
      }
      if (isPermanentTelegramChatError(fbRes.description)) {
        return { ok: false, error: fbRes.description, unreachableChat: true };
      }
      if (/can't parse entities|unsupported start tag|entity/i.test(fbRes.description)) {
        const fbPlain = await trySendDoc(fallbackBase, false);
        if (fbPlain.ok) {
          console.log(`[Telegram Document Proxy] ✅ File sent via fallback (${fallbackBase}, plain caption)`);
          return { ok: true, result: fbPlain.result, usedFallback: true };
        }
        return { ok: false, error: fbPlain.description };
      }
      return { ok: false, result: fbRes.result, error: fbRes.description };
    } catch (fbErr: any) {
      return { ok: false, error: `Fallback failed: ${fbErr.message}` };
    }
  }
}

/**
 * Send photo with optional caption via Telegram Bot API with proxy & direct fallback
 */
export async function sendTelegramPhoto(options: {
  chatId: string | number;
  photoUrl: string;
  caption?: string;
  parseMode?: 'HTML' | 'Markdown';
  botToken?: string;
  apiBaseUrl?: string;
  timeoutMs?: number;
  replyMarkup?: any;
}): Promise<{ ok: boolean; result?: any; error?: string }> {
  const config = await getTelegramBotConfigAsync();
  const token = normalizeTelegramBotToken(options.botToken || config.botToken);
  const rawBase = options.apiBaseUrl || config.apiBaseUrl || PROXY_PRESETS.dialog_ai;
  const primaryBase = cleanTelegramBaseUrl(rawBase);
  const cleanChatId = String(options.chatId || config.adminTelegramId).trim();
  const timeoutMs = options.timeoutMs || 20000;

  if (!token || !cleanChatId || !options.photoUrl) {
    return { ok: false, error: 'Missing required photo params' };
  }

  const normalizedPhoto = options.photoUrl.replace(/^https?:\/\/filestore\.pro-talk\.ru\//i, 'https://file.pro-talk.ru/tgf/');
  const caption = options.caption ? options.caption.slice(0, 1020) : undefined;
  const payload: any = {
    chat_id: cleanChatId,
    photo: normalizedPhoto,
    parse_mode: options.parseMode || 'HTML'
  };
  if (caption) payload.caption = caption;
  if (options.replyMarkup) payload.reply_markup = options.replyMarkup;

  const trySend = async (base: string) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(`${base}/bot${token}/sendPhoto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    const data: any = await res.json().catch(() => null);
    return { ok: Boolean(res.ok && data?.ok), result: data?.result, error: data?.description || `HTTP ${res.status}` };
  };

  try {
    const first = await trySend(primaryBase);
    if (first.ok) return first;
    if (isPermanentTelegramChatError(first.error)) return first;
    const fallbackBase = primaryBase.includes('dialog.ai') ? 'https://api.telegram.org' : PROXY_PRESETS.dialog_ai;
    const second = await trySend(fallbackBase);
    return second;
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Photo send failed' };
  }
}

export interface EphemeralMessageParameters {
  callback_query_id?: string;
  receiver_user_id?: number;
  replace_callback_query_message?: boolean;
}

export async function answerTelegramCallbackQuery(options: {
  callbackQueryId: string;
  text?: string;
  showAlert?: boolean;
  botToken?: string;
  apiBaseUrl?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const config = await getTelegramBotConfigAsync();
  const token = normalizeTelegramBotToken(options.botToken || config.botToken);
  const rawBase = options.apiBaseUrl || config.apiBaseUrl || PROXY_PRESETS.dialog_ai;
  const primaryBase = cleanTelegramBaseUrl(rawBase);
  if (!token || !options.callbackQueryId) return { ok: false, error: 'Missing token or callback_query_id' };

  const payload: any = { callback_query_id: options.callbackQueryId };
  if (options.text) payload.text = options.text.slice(0, 190);
  if (options.showAlert) payload.show_alert = true;

  const fallbackBase = primaryBase.includes('dialog.ai') ? 'https://api.telegram.org' : PROXY_PRESETS.dialog_ai;
  for (const base of [primaryBase, fallbackBase]) {
    try {
      const res = await fetch(`${base}/bot${token}/answerCallbackQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data: any = await res.json().catch(() => null);
      if (res.ok && data?.ok) return { ok: true };
    } catch {}
  }
  return { ok: false, error: 'answerCallbackQuery failed' };
}

/**
 * Send message via Telegram Bot API with Rich Message, HTML, Proxy and Plain-text fallbacks
 */
export async function sendTelegramMessage(
  arg1:
    | string
    | {
        chatId?: string | number;
        text: string;
        parseMode?: 'HTML' | 'Markdown' | 'MarkdownV2';
        botToken?: string;
        apiBaseUrl?: string;
        timeoutMs?: number;
        replyMarkup?: any;
        ephemeralMessageParameters?: EphemeralMessageParameters;
      },
  arg2?: string | number,
  arg3?: string,
  arg4?: any
): Promise<any> {
  const config = await getTelegramBotConfigAsync();
  let chatId: string | number | undefined;
  let text: string;
  let parseMode = 'HTML';
  let botToken = config.botToken;
  let apiBaseUrl = config.apiBaseUrl;
  let replyMarkup: any = undefined;
  let ephemeralMessageParameters: EphemeralMessageParameters | undefined = undefined;
  let timeoutMs = 15000;
  let isOptionsObj = false;

  if (typeof arg1 === 'object' && arg1 !== null) {
    isOptionsObj = true;
    chatId = arg1.chatId;
    text = arg1.text;
    parseMode = arg1.parseMode || 'HTML';
    if (arg1.botToken) botToken = arg1.botToken;
    if (arg1.apiBaseUrl) apiBaseUrl = arg1.apiBaseUrl;
    if (arg1.replyMarkup) replyMarkup = arg1.replyMarkup;
    if (arg1.ephemeralMessageParameters) ephemeralMessageParameters = arg1.ephemeralMessageParameters;
    if (arg1.timeoutMs) timeoutMs = arg1.timeoutMs;
  } else {
    botToken = (arg1 || config.botToken).trim();
    chatId = arg2 as any;
    text = arg3 as string;
    replyMarkup = arg4;
  }

  const cleanToken = (botToken || config.botToken || '7656117989:AAFg2ThSRkaHFFOUp0EmxU3kMSBbIgrRn6o').trim();
  const cleanChatId = chatId ? String(chatId).trim() : (ephemeralMessageParameters?.callback_query_id ? '' : config.adminTelegramId);

  if (!cleanToken || (!cleanChatId && !ephemeralMessageParameters?.callback_query_id) || ['undefined', 'null', 'Гость', '—', '0'].includes(cleanChatId)) {
    return isOptionsObj ? { ok: false, error: 'Bot token or Chat ID is invalid' } : false;
  }

  const rawBase = apiBaseUrl || config.apiBaseUrl || PROXY_PRESETS.dialog_ai;
  const primaryBase = cleanTelegramBaseUrl(rawBase);
  const supportsRich = primaryBase.includes('dialog.ai') || primaryBase.includes('atiks.org');

  const hasRichHtmlBlocks = /<(h[1-6]|table|details|tg-button|tg-document|figure)\b/i.test(text || '');
  const hasHtmlMarkup = /<\/?(b|strong|i|em|code|a|blockquote|details|summary|p|br|pre|h[1-6]|table|tr|td|th|ul|ol|li|tg-button|tg-document|figure)\b/i.test(text || '');

  if (supportsRich && text && text.length <= 32700) {
    const richPayloadObj = hasRichHtmlBlocks
      ? { html: text }
      : { markdown: text && hasHtmlMarkup ? htmlToTelegramRichMarkdown(text) : text || '' };
    const richUrl = `${primaryBase}/bot${cleanToken}/sendRichMessage`;
    const richPayload: any = {
      rich_message: richPayloadObj
    };
    if (cleanChatId) richPayload.chat_id = cleanChatId;
    if (replyMarkup) richPayload.reply_markup = replyMarkup;
    if (ephemeralMessageParameters) richPayload.ephemeral_message_parameters = ephemeralMessageParameters;

    try {
      const richCtrl = new AbortController();
      const richTimer = setTimeout(() => richCtrl.abort(), timeoutMs);
      const resRich = await fetch(richUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(richPayload),
        signal: richCtrl.signal
      });
      clearTimeout(richTimer);

      const dataRich: any = await resRich.json().catch(() => null);
      if (resRich.ok && dataRich?.ok) {
        return isOptionsObj ? { ok: true, result: dataRich.result } : true;
      }
      const descRich = dataRich?.description || resRich.statusText || '';
      if (/chat not found|bot was blocked|user is deactivated|bot can't initiate conversation|chat was deleted/i.test(descRich)) {
        return isOptionsObj ? { ok: false, error: descRich } : false;
      }
    } catch (richErr: any) {
      console.log(`[Telegram Proxy] sendRichMessage failed (${richUrl}):`, richErr.message);
    }
  }

  if (text && text.length > 3800) {
    const chunks = splitTextIntoTelegramChunks(text, 3800);
    let finalResult: any = null;
    for (let i = 0; i < chunks.length; i++) {
      const isLast = i === chunks.length - 1;
      const res = await sendTelegramMessage({
        chatId: cleanChatId,
        text: chunks[i],
        parseMode: parseMode as any,
        botToken: cleanToken,
        apiBaseUrl: primaryBase,
        timeoutMs,
        replyMarkup: isLast ? replyMarkup : undefined
      });
      if (isLast) finalResult = res;
    }
    return finalResult;
  }

  let htmlText = text || '';
  if (!hasHtmlMarkup || /^#+\s+/m.test(htmlText) || htmlText.includes('**')) {
    htmlText = markdownToTelegramHtml(htmlText);
  }

  if (parseMode === 'HTML') {
    htmlText = htmlText.replace(/<details[^>]*>\s*<summary>([\s\S]*?)<\/summary>\s*([\s\S]*?)<\/details>/gi, '\n<blockquote expandable><b>$1</b>\n\n$2</blockquote>\n');
    htmlText = htmlText.replace(/<\/?details[^>]*>/gi, '');
    htmlText = htmlText.replace(/<\/?summary[^>]*>/gi, '');
  }

  const payload: any = {
    chat_id: cleanChatId,
    text: htmlText,
    parse_mode: parseMode,
    disable_web_page_preview: false
  };
  if (replyMarkup) payload.reply_markup = replyMarkup;

  const primaryUrl = `${primaryBase}/bot${cleanToken}/sendMessage`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(primaryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timer);

    const data: any = await res.json().catch(() => null);
    if (res.ok && data?.ok) {
      return isOptionsObj ? { ok: true, result: data.result } : true;
    }

    const desc = data?.description || res.statusText || '';
    if (/chat not found|bot was blocked|user is deactivated|bot can't initiate conversation|chat was deleted/i.test(desc)) {
      return isOptionsObj ? { ok: false, error: desc } : false;
    }
    throw new Error(desc || `HTTP ${res.status}`);
  } catch (primaryErr: any) {
    const fallbackBase = primaryBase.includes('dialog.ai') ? 'https://api.telegram.org' : PROXY_PRESETS.dialog_ai;
    const fallbackUrl = `${fallbackBase}/bot${cleanToken}/sendMessage`;

    try {
      const fbController = new AbortController();
      const fbTimer = setTimeout(() => fbController.abort(), timeoutMs);
      const resFb = await fetch(fallbackUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: fbController.signal
      });
      clearTimeout(fbTimer);

      const dataFb: any = await resFb.json().catch(() => null);
      if (resFb.ok && dataFb?.ok) {
        return isOptionsObj ? { ok: true, result: dataFb.result, usedFallback: true } : true;
      }
    } catch (_) {}

    try {
      const plainText = (text || '')
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '$1: $2')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
        .replace(/<a\s+href="([^"]+)">([\s\S]*?)<\/a>/gi, '$2 ($1)')
        .replace(/<\/?[^>]+(>|$)/g, '')
        .replace(/&#8205;/g, '')
        .replace(/[*_`#]/g, '')
        .trim();

      const plainPayload: any = { chat_id: cleanChatId, text: plainText, disable_web_page_preview: false };
      if (replyMarkup) plainPayload.reply_markup = replyMarkup;

      const resPlain = await fetch(`${primaryBase}/bot${cleanToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(plainPayload)
      });
      const dataPlain: any = await resPlain.json().catch(() => null);
      if (resPlain.ok && dataPlain?.ok) {
        return isOptionsObj ? { ok: true, result: dataPlain.result } : true;
      }
    } catch (_) {}

    return isOptionsObj ? { ok: false, error: primaryErr.message } : false;
  }
}

export interface RichMediaBinaryAttachment {
  id: string;
  type: 'photo' | 'document';
  buffer: Buffer;
  filename: string;
  mimeType: string;
}

/**
 * Send unified Telegram Bot API 10.1–10.3 Rich Message containing HTML layout, tables,
 * embedded inline <tg-button> elements, photo, PDF document attachment, and collapsed <details> TZ
 * in a SINGLE Telegram message.
 */
export async function sendTelegramRichMessage(options: {
  chatId?: string | number;
  html: string;
  photoAttachment?: { buffer: Buffer; filename: string; mimeType: string } | null;
  documentAttachment?: { buffer: Buffer; filename: string; mimeType?: string } | null;
  extraAttachments?: RichMediaBinaryAttachment[];
  replyMarkup?: any;
  ephemeralMessageParameters?: EphemeralMessageParameters;
  botToken?: string;
  apiBaseUrl?: string;
  timeoutMs?: number;
}): Promise<{
  ok: boolean;
  result?: any;
  photoSent: boolean;
  documentSent: boolean;
  fileSize?: number;
  fileName?: string;
  error?: string;
  usedFallback?: boolean;
  unreachableChat?: boolean;
}> {
  const config = await getTelegramBotConfigAsync();
  const token = normalizeTelegramBotToken(options.botToken || config.botToken);
  const rawBase = options.apiBaseUrl || config.apiBaseUrl || PROXY_PRESETS.dialog_ai;
  const primaryBase = cleanTelegramBaseUrl(rawBase);
  const fallbackBase = primaryBase.includes('dialog.ai') ? 'https://api.telegram.org' : PROXY_PRESETS.dialog_ai;
  const cleanChatId = options.chatId
    ? String(options.chatId).trim()
    : (options.ephemeralMessageParameters?.callback_query_id ? '' : config.adminTelegramId);
  const timeoutMs = options.timeoutMs || 90000;

  if (!token || (!cleanChatId && !options.ephemeralMessageParameters?.callback_query_id) || ['0', 'null', 'undefined', 'Гость', '—'].includes(cleanChatId)) {
    return { ok: false, photoSent: false, documentSent: false, error: 'Bot token or Chat ID is invalid' };
  }

  const sendAttempt = async (baseUrl: string, includePhoto: boolean) => {
    let htmlBody = String(options.html || '')
      // Never allow green ("success") or red ("danger") button styles
      .replace(/style=["'](success|danger)["']/gi, 'style="primary"')
      // Normalize Bot API <tg-button> callback attributes
      .replace(/type=["']callback["']/gi, 'type="callback_data"')
      .replace(/\bcallback_data=/gi, 'data=');
    const mediaList: Array<{ id: string; media: { type: string; media: string } }> = [];
    const blobs: Array<{ field: string; buffer: Buffer; filename: string; mimeType: string }> = [];

    const hasValidPhoto =
      includePhoto &&
      options.photoAttachment?.buffer &&
      options.photoAttachment.buffer.length >= 200;

    if (hasValidPhoto && options.photoAttachment) {
      mediaList.push({ id: 'hero_photo', media: { type: 'photo', media: 'attach://hero_photo' } });
      blobs.push({
        field: 'hero_photo',
        buffer: options.photoAttachment.buffer,
        filename: options.photoAttachment.filename || 'concept.png',
        mimeType: options.photoAttachment.mimeType || 'image/png'
      });
    } else {
      htmlBody = htmlBody
        .replace(/<figure>\s*<img[^>]*tg:\/\/photo\?id=hero_photo[^>]*>[\s\S]*?<\/figure>/gi, '')
        .replace(/<img[^>]*tg:\/\/photo\?id=hero_photo[^>]*\/?>/gi, '');
    }

    const docBuf = options.documentAttachment?.buffer;
    const docName = options.documentAttachment?.filename || 'KP_SAV_AI.pdf';
    const isPdfDoc = docName.toLowerCase().endsWith('.pdf');
    const hasValidDoc = Boolean(
      docBuf &&
        docBuf.length > 200 &&
        (!isPdfDoc || docBuf.subarray(0, 5).toString('latin1') === '%PDF-')
    );

    if (hasValidDoc && docBuf) {
      mediaList.push({ id: 'kp_pdf', media: { type: 'document', media: 'attach://kp_pdf' } });
      blobs.push({
        field: 'kp_pdf',
        buffer: docBuf,
        filename: docName,
        mimeType: options.documentAttachment?.mimeType || 'application/pdf'
      });
    } else {
      htmlBody = htmlBody
        .replace(/<figure>\s*<tg-document[^>]*tg:\/\/document\?id=kp_pdf[^>]*>[\s\S]*?<\/figure>/gi, '')
        .replace(/<tg-document[^>]*tg:\/\/document\?id=kp_pdf[^>]*\/?>/gi, '');
    }

    for (const extra of options.extraAttachments || []) {
      if (!extra?.buffer || extra.buffer.length < 100) continue;
      mediaList.push({ id: extra.id, media: { type: extra.type, media: `attach://${extra.id}` } });
      blobs.push({
        field: extra.id,
        buffer: extra.buffer,
        filename: extra.filename,
        mimeType: extra.mimeType
      });
    }

    if (htmlBody.length > 32700) {
      htmlBody = `${htmlBody.slice(0, 32600)}`;
    }

    const richObj: any = { html: htmlBody };
    if (mediaList.length > 0) richObj.media = mediaList;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let resp: Response;
    try {
      if (blobs.length > 0) {
        const fd = new FormData();
        if (cleanChatId) fd.append('chat_id', cleanChatId);
        fd.append('rich_message', JSON.stringify(richObj));
        if (options.replyMarkup) {
          fd.append('reply_markup', JSON.stringify(options.replyMarkup));
        }
        if (options.ephemeralMessageParameters) {
          fd.append('ephemeral_message_parameters', JSON.stringify(options.ephemeralMessageParameters));
        }
        for (const b of blobs) {
          fd.append(b.field, new Blob([b.buffer], { type: b.mimeType }), b.filename);
        }
        resp = await fetch(`${baseUrl}/bot${token}/sendRichMessage`, {
          method: 'POST',
          body: fd,
          signal: ctrl.signal
        });
      } else {
        const payload: any = { rich_message: richObj };
        if (cleanChatId) payload.chat_id = cleanChatId;
        if (options.replyMarkup) payload.reply_markup = options.replyMarkup;
        if (options.ephemeralMessageParameters) payload.ephemeral_message_parameters = options.ephemeralMessageParameters;
        resp = await fetch(`${baseUrl}/bot${token}/sendRichMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: ctrl.signal
        });
      }
    } finally {
      clearTimeout(timer);
    }

    const data: any = await resp.json().catch(() => null);
    const desc = String(data?.description || `HTTP ${resp.status}`);
    if (resp.ok && data?.ok) {
      const blocks = Array.isArray(data?.result?.rich_message?.blocks) ? data.result.rich_message.blocks : [];
      const photoBlock = blocks.find((b: any) => b?.type === 'photo' && b?.photo);
      const docBlock = blocks.find((b: any) => b?.type === 'document' && b?.document);
      const sentSize = docBlock?.document?.file_size ?? (hasValidDoc && docBuf ? docBuf.length : undefined);
      const sentName = docBlock?.document?.file_name ?? (hasValidDoc ? docName : undefined);
      return {
        ok: true,
        result: data.result,
        photoSent: Boolean(hasValidPhoto && (photoBlock || resp.ok)),
        documentSent: Boolean(hasValidDoc && (docBlock || resp.ok)),
        fileSize: sentSize,
        fileName: sentName
      };
    }

    return { ok: false, photoSent: false, documentSent: false, description: desc };
  };

  for (const base of [primaryBase, fallbackBase]) {
    try {
      const res1 = await sendAttempt(base, true);
      if (res1.ok) {
        return {
          ok: true,
          result: res1.result,
          photoSent: res1.photoSent,
          documentSent: res1.documentSent,
          fileSize: res1.fileSize,
          fileName: res1.fileName,
          usedFallback: base !== primaryBase
        };
      }
      if (isPermanentTelegramChatError(res1.description)) {
        console.info(`[Telegram RichMessage] Chat ${cleanChatId || 'callback'} unreachable (${res1.description}); skipped fallbacks.`);
        return { ok: false, photoSent: false, documentSent: false, error: res1.description, unreachableChat: true };
      }
      console.warn(`[Telegram RichMessage] ${base} attempt with photo failed: ${res1.description}`);
      // If photo failed validation/dimensions, retry cleanly without photo while keeping document & rich HTML
      if (options.photoAttachment) {
        const resNoPhoto = await sendAttempt(base, false);
        if (resNoPhoto.ok) {
          console.warn(`[Telegram RichMessage] ${base} succeeded ONLY after dropping photo (${res1.description})`);
          return {
            ok: true,
            result: resNoPhoto.result,
            photoSent: false,
            documentSent: resNoPhoto.documentSent,
            fileSize: resNoPhoto.fileSize,
            fileName: resNoPhoto.fileName,
            usedFallback: base !== primaryBase
          };
        }
        if (isPermanentTelegramChatError(resNoPhoto.description)) {
          return { ok: false, photoSent: false, documentSent: false, error: resNoPhoto.description, unreachableChat: true };
        }
      }
    } catch (err: any) {
      console.warn(`[Telegram RichMessage] ${base} error:`, err?.message || err);
    }
  }

  return { ok: false, photoSent: false, documentSent: false, error: 'sendRichMessage failed on primary and fallback gateways' };
}

