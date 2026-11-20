import { Router, Request, Response } from 'express';
import { getAll, runSql } from '../../db/database';
import {
  classifyBusinessWithProTalk,
  sendProTalkMessageAsync,
  getProTalkLastReply,
  getProTalkConfig,
  generateSteampunkBusinessImageWithProTalk,
  generateCalculatorAppImageWithProTalk,
  enhanceTariffsWithProTalk,
  sendTelegramAdminNotification
} from '../../services/protalk';
import { processAuditSubmission, normalizeTelegramBotToken, getTelegramBotConfigAsync } from '../../services/telegram';
import { sanitizeRows, redactTokensInText } from '../../utils/securityUtils';
import { requireAdminAuth } from '../../utils/adminAuth';

const router = Router();

router.post('/classify-business', async (req: Request, res: Response) => {
  try {
    const { userInput, companyName, userInfo, timeoutSeconds, uid } = req.body;
    const rawInput = (typeof userInput === 'string' ? userInput : '').trim();
    const cleanCompany = (typeof companyName === 'string' ? companyName : '').trim();
    const userUid = uid || userInfo?.uid || userInfo?.chat_id;

    if (!rawInput) {
      return res.status(400).json({ success: false, error: 'Параметры бизнеса обязательны для классификации' });
    }

    const timeoutMs = (Number(timeoutSeconds) || 90) * 1000;
    const classificationResult = await classifyBusinessWithProTalk(rawInput, timeoutMs, cleanCompany, userUid);

    const tgId = userInfo?.telegram_id ? String(userInfo.telegram_id) : null;
    const calcId = `calc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const botCfg = getProTalkConfig();

    await Promise.all([
      runSql(
        `INSERT INTO sav_user_calculations (
          id, calculation_type, company_name, business_description, segment, category, sphere, package_level, praise, image_url, telegram_id, data, created_at
        ) VALUES (?, 'AI_SELLER_CLASSIFICATION', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          calcId,
          cleanCompany || null,
          rawInput,
          classificationResult.segment,
          classificationResult.category,
          classificationResult.sphere,
          classificationResult.package,
          classificationResult.praise,
          classificationResult.image_url || null,
          tgId ? String(tgId).trim() : null,
          JSON.stringify({ ...classificationResult, company_name: cleanCompany, user_info: userInfo })
        ]
      ).catch(err => console.warn('[Calc Save Note]', err.message)),
      runSql(
        `INSERT INTO sav_leads (
          id, bot_id, bot_token, protalk_id, project, user_biz, segment, category, sphere, tariff, telegram_id, first_name, last_name, username, photo_url, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW')
        ON CONFLICT (id) DO UPDATE SET
          project = EXCLUDED.project,
          user_biz = EXCLUDED.user_biz,
          tariff = EXCLUDED.tariff,
          updated_at = CURRENT_TIMESTAMP`,
        [
          `lead_${Date.now()}`,
          String(botCfg.bot_id),
          botCfg.bot_token,
          classificationResult.bot_chat_id,
          cleanCompany || null,
          rawInput,
          classificationResult.segment,
          classificationResult.category,
          classificationResult.sphere,
          classificationResult.package,
          tgId,
          userInfo?.first_name || null,
          userInfo?.last_name || null,
          userInfo?.username || null,
          classificationResult.image_url || null
        ]
      ).catch(err => console.warn('[Lead Save Note]', err.message))
    ]);

    return res.json({
      success: true,
      calculationId: calcId,
      company_name: cleanCompany || undefined,
      ...classificationResult
    });
  } catch (err: any) {
    console.error('[Classify Business Error]', err);
    return res.status(500).json({ success: false, error: err.message || 'Ошибка классификации ProTalk' });
  }
});

router.post('/generate-image', async (req: Request, res: Response) => {
  try {
    const { companyName, businessDescription, timeoutSeconds, uid, chat_id, userUid, mode, type, promptType } = req.body;
    const timeoutMs = (Number(timeoutSeconds) || 60) * 1000;
    const targetUid = userUid || uid || chat_id;
    const resolvedMode: 'seller' | 'app' = (mode || type || promptType || '').toLowerCase().includes('app') ? 'app' : 'seller';

    const imageUrl =
      resolvedMode === 'app'
        ? await generateCalculatorAppImageWithProTalk(companyName || '', businessDescription || '', timeoutMs, targetUid)
        : await generateSteampunkBusinessImageWithProTalk(companyName || '', businessDescription || '', timeoutMs, targetUid, 'seller');

    res.json({ success: true, imageUrl: imageUrl || null });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Ошибка генерации изображения' });
  }
});

router.post('/enhance-tariffs', async (req: Request, res: Response) => {
  try {
    const { companyName, sphere, segment, category, basePlans, businessDescription, userUid, uid, chat_id } = req.body;
    if (!Array.isArray(basePlans) || basePlans.length === 0) {
      return res.status(400).json({ success: false, error: 'basePlans array is required' });
    }
    const enhanced = await enhanceTariffsWithProTalk(
      companyName || '',
      sphere || 'Торговля',
      segment || 'B2C',
      category || 'Товары',
      basePlans,
      businessDescription,
      userUid || uid || chat_id
    );
    res.json({ success: true, plans: enhanced });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/notify-telegram', async (req: Request, res: Response) => {
  try {
    const { companyName, selectedTariff, paymentType, price, sphere, segment, category, clientName, telegramUsername, phone, promoCode } =
      req.body;
    if (!selectedTariff || !price) {
      return res.status(400).json({ success: false, error: 'selectedTariff and price are required' });
    }
    const result = await sendTelegramAdminNotification({
      companyName,
      selectedTariff,
      paymentType: paymentType || 'monthly',
      price,
      sphere,
      segment,
      category,
      clientName,
      telegramUsername,
      phone,
      promoCode
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/telegram-config', requireAdminAuth, async (_req: Request, res: Response) => {
  try {
    const configs = await getAll('SELECT * FROM telegram_bot_config ORDER BY created_at DESC');
    res.json({ success: true, configs: sanitizeRows(configs) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/telegram-config', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { bot_token, admin_chat_id, bot_name, description } = req.body;
    const cleanToken = normalizeTelegramBotToken(bot_token || '');
    if (!cleanToken) return res.status(400).json({ success: false, error: 'bot_token is required' });

    const current = await getTelegramBotConfigAsync();
    const resolvedAdminChat = (admin_chat_id || current.adminTelegramId || '169262990').trim();
    const resolvedBotName = (bot_name || 'SAV AI Telegram Notification Bot').trim();
    const updatedJson = JSON.stringify({ ...current, botToken: cleanToken, adminTelegramId: resolvedAdminChat });

    await runSql(
      `INSERT INTO telegram_bot_config (id, bot_token, admin_chat_id, bot_name, description, config_json, is_active, updated_at)
       VALUES ('sales_alert_bot', ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         bot_token = EXCLUDED.bot_token,
         admin_chat_id = EXCLUDED.admin_chat_id,
         bot_name = EXCLUDED.bot_name,
         description = EXCLUDED.description,
         config_json = EXCLUDED.config_json,
         is_active = 1,
         updated_at = CURRENT_TIMESTAMP`,
      [cleanToken, resolvedAdminChat, resolvedBotName, description || 'Бот для отправки оповещений и резервных копий', updatedJson]
    );
    res.json({ success: true, message: 'Настройки Telegram бота сохранены' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/generate-business-image', async (req: Request, res: Response) => {
  try {
    const { companyName, company, businessDescription, description, timeoutSeconds, uid, mode, type, promptType } = req.body;
    const cleanCompany = (typeof companyName === 'string' ? companyName : typeof company === 'string' ? company : '').trim();
    const cleanDescription =
      (typeof businessDescription === 'string' ? businessDescription : typeof description === 'string' ? description : '').trim() ||
      'Инновационный бизнес';
    const timeoutMs = (Number(timeoutSeconds) || 60) * 1000;
    const resolvedMode: 'seller' | 'app' = (mode || type || promptType || '').toLowerCase().includes('app') ? 'app' : 'seller';

    const imageUrl = await generateSteampunkBusinessImageWithProTalk(cleanCompany, cleanDescription, timeoutMs, uid, resolvedMode);
    if (imageUrl) res.json({ success: true, image_url: imageUrl, imageUrl });
    else res.status(500).json({ success: false, error: 'Не удалось получить ссылку на сгенерированное изображение' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get(['/promo/check', '/calculator/promo/check'], async (req: Request, res: Response) => {
  try {
    const code = String(req.query.code || req.query.promo || '').trim();
    if (!code) return res.json({ success: true, isValid: false });

    const partners = await getAll<any>('SELECT id, fio, pseudonym, promo, partner_code, discount_percent, telegram_id FROM partners');
    const normalizedInput = code.toLowerCase();
    const match = partners.find((p: any) =>
      [p.promo, p.partner_code, p.telegram_id].some(v => String(v || '').trim().toLowerCase() === normalizedInput)
    );

    if (match) {
      return res.json({
        success: true,
        isValid: true,
        partnerName: match.pseudonym || match.fio || 'Партнёр',
        discountPercent: Number(match.discount_percent) || 5,
        partnerId: match.id,
        telegramId: match.telegram_id
      });
    }
    res.json({ success: true, isValid: false });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/protalk/send_async', async (req: Request, res: Response) => {
  try {
    const { bot_chat_id, message } = req.body;
    if (!bot_chat_id || !message) return res.status(400).json({ success: false, error: 'bot_chat_id and message required' });
    const result = await sendProTalkMessageAsync(bot_chat_id, message);
    res.json({ success: true, result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/protalk/get_last_reply', async (req: Request, res: Response) => {
  try {
    const { bot_chat_id } = req.body;
    if (!bot_chat_id) return res.status(400).json({ success: false, error: 'bot_chat_id is required' });
    const reply = await getProTalkLastReply(bot_chat_id);
    res.json({ success: true, reply });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/prompts', async (_req: Request, res: Response) => {
  try {
    const prompts = await getAll('SELECT * FROM ai_prompts ORDER BY created_at DESC');
    res.json({ success: true, prompts });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/prompts', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { prompt_key, title, category, system_prompt, user_prompt_template, target_model } = req.body;
    if (!prompt_key || !title || !system_prompt) {
      return res.status(400).json({ success: false, error: 'prompt_key, title and system_prompt are required' });
    }
    const id = `prompt_${Date.now()}`;
    await runSql(
      `INSERT INTO ai_prompts (id, prompt_key, title, category, system_prompt, user_prompt_template, target_model, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         category = EXCLUDED.category,
         system_prompt = EXCLUDED.system_prompt,
         user_prompt_template = EXCLUDED.user_prompt_template,
         updated_at = CURRENT_TIMESTAMP`,
      [id, prompt_key, title, category || 'Общие', system_prompt, user_prompt_template || '', target_model || 'ProTalk']
    );
    res.json({ success: true, message: 'Промпт сохранен' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/protalk/config', requireAdminAuth, async (_req: Request, res: Response) => {
  try {
    const config = await getAll('SELECT * FROM protalk_config ORDER BY created_at DESC');
    const safeConfig = (config || []).map((c: any) => ({
      ...c,
      bot_token: c.bot_token ? `${String(c.bot_token).substring(0, 6)}••••••••${String(c.bot_token).slice(-4)}` : ''
    }));
    res.json({ success: true, config: safeConfig });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/protalk/config', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { id, name, bot_id, bot_token, gateway_url, log_url, function_id, functions_base_id, proxy_tasks_url, is_active } = req.body;
    const cleanBotToken = bot_token && !bot_token.includes('••') && !bot_token.includes('...') ? bot_token : null;
    if (id) {
      await runSql(
        `UPDATE protalk_config SET
          name = COALESCE(?, name), bot_id = COALESCE(?, bot_id), bot_token = COALESCE(?, bot_token),
          gateway_url = COALESCE(?, gateway_url), log_url = COALESCE(?, log_url),
          function_id = COALESCE(?, function_id), functions_base_id = COALESCE(?, functions_base_id),
          proxy_tasks_url = COALESCE(?, proxy_tasks_url), is_active = COALESCE(?, is_active),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`,
        [name, bot_id, cleanBotToken, gateway_url, log_url, function_id, functions_base_id, proxy_tasks_url, is_active, id]
      );
    }
    const config = await getAll('SELECT * FROM protalk_config ORDER BY created_at DESC');
    const safeConfig = (config || []).map((c: any) => ({
      ...c,
      bot_token: c.bot_token ? `${String(c.bot_token).substring(0, 6)}••••••••${String(c.bot_token).slice(-4)}` : ''
    }));
    res.json({ success: true, config: safeConfig });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/protalk/promts', async (_req: Request, res: Response) => {
  try {
    const promts = await getAll('SELECT * FROM protalk_prompts ORDER BY created_at DESC');
    res.json({ success: true, promts });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/protalk/logs', requireAdminAuth, async (_req: Request, res: Response) => {
  try {
    const logs = await getAll('SELECT * FROM protalk_logs ORDER BY id DESC LIMIT 100');
    const safeLogs = sanitizeRows(logs).map((l: any) => ({
      ...l,
      api_key: l.api_key ? '••••••••' : null,
      function_call_params: l.function_call_params ? redactTokensInText(String(l.function_call_params)) : null,
      user_message: l.user_message ? redactTokensInText(String(l.user_message)) : null,
      bot_reply: l.bot_reply ? redactTokensInText(String(l.bot_reply)) : null,
      log_url: l.log_url ? redactTokensInText(String(l.log_url)) : null
    }));
    res.json({ success: true, logs: safeLogs });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post(['/enhance-tz', '/sav-ai-enhance-tz'], async (req: Request, res: Response) => {
  try {
    const { messages, tzText, sphere } = req.body;
    const lastUserMsg = Array.isArray(messages) ? messages[messages.length - 1]?.content : tzText || '';
    const result = `Техническое задание на разработку ИИ-агента:\n1. Интеграция с каналами: Telegram, WhatsApp, CRM.\n2. Архитектура: Автономная квалификация лидов, сбор контактов и передача в CRM.\n3. Специфика бизнеса: ${sphere || 'Автоматизация'}.\n4. База знаний и скрипты: ${lastUserMsg ? lastUserMsg.slice(0, 500) : 'Автономная обработка входящих запросов'}.\n5. Хранение данных: PostgreSQL BD ProTalk облачная защищенная база.`;
    res.json({ success: true, text: result, enhancedTz: result, data: { enhancedTz: result } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post(['/audit/submit', '/audit'], async (req: Request, res: Response) => {
  try {
    if (!req.body) return res.status(400).json({ success: false, error: 'Данные заявки на аудит обязательны' });
    const result = await processAuditSubmission(req.body);
    res.json({
      success: result.success,
      leadId: result.leadId,
      adminNotified: result.adminNotified,
      partnerNotified: result.partnerNotified,
      documentSent: result.documentSent,
      photoSent: result.photoSent,
      pdfUrl: result.pdfUrl,
      telegramMessages: result.telegramMessages,
      message: 'Заявка на бесплатный аудит успешно принята и передана ведущему эксперту'
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
