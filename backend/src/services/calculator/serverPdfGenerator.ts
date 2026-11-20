import {
  buildServerCommercialLiquidGlassPdf,
  buildServerRegistrationLiquidGlassPdf,
  ServerCommercialPdfInput
} from './kpPdfTemplates';

export interface RegistrationKpPdfParams {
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
  tzText?: string;
}

export function buildRegistrationTzText(params: RegistrationKpPdfParams): string {
  if (params.tzText && params.tzText.trim()) return params.tzText.trim();

  if (params.isExpert) {
    return [
      '# Профиль компетенций и техническое задание эксперта SAV AI',
      `## Эксперт: ${params.displayPseudo || params.fio}`,
      params.spheres ? `- **Отраслевые сферы:** ${params.spheres}` : '- **Отраслевые сферы:** Автоматизация бизнеса и ИИ-агенты',
      params.tools ? `- **Технологический стек:** ${params.tools}` : '- **Технологический стек:** React 18, PostgreSQL, Telegram Bot API, ProTalk AI',
      params.cases ? `## Подтверждённые кейсы и боты\n${params.cases}` : '',
      '## Регламент работы с заявками и КП',
      '1. Получение квалифицированных лидов с готовым ТЗ, сметой и PDF-КП в Telegram.',
      '2. Проведение бесплатного экспресс-аудита бизнес-процессов заказчика в течение 24 часов.',
      '3. Декомпозиция технического задания, согласование архитектуры БД и интеграций CRM (amoCRM, Битрикс24).',
      '4. Развёртывание автономного ИИ-решения под ключ и сопровождение SLA.',
      params.other ? `## Дополнительные заметки\n${params.other}` : ''
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  return [
    '# Коммерческое предложение и регламент партнёра SAV AI',
    `## Партнёр: ${params.fio}`,
    `- **Персональный промокод:** ${params.promo || 'Будет активирован в кабинете'}`,
    '- **Скидка для привлечённых клиентов:** 5% на разработку ИИ-продавца и ИИ-приложений',
    '## Условия и инструменты партнёрской программы',
    '1. Передача лидов через персональную реферальную ссылку Mini App и промокод с автоматической фиксацией в CRM.',
    '2. Автоматическая генерация брендированных коммерческих предложений (КП PDF) с прикреплённым ТЗ.',
    '3. Мгновенные Rich-уведомления в Telegram о каждом расчёте сметы и новом статусе сделки.',
    '4. Прозрачный учёт начислений и выплата партнёрского вознаграждения через личный кабинет.'
  ]
    .filter(Boolean)
    .join('\n\n');
}

export async function buildServerRegistrationKpPdfBuffer(params: RegistrationKpPdfParams): Promise<Buffer> {
  return buildServerRegistrationLiquidGlassPdf({
    ...params,
    tzText: buildRegistrationTzText(params)
  });
}

export async function buildServerFallbackCommercialPdfBuffer(input: ServerCommercialPdfInput): Promise<Buffer> {
  return buildServerCommercialLiquidGlassPdf(input);
}

export async function sendRegistrationRichTelegramNotification(body: any) {
  const { getAll } = await import('../../db/database');
  const {
    sendTelegramMessage,
    sendTelegramPhoto,
    sendTelegramRichMessage,
    getTelegramBotConfigAsync,
    escapeHtml
  } = await import('../telegram');
  const { buildRichLeadNotificationHtml } = await import('../telegram/rich/richLeadLayout');
  const {
    isValidPdfBuffer,
    resolveImageAttachmentForRichMessage,
    resolvePdfArtifactForNotification,
    saveBufferToGallery
  } = await import('../galleryStorageService');

  const {
    fio, email, telegram, telegramId, promo, type, role, pseudonym, title,
    tools, spheres, cases, other, photo_url, phone,
    pdfUrl: bodyPdfUrl, pdfId: bodyPdfId, directCloudUrl: bodyDirectCloudUrl,
    pdfFilename: bodyPdfFilename, pdfBase64: bodyPdfBase64, tzText
  } = body || {};

  const botConfig = await getTelegramBotConfigAsync();
  const safeTgClean = telegram ? String(telegram).trim().replace(/^@+/, '') : '';
  const safeTg = safeTgClean ? `@${safeTgClean}` : '';
  const nowStr = new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' });
  const isExpert = role === 'EXPERT' || type === 'Эксперт' || Boolean(pseudonym && String(pseudonym).trim());
  const statusLabel = type || (isExpert ? 'Эксперт' : 'Партнер');

  const cleanTitle = (title || '').trim();
  const cleanPseudo = (pseudonym || '').trim();
  let displayPseudo = cleanPseudo;
  if (cleanTitle && cleanPseudo) {
    displayPseudo = cleanPseudo.toLowerCase().startsWith(cleanTitle.toLowerCase()) ? cleanPseudo : `${cleanTitle} ${cleanPseudo}`;
  } else if (cleanTitle) {
    displayPseudo = cleanTitle;
  }
  displayPseudo = displayPseudo
    .replace(/\b(Dr\.|Mr\.|Mrs\.|Ms\.|Pr\.)\s+\1/gi, '$1 ')
    .replace(/\b(Dr\.|Mr\.|Mrs\.|Ms\.|Pr\.)\1/gi, '$1')
    .trim();

  const cleanPhoto = typeof photo_url === 'string' && photo_url.trim()
    ? photo_url.trim().replace(/^https?:\/\/filestore\.pro-talk\.ru\//i, 'https://file.pro-talk.ru/tgf/')
    : '/file/304/ai-greenland-card-figaro-1.png';

  const regPdfFilename = String(
    bodyPdfFilename ||
    `KP_${isExpert ? 'Expert' : 'Partner'}_${String(displayPseudo || fio || 'SAV_AI').replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_')}.pdf`
  ).trim();

  const [photoAttachment, existingResolvedPdf] = await Promise.all([
    resolveImageAttachmentForRichMessage(cleanPhoto),
    bodyPdfUrl || bodyPdfId || bodyPdfBase64
      ? resolvePdfArtifactForNotification({
          pdfUrl: bodyPdfUrl || '',
          directCloudUrl: bodyDirectCloudUrl || '',
          pdfId: String(bodyPdfId || '').trim(),
          pdfFilename: regPdfFilename,
          pdfBase64: String(bodyPdfBase64 || '').trim(),
          ownerId: telegramId && /^\d+$/.test(String(telegramId).trim()) ? String(telegramId).trim() : undefined,
          description: `${isExpert ? 'Досье эксперта' : 'КП партнёра'}: ${fio || 'SAV AI'}`
        })
      : Promise.resolve(null)
  ]);

  let finalPdfBuffer: Buffer | null = existingResolvedPdf?.pdfBuffer || null;
  let finalPdfUrl = existingResolvedPdf?.pdfUrl || '';
  let finalDirectCloudUrl = existingResolvedPdf?.directCloudUrl || '';
  let finalPdfId: number | undefined;
  const finalPdfFilename = existingResolvedPdf?.pdfFilename || regPdfFilename;

  if (!isValidPdfBuffer(finalPdfBuffer)) {
    try {
      finalPdfBuffer = await buildServerRegistrationKpPdfBuffer({
        fio: fio || 'Участник SAV AI',
        statusLabel,
        isExpert,
        promo,
        telegram: safeTg,
        telegramId,
        email,
        phone,
        displayPseudo,
        spheres,
        tools,
        cases,
        other,
        photoUrl: cleanPhoto,
        tzText
      });
      if (isValidPdfBuffer(finalPdfBuffer)) {
        const saved = await saveBufferToGallery({
          buffer: finalPdfBuffer,
          filename: finalPdfFilename,
          mimeType: 'application/pdf',
          folderId: 2,
          ownerId: telegramId && /^\d+$/.test(String(telegramId).trim()) ? String(telegramId).trim() : '169262990',
          description: `${isExpert ? 'Анкета и ТЗ эксперта' : 'КП и регламент партнёра'}: ${fio || displayPseudo || 'SAV AI'}`
        }).catch(() => null);
        if (saved) {
          finalPdfId = saved.fileId ?? undefined;
          finalPdfUrl = saved.galleryUrl || finalPdfUrl;
          finalDirectCloudUrl = saved.directCloudUrl || finalDirectCloudUrl;
        }
      }
    } catch (pdfErr) {
      console.warn('[Registration PDF build warning]', pdfErr);
    }
  }

  const tableRows: string[] = [
    `<tr><th>Параметр</th><th>Значение</th></tr>`,
    `<tr><td>Статус</td><td><b>${escapeHtml(statusLabel)}</b></td></tr>`,
    `<tr><td>ФИО</td><td><b>${escapeHtml(fio || 'Не указано')}</b></td></tr>`
  ];
  if (promo && String(promo).trim()) tableRows.push(`<tr><td>Промокод</td><td><code>${escapeHtml(String(promo).trim())}</code></td></tr>`);
  if (telegramId && String(telegramId).trim() && String(telegramId).trim() !== '—') {
    tableRows.push(`<tr><td>Telegram ID</td><td><code>${escapeHtml(String(telegramId).trim())}</code></td></tr>`);
  }
  if (safeTg) tableRows.push(`<tr><td>Telegram</td><td><a href="https://t.me/${escapeHtml(safeTgClean)}">${escapeHtml(safeTg)}</a></td></tr>`);
  if (email && String(email).trim()) tableRows.push(`<tr><td>Email</td><td><code>${escapeHtml(String(email).trim())}</code></td></tr>`);
  if (phone && String(phone).trim()) tableRows.push(`<tr><td>Телефон</td><td><code>${escapeHtml(String(phone).trim())}</code></td></tr>`);
  if (isExpert) {
    if (displayPseudo) tableRows.push(`<tr><td>Псевдоним</td><td><b>${escapeHtml(displayPseudo)}</b></td></tr>`);
    if (spheres && String(spheres).trim()) tableRows.push(`<tr><td>Сферы</td><td><i>${escapeHtml(String(spheres).trim())}</i></td></tr>`);
    if (tools && String(tools).trim()) tableRows.push(`<tr><td>Стек</td><td>${escapeHtml(String(tools).trim())}</td></tr>`);
  }

  const contactButtons: string[] = [];
  if (safeTgClean) {
    contactButtons.push(`<tg-button type="url" style="primary" url="https://t.me/${escapeHtml(safeTgClean)}">💬 Написать ${escapeHtml(safeTg)}</tg-button>`);
  } else if (telegramId && /^\d+$/.test(String(telegramId).trim())) {
    contactButtons.push(`<tg-button type="url" style="primary" url="tg://user?id=${escapeHtml(String(telegramId).trim())}">💬 Профиль в Telegram</tg-button>`);
  }

  const docButtons: string[] = [];
  if (finalPdfUrl && /^https?:\/\//i.test(finalPdfUrl)) {
    docButtons.push(`<tg-button type="url" style="link" url="${escapeHtml(finalPdfUrl)}">📄 Открыть КП в галерее</tg-button>`);
  }
  if (finalDirectCloudUrl && /^https?:\/\//i.test(finalDirectCloudUrl) && finalDirectCloudUrl !== finalPdfUrl) {
    docButtons.push(`<tg-button type="url" style="link" url="${escapeHtml(finalDirectCloudUrl)}">☁️ Облачная копия PDF</tg-button>`);
  }

  const offerHighlightHtml = isExpert
    ? `<b>Досье и регламент эксперта:</b> ${escapeHtml(displayPseudo || fio || 'Эксперт SAV AI')}${spheres ? `<br/>Отраслевые сферы: ${escapeHtml(String(spheres))}` : ''}`
    : `<b>Партнёрское КП и условия:</b> промокод <code>${escapeHtml(promo || 'Активирован')}</code> (скидка 5% клиентам экосистемы).`;

  const fullTzText = buildRegistrationTzText({
    fio: fio || 'Участник SAV AI',
    statusLabel,
    isExpert,
    promo,
    telegram: safeTg,
    telegramId,
    email,
    phone,
    displayPseudo,
    spheres,
    tools,
    cases,
    other,
    tzText
  });

  const richHtml = buildRichLeadNotificationHtml({
    headerTitle: `⚡ Новая регистрация: ${isExpert ? 'Сертифицированный Эксперт' : 'Партнёр ИИ-Гренландии'}`,
    introBadge: `${statusLabel} • ${displayPseudo || fio || 'SAV AI'}`,
    productTitle: displayPseudo || fio || statusLabel,
    hasPhoto: Boolean(photoAttachment),
    hasPdf: isValidPdfBuffer(finalPdfBuffer),
    pdfFilename: finalPdfFilename,
    pdfCaption: `${statusLabel} • ${fio || displayPseudo || 'SAV AI'}`,
    tableRows,
    offerHighlightHtml,
    contactButtons,
    docButtons,
    rawTz: fullTzText,
    tzMaxChars: 12000,
    nowStr
  });

  const adminIds: string[] = ['169262990'];
  if (botConfig.adminTelegramId && botConfig.adminTelegramId !== '0') adminIds.push(botConfig.adminTelegramId);
  try {
    const [crmAdmins, userAdmins] = await Promise.all([
      getAll('SELECT telegram_id FROM sav_crm_admins WHERE telegram_id IS NOT NULL'),
      getAll("SELECT telegram_id FROM users WHERE role IN ('ADMIN', 'SUPERADMIN') AND telegram_id IS NOT NULL")
    ]);
    for (const a of crmAdmins) if (a.telegram_id) adminIds.push(String(a.telegram_id).trim());
    for (const u of userAdmins) if (u.telegram_id) adminIds.push(String(u.telegram_id).trim());
  } catch {}

  const mockIds = new Set(['7238129', '1928471', '5523912', '0', '']);
  const uniqueAdmins = Array.from(new Set(adminIds.filter(id => id && /^\d+$/.test(id) && !mockIds.has(id))));
  if (uniqueAdmins.length === 0) uniqueAdmins.push('169262990');

  const docPayload = isValidPdfBuffer(finalPdfBuffer)
    ? { buffer: finalPdfBuffer, filename: finalPdfFilename, mimeType: 'application/pdf' }
    : null;

  let documentSent = false;
  const telegramMessages: Array<{ chatId: string; messageId: number; kind: 'message' | 'document'; fileSize?: number; fileName?: string }> = [];

  for (const aId of uniqueAdmins) {
    const richRes = await sendTelegramRichMessage({
      chatId: aId,
      html: richHtml,
      photoAttachment,
      documentAttachment: docPayload,
      botToken: botConfig.botToken
    }).catch(() => ({ ok: false as const }));

    if (richRes.ok) {
      if (richRes.documentSent) documentSent = true;
      if (richRes.result?.message_id) {
        telegramMessages.push({
          chatId: aId,
          messageId: Number(richRes.result.message_id),
          kind: docPayload && richRes.documentSent ? 'document' : 'message',
          fileSize: richRes.fileSize,
          fileName: richRes.fileName
        });
      }
      continue;
    }

    if (
      (richRes as any).unreachableChat ||
      /chat not found|bot was blocked|user is deactivated|bot can't initiate conversation|chat was deleted/i.test((richRes as any).error || '')
    ) {
      continue;
    }

    if (cleanPhoto && /^https?:\/\//i.test(cleanPhoto)) {
      await sendTelegramPhoto({ chatId: aId, photoUrl: cleanPhoto, botToken: botConfig.botToken }).catch(() => {});
    }
    const msgRes: any = await sendTelegramMessage({ chatId: aId, text: richHtml, parseMode: 'HTML', botToken: botConfig.botToken }).catch(() => ({ ok: false }));
    if (msgRes?.result?.message_id) {
      telegramMessages.push({ chatId: aId, messageId: Number(msgRes.result.message_id), kind: 'message' });
    }
  }

  return {
    success: true,
    documentSent,
    pdfId: finalPdfId,
    pdfUrl: finalPdfUrl || undefined,
    directCloudUrl: finalDirectCloudUrl || undefined,
    telegramMessages,
    message: 'Уведомление отправлено'
  };
}
