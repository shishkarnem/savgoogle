/**
 * SEO & GEO Helper Utilities (HTML escaping, slugify, Markdown -> Semantic HTML, FAQ extraction)
 */

export const DIRECT_LOGO_URL =
  'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQPNAo8Oj10IBklWVxwMSkNdChQeBB-flBTZhEuFz0ZEyMUKD0sKx1nVlEKfhxRRmI8TStXIAc4NRQmEVBrZVICawB2UgdrCjgNKQkRJBVyNhwhaT8nQz0CdhBRAyAcKD4sGAMiDDQMAzouHg5oB3dWCmN4.png';

export const DIRECT_OG_IMAGE_URL =
  'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQMJH0GOjgMOTE_BA9wETwiCzYmBQ95AyhoBSJLMhgZEyQdKwssKyoEUnQKdGsEfDonABIYETY4NRQmEV9uZlUAaA11VQJrCjgDAzkkAVczLRouDiMXfQxTNBdFGT8aIyw2ZyIcIQsIKjIuHhtsBXZSBGZ5T3FP.png';

export const SUPPORTED_DOMAINS = [
  'aisav.ru',
  'sav-ai.ru',
  'ai-greenland.ru',
  'savbot.ru',
  'www.savbot.ru',
  'www.sav-ai.ru',
  'www.ai-greenland.ru',
  'www.aisav.ru'
];

const CYR_TO_LAT: Record<string, string> = {
  'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e',
  'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm',
  'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
  'ф': 'f', 'х': 'h', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'sch',
  'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya'
};

export function normalizeHost(rawHost: string = ''): string {
  const clean = rawHost.split(',')[0].split(':')[0].toLowerCase().trim();
  if (clean.startsWith('www.')) {
    return clean.replace(/^www\./, '');
  }
  if (!clean || clean === 'localhost' || clean === '127.0.0.1') {
    return 'sav-ai.ru';
  }
  return clean;
}

export function escapeHtml(str: any = ''): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function stripHtmlTags(str: any = ''): string {
  return String(str ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function slugifyProduct(name: string): string {
  if (!name || typeof name !== 'string') return 'solution';
  const lower = name.toLowerCase().trim();
  let res = '';
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    if (CYR_TO_LAT[ch] !== undefined) res += CYR_TO_LAT[ch];
    else if (/[a-z0-9]/.test(ch)) res += ch;
    else if (/\s|_|-|\/|\\|\.|,/.test(ch)) {
      if (!res.endsWith('-')) res += '-';
    }
  }
  return res.replace(/^-+|-+$/g, '').replace(/-+/g, '-') || 'solution';
}

function renderInlineMarkdown(text: string): string {
  let out = escapeHtml(text);
  // Inline code
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Images inside text
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, url) => {
    const cleanUrl = escapeHtml(url.trim());
    const cleanAlt = escapeHtml(alt.trim());
    return `<figure><img src="${cleanUrl}" alt="${cleanAlt}" loading="lazy" />${cleanAlt ? `<figcaption>${cleanAlt}</figcaption>` : ''}</figure>`;
  });
  // Links
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, url) => {
    const cleanUrl = escapeHtml(url.trim());
    const isExt = /^https?:\/\//i.test(url.trim());
    return `<a href="${cleanUrl}"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  // Bold & italic
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return out;
}

/**
 * Full semantic Markdown -> HTML converter for search crawlers and AI parsers (zero truncation!)
 */
export function markdownToSemanticHtml(markdown: string = ''): string {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  let inUl = false;
  let inOl = false;
  let inCode = false;
  let codeLines: string[] = [];
  let tableRows: string[][] = [];

  const closeLists = () => {
    if (inUl) {
      html.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      html.push('</ol>');
      inOl = false;
    }
  };

  const flushTable = () => {
    if (tableRows.length === 0) return;
    const [head, ...rest] = tableRows;
    const isSeparator = (row: string[]) => row.every((c) => /^:?-+:?$/.test(c.trim()));
    const bodyRows = rest.length > 0 && isSeparator(rest[0]) ? rest.slice(1) : rest;
    html.push('<table>');
    html.push(`<thead><tr>${head.map((c) => `<th>${renderInlineMarkdown(c.trim())}</th>`).join('')}</tr></thead>`);
    if (bodyRows.length > 0) {
      html.push('<tbody>');
      for (const r of bodyRows) {
        html.push(`<tr>${r.map((c) => `<td>${renderInlineMarkdown(c.trim())}</td>`).join('')}</tr>`);
      }
      html.push('</tbody>');
    }
    html.push('</table>');
    tableRows = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (line.startsWith('```')) {
      closeLists();
      flushTable();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCode = false;
        codeLines = [];
      }
      continue;
    }

    if (inCode) {
      codeLines.push(rawLine);
      continue;
    }

    // Markdown table line
    if (line.startsWith('|') && line.endsWith('|') && line.length > 2) {
      closeLists();
      const cells = line.slice(1, -1).split('|');
      tableRows.push(cells);
      continue;
    } else {
      flushTable();
    }

    if (!line) {
      closeLists();
      continue;
    }

    // Standalone image line
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      closeLists();
      const alt = escapeHtml(imgMatch[1].trim());
      const src = escapeHtml(imgMatch[2].trim());
      html.push(`<figure><img src="${src}" alt="${alt}" />${alt ? `<figcaption>${alt}</figcaption>` : ''}</figure>`);
      continue;
    }

    // Headings
    if (line.startsWith('### ')) {
      closeLists();
      html.push(`<h4>${renderInlineMarkdown(line.slice(4))}</h4>`);
      continue;
    }
    if (line.startsWith('## ')) {
      closeLists();
      html.push(`<h3>${renderInlineMarkdown(line.slice(3))}</h3>`);
      continue;
    }
    if (line.startsWith('# ')) {
      closeLists();
      html.push(`<h2>${renderInlineMarkdown(line.slice(2))}</h2>`);
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(line)) {
      closeLists();
      html.push('<hr />');
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      closeLists();
      html.push(`<blockquote><p>${renderInlineMarkdown(line.slice(2))}</p></blockquote>`);
      continue;
    }

    // Unordered list or task list
    const ulMatch = line.match(/^[-*+]\s+(.*)$/);
    if (ulMatch) {
      if (inOl) {
        html.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        html.push('<ul>');
        inUl = true;
      }
      const itemText = ulMatch[1].replace(/^\[[ xX]\]\s+/, '');
      html.push(`<li>${renderInlineMarkdown(itemText)}</li>`);
      continue;
    }

    // Ordered list
    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (inUl) {
        html.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        html.push('<ol>');
        inOl = true;
      }
      html.push(`<li>${renderInlineMarkdown(olMatch[1])}</li>`);
      continue;
    }

    closeLists();
    html.push(`<p>${renderInlineMarkdown(line)}</p>`);
  }

  closeLists();
  flushTable();
  if (inCode && codeLines.length > 0) {
    html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }

  return html.join('\n');
}

export interface FaqEntry {
  question: string;
  answer: string;
}

/**
 * Extracts question-answer pairs from Markdown headings/bold lines ending with "?" for FAQPage JSON-LD
 */
export function extractFaqFromMarkdown(markdown: string = ''): FaqEntry[] {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const faqs: FaqEntry[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const hMatch = line.match(/^(?:#{2,4}|\*\*)\s*([^*\n]+?\?)\s*(?:\*\*)?$/);
    if (hMatch) {
      const q = hMatch[1].trim();
      const answerParts: string[] = [];
      for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
        const nextLine = lines[j].trim();
        if (!nextLine) {
          if (answerParts.length > 0) break;
          continue;
        }
        if (/^#{1,4}\s/.test(nextLine) || /^\|/.test(nextLine) || /^!\[/.test(nextLine)) break;
        answerParts.push(nextLine.replace(/^[-*+]\s+/, '').replace(/\*\*/g, ''));
      }
      const answer = answerParts.join(' ').trim();
      if (q.length > 8 && answer.length > 20) {
        faqs.push({ question: q, answer: answer.slice(0, 450) });
      }
    }
    if (faqs.length >= 6) break;
  }

  return faqs;
}
