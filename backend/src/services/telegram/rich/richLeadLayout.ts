import { escapeHtml, formatRichAssignmentDetailsHtml } from '../telegramFormatting';

export interface RichLeadLayoutParams {
  headerTitle: string;
  introBadge?: string;
  productTitle: string;
  hasPhoto: boolean;
  hasPdf: boolean;
  pdfFilename?: string;
  pdfCaption?: string;
  tableRows: string[];
  offerHighlightHtml?: string;
  contactButtons: string[];
  docButtons: string[];
  callbackButtons?: string[];
  businessDescription?: string;
  clientComment?: string;
  actionsList?: Array<{ action?: string; page?: string; value?: string; field?: string }>;
  rawTz?: string;
  tzMaxChars?: number;
  nowStr: string;
  leadId?: string;
}

/**
 * Builds unified Bot API 10.3–10.4 Rich HTML composition:
 * hero photo -> compact summary table -> contextual contact buttons ->
 * commercial proposal section with PDF document embedded INSIDE text (tg://document?id=kp_pdf) ->
 * interactive document & ephemeral callback buttons -> collapsed details TZ & history -> footer.
 */
export function buildRichLeadNotificationHtml(params: RichLeadLayoutParams): string {
  const parts: string[] = [];

  parts.push(`<h2>${escapeHtml(params.headerTitle)}</h2>`);
  if (params.introBadge) {
    parts.push(`<p><b>${escapeHtml(params.introBadge)}</b></p>`);
  }

  if (params.hasPhoto) {
    parts.push(
      `<figure><img src="tg://photo?id=hero_photo" /><figcaption>${escapeHtml(params.productTitle)}</figcaption></figure>`
    );
  }

  if (params.tableRows.length > 0) {
    parts.push(`<table bordered striped compact>${params.tableRows.join('')}</table>`);
  }

  if (params.contactButtons.length > 0) {
    parts.push(`<tg-button-row align="left">${params.contactButtons.join('')}</tg-button-row>`);
  }

  // Commercial Proposal / Estimate / Dossier block WITH attached PDF inside text stream
  if (params.hasPdf || params.offerHighlightHtml || params.docButtons.length > 0 || (params.callbackButtons && params.callbackButtons.length > 0)) {
    parts.push(`<h3>💼 Коммерческое предложение и смета</h3>`);
    if (params.offerHighlightHtml) {
      parts.push(`<blockquote>${params.offerHighlightHtml}</blockquote>`);
    }
    if (params.hasPdf) {
      const captionText = params.pdfCaption || params.pdfFilename || 'Коммерческое предложение SAV AI (PDF)';
      parts.push(
        `<figure><tg-document src="tg://document?id=kp_pdf" /><figcaption>${escapeHtml(captionText)}</figcaption></figure>`
      );
      parts.push(
        `<p>📎 Документ во вложении: <a href="tg://document?id=kp_pdf">${escapeHtml(params.pdfFilename || 'KP_SAV_AI.pdf')}</a></p>`
      );
    }
    if (params.docButtons.length > 0) {
      parts.push(`<tg-button-row align="left">${params.docButtons.join('')}</tg-button-row>`);
    }
    if (params.callbackButtons && params.callbackButtons.length > 0) {
      parts.push(`<tg-button-row align="left">${params.callbackButtons.join('')}</tg-button-row>`);
    }
  }

  if (params.businessDescription && String(params.businessDescription).trim()) {
    parts.push(
      `<p><b>Описание бизнеса:</b> ${escapeHtml(String(params.businessDescription).trim().slice(0, 600))}</p>`
    );
  }

  if (params.clientComment && String(params.clientComment).trim()) {
    parts.push(
      `<blockquote><b>Комментарий клиента:</b><br/>${escapeHtml(String(params.clientComment).trim())}</blockquote>`
    );
  }

  if (Array.isArray(params.actionsList) && params.actionsList.length > 0) {
    const stepsLi = params.actionsList
      .slice(-8)
      .map(a =>
        `<li>${escapeHtml(`${a.action || a.field || 'Действие'}${a.page ? ` (${a.page})` : ''}${a.value ? ` → ${a.value}` : ''}`)}</li>`
      )
      .join('');
    parts.push(
      `<details><summary>🧭 История действий клиента (${params.actionsList.length})</summary><ul>${stepsLi}</ul></details>`
    );
  }

  if (params.rawTz && String(params.rawTz).trim()) {
    const detailsTz = formatRichAssignmentDetailsHtml(params.rawTz, params.tzMaxChars || 18000);
    if (detailsTz) parts.push(detailsTz);
  }

  const footerMeta = [
    `⏰ ${params.nowStr} (МСК)`,
    params.leadId ? `Заявка: ${params.leadId}` : ''
  ]
    .filter(Boolean)
    .join(' • ');
  parts.push(`<footer>${escapeHtml(footerMeta)}</footer>`);

  return parts.join('');
}
