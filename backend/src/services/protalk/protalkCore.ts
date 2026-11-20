import { getAll, getOne, runSql } from '../../db/database';
import { getBotConfigAsync, sendTelegramMessage } from '../telegram';
import { generateCalculatorAppImageWithProTalk } from '../calculator/calculatorImageService';
import {
  DEFAULT_PROTALK_FUNCTION_ID,
  DEFAULT_PROTALK_FUNCTIONS_BASE_ID,
  DEFAULT_PROTALK_LOG_URL,
  PROXY_TASKS_URL,
  extractImageUrlFromText,
  generateNumericUID,
  getProTalkConfig,
  getProTalkConfigAsync,
  isValidImageUrlCandidate
} from './protalkConfig';

export { generateCalculatorAppImageWithProTalk } from '../calculator/calculatorImageService';

function hasRasterImageMagicBytes(buf: Buffer): boolean {
  if (!buf || buf.length < 16) return false;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return true;
  return false;
}

export async function mirrorRemoteImageToStorage(url: string, filename?: string, description?: string): Promise<string> {
  if (!url || !isValidImageUrlCandidate(url)) return '';

  const { normalizeFileUrl, saveBufferToGallery } = await import('../galleryStorageService');
  const cleanUrl = normalizeFileUrl(url);
  if (!isValidImageUrlCandidate(cleanUrl)) return '';

  try {
    const cleanFilename = filename || `img_${Date.now()}_${Math.random().toString(36).substring(2, 6)}.png`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    const res = await fetch(cleanUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) return cleanUrl;

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 500 || !hasRasterImageMagicBytes(buffer)) {
      console.warn(`[Image Mirror Warning] Non-image response (${contentType || 'unknown'}, ${buffer.length} bytes) for ${cleanUrl}`);
      return '';
    }

    const saved = await saveBufferToGallery({
      buffer,
      filename: cleanFilename,
      mimeType: contentType.startsWith('image/') ? contentType : 'image/png',
      folderId: 4,
      description: description || `ИИ-визуализация SAV AI`
    });

    return saved.directCloudUrl || saved.galleryUrl || cleanUrl;
  } catch (err) {
    console.warn('[Image Mirror Overall Warning]', err);
    return cleanUrl;
  }
}

export async function sendProTalkMessageAsync(
  bot_chat_id: string,
  message: string,
  user_social_id?: string,
  channel_name?: string
): Promise<any> {
  const config = await getProTalkConfigAsync();
  const url = `${config.gateway_url.replace(/\/+$/, '')}/api/v1.0/send_message_async`;

  const payload = {
    bot_id: config.bot_id,
    bot_token: config.bot_token,
    bot_chat_id,
    chat_id: bot_chat_id,
    Chat_id: bot_chat_id,
    channel_id: bot_chat_id,
    message
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const promptLen = (message || '').length;
  const tokensIn = Math.ceil(promptLen / 4) + 120;
  const logUrl = config.log_url || DEFAULT_PROTALK_LOG_URL;
  const finalChannelName = channel_name || 'SAV AI App';

  if (!response.ok) {
    const errText = await response.text();
    try {
      await runSql(
        `INSERT INTO protalk_logs (
          channel_id, user_social_id, user_message, bot_reply, channel_name, bot_id, llm, api_key,
          tokens_total, tokens_in_source, tokens_out_source, tokens_user, rub, function_error,
          log_url, log_chat_id, server_name
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          bot_chat_id,
          user_social_id || 'web_guest',
          message.substring(0, 2000),
          null,
          finalChannelName,
          String(config.bot_id || '72220'),
          'ProTalk LLM',
          '••••••••',
          tokensIn,
          tokensIn,
          0,
          tokensIn,
          0,
          `HTTP ${response.status}: ${errText}`,
          logUrl,
          bot_chat_id,
          'api.pro-talk.ru'
        ]
      );
    } catch (_) {}

    throw new Error(`ProTalk send_message_async HTTP ${response.status}: ${errText}`);
  }

  const jsonResult = await response.json();

  try {
    const rubEst = Math.round(((tokensIn * 300.0) / 10000000.0) * 1000000) / 1000000;
    await runSql(
      `INSERT INTO protalk_logs (
        channel_id, user_social_id, user_message, bot_reply, channel_name, bot_id, llm, api_key,
        tokens_total, tokens_in_source, tokens_out_source, tokens_user, rub,
        log_url, log_chat_id, server_name
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bot_chat_id,
        user_social_id || 'web_client',
        message.substring(0, 2000),
        'Ожидание ответа от нейросети ProTalk...',
        finalChannelName,
        String(config.bot_id || '72220'),
        'ProTalk LLM',
        '••••••••',
        tokensIn,
        tokensIn,
        0,
        tokensIn,
        rubEst,
        logUrl,
        bot_chat_id,
        'api.pro-talk.ru'
      ]
    );
  } catch (_) {}

  return jsonResult;
}

export async function getProTalkLastReply(
  bot_chat_id: string,
  user_social_id?: string,
  user_message?: string,
  channel_name?: string
): Promise<{ message?: string; [key: string]: any }> {
  const config = await getProTalkConfigAsync();
  const url = `${config.gateway_url.replace(/\/+$/, '')}/api/v1.0/get_last_reply`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bot_id: config.bot_id,
      bot_token: config.bot_token,
      bot_chat_id,
      chat_id: bot_chat_id,
      Chat_id: bot_chat_id
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`ProTalk get_last_reply HTTP ${response.status}: ${errText}`);
  }

  const result = await response.json();
  const logUrl = config.log_url || DEFAULT_PROTALK_LOG_URL;
  const finalChannelName = channel_name || 'SAV AI App';

  if (result && result.message) {
    const promptLen = (user_message || '').length;
    const replyLen = result.message.length;
    const tokensIn = Math.ceil(promptLen / 4) + 120;
    const tokensOut = Math.ceil(replyLen / 4);
    const tokensTotal = tokensIn + tokensOut;
    const rub = Math.round(((tokensTotal * 300.0) / 10000000.0) * 1000000) / 1000000;

    try {
      const pending = await getOne<{ id: number }>(
        `SELECT id FROM protalk_logs WHERE channel_id = ? AND (bot_reply LIKE '%Ожидание ответа%' OR bot_reply IS NULL) ORDER BY id DESC LIMIT 1`,
        [bot_chat_id]
      );

      if (pending?.id) {
        await runSql(
          `UPDATE protalk_logs
           SET bot_reply = ?, tokens_out_source = ?, tokens_total = tokens_in_source + ?, tokens_user = tokens_in_source + ?, rub = ?,
               log_url = COALESCE(log_url, ?), log_chat_id = COALESCE(log_chat_id, ?), channel_name = COALESCE(?, channel_name)
           WHERE id = ?`,
          [result.message, tokensOut, tokensOut, tokensOut, rub, logUrl, bot_chat_id, finalChannelName, pending.id]
        );
      } else {
        await runSql(
          `INSERT INTO protalk_logs (
            channel_id, user_social_id, user_message, bot_reply, channel_name, bot_id, llm, api_key,
            tokens_total, tokens_in_source, tokens_out_source, tokens_user, rub,
            log_url, log_chat_id, server_name
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            bot_chat_id,
            user_social_id || 'web_user',
            (user_message || 'Запрос в чат ProTalk').substring(0, 2000),
            result.message,
            finalChannelName,
            String(config.bot_id || '72220'),
            'ProTalk LLM',
            '••••••••',
            tokensTotal,
            tokensIn,
            tokensOut,
            tokensTotal,
            rub,
            logUrl,
            bot_chat_id,
            'api.pro-talk.ru'
          ]
        );
      }
    } catch (_) {}
  }

  return result;
}

function cleanDescriptionForImagePrompt(businessDescription: string): string {
  let cleanDescription = (businessDescription || '').trim();
  if (cleanDescription.includes('Задачи и ТЗ:') || cleanDescription.includes('### 1.') || cleanDescription.includes('Автономное ИИ-приложение на React + BD ProTalk (PostgreSQL)')) {
    const deptMatch = cleanDescription.match(/подразделения\s*[«"']([^»"']+)["'»]/i);
    const empMatch = cleanDescription.match(/(\d+)\s*сотрудник/i);
    const prodMatch = cleanDescription.match(/продукт:\s*([^\.\n]+)/i);

    const dept = deptMatch ? deptMatch[1] : 'Отдел продаж';
    const emp = empMatch ? empMatch[1] : '3';
    let prod = prodMatch ? prodMatch[1].trim().replace(/^["']|["']$/g, '') : '';
    if (prod.includes('Задачи и ТЗ')) prod = prod.split('Задачи и ТЗ')[0].trim();
    if (prod.includes('###')) prod = prod.split('###')[0].trim();
    prod = prod.replace(/[.,;]+$/, '').trim();

    cleanDescription = `для роботизации подразделения «${dept}» (${emp} сотрудников), продукт: "${prod || 'Аренда обученных руководителей отделов продаж с наставничеством, отчётностью и контролем KPI'}"`;
  }
  return cleanDescription;
}

function applyImageTemplateMacros(template: string, cleanCompany: string, cleanDescription: string, mode: 'seller' | 'app'): string {
  let prompt = template;
  if (mode === 'seller') {
    const businessTopic = cleanDescription || 'автономные продажи и консультирование клиентов';
    prompt = prompt.replace(/(\(тут информация о бизнесе из поля\)|\{\{business_description\}\}|\{business_description\}|\(тут описание бизнеса\))/g, businessTopic);

    if (cleanCompany) {
      prompt = prompt
        .replace(/["']?\(тут название компании\)["']?/g, `"${cleanCompany}"`)
        .replace(/«\(тут название компании\)»/g, `"${cleanCompany}"`)
        .replace(/\{\{company_name\}\}|\{company_name\}/g, cleanCompany);
    } else {
      prompt = prompt
        .replace(/и четкую надпись ["']?(\(тут название компании\)|\{\{company_name\}\}|\{company_name\})["']? как вывеска по центру на заднем плане[.,]?/g, '')
        .replace(/и надпись ["']?(\(тут название компании\)|\{\{company_name\}\}|\{company_name\})["']? как вывеска по центру на заднем плане[.,]?/g, '')
        .replace(/["']?\(тут название компании\)["']?/g, '')
        .replace(/\{\{company_name\}\}|\{company_name\}/g, '');
    }
    return prompt.replace(/\s+/g, ' ').trim();
  }

  if (cleanCompany) {
    prompt = prompt
      .replace(/\{\{company_name\}\}|\{company_name\}|\(тут название компании\)/g, cleanCompany)
      .replace(/\{\{business_description\}\}|\{business_description\}|\(тут описание бизнеса\)|\(тут информация о бизнесе из поля\)/g, cleanDescription);
  } else {
    prompt = prompt
      .replace(/для бизнеса ["']?(\{\{company_name\}\}|\{company_name\}|\(тут название компании\))["']?/g, 'для бизнеса')
      .replace(/и надпись ["']?(\{\{company_name\}\}|\{company_name\}|\(тут название компании\))["']? как вывеска по центру на заднем плане[.,]?/g, '')
      .replace(/и четкую надпись ["']?(\{\{company_name\}\}|\{company_name\}|\(тут название компании\))["']? как вывеска по центру на заднем плане[.,]?/g, '')
      .replace(/вывеска с названием компании ["']?(\{\{company_name\}\}|\{company_name\}|\(тут название компании\))["']?[.,]?/g, 'вывеска')
      .replace(/\{\{company_name\}\}|\{company_name\}|\(тут название компании\)/g, '')
      .replace(/\{\{business_description\}\}|\{business_description\}|\(тут описание бизнеса\)|\(тут информация о бизнесе из поля\)/g, cleanDescription);
  }
  return prompt.replace(/\s+/g, ' ').trim();
}

const DEFAULT_SELLER_IMAGE_TEMPLATE =
  'Нарисуй высокодетализированную фотографию, снятую на профессиональную камеру, с сюжетом с продавцом-роботом и семейную пару покупателей, сюжет и окружение реалистичны для бизнеса по теме (тут информация о бизнесе из поля) в стиле steampunk и четкую надпись "(тут название компании)" как вывеска по центру на заднем плане. Стиль стимпанк с фотореализмом. Робот имеет изысканные золотые и белые цвета в металле, латунные шестерни. Окружение в золотых, сепия и металлических стимпанк тонах. Освещение — золотой час с объемным мягким светом. Негативный промпт: инфографика, диаграммы, посторонний текст, водяные знаки, схемы, стрелки, размытие, деформации. Разрешение 1280x720, соотношение сторон 16:9.';

const DEFAULT_APP_IMAGE_TEMPLATE =
  'Создай высокодетализированный презентационный концепт-арт и макет цифрового интерфейса автономной ИИ-системы для бизнеса с названием компании «{{company_name}}» {{business_description}}. На едином горизонтальном кадре формата 16:9 представлен эстетичный коллаж экранов системы одновременно в мобильном виде и в виде десктопной ПК-версии. Минимум текста и текстовых блоков - лучше исключить текстовые поля на иконки приложения, только название приложения по названию компании. Премиальный технологичный дизайн в стиле Liquid Glass, золотые и глубокие темные стеклянные полупрозрачные панели, неоновые акценты, кристально чистая визуализация интерфейса UI/UX. Стимпанк стиль и робот на фоне приложения в стимпанк гоглах сюжетно по теме работы подразделения.';

export async function getBusinessImagePromptAsync(
  companyName: string,
  businessDescription: string,
  mode: 'seller' | 'app' = 'seller'
): Promise<string> {
  const cleanCompany = (companyName || '').trim();
  const cleanDescription = cleanDescriptionForImagePrompt(businessDescription);

  const keys = mode === 'seller'
    ? "'protalk_seller_image', 'ai_seller_image'"
    : "'protalk_app_image', 'protalk_calculator_image_gen', 'protalk_business_image', 'protalk_image_generator'";

  let template = '';
  try {
    const aiRow = await getOne<{ system_prompt?: string }>(`SELECT system_prompt FROM ai_prompts WHERE prompt_key IN (${keys}) AND is_active = 1 LIMIT 1`);
    if (aiRow?.system_prompt) template = aiRow.system_prompt;
    else {
      const ptRow = await getOne<{ system_prompt?: string }>(`SELECT system_prompt FROM protalk_prompts WHERE prompt_key IN (${keys}) AND is_active = 1 LIMIT 1`);
      if (ptRow?.system_prompt) template = ptRow.system_prompt;
    }
  } catch (_) {}

  if (!template) {
    template = mode === 'seller' ? DEFAULT_SELLER_IMAGE_TEMPLATE : DEFAULT_APP_IMAGE_TEMPLATE;
  }
  return applyImageTemplateMacros(template, cleanCompany, cleanDescription, mode);
}

export function getBusinessImagePrompt(
  companyName: string,
  businessDescription: string,
  mode: 'seller' | 'app' = 'seller'
): string {
  const cleanCompany = (companyName || '').trim();
  const cleanDescription = cleanDescriptionForImagePrompt(businessDescription);
  const template = mode === 'seller' ? DEFAULT_SELLER_IMAGE_TEMPLATE : DEFAULT_APP_IMAGE_TEMPLATE;
  return applyImageTemplateMacros(template, cleanCompany, cleanDescription, mode);
}

export function generateTaskId(functionId: number = 621): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let randomStr = '';
  for (let i = 0; i < 9; i++) {
    randomStr += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `f${functionId}_task_${randomStr}`;
}

export async function runFunctionApiLong(
  functionId: number,
  botId: number,
  botToken: string,
  args: { prompt: string; log_url?: string; log_chat_id?: string; aspect_ratio?: string; output_format?: string; [key: string]: any },
  host: string = 'api.pro-talk.ru',
  timeoutSeconds: number = 60,
  functionsBaseId: string = 'appkq3HrzrxYxoAV8',
  proxyTasksUrl: string = PROXY_TASKS_URL
): Promise<{ success: boolean; url?: string; result?: any; error?: string; task_id: string }> {
  const taskId = generateTaskId(functionId);
  const start = Date.now();
  const timeoutMs = timeoutSeconds * 1000;
  const cleanHost = host.replace(/^https?:\/\//, '').replace(/\/+$/, '');

  try {
    const proxyPayload = {
      bot_id: botId,
      bot_token: botToken,
      task_type: 'api_call',
      repeat: 'Once',
      trigger_id: String(Date.now()),
      parameters: {
        api_url: `https://${cleanHost}/api/v1.0/run_function`,
        method: 'POST',
        payload: {
          function_id: functionId,
          functions_base_id: functionsBaseId,
          bot_id: botId,
          bot_token: botToken,
          arguments: {
            task_id: taskId,
            image_size: { width: 1280, height: 720 },
            aspect_ratio: '16:9',
            width: 1280,
            height: 720,
            size: '1280x720',
            output_format: 'jpeg',
            ...args
          }
        }
      }
    };

    await fetch(proxyTasksUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(proxyPayload)
    });

    const pollIntervalMs = 4000;
    while (Date.now() - start < timeoutMs) {
      await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
      try {
        const pollRes = await fetch(`https://${cleanHost}/api/v1.0/get_function_result`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ task_id: taskId, bot_id: botId, bot_token: botToken, dialogs_api_host: cleanHost })
        });
        if (pollRes.ok) {
          const resText = await pollRes.text();
          let data: any = null;
          try { data = JSON.parse(resText); } catch (_) {}

          if (data && (data.status === 'done' || data.state === 'done' || data.success === true)) {
            const url = extractImageUrlFromText(data) || extractImageUrlFromText(resText);
            return { success: true, url: url || undefined, result: data, task_id: taskId };
          }
          if (data && (data.status === 'error' || data.state === 'error')) {
            return { success: false, error: data.error || 'Task error', task_id: taskId };
          }
          const earlyUrl = extractImageUrlFromText(data) || extractImageUrlFromText(resText);
          if (earlyUrl) return { success: true, url: earlyUrl, result: data, task_id: taskId };
        }
      } catch (_) {}
    }

    return { success: false, error: 'timeout', task_id: taskId };
  } catch (err: any) {
    return { success: false, error: err.message || String(err), task_id: taskId };
  }
}

export async function runFunctionGet(
  functionId: number,
  botId: number,
  botToken: string,
  prompt: string,
  logUrl?: string,
  logChatId?: string,
  host: string = 'api.pro-talk.ru'
): Promise<string | null> {
  const cleanHost = host.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const url = new URL(`https://${cleanHost}/api/v1.0/run_function_get`);
  url.searchParams.set('function_id', String(functionId));
  url.searchParams.set('bot_id', String(botId));
  url.searchParams.set('bot_token', botToken);
  url.searchParams.set('prompt', prompt);
  url.searchParams.set('output', 'url');
  url.searchParams.set('image_size', 'landscape_16_9');
  url.searchParams.set('aspect_ratio', '16:9');
  url.searchParams.set('width', '1280');
  url.searchParams.set('height', '720');
  url.searchParams.set('size', '1280x720');
  if (logUrl) url.searchParams.set('log_url', logUrl);
  if (logChatId) url.searchParams.set('log_chat_id', String(logChatId));

  try {
    const res = await fetch(url.toString(), { method: 'GET', headers: { Accept: 'application/json, text/plain, */*' } });
    const resText = await res.text();
    let data: any = null;
    try { data = JSON.parse(resText); } catch (_) {}
    return extractImageUrlFromText(data) || extractImageUrlFromText(resText) || null;
  } catch (err) {
    console.error('[ProTalk Function GET] Error:', err);
    return null;
  }
}

export async function runProTalkImageFunction(
  promptText: string,
  functionId: number = 621,
  functionsBaseId: string = 'appkq3HrzrxYxoAV8',
  logUrl?: string,
  logChatId?: string
): Promise<string | null> {
  const config = await getProTalkConfigAsync();
  const url = `${config.gateway_url.replace(/\/+$/, '')}/api/v1.0/run_function`;
  const resolvedLogUrl = logUrl || config.log_url || DEFAULT_PROTALK_LOG_URL;
  const resolvedLogChatId = logChatId || generateNumericUID();

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        function_id: functionId,
        functions_base_id: functionsBaseId,
        bot_id: config.bot_id,
        bot_token: config.bot_token,
        arguments: {
          prompt: promptText,
          image_size: { width: 1280, height: 720 },
          aspect_ratio: '16:9',
          width: 1280,
          height: 720,
          size: '1280x720',
          output_format: 'jpeg',
          log_url: resolvedLogUrl,
          log_chat_id: resolvedLogChatId
        }
      })
    });

    const responseText = await res.text();
    let data: any = null;
    try { data = JSON.parse(responseText); } catch (_) {}

    if (data?.result?.images?.[0]?.url) return data.result.images[0].url;
    return (data && extractImageUrlFromText(data)) || extractImageUrlFromText(responseText) || null;
  } catch (err) {
    console.error('[ProTalk Direct Function] Error executing run_function:', err);
    return null;
  }
}

export async function logProTalkImageResult(params: {
  imagePrompt: string;
  imgUrl: string | null;
  botChatId: string;
  logUrl?: string;
  logChatId?: string;
  taskId?: string;
  functionError?: string;
}): Promise<void> {
  const config = getProTalkConfig();
  const isSuccess = !!params.imgUrl;
  const tokensIn = Math.ceil((params.imagePrompt || '').length / 4) + 120;
  const tokensTotal = isSuccess ? 33333 : 0;

  try {
    await runSql(
      `INSERT INTO protalk_logs (
        bot_id, user_message, bot_reply, channel_id, channel_name,
        user_social_id, llm, api_key, tokens_total, tokens_in_source,
        tokens_out_source, tokens_user, rub, function_call_params,
        function_error, log_url, log_chat_id, task_id, server_name
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(config.bot_id || '72220'),
        params.imagePrompt,
        params.imgUrl || null,
        params.botChatId || params.logChatId || 'image_gen',
        'Генерация изображения (ф. 621)',
        'web_client',
        'ProTalk Function 621',
        '••••••••',
        tokensTotal,
        tokensIn,
        tokensTotal,
        tokensTotal,
        isSuccess ? 1.0 : 0.0,
        JSON.stringify({ function_id: 621, prompt: params.imagePrompt, aspect_ratio: '16:9', size: '1280x720' }),
        params.functionError || null,
        params.logUrl || config.log_url || DEFAULT_PROTALK_LOG_URL,
        params.logChatId || params.botChatId || null,
        params.taskId || null,
        'api.pro-talk.ru'
      ]
    );
  } catch (logErr) {
    console.warn('[ProTalk Log Image Result Error]', logErr);
  }
}

export async function generateSteampunkBusinessImageWithProTalk(
  companyName: string,
  businessDescription: string,
  timeoutMs: number = 60000,
  chatUid?: string,
  mode: 'seller' | 'app' = 'seller'
): Promise<string | null> {
  const cleanCompany = (companyName || '').trim();
  const cleanDescription = (businessDescription || '').trim() || 'Инновационный бизнес';

  if (mode === 'app') {
    return generateCalculatorAppImageWithProTalk(cleanCompany, cleanDescription, timeoutMs, chatUid);
  }

  const imagePrompt = await getBusinessImagePromptAsync(cleanCompany, cleanDescription, 'seller');
  return generateDirectImageWithProTalk(imagePrompt, timeoutMs, chatUid, cleanCompany || 'AI Seller');
}

export async function generateDirectImageWithProTalk(
  imagePrompt: string,
  timeoutMs: number = 60000,
  chatUid?: string,
  _label: string = 'SAV AI'
): Promise<string | null> {
  const config = await getProTalkConfigAsync();
  const logChatId = chatUid && /^\d{11}$/.test(String(chatUid)) ? String(chatUid) : (chatUid ? String(chatUid) : generateNumericUID());
  const logUrl = config.log_url || DEFAULT_PROTALK_LOG_URL;
  const functionId = config.function_id || DEFAULT_PROTALK_FUNCTION_ID;
  const functionsBaseId = config.functions_base_id || DEFAULT_PROTALK_FUNCTIONS_BASE_ID;
  const proxyTasksUrl = config.proxy_tasks_url || PROXY_TASKS_URL;

  const safeSlugLabel = (_label || 'SAV_AI').replace(/[^a-zA-Zа-яА-Я0-9]/g, '_').slice(0, 24);
  const finalizeImage = async (rawUrl: string, taskId?: string): Promise<string | null> => {
    const mirrored = await mirrorRemoteImageToStorage(
      rawUrl,
      `ai_seller_${Date.now()}_${safeSlugLabel}.png`,
      `ИИ-продавец: ${_label || 'SAV AI'}`
    );
    const valid = mirrored && isValidImageUrlCandidate(mirrored) ? mirrored : null;
    await logProTalkImageResult({ imagePrompt, imgUrl: valid, botChatId: logChatId, logUrl, logChatId, taskId });
    return valid;
  };

  try {
    const getResult = await runFunctionGet(functionId, config.bot_id, config.bot_token, imagePrompt, logUrl, logChatId, config.gateway_url);
    if (getResult) {
      const fin = await finalizeImage(getResult);
      if (fin) return fin;
    }
  } catch (_) {}

  try {
    const [directUrl, longResult] = await Promise.all([
      runProTalkImageFunction(imagePrompt, functionId, functionsBaseId, logUrl, logChatId).catch(() => null),
      runFunctionApiLong(
        functionId,
        config.bot_id,
        config.bot_token,
        { prompt: imagePrompt, image_size: { width: 1280, height: 720 }, aspect_ratio: '16:9', width: 1280, height: 720, size: '1280x720', output_format: 'jpeg', log_url: logUrl, log_chat_id: logChatId },
        config.gateway_url,
        Math.min(Math.floor(timeoutMs / 1000), 50),
        functionsBaseId,
        proxyTasksUrl
      ).catch(() => ({ success: false as const, url: undefined, task_id: '' }))
    ]);

    if (directUrl) {
      const fin = await finalizeImage(directUrl);
      if (fin) return fin;
    }
    if (longResult?.success && longResult.url) {
      const fin = await finalizeImage(longResult.url, longResult.task_id);
      if (fin) return fin;
    }
  } catch (_) {}

  const bot_chat_id = logChatId;
  try {
    await sendProTalkMessageAsync(bot_chat_id, imagePrompt);
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      try {
        const reply = await getProTalkLastReply(bot_chat_id, 'web_client', imagePrompt);
        if (reply) {
          const imgUrl = extractImageUrlFromText(reply.message || '') || extractImageUrlFromText(JSON.stringify(reply));
          if (imgUrl) {
            const fin = await finalizeImage(imgUrl);
            if (fin) return fin;
          }
        }

        const logRows = await getAll<any>("SELECT bot_reply, user_message, function_error FROM protalk_logs WHERE channel_id = ? ORDER BY id DESC LIMIT 10", [bot_chat_id]);
        for (const r of logRows) {
          const fromLog = extractImageUrlFromText(r.bot_reply) || extractImageUrlFromText(r.user_message) || extractImageUrlFromText(r.function_error);
          if (fromLog) {
            const fin = await finalizeImage(fromLog);
            if (fin) return fin;
          }
        }

        const recentGlobalLogs = await getAll<any>(`
          SELECT bot_reply, user_message, function_error
          FROM protalk_logs
          WHERE (bot_reply LIKE '%sample_url%' OR bot_reply LIKE '%fal.media%' OR bot_reply LIKE '%amazonaws.com/images/%' OR function_error LIKE '%sample_url%' OR user_message LIKE '%sample_url%')
            AND created_at >= NOW() - INTERVAL '3 minutes'
          ORDER BY id DESC LIMIT 5
        `);
        for (const r of recentGlobalLogs) {
          const fromGlobal = extractImageUrlFromText(r.bot_reply) || extractImageUrlFromText(r.user_message) || extractImageUrlFromText(r.function_error);
          if (fromGlobal) {
            const fin = await finalizeImage(fromGlobal);
            if (fin) return fin;
          }
        }
      } catch (_) {}
    }
  } catch (err) {
    console.error('[ProTalk Image] Error during generation request:', err);
  }

  await logProTalkImageResult({ imagePrompt, imgUrl: null, botChatId: logChatId, logUrl, logChatId, functionError: 'Timeout or image generation failure' });
  return null;
}

export async function sendTelegramAdminNotification(messageText: string): Promise<boolean> {
  try {
    const { botToken, adminChatId } = await getBotConfigAsync();
    return await sendTelegramMessage(botToken, adminChatId, messageText);
  } catch (e) {
    console.warn('Failed to send Telegram admin notification:', e);
    return false;
  }
}
