import React, { useEffect } from 'react';
import { DIRECT_ASSETS, getDirectFileUrl } from '@/utils/fileStorage';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface PageSeoProps {
  title: string;
  description: string;
  keywords?: string;
  canonicalPath?: string;
  ogType?: 'website' | 'article' | 'product';
  ogImage?: string;
  publishedTime?: string;
  modifiedTime?: string;
  noindex?: boolean;
  jsonLd?: Record<string, any> | Record<string, any>[];
}

const KNOWN_PROD_DOMAINS = [
  'savbot.ru',
  'sav-ai.ru',
  'aisav.ru',
  'ai-greenland.ru',
  'aisav.online'
];

export function getCanonicalOrigin(): string {
  if (typeof window === 'undefined') return 'https://savbot.ru';
  const host = window.location.hostname.replace(/^www\./, '').toLowerCase();
  if (KNOWN_PROD_DOMAINS.includes(host)) {
    return `https://${host}`;
  }
  return window.location.origin;
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]): Record<string, any> {
  const origin = getCanonicalOrigin();
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith('http') ? item.path : `${origin}${item.path === '/' ? '' : item.path}`
    }))
  };
}

export function extractFaqFromMarkdownClient(markdown: string = ''): Array<{ question: string; answer: string }> {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const faqs: Array<{ question: string; answer: string }> = [];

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

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string | undefined) {
  if (!content) return;
  let el = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let el = document.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export const PageSeo: React.FC<PageSeoProps> = ({
  title,
  description,
  keywords,
  canonicalPath,
  ogType = 'website',
  ogImage,
  publishedTime,
  modifiedTime,
  noindex = false,
  jsonLd
}) => {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    document.title = title;

    const origin = getCanonicalOrigin();
    const pathname = canonicalPath !== undefined ? canonicalPath : window.location.pathname;
    const cleanPath = pathname === '/' ? '' : pathname.replace(/\/+$/, '');
    const canonicalUrl = `${origin}${cleanPath}`;
    const defaultSocialImage = `${origin}/icons/social/og-1200x630.jpg`;
    const resolvedImage = ogImage
      ? getDirectFileUrl(ogImage, defaultSocialImage)
      : defaultSocialImage;

    upsertCanonicalLink(canonicalUrl);
    upsertMeta('name', 'description', description);
    if (keywords) {
      upsertMeta('name', 'keywords', keywords);
    }
    upsertMeta(
      'name',
      'robots',
      noindex
        ? 'noindex, nofollow'
        : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'
    );

    // OpenGraph
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', resolvedImage);
    if (publishedTime) upsertMeta('property', 'article:published_time', publishedTime);
    if (modifiedTime) upsertMeta('property', 'article:modified_time', modifiedTime);

    // Twitter
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', resolvedImage);

    // JSON-LD Structured Data
    const scriptId = 'page-seo-jsonld';
    let scriptEl = document.getElementById(scriptId);
    if (jsonLd) {
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = scriptId;
        scriptEl.setAttribute('type', 'application/ld+json');
        document.head.appendChild(scriptEl);
      }
      const payload = Array.isArray(jsonLd)
        ? { '@context': 'https://schema.org', '@graph': jsonLd }
        : { '@context': 'https://schema.org', ...jsonLd };
      scriptEl.textContent = JSON.stringify(payload);
    } else if (scriptEl) {
      scriptEl.remove();
    }
  }, [title, description, keywords, canonicalPath, ogType, ogImage, publishedTime, modifiedTime, noindex, jsonLd]);

  return null;
};

export default PageSeo;
