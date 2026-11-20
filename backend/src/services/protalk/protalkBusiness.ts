import { getAll, runSql } from '../../db/database';
import {
  ProTalkClassificationResult,
  VALID_PACKAGES,
  VALID_SPHERES,
  extractClassificationJson,
  extractImageUrlFromText,
  extractTariffPackagesJson,
  generateNumericUID,
  getPromptByKeyAsync,
  isProTalkNoise
} from './protalkConfig';
import {
  generateSteampunkBusinessImageWithProTalk,
  getProTalkLastReply,
  sendProTalkMessageAsync
} from './protalkCore';

export async function classifyBusinessWithProTalk(
  rawInput: string,
  timeoutMs: number = 75000,
  companyName?: string,
  chatUid?: string
): Promise<ProTalkClassificationResult> {
  const userChatId = chatUid && /^\d{11}$/.test(String(chatUid)) ? String(chatUid) : (chatUid ? String(chatUid) : generateNumericUID());
  const classifyChatId = userChatId;
  const imageChatId = userChatId;

  const systemPrompt = await getPromptByKeyAsync('protalk_business_classifier');
  const cleanCompany = (companyName || '').trim();
  const fullPromptMessage = `${systemPrompt}\n\nНазвание компании: ${cleanCompany || 'Не указано'}\nБизнес клиента:\n${rawInput}`;

  const classificationTask = async (): Promise<{ parsed: any; replyText: string; detectedImageUrl: string | null }> => {
    let replyText = '';
    let parsed: any = null;
    let detectedImageUrl: string | null = null;

    try {
      await sendProTalkMessageAsync(classifyChatId, fullPromptMessage, 'ai_seller_user', 'ИИ-продавец (Классификация)');
      const startTime = Date.now();
      while (Date.now() - startTime < timeoutMs) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        try {
          const reply = await getProTalkLastReply(classifyChatId, 'ai_seller_user', fullPromptMessage, 'ИИ-продавец (Классификация)');
          if (reply) {
            const raw = (reply.message || '').trim();
            const replyStr = JSON.stringify(reply);
            const foundImg = extractImageUrlFromText(raw) || extractImageUrlFromText(replyStr);
            if (foundImg && !detectedImageUrl) detectedImageUrl = foundImg;

            const extractedJson = extractClassificationJson(raw) || extractClassificationJson(replyStr);
            if (extractedJson) {
              parsed = extractedJson;
              replyText = raw;
              break;
            }

            if (raw && isProTalkNoise(raw)) continue;
            if (raw) replyText = raw;
          }
        } catch (_) {}
      }
    } catch (err) {
      console.error('[ProTalk Classification] Error:', err);
    }

    return { parsed, replyText, detectedImageUrl };
  };

  const imageTask = async (): Promise<string | null> => {
    try {
      return await generateSteampunkBusinessImageWithProTalk(cleanCompany, rawInput, 55000, imageChatId, 'seller');
    } catch (_) {
      return null;
    }
  };

  const [classResult, imageResult] = await Promise.all([
    classificationTask(),
    imageTask().catch(() => null)
  ]);

  const { parsed, replyText, detectedImageUrl } = classResult;
  const finalImageUrl: string | null = imageResult || detectedImageUrl || null;

  let segment: 'B2B' | 'B2C' = 'B2C';
  if (parsed?.segment === 'B2B' || parsed?.segment === 'B2C') {
    segment = parsed.segment;
  } else if (/b2b|юрид|бизнес|опт|дилер|корпорат|предприят|производств|аренд.*руковод/i.test(replyText || rawInput)) {
    segment = 'B2B';
  }

  let category: 'Товары' | 'Услуги' = 'Услуги';
  if (parsed?.category === 'Товары' || parsed?.category === 'Услуги') {
    category = parsed.category;
  } else if (/товар|магазин|склад|доставк.*товар|маркетплейс/i.test(replyText || rawInput)) {
    category = 'Товары';
  }

  const rawSphere = String(parsed?.sphere || '').trim();
  let sphere: typeof VALID_SPHERES[number] = 'Другое';
  const matchedSphere = VALID_SPHERES.find(s => s.toLowerCase() === rawSphere.toLowerCase());
  if (matchedSphere) {
    sphere = matchedSphere;
  } else {
    const textLower = (rawInput + ' ' + (replyText || '')).toLowerCase();
    if (/стро[йи]|строител|ремонт|недвижим|бетон|кирпич|архитектур|отделк|окна|кровл|коттедж|модульн\w*\s+дом|бань|банн/i.test(textLower)) sphere = 'Строительство';
    else if (/медицин|клиник|врач|здоров|стоматолог|аптек|косметол|диагностик|лаборатор/i.test(textLower)) sphere = 'Здоровье';
    else if (/завод|производств|станк|цех|промышленност|сырье|фабрик/i.test(textLower)) sphere = 'Производство';
    else if (/курс|школ|обучен|репетитор|детск|язык|универ|тренинг/i.test(textLower)) sphere = 'Образование';
    else if (/реклам|маркетинг|таргет|трафик|\bpr\b|лидогенерац|seo|smm/i.test(textLower)) sphere = 'Реклама';
    else if (/авто|доставк|логистик|груз|такси|перевозк|спецтехник/i.test(textLower)) sphere = 'Транспорт';
    else if (/кафе|ресторан|клуб|праздник|event|кино|тур|отел|гостиниц/i.test(textLower)) sphere = 'Досуг';
    else if (/магазин|шоп|одежд|обувь|маркетплейс|товар|\bwb\b|ozon|ритейл/i.test(textLower)) sphere = 'Торговля';
    else if (/(?:^|[^а-яёa-z])(it|ит|ai|ии)(?:[^а-яёa-z]|$)|программ|сервер|софт|разработк|технолог/i.test(textLower)) sphere = 'Технологии';
    else sphere = 'Другое';
  }

  const rawPackage = String(parsed?.package || '').trim();
  const packageLevel = VALID_PACKAGES.includes(rawPackage as any) ? (rawPackage as typeof VALID_PACKAGES[number]) : (segment === 'B2B' ? 'Премиум' : 'Стандарт');

  const description = parsed?.description || (
    cleanCompany
      ? `Для «${cleanCompany}» в нише «${sphere}» (${segment}, ${category}) рекомендуется первоочередное внедрение ИИ для квалификации входящих заявок, первичного сбора требований, презентации условий и перехвата клиентов 24/7.`
      : `В нише «${sphere}» (${segment}, ${category}) рекомендуется внедрение ИИ для квалификации лидов, первичного диалога, сбора ключевых параметров и мгновенного дожима до консультации.`
  );

  const praise = parsed?.praise || (
    cleanCompany
      ? `«${cleanCompany}» работает в перспективной и востребованной нише «${sphere}» с высоким потенциалом роста конверсии за счет внедрения роботизированной воронки продаж и мгновенной обработки входящего потока клиентов 24/7.`
      : `Перспективное и масштабируемое направление бизнеса в нише «${sphere}». Автоматизация первичной квалификации обращений обеспечит высокий рост конверсии и сокращение издержек.`
  );

  let matchedTariff: any = null;
  try {
    const tariffs = await getAll<any>(
      "SELECT * FROM sav_price_tariffs WHERE (segment = ? OR segment IS NULL) AND (category = ? OR category IS NULL) ORDER BY price_month ASC LIMIT 5",
      [segment, category]
    );
    if (tariffs && tariffs.length > 0) {
      matchedTariff = tariffs.find((t: any) => t.package === packageLevel) || tariffs[0];
    }
  } catch (tErr) {
    console.error('Error fetching matched tariffs from BD ProTalk:', tErr);
  }

  try {
    await runSql(
      `INSERT INTO system_logs (id, level, source, message) VALUES (?, 'INFO', 'PROTALK_AI', ?)`,
      [`log_${Date.now()}`, `[ProTalk] Classified business in chat ${classifyChatId}: ${segment} / ${category} / ${sphere} (${cleanCompany || 'Без названия'})`]
    );
  } catch (_) {}

  return {
    company_name: cleanCompany || undefined,
    segment,
    category,
    sphere,
    description,
    praise,
    package: packageLevel,
    image_url: finalImageUrl || undefined,
    rawReply: replyText || undefined,
    bot_chat_id: classifyChatId,
    source: parsed ? 'protalk' : 'database_fallback',
    matched_tariff: matchedTariff
  };
}

export async function enhanceTariffsWithProTalk(
  companyName: string,
  sphere: string,
  segment: string,
  category: string,
  basePlans: any[],
  businessDescription?: string,
  userUid?: string
): Promise<any[]> {
  const targetUid = (userUid || '').trim() || generateNumericUID();
  const bot_chat_id = targetUid && /^\d+$/.test(targetUid) ? targetUid : generateNumericUID();
  const cleanCompany = (companyName || '').trim() || 'Бизнес клиента';
  const cleanDesc = (businessDescription || '').trim() || `Компания «${cleanCompany}» в сфере ${sphere} (${category}, ${segment})`;

  let dbBasePrices: any[] = [];
  try {
    dbBasePrices = await getAll("SELECT * FROM sav_price_base ORDER BY price ASC");
  } catch (dbErr) {
    console.warn('[ProTalk] Error querying sav_price_base:', dbErr);
  }

  const splitFeat = (text: string | null | undefined): string[] => {
    if (!text) return [];
    return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  };

  const basePlansSummary = basePlans.map(bp => {
    const dbMatch = dbBasePrices.find(d => d.tariff === bp.package || d.tariff?.toLowerCase() === bp.package?.toLowerCase());
    const rawFeat = dbMatch?.features || (Array.isArray(bp.features) ? bp.features.join('\n') : bp.features) || '';
    const dur = dbMatch?.duration || bp.duration || 'По согласованию';
    return `Тариф "${bp.package}":\n- Сроки разработки (duration): ${dur}\n- Базовый состав (features из базы данных):\n${rawFeat}`;
  }).join('\n\n✂️✂️✂️\n\n');

  let promptTemplate = await getPromptByKeyAsync('protalk_tariffs_enhancer');
  if (!promptTemplate || !promptTemplate.includes('{companyName}')) {
    promptTemplate = `Ты — ведущий системный архитектор SAV AI. Адаптируй и подробно распиши коммерческие спецификации и состав 5 тарифов для компании "{companyName}" (Сфера: "{sphere}", Категория: "{category}", Сегмент: "{segment}", Описание бизнеса: "{businessDescription}").

Данные о тарифах из базы данных SAV AI:
{basePlansSummary}

Для КАЖДОГО из 5 тарифов (Лайт, Эконом, Стандарт, Премиум, VIP) верни СТРОГО JSON {"packages":[{"package":"...","custom_title":"...","custom_description":"...","key_benefits":["..."],"roi_highlight":"...","full_blueprint_markdown":"..."}]}`;
  }

  const enhancePrompt = promptTemplate
    .replace(/{companyName}/g, cleanCompany)
    .replace(/{sphere}/g, sphere || 'Торговля')
    .replace(/{category}/g, category || 'Товары')
    .replace(/{segment}/g, segment || 'B2C')
    .replace(/{businessDescription}/g, cleanDesc)
    .replace(/{basePlansSummary}/g, basePlansSummary);

  try {
    await sendProTalkMessageAsync(bot_chat_id, enhancePrompt, targetUid || 'ai_seller_user', 'ИИ-продавец (Тарифы)');
    const startTime = Date.now();
    let finalPackages: any[] | null = null;

    while (Date.now() - startTime < 75000) {
      await new Promise(resolve => setTimeout(resolve, 1800));
      const reply = await getProTalkLastReply(bot_chat_id, targetUid || 'ai_seller_user', enhancePrompt, 'ИИ-продавец (Тарифы)');
      if (reply?.message && !isProTalkNoise(reply.message)) {
        const parsed = extractTariffPackagesJson(reply.message) || extractClassificationJson(reply.message);
        if (parsed && Array.isArray(parsed.packages) && parsed.packages.length > 0) {
          finalPackages = parsed.packages;
          break;
        }
      }
    }

    if (finalPackages && finalPackages.length > 0) {
      return basePlans.map(bp => {
        const dbMatch = dbBasePrices.find(d => d.tariff === bp.package || d.tariff?.toLowerCase() === bp.package?.toLowerCase());
        const rawDbFeatures = dbMatch?.features ? splitFeat(dbMatch.features) : (Array.isArray(bp.features) ? bp.features : []);
        const match = finalPackages!.find((p: any) => p.package === bp.package || p.package?.toLowerCase() === bp.package?.toLowerCase());

        if (match) {
          const shortDesc = match.custom_description || match.short_description || bp.fullDescription;
          const aiBenefits = Array.isArray(match.key_benefits) && match.key_benefits.length > 0 ? match.key_benefits : [];
          const roi = match.roi_highlight || 'Ожидаемый рост конверсии на 15–25%, окупаемость 2–3 месяца.';
          const blueprintMd = match.full_blueprint_markdown || match.blueprint_markdown || `### Архитектурный стек и каналы\n\n- **ИИ-ядро:** Нейросетевая модель SAV AI ProTalk для «${cleanCompany}».\n\n### Финансовый результат\n\n- **Окупаемость:** ${roi}`;

          return {
            ...bp,
            name: match.custom_title || bp.name || `SAV AI Продавец ${bp.package}`,
            custom_title: match.custom_title || bp.name || `SAV AI Продавец ${bp.package}`,
            fullDescription: shortDesc,
            custom_description: shortDesc,
            features: rawDbFeatures.length > 0 ? rawDbFeatures : (aiBenefits.length > 0 ? aiBenefits : bp.features),
            baseFeatures: rawDbFeatures.length > 0 ? rawDbFeatures : bp.features,
            aiBenefits,
            key_benefits: aiBenefits,
            messengerOptions: bp.messengerOptions,
            duration: dbMatch?.duration || bp.duration,
            roiHighlight: roi,
            roi_highlight: roi,
            blueprintMarkdown: blueprintMd,
            full_blueprint_markdown: blueprintMd
          };
        }
        return {
          ...bp,
          custom_title: bp.name,
          custom_description: bp.fullDescription,
          features: rawDbFeatures.length > 0 ? rawDbFeatures : bp.features,
          baseFeatures: rawDbFeatures.length > 0 ? rawDbFeatures : bp.features,
          duration: dbMatch?.duration || bp.duration
        };
      });
    }
  } catch (err) {
    console.warn('[Enhance Tariffs Note]', err);
  }

  const tierFallbacks: Record<string, { title: string; desc: string; benefits: string[]; roi: string; blueprint: string }> = {
    'Лайт': {
      title: `${cleanCompany} Старт: базовый ИИ-консультант`,
      desc: `Базовый ИИ-продавец для первичной обработки обращений клиентов «${cleanCompany}». Система собирает ключевые параметры запроса и передает контакт администратору.`,
      benefits: ['Первичная консультация по услугам и товарам 24/7', 'Сбор контактных данных и базовых параметров заявки', 'Автоматическая передача лида в Telegram', 'Мгновенный ответ входящим клиентам без ожидания'],
      roi: 'Ожидаемый рост первичных обращений на 15–20%, окупаемость — 1–2 месяца.',
      blueprint: `### Архитектурный стек и каналы\n\n- **ИИ-ядро:** SAV AI Starter Model для «${cleanCompany}».\n- **Каналы связи:** 1 канал (Telegram-бот или веб-чат).`
    },
    'Эконом': {
      title: `${cleanCompany} Квалификатор: умная запись и отбор заявок`,
      desc: `Решение для «${cleanCompany}», позволяющее быстро распределять обращения и не терять клиентов в часы пик.`,
      benefits: ['Работа по заданному скрипту продаж', 'Расчет ориентировочной стоимости по калькулятору', 'Отправка презентации и КП клиенту', 'Сбор данных в таблицу и Telegram-уведомления'],
      roi: 'Ожидаемый рост конверсии из диалога в заявку на 20–25%, окупаемость — 2 месяца.',
      blueprint: `### Архитектурный стек и каналы\n\n- **ИИ-ядро:** SAV AI ProTalk для «${cleanCompany}».\n- **Каналы связи:** До 3 мессенджеров.`
    },
    'Стандарт': {
      title: `${cleanCompany} Продавец: омниканальная воронка продаж`,
      desc: `Полноценный автономный ИИ-продавец для «${cleanCompany}». Ведет сложные диалоги, отрабатывает возражения и передает сделки в CRM.`,
      benefits: ['Консультация по обширной базе знаний', 'Интерактивный расчет точной стоимости', 'Двусторонняя интеграция с CRM (AmoCRM, Bitrix24)', 'Автоматическое формирование договоров и счетов'],
      roi: 'Ожидаемый рост конверсии на 25–35%, окупаемость — 2–3 месяца.',
      blueprint: `### Архитектурный стек и каналы\n\n- **ИИ-ядро:** SAV AI ProTalk с контекстной памятью диалога.\n- **Интеграции:** Полная синхронизация с AmoCRM / Bitrix24.`
    },
    'Премиум': {
      title: `${cleanCompany} Эксперт: продвинутый отдел продаж`,
      desc: `Многофункциональный ИИ-ассистент для «${cleanCompany}» с несколькими базами знаний и многоэтапным автодожимом.`,
      benefits: ['Работа с несколькими продуктовыми линейками', 'Индивидуальный калькулятор стоимости и спецификаций', 'Многоступенчатая воронка прогрева', 'Расширенная аналитика диалогов'],
      roi: 'Ожидаемый рост выручки на 30–45%, окупаемость — 2–4 месяца.',
      blueprint: `### Архитектурный стек и каналы\n\n- **ИИ-ядро:** SAV AI Multi-Agent Core для «${cleanCompany}».`
    },
    'VIP': {
      title: `${cleanCompany} Архитектор: интеллектуальная экосистема`,
      desc: `Флагманский комплекс для «${cleanCompany}» с рассуждающими LLM моделями, API-интеграциями и персональным архитектором.`,
      benefits: ['Подключение передовых думающих моделей', 'Создание видеопрезентаций под клиента', 'Прямая интеграция по API с ERP и 1С', 'Выделенный системный архитектор'],
      roi: 'Максимальная автоматизация продаж (до 85%), окупаемость — 3–5 месяцев.',
      blueprint: `### Архитектурный стек и каналы\n\n- **ИИ-ядро:** Флагманский стек SAV AI с рассуждающими моделями.`
    }
  };

  return basePlans.map(bp => {
    const pkg = bp.package || 'Стандарт';
    const fallbackInfo = tierFallbacks[pkg] || tierFallbacks['Стандарт'];
    return {
      ...bp,
      name: bp.name && bp.name !== bp.package ? bp.name : fallbackInfo.title,
      custom_title: bp.name && bp.name !== bp.package ? bp.name : fallbackInfo.title,
      fullDescription: bp.fullDescription && bp.fullDescription.length > 30 ? bp.fullDescription : fallbackInfo.desc,
      custom_description: bp.fullDescription && bp.fullDescription.length > 30 ? bp.fullDescription : fallbackInfo.desc,
      features: fallbackInfo.benefits,
      baseFeatures: bp.features,
      aiBenefits: fallbackInfo.benefits,
      key_benefits: fallbackInfo.benefits,
      messengerOptions: bp.messengerOptions,
      duration: bp.duration,
      roiHighlight: fallbackInfo.roi,
      roi_highlight: fallbackInfo.roi,
      blueprintMarkdown: fallbackInfo.blueprint,
      full_blueprint_markdown: fallbackInfo.blueprint
    };
  });
}

export async function matchExpertsWithDBAndProTalk(
  businessDescription: string,
  userInfo?: any,
  userHistory?: any[]
): Promise<any[]> {
  try {
    const experts = await getAll<any>(
      "SELECT id, pseudonym, greeting, spheres, description, photo_url, cases, tools FROM sav_experts WHERE status = 'active' AND photo_url IS NOT NULL AND spheres IS NOT NULL AND id NOT LIKE 'exp_%' LIMIT 50"
    );
    if (!experts || experts.length === 0) return [];

    let promptTemplate = await getPromptByKeyAsync('protalk_expert_matching');
    if (!promptTemplate || !promptTemplate.includes('{expertsList}')) {
      promptTemplate = `Ты — ведущий координатор SAV AI. Подбери наиболее подходящего эксперта из базы данных.

Бизнес клиента:
{businessDescription}

Список доступных экспертов:
{expertsList}

История действий пользователя:
{userHistory}

Ответь СТРОГО в формате JSON:
{"matches":[{"id":"ID_эксперта","matchScore":95,"matchReason":"Обоснование..."}]}`;
    } else if (!promptTemplate.includes('{businessDescription}')) {
      promptTemplate = `Бизнес клиента:\n{businessDescription}\n\n` + promptTemplate;
    }

    const expertsSummary = experts.map((e: any) =>
      `ID: ${e.id} | Эксперт: ${e.greeting || ''}${e.pseudonym || ''} | Сферы: ${e.spheres || 'Все'} | Описание: ${e.description || 'Опыт во внедрении ИИ'}`
    ).join('\n');

    let historySummary = 'Пользователь новый, история действий пока отсутствует.';
    if (Array.isArray(userHistory) && userHistory.length > 0) {
      historySummary = userHistory.map((h: any) => `• ${h.action || h.page || ''} (${h.value || h.field || ''})`).join('\n');
    }

    const stripUrls = (str: string) => (str || '').replace(/https?:\/\/[^\s'")\]]+/gi, '').replace(/\b(?:www\.)[^\s'")\]]+/gi, '');
    const fullPrompt = stripUrls(
      promptTemplate
        .replace('{expertsList}', expertsSummary)
        .replace('{userHistory}', stripUrls(historySummary))
        .replace('{businessDescription}', stripUrls(businessDescription || 'Автоматизация бизнеса'))
    );

    const isErrorText = (txt: string) =>
      !!txt && (/API error:\s*Error code|Provider returned error|Error while downloading file|invalid_request_error|upstream status code|param['":\s]+url/i.test(txt));

    const cleanMatchReason = (r?: string) => (!r || typeof r !== 'string' || isErrorText(r)) ? '' : r.trim();

    const bot_chat_id = userInfo?.telegram_id ? `exp_match_${userInfo.telegram_id}_${Date.now()}` : `exp_match_${Date.now()}`;
    const sent = await sendProTalkMessageAsync(bot_chat_id, fullPrompt, userInfo?.telegram_id || 'expert_seeker', 'Подбор экспертов');

    let matches: any[] = [];
    if (sent) {
      const startTime = Date.now();
      while (Date.now() - startTime < 60000) {
        await new Promise(r => setTimeout(r, 1200));
        try {
          const reply = await getProTalkLastReply(bot_chat_id, userInfo?.telegram_id || 'expert_seeker', fullPrompt, 'Подбор экспертов');
          if (reply?.message && !isProTalkNoise(reply.message)) {
            const raw = reply.message.trim();
            if (isErrorText(raw)) continue;
            const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
            const startIdx = cleaned.indexOf('{');
            const endIdx = cleaned.lastIndexOf('}');
            if (startIdx !== -1 && endIdx > startIdx) {
              const jsonStr = cleaned.slice(startIdx, endIdx + 1);
              const parsed = JSON.parse(jsonStr);
              if (parsed?.error || isErrorText(jsonStr)) continue;
              if (Array.isArray(parsed?.matches) && parsed.matches.length > 0) {
                matches = parsed.matches.map((m: any) => ({ ...m, matchReason: cleanMatchReason(m.matchReason) }));
                break;
              } else if (parsed?.expertId || parsed?.id) {
                matches = [{ id: parsed.expertId || parsed.id, matchScore: Number(parsed.matchScore) || 96, matchReason: cleanMatchReason(parsed.matchReason || parsed.reason) || 'Высокая отраслевая релевантность' }];
                break;
              }
            }
          }
        } catch (_) {}
      }
    }

    if (matches.length > 0) {
      const expertMap = new Map(experts.map((e: any) => [String(e.id).trim(), e]));
      const mapped = matches
        .map((m: any) => {
          const mIdStr = String(m.id || '').trim();
          const baseExp = expertMap.get(mIdStr) || experts.find((e: any) =>
            (e.pseudonym && mIdStr && (mIdStr.toLowerCase().includes(String(e.pseudonym).toLowerCase()) || String(e.pseudonym).toLowerCase().includes(mIdStr.toLowerCase()))) ||
            (e.greeting && mIdStr && mIdStr.toLowerCase().includes(String(e.greeting).toLowerCase()))
          );
          if (!baseExp) return null;
          return { ...baseExp, matchScore: Number(m.matchScore) || 92, matchReason: cleanMatchReason(m.matchReason) || 'Высокая отраслевая релевантность вашему бизнесу' };
        })
        .filter(Boolean);

      if (mapped.length > 0) {
        mapped.sort((a: any, b: any) => (b.matchScore || 0) - (a.matchScore || 0));
        return mapped;
      }
    }

    const descLower = (businessDescription || '').toLowerCase();
    return experts.map((e: any) => {
      let score = 84;
      const spheresLower = (e.spheres || '').toLowerCase();
      const descExpLower = (e.description || '').toLowerCase();
      let matchedReason = '';

      if (/строит|ремонт|дом|недвижим/.test(descLower) && (spheresLower.includes('строительств') || descExpLower.includes('строит'))) {
        score += 13;
        matchedReason = 'Глубокая экспертиза в строительном секторе, расчете смет и автоматизации продаж объектов.';
      } else if (/торговл|магаз|товар|розниц|продаж/.test(descLower) && (spheresLower.includes('торговл') || descExpLower.includes('продаж') || spheresLower.includes('ecommerce'))) {
        score += 14;
        matchedReason = 'Специализация на омниканальных воронках, e-commerce и автоматизации клиентских заказов в ритейле.';
      } else if (/здоровь|клиник|врач|медицин/.test(descLower) && (spheresLower.includes('здоровь') || spheresLower.includes('медицин'))) {
        score += 13;
        matchedReason = 'Профильный опыт внедрения ИИ-агентов в медицинских центрах и интеграции с МИС.';
      } else if (/it|разработк|софт|технолог|тариф/.test(descLower) && (e.pseudonym === 'White' || spheresLower.includes('технолог') || descExpLower.includes('архитектор'))) {
        score += 14;
        matchedReason = 'Главный архитектор SAV AI, специализируется на ИИ-продавцах, автоматизации отделов продаж и автономных воронках.';
      }

      if (!matchedReason) {
        matchedReason = `Профильный опыт эксперта по направлению «${e.spheres || 'Комплексная автоматизация'}» оптимально подходит для задач вашего бизнеса.`;
      }
      return { ...e, matchScore: Math.min(score, 98), matchReason: matchedReason };
    }).sort((a: any, b: any) => b.matchScore - a.matchScore);
  } catch (err) {
    console.error('[Match Experts Error]', err);
    return [];
  }
}

export async function matchExpertWithProTalk(params: {
  companyName?: string;
  product?: string;
  department?: string;
  tzText?: string;
  userUid?: string;
}): Promise<{ expertId: string; expertName: string; matchScore: number; matchReason: string }> {
  const dept = params.department || 'Отдел продаж';
  const company = params.companyName || 'Бизнес клиента';
  const prod = params.product || 'Услуги и товары';
  const tz = params.tzText || '';

  let rawExperts: any[] = [];
  try {
    rawExperts = await getAll("SELECT id, greeting, pseudonym, spheres, tools, description, cases FROM sav_experts ORDER BY id ASC");
  } catch (_) {
    try {
      rawExperts = await getAll("SELECT id, greeting, pseudonym, spheres, tools, description, cases FROM sav_experts");
    } catch (_) {
      rawExperts = [];
    }
  }

  const experts = (rawExperts && rawExperts.length > 0 ? rawExperts : [
    { id: '6894f5b1-9a96-4cc0-93d7-9383ff5e924a', greeting: 'Mr.', pseudonym: 'Poison', spheres: 'Военная промышленность, производство, звуковые студии', tools: 'ProTalk, ChatGPT, CRM' },
    { id: '7d0c35c2-a05c-4b83-bf63-8f1cb8d9db37', greeting: 'Mrs.', pseudonym: 'Black', spheres: 'Офлайн образование, Логистика, Недвижимость, B2B', tools: 'AMO CRM, Битрикс 24, ProTalk' },
    { id: 'b25a1d0a-25a7-4911-bffa-9ffdd32e571c', greeting: 'Mr.', pseudonym: 'Copper', spheres: 'Разработка сайтов, интернет-магазины, автосалоны, B2B', tools: 'Python, ProTalk, Webhook, API' },
    { id: 'c34b1d0a-25a7-4911-bffa-9ffdd32e571d', greeting: 'Ms.', pseudonym: 'Violet', spheres: 'Отдел продаж, сервис, клиентская поддержка, CRM', tools: 'ProTalk, ChatGPT, Claude, CRM' }
  ]).map((e: any) => {
    const greeting = (e.greeting || '').trim();
    const pseudonym = (e.pseudonym || '').trim();
    const fullPseudonym = greeting ? `${greeting}${greeting.endsWith('.') ? '' : '.'}${pseudonym}` : pseudonym;
    return { ...e, fullPseudonym: fullPseudonym || 'Эксперт SAV AI', name: fullPseudonym || pseudonym };
  });

  const expertsListText = experts.map((e: any) =>
    `ID: ${e.id} | Полный псевдоним: ${e.fullPseudonym} | Сферы: ${e.spheres || ''} | Кейсы: ${e.cases || ''} | Инструменты: ${e.tools || ''}`
  ).join('\n');

  const bot_chat_id = params.userUid && /^\d+$/.test(String(params.userUid).trim())
    ? String(params.userUid).trim()
    : generateNumericUID();

  let promptTemplate = await getPromptByKeyAsync('protalk_calculator_expert_match');
  if (!promptTemplate || !promptTemplate.includes('{expertsList}')) {
    promptTemplate = `Ты — ведущий HR и тимлид платформы SAV AI. Подбери идеального эксперта-куратора для проекта ИИ-приложения (подразделение {department} компании "{companyName}", продукт: "{product}").

Список доступных экспертов:
{expertsList}

Верни строго JSON:
{"expertId":"id","expertName":"Полный псевдоним","matchScore":97,"matchReason":"Обоснование..."}`;
  }

  const fullPrompt = promptTemplate
    .replace(/{companyName}/g, company)
    .replace(/{product}/g, prod)
    .replace(/{department}/g, dept)
    .replace(/{tzText}/g, tz.slice(0, 300))
    .replace(/{expertsList}/g, expertsListText);

  let replyText = '';
  try {
    const sent = await sendProTalkMessageAsync(bot_chat_id, fullPrompt, params.userUid || 'calculator_user', 'Подбор экспертов');
    if (sent) {
      const startTime = Date.now();
      while (Date.now() - startTime < 60000) {
        await new Promise(r => setTimeout(r, 1500));
        const lastReply = await getProTalkLastReply(bot_chat_id, params.userUid || 'calculator_user', fullPrompt, 'Подбор экспертов');
        if (lastReply?.message && !isProTalkNoise(lastReply.message)) {
          replyText = lastReply.message.trim();
          if (replyText.includes('{') && replyText.includes('}')) break;
        }
      }
    }
  } catch (_) {}

  try {
    const jsonStr = replyText.replace(/```json/gi, '').replace(/```/g, '').trim();
    const startIdx = jsonStr.indexOf('{');
    const endIdx = jsonStr.lastIndexOf('}');
    if (startIdx !== -1 && endIdx > startIdx) {
      const parsed = JSON.parse(jsonStr.substring(startIdx, endIdx + 1));
      if (parsed.expertId || parsed.expertName) {
        const matched = experts.find((e: any) =>
          String(e.id) === String(parsed.expertId) ||
          e.fullPseudonym.toLowerCase() === String(parsed.expertName || '').toLowerCase() ||
          e.pseudonym.toLowerCase() === String(parsed.expertName || '').toLowerCase()
        ) || experts[0];

        const fullPseudonym = matched.fullPseudonym || parsed.expertName || 'Ms.Violet';
        return {
          expertId: matched.id,
          expertName: fullPseudonym,
          matchScore: Number(parsed.matchScore) || 97,
          matchReason: parsed.matchReason || `Критерии: ${fullPseudonym} наиболее подходит для проекта компании «${company}» по автоматизации подразделения «${dept}».`
        };
      }
    }
  } catch (_) {}

  let selected = experts.find((e: any) => e.pseudonym?.toLowerCase().includes('violet')) || experts[0];
  const deptLower = dept.toLowerCase();
  if (/продаж|клиент|call|сервис/.test(deptLower)) {
    selected = experts.find((e: any) => e.pseudonym?.toLowerCase().includes('violet') || String(e.spheres || '').toLowerCase().includes('продаж')) || selected;
  } else if (/разработк|it|сайт/.test(deptLower)) {
    selected = experts.find((e: any) => e.pseudonym?.toLowerCase().includes('copper') || String(e.spheres || '').toLowerCase().includes('разработк')) || selected;
  } else if (/маркетинг|реклам|smm/.test(deptLower)) {
    selected = experts.find((e: any) => e.pseudonym?.toLowerCase().includes('black') || String(e.spheres || '').toLowerCase().includes('маркетинг')) || selected;
  } else if (/производств|военн/.test(deptLower)) {
    selected = experts.find((e: any) => e.pseudonym?.toLowerCase().includes('poison') || String(e.spheres || '').toLowerCase().includes('производств')) || selected;
  }

  const finalName = selected.fullPseudonym || 'Ms.Violet';
  const finalReason = `Критерии: ${finalName} наиболее подходит для проекта компании «${company}» по автоматизации подразделения «${dept}», обладая подтвержденными кейсами и опытом интеграции.`;

  try {
    const tokensOut = Math.ceil(finalReason.length / 4);
    await runSql(
      `UPDATE protalk_logs SET bot_reply = ?, tokens_out_source = ?, tokens_total = tokens_in_source + ?, tokens_user = tokens_in_source + ? WHERE channel_id = ? AND bot_reply LIKE '%Ожидание ответа%'`,
      [JSON.stringify({ expertId: selected.id, expertName: finalName, matchScore: 97, matchReason: finalReason }), tokensOut, tokensOut, tokensOut, bot_chat_id]
    );
  } catch (_) {}

  return { expertId: selected.id, expertName: finalName, matchScore: 97, matchReason: finalReason };
}
