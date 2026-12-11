import { Router, Request, Response } from 'express';
import { executeProTalkQuery, executeProTalkRun } from '../../db/protalk/client';
import { executeQuery, runSql } from '../../db/database';
import {
  sendProTalkMessageAsync,
  getProTalkLastReply,
  getProTalkConfig,
  generateNumericUID,
  isProTalkNoise,
  sendTelegramAdminNotification
} from '../../services/protalk';
import {
  getIndustriesWithLiveDbPrices,
  getAllNormalizedCities,
  resolveSeoClusterData
} from '../../services/seo/seoClusters';
import {
  SEO_50_INDUSTRIES,
  SeoIndustryCluster,
  findIndustryBySlugOrId,
  buildContextualSuggestedPrompts
} from '../../services/seo/seoCatalog50';

const router = Router();

function buildSmartIndustryFallback(
  industry: SeoIndustryCluster,
  userMessage: string,
  turnCount: number
): string {
  const msg = userMessage.toLowerCase();
  const primaryChannel = industry.integrations[0] || 'Telegram';

  if (msg.includes('сколько') || msg.includes('стоим') || msg.includes('цен') || msg.includes('бюджет') || msg.includes('прайс')) {
    return `По направлению «${industry.shortLabel}» стоимость зависит от точных параметров и объёма. Подскажите ваш бюджет или желаемый объём, и я сразу подготовлю точный расчёт и отправлю в ${primaryChannel} — напишите ваш контакт или @username.`;
  }

  if (msg.includes('telegram') || msg.includes('телеграм') || msg.includes('кп') || msg.includes('смет') || msg.includes('расчёт')) {
    return `С удовольствием отправлю подробный расчёт и презентацию по направлению «${industry.shortLabel}». Оставьте ваш Telegram @username или телефон, чтобы зафиксировать условия.`;
  }

  if (msg.includes('запис') || msg.includes('завтра') || msg.includes('суббот') || msg.includes('окно') || msg.includes('замер') || msg.includes('встреч')) {
    return `На завтра и ближайшие выходные есть свободные окна. Подскажите удобное время и ваш телефон или Telegram — закреплю бронь и передам менеджеру в ${industry.department}.`;
  }

  if (/(@[a-zA-Z0-9_]{3,}|\+?\d[\d\s()-]{6,})/.test(userMessage)) {
    return `Контакт получил, спасибо! Передал все параметры по задаче «${industry.shortLabel}» профильному специалисту — расчёт и материалы придут вам в ближайшее время.`;
  }

  if (turnCount >= 2) {
    return `Отлично, основные вводные по проекту «${industry.shortLabel}» зафиксированы. Укажите ваш Telegram или телефон, чтобы мы отправили персональное предложение и согласовали запуск.`;
  }

  return `Принял запрос по направлению «${industry.shortLabel}»! Чтобы подготовить точный вариант решения, уточните желаемые сроки запуска, ориентир по бюджету или оставьте контакт в Telegram.`;
}

async function ensureRetargetingTable() {
  try {
    await executeProTalkRun(`
      CREATE TABLE IF NOT EXISTS retargeting_events (
        id TEXT PRIMARY KEY,
        uid TEXT,
        event_name TEXT NOT NULL,
        page_path TEXT,
        cluster_slug TEXT,
        city TEXT,
        niche TEXT,
        utm_source TEXT,
        utm_medium TEXT,
        utm_campaign TEXT,
        utm_content TEXT,
        utm_term TEXT,
        yclid TEXT,
        vk_click_id TEXT,
        referrer TEXT,
        payload_json TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);
  } catch (_) {}
}

router.post('/demo-sandbox', async (req: Request, res: Response) => {
  try {
    const {
      nicheId,
      industrySlug,
      nicheLabel,
      messages = [],
      userMessage = '',
      uid
    } = req.body || {};

    const cleanMsg = String(userMessage || '').trim();
    if (!cleanMsg) {
      return res.status(400).json({ success: false, error: 'Введите сообщение для ИИ-продавца' });
    }

    const industry =
      findIndustryBySlugOrId(industrySlug) ||
      findIndustryBySlugOrId(nicheId) ||
      SEO_50_INDUSTRIES.find((x) => nicheLabel && x.shortLabel.toLowerCase() === String(nicheLabel).toLowerCase()) ||
      SEO_50_INDUSTRIES[0];

    const historyArr = Array.isArray(messages) ? messages : [];
    const userTurnCount = historyArr.filter((m: any) => m?.role === 'user').length + 1;

    const transcript = historyArr
      .slice(-6)
      .map((m: any) => `${m.role === 'user' ? 'Клиент' : 'ИИ-продавец'}: ${String(m.text || '').slice(0, 300)}`)
      .join('\n');

    const prompt = `Ты — профильный ИИ-продавец для направления «${industry.shortLabel}» (${industry.marketplaceCategory}, ${industry.direction}, сегмент ${industry.segment}). Специфика: ${industry.summary}.
Ответь клиенту живо, по делу и дружелюбно (2–3 коротких предложения, без звёздочек, без Markdown, без КАПСЛОКА). Обязательно продвигай диалог к следующему шагу: уточни параметры/бюджет, предложи время или попроси Telegram/телефон для расчёта.

История диалога:
${transcript || '(начало диалога)'}
Клиент: ${cleanMsg}
Ответ ИИ-продавца:`;

    let reply = '';
    const botChatId = String(uid || generateNumericUID()).replace(/\D/g, '').slice(0, 11) || generateNumericUID();
    const sandboxChatId = `${botChatId}_demo_${industry.id}`;

    try {
      const sent = await sendProTalkMessageAsync(sandboxChatId, prompt, 'demo_sandbox', 'Живая демо-песочница');
      if (sent) {
        const startedAt = Date.now();
        while (Date.now() - startedAt < 9500) {
          await new Promise((r) => setTimeout(r, 1300));
          const lastReply = await getProTalkLastReply(sandboxChatId, 'demo_sandbox', prompt, 'Живая демо-песочница');
          if (lastReply?.message && !isProTalkNoise(lastReply.message)) {
            reply = lastReply.message.replace(/\*\*/g, '').replace(/^Ответ ИИ-продавца:\s*/i, '').trim();
            if (reply.length > 15) break;
          }
        }
      }
    } catch (_) {}

    if (!reply || reply.length < 12) {
      reply = buildSmartIndustryFallback(industry, cleanMsg, userTurnCount);
    }

    const fullConversation = `${transcript}\nКлиент: ${cleanMsg}\nИИ-продавец: ${reply}`;
    const suggestedPrompts = buildContextualSuggestedPrompts(industry, reply, cleanMsg, userTurnCount);

    return res.json({
      success: true,
      industrySlug: industry.slug,
      nicheId: industry.sandboxNicheId,
      reply,
      suggestedPrompts,
      calculatorTz: `${industry.tzTemplate}\n\nКонтекст тестового диалога:\n${fullConversation}`
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'Ошибка демо-песочницы' });
  }
});

router.post('/sandbox-lead', async (req: Request, res: Response) => {
  try {
    const {
      nicheLabel = 'ИИ-продавец',
      contact = '',
      clientName = '',
      dialogue = '',
      city = '',
      clusterSlug = '',
      attribution = {}
    } = req.body || {};

    const cleanContact = String(contact || '').trim();
    if (!cleanContact) {
      return res.status(400).json({ success: false, error: 'Укажите Telegram или номер телефона' });
    }

    const leadId = `lead_sbx_${Date.now()}`;
    const botCfg = getProTalkConfig();

    await runSql(
      `INSERT INTO sav_leads (
        id, bot_id, bot_token, project, user_biz, segment, category, sphere, first_name, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW')`,
      [
        leadId,
        String(botCfg.bot_id || '72220'),
        botCfg.bot_token || '',
        `Демо-песочница: ${nicheLabel}${city ? ` (${city})` : ''}`,
        `${cleanContact} | ${String(dialogue || '').slice(0, 600)}`,
        'B2B/B2C',
        clusterSlug || nicheLabel,
        nicheLabel,
        clientName || cleanContact
      ]
    ).catch(() => {});

    await sendTelegramAdminNotification({
      companyName: `Демо-песочница (${nicheLabel})`,
      selectedTariff: 'Тест-драйв ИИ-продавца',
      paymentType: 'demo',
      price: 0,
      sphere: nicheLabel,
      segment: city || 'Онлайн',
      category: clusterSlug || 'homepage_sandbox',
      clientName: clientName || cleanContact,
      telegramUsername: cleanContact.startsWith('@') ? cleanContact : undefined,
      phone: !cleanContact.startsWith('@') ? cleanContact : undefined,
      promoCode: attribution?.utm_campaign || attribution?.utm_source || ''
    }).catch(() => {});

    return res.json({
      success: true,
      leadId,
      message: 'Заявка отправлена! Мы подготовили ваш сценарий и свяжемся в ближайшее время.'
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'Ошибка отправки заявки' });
  }
});

router.post('/retargeting/track', async (req: Request, res: Response) => {
  try {
    const {
      uid,
      eventName = 'page_view',
      pagePath = '/',
      clusterSlug = '',
      city = '',
      niche = '',
      attribution = {},
      meta = {}
    } = req.body || {};

    await ensureRetargetingTable();
    const eventId = `rtg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    await executeProTalkRun(
      `INSERT INTO retargeting_events (
        id, uid, event_name, page_path, cluster_slug, city, niche,
        utm_source, utm_medium, utm_campaign, utm_content, utm_term,
        yclid, vk_click_id, referrer, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        eventId,
        String(uid || ''),
        String(eventName),
        String(pagePath || '/'),
        String(clusterSlug || ''),
        String(city || ''),
        String(niche || ''),
        String(attribution?.utm_source || ''),
        String(attribution?.utm_medium || ''),
        String(attribution?.utm_campaign || ''),
        String(attribution?.utm_content || ''),
        String(attribution?.utm_term || ''),
        String(attribution?.yclid || ''),
        String(attribution?.vk_click_id || ''),
        String(attribution?.referrer || ''),
        JSON.stringify(meta || {})
      ]
    ).catch(() => {});

    return res.json({ success: true, eventId });
  } catch {
    return res.json({ success: true });
  }
});

const RETARGETING_PIXEL_IDS = new Set(['yandex_metrika_id', 'vk_pixel_id', 'gtag_id']);
let retargetingPixelsCache: { pixels: Record<string, string>; expiresAt: number } | null = null;
const RETARGETING_CACHE_TTL_MS = 5 * 60 * 1000;

function getEnvPixels(): Record<string, string> {
  const map: Record<string, string> = {};
  if (process.env.YANDEX_METRIKA_ID) map.yandex_metrika_id = process.env.YANDEX_METRIKA_ID;
  if (process.env.VK_PIXEL_ID) map.vk_pixel_id = process.env.VK_PIXEL_ID;
  if (process.env.GTAG_ID) map.gtag_id = process.env.GTAG_ID;
  return map;
}

router.get('/retargeting/config', async (_req: Request, res: Response) => {
  try {
    const now = Date.now();
    if (retargetingPixelsCache && retargetingPixelsCache.expiresAt > now) {
      return res.json({ success: true, pixels: retargetingPixelsCache.pixels });
    }

    const map = getEnvPixels();
    const preloaded = executeQuery<{ id?: string; token?: string }>('SELECT * FROM bot_settings');
    if (Array.isArray(preloaded) && preloaded.length > 0) {
      for (const r of preloaded) {
        if (r?.id && RETARGETING_PIXEL_IDS.has(r.id) && r?.token) {
          map[r.id] = String(r.token);
        }
      }
      retargetingPixelsCache = { pixels: map, expiresAt: now + RETARGETING_CACHE_TTL_MS };
      return res.json({ success: true, pixels: map });
    }

    const rows = await executeProTalkQuery<{ id?: string; token?: string }>(
      `SELECT id, token FROM bot_settings WHERE id IN ('yandex_metrika_id', 'vk_pixel_id', 'gtag_id')`,
      [],
      { timeoutMs: 12000, retries: 2, silentOnError: true }
    );

    for (const r of rows || []) {
      if (r?.id && r?.token) map[r.id] = String(r.token);
    }
    retargetingPixelsCache = { pixels: map, expiresAt: now + RETARGETING_CACHE_TTL_MS };
    return res.json({ success: true, pixels: map });
  } catch {
    return res.json({ success: true, pixels: retargetingPixelsCache?.pixels || getEnvPixels() });
  }
});

router.get('/seo-clusters', async (_req: Request, res: Response) => {
  try {
    const [industries, allCities] = await Promise.all([
      getIndustriesWithLiveDbPrices(),
      getAllNormalizedCities()
    ]);
    res.json({
      success: true,
      totalIndustries: industries.length,
      totalCities: allCities.length,
      industries,
      allCities: allCities.map((c) => ({ name: c.name, slug: c.slug, avg_salary: c.avgSalary })),
      topCities: allCities.map((c) => ({ name: c.name, slug: c.slug, avg_salary: c.avgSalary }))
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get(['/seo-cluster/:industrySlug', '/seo-cluster/:industrySlug/:citySlug'], async (req: Request, res: Response) => {
  try {
    const data = await resolveSeoClusterData(req.params.industrySlug, req.params.citySlug);
    if (!data) {
      return res.status(404).json({ success: false, error: 'Отрасль или город не найдены' });
    }
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
