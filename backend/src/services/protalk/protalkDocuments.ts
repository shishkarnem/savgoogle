import { getOne, runSql } from '../../db/database';
import { extractTextFromDocPayload } from '../docExtractService';
import {
  coerceAiText,
  coerceSingleLineAiText,
  formatEntityDisplayCase,
  generateNumericUID,
  getCitiesListForPromptAsync,
  getDepartmentCoeffAsync,
  getDepartmentsListForPromptAsync,
  getProTalkConfigAsync,
  getPromptByKeyAsync,
  getPromptConfigByKeyAsync,
  isProTalkNoise,
  normalizeCityNameAsync,
  normalizeContactType,
  normalizeDepartmentName,
  safeParseAiJson
} from './protalkConfig';
import { getProTalkLastReply, sendProTalkMessageAsync } from './protalkCore';

export async function runProTalkDocRecognitionFunction(params: {
  url: string;
  file_type?: string;
  sheet_number?: number;
  sheet_name?: string;
  userUid?: string | number;
  log_url?: string;
  log_chat_id?: string;
  log_table?: string;
  table?: string;
}): Promise<{ success: boolean; text: string; error?: string }> {
  try {
    let rawUrl = (params.url || '').trim();
    if (!rawUrl) {
      return { success: false, text: '', error: 'Не указана ссылка на документ' };
    }

    if (!rawUrl.startsWith('http')) {
      const cleanKey = rawUrl.split('/').pop()?.split('?')[0] || '';
      try {
        const candidate = await getOne<{ original_url?: string }>(
          `SELECT original_url FROM file_storage WHERE id = ? OR file_key = ? OR slug = ? OR name = ? OR original_url = ? OR original_url LIKE ? ORDER BY id DESC LIMIT 1`,
          [rawUrl, rawUrl, cleanKey, cleanKey, rawUrl, `%${cleanKey}%`]
        );
        if (candidate?.original_url && candidate.original_url.startsWith('http')) {
          rawUrl = candidate.original_url;
        }
      } catch (_) {}
    }

    let fileType = (params.file_type || '').toLowerCase().trim().replace(/^\./, '');
    const lowerUrl = rawUrl.toLowerCase();

    if (!fileType || fileType === 'auto') {
      if (lowerUrl.includes('docs.google.com/spreadsheets') || lowerUrl.endsWith('.xlsx')) fileType = 'xlsx';
      else if (lowerUrl.endsWith('.xls')) fileType = 'xls';
      else if (lowerUrl.includes('docs.google.com/presentation') || lowerUrl.endsWith('.pptx')) fileType = 'pptx';
      else if (lowerUrl.endsWith('.ppt')) fileType = 'ppt';
      else if (lowerUrl.includes('docs.google.com/document') || lowerUrl.endsWith('.docx')) fileType = 'docx';
      else if (lowerUrl.endsWith('.doc')) fileType = 'doc';
      else fileType = 'pdf';
    }

    if (rawUrl.includes('drive.google.com/file/d/')) {
      const match = rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (match?.[1]) {
        rawUrl = `https://drive.google.com/uc?export=download&id=${match[1]}`;
      }
    }

    const config = await getProTalkConfigAsync();
    const resolvedUid = params.userUid ? String(params.userUid).trim() : '99346388151';
    const logUrl = params.log_url || config.log_url || 'https://docs.google.com/spreadsheets/d/1veEGt8f-4O0sNaFgNLjbUFmnf0CquaoIbjAMIXkt0LU/edit?usp=sharing';
    const logChatId = params.log_chat_id || `${resolvedUid}_tz`;
    const logTable = params.log_table || params.table || (config as any).log_table || 'Лист1';

    const payload = {
      function_id: 369,
      functions_base_id: 'appkq3HrzrxYxoAV8',
      bot_id: config.bot_id || 72220,
      bot_token: config.bot_token || 'BIUTUa499JhVgwmcsY6tRLy4WExXuSX6',
      arguments: {
        url: rawUrl,
        log_url: logUrl,
        log_chat_id: logChatId,
        log_table: logTable,
        table: logTable,
        table_name: logTable,
        log_sheet: logTable,
        file_type: fileType,
        sheet_number: params.sheet_number !== undefined ? Number(params.sheet_number) : 0,
        sheet_name: params.sheet_name || ''
      }
    };

    const res = await fetch('https://api.pro-talk.ru/api/v1.0/run_function', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      try {
        const tokensIn = Math.ceil(rawUrl.length / 4) + 150;
        await runSql(
          `INSERT INTO protalk_logs (
            channel_id, user_social_id, user_message, bot_reply, channel_name, bot_id, llm, api_key,
            tokens_total, tokens_in_source, tokens_out_source, tokens_user, function_error, function_call_params,
            log_url, log_chat_id, server_name
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            resolvedUid, resolvedUid, `Распознавание документа (ф. 369): ${rawUrl}`, null,
            'SAV AI Doc Recognition (fn: 369)', '72220', 'ProTalk Function 369', '••••••••',
            tokensIn, tokensIn, 0, tokensIn, `HTTP ${res.status}: ${errBody || res.statusText}`,
            JSON.stringify(payload.arguments), logUrl, logChatId, 'api.pro-talk.ru'
          ]
        );
      } catch (_) {}
      throw new Error(`Ошибка сервиса ProTalk (${res.status}): ${errBody || res.statusText}`);
    }

    const json: any = await res.json();
    let text = '';
    if (typeof json === 'string') text = json;
    else if (typeof json?.text === 'string') text = json.text;
    else if (typeof json?.result === 'string') text = json.result;
    else if (typeof json?.content === 'string') text = json.content;
    else text = JSON.stringify(json);

    if (
      text.startsWith('Error downloading file:') ||
      text.startsWith('Error reading') ||
      text.startsWith('Error processing') ||
      text.startsWith('Error:')
    ) {
      try {
        const tokensIn = Math.ceil(rawUrl.length / 4) + 150;
        await runSql(
          `INSERT INTO protalk_logs (
            channel_id, user_social_id, user_message, bot_reply, channel_name, bot_id, llm, api_key,
            tokens_total, tokens_in_source, tokens_out_source, tokens_user, function_error, function_call_params,
            log_url, log_chat_id, server_name
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            resolvedUid, resolvedUid, `Распознавание документа (ф. 369): ${rawUrl}`, text.substring(0, 500),
            'SAV AI Doc Recognition (fn: 369)', '72220', 'ProTalk Function 369', '••••••••',
            tokensIn, tokensIn, 0, tokensIn, text, JSON.stringify(payload.arguments), logUrl, logChatId, 'api.pro-talk.ru'
          ]
        );
      } catch (_) {}
      return { success: false, text: '', error: text };
    }

    const cleanText = text.replace(/\r\n/g, '\n').trim();
    try {
      const tokensIn = Math.ceil(rawUrl.length / 4) + 150;
      const tokensOut = Math.ceil(cleanText.length / 4);
      const tokensTotal = tokensIn + tokensOut;
      const rub = Math.round(((tokensTotal * 300.0) / 10000000.0) * 1000000) / 1000000;

      await runSql(
        `INSERT INTO protalk_logs (
          channel_id, user_social_id, user_message, bot_reply, channel_name, bot_id, llm, api_key,
          tokens_total, tokens_in_source, tokens_out_source, tokens_user, rub, function_call_params,
          log_url, log_chat_id, server_name
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          resolvedUid, resolvedUid, `Распознавание документа (ф. 369): ${rawUrl}`, cleanText.substring(0, 1000),
          'SAV AI Doc Recognition (fn: 369)', '72220', 'ProTalk Function 369', '••••••••',
          tokensTotal, tokensIn, tokensOut, tokensTotal, rub, JSON.stringify(payload.arguments),
          logUrl, logChatId, 'api.pro-talk.ru'
        ]
      );
    } catch (_) {}

    return { success: true, text: cleanText };
  } catch (err: any) {
    console.error('[ProTalk Run Function 369 Error]', err);
    return { success: false, text: '', error: err.message || 'Ошибка выполнения функции распознавания текста' };
  }
}

export async function recognizeDocumentTzWithProTalk(
  payloadOrUrl?: {
    fileUrl?: string;
    fileName?: string;
    fileBase64?: string;
    mimeType?: string;
    fileBuffer?: Buffer;
    rawText?: string;
    userUid?: string;
  } | string,
  legacyFileName?: string,
  legacyRawText?: string,
  legacyUserUid?: string
): Promise<any> {
  const isObject = typeof payloadOrUrl === 'object' && payloadOrUrl !== null;
  const fileUrl = isObject ? payloadOrUrl.fileUrl : payloadOrUrl;
  const fileName = isObject ? payloadOrUrl.fileName : legacyFileName;
  const rawText = isObject ? payloadOrUrl.rawText : legacyRawText;
  const userUid = isObject ? payloadOrUrl.userUid : legacyUserUid;
  const fileBase64 = isObject ? payloadOrUrl.fileBase64 : undefined;
  const mimeType = isObject ? payloadOrUrl.mimeType : undefined;
  const fileBuffer = isObject ? payloadOrUrl.fileBuffer : undefined;

  const passedChatId = isObject ? (payloadOrUrl as any).chat_id : undefined;
  let bot_chat_id = String(passedChatId || userUid || legacyUserUid || '').trim();
  if (bot_chat_id) {
    if (!bot_chat_id.endsWith('_tz')) bot_chat_id = `${bot_chat_id}_tz`;
  } else {
    bot_chat_id = `${generateNumericUID()}_tz`;
  }

  let resolvedFileUrl = '';
  if (fileUrl && (fileUrl.startsWith('https://filestore.pro-talk.ru/') || fileUrl.startsWith('https://file.pro-talk.ru/'))) {
    resolvedFileUrl = fileUrl;
  } else if (fileUrl) {
    const cleanKey = fileUrl.split('/').pop()?.split('?')[0] || '';
    try {
      const candidate = await getOne<{ original_url?: string }>(
        `SELECT original_url FROM file_storage WHERE id = ? OR file_key = ? OR slug = ? OR name = ? OR original_url = ? OR original_url LIKE ? ORDER BY id DESC LIMIT 1`,
        [fileUrl, fileUrl, cleanKey, fileName || cleanKey, fileUrl, `%${cleanKey}%`]
      );
      if (candidate?.original_url && (candidate.original_url.startsWith('https://filestore.pro-talk.ru/') || candidate.original_url.startsWith('https://file.pro-talk.ru/'))) {
        resolvedFileUrl = candidate.original_url;
      }
    } catch (_) {}
  }

  if (!resolvedFileUrl && (fileBuffer || fileBase64)) {
    try {
      const buf = fileBuffer || Buffer.from(fileBase64!, 'base64');
      const uploadFormData = new FormData();
      uploadFormData.append('file', new Blob([buf], { type: mimeType || 'application/pdf' }), fileName || 'document.pdf');
      const upRes = await fetch('https://file.pro-talk.ru/tgf', {
        method: 'POST',
        headers: {
          'X-Upload-Token': 'b2RdUnRrWlFha1h3GHMhU2Y5GCsuGxAULisQKl0tNCo3BTJ4FSNQGCwLFxRuPRQYaGtdWGtjUgVvAH9YAmk',
          'X-Preserve-Alpha': 'true'
        },
        body: uploadFormData
      });
      if (upRes.ok) {
        const text = await upRes.text();
        if (text.startsWith('http://') || text.startsWith('https://')) resolvedFileUrl = text.trim();
        else {
          try {
            const d = JSON.parse(text);
            resolvedFileUrl = d.url || d.file_url || '';
          } catch {}
        }
      }
    } catch (_) {}
  }

  let extractedText = '';
  if (rawText && rawText.trim().length > 30) {
    extractedText = rawText.trim();
  } else {
    try {
      extractedText = await extractTextFromDocPayload({ fileUrl: resolvedFileUrl || fileUrl, fileName, fileBase64, mimeType, fileBuffer });
    } catch (_) {}
  }

  const documentContent = (extractedText || rawText || '').trim() ||
    'Техническое задание на разработку и внедрение автономного ИИ-специалиста для автоматизации обработки обращений, консультирования и квалификации клиентов.';

  const [deptList, cityList, promptCfg] = await Promise.all([
    getDepartmentsListForPromptAsync(),
    getCitiesListForPromptAsync(),
    getPromptConfigByKeyAsync('protalk_recognize_doc_tz')
  ]);

  let systemPrompt = promptCfg?.systemPrompt || `Ты — ведущий бизнес-аналитик и системный архитектор платформы SAV AI. Изучи документ и сформируй структурированный JSON в обычном регистре (без слов заглавными буквами / без ALL CAPS) для заполнения калькулятора:
Подразделения (выбери одно точное значение из списка):
{departmentsList}
Города (выбери точное название из списка):
{citiesList}
Ключи JSON: functionality (подробное ТЗ в Markdown), clientName, companyName, product, city, phone, contactType, comment, employeeCount, salaryPerEmployee (число в рублях только если указано в тексте, иначе null), department, summary.`;

  systemPrompt = systemPrompt.replace(/{departmentsList}/g, deptList).replace(/{citiesList}/g, cityList);
  const userPromptPart = (promptCfg?.userPromptTemplate || 'Документ / Текст ТЗ: {documentContent}\nСсылка на файл: {fileUrl}')
    .replace(/{documentContent}/g, documentContent.slice(0, 15000))
    .replace(/{fileUrl}/g, resolvedFileUrl || fileUrl || '')
    .replace(/{fileName}/g, fileName || 'Документ ТЗ')
    .replace(/{departmentsList}/g, deptList)
    .replace(/{citiesList}/g, cityList);

  const fullPrompt = `${systemPrompt}\n\n${userPromptPart}`;
  let replyText = '';
  try {
    const sent = await sendProTalkMessageAsync(bot_chat_id, fullPrompt, 'calc_doc_tz', 'Распознавание документов');
    if (sent) {
      const startTime = Date.now();
      while (Date.now() - startTime < 40000) {
        await new Promise(r => setTimeout(r, 1500));
        const lastReply = await getProTalkLastReply(bot_chat_id, 'calc_doc_tz', fullPrompt, 'Распознавание документов');
        if (lastReply?.message && !isProTalkNoise(lastReply.message)) {
          replyText = lastReply.message.trim();
          if (replyText.length > 50) break;
        }
      }
    }
  } catch (_) {}

  if (replyText && replyText.length > 40) {
    let companyName: string | undefined;
    let clientName = 'Иван Иванов';
    let product: string | undefined;
    let department = 'Отдел продаж';
    let rawCity: unknown = '';
    let phone = '';
    let comment = '';
    let employeeCount = '2';
    let explicitSalary = 0;
    let contactType = 'Telegram';
    let technicalAssignment = replyText;
    let summary = 'Техническое задание успешно сформировано нейросетью.';

    try {
      const parsed = safeParseAiJson(replyText);
      if (parsed) {
        const parsedFunc = coerceAiText(parsed.functionality || parsed.technicalAssignment, '');
        if (parsedFunc) technicalAssignment = parsedFunc;
        const parsedProd = formatEntityDisplayCase(parsed.product, '');
        product = parsedProd ? parsedProd.slice(0, 150) : undefined;
        summary = coerceAiText(parsed.summary, summary);
        comment = coerceAiText(parsed.comment, '') || coerceAiText(parsed.summary, '');
        const rawComp = formatEntityDisplayCase(parsed.companyName || parsed.company, '');
        companyName = rawComp && !['проект', 'название компании'].includes(rawComp.toLowerCase()) ? rawComp : undefined;
        const rawClient = formatEntityDisplayCase(parsed.clientName || parsed.fullName, '');
        if (rawClient && rawClient.toLowerCase() !== 'не указано') clientName = rawClient;
        rawCity = parsed.city;
        phone = coerceSingleLineAiText(parsed.phone || parsed.contactValue || parsed.contact, '');
        contactType = normalizeContactType(parsed.contactType, phone);
        department = normalizeDepartmentName(parsed.department, documentContent);
        const empDigits = parseInt(coerceSingleLineAiText(parsed.employeeCount, '').replace(/\D/g, ''), 10);
        if (empDigits > 0) employeeCount = String(Math.max(2, empDigits));
        const salNum = Number(coerceSingleLineAiText(parsed.salaryPerEmployee ?? parsed.averageSalary, '').replace(/\D/g, ''));
        if (Number.isFinite(salNum) && salNum >= 1000) explicitSalary = salNum;
      }
    } catch (_) {}

    const resolvedCity = await normalizeCityNameAsync(rawCity, documentContent);
    const deptCoeff = await getDepartmentCoeffAsync(department);
    const baseCitySalary = resolvedCity.avgSalary || 65000;
    const calculatedSalary = Math.round((baseCitySalary * deptCoeff) / 500) * 500;
    const finalSalary = explicitSalary > 0 ? explicitSalary : calculatedSalary;

    if (!product && technicalAssignment) {
      const firstLines = technicalAssignment.split('\n').filter(l => l.trim().length > 5);
      if (firstLines[0]) product = firstLines[0].replace(/^[#*\-•\d.]+\s*/, '').slice(0, 120).trim();
    }
    if (summary.startsWith('Техническое задание') && technicalAssignment) {
      const firstLines = technicalAssignment.split('\n').filter(l => l.trim().length > 10).slice(0, 2).join(' ');
      if (firstLines) summary = firstLines.slice(0, 250);
    }

    return {
      companyName,
      clientName,
      fullName: clientName,
      department,
      product,
      city: resolvedCity.name,
      cityAvgSalary: resolvedCity.avgSalary,
      phone,
      contact: phone,
      contactValue: phone,
      contactType,
      comment: comment || summary,
      employeeCount,
      salaryPerEmployee: String(finalSalary),
      averageSalary: String(finalSalary),
      salaryExplicit: explicitSalary > 0,
      technicalAssignment,
      functionality: technicalAssignment,
      summary,
      rawReply: replyText
    };
  }

  let extractedProduct = '';
  let extractedCompany = '';
  const lines = documentContent.split('\n').map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (!extractedCompany && /(?:компани|ооо|зао|ип|бренд|организаци|проект)[:\s]+([^\n,.]+)/i.test(line)) {
      const m = line.match(/(?:компани|ооо|зао|ип|бренд|организаци|проект)[:\s]+([^\n,.]+)/i);
      if (m?.[1]) extractedCompany = m[1].trim();
    }
    if (!extractedProduct && /(?:продукт|услуг|сервис|предложени|направлени)[:\s]+([^\n.]+)/i.test(line)) {
      const m = line.match(/(?:продукт|услуг|сервис|предложени|направлени)[:\s]+([^\n.]+)/i);
      if (m?.[1]) extractedProduct = m[1].trim();
    }
  }
  if (!extractedProduct && lines.length > 0) extractedProduct = lines[0].replace(/^[#*\-•\d.]+\s*/, '').slice(0, 100).trim();

  const fallbackDept = normalizeDepartmentName(undefined, documentContent);
  const fallbackCity = await normalizeCityNameAsync(undefined, documentContent);
  const fallbackCoeff = await getDepartmentCoeffAsync(fallbackDept);
  const fallbackSalary = Math.round(((fallbackCity.avgSalary || 65000) * fallbackCoeff) / 500) * 500;

  return {
    companyName: extractedCompany || undefined,
    clientName: 'Иван Иванов',
    fullName: 'Иван Иванов',
    department: fallbackDept,
    product: extractedProduct || undefined,
    city: fallbackCity.name,
    cityAvgSalary: fallbackCity.avgSalary,
    phone: '',
    contact: '',
    contactValue: '',
    contactType: 'Telegram',
    comment: 'Задачи автоматизации:\n1) Развертывание автономного ИИ-агента для обработки обращений 24/7.\n2) Автоматическая квалификация лидов и интеграция с CRM.\n3) Контроль качества коммуникаций и отчетность.',
    employeeCount: '2',
    salaryPerEmployee: String(fallbackSalary),
    averageSalary: String(fallbackSalary),
    salaryExplicit: false,
    technicalAssignment: documentContent,
    functionality: documentContent,
    summary: 'Техническое задание сформировано из прикрепленного документа.',
    rawReply: replyText || documentContent
  };
}

const CANONICAL_DEPT_FUNCTIONS: Record<string, string[]> = {
  'Отдел продаж': [
    'Автономная квалификация входящих лидов и выявление потребностей клиентов 24/7 с фиксацией параметров в базе данных',
    'Интерактивный расчет сметы проекта, презентация коммерческого предложения и подбор оптимального тарифа без участия человека',
    'Автодожим клиентов по сценариям продаж, квалифицированная отработка типовых возражений и генерация счетов на оплату',
    'Бесшовная синхронизация с CRM (AmoCRM и Bitrix24), автоматическое обогащение карточек сделок и передача истории переписки',
    'Контроль повторных продаж постоянным клиентам, мониторинг оплат и автоматический сбор обратной связи по качеству обслуживания',
    'Глубокий анализ истории коммуникаций, ведение аудиторского журнала в BD ProTalk и регулярная отправка сводных отчетов руководству в Telegram'
  ],
  'Отдел найма': [
    'Автоматический первичный скрининг входящих резюме и откликов соискателей с оценкой соответствия профилю должности',
    'Проведение интерактивного квалификационного собеседования и анкетирования кандидатов в чат-боте 24/7',
    'Интеллектуальная выдача профильных тестовых заданий и автоматическая проверка результатов со скорингом компетенций',
    'Автоматизированный онбординг принятых сотрудников и выдача регламентов компании',
    'Формирование цифрового досье финалистов конкурса и мгновенная отправка сводки руководителю',
    'Непрерывное ведение базы кадрового резерва компании в BD ProTalk с реактивацией соискателей'
  ],
  'Call-центр': [
    'Круглосуточный прием и маршрутизация входящих обращений в текстовых каналах и телефонии без очередей',
    'Автономное консультирование по базе знаний, тарифам и регламентам компании',
    'Интерактивная запись клиентов на аудит и консультации с бронированием слотов в календаре',
    'Автоматизированное информирование клиентов о статусе заказов, платежей и документов',
    'Сбор индекса лояльности NPS и эскалация сложных вопросов на дежурного специалиста',
    'Автоматический обзвон базы контактов с персонализированными напоминаниями и фиксацией в CRM'
  ],
  'Отдел маркетинга': [
    'Генерация продающих офферов, креативов и рекламных гипотез под целевые сегменты аудитории',
    'Сквозной анализ эффективности каналов привлечения трафика и конверсий воронки в реальном времени',
    'Умная сегментация клиентской базы и запуск триггерных персонализированных рассылок',
    'Автоматическое A/B тестирование лид-магнитов и посадочных страниц с фиксацией лидеров',
    'Мониторинг цен и предложений конкурентов с выгрузкой аналитических сводок',
    'Ведение контент-плана публикаций с автоматическим постингом материалов'
  ],
  'Отдел разработки': [
    'Автоматическая генерация и отладка серверного кода, API-эндпоинтов и защищенных SQL-запросов',
    'Развертывание и сопровождение баз данных React + BD ProTalk (PostgreSQL) с контролем целостности',
    'Интеграция внешних API сервисов (Telegram Bot API, платежные шлюзы, CRM-системы)',
    'Круглосуточный мониторинг логов приложения и диагностика сбоев с оповещением команды',
    'Сквозное автоматизированное тестирование пользовательских сценариев',
    'Подготовка и актуализация технической спецификации и документации архитектуры'
  ],
  'Делопроизводство': [
    'Автоматическое формирование типовых договоров, спецификаций, счетов и актов выполненных работ',
    'Распознавание реквизитов контрагентов и проверка корректности входящей документации',
    'Централизованная регистрация входящей и исходящей корреспонденции в BD ProTalk',
    'Автоматический контроль сроков действия договоров и закрытия обязательств',
    'Подготовка архивных пакетов документов по запросам бухгалтерии и аудиторов',
    'Безопасная доставка электронных документов клиентам через Telegram и почтовые каналы'
  ],
  'Юридический отдел': [
    'Экспресс-аудит договоров и соглашений на скрытые юридические риски и штрафные санкции',
    'Сверка положений контрактов с нормативной базой и регламентами компании',
    'Автоматизированная подготовка типовых претензий, протоколов разногласий и допсоглашений',
    'Первичное консультирование сотрудников по правовым стандартам и договорам',
    'Мониторинг регуляторных изменений в законодательстве отрасли',
    'Ведение электронного реестра доверенностей, лицензий и соглашений организации'
  ],
  'Копирайтинг': [
    'Рерайт и адаптация текстовых материалов под фирменный Tone of Voice бренда',
    'Создание экспертных статей, кейсов внедрения и аналитических материалов для блога',
    'Адаптация контента под форматы Telegram-каналов и социальных сетей',
    'Разработка прогревающих серий писем и сценариев сообщений для чат-ботов',
    'SEO-оптимизация текстов карточек товаров и лендингов',
    'Стилистическая и грамматическая вычитка всех исходящих текстов компании'
  ]
};

export async function generateCalculatorTzWithProTalk(params: {
  companyName?: string;
  product?: string;
  city?: string;
  department?: string;
  employeeCount?: number | string;
  averageSalary?: number | string;
  functionality?: string;
  userUid?: string;
}): Promise<{ tzText: string; functionsList: string[]; summary: string; rawReply?: string }> {
  const count = Math.max(1, Number(params.employeeCount) || 2);
  const avgSal = Math.round(Number(params.averageSalary) || 68000);
  const monthlyFot = count * avgSal;
  const annualFot = monthlyFot * 12;
  const company = (params.companyName || '').trim() || 'Бизнес клиента';
  const dept = normalizeDepartmentName(params.department, params.functionality);
  const prod = (params.product || '').trim() || 'Товары и услуги';
  const city = (params.city || '').trim() || 'Москва';
  const userFunc = (params.functionality || '').trim() || 'Комплексная роботизация и автономная обработка задач';

  const bot_chat_id = params.userUid ? String(params.userUid).trim() : generateNumericUID();
  let promptTemplate = await getPromptByKeyAsync('protalk_calculator_tz_gen');
  if (!promptTemplate || !promptTemplate.includes('{employeeCount}')) {
    promptTemplate = `Ты — ведущий системный архитектор SAV AI. Разработай подробное ТЗ на автономное ИИ-приложение (React + BD ProTalk).
Количество ключевых функций СТРОГО РАВНО {employeeCount}.
Параметры: Компания {companyName}, продукт {product}, город {city}, подразделение {department}, сотрудников {employeeCount}, средняя ЗП {averageSalary} ₽, ФОТ {monthlyFot} ₽/мес ({annualFot} ₽/год), задачи: {functionality}.`;
  }

  const fullPrompt = promptTemplate
    .replace(/{companyName}/g, company)
    .replace(/{product}/g, prod)
    .replace(/{city}/g, city)
    .replace(/{department}/g, dept)
    .replace(/{employeeCount}/g, String(count))
    .replace(/{averageSalary}/g, avgSal.toLocaleString('ru-RU'))
    .replace(/{monthlyFot}/g, monthlyFot.toLocaleString('ru-RU'))
    .replace(/{annualFot}/g, annualFot.toLocaleString('ru-RU'))
    .replace(/{functionality}/g, userFunc);

  let replyText = '';
  try {
    const sent = await sendProTalkMessageAsync(bot_chat_id, fullPrompt, params.userUid || 'calc_user', 'Калькулятор ТЗ');
    if (sent) {
      const startTime = Date.now();
      while (Date.now() - startTime < 60000) {
        await new Promise(r => setTimeout(r, 1800));
        const lastReply = await getProTalkLastReply(bot_chat_id, params.userUid || 'calc_user', fullPrompt, 'Калькулятор ТЗ');
        if (lastReply?.message && !isProTalkNoise(lastReply.message)) {
          replyText = lastReply.message.trim();
          if (replyText.length > 50) break;
        }
      }
    }
  } catch (_) {}

  const pool = CANONICAL_DEPT_FUNCTIONS[dept] || CANONICAL_DEPT_FUNCTIONS['Отдел продаж'];

  if (!replyText || replyText.length < 30) {
    const selectedFunctions: string[] = [];
    for (let i = 0; i < count; i++) {
      selectedFunctions.push(i < pool.length ? pool[i] : `Автономный модуль ${i + 1}: специализированная автоматизация задач подразделения ${dept} в режиме 24/7`);
    }
    const baseDevCost = count * avgSal;
    const monthlyMaint = Math.round(baseDevCost * 0.1);
    const monthlyTokens = Math.round(avgSal * 0.15) * Math.max(1, count - 1) + 2900;
    const paybackMonths = Math.max(0.5, +(baseDevCost / Math.max(1000, Math.max(1, count - 1) * avgSal - monthlyMaint - monthlyTokens)).toFixed(1));
    const paybackDays = Math.max(14, Math.round(paybackMonths * 30));

    replyText = [
      `# Техническое задание на разработку ИИ-приложения для «${company}»`,
      `## 1. Общие сведения и цели проекта`,
      `- **Заказчик:** «${company}» (г. ${city})`,
      `- **Автоматизируемое подразделение:** ${dept} (штат ${count} чел., средняя ЗП ${avgSal.toLocaleString('ru-RU')} ₽/мес)`,
      `- **Продукт и специфика бизнеса:** ${prod}`,
      `- **Ключевые бизнес-задачи:** ${userFunc}`,
      `## 2. Архитектура и технологический стек`,
      `- **Клиентский интерфейс:** React 18 в стиле Liquid Glass Apple (адаптивные версии для ПК, смартфонов и Telegram Mini App).`,
      `- **Сервер и база данных:** Node.js + защищённая PostgreSQL BD ProTalk с серверной фиксацией лидов, смет, переписок и истории расчётов.`,
      `- **Интеллектуальное ядро:** Мультимодульная оркестрация LLM ProTalk (контекстная память диалога, RAG-база знаний, валидация SLA 24/7).`,
      `## 3. Состав приложения (${count} автономных модулей — замещение ${count} сотрудников)`,
      selectedFunctions.map((fn, idx) => `- **Модуль ${idx + 1} (роль сотрудника ${idx + 1}):** ${fn}`).join('\n'),
      `## 4. Потоки данных, каналы и интеграции`,
      `- **Омниканальный приём:** Telegram-бот, веб-чат, формы сайта и мессенджеры с мгновенным откликом до 3 секунд.`,
      `- **Синхронизация с CRM:** Двусторонняя передача карточек сделок, статусов, контактов и файлов КП в AmoCRM / Битрикс24.`,
      `- **Уведомления и отчётность:** Мгновенные Rich-карточки руководителю и закреплённому эксперту с прикреплённым PDF КП.`,
      `## 5. Этапы внедрения и экономический результат`,
      `- **Сроки запуска:** аудит и проектирование сценариев (2–3 дня), интеграция с БД и CRM (3–5 дней), тестирование и запуск (2 дня).`,
      `- **Текущий ФОТ отдела:** ${monthlyFot.toLocaleString('ru-RU')} ₽/мес (${annualFot.toLocaleString('ru-RU')} ₽/год).`,
      `- **Стоимость разработки под ключ:** ${baseDevCost.toLocaleString('ru-RU')} ₽; расчётная окупаемость — ~${paybackDays} дней (${paybackMonths} мес.).`
    ].join('\n\n');
  }

  let candidateLines: string[] = [];
  const section3Match = replyText.match(
    /(?:(?:#+\s*)?3\.\s*(?:Ровно\s+\d+\s+|Список|Состав|Ключевые|Основные|Автономн\S*|Модул\S*|Функци\S*)[^\n]*\n)([\s\S]*?)(?=(?:\n\s*(?:#+\s*)?[4-9]\.\s*(?:Поток|Интеграц|Экономическ|Стек|Результат|Срок|Гаранти|Безопасност|Требовани|Этап)|\n\s*##\s*\d+\.|$))/i
  );
  if (section3Match?.[1]) {
    const s3Block = section3Match[1];
    const headingRegex = /^\s*#{3,6}\s*(?:\d+[\.\)]\s*)?([^\n]+)/gm;
    const hMatches = [...s3Block.matchAll(headingRegex)];
    if (hMatches.length > 0) {
      for (let i = 0; i < hMatches.length; i++) {
        const title = (hMatches[i][1] || '').replace(/\*\*/g, '').trim();
        const startPos = (hMatches[i].index || 0) + hMatches[i][0].length;
        const endPos = i + 1 < hMatches.length ? (hMatches[i + 1].index || s3Block.length) : s3Block.length;
        const bodyRaw = s3Block
          .slice(startPos, endPos)
          .replace(/\r?\n+/g, ' ')
          .replace(/\*\*/g, '')
          .replace(/^[-•*\s]+/, '')
          .trim();
        const firstSentence = bodyRaw ? bodyRaw.split(/(?<=[.!?])\s+/)[0] : '';
        const summary = firstSentence && firstSentence.length > 18
          ? `${title}: ${firstSentence.slice(0, 145)}${firstSentence.length > 145 ? '...' : ''}`
          : title;
        if (title.length > 3) candidateLines.push(summary);
      }
    } else {
      const subMatches = s3Block.match(/(?:^\s*(?:\d+[\.\)]|[-•*])\s*)([^\n]+)/gm);
      if (subMatches?.length) {
        candidateLines = subMatches
          .map(l => l.replace(/^\s*(?:\d+[\.\)]|[-•*])\s*/, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/[;,]+$/, '').trim())
          .filter(l => l.length > 5);
      }
    }
  }

  if (candidateLines.length < count) {
    for (const line of replyText.split('\n')) {
      const trimmed = line.trim();
      if (/^(?:\d+[\.\)]|[-•*])\s+/.test(trimmed)) {
        const textOnly = trimmed.replace(/^(?:\d+[\.\)]|[-•*])\s+/, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/[;,]+$/, '').trim();
        if (
          !/^(?:Проект|Архитектура|Название решения|Архитектурный стек|Клиентская часть|Локальное хранилище|Сервисный слой|Автономная работа|Потоки данных|Интеграци|Экономический результат|Список ровно|Состав)[:\s]/i.test(textOnly) &&
          textOnly.length > 10 &&
          !candidateLines.includes(textOnly)
        ) {
          candidateLines.push(textOnly);
        }
      }
    }
  }

  let functionsList = candidateLines
    .map(fn => fn.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^\s*(?:\d+[\.\)]\s*)+/, '').replace(/[;,]+$/, '').trim())
    .slice(0, count);
  for (let i = functionsList.length; i < count; i++) {
    functionsList.push(i < pool.length && !functionsList.includes(pool[i]) ? pool[i] : `Автономный модуль ${i + 1}: специализированная автоматизация задач подразделения ${dept} в режиме 24/7`);
  }

  return {
    tzText: replyText,
    functionsList,
    summary: `Разработано ТЗ на ИИ-приложение с ровно ${count} ключевыми функциями для замены ${count} сотрудников.`,
    rawReply: replyText
  };
}

export async function parseVoiceCalculatorWithProTalk(
  userInput: string,
  userUid?: string,
  docPayload?: { fileUrl?: string; fileName?: string; fileBase64?: string; mimeType?: string; fileBuffer?: Buffer; chat_id?: string }
): Promise<any> {
  let docText = '';
  if (docPayload) {
    try { docText = await extractTextFromDocPayload(docPayload); } catch (_) {}
  }

  let cleanInput = (userInput || '').trim();
  if (docText) {
    cleanInput = cleanInput ? `${cleanInput}\n\n[Текст документа ${docPayload?.fileName || ''}]:\n${docText.slice(0, 12000)}` : docText.slice(0, 14000);
  }

  if (!cleanInput) {
    const defaultCity = await normalizeCityNameAsync('Москва');
    const defaultSalary = Math.round((defaultCity.avgSalary || 98500) / 500) * 500;
    return {
      clientName: 'Иван Иванов',
      companyName: '',
      product: '',
      city: defaultCity.name,
      cityAvgSalary: defaultCity.avgSalary,
      phone: '',
      contactType: 'Telegram',
      department: 'Отдел продаж',
      employeeCount: '2',
      salaryPerEmployee: String(defaultSalary),
      salaryExplicit: false,
      functionality: '',
      hasSla: false,
      promoCode: '',
      comment: '',
      summary: ''
    };
  }

  const passedChatId = docPayload?.chat_id;
  let bot_chat_id = String(passedChatId || userUid || '').trim();
  if (bot_chat_id) {
    if (!bot_chat_id.endsWith('_tz')) bot_chat_id = `${bot_chat_id}_tz`;
  } else {
    bot_chat_id = `${generateNumericUID()}_tz`;
  }

  const [deptList, cityList, loadedPrompt] = await Promise.all([
    getDepartmentsListForPromptAsync(),
    getCitiesListForPromptAsync(),
    getPromptByKeyAsync('protalk_calculator_voice_parse')
  ]);

  let promptTemplate = loadedPrompt;
  if (!promptTemplate || !promptTemplate.includes('{userInput}')) {
    promptTemplate = `Ты — ведущий системный архитектор SAV AI. Структурируй ввод пользователя в валидный JSON в обычном регистре (без слов ЗАГЛАВНЫМИ БУКВАМИ / без ALL CAPS; названия компаний, городов и подразделений указывай с заглавной буквы как в списках):
Ввод: "{userInput}"
Подразделения (выбери одно точное значение):
{departmentsList}
Города (выбери точное название из списка):
{citiesList}
Ключи JSON: functionality (строка с описанием или ТЗ), clientName, companyName, product, city, phone, comment (строка с задачами автоматизации), employeeCount (число), salaryPerEmployee (число в рублях только если указано во вводе, иначе null), department (точное название из списка подразделений), contactType (одно значение: Telegram, WhatsApp, Телефон, Email, MAX, Сетка или ВКонтакте), hasSla (boolean), promoCode, summary.`;
  }

  const fullPrompt = promptTemplate
    .replace(/{userInput}/g, cleanInput)
    .replace(/{departmentsList}/g, deptList)
    .replace(/{citiesList}/g, cityList);

  let replyText = '';
  try {
    const sent = await sendProTalkMessageAsync(bot_chat_id, fullPrompt, 'calc_survey_parse', 'Калькулятор (Голосовой ввод)');
    if (sent) {
      const startTime = Date.now();
      while (Date.now() - startTime < 35000) {
        await new Promise(r => setTimeout(r, 1500));
        const lastReply = await getProTalkLastReply(bot_chat_id, 'calc_survey_parse', fullPrompt, 'Калькулятор (Голосовой ввод)');
        if (lastReply?.message && !isProTalkNoise(lastReply.message)) {
          replyText = lastReply.message.trim();
          if (replyText.includes('{') && replyText.includes('}')) break;
        }
      }
    }
  } catch (_) {}

  try {
    const parsed = safeParseAiJson(replyText);
    if (parsed) {
      const tgFallbackMatch = cleanInput.match(/(?:^|[\s(,;:])@([a-zA-Z0-9_]{3,})/) || cleanInput.match(/https?:\/\/t\.me\/([a-zA-Z0-9_]{3,})/i);
      const phoneFallbackMatch = cleanInput.match(/(?:\+7|8|7)[\s(-]?\d{3}[\s)-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/);
      const emailFallbackMatch = cleanInput.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      const nameFallbackMatch = cleanInput.match(/(?:меня зовут|имя|фио|контакт(?:\s+заказчика)?|клиент|заказчик)[:\s]+([А-ЯЁ][а-яё]+(?:\s+[А-ЯЁ][а-яё]+){1,2})/i);
      const companyFallbackMatch = cleanInput.match(/компани[ияюе]\s*[«"]([^»"\n]{2,60})[»"]/i)
        || cleanInput.match(/(?:компания(?:\s*\/\s*проект)?|ооо|зао|ип|бренд|организация)[:\s*]+([«"]?[^,\n]{2,55})/i);

      const rawCompany = formatEntityDisplayCase(parsed.companyName ?? parsed.company, '');
      const cleanCompany =
        rawCompany && !['проект', 'название компании', 'не указано'].includes(rawCompany.toLowerCase())
          ? rawCompany
          : (companyFallbackMatch?.[1]?.replace(/[*«»"]/g, '').trim() || '');
      const rawName = formatEntityDisplayCase(parsed.clientName ?? parsed.fullName, '');
      const cleanName =
        rawName && !['не указано', 'клиент'].includes(rawName.toLowerCase())
          ? rawName
          : (nameFallbackMatch?.[1]?.trim() || 'Иван Иванов');
      const cleanProduct = formatEntityDisplayCase(parsed.product, '');
      const llmPhone = coerceSingleLineAiText(parsed.phone ?? parsed.contactValue ?? parsed.contact, '');
      const cleanPhone =
        llmPhone ||
        (tgFallbackMatch ? `@${tgFallbackMatch[1]}` : '') ||
        phoneFallbackMatch?.[0] ||
        emailFallbackMatch?.[0] ||
        '';
      const cleanContactType = normalizeContactType(parsed.contactType, cleanPhone);
      const cleanDepartment = normalizeDepartmentName(parsed.department, cleanInput);
      const resolvedCity = await normalizeCityNameAsync(parsed.city, cleanInput);
      const deptCoeff = await getDepartmentCoeffAsync(cleanDepartment);

      const empDigits = parseInt(coerceSingleLineAiText(parsed.employeeCount, '').replace(/\D/g, ''), 10);
      const cleanEmpCount = String(Math.max(2, Number.isFinite(empDigits) && empDigits > 0 ? empDigits : 2));

      const explicitSalNum = Number(
        coerceSingleLineAiText(parsed.salaryPerEmployee ?? parsed.averageSalary, '').replace(/\D/g, '')
      );
      const hasExplicitSalary = Number.isFinite(explicitSalNum) && explicitSalNum >= 1000;
      const baseCitySalary = resolvedCity.avgSalary || 65000;
      const calculatedCityDeptSalary = Math.round((baseCitySalary * deptCoeff) / 500) * 500;
      const finalSalary = hasExplicitSalary ? explicitSalNum : calculatedCityDeptSalary;

      const parsedFunc = coerceAiText(parsed.functionality, '');
      const isRichCleanInput = cleanInput.includes('## ') || cleanInput.includes('### ') || cleanInput.length > 450;
      const finalFunctionality =
        isRichCleanInput && parsedFunc.length < cleanInput.length * 0.65
          ? cleanInput
          : (parsedFunc || cleanInput);

      const cleanSummary = coerceAiText(parsed.summary, '') || cleanInput.slice(0, 200);
      const cleanComment = coerceAiText(parsed.comment, '') || cleanSummary || cleanInput.slice(0, 300);
      const resolvedHasSla: boolean | undefined =
        typeof parsed.hasSla === 'boolean'
          ? parsed.hasSla
          : /(?:без\s*sla|сопровожден\w*[^.\n]{0,18}(?:не\s*нуж|нет|без))/i.test(cleanInput)
            ? false
            : /(?:sla|сопровожден\w*)[^.\n]{0,18}(?:да|нужн|включ|обязательн)/i.test(cleanInput)
              ? true
              : undefined;

      return {
        clientName: cleanName,
        companyName: cleanCompany,
        product: cleanProduct,
        city: resolvedCity.name,
        cityAvgSalary: resolvedCity.avgSalary,
        phone: cleanPhone,
        contactType: cleanContactType,
        department: cleanDepartment,
        employeeCount: cleanEmpCount,
        salaryPerEmployee: String(finalSalary),
        salaryExplicit: hasExplicitSalary,
        functionality: finalFunctionality,
        hasSla: resolvedHasSla,
        promoCode: coerceSingleLineAiText(parsed.promoCode, ''),
        comment: cleanComment,
        summary: cleanSummary
      };
    }
  } catch (_) {}

  const phoneMatch = cleanInput.match(/(?:\+7|8)[\s(-]?\d{3}[\s)-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/);
  const tgMatch = cleanInput.match(/(?:^|[\s(,;:])@([a-zA-Z0-9_]{3,})/);
  const nameMatch = cleanInput.match(/(?:меня зовут|имя|фио|контакт(?:\s+заказчика)?|клиент|заказчик)[:\s*]+([А-ЯЁA-Z][а-яёa-z]+(?:\s+[А-ЯЁA-Z][а-яёa-z]+){1,2})/i);
  const compMatch = cleanInput.match(/компани[ияюе]\s*[«"]([^»"\n]{2,60})[»"]/i)
    || cleanInput.match(/(?:компания(?:\s*\/\s*проект)?|ооо|зао|ип|бренд|организация)[:\s*]+([«"]?[^,\n]{2,55})/i);
  const cityMatch = cleanInput.match(/(?:город|г\.|в\s+городе|из|локация)[:\s*]+([А-ЯЁа-яё-]+(?:-[А-ЯЁа-яё]+)?)/i)
    || cleanInput.match(/\b(Москва|Санкт-Петербург|Екатеринбург|Новосибирск|Казань|Нижний Новгород|Челябинск|Самара|Краснодар|Ростов-на-Дону|Уфа|Красноярск|Пермь|Воронеж)\b/i);
  const prodMatch = cleanInput.match(/(?:продукт(?:\s*\/\s*услуга)?|услуг\w*|сервис|продаем|продаём|занимаемся|у нас)[:\s*]+([^\n]+)/i);
  const empMatch = cleanInput.match(/(\d{1,3})\s*(?:чел(?:овек|\.)?|сотрудник\w*|менеджер\w*|рекрутер\w*|оператор\w*|специалист\w*)/i);
  const salMatch = cleanInput.match(/(?:зарплат\w*|зп|оклад\w*)[^\d]{0,20}(\d[\d\s]{3,7})/i);
  const slaYes = /sla|сопровожден\w*[^.\n]{0,18}(?:да|нужн|включ|обязательн)/i.test(cleanInput);
  const slaNo = /(?:без\s*sla|сопровожден\w*[^.\n]{0,18}(?:не\s*нуж|нет|без))/i.test(cleanInput);

  const meaningfulLines = cleanInput
    .split('\n')
    .map((l) => l.replace(/^[#*\-•\s]+/, '').replace(/\*\*/g, '').trim())
    .filter((l) => l.length > 8 && !/^Техническое задание$/i.test(l) && !/^\d+\.\s*Название решения$/i.test(l));
  const fallbackProduct = prodMatch?.[1]?.replace(/^\*+\s*/, '').trim().slice(0, 150)
    || meaningfulLines[0]?.slice(0, 150)
    || cleanInput.slice(0, 100);
  const fallbackComment = meaningfulLines.slice(0, 4).join(' ').slice(0, 260) || cleanInput.slice(0, 200);

  const fallbackDept = normalizeDepartmentName(undefined, cleanInput);
  const fallbackCity = await normalizeCityNameAsync(cityMatch?.[1], cleanInput);
  const fallbackCoeff = await getDepartmentCoeffAsync(fallbackDept);
  const salDigits = Number((salMatch?.[1] || '').replace(/\s+/g, ''));
  const hasExplicitFallbackSal = Number.isFinite(salDigits) && salDigits >= 1000;
  const fallbackSalary = hasExplicitFallbackSal
    ? salDigits
    : Math.round(((fallbackCity.avgSalary || 65000) * fallbackCoeff) / 500) * 500;

  return {
    clientName: nameMatch?.[1]?.trim() || 'Иван Иванов',
    companyName: compMatch?.[1]?.replace(/[*«»"]/g, '').trim() || '',
    product: fallbackProduct,
    city: fallbackCity.name,
    cityAvgSalary: fallbackCity.avgSalary,
    phone: phoneMatch?.[0] || (tgMatch ? `@${tgMatch[1]}` : ''),
    contactType: tgMatch ? 'Telegram' : (phoneMatch ? 'Телефон' : 'Telegram'),
    department: fallbackDept,
    employeeCount: String(Math.max(2, parseInt(empMatch?.[1] || '2', 10) || 2)),
    salaryPerEmployee: String(fallbackSalary),
    salaryExplicit: hasExplicitFallbackSal,
    functionality: cleanInput,
    hasSla: slaNo ? false : (slaYes ? true : undefined),
    promoCode: '',
    comment: fallbackComment,
    summary: fallbackComment.slice(0, 180)
  };
}
