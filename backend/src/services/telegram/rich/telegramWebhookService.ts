import { getOne, runSql } from '../../../db/database';
import { getBotConfigAsync } from '../telegramConfig';
import { escapeHtml, richTextToTelegramHtml } from '../telegramFormatting';
import { answerTelegramCallbackQuery, sendTelegramMessage, sendTelegramRichMessage } from '../telegramMessaging';

export async function handleTelegramCallbackQuery(callbackQuery: any): Promise<{
  handled: boolean;
  action?: string;
  ephemeralSent?: boolean;
}> {
  if (!callbackQuery || !callbackQuery.id) {
    return { handled: false };
  }

  const cqId = String(callbackQuery.id);
  const data = String(callbackQuery.data || '').trim();
  const fromUser = callbackQuery.from || {};
  const actorLabel = fromUser.username
    ? `@${fromUser.username}`
    : [fromUser.first_name, fromUser.last_name].filter(Boolean).join(' ') || `ID ${fromUser.id || 'сотрудник'}`;
  const isFromEphemeral = Boolean(callbackQuery.message?.is_from_offline || callbackQuery.inline_message_id);

  const { botToken } = await getBotConfigAsync();

  const sendEphemeralOrFallback = async (html: string, toastText: string, replaceCurrent = false) => {
    const ephRes = await sendTelegramRichMessage({
      html,
      ephemeralMessageParameters: {
        callback_query_id: cqId,
        replace_callback_query_message: replaceCurrent
      },
      botToken
    }).catch(() => ({ ok: false as const }));

    if (ephRes.ok) {
      await answerTelegramCallbackQuery({ callbackQueryId: cqId, text: toastText, botToken }).catch(() => {});
      return true;
    }

    // Fallback: notify via callback toast + personal DM if user has numeric ID
    await answerTelegramCallbackQuery({ callbackQueryId: cqId, text: toastText, botToken }).catch(() => {});
    if (fromUser.id && /^\d+$/.test(String(fromUser.id))) {
      await sendTelegramMessage({
        chatId: String(fromUser.id),
        text: html,
        parseMode: 'HTML',
        botToken
      }).catch(() => {});
    }
    return false;
  };

  if (data.startsWith('ltz:')) {
    const leadId = data.slice(4).trim();
    const [leadRow, calcRow] = await Promise.all([
      getOne<any>('SELECT * FROM sav_leads WHERE id = ? LIMIT 1', [leadId]).catch(() => null),
      getOne<any>('SELECT * FROM sav_user_calculations WHERE id = ? LIMIT 1', [leadId]).catch(() => null)
    ]);

    if (!leadRow && !calcRow) {
      await answerTelegramCallbackQuery({ callbackQueryId: cqId, text: 'Данные заявки ещё обновляются', botToken });
      return { handled: true, action: 'ltz_missing', ephemeralSent: false };
    }

    let calcData: any = {};
    try {
      calcData = calcRow?.data ? (typeof calcRow.data === 'string' ? JSON.parse(calcRow.data) : calcRow.data) : {};
    } catch {}

    const clientName = leadRow?.full_name || calcData?.clientName || 'Клиент';
    const company = leadRow?.user_biz || calcRow?.company_name || calcData?.company || 'Не указана';
    const pdfUrl = leadRow?.uploaded_doc_url || calcData?.pdfUrl || '';
    const tzRaw =
      leadRow?.functionality ||
      calcData?.calculator?.functionality ||
      calcRow?.business_description ||
      'Техническое задание сформировано в приложенном КП PDF.';
    const tzHtml = richTextToTelegramHtml(String(tzRaw).slice(0, 14000));

    const buttons: string[] = [
      `<tg-button type="callback_data" style="primary" data="ltk:${escapeHtml(leadId)}">🤝 Взять заявку в работу</tg-button>`
    ];
    if (pdfUrl && /^https?:\/\//i.test(pdfUrl)) {
      buttons.push(`<tg-button type="url" style="link" url="${escapeHtml(pdfUrl)}">📄 Открыть КП PDF</tg-button>`);
    }

    const ephHtml = [
      `<h3>📋 Персональная карточка ТЗ (видна только вам)</h3>`,
      `<table bordered compact>`,
      `<tr><td>Клиент</td><td><b>${escapeHtml(clientName)}</b></td></tr>`,
      `<tr><td>Компания</td><td>${escapeHtml(company)}</td></tr>`,
      `<tr><td>Статус</td><td>${escapeHtml(leadRow?.status || 'Новая заявка')}</td></tr>`,
      `</table>`,
      tzHtml || `<p>${escapeHtml(String(tzRaw))}</p>`,
      `<tg-button-row align="left">${buttons.join('')}</tg-button-row>`,
      `<footer>🔒 Эфемерный просмотр для ${escapeHtml(actorLabel)}</footer>`
    ].join('');

    const ok = await sendEphemeralOrFallback(ephHtml, 'ТЗ открыто персонально для вас', isFromEphemeral);
    return { handled: true, action: 'ltz', ephemeralSent: ok };
  }

  if (data.startsWith('ltk:')) {
    const leadId = data.slice(4).trim();
    const newStatus = `В работе (${actorLabel})`;
    await Promise.all([
      runSql(`UPDATE sav_leads SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [newStatus, leadId]).catch(() => {}),
      runSql(`UPDATE crm SET status = ?, progress = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [
        newStatus,
        `Взял в работу: ${actorLabel}`,
        leadId
      ]).catch(() => {})
    ]);

    const leadRow = await getOne<any>('SELECT * FROM sav_leads WHERE id = ? LIMIT 1', [leadId]).catch(() => null);
    const contactUrl = leadRow?.telegram_url && /^https?:\/\//i.test(leadRow.telegram_url) ? leadRow.telegram_url : '';

    const btns: string[] = [
      `<tg-button type="callback_data" style="primary" data="ltz:${escapeHtml(leadId)}">📋 Показать полное ТЗ</tg-button>`
    ];
    if (contactUrl) {
      btns.push(`<tg-button type="url" style="link" url="${escapeHtml(contactUrl)}">💬 Написать клиенту</tg-button>`);
    }

    const confirmHtml = [
      `<h3>🤝 Заявка закреплена за вами</h3>`,
      `<p>Сотрудник: <b>${escapeHtml(actorLabel)}</b> • Статус в CRM обновлён на <b>${escapeHtml(newStatus)}</b>.</p>`,
      leadRow ? `<p>Клиент: <b>${escapeHtml(leadRow.full_name || 'Клиент')}</b> (${escapeHtml(leadRow.user_biz || '—')})</p>` : '',
      `<tg-button-row align="left">${btns.join('')}</tg-button-row>`,
      `<footer>🔒 Персональное эфемерное уведомление • ${escapeHtml(leadId)}</footer>`
    ]
      .filter(Boolean)
      .join('');

    const ok = await sendEphemeralOrFallback(confirmHtml, `Заявка взята в работу: ${actorLabel}`, isFromEphemeral);
    return { handled: true, action: 'ltk', ephemeralSent: ok };
  }

  await answerTelegramCallbackQuery({ callbackQueryId: cqId, text: 'Команда выполнена', botToken }).catch(() => {});
  return { handled: true, action: 'generic', ephemeralSent: false };
}
