import { getDirectFileUrl } from './fileStorage';

/**
 * Универсальный хелпер для получения прямых облачных ссылок на файлы (https://file.pro-talk.ru/tgf/...)
 */

export function getCurrentOrigin(): string {
  if (typeof window !== 'undefined' && window.location) {
    return window.location.origin;
  }
  return '';
}

/**
 * Получить прямую облачную ссылку на файл по id, file_key или пути
 */
export function getFileUrl(idOrKey: number | string, slug?: string): string {
  if (!idOrKey) return '';
  if (typeof idOrKey === 'string' && (idOrKey.startsWith('http://') || idOrKey.startsWith('https://'))) {
    return idOrKey;
  }
  const direct = getDirectFileUrl(idOrKey);
  if (direct && (direct.startsWith('http://') || direct.startsWith('https://'))) {
    return direct;
  }
  if (typeof idOrKey === 'string' && idOrKey.startsWith('/')) {
    return idOrKey;
  }
  if (slug) {
    return `/file/${idOrKey}/${slug}`;
  }
  return `/file/${idOrKey}`;
}

/**
 * Получить полную прямую ссылку на файл (всегда https://...)
 */
export function getFullFileUrl(idOrKey: number | string, slug?: string): string {
  const rel = getFileUrl(idOrKey, slug);
  if (!rel) return '';
  if (rel.startsWith('http://') || rel.startsWith('https://')) {
    return rel;
  }
  const origin = getCurrentOrigin();
  return origin ? `${origin}${rel}` : rel;
}
