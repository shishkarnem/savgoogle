import nodemailer from 'nodemailer';
import { getAll, getOne, runSql } from '../../db/database';
import { sendTelegramMessage, sendTelegramRichMessage, sendTelegramPhoto } from '../telegram';
import {
  sendProTalkMessageAsync,
  getProTalkLastReply,
  generateDirectImageWithProTalk,
  mirrorRemoteImageToStorage
} from '../protalk';
import { resolveImageAttachmentForRichMessage } from '../galleryStorageService';
import {
  type MemePost,
  getMskDate,
  getMemeAutopilotConfigAsync,
  updateMemeAutopilotConfigAsync,
  getMemeBotCredentialsAsync,
  getMemeInlineKeyboard,
  getAutopilotProgress,
  updateAutopilotProgress
} from './autopilotConfig';
import {
  parseMemeJsonResponse,
  extractOrGenerateMemeHooks,
  synthesizeSteampunkImagePrompt,
  formatMemeTelegramRichHtml,
  formatMemeTelegramCaptionHtml,
  formatMemeEmailHtml,
  checkEmailRateLimit,
  recordEmailSentTimestamp
} from './autopilotFormatting';
import { normalizeQueueDatesAsync, schedulePostCascade } from './autopilotScheduling';

const adminSendLock = new Map<string, number>();
let isMorningGenerationInProgress = false;

export async function getMemeSmtpTransporterAsync() {
  const mailCfg =
    (await getOne<any>("SELECT * FROM mail_config WHERE id = 'primary_mail' LIMIT 1")) || {
      account_email: 'info@arenda-ropa.com',
      out_server: 'mail.hosting.reg.ru',
      smtp_ssl_port: 465,
      password: process.env.SMTP_PASSWORD || 'eV5?rW4?fEiP5*mC'
    };

  const transporter = nodemailer.createTransport({
    host: mailCfg.out_server || 'mail.hosting.reg.ru',
    port: Number(mailCfg.smtp_ssl_port) || 465,
    secure: true,
    connectionTimeout: 8000,
    socketTimeout: 8000,
    auth: {
      user: mailCfg.account_email || 'info@arenda-ropa.com',
      pass: mailCfg.password || process.env.SMTP_PASSWORD || 'eV5?rW4?fEiP5*mC'
    },
    tls: { rejectUnauthorized: false }
  });

  return { transporter, fromEmail: mailCfg.account_email || 'info@arenda-ropa.com' };
}

export async function generateMemePost(
  targetAudience: 'clients' | 'partners',
  options: { customTopic?: string; customPrompt?: string; existingImageUrl?: string; existingImagePrompt?: string } = {}
): Promise<MemePost> {
  const dayName = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).format(getMskDate());
  const audienceLabel = targetAudience === 'partners' ? 'Партнеры' : 'Клиенты';
  const currentProgress = getAutopilotProgress();

  updateAutopilotProgress({
    isActive: true,
    step: 1,
    totalSteps: 3,
    stageName: `1/3 Запрос текста мема и промпта в одном JSON [${audienceLabel}]`,
    detail: 'Генерация хуков H1/H2, текста и промпта 16:9 в едином запросе...',
    percent: 25,
    currentAudience: targetAudience,
    startedAt: currentProgress.startedAt || Date.now()
  });

  const sessionChatId = `meme_${targetAudience}_${Date.now()}`;
  const promptKey = targetAudience === 'partners' ? 'meme_reminder_partners' : 'meme_reminder_clients';
  let dbSavedPrompt = '';
  try {
    const row = await getOne<{ system_prompt: string }>('SELECT system_prompt FROM ai_prompts WHERE prompt_key = ?', [
      promptKey
    ]);
    if (row?.system_prompt && row.system_prompt.trim().length > 40) {
      dbSavedPrompt = row.system_prompt.trim();
    }
  } catch (_) {}

  const singleJsonPrompt =
    options.customPrompt ||
    dbSavedPrompt ||
    `Ты — ведущий креативный сценарист и арт-директор компании SAV AI.
Создай сатирический бизнес-мем для аудитории: ${
      targetAudience === 'partners'
        ? 'Партнеры SAV AI (пассивный доход, партнерская сеть, сделки закрываются алгоритмами без ночной рутины)'
        : 'Клиенты SAV AI (предприниматели, потерянные клиенты в 3 ночи, ночные таблицы Excel против легкости и прибыли от ИИ-продавца SAV AI)'
    }.
Контекст: Сегодня ${dayName}. Фокус темы: ${options.customTopic || 'будни бизнеса, потерянные клиенты, дожимы и автоматизация'}.

Правила:
1. Ответь одним валидным JSON-объектом без вступительных или заключительных слов.
2. Не вызывай никакие внутренние функции или генерацию картинок — картинка создается внешней системой через функцию 621.

Формат JSON:
{
  "h1": "Остроумный емкий заголовок-хук без капслока",
  "h2": "Подзаголовок-контраст или ироничный вывод без капслока",
  "text": "Текст мема: 2-3 коротких абзаца с легким ироничным тоном без капслока и фразой-призывом нажать кнопку «${
    targetAudience === 'partners' ? 'Твой ИИ-Партнер' : 'Хочу ИИ-бизнес'
  }» ниже.",
  "image_prompt": "Высокодетализированный сатирический стимпанк-арт 16:9 с харизматичным стимпанк роботом в стиле Apple Liquid Glass, без текста и надписей."
}`;

  let rawAiReply = '';
  try {
    await sendProTalkMessageAsync(sessionChatId, singleJsonPrompt);
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 1200));
      const reply = await getProTalkLastReply(sessionChatId, 'meme_service', singleJsonPrompt);
      if (reply?.message && reply.message.length > 25 && !reply.message.includes('с начала диалога')) {
        rawAiReply = reply.message.trim();
        break;
      }
    }
  } catch (pErr) {
    console.warn('[Meme Autopilot] ProTalk error, using programmatic fallback:', pErr);
  }

  const parsed = parseMemeJsonResponse(rawAiReply);
  let textRich = parsed?.text?.trim() || '';
  let imagePrompt = options.existingImagePrompt || parsed?.image_prompt?.trim() || '';
  let h1 = parsed?.h1?.trim() || '';
  let h2 = parsed?.h2?.trim() || '';

  if (!textRich || textRich.length < 30) {
    if (rawAiReply && !rawAiReply.startsWith('{') && rawAiReply.length > 40) {
      textRich = rawAiReply;
    } else if (targetAudience === 'partners') {
      textRich =
        '⚙️ **Хроники партнерского спокойствия**\n\nПока где-то менеджеры вручную переписывают коммерческие предложения в полночь, наши ИИ-агенты уже закрыли три сделки и начислили партнерские баллы.\n\n> *«Лучшая работа — это та, за которую платит алгоритм, пока ты пьешь утренний эспрессо.»*\n\nЗагляни в баланс и проверь актуальные выплаты по рефералам. Роботы на боевом дежурстве! 👇';
    } else {
      textRich =
        '☕ **Утро доброе, бизнес непобедимый!**\n\nГде-то во Вселенной клиент написал в три часа ночи: *«А можно скидку и презентацию?»* — и обычный менеджер ответит только к полудню.\n\nНаш стимпанк ИИ-продавец ответил через **0.4 секунды**, квалифицировал бюджет, посчитал экономику и вежливо забронировал встречу.\n\n> Рутина крадет время. ИИ возвращает прибыль.\n\nГотовы подключить железного продавца? Нажмите кнопку ниже! 👇';
    }
  }

  if (!h1 || !h2) {
    const hooks = extractOrGenerateMemeHooks(textRich, targetAudience);
    if (!h1) h1 = hooks.h1;
    if (!h2) h2 = hooks.h2;
  }
  if (!imagePrompt || imagePrompt.length < 30) {
    imagePrompt = synthesizeSteampunkImagePrompt(textRich, targetAudience);
  }

  updateAutopilotProgress({
    step: 2,
    stageName: `2/3 Создание 16:9 иллюстрации через функцию 621 [${audienceLabel}]`,
    detail: `Отрисовка стимпанк-арта: ${h1}`,
    percent: 65
  });

  let imageUrl: string | null = options.existingImageUrl || null;
  if (!imageUrl) {
    try {
      imageUrl = await generateDirectImageWithProTalk(imagePrompt, 55000, undefined, `SAV AI Meme (${dayName})`);
    } catch (imgErr) {
      console.warn('[Meme Autopilot] Function 621 image generation warning:', imgErr);
    }
    if (!imageUrl) {
      imageUrl =
        'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQPBXZjOg0wCy02DipyAF0ONAA9cBphACYGfAoDNREZEyMtKgssKwEKW04KZHA0dDUAJgtXPBo4NRQmEVBrZVICawB2UgdrCjgNKQkRJBVyNhwhaT8nQz0CdhBRAyAcKD4sGAMiDDQMAzouHg5oB3dWCmN4.png';
    }
  }

  updateAutopilotProgress({
    step: 3,
    stageName: `3/3 Фиксация мема в базе данных и предпросмотр [${audienceLabel}]`,
    detail: 'Сохранение поста в таблицу meme_posts',
    percent: 90
  });

  const postId = `meme_${targetAudience}_${Date.now()}`;
  const nowIso = new Date().toISOString();
  const post: MemePost = {
    id: postId,
    target_audience: targetAudience,
    title: h1,
    subtitle: h2,
    text_rich: textRich,
    image_url: imageUrl,
    image_prompt: imagePrompt,
    status: 'draft',
    scheduled_for: null,
    admin_test_sent_at: null,
    recipients_total: 0,
    recipients_sent: 0,
    recipients_blocked: 0,
    recipients_failed: 0,
    created_at: nowIso,
    updated_at: nowIso
  };

  await runSql(
    `
    INSERT INTO meme_posts (
      id, target_audience, title, subtitle, text_rich, image_url, image_prompt,
      status, scheduled_for, admin_test_sent_at, recipients_total,
      recipients_sent, recipients_blocked, recipients_failed, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
    [
      post.id,
      post.target_audience,
      post.title,
      post.subtitle,
      post.text_rich,
      post.image_url,
      post.image_prompt,
      post.status,
      post.scheduled_for,
      post.admin_test_sent_at,
      post.recipients_total,
      post.recipients_sent,
      post.recipients_blocked,
      post.recipients_failed,
      post.created_at,
      post.updated_at
    ]
  );

  return post;
}

export async function regeneratePostImage(postId: string, customPrompt?: string): Promise<string | null> {
  const post = await getOne<MemePost>('SELECT * FROM meme_posts WHERE id = ?', [postId]);
  if (!post) throw new Error('Пост не найден');

  const sessionChatId = `regen_${post.target_audience}_${Date.now()}`;
  const promptToUse = customPrompt || post.image_prompt || synthesizeSteampunkImagePrompt(post.text_rich, post.target_audience);

  const newUrl = await generateDirectImageWithProTalk(
    promptToUse,
    55000,
    sessionChatId,
    `SAV AI Regenerated Meme (${post.target_audience})`
  );

  if (newUrl) {
    await runSql('UPDATE meme_posts SET image_url = ?, image_prompt = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
      newUrl,
      promptToUse,
      postId
    ]);
    return newUrl;
  }
  return null;
}

interface PersistedPostMedia {
  imageUrl: string | null;
  photoAttachment: { buffer: Buffer; filename: string; mimeType: string } | null;
}

async function ensurePostImagePersistedAndLoadAttachment(post: MemePost): Promise<PersistedPostMedia> {
  let effectiveImageUrl = (post.image_url || '').trim();

  // 1. Wait briefly if post.image_url is still committing in meme_posts
  for (let i = 0; i < 3 && !effectiveImageUrl; i++) {
    await new Promise((r) => setTimeout(r, 600));
    const freshPost = await getOne<MemePost>('SELECT image_url FROM meme_posts WHERE id = ? LIMIT 1', [post.id]).catch(() => null);
    if (freshPost?.image_url) {
      effectiveImageUrl = String(freshPost.image_url).trim();
      break;
    }
  }

  if (!effectiveImageUrl) {
    return { imageUrl: null, photoAttachment: null };
  }

  // 2. Ensure the image URL is recorded in file_storage (mirror if external and absent from file_storage)
  if (effectiveImageUrl.startsWith('http')) {
    const checkFileInDb = async (urlToCheck: string) => {
      const normalized = urlToCheck.replace(/^https?:\/\/filestore\.pro-talk\.ru\//i, 'https://file.pro-talk.ru/tgf/');
      return getOne<any>(
        'SELECT id, url, original_url FROM file_storage WHERE url = ? OR original_url = ? OR url = ? OR original_url = ? ORDER BY id DESC LIMIT 1',
        [urlToCheck, urlToCheck, normalized, normalized]
      ).catch(() => null);
    };

    let storedRow = await checkFileInDb(effectiveImageUrl);
    if (!storedRow) {
      try {
        const mirroredUrl = await mirrorRemoteImageToStorage(
          effectiveImageUrl,
          `meme_${post.target_audience}_${Date.now()}.png`,
          `Мем-автопилот (${post.target_audience}): ${post.title || 'SAV AI'}`
        );
        if (mirroredUrl && mirroredUrl !== effectiveImageUrl) {
          effectiveImageUrl = mirroredUrl;
          await runSql('UPDATE meme_posts SET image_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
            effectiveImageUrl,
            post.id
          ]).catch(() => {});
        }
      } catch (mirrorErr: any) {
        console.warn('[Meme Autopilot] Image DB mirror warning:', mirrorErr?.message || mirrorErr);
      }

      for (let waitIdx = 0; waitIdx < 4 && !storedRow; waitIdx++) {
        storedRow = await checkFileInDb(effectiveImageUrl);
        if (storedRow) break;
        await new Promise((r) => setTimeout(r, 700));
      }
    }
  }

  // 3. Resolve binary image buffer from file_storage / gateway so Telegram Rich Message can attach hero_photo cleanly
  let photoAttachment: { buffer: Buffer; filename: string; mimeType: string } | null = null;
  for (let attempt = 0; attempt < 4 && !photoAttachment; attempt++) {
    photoAttachment = await resolveImageAttachmentForRichMessage(effectiveImageUrl).catch(() => null);
    if (photoAttachment && photoAttachment.buffer.length >= 200) break;
    photoAttachment = null;
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 700));
    }
  }

  return { imageUrl: effectiveImageUrl, photoAttachment };
}

async function deliverMemeTelegramMessage(params: {
  post: MemePost;
  chatId: string;
  botToken: string;
  botUsername: string;
  inlineButtons: any;
  media: PersistedPostMedia;
  isTest: boolean;
  fallbackBotUsed?: boolean;
}): Promise<{ ok: boolean; photoSent: boolean; unreachableChat?: boolean; error?: string }> {
  const { post, chatId, botToken, botUsername, inlineButtons, media, isTest, fallbackBotUsed } = params;
  const effectivePost: MemePost = { ...post, image_url: media.imageUrl || post.image_url };
  const hasPhoto = Boolean(media.photoAttachment && media.photoAttachment.buffer.length >= 200);

  const richHtml = formatMemeTelegramRichHtml(effectivePost, {
    isTest,
    adminChatId: chatId,
    botUsername,
    fallbackBotUsed,
    hasPhoto
  });
  const captionHtml = formatMemeTelegramCaptionHtml(effectivePost, {
    isTest,
    adminChatId: chatId,
    botUsername,
    fallbackBotUsed
  });

  const richRes = await sendTelegramRichMessage({
    chatId,
    html: richHtml,
    photoAttachment: media.photoAttachment,
    replyMarkup: inlineButtons,
    botToken,
    timeoutMs: 30000
  });

  if (richRes.ok && (!effectivePost.image_url || richRes.photoSent)) {
    return { ok: true, photoSent: richRes.photoSent };
  }
  if (richRes.unreachableChat) {
    return { ok: false, photoSent: false, unreachableChat: true, error: richRes.error };
  }

  // Fallback to sendTelegramPhoto if Rich Message couldn't carry the image or failed
  if (effectivePost.image_url && (!richRes.ok || !richRes.photoSent)) {
    const photoRes = await sendTelegramPhoto({
      chatId,
      photoUrl: effectivePost.image_url,
      caption: captionHtml,
      parseMode: 'HTML',
      replyMarkup: inlineButtons,
      botToken,
      timeoutMs: 25000
    });
    if (photoRes.ok) {
      return { ok: true, photoSent: true };
    }
    if (/chat not found|bot was blocked|user is deactivated|can't initiate conversation|chat was deleted/i.test(photoRes.error || '')) {
      return { ok: false, photoSent: false, unreachableChat: true, error: photoRes.error };
    }
  }

  if (richRes.ok) {
    return { ok: true, photoSent: richRes.photoSent };
  }

  const textRes = await sendTelegramMessage({
    chatId,
    text: captionHtml,
    parseMode: 'HTML',
    botToken,
    replyMarkup: inlineButtons,
    timeoutMs: 15000
  });
  const textOk = typeof textRes === 'object' ? Boolean((textRes as any)?.ok) : Boolean(textRes);
  const textErr = typeof textRes === 'object' ? String((textRes as any)?.error || '') : '';
  return {
    ok: textOk,
    photoSent: false,
    unreachableChat: /chat not found|bot was blocked|user is deactivated|can't initiate conversation|chat was deleted/i.test(textErr),
    error: textErr || richRes.error || 'Ошибка отправки в Telegram'
  };
}

export async function sendTestPostToAdmin(
  postId: string,
  adminChatIdOverride?: string
): Promise<{ success: boolean; error?: string; photoAttached?: boolean; usedBotUsername?: string }> {
  const post = await getOne<MemePost>('SELECT * FROM meme_posts WHERE id = ?', [postId]);
  if (!post) return { success: false, error: 'Пост не найден' };

  const config = await getMemeAutopilotConfigAsync();
  const adminId = String(adminChatIdOverride || config.admin_telegram_id || '169262990').trim();
  const lockKey = `${postId}_${adminId}`;

  const lastSentTime = adminSendLock.get(lockKey);
  const now = Date.now();
  if (lastSentTime && now - lastSentTime < 8000) {
    return { success: true };
  }
  adminSendLock.set(lockKey, now);

  // Wait until image is persisted in file_storage / meme_posts and binary attachment is ready
  const media = await ensurePostImagePersistedAndLoadAttachment(post);
  const primaryCreds = await getMemeBotCredentialsAsync(post.target_audience);
  const inlineButtons = getMemeInlineKeyboard(post.target_audience);

  try {
    let delivery = await deliverMemeTelegramMessage({
      post,
      chatId: adminId,
      botToken: primaryCreds.botToken,
      botUsername: primaryCreds.botUsername,
      inlineButtons,
      media,
      isTest: true,
      fallbackBotUsed: false
    });
    let usedBotUsername = primaryCreds.botUsername;

    // If partner bot fails in admin DM (e.g. admin didn't press /start in partner bot), fallback to primary client bot so BOTH messages arrive!
    if (!delivery.ok && post.target_audience === 'partners') {
      const clientCreds = await getMemeBotCredentialsAsync('clients');
      if (clientCreds.botToken && clientCreds.botToken !== primaryCreds.botToken) {
        console.warn(
          `[Meme Autopilot] Partner bot test delivery to ${adminId} failed (${delivery.error}); retrying via ${clientCreds.botUsername}`
        );
        delivery = await deliverMemeTelegramMessage({
          post,
          chatId: adminId,
          botToken: clientCreds.botToken,
          botUsername: `${primaryCreds.botUsername} -> ${clientCreds.botUsername}`,
          inlineButtons,
          media,
          isTest: true,
          fallbackBotUsed: true
        });
        if (delivery.ok) {
          usedBotUsername = clientCreds.botUsername;
        }
      }
    }

    if (delivery.ok) {
      await runSql('UPDATE meme_posts SET admin_test_sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
        postId
      ]);
      return { success: true, photoAttached: delivery.photoSent, usedBotUsername };
    }
    adminSendLock.delete(lockKey);
    return { success: false, error: delivery.error || 'Ошибка отправки в Telegram', photoAttached: false, usedBotUsername };
  } catch (err: any) {
    adminSendLock.delete(lockKey);
    return { success: false, error: err.message };
  }
}

export async function sendTestPostToEmail(
  postIdOrEmail?: string,
  targetEmailOrAudience?: string,
  targetAudience?: 'clients' | 'partners'
): Promise<{ success: boolean; messageId?: string; error?: string; post?: MemePost; htmlPreview?: string }> {
  try {
    let resolvedPostId: string | undefined = postIdOrEmail;
    let resolvedEmail = targetEmailOrAudience;
    let resolvedAudience: 'clients' | 'partners' | undefined = targetAudience;

    if (postIdOrEmail && postIdOrEmail.includes('@')) {
      resolvedEmail = postIdOrEmail;
      resolvedPostId = undefined;
      if (targetEmailOrAudience === 'clients' || targetEmailOrAudience === 'partners') {
        resolvedAudience = targetEmailOrAudience;
      }
    }

    let post: MemePost | null = null;
    if (resolvedPostId) {
      post = await getOne<MemePost>('SELECT * FROM meme_posts WHERE id = ?', [resolvedPostId]);
    }
    if (!post && resolvedAudience) {
      post = await getOne<MemePost>('SELECT * FROM meme_posts WHERE target_audience = ? ORDER BY created_at DESC LIMIT 1', [
        resolvedAudience
      ]);
    }
    if (!post) {
      post = await getOne<MemePost>('SELECT * FROM meme_posts ORDER BY created_at DESC LIMIT 1');
    }
    if (!post) throw new Error('Пост не найден в базе данных');

    const cleanEmail = (resolvedEmail || 'shishkarnem@gmail.com').trim().toLowerCase();
    if (!cleanEmail.includes('@')) throw new Error('Некорректный адрес электронной почты');

    const { transporter, fromEmail } = await getMemeSmtpTransporterAsync();
    const { html, text, subject } = formatMemeEmailHtml(post, cleanEmail, 'Администратор', { isTest: true });

    const info = await transporter.sendMail({
      from: `"SAV AI — Напоминания" <${fromEmail}>`,
      to: cleanEmail,
      subject,
      text,
      html,
      headers: {
        'List-Unsubscribe': `<https://rent-rop.com/api/meme-autopilot/unsubscribe?email=${encodeURIComponent(cleanEmail)}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        Precedence: 'bulk'
      }
    });

    return { success: true, messageId: info.messageId, post, htmlPreview: html };
  } catch (err: any) {
    console.error('[Meme Autopilot] Test email send error:', err);
    return { success: false, error: err.message };
  }
}

export async function processPendingDeliveryQueue(): Promise<{
  processed: number;
  sent: number;
  blocked: number;
  failed: number;
}> {
  const config = await getMemeAutopilotConfigAsync();
  if (config.is_active !== 1) return { processed: 0, sent: 0, blocked: 0, failed: 0 };

  const msk = getMskDate();
  const currentHourMsk = msk.getHours();
  if (currentHourMsk < config.send_window_start_hour_msk || currentHourMsk >= config.send_window_end_hour_msk) {
    return { processed: 0, sent: 0, blocked: 0, failed: 0 };
  }

  await normalizeQueueDatesAsync();
  const nowIso = new Date().toISOString();

  const dueItems = await getAll<{
    id: string;
    post_id: string;
    recipient_type: string;
    recipient_id: string;
    recipient_name: string;
    telegram_id: string;
    bot_type: string;
    channel?: string;
    email?: string;
  }>(
    `SELECT id, post_id, recipient_type, recipient_id, recipient_name, telegram_id, bot_type, channel, email 
     FROM meme_delivery_queue 
     WHERE status = 'pending' AND scheduled_time <= ?
     ORDER BY scheduled_time ASC LIMIT 8`,
    [nowIso]
  );

  if (!dueItems || dueItems.length === 0) return { processed: 0, sent: 0, blocked: 0, failed: 0 };

  let sentCount = 0;
  let blockedCount = 0;
  let failedCount = 0;
  const mediaCache = new Map<string, PersistedPostMedia>();

  for (const item of dueItems) {
    const post = await getOne<MemePost>('SELECT * FROM meme_posts WHERE id = ?', [item.post_id]);
    if (!post) {
      await runSql("UPDATE meme_delivery_queue SET status = 'failed', error_message = 'Пост удален' WHERE id = ?", [
        item.id
      ]);
      continue;
    }

    const isEmail = item.channel === 'email' || item.bot_type === 'smtp_email' || item.telegram_id?.startsWith('email:');
    if (isEmail) {
      const targetEmail = item.email || item.telegram_id.replace(/^email:/, '');
      const rateCheck = checkEmailRateLimit();
      if (!rateCheck.allowed) continue;

      try {
        await new Promise(r => setTimeout(r, 3200));
        const { transporter, fromEmail } = await getMemeSmtpTransporterAsync();
        const { html, text, subject } = formatMemeEmailHtml(post, targetEmail, item.recipient_name, { isTest: false });

        await transporter.sendMail({
          from: `"SAV AI — Напоминания" <${fromEmail}>`,
          to: targetEmail,
          subject,
          text,
          html,
          headers: {
            'List-Unsubscribe': `<https://rent-rop.com/api/meme-autopilot/unsubscribe?email=${encodeURIComponent(targetEmail)}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            Precedence: 'bulk'
          }
        });

        recordEmailSentTimestamp();
        sentCount++;
        const nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + 2);
        await runSql(
          "UPDATE meme_delivery_queue SET status = 'sent', sent_at = CURRENT_TIMESTAMP, next_send_at = ?, error_message = NULL WHERE id = ?",
          [nextDate.toISOString(), item.id]
        );
        await runSql('UPDATE meme_posts SET recipients_sent = recipients_sent + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
          post.id
        ]);
      } catch (err: any) {
        failedCount++;
        await runSql("UPDATE meme_delivery_queue SET status = 'failed', error_message = ? WHERE id = ?", [
          err.message || 'Ошибка отправки Email',
          item.id
        ]);
        await runSql('UPDATE meme_posts SET recipients_failed = recipients_failed + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
          post.id
        ]);
      }
      continue;
    }

    const { botToken, botUsername } = await getMemeBotCredentialsAsync(post.target_audience);
    const inlineButtons = getMemeInlineKeyboard(post.target_audience);

    let postMedia = mediaCache.get(post.id);
    if (!postMedia) {
      postMedia = await ensurePostImagePersistedAndLoadAttachment(post);
      mediaCache.set(post.id, postMedia);
    }

    try {
      await new Promise(r => setTimeout(r, 2200));
      const delivery = await deliverMemeTelegramMessage({
        post,
        chatId: item.telegram_id,
        botToken,
        botUsername,
        inlineButtons,
        media: postMedia,
        isTest: false
      });

      const isOk = delivery.ok;
      const errDesc = delivery.error || '';

      if (isOk) {
        sentCount++;
        const nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + 2);
        await runSql(
          "UPDATE meme_delivery_queue SET status = 'sent', sent_at = CURRENT_TIMESTAMP, next_send_at = ?, error_message = NULL WHERE id = ?",
          [nextDate.toISOString(), item.id]
        );
        await runSql(
          `INSERT INTO sav_client_messages (id, client_id, telegram_id, direction, message, media, inline_buttons, template_name, status, sent_at)
           VALUES (?, ?, ?, 'outgoing', ?, ?, ?, 'Мем-напоминание (Автопилот)', 'sent', CURRENT_TIMESTAMP)`,
          [
            `msg_${Date.now()}_${item.telegram_id}`,
            item.recipient_id,
            item.telegram_id,
            post.text_rich,
            postMedia.imageUrl || post.image_url,
            JSON.stringify(inlineButtons)
          ]
        );
        await runSql('UPDATE meme_posts SET recipients_sent = recipients_sent + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
          post.id
        ]);
      } else if (delivery.unreachableChat || /bot was blocked|user is deactivated|chat not found|can't initiate conversation/i.test(errDesc)) {
        blockedCount++;
        await runSql("UPDATE meme_delivery_queue SET status = 'blocked', error_message = ? WHERE id = ?", [errDesc, item.id]);
        if (item.recipient_type === 'partner') {
          await runSql(
            "UPDATE partners SET status = 'Заблокировано', comment = COALESCE(comment, '') || ' [Бот заблокирован]' WHERE telegram_id = ?",
            [item.telegram_id]
          );
        } else {
          await runSql(
            "UPDATE sav_clients SET status = 'Заблокировано', comment = COALESCE(comment, '') || ' [Бот заблокирован]' WHERE telegram_id = ?",
            [item.telegram_id]
          );
        }
        await runSql('UPDATE meme_posts SET recipients_blocked = recipients_blocked + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
          post.id
        ]);
      } else {
        failedCount++;
        await runSql("UPDATE meme_delivery_queue SET status = 'failed', error_message = ? WHERE id = ?", [
          errDesc || 'Ошибка доставки',
          item.id
        ]);
        await runSql('UPDATE meme_posts SET recipients_failed = recipients_failed + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
          post.id
        ]);
      }
    } catch (err: any) {
      failedCount++;
      await runSql("UPDATE meme_delivery_queue SET status = 'failed', error_message = ? WHERE id = ?", [
        err.message,
        item.id
      ]);
    }
  }

  return { processed: dueItems.length, sent: sentCount, blocked: blockedCount, failed: failedCount };
}

export async function runMorningAutopilotGeneration(): Promise<{ clientPost: MemePost; partnerPost: MemePost }> {
  if (isMorningGenerationInProgress) {
    throw new Error('Утренний цикл автопилота уже выполняется в данный момент');
  }

  isMorningGenerationInProgress = true;
  updateAutopilotProgress({
    isActive: true,
    step: 1,
    totalSteps: 3,
    stageName: 'Запуск утреннего цикла (Клиенты + Партнеры)',
    detail: 'Генерация мема для клиентов: единый JSON (текст, хуки, промпт 16:9)...',
    percent: 10,
    currentAudience: 'cycle',
    startedAt: Date.now(),
    completedAt: undefined,
    error: undefined
  });

  try {
    const config = await getMemeAutopilotConfigAsync();
    await updateMemeAutopilotConfigAsync({ last_generation_at: new Date().toISOString() });

    const clientPost = await generateMemePost('clients');
    updateAutopilotProgress({
      lastClientPost: clientPost,
      percent: 45,
      stageName: 'Мем для клиентов создан',
      detail: 'Генерация мема для партнеров: единый JSON + функция 621...'
    });

    const partnerPost = await generateMemePost('partners');
    updateAutopilotProgress({
      lastPartnerPost: partnerPost,
      percent: 78,
      stageName: 'Ожидание сохранения картинок в БД и отправка 2 тестов админу',
      detail: 'Проверка file_storage + отправка Rich-сообщений с фото (Клиенты + Партнеры)...'
    });

    const clientTestRes = await sendTestPostToAdmin(clientPost.id, config.admin_telegram_id);
    if (!clientTestRes.success) {
      console.warn('[Meme Autopilot] Client admin test delivery failed:', clientTestRes.error);
    }
    await new Promise(r => setTimeout(r, 1500));
    const partnerTestRes = await sendTestPostToAdmin(partnerPost.id, config.admin_telegram_id);
    if (!partnerTestRes.success) {
      console.warn('[Meme Autopilot] Partner admin test delivery failed:', partnerTestRes.error);
    }

    if (config.is_active === 1) {
      await schedulePostCascade(clientPost.id);
      await schedulePostCascade(partnerPost.id);
    }

    updateAutopilotProgress({
      isActive: false,
      step: 3,
      stageName: 'Утренний цикл успешно завершен',
      detail:
        config.is_active === 1
          ? 'Оба мема созданы, 2 теста с фото отправлены администратору, очередь запланирована'
          : 'Оба мема созданы, 2 теста с фото отправлены администратору (рассылка отключена)',
      percent: 100,
      currentAudience: 'cycle',
      completedAt: Date.now(),
      lastClientPost: clientPost,
      lastPartnerPost: partnerPost
    });

    return { clientPost, partnerPost };
  } catch (err: any) {
    updateAutopilotProgress({
      isActive: false,
      stageName: 'Ошибка цикла',
      detail: err.message,
      error: err.message
    });
    throw err;
  } finally {
    isMorningGenerationInProgress = false;
  }
}

export async function tickMemeAutopilotScheduler(): Promise<void> {
  const config = await getMemeAutopilotConfigAsync();
  if (!config.is_active) return;

  const msk = getMskDate();
  const currentHour = msk.getHours();
  const currentMinute = msk.getMinutes();

  if (
    currentHour === config.generation_hour_msk &&
    currentMinute >= config.generation_minute_msk &&
    !isMorningGenerationInProgress
  ) {
    const lastGen = config.last_generation_at ? new Date(config.last_generation_at) : null;
    const daysSinceLast = lastGen ? (Date.now() - lastGen.getTime()) / (1000 * 60 * 60 * 24) : 999;

    if (daysSinceLast >= config.interval_days - 0.05) {
      try {
        await runMorningAutopilotGeneration();
      } catch (gErr) {
        console.error('[Meme Autopilot] Morning generation error:', gErr);
      }
    }
  }

  if (currentHour >= config.send_window_start_hour_msk && currentHour < config.send_window_end_hour_msk) {
    try {
      const queueRes = await processPendingDeliveryQueue();
      if (queueRes.processed > 0) {
        console.log(
          `[Meme Autopilot Queue] Processed ${queueRes.processed} (sent: ${queueRes.sent}, blocked: ${queueRes.blocked}, failed: ${queueRes.failed})`
        );
      }
    } catch (qErr) {
      console.error('[Meme Autopilot] Queue processing error:', qErr);
    }
  }
}
