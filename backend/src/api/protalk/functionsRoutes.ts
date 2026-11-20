import { Router, Request, Response } from 'express';
import { getAll, getOne, runSql } from '../../db/database';
import { sendProTalkMessageAsync, getProTalkLastReply, isProTalkNoise, matchExpertsWithDBAndProTalk } from '../../services/protalk';
import {
  sendTelegramMessage,
  sendTelegramDocument,
  sendTelegramRichMessage,
  getBotConfigAsync,
  escapeHtml
} from '../../services/telegram';
import { buildRichLeadNotificationHtml } from '../../services/telegram/rich/richLeadLayout';
import { buildPdfStructuredDetails, computeCalculatorRoiSummary, extractTzModules } from '../../services/telegram/rich/richAuditHelpers';
import { buildServerFallbackCommercialPdfBuffer } from '../../services/calculator/serverPdfGenerator';
import { isValidImageUrlCandidate } from '../../services/protalk/protalkConfig';
import { upsertSavClientRecord } from '../../utils/crmClientSync';
import {
  getPublicAppBaseUrl,
  isValidPdfBuffer,
  normalizeFileUrl,
  resolveImageAttachmentForRichMessage,
  resolvePdfArtifactForNotification,
  saveBufferToGallery
} from '../../services/galleryStorageService';

const router = Router();

router.post('/:funcName', async (req: Request, res: Response) => {
  try {
    const { funcName } = req.params;
    const body = req.body?.body && typeof req.body.body === 'object' ? req.body.body : (req.body || {});

    if (funcName === 'sav-ai-search-clients') {
      const { query: searchQ, clients } = body || {};
      const searchStr = (searchQ || '').toLowerCase().trim();
      const allClients = clients || (await getAll('SELECT * FROM sav_clients LIMIT 200'));
      const filtered = allClients.filter((c: any) =>
        [c.full_name, c.name, c.phone, c.telegram_client, c.telegram_id, c.city].some(v =>
          String(v || '').toLowerCase().includes(searchStr)
        )
      );
      return res.json({ success: true, data: { clients: filtered } });
    }

    if (funcName === 'sav-sync-clients' || funcName === 'sav-sync-experts' || funcName === 'sav-sync-telegram-profile') {
      return res.json({ success: true, data: { synced: true, timestamp: new Date().toISOString() } });
    }

    if (funcName === 'sav-notify-expert-selection') {
      const {
        expert, user, clientInfo, aiSellerInfo, calculatorInfo, marketplaceProduct, source, actionsHistory, businessInfo, userUid, auditInfo,
        pdfUrl: bodyPdfUrl, pdfId: bodyPdfId, pdfFilename: bodyPdfFilename, pdfBase64: bodyPdfBase64
      } = body || {};

      const rawExpPseudo = expert?.pseudonym || expert?.fio || expert?.name || 'Эксперт SAV';
      const rawExpGreeting = (expert?.greeting || '').trim();
      const combinedExp = rawExpGreeting && !String(rawExpPseudo).toLowerCase().startsWith(rawExpGreeting.toLowerCase())
        ? `${rawExpGreeting} ${rawExpPseudo}`
        : String(rawExpPseudo);
      const expertName = combinedExp
        .replace(/\b(Dr\.|Mr\.|Mrs\.|Ms\.|Pr\.)\s+\1/gi, '$1 ')
        .replace(/\b(Dr\.|Mr\.|Mrs\.|Ms\.|Pr\.)\1/gi, '$1')
        .trim() || 'Эксперт SAV';

      const expertSpheres = expert?.spheres || 'Все сферы';
      const cleanExpTg = (expert?.telegram || expert?.telegram_id || '—').replace('@', '');

      const resolvedTgId = clientInfo?.telegramId || user?.telegram_id || (userUid ? String(userUid) : 'Гость');
      const resolvedTgUserClean = (clientInfo?.telegramUsername || user?.username || auditInfo?.telegram || '')
        .replace('@', '')
        .trim();
      const resolvedTgUser = resolvedTgUserClean ? `@${resolvedTgUserClean}` : 'не указан';
      const clientFullName = clientInfo?.fullName || auditInfo?.fullName || user?.first_name || 'Клиент платформы';
      const clientPhone = clientInfo?.phone || auditInfo?.phone || auditInfo?.contact || '—';
      const nowStr = new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' });
      const { botToken, adminChatId } = await getBotConfigAsync();

      const prodImgRaw =
        marketplaceProduct?.productImage ||
        marketplaceProduct?.imageUrl ||
        marketplaceProduct?.image_url ||
        aiSellerInfo?.imageUrl ||
        calculatorInfo?.imageUrl ||
        businessInfo?.imageUrl ||
        businessInfo?.image_url ||
        '';
      const candidateProdImg = typeof prodImgRaw === 'string'
        ? normalizeFileUrl(prodImgRaw.trim())
        : '';
      const normalizedProdImg = isValidImageUrlCandidate(candidateProdImg) ? candidateProdImg : '';
      const prodImg = normalizedProdImg.startsWith('/')
        ? `${getPublicAppBaseUrl()}${normalizedProdImg}`
        : normalizedProdImg;

      const [resolvedPdf, photoAttachment] = await Promise.all([
        resolvePdfArtifactForNotification({
          pdfUrl:
            bodyPdfUrl ||
            marketplaceProduct?.pdfUrl ||
            aiSellerInfo?.pdfUrl ||
            calculatorInfo?.pdfUrl ||
            auditInfo?.pdfUrl ||
            '',
          directCloudUrl:
            body?.directCloudUrl ||
            marketplaceProduct?.directCloudUrl ||
            aiSellerInfo?.directCloudUrl ||
            calculatorInfo?.directCloudUrl ||
            '',
          pdfId: String(
            bodyPdfId ||
            marketplaceProduct?.pdfId ||
            aiSellerInfo?.pdfId ||
            calculatorInfo?.pdfId ||
            auditInfo?.pdfId ||
            ''
          ).trim(),
          pdfFilename: String(
            bodyPdfFilename ||
            marketplaceProduct?.pdfFilename ||
            aiSellerInfo?.pdfFilename ||
            calculatorInfo?.pdfFilename ||
            `KP_SAV_AI_${String(auditInfo?.companyName || calculatorInfo?.company || clientFullName || 'Client').replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_')}.pdf`
          ).trim(),
          pdfBase64: String(
            bodyPdfBase64 ||
            marketplaceProduct?.pdfBase64 ||
            aiSellerInfo?.pdfBase64 ||
            calculatorInfo?.pdfBase64 ||
            ''
          ).trim(),
          ownerId: /^\d+$/.test(String(resolvedTgId)) ? String(resolvedTgId) : undefined,
          description: `КП PDF: ${auditInfo?.companyName || clientFullName}`
        }),
        resolveImageAttachmentForRichMessage(normalizedProdImg || prodImg || '/file/304/ai-greenland-card-figaro-1.png')
      ]);

      let resolvedPdfUrl = resolvedPdf.pdfUrl;
      let directCloudUrl = resolvedPdf.directCloudUrl;
      const resolvedPdfFilename = resolvedPdf.pdfFilename;
      let pdfBuffer = resolvedPdf.pdfBuffer;

      let clientTgUrl: string | null = null;
      let clientTgLabel = '💬 Написать клиенту';
      const rawCandidatePhone = (clientPhone !== '—' ? clientPhone : clientInfo?.phone || user?.phone || '').trim();
      const digitsPhone = rawCandidatePhone.replace(/\D/g, '');
      if (resolvedTgUserClean) {
        clientTgUrl = `https://t.me/${resolvedTgUserClean}`;
        clientTgLabel = `💬 Клиент @${resolvedTgUserClean}`;
      } else if (resolvedTgId && resolvedTgId !== 'Гость' && /^\d+$/.test(String(resolvedTgId))) {
        clientTgUrl = `tg://user?id=${resolvedTgId}`;
        clientTgLabel = '💬 Клиент в Telegram';
      } else if (digitsPhone.length >= 10) {
        const waPhone = digitsPhone.length === 11 && digitsPhone.startsWith('8') ? '7' + digitsPhone.slice(1) : digitsPhone;
        clientTgUrl = `https://wa.me/${waPhone}`;
        clientTgLabel = '💬 WhatsApp клиента';
      }

      const prodName = marketplaceProduct?.productName || marketplaceProduct?.name || '';
      const prodTariff = marketplaceProduct?.selectedTariff || aiSellerInfo?.selectedPlan || '';
      const prodPrice = Number(marketplaceProduct?.price || aiSellerInfo?.price || calculatorInfo?.finalBotCost || 0);
      const prodPayModel = marketplaceProduct?.paymentModel || aiSellerInfo?.paymentType || 'monthly';

      let sourceText = 'Подбор эксперта';
      if (source === 'marketplace_product' || source === 'marketplace_product_detail' || marketplaceProduct) sourceText = 'Маркетплейс решений (Карточка товара)';
      else if (source === 'ai-seller' || source === 'ai_seller_plans') sourceText = 'ИИ-Продавец (Тарифы)';
      else if (source === 'ai-matcher') sourceText = 'ИИ-Подбор эксперта';
      else if (calculatorInfo && Object.keys(calculatorInfo).length > 0) sourceText = 'Калькулятор окупаемости';

      const tableRows: string[] = [
        `<tr><th>Параметр</th><th>Значение</th></tr>`,
        `<tr><td>Источник</td><td><b>${escapeHtml(sourceText)}</b></td></tr>`,
        `<tr><td>Эксперт</td><td>${cleanExpTg !== '—' ? `<a href="https://t.me/${escapeHtml(cleanExpTg)}">${escapeHtml(expertName)}</a> (<code>@${escapeHtml(cleanExpTg)}</code>)` : `<b>${escapeHtml(expertName)}</b>`}</td></tr>`,
        `<tr><td>Компетенции</td><td><i>${escapeHtml(expertSpheres)}</i></td></tr>`,
        `<tr><td>Клиент</td><td>${clientTgUrl ? `<a href="${escapeHtml(clientTgUrl)}">${escapeHtml(clientFullName)}</a>` : `<b>${escapeHtml(clientFullName)}</b>`}</td></tr>`,
        `<tr><td>Telegram ID</td><td><code>${escapeHtml(String(resolvedTgId))}</code>${resolvedTgUser !== 'не указан' ? ` (${escapeHtml(resolvedTgUser)})` : ''}</td></tr>`
      ];
      if (clientPhone !== '—') tableRows.push(`<tr><td>Телефон / Контакт</td><td><code>${escapeHtml(clientPhone)}</code></td></tr>`);
      if (auditInfo?.companyName || calculatorInfo?.company) {
        tableRows.push(`<tr><td>Компания</td><td><b>${escapeHtml(auditInfo?.companyName || calculatorInfo?.company)}</b></td></tr>`);
      }

      if (marketplaceProduct && prodName) {
        tableRows.push(`<tr><td>Продукт</td><td><b>${escapeHtml(prodName)}</b></td></tr>`);
        if (prodTariff) tableRows.push(`<tr><td>Тариф</td><td>${escapeHtml(prodTariff)}</td></tr>`);
        if (prodPrice > 0) tableRows.push(`<tr><td>Стоимость</td><td><b>${prodPrice.toLocaleString('ru-RU')} ₽</b> (${prodPayModel === 'onetime' ? 'под ключ' : 'в месяц'})</td></tr>`);
        if (marketplaceProduct.tokens) tableRows.push(`<tr><td>Токены</td><td>${escapeHtml(marketplaceProduct.tokens)}</td></tr>`);
      } else if (aiSellerInfo && !marketplaceProduct) {
        const payLabel = aiSellerInfo.paymentType === 'onetime' ? 'единоразово под ключ' : 'в месяц';
        if (aiSellerInfo.selectedPlan) tableRows.push(`<tr><td>ИИ-Продавец</td><td><b>${escapeHtml(aiSellerInfo.selectedPlan)}</b></td></tr>`);
        if (aiSellerInfo.price) tableRows.push(`<tr><td>Стоимость</td><td><b>${Number(aiSellerInfo.price).toLocaleString('ru-RU')} ₽</b> (${payLabel})</td></tr>`);
      }

      if (calculatorInfo && Object.keys(calculatorInfo).length > 0) {
        if (calculatorInfo.department) tableRows.push(`<tr><td>Подразделение</td><td>${escapeHtml(calculatorInfo.department)}</td></tr>`);
        if (calculatorInfo.finalBotCost) tableRows.push(`<tr><td>Смета внедрения</td><td><b>${Number(calculatorInfo.finalBotCost).toLocaleString('ru-RU')} ₽</b></td></tr>`);
        if (calculatorInfo.annualSavings) tableRows.push(`<tr><td>Годовая экономия</td><td><b>${Number(calculatorInfo.annualSavings).toLocaleString('ru-RU')} ₽/год</b></td></tr>`);
      }

      const heroCaption = prodName || aiSellerInfo?.selectedPlan || calculatorInfo?.company || 'ИИ-Решение SAV AI';
      const expCaptionMeta = [
        prodName || aiSellerInfo?.selectedPlan || calculatorInfo?.company || '',
        prodTariff ? `Тариф «${prodTariff}»` : '',
        prodPrice > 0 ? `${prodPrice.toLocaleString('ru-RU')} ₽` : ''
      ].filter(Boolean).join(' • ');
      const docFigcaption = [
        `КП PDF • ${clientFullName}${auditInfo?.companyName ? ` (${auditInfo.companyName})` : ''}`,
        expCaptionMeta
      ].filter(Boolean).join(' — ');

      const leadId = `lead_exp_${Date.now()}`;
      const companyDisplay = String(auditInfo?.companyName || calculatorInfo?.company || (businessInfo as any)?.company_name || (businessInfo as any)?.companyName || 'Клиент SAV AI').trim();
      const rawFuncTz = String(calculatorInfo?.functionality || calculatorInfo?.tzText || body?.functionality || body?.tzText || '').trim();
      const aiSellerTzParts = aiSellerInfo
        ? [
            `# Техническое задание: ИИ-Продавец (${aiSellerInfo.selectedPlan || 'Индивидуальный тариф'}) — ${companyDisplay}`,
            aiSellerInfo.businessType ? `- **Ниша / Сегмент:** ${aiSellerInfo.businessType}` : '',
            aiSellerInfo.classificationResult ? `## Анализ и описание бизнеса\n${aiSellerInfo.classificationResult}` : '',
            aiSellerInfo.presentationText ? `## Презентация и спецификация решения\n${aiSellerInfo.presentationText}` : '',
            Array.isArray(aiSellerInfo.features) && aiSellerInfo.features.length > 0
              ? `## Ключевые модули тарифа\n${aiSellerInfo.features.map((f: any) => `- ${String(f)}`).join('\n')}`
              : '',
            auditInfo?.comment ? `## Пожелания клиента\n${auditInfo.comment}` : ''
          ].filter(Boolean).join('\n\n')
        : '';
      const mpTzParts = marketplaceProduct
        ? [
            `# Техническое задание: ${prodName || 'ИИ-решение SAV AI'}`,
            prodTariff ? `- **Тариф:** ${prodTariff}` : '',
            marketplaceProduct.tokens ? `- **Пакет токенов:** ${marketplaceProduct.tokens}` : '',
            marketplaceProduct.shortDescription ? `## Описание решения\n${marketplaceProduct.shortDescription}` : '',
            Array.isArray(marketplaceProduct.features) && marketplaceProduct.features.length > 0
              ? `## Функционал\n${marketplaceProduct.features.map((f: any) => `- ${String(f)}`).join('\n')}`
              : '',
            marketplaceProduct.customNotes ? `## Заметки\n${marketplaceProduct.customNotes}` : ''
          ].filter(Boolean).join('\n\n')
        : '';
      const calcTz = rawFuncTz || aiSellerTzParts || mpTzParts;

      if (!isValidPdfBuffer(pdfBuffer)) {
        try {
          const isCalc = Boolean(calculatorInfo && Object.keys(calculatorInfo).length > 0);
          const calcRoi = isCalc ? computeCalculatorRoiSummary(calculatorInfo) : null;
          const fallbackFeatures = extractTzModules(
            calcTz,
            Array.isArray(marketplaceProduct?.features) && marketplaceProduct.features.length > 0
              ? marketplaceProduct.features
              : Array.isArray(aiSellerInfo?.features) && aiSellerInfo.features.length > 0
                ? aiSellerInfo.features
                : calculatorInfo?.tzFunctions,
            heroCaption,
            calculatorInfo?.department
          );
          const { metaRows, kpiBoxes, calculationRows } = buildPdfStructuredDetails({
            isCalculator: isCalc,
            calcData: calculatorInfo,
            roi: calcRoi,
            productTitle: heroCaption,
            realTariffTitle: prodTariff || aiSellerInfo?.selectedPlan || undefined,
            price: prodPrice,
            paymentType: prodPayModel,
            nicheText: businessInfo?.sphere || expertSpheres,
            clientName: clientFullName,
            company: companyDisplay,
            channel: 'Telegram',
            phoneOrContact: resolvedTgUser !== 'не указан' ? resolvedTgUser : clientPhone,
            expertName,
            features: fallbackFeatures
          });
          const fbBuf = await buildServerFallbackCommercialPdfBuffer({
            title: `Коммерческое предложение: ${heroCaption}`,
            subtitle: sourceText,
            category: sourceText,
            companyName: companyDisplay,
            clientName: clientFullName,
            contactText: resolvedTgUser !== 'не указан' ? resolvedTgUser : clientPhone,
            channel: 'Telegram',
            imageUrl: normalizedProdImg || prodImg || '/file/304/ai-greenland-card-figaro-1.png',
            metaRows,
            kpiBoxes,
            calculationRows,
            features: fallbackFeatures,
            tzText: calcTz || String(businessInfo?.description || `Консультация эксперта ${expertName} по проекту «${heroCaption}».`)
          });
          if (isValidPdfBuffer(fbBuf)) {
            pdfBuffer = fbBuf;
            const saved = await saveBufferToGallery({
              buffer: fbBuf,
              filename: resolvedPdfFilename,
              mimeType: 'application/pdf',
              folderId: 5,
              ownerId: /^\d+$/.test(String(resolvedTgId)) ? String(resolvedTgId) : '169262990',
              description: `КП PDF: ${companyDisplay}`
            }).catch(() => null);
            if (saved) {
              if (saved.galleryUrl) resolvedPdfUrl = saved.galleryUrl;
              if (saved.directCloudUrl) directCloudUrl = saved.directCloudUrl;
            }
          }
        } catch {}
      }

      const contactButtons: string[] = [];
      if (clientTgUrl && /^https?:\/\//i.test(clientTgUrl)) {
        contactButtons.push(`<tg-button type="url" style="primary" url="${escapeHtml(clientTgUrl)}">${escapeHtml(clientTgLabel)}</tg-button>`);
      }
      if (cleanExpTg && cleanExpTg !== '—') {
        contactButtons.push(`<tg-button type="url" url="https://t.me/${escapeHtml(cleanExpTg)}">👨‍💼 Эксперт @${escapeHtml(cleanExpTg)}</tg-button>`);
      }
      const docButtons: string[] = [];
      if (resolvedPdfUrl && /^https?:\/\//i.test(resolvedPdfUrl)) {
        docButtons.push(`<tg-button type="url" style="link" url="${escapeHtml(resolvedPdfUrl)}">📄 Открыть КП в галерее</tg-button>`);
      }
      if (directCloudUrl && /^https?:\/\//i.test(directCloudUrl) && directCloudUrl !== resolvedPdfUrl) {
        docButtons.push(`<tg-button type="url" style="link" url="${escapeHtml(directCloudUrl)}">☁️ Облачная копия PDF</tg-button>`);
      }
      const callbackButtons: string[] = [
        `<tg-button type="callback_data" style="primary" data="ltz:${escapeHtml(leadId)}">📋 Полное ТЗ (лично)</tg-button>`,
        `<tg-button type="callback_data" data="ltk:${escapeHtml(leadId)}">🤝 Взять в работу</tg-button>`
      ];

      const auditNote = auditInfo && (auditInfo.companyName || auditInfo.sphere || auditInfo.comment)
        ? [auditInfo.companyName, auditInfo.sphere, auditInfo.comment].filter(Boolean).join(' • ')
        : undefined;

      const richAdminHtml = buildRichLeadNotificationHtml({
        headerTitle: '⭐ Выбор отраслевого эксперта клиентом',
        introBadge: `${sourceText} • Эксперт ${expertName}`,
        productTitle: heroCaption,
        hasPhoto: Boolean(photoAttachment),
        hasPdf: isValidPdfBuffer(pdfBuffer),
        pdfFilename: resolvedPdfFilename,
        pdfCaption: docFigcaption,
        tableRows,
        offerHighlightHtml: expCaptionMeta ? `<b>Выбранная конфигурация:</b> ${escapeHtml(expCaptionMeta)}` : undefined,
        contactButtons,
        docButtons,
        callbackButtons,
        businessDescription: businessInfo?.description ? String(businessInfo.description) : undefined,
        clientComment: auditNote,
        actionsList: Array.isArray(actionsHistory) ? actionsHistory : undefined,
        rawTz: calcTz || undefined,
        tzMaxChars: 14000,
        nowStr,
        leadId
      });

      const buttonsRow: any[] = [];
      if (clientTgUrl) buttonsRow.push({ text: clientTgLabel, url: clientTgUrl });
      if (cleanExpTg && cleanExpTg !== '—') buttonsRow.push({ text: `👨‍💼 Эксперт @${cleanExpTg}`, url: `https://t.me/${cleanExpTg}` });
      const replyMarkupObj = buttonsRow.length > 0 ? { inline_keyboard: [buttonsRow] } : undefined;
      const expDocCaption = `📄 КП для клиента <b>${escapeHtml(clientFullName)}</b>${auditInfo?.companyName ? ` (${escapeHtml(auditInfo.companyName)})` : ''}${expCaptionMeta ? `\n📌 ${escapeHtml(expCaptionMeta)}` : ''}`;

      let documentSent = false;
      let photoSent = false;
      const telegramMessages: Array<{ chatId: string; messageId: number; kind: 'message' | 'document'; photoSent?: boolean; fileSize?: number; fileName?: string }> = [];
      try {
        const adminTargets = ['169262990'];
        if (adminChatId && adminChatId !== '0') adminTargets.push(adminChatId);
        const [crmAdmins, userAdmins] = await Promise.all([
          getAll('SELECT telegram_id FROM sav_crm_admins WHERE telegram_id IS NOT NULL'),
          getAll("SELECT telegram_id FROM users WHERE role IN ('ADMIN', 'SUPERADMIN') AND telegram_id IS NOT NULL")
        ]);
        for (const a of crmAdmins || []) if (a.telegram_id) adminTargets.push(String(a.telegram_id).trim());
        for (const u of userAdmins || []) if (u.telegram_id) adminTargets.push(String(u.telegram_id).trim());

        // Add selected expert Telegram ID if numeric
        let expertTgId = String(expert?.telegram_id || expert?.telegramId || expert?.chat_id || '').trim();
        if (!/^\d+$/.test(expertTgId)) {
          const expRow = await getOne<any>(
            `SELECT telegram_id FROM sav_experts WHERE id = ? OR LOWER(pseudonym) = LOWER(?) OR LOWER(real_name) = LOWER(?) OR LOWER(REPLACE(COALESCE(telegram,''), '@', '')) = LOWER(?) LIMIT 1`,
            [expert?.id || '', String(rawExpPseudo || ''), String(rawExpPseudo || ''), cleanExpTg !== '—' ? cleanExpTg : '']
          ).catch(() => null);
          if (expRow?.telegram_id) expertTgId = String(expRow.telegram_id).trim();
        }
        if (/^\d+$/.test(expertTgId)) adminTargets.push(expertTgId);

        const uniqueTargets = Array.from(new Set(adminTargets.filter(id => /^\d+$/.test(id))));
        const docPayload = isValidPdfBuffer(pdfBuffer) ? { buffer: pdfBuffer, filename: resolvedPdfFilename, mimeType: 'application/pdf' } : null;

        await Promise.all(
          uniqueTargets.map(async targetId => {
            const richRes = await sendTelegramRichMessage({
              chatId: targetId,
              html: richAdminHtml,
              photoAttachment,
              documentAttachment: docPayload,
              botToken
            }).catch(() => ({ ok: false as const, photoSent: false, documentSent: false }));

            if (richRes.ok) {
              if (richRes.documentSent) documentSent = true;
              if (richRes.photoSent) photoSent = true;
              if (richRes.result?.message_id) {
                telegramMessages.push({
                  chatId: targetId,
                  messageId: Number(richRes.result.message_id),
                  kind: docPayload && richRes.documentSent ? 'document' : 'message',
                  photoSent: richRes.photoSent,
                  fileSize: richRes.fileSize,
                  fileName: richRes.fileName
                });
              }
              return;
            }

            if (
              richRes.unreachableChat ||
              /chat not found|bot was blocked|user is deactivated|bot can't initiate conversation|chat was deleted/i.test(richRes.error || '')
            ) {
              return;
            }

            const msgRes: any = await sendTelegramMessage({
              chatId: targetId,
              text: richAdminHtml,
              replyMarkup: replyMarkupObj,
              botToken
            }).catch(() => ({ ok: false }));
            if (msgRes?.result?.message_id) {
              telegramMessages.push({ chatId: targetId, messageId: Number(msgRes.result.message_id), kind: 'message' });
            }
            if (docPayload) {
              const docRes: any = await sendTelegramDocument({
                chatId: targetId,
                fileBuffer: docPayload.buffer,
                filename: docPayload.filename,
                caption: expDocCaption,
                botToken
              }).catch(() => ({ ok: false }));
              if (docRes?.ok) {
                documentSent = true;
                if (docRes?.result?.message_id) {
                  telegramMessages.push({
                    chatId: targetId,
                    messageId: Number(docRes.result.message_id),
                    kind: 'document',
                    fileSize: docRes?.result?.document?.file_size,
                    fileName: docRes?.result?.document?.file_name
                  });
                }
              }
            }
          })
        );
      } catch {}

      await Promise.all([
        runSql(
          `INSERT INTO sav_leads (id, project, user_biz, segment, category, sphere, tariff, tariff_sum, pay_model, selected_expert, telegram_id, first_name, last_name, username, photo_url, functionality, uploaded_doc_url, uploaded_doc_name, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EXPERT_SELECTED')
           ON CONFLICT (id) DO UPDATE SET status = 'EXPERT_SELECTED', updated_at = CURRENT_TIMESTAMP`,
          [
            leadId,
            companyDisplay || prodName || aiSellerInfo?.selectedPlan || calculatorInfo?.company || expertName,
            aiSellerInfo?.businessType || calculatorInfo?.department || null,
            businessInfo?.segment || null,
            businessInfo?.category || marketplaceProduct?.productCategory || null,
            businessInfo?.sphere || expertSpheres,
            prodTariff || 'Консультация эксперта',
            prodPrice > 0 ? String(prodPrice) : null,
            prodPayModel || 'monthly',
            expertName,
            String(resolvedTgId),
            clientFullName,
            null,
            resolvedTgUser,
            prodImg || normalizedProdImg || null,
            calcTz || null,
            resolvedPdfUrl || null,
            resolvedPdfFilename || null
          ]
        ).catch(() => {}),
        upsertSavClientRecord({
          id: leadId,
          fullName: clientFullName,
          company: companyDisplay !== 'Клиент SAV AI' ? companyDisplay : null,
          project: heroCaption || companyDisplay,
          product: prodName || aiSellerInfo?.selectedPlan || calculatorInfo?.product || heroCaption,
          city: calculatorInfo?.city || null,
          channel: 'Telegram',
          messenger: 'Telegram',
          telegramUsername: resolvedTgUser !== 'не указан' ? resolvedTgUser : null,
          telegramId: /^\d+$/.test(String(resolvedTgId)) ? String(resolvedTgId) : null,
          contactValue: resolvedTgUser !== 'не указан' ? resolvedTgUser : clientPhone,
          department: calculatorInfo?.department || null,
          employeeCount: calculatorInfo?.employeeCount || null,
          averageSalary: calculatorInfo?.averageSalary || null,
          functionality: calcTz || null,
          kpText: calcTz || null,
          savCost: prodPrice > 0 ? prodPrice : null,
          softwarePrice: prodPrice > 0 ? prodPrice : null,
          discountedPrice: prodPrice > 0 ? prodPrice : null,
          service: prodPayModel || null,
          tariff: prodTariff || (calculatorInfo ? 'ИИ-приложение' : 'Консультация эксперта'),
          payback: calculatorInfo?.paybackDays ? `${calculatorInfo.paybackDays} дн.` : null,
          selectedExpert: expertName,
          expertName,
          expertPseudonym: expertName,
          pdfUrl: resolvedPdfUrl || directCloudUrl || null,
          imageUrl: prodImg || normalizedProdImg || null,
          comment: auditNote || `Выбран эксперт ${expertName} (${sourceText})`,
          clientDescription: businessInfo?.description ? String(businessInfo.description) : null,
          lastMessage: `Выбран эксперт ${expertName} • ${resolvedPdfUrl || heroCaption}`,
          status: 'Подбор Эксперта',
          isCalculator: Boolean(calculatorInfo && Object.keys(calculatorInfo).length > 0),
          isExpertSelection: true,
          isTariff: Boolean(aiSellerInfo || marketplaceProduct),
          syncCrmTable: true
        })
      ]);

      if (marketplaceProduct && prodName) {
        await runSql(
          `INSERT INTO marketplace_leads (id, item_id, item_name, variant_name, price, customer_name, contact, company, messenger, comment, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'telegram', ?, 'EXPERT_SELECTED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            leadId,
            marketplaceProduct.productId || null,
            prodName,
            prodTariff || 'Стандарт',
            prodPrice,
            clientFullName,
            resolvedTgUser !== 'не указан' ? resolvedTgUser : clientPhone,
            auditInfo?.companyName || null,
            marketplaceProduct.customNotes || `Выбран эксперт: ${expertName}`
          ]
        ).catch(() => {});
      }

      return res.json({
        success: true,
        data: {
          notified: true,
          documentSent,
          photoSent,
          pdfUrl: resolvedPdfUrl || undefined,
          adminChatId,
          leadId,
          telegramMessages
        }
      });
    }

    if (funcName === 'sav-send-telegram-message') {
      const { clientId, telegramId, message, media, inlineButtons, templateName } = body || {};
      const cleanTgId = telegramId ? String(telegramId).trim() : null;
      if (!cleanTgId || ['0', 'null', 'undefined', '—', 'Гость'].includes(cleanTgId)) {
        return res.status(400).json({ success: false, error: 'У пользователя нет привязанного Telegram ID.' });
      }

      let replyMarkup: any;
      if (Array.isArray(inlineButtons) && inlineButtons.length > 0) {
        const keyboard = inlineButtons
          .filter(r => r && Array.isArray(r.buttons))
          .map(r =>
            r.buttons
              .filter((b: any) => b.text)
              .map((b: any) =>
                b.url && (b.url.startsWith('http') || b.url.startsWith('tg://'))
                  ? { text: b.text, url: b.url }
                  : { text: b.text, callback_data: b.callbackData || b.callback_data || `act_${String(b.text).slice(0, 20)}` }
              )
          )
          .filter(r => r.length > 0);
        if (keyboard.length > 0) replyMarkup = { inline_keyboard: keyboard };
      }

      let sendResult: any = false;
      let errorMsg: string | null = null;
      try {
        sendResult = await sendTelegramMessage({
          chatId: cleanTgId,
          text: message || 'Новое сообщение от SAV AI',
          replyMarkup,
          parseMode: 'HTML'
        });
        if (typeof sendResult === 'object' && sendResult !== null && sendResult.ok === false) {
          errorMsg = sendResult.error || 'Ошибка доставки';
          sendResult = false;
        }
      } catch (err: any) {
        errorMsg = err.message;
        sendResult = false;
      }

      const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await runSql(
        `INSERT INTO sav_client_messages (id, client_id, telegram_id, direction, message, media, inline_buttons, template_name, status, error_message, sent_at, created_at)
         VALUES (?, ?, ?, 'outgoing', ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [msgId, clientId || null, cleanTgId, message || '', media ? JSON.stringify(media) : null, inlineButtons ? JSON.stringify(inlineButtons) : null, templateName || null, sendResult ? 'sent' : 'failed', errorMsg]
      ).catch(() => {});

      if (clientId) {
        await Promise.all([
          runSql('UPDATE sav_clients SET last_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [message || 'Сообщение', clientId]).catch(() => {}),
          runSql('UPDATE crm SET last_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? OR telegram_id = ?', [message || 'Сообщение', clientId, cleanTgId]).catch(() => {})
        ]);
      }

      if (!sendResult) return res.status(500).json({ success: false, error: errorMsg || 'Ошибка отправки' });
      return res.json({ success: true, data: { sent: true, messageId: msgId, telegramId: cleanTgId, status: 'sent' } });
    }

    if (funcName === 'sav-ai-match-experts') {
      const { businessDescription, userInfo, userHistory } = body || {};
      const matches = await matchExpertsWithDBAndProTalk(businessDescription, userInfo, userHistory);
      return res.json({ success: true, data: { matches } });
    }

    if (funcName === 'sav-ai-enhance-tz') {
      const { tzText, sphere } = body || {};
      return res.json({
        success: true,
        data: {
          enhancedTz: `Техническое задание для сферы ${sphere || 'Автоматизация'}:\n${tzText || ''}\n\nСтек: Telegram, WhatsApp, CRM, PostgreSQL BD ProTalk Database.`
        }
      });
    }

    if (funcName === 'ai-chat') {
      const { messages, user_social_id } = body || {};
      const userMessageList = Array.isArray(messages) ? messages : [];
      const lastUserMsg = userMessageList.length > 0 ? userMessageList[userMessageList.length - 1].content || '' : '';

      let lawsContext = '';
      try {
        const laws = await getAll('SELECT * FROM laws LIMIT 30');
        if (laws && laws.length > 0) {
          const lower = lastUserMsg.toLowerCase();
          const matched = laws.filter(
            (l: any) => !lower || (l.q || '').toLowerCase().includes(lower) || (l.a || '').toLowerCase().includes(lower)
          );
          lawsContext = (matched.length > 0 ? matched : laws.slice(0, 10)).map((l: any) => `${l.q}\n${l.a}`).join('\n\n');
        }
      } catch {}

      const promptWithContext = `Ты — официальный ИИ-Пресс-Секретарь ИИ-Гренландии.\n[ЗАКОНЫ]\n${lawsContext || 'Статьи Конституции доступны резидентам.'}\n[ВОПРОС]\n${lastUserMsg}`;
      const botChatId = `gl_chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let aiResponseText = '';

      try {
        await sendProTalkMessageAsync(botChatId, promptWithContext, user_social_id || 'greenland_resident', 'Ассистент партнеров');
        const startTime = Date.now();
        while (Date.now() - startTime < 15000) {
          await new Promise(resolve => setTimeout(resolve, 1000));
          const reply = await getProTalkLastReply(botChatId, user_social_id || 'greenland_resident', promptWithContext, 'Ассистент партнеров');
          if (reply?.message && !isProTalkNoise(reply.message.trim())) {
            aiResponseText = reply.message.trim();
            break;
          }
        }
      } catch {}

      if (!aiResponseText) {
        aiResponseText = lawsContext
          ? `Согласно официальным регламентам ИИ-Гренландии:\n\n${lawsContext.slice(0, 600)}`
          : 'Приветствую! Я ИИ-Пресс-Секретарь Гренландии. Чем я могу помочь вам?';
      }

      return res.json({ success: true, response: aiResponseText, bot_chat_id: botChatId });
    }

    if (funcName === 'send-broadcast') {
      const { message, recipients, inline_buttons, broadcast_id } = body || {};
      const { botToken } = await getBotConfigAsync();
      const recList = Array.isArray(recipients) ? recipients : [];
      let sentCount = 0;
      let failedCount = 0;

      const keyboard = Array.isArray(inline_buttons)
        ? inline_buttons.filter(b => b.text && (b.value || b.url)).map(b => [{ text: b.text, url: b.value || b.url }])
        : [];
      const replyMarkup = keyboard.length > 0 ? { inline_keyboard: keyboard } : undefined;

      for (const rec of recList) {
        const targetChatId = String(rec.chat_id || rec.telegram_id || '')
          .replace(/^tb|_.*$/g, '')
          .trim();
        if (!/^\d+$/.test(targetChatId)) {
          failedCount++;
          continue;
        }
        const personalizedMsg = (message || '')
          .replace(/{fio}/g, rec.fio || rec.name || 'Партнер')
          .replace(/{chat_id}/g, targetChatId)
          .replace(/{telegram}/g, rec.telegram || `@id${targetChatId}`)
          .replace(/{promo}/g, rec.promo || '')
          .replace(/{partner_code}/g, rec.partner_code || '');

        let ok = false;
        try {
          ok = await sendTelegramMessage(botToken, targetChatId, personalizedMsg, replyMarkup);
          if (ok) sentCount++;
          else failedCount++;
        } catch {
          failedCount++;
        }

        await runSql(
          'INSERT INTO broadcast_logs (id, broadcast_id, chat_id, fio, telegram, message_text, status, send_time_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [
            `blog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            broadcast_id || null,
            targetChatId,
            rec.fio || rec.name || 'Партнер',
            rec.telegram || targetChatId,
            personalizedMsg.slice(0, 500),
            ok ? 'SENT' : 'FAILED',
            100
          ]
        ).catch(() => {});
      }

      if (broadcast_id) {
        await runSql('UPDATE broadcasts SET status = ?, count_sent = ?, count_failed = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
          `✅ ${sentCount} / ❌ ${failedCount}`,
          sentCount,
          failedCount,
          broadcast_id
        ]).catch(() => {});
      }

      return res.json({ success: true, data: { sent: sentCount, failed: failedCount, total: recList.length } });
    }

    res.json({ success: true, data: { result: 'ok', function: funcName } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
