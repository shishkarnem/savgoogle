export function formatTelegramAssignment(raw: string): string {
  if (!raw) return '';
  return formatTelegramAssignmentBlock(raw);
}

/**
 * Format Technical Assignment into Telegram-native collapsible blockquote expandable.
 */
export function formatTelegramAssignmentBlock(raw: string): string {
  if (!raw) return '';
  let text = String(raw).trim();

  text = text.replace(/<\/?details[^>]*>/gi, '');
  text = text.replace(/<\/?summary[^>]*>/gi, '');
  text = text.replace(/\f/g, '\n');
  text = text.replace(/<!--\s*page\s*break\s*-->/gi, '');
  text = text.replace(/<div[^>]*page-break[^>]*>[\s\S]*?<\/div>/gi, '');
  text = text.replace(/<br[^>]*page-break[^>]*\/?>/gi, '');
  text = text.replace(/\[\s*Разрыв\s+страницы\s*\]/gi, '');
  text = text.replace(/^[-—_]{3,}\s*(?:Разрыв\s+страницы)?\s*[-—_]{3,}$/gim, '');
  text = text.replace(/^(?:\s*[-*_]\s*){3,}$/gm, '');
  text = text.replace(/([;\,])\s*$/gm, '');
  text = text.replace(/^\|\s*\*\*?(.*?)\*\*?_?$/gm, '> **$1**');
  text = text.replace(/^\|\s*(.*?)$/gm, '> $1');
  text = text.replace(/^_+(#+\s+.*?)_+$/gm, '$1');
  text = text.replace(/^_+(#+\s+.*?)$/gm, '$1');
  text = text.replace(/^>([^\s>])/gm, '> $1');
  text = text.replace(/^•\s*/gm, '- ');
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  return `<details open>\n<summary>📋Техническое задание</summary>\n\n${text}\n\n</details>`;
}

export function splitTextIntoTelegramChunks(text: string, maxChunkLen: number = 3800): string[] {
  if (!text || text.length <= maxChunkLen) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > maxChunkLen) {
    let splitIdx = remaining.lastIndexOf('\n\n', maxChunkLen);
    if (splitIdx === -1 || splitIdx < maxChunkLen * 0.4) {
      splitIdx = remaining.lastIndexOf('\n', maxChunkLen);
    }
    if (splitIdx === -1 || splitIdx < maxChunkLen * 0.4) {
      splitIdx = remaining.lastIndexOf('. ', maxChunkLen);
    }
    if (splitIdx === -1 || splitIdx < maxChunkLen * 0.4) {
      splitIdx = maxChunkLen;
    }
    chunks.push(remaining.substring(0, splitIdx).trim());
    remaining = remaining.substring(splitIdx).trim();
  }
  if (remaining.length > 0) {
    chunks.push(remaining);
  }
  return chunks;
}

export function splitTzIntoExpandableTelegramBlocks(rawTz: string, maxLen: number = 3200): string[] {
  if (!rawTz) return [];
  const fullBlock = formatTelegramAssignmentBlock(rawTz);
  if (fullBlock.length <= maxLen) {
    return [fullBlock];
  }

  const inner = fullBlock
    .replace(/^<details[^>]*>\s*<summary>.*?<\/summary>/i, '')
    .replace(/<\/details>$/i, '')
    .trim();
  const rawChunks = splitTextIntoTelegramChunks(inner, maxLen - 80);
  return rawChunks.map(c => `<details open>\n<summary>📋Техническое задание</summary>\n\n${c}\n\n</details>`);
}

export function htmlToTelegramRichMarkdown(htmlOrText: string): string {
  if (!htmlOrText) return '';

  let text = String(htmlOrText);

  const detailsPlaceholders: string[] = [];
  text = text.replace(/<details[^>]*>\s*<summary>(.*?)<\/summary>\s*([\s\S]*?)<\/details>/gi, (_, sum, content) => {
    const idx = detailsPlaceholders.length;
    detailsPlaceholders.push(`<details open>\n<summary>${sum.trim()}</summary>\n\n${content.trim()}\n\n</details>`);
    return `___DETAILS_PLACEHOLDER_${idx}___`;
  });

  text = text
    .replace(/<h1>([\s\S]*?)<\/h1>/gi, '\n# $1\n\n')
    .replace(/<h2>([\s\S]*?)<\/h2>/gi, '\n## $1\n\n')
    .replace(/<h3>([\s\S]*?)<\/h3>/gi, '\n### $1\n\n')
    .replace(/<b>([\s\S]*?)<\/b>/gi, '**$1**')
    .replace(/<strong>([\s\S]*?)<\/strong>/gi, '**$1**')
    .replace(/<i>([\s\S]*?)<\/i>/gi, '_$1_')
    .replace(/<em>([\s\S]*?)<\/em>/gi, '_$1_')
    .replace(/<code>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<pre><code>([\s\S]*?)<\/code><\/pre>/gi, '```\n$1\n```')
    .replace(/<blockquote\s*expandable\s*>([\s\S]*?)<\/blockquote>/gi, '> $1\n')
    .replace(/<blockquote>([\s\S]*?)<\/blockquote>/gi, '> $1\n')
    .replace(/<a\s+href="([^"]+)">([\s\S]*?)<\/a>/gi, (_, url, label) => {
      const cleanLabel = label.replace(/<[^>]+>/g, '').trim();
      if (!cleanLabel || cleanLabel === '&#8205;') return '';
      return `[${cleanLabel}](${url})`;
    })
    .replace(/<br\s*\/?>/gi, '\n\n')
    .replace(/<p>([\s\S]*?)<\/p>/gi, '$1\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#8205;/g, '')
    .replace(/\n{3,}/g, '\n\n');

  for (let i = 0; i < detailsPlaceholders.length; i++) {
    text = text.replace(`___DETAILS_PLACEHOLDER_${i}___`, detailsPlaceholders[i]);
  }

  return text.trim();
}

export function markdownToTelegramHtml(text: string): string {
  if (!text) return '';

  let html = String(text);
  html = html.replace(/<details[^>]*>\s*<summary>(.*?)<\/summary>\s*([\s\S]*?)<\/details>/gi, '\n<blockquote expandable><b>$1</b>\n\n$2</blockquote>\n');
  html = html.replace(/^#+\s+(.*?)$/gm, '\n<b>$1</b>\n');
  html = html.replace(/^>\s*(.*?)$/gm, '<blockquote>$1</blockquote>');
  html = html.replace(/^[-*]\s+(.*?)$/gm, '• $1');
  html = html.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">&#8205;</a>');
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  html = html.replace(/(?<!\w)_([^_]+)_(?!\w)/g, '<i>$1</i>');
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  return html.trim();
}

export function escapeHtml(text: any): string {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatRichInlineMarkdown(escapedLine: string): string {
  return escapedLine
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(>])_([^_\n]+)_([\s.,;!?)<]|$)/g, '$1<i>$2</i>$3')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
}

/**
 * Converts mixed HTML + Markdown TZ text into strictly structured Telegram Bot API 10.1–10.3 Rich HTML
 * with proper headings, paragraphs, lists, and blockquotes (never concatenating adjacent blocks).
 */
export function richTextToTelegramHtml(raw: string): string {
  if (!raw) return '';
  let text = String(raw)
    .replace(/<\/?details[^>]*>/gi, '\n')
    .replace(/<\/?summary[^>]*>/gi, '\n')
    .replace(/\f/g, '\n')
    .replace(/<!--\s*page\s*break\s*-->/gi, '\n')
    .replace(/<div[^>]*page-break[^>]*>[\s\S]*?<\/div>/gi, '\n')
    .replace(/\[\s*Разрыв\s+страницы\s*\]/gi, '\n')
    .replace(/^[-—_]{3,}\s*(?:Разрыв\s+страницы)?\s*[-—_]{3,}$/gim, '')
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
    .replace(/<h[4-6][^>]*>([\s\S]*?)<\/h[4-6]>/gi, '\n#### $1\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1\n')
    .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, '**$1**')
    .replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, '_$1_')
    .replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, '_$1_')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|ul|ol|section|article|tr)[^>]*>/gi, '\n')
    .replace(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi, ' $1 | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/^(?:\s*[-*_]\s*){3,}$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      out.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      out.push('</ol>');
      inOl = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      closeLists();
      continue;
    }

    if (/^#\s+/.test(trimmed)) {
      closeLists();
      out.push(`<h3>${formatRichInlineMarkdown(escapeHtml(trimmed.replace(/^#\s+/, '').trim()))}</h3>`);
      continue;
    }
    if (/^##\s+/.test(trimmed)) {
      closeLists();
      out.push(`<h4>${formatRichInlineMarkdown(escapeHtml(trimmed.replace(/^##\s+/, '').trim()))}</h4>`);
      continue;
    }
    if (/^#{3,6}\s+/.test(trimmed)) {
      closeLists();
      out.push(`<h5>${formatRichInlineMarkdown(escapeHtml(trimmed.replace(/^#{3,6}\s+/, '').trim()))}</h5>`);
      continue;
    }
    if (trimmed.startsWith('>')) {
      closeLists();
      out.push(`<blockquote>${formatRichInlineMarkdown(escapeHtml(trimmed.replace(/^>\s*/, '').trim()))}</blockquote>`);
      continue;
    }
    if (/^[-*•✦🔹✅⚡📌⭐—]\s+/.test(trimmed)) {
      if (inOl) {
        out.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        out.push('<ul>');
        inUl = true;
      }
      const body = formatRichInlineMarkdown(escapeHtml(trimmed.replace(/^[-*•✦🔹✅⚡📌⭐—]\s+/, '').trim()));
      out.push(`<li>${body}</li>`);
      continue;
    }
    const numMatch = trimmed.match(/^(\d+)[\.\)]\s+(.*)$/);
    if (numMatch) {
      if (inUl) {
        out.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        out.push('<ol>');
        inOl = true;
      }
      out.push(`<li>${formatRichInlineMarkdown(escapeHtml(numMatch[2].trim()))}</li>`);
      continue;
    }

    closeLists();
    out.push(`<p>${formatRichInlineMarkdown(escapeHtml(trimmed))}</p>`);
  }
  closeLists();
  return out.join('');
}

/**
 * Formats large TZ into a collapsed Telegram Bot API <details> block safely within the 32,768 char limit.
 */
export function formatRichAssignmentDetailsHtml(rawTz: string, maxChars = 18000): string {
  if (!rawTz || !String(rawTz).trim()) return '';
  let richBody = richTextToTelegramHtml(rawTz);
  if (!richBody) return '';

  let truncated = false;
  if (richBody.length > maxChars) {
    truncated = true;
    const slice = richBody.slice(0, maxChars);
    const lastClose = Math.max(slice.lastIndexOf('</p>'), slice.lastIndexOf('</ul>'), slice.lastIndexOf('</ol>'));
    richBody = lastClose > maxChars * 0.4 ? slice.slice(0, lastClose + 5) : slice.replace(/<[^>]*$/, '');
    // Repair any unclosed list tags cleanly
    const ulOpen = (richBody.match(/<ul>/g) || []).length;
    const ulClose = (richBody.match(/<\/ul>/g) || []).length;
    const olOpen = (richBody.match(/<ol>/g) || []).length;
    const olClose = (richBody.match(/<\/ol>/g) || []).length;
    if (ulOpen > ulClose) richBody += '</ul>'.repeat(ulOpen - ulClose);
    if (olOpen > olClose) richBody += '</ol>'.repeat(olOpen - olClose);
  }

  const note = truncated ? '<p><i>Полный текст ТЗ полностью распределён по страницам в прикреплённом PDF-документе выше.</i></p>' : '';
  return `<details><summary>📋 Техническое задание (раскрыть)</summary>${richBody}${note}</details>`;
}

