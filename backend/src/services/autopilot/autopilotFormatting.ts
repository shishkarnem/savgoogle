import type { MemePost } from './autopilotConfig';

export interface MemeSingleJsonResponse {
  h1: string;
  h2: string;
  text: string;
  image_prompt: string;
}

export function synthesizeSteampunkImagePrompt(
  memeText: string,
  targetAudience: 'clients' | 'partners'
): string {
  let visualScene = '';
  const lower = (memeText || '').toLowerCase();

  if (
    targetAudience === 'partners' ||
    lower.includes('партнер') ||
    lower.includes('пассивн') ||
    lower.includes('процент') ||
    lower.includes('доход')
  ) {
    visualScene =
      'стимпанк робот в круглых латунных гоглах с довольной улыбкой сидит в роскошном кожаном кресле с золотыми шестеренками, любуясь парящими стеклянными сферами с растущими золотыми монетами пассивного дохода и автоматическими сделками';
  } else if (lower.includes('excel') || lower.includes('таблиц') || lower.includes('формул')) {
    visualScene =
      'стимпанк робот в круглых медных гоглах невозмутимо пьет кофе за парящей стеклянной консолью с графиками прибыли, в то время как рядом комично высится гигантская бумажная башня светящихся таблиц Excel и ночных отчетов';
  } else if (lower.includes('ноч') || lower.includes('3 час') || lower.includes('сна') || lower.includes('перезвон') || lower.includes('утро')) {
    visualScene =
      'стимпанк робот в круглых золотых гоглах бодро управляет светящимися рычагами автоматизации у панорамного ночного окна в стиле Liquid Glass, моментально перехватывая летящие золотые сообщения клиентов';
  } else if (lower.includes('выгор') || lower.includes('обед') || lower.includes('рутин') || lower.includes('устал')) {
    visualScene =
      'стимпанк робот в круглых полированных гоглах галантно наливает свежий эспрессо за высокотехнологичным прозрачным столом, пока роботизированные манипуляторы за доли секунды закрывают клиентские сделки на голографических экранах';
  } else {
    visualScene =
      'харизматичный стимпанк робот в круглых полированных золотых гоглах и белом глянцевом корпусе управляет золотым пультом автоматизации продаж, с улыбкой демонстрируя витрину цифровых ИИ-ассистентов и растущие золотые графики прибыли';
  }

  return `Высокодетализированный кинематографичный сатирический стимпанк-арт формата 16:9. В центре сюжета — харизматичный стимпанк робот в круглых гоглах из полированного золота и бронзы, корпусе из премиального белого глянцевого пластика с элементами из полированного золота и портупеей из тисненой коричневой кожи. Сюжет сцены по мотивам бизнес-мема: ${visualScene}. Атмосфера офиса будущего в стиле Apple Liquid Glass, мягкий кинематографичный свет золотого часа, объемная детализация, без постороннего текста и без надписей на изображении.`;
}

export async function generateMemeImagePromptFromMemeText(
  memeText: string,
  targetAudience: 'clients' | 'partners',
  _unusedChatId?: string
): Promise<string> {
  return synthesizeSteampunkImagePrompt(memeText, targetAudience);
}

export function parseMemeJsonResponse(rawText: string): Partial<MemeSingleJsonResponse> | null {
  if (!rawText) return null;
  let text = rawText.trim();

  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  }

  const startIdx = text.indexOf('{');
  const lastIdx = text.lastIndexOf('}');
  if (startIdx !== -1 && lastIdx > startIdx) {
    try {
      const jsonStr = text.substring(startIdx, lastIdx + 1);
      const parsed = JSON.parse(jsonStr);
      if (typeof parsed === 'object' && parsed !== null) {
        return parsed;
      }
    } catch (_) {}
  }
  return null;
}

export function extractOrGenerateMemeHooks(
  textRich: string,
  targetAudience: 'clients' | 'partners'
): { h1: string; h2: string } {
  const lower = (textRich || '').toLowerCase();
  let h1 = '';
  let h2 = '';

  if (targetAudience === 'partners') {
    if (lower.includes('ведро') || lower.includes('воду')) {
      h1 = 'Дожимать клиентов вручную — как носить воду в дырявом ведре';
      h2 = 'Пассивный доход любит тех, чьи роботы не спят';
    } else if (lower.includes('процент') || lower.includes('выплат') || lower.includes('доход')) {
      h1 = 'Пока город спит: робот закрывает сделки и начисляет процент';
      h2 = 'Как получать партнерские выплаты без ночных переписок';
    } else if (lower.includes('охранять') || lower.includes('чат')) {
      h1 = 'Пассивный доход для тех, кто устал охранять чаты 24/7';
      h2 = 'ИИ-продавец закрывает клиентов, пока вы отдыхаете';
    } else if (lower.includes('партнер')) {
      h1 = 'Хроники партнерского спокойствия: когда за сделку платит алгоритм';
      h2 = 'Автоматизация продаж, которая работает на ваш баланс';
    } else {
      h1 = 'Деньги любят автоматизацию: умный процент для партнеров SAV AI';
      h2 = 'Роботы на боевом дежурстве без выходных и выгорания';
    }
  } else {
    if (lower.includes('excel') || lower.includes('таблиц')) {
      h1 = 'Когда Excel открылся, а предприниматель — уже нет';
      h2 = 'ИИ-продавец SAV AI закрывает сделки вместо ночных таблиц';
    } else if (lower.includes('ноч') || lower.includes('3 час') || lower.includes('сна')) {
      h1 = 'Клиент написал в три часа ночи: спасение продаж без ночных смен';
      h2 = 'Железный продавец отвечает за 0.4 секунды и ведет к оплате';
    } else if (lower.includes('обед') || lower.includes('кофе') || lower.includes('уход')) {
      h1 = 'ИИ-продавец не уходит на обед и не путает «срочно» со «скидкой»';
      h2 = 'Бизнес на автопилоте: ни одной потерянной заявки';
    } else if (lower.includes('рутин') || lower.includes('выгор')) {
      h1 = 'Рутина крадет прибыль: железный продавец возвращает время';
      h2 = 'Автоматическая квалификация и бронь встреч 24/7';
    } else if (lower.includes('дожим') || lower.includes('заявк')) {
      h1 = 'Потерянные заявки в чатах: почему робот дожимает быстрее';
      h2 = 'Мгновенный ответ клиенту и дожим до результата';
    } else {
      h1 = 'Утро доброе, бизнес непобедимый: ИИ на боевом дежурстве';
      h2 = 'Легкость и прибыль от внедрения ИИ-продавца SAV AI';
    }
  }

  return { h1, h2 };
}

export function extractOrGenerateMemeHookTitle(textRich: string, targetAudience: 'clients' | 'partners'): string {
  return extractOrGenerateMemeHooks(textRich, targetAudience).h1;
}

export function extractHooksForDisplay(post: {
  title?: string;
  subtitle?: string | null;
  text_rich: string;
  target_audience: 'clients' | 'partners';
}): { h1: string; h2: string; cleanText: string } {
  const hooks = extractOrGenerateMemeHooks(post.text_rich, post.target_audience);
  const h1 =
    post.title && !post.title.includes('Мем-напоминание') && !post.title.includes('предпросмотр')
      ? post.title
      : hooks.h1;
  const h2 =
    post.subtitle && post.subtitle.trim().length > 0 && !post.subtitle.includes('Мем-напоминание')
      ? post.subtitle.trim()
      : hooks.h2;

  let cleanBody = (post.text_rich || '').trim();
  cleanBody = cleanBody.replace(/^#+\s+[^\n]+\n*/gm, '');
  cleanBody = cleanBody.replace(/^[☕🔔✨💼🚀🎯].*напоминание.*\n*/gim, '');
  cleanBody = cleanBody.replace(/^.*тестовый предпросмотр.*\n*/gim, '');
  cleanBody = cleanBody.replace(/^.*аудитория:.*\n*/gim, '');

  if (cleanBody.toLowerCase().startsWith(h1.toLowerCase())) {
    cleanBody = cleanBody.slice(h1.length).trim();
  }

  return { h1, h2, cleanText: cleanBody };
}

export function formatMemeRichMessage(
  post: {
    title?: string;
    subtitle?: string | null;
    text_rich: string;
    image_url?: string | null;
    target_audience: 'clients' | 'partners';
  },
  options: { isTest?: boolean; adminChatId?: string; botUsername?: string } = {}
): string {
  const { h1, h2, cleanText } = extractHooksForDisplay(post);
  const parts: string[] = [`# ${h1}`, ''];

  if (post.image_url) {
    parts.push(`![${h1}](${post.image_url})`);
    parts.push('');
  }

  parts.push(`## ${h2}`);
  parts.push('');
  parts.push(cleanText);

  if (options.isTest) {
    parts.push('');
    parts.push(
      `Тестовый предпросмотр для администратора (${options.adminChatId || '169262990'}) · ${options.botUsername || ''}`
    );
  }

  return parts.join('\n');
}

function escapeTelegramHtml(input: string = ''): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inlineMarkdownToTelegramHtml(raw: string = ''): string {
  let out = escapeTelegramHtml(raw);
  // Inline code
  out = out.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  // Markdown links
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|tg:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
  // Bold **...**
  out = out.replace(/\*\*([^*]+?)\*\*/g, '<b>$1</b>');
  // Underline __...__
  out = out.replace(/(?<![a-zA-Z0-9_@])__([^_]+?)__(?![a-zA-Z0-9_])/g, '<u>$1</u>');
  // Italic *...*
  out = out.replace(/\*([^*\n]+?)\*/g, '<i>$1</i>');
  // Italic _..._ only at word boundaries (never inside @bot_name)
  out = out.replace(/(?<![a-zA-Z0-9_@\/])_([^_\n]+?)_(?![a-zA-Z0-9_])/g, '<i>$1</i>');
  return out;
}

export function formatMemeTelegramRichHtml(
  post: {
    title?: string;
    subtitle?: string | null;
    text_rich: string;
    image_url?: string | null;
    target_audience: 'clients' | 'partners';
  },
  options: {
    isTest?: boolean;
    adminChatId?: string;
    botUsername?: string;
    fallbackBotUsed?: boolean;
    hasPhoto?: boolean;
  } = {}
): string {
  const { h1, h2, cleanText } = extractHooksForDisplay(post);
  const audienceLabel = post.target_audience === 'partners' ? 'Партнёры' : 'Клиенты';
  const blocks: string[] = [];

  blocks.push(`<h3>${escapeTelegramHtml(h1)}</h3>`);

  if (options.hasPhoto) {
    blocks.push(`<figure><img src="tg://photo?id=hero_photo" alt="${escapeTelegramHtml(h1)}" /></figure>`);
  }

  if (h2) {
    blocks.push(`<p><b>${escapeTelegramHtml(h2)}</b></p>`);
  }

  const normalizedBody = String(cleanText || '')
    .replace(/\r\n/g, '\n')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .trim();

  const rawParagraphs = normalizedBody.split(/\n{2,}/);
  for (const para of rawParagraphs) {
    const lines = para
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0 && !/^[-*_]{3,}$/.test(l.trim()));
    if (lines.length === 0) continue;

    if (lines.every((l) => l.trim().startsWith('>'))) {
      const inner = lines.map((l) => inlineMarkdownToTelegramHtml(l.trim().replace(/^>\s?/, ''))).join('\n');
      blocks.push(`<blockquote>${inner}</blockquote>`);
    } else {
      const inner = lines.map((l) => inlineMarkdownToTelegramHtml(l.trim())).join('\n');
      blocks.push(`<p>${inner}</p>`);
    }
  }

  if (options.isTest) {
    const adminId = escapeTelegramHtml(options.adminChatId || '169262990');
    const botName = escapeTelegramHtml(
      options.botUsername || (post.target_audience === 'partners' ? '@SAVPartnerBot' : '@SAV_AI_Sales_Bot')
    );
    const fbNote = options.fallbackBotUsed ? ' (отправлено через резервного бота)' : '';
    blocks.push(`<p><i>🧪 Тест (${audienceLabel}) · ID ${adminId} · ${botName}${fbNote}</i></p>`);
  }

  return blocks.join('\n');
}

export function formatMemeTelegramCaptionHtml(
  post: {
    title?: string;
    subtitle?: string | null;
    text_rich: string;
    image_url?: string | null;
    target_audience: 'clients' | 'partners';
  },
  options: {
    isTest?: boolean;
    adminChatId?: string;
    botUsername?: string;
    fallbackBotUsed?: boolean;
  } = {}
): string {
  const { h1, h2, cleanText } = extractHooksForDisplay(post);
  const audienceLabel = post.target_audience === 'partners' ? 'Партнёры' : 'Клиенты';
  const bodyLines = String(cleanText || '')
    .replace(/\r\n/g, '\n')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .split('\n')
    .map((l) => {
      const t = l.trim();
      if (!t) return '';
      if (t.startsWith('>')) {
        return `<i>${inlineMarkdownToTelegramHtml(t.replace(/^>\s?/, ''))}</i>`;
      }
      return inlineMarkdownToTelegramHtml(t);
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const header = `<b>${escapeTelegramHtml(h1)}</b>${h2 ? `\n\n<b>${escapeTelegramHtml(h2)}</b>` : ''}`;
  const footer = options.isTest
    ? `\n\n<i>🧪 Тест (${audienceLabel}) · ID ${escapeTelegramHtml(options.adminChatId || '169262990')} · ${escapeTelegramHtml(options.botUsername || '')}${options.fallbackBotUsed ? ' (резервный бот)' : ''}</i>`
    : '';

  const maxBodyLen = Math.max(120, 980 - header.length - footer.length - 4);
  const truncatedBody =
    bodyLines.length > maxBodyLen ? `${bodyLines.slice(0, maxBodyLen - 3).trimEnd()}...` : bodyLines;

  return `${header}\n\n${truncatedBody}${footer}`.slice(0, 1020);
}

const emailSendLog: number[] = [];

export function checkEmailRateLimit(): { allowed: boolean; retryAfterMs?: number } {
  const now = Date.now();
  while (emailSendLog.length > 0 && emailSendLog[0] < now - 3600000) {
    emailSendLog.shift();
  }
  if (emailSendLog.length >= 60) {
    const oldestInHour = emailSendLog[0];
    return { allowed: false, retryAfterMs: Math.max(1000, oldestInHour + 3600000 - now) };
  }
  const inLastMinute = emailSendLog.filter(ts => ts > now - 60000).length;
  if (inLastMinute >= 3) {
    return { allowed: false, retryAfterMs: 20000 };
  }
  return { allowed: true };
}

export function recordEmailSentTimestamp() {
  emailSendLog.push(Date.now());
}

export function removeForbiddenCapsLock(text: string): string {
  if (!text) return '';
  return text.replace(/(?<![а-яА-Яa-zA-ZёЁ0-9])([А-ЯЁA-Z]{3,})(?![а-яА-Яa-zA-ZёЁ0-9])/gu, match => {
    const upper = match.toUpperCase();
    if (
      upper === 'SAV' ||
      upper === 'AI' ||
      upper === 'ООО' ||
      upper === 'CRM' ||
      upper === 'SMS' ||
      upper === 'SMTP' ||
      upper === 'MSK' ||
      upper === 'МСК'
    ) {
      return match;
    }
    return match.charAt(0).toUpperCase() + match.slice(1).toLowerCase();
  });
}

export function beautifyMemeBodyHtml(rawText: string): string {
  if (!rawText) return '';

  let cleaned = removeForbiddenCapsLock(rawText.trim());
  cleaned = cleaned.replace(/^#+\s+[^\n]+\n*/gm, '');

  const lines = cleaned.split('\n');
  const resultBlocks: string[] = [];
  let currentParagraphLines: string[] = [];

  const formatInlineStyles = (str: string) =>
    str
      .replace(
        /\*\*([^*]+?)\*\*/g,
        '<strong style="color:#ffffff; font-weight:700; text-shadow:0 0 10px rgba(251,191,36,0.45); border-bottom:1px dotted rgba(212,175,55,0.6); padding-bottom:1px;">$1</strong>'
      )
      .replace(/\*([^*]+?)\*/g, '<em style="color:#fde68a; font-style:italic;">$1</em>');

  const flushParagraph = () => {
    if (currentParagraphLines.length > 0) {
      const paragraphText = currentParagraphLines.join('<br/>').trim();
      if (paragraphText) {
        const formatted = formatInlineStyles(paragraphText);
        resultBlocks.push(`
          <p style="margin:0 0 16px 0; font-size:15px; line-height:1.75; color:#e4d8cb; letter-spacing:0.15px;">
            ${formatted}
          </p>
        `);
      }
      currentParagraphLines = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      flushParagraph();
      continue;
    }

    const lowerLine = trimmed.toLowerCase();
    if (
      lowerLine.includes('нажмите кнопку') ||
      lowerLine.includes('кнопк') ||
      lowerLine.includes('жми') ||
      lowerLine.includes('переходи по кнопке')
    ) {
      flushParagraph();
      const formattedCta = trimmed
        .replace(
          /\*\*([^*]+?)\*\*/g,
          '<strong style="color:#ffd700; font-weight:800; text-shadow:0 0 14px rgba(251,191,36,0.6); border-bottom:1px dotted rgba(212,175,55,0.8); padding-bottom:1px;">$1</strong>'
        )
        .replace(/\*([^*]+?)\*/g, '<em style="color:#fde68a;">$1</em>');

      resultBlocks.push(`
        <div style="margin:20px 0 14px 0; padding:14px 18px; background:linear-gradient(135deg, rgba(212,175,55,0.18) 0%, rgba(212,175,55,0.05) 100%); border:1px solid rgba(212,175,55,0.45); border-radius:14px; text-align:center;">
          <span style="font-size:15px; color:#fffbeb; font-weight:600; line-height:1.6; letter-spacing:0.2px;">
            ⚙ ${formattedCta}
          </span>
        </div>
      `);
      continue;
    }

    if (
      (trimmed.startsWith('«') && (trimmed.endsWith('»') || trimmed.includes('» —') || trimmed.includes('» -'))) ||
      trimmed.startsWith('— «') ||
      trimmed.startsWith('- «') ||
      (trimmed.startsWith('"') && trimmed.includes('":'))
    ) {
      flushParagraph();
      const formattedQuote = formatInlineStyles(trimmed);
      resultBlocks.push(`
        <div style="margin:16px 0; padding:12px 18px; border-left:3px solid #d4af37; background:linear-gradient(90deg, rgba(212,175,55,0.14) 0%, rgba(212,175,55,0.03) 100%); border-radius:0 14px 14px 0; color:#fffbeb; font-size:15px; line-height:1.7; font-style:italic;">
          ${formattedQuote}
        </div>
      `);
      continue;
    }

    const bulletMatch = trimmed.match(/^([•\-\*]|\d+\.)\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      const itemContent = formatInlineStyles(bulletMatch[2]);
      resultBlocks.push(`
        <div style="display:table; width:100%; margin:8px 0; padding:8px 14px; background:rgba(212,175,55,0.06); border:1px solid rgba(212,175,55,0.22); border-radius:12px;">
          <div style="display:table-cell; vertical-align:top; width:24px; padding-top:2px;">
            <span style="display:inline-block; color:#fbbf24; font-size:14px; line-height:1;">⚙</span>
          </div>
          <div style="display:table-cell; vertical-align:top; font-size:15px; line-height:1.65; color:#f5ece2;">
            ${itemContent}
          </div>
        </div>
      `);
      continue;
    }

    currentParagraphLines.push(trimmed);
  }

  flushParagraph();
  return resultBlocks.join('');
}

export function formatMemeEmailHtml(
  post: MemePost,
  recipientEmail: string,
  recipientName?: string,
  options: { isTest?: boolean } = {}
): { html: string; text: string; subject: string } {
  const hooks = extractHooksForDisplay(post);
  const appBaseUrl = process.env.APP_URL || 'https://rent-rop.com';
  const cleanEmail = recipientEmail.trim().toLowerCase();
  const unsubscribeUrl = `${appBaseUrl}/api/meme-autopilot/unsubscribe?email=${encodeURIComponent(cleanEmail)}`;
  const isPartners = post.target_audience === 'partners';

  const primaryButtonText = isPartners ? '✨ Твой ИИ-Партнер' : '🚀 Хочу ИИ-бизнес';
  const primaryButtonUrl = isPartners
    ? 'https://t.me/SAVPartnerBot/app?startapp=crm'
    : 'https://t.me/SAV_AI_Sales_Bot/app?startapp=calc';

  const secondaryButtonText = isPartners ? '💼 Партнерский кабинет' : '🌐 Открыть SAV AI';
  const secondaryButtonUrl = isPartners ? 'https://savbot.ru/partner' : 'https://savbot.ru';

  const audienceBadgeText = isPartners ? 'Партнерская сеть и пассивный доход' : 'Автопилот бизнес-решений и продаж';

  const subject = options.isTest
    ? `[Тест рассылки] ${hooks.h1 || post.title || 'SAV AI — Бизнес на автопилоте'}`
    : `${hooks.h1 || post.title || 'SAV AI — Аналитика и бизнес на автопилоте'}`;

  const textBody = `${hooks.h1}\n\n${hooks.h2}\n\n${hooks.cleanText}\n\n${primaryButtonText}: ${primaryButtonUrl}\n${secondaryButtonText}: ${secondaryButtonUrl}\n\nОтписаться от рассылки: ${unsubscribeUrl}`;

  const makeRivet = () =>
    `<span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:radial-gradient(circle at 35% 35%, #fff1a8 0%, #d4af37 40%, #875c1a 75%, #3d260a 100%); box-shadow:0 1px 3px rgba(0,0,0,0.85), inset 0 1px 1px rgba(255,255,255,0.7); border:1px solid #4a2f10; vertical-align:middle;"></span>`;

  const gearSvg = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#d4af37" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle;"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`;

  const formattedBody = beautifyMemeBodyHtml(hooks.cleanText || post.text_rich);

  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${hooks.h1}</title>
  <style>
    @keyframes smokeDrift {
      0% { opacity: 0.88; text-shadow: 0 0 12px rgba(251,191,36,0.3); }
      50% { opacity: 1; text-shadow: 0 0 24px rgba(251,191,36,0.55), 0 0 35px rgba(212,175,55,0.25); }
      100% { opacity: 0.88; text-shadow: 0 0 12px rgba(251,191,36,0.3); }
    }
    @keyframes gearSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    .gear-animate { display: inline-block; animation: gearSpin 24s linear infinite; }
    .smoke-title { animation: smokeDrift 4s ease-in-out infinite; }
    .glass-btn:hover { opacity: 0.95; transform: translateY(-1px); }
    @media only screen and (max-width: 620px) {
      .responsive-container { width: 100% !important; border-radius: 16px !important; padding: 20px 14px !important; }
      .btn-stack { display: block !important; width: 100% !important; margin: 8px 0 !important; box-sizing: border-box !important; }
    }
  </style>
</head>
<body style="margin:0; padding:28px 10px; background-color:#180b06; background:radial-gradient(circle at 50% 25%, #36170a 0%, #1e0d05 55%, #0f0502 100%); font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color:#f4ece2; -webkit-font-smoothing:antialiased;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:620px; margin:0 auto; background:transparent;">
    <tr>
      <td style="background:transparent;">
        <div class="responsive-container" style="position:relative; background:radial-gradient(ellipse at 50% 12%, rgba(68, 32, 16, 0.96) 0%, rgba(36, 16, 8, 0.98) 60%, rgba(20, 8, 4, 0.99) 100%); border:1px solid rgba(245, 197, 66, 0.35); border-radius:24px; padding:30px 24px; box-shadow:0 25px 60px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.2), 0 0 40px rgba(68, 32, 16, 0.4);">
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:14px; background:transparent;">
            <tr><td align="left" style="width:50%; background:transparent;">${makeRivet()}</td><td align="right" style="width:50%; background:transparent;">${makeRivet()}</td></tr>
          </table>
          <div style="text-align:center; padding-bottom:18px; border-bottom:1px solid rgba(255,255,255,0.12); background:transparent;">
            <table align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto; background:transparent;">
              <tr>
                <td style="padding:0 8px; background:transparent;" class="gear-animate">${gearSvg}</td>
                <td style="padding:0 12px; text-align:center; background:transparent;">
                  <div style="font-size:26px; font-weight:800; letter-spacing:2px; color:#ffffff; text-shadow:0 0 20px rgba(255,255,255,0.5), 0 2px 8px rgba(0,0,0,0.9); background:transparent;">SAV AI</div>
                  <div style="font-size:14px; font-weight:500; color:#fbbf24; margin-top:4px; letter-spacing:0.3px; background:transparent;">${audienceBadgeText}</div>
                </td>
                <td style="padding:0 8px; background:transparent;" class="gear-animate">${gearSvg}</td>
              </tr>
            </table>
          </div>
          <div style="margin:24px 0 16px 0; text-align:center; background:transparent;">
            <h1 class="smoke-title" style="margin:0; font-size:23px; line-height:1.35; font-weight:800; color:#fbbf24; text-shadow:0 2px 14px rgba(251,191,36,0.35); letter-spacing:-0.2px; background:transparent;">${hooks.h1}</h1>
          </div>
          ${
            post.image_url
              ? `<div style="margin:20px 0; position:relative; background:radial-gradient(ellipse at 50% 20%, rgba(50, 23, 11, 0.9) 0%, rgba(24, 10, 5, 0.95) 100%); border:1px solid rgba(245, 197, 66, 0.25); border-radius:18px; padding:8px; box-shadow:0 12px 30px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.15);">
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:6px; background:transparent;"><tr><td align="left" style="width:50%;">${makeRivet()}</td><td align="right" style="width:50%;">${makeRivet()}</td></tr></table>
            <img src="${post.image_url}" alt="${hooks.h1}" style="width:100%; max-width:554px; height:auto; border-radius:12px; border:1px solid rgba(255,255,255,0.12); display:block; margin:0 auto;" />
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:6px; background:transparent;"><tr><td align="left" style="width:50%;">${makeRivet()}</td><td align="right" style="width:50%;">${makeRivet()}</td></tr></table>
          </div>`
              : ''
          }
          <div style="margin:18px 0; text-align:center; background:transparent;">
            <h2 style="margin:0; font-size:16px; line-height:1.45; font-weight:600; color:#ffffff; text-shadow:0 1px 6px rgba(0,0,0,0.7); letter-spacing:0.1px; background:transparent;">${hooks.h2}</h2>
          </div>
          <div style="margin:22px 0; position:relative; background:radial-gradient(ellipse at 50% 15%, rgba(46, 21, 10, 0.92) 0%, rgba(22, 9, 4, 0.96) 100%); border:1px solid rgba(245, 197, 66, 0.22); border-radius:18px; padding:22px 20px; box-shadow:inset 0 2px 8px rgba(0,0,0,0.7), 0 4px 20px rgba(28, 12, 6, 0.45);">
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:12px;"><tr><td align="left" style="width:50%;">${makeRivet()}</td><td align="right" style="width:50%;">${makeRivet()}</td></tr></table>
            <div style="font-size:15px; line-height:1.75; color:#e4d8cb; background:transparent;">${formattedBody}</div>
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;"><tr><td align="left" style="width:50%;">${makeRivet()}</td><td align="right" style="width:50%;">${makeRivet()}</td></tr></table>
          </div>
          <div style="margin:28px 0 18px 0; text-align:center; background:transparent;">
            <a href="${primaryButtonUrl}" class="glass-btn btn-stack" style="display:inline-block; padding:15px 28px; background:linear-gradient(135deg, rgba(212, 175, 55, 0.3) 0%, rgba(180, 130, 40, 0.15) 100%); border:1px solid rgba(245, 197, 66, 0.65); border-radius:14px; color:#ffffff; text-decoration:none; font-weight:700; font-size:15px; margin:6px; box-shadow:0 8px 24px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.3);">${primaryButtonText}</a>
            <a href="${secondaryButtonUrl}" class="glass-btn btn-stack" style="display:inline-block; padding:15px 26px; background:linear-gradient(135deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.04) 100%); border:1px solid rgba(255, 255, 255, 0.32); border-radius:14px; color:#ffffff; text-decoration:none; font-weight:600; font-size:14px; margin:6px; box-shadow:0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.2);">${secondaryButtonText}</a>
          </div>
          <div style="margin-top:34px; padding-top:22px; border-top:1px solid rgba(245,197,66,0.2); text-align:center; background:transparent;">
            <p style="margin:0 0 12px 0; font-size:14px; color:#e4d8cb; line-height:1.6;">
              ${recipientName ? `${recipientName}, вы` : 'Вы'} получили это сообщение, так как указали почту при регистрации или заполнении заявки на платформе SAV AI / ООО «РентРоп».
            </p>
            <p style="margin:0 0 16px 0; font-size:14px;">
              <a href="${unsubscribeUrl}" style="display:inline-block; padding:10px 22px; background:linear-gradient(135deg, rgba(68, 32, 16, 0.75) 0%, rgba(36, 16, 8, 0.85) 100%); border:1px solid rgba(245, 197, 66, 0.4); border-radius:12px; color:#ffffff; text-decoration:none; font-size:14px; font-weight:600; box-shadow:0 4px 12px rgba(0,0,0,0.5);">Отписаться от рассылки в 1 клик</a>
            </p>
            <div style="margin-top:16px; font-size:14px; color:#fbbf24; letter-spacing:0.3px; font-weight:500;">© 2026 SAV AI • ООО «РентРоп» • Все права защищены</div>
          </div>
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px;"><tr><td align="left" style="width:50%;">${makeRivet()}</td><td align="right" style="width:50%;">${makeRivet()}</td></tr></table>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { html, text: textBody, subject };
}
