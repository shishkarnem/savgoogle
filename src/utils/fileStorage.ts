/**
 * File Storage Service & Cache
 * Retrieves direct cloud URLs and metadata from BD ProTalk `file_storage` database table.
 */

export interface StorageFile {
  id: number;
  file_key: string;
  name: string;
  original_url: string;
  mime_type: string;
  file_size?: number;
  folder_id?: number | null;
  slug?: string;
  short_url?: string;
  full_url?: string;
}

declare global {
  interface Window {
    __SAV_FILE_STORAGE?: StorageFile[];
    __SAV_FILES_MAP?: Record<string, StorageFile>;
    __SAV_MODEL_BLOBS?: Record<string, string>;
    __SAV_VIDEO_BLOBS?: Record<string, string>;
  }
}

let cachedFiles: StorageFile[] | null = null;
let fetchPromise: Promise<StorageFile[]> | null = null;

export async function fetchFileStorage(force = false): Promise<StorageFile[]> {
  if (typeof window !== 'undefined' && window.__SAV_FILE_STORAGE && window.__SAV_FILE_STORAGE.length > 0 && !force) {
    return window.__SAV_FILE_STORAGE;
  }

  if (cachedFiles && !force) {
    return cachedFiles;
  }

  if (fetchPromise && !force) {
    return fetchPromise;
  }

  fetchPromise = (async () => {
    try {
      const res = await fetch('/api/files');
      if (!res.ok) {
        throw new Error(`Failed to fetch file_storage: ${res.status}`);
      }
      const data: StorageFile[] = await res.json();
      cachedFiles = data;

      if (typeof window !== 'undefined') {
        window.__SAV_FILE_STORAGE = data;
        window.__SAV_FILES_MAP = {};
        for (const file of data) {
          window.__SAV_FILES_MAP[String(file.id)] = file;
          window.__SAV_FILES_MAP[file.file_key] = file;
          if (file.slug) window.__SAV_FILES_MAP[file.slug] = file;
          if (file.name) window.__SAV_FILES_MAP[file.name] = file;
        }
      }

      return data;
    } catch (err) {
      console.warn('[FileStorage] Error fetching database files, using cached/fallback registry:', err);
      return cachedFiles || [];
    } finally {
      fetchPromise = null;
    }
  })();

  return fetchPromise;
}

/**
 * Synchronous or cached lookup of a file from file_storage
 */
export function getStorageFile(query: number | string): StorageFile | undefined {
  if (typeof window !== 'undefined' && window.__SAV_FILES_MAP) {
    const found = window.__SAV_FILES_MAP[String(query)];
    if (found) return found;
  }

  if (cachedFiles) {
    return cachedFiles.find(
      (f) =>
        f.id === query ||
        f.file_key === query ||
        f.name === query ||
        f.slug === query ||
        f.name.toLowerCase() === String(query).toLowerCase()
    );
  }

  return undefined;
}

export const DIRECT_ASSETS = {
  LOGO: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQPNAo8Oj10IBklWVxwMSkNdChQeBB-flBTZhEuFz0ZEyMUKD0sKx1nVlEKfhxRRmI8TStXIAc4NRQmEVBrZVICawB2UgdrCjgNKQkRJBVyNhwhaT8nQz0CdhBRAyAcKD4sGAMiDDQMAzouHg5oB3dWCmN4.png',
  STEAM_CITY_POSTER: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQMJH0GOjgMOTE_BA9wETwiCzYmBQ95AyhoBSJLMhgZEyQdKwssKyoEUnQKdGsEfDonABIYETY4NRQmEV9uZlUAaA11VQJrCjgDAzkkAVczLRouDiMXfQxTNBdFGT8aIyw2ZyIcIQsIKjIuHhtsBXZSBGZ5T3FP.png',
  STEAM_MOBILE_POSTER: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQMJH08OjgMPQcqGwsLazQ6A2UURQMGKhdmYSc9Ix8ZEyRVKwssKyoEUnQKegkPahQlKWgICjY4NRQmEV9uZlUAaA11VQJrCjgDAzkkAVczLRouDiMXfQxTNBdFGT8aIyw2ZyIcIQsIKjIuHhtsBXZSBGZ5T3FP.png',
  STEAM_CITY_VIDEO: 'https://file.pro-talk.ru/tgf/GhMpJwQ9JCkYKglyGHQPN2U8OjBoGysAPAJ8NxoxER0zTBZsAilbDngzPS8ZEyIPKgssKxEnDnwKcw4pdGkOCwIYFn84NRQmEVBrZVICawB2UgdrCjgNKQkRJBVyNhwhaT8nQz0CdhBRAyAcKD4sGAMiDDQMAzouHg5oB3dWCmN4.mp4',
  STEAM_MOBILE_VIDEO: 'https://file.pro-talk.ru/tgf/GhMpJwQ9JCkYKglyGHQPN2UGOjBoGzkWLwoRESseAyMIQihtCTVwCA8MIB4ZEyIOKgssKxEnDnwKdC8GbSguTjMlAgs4NRQmEVBrZVICawB2UgdrCjgNKQkRJBVyNhwhaT8nQz0CdhBRAyAcKD4sGAMiDDQMAzouHg5oB3dWCmN4.mp4',
  MODEL_ROBOT_FULL: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQPNAM8Ojt8TisDHwgKPydcbjMIYQ8HARlVF3MfDBUZEyEqND0sKxAzEWcKdD4RfmAeSy4OOzA4NRQmEVBrZVICawB2UgdrCjgNKQkRJBVyNhwhaT8nQz0CdhBRAyAcKD4sGAMiDDQMAzouHg5oB3dWCmN4.glb',
  MODEL_ROBOT_ARMOR: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQPNANjOjt8TWkjHRB8NQ8aNREBchdQJAVkJXooMzUZEyE2ND0sKxAzEWcKdBkqAAgvJgsLYRM4NRQmEVBrZVICawB2UgdrCjgNKQkRJBVyNhwhaT8nQz0CdhBRAyAcKD4sGAMiDDQMAzouHg5oB3dWCmN4.glb',
  MODEL_STEAMPUNK_HEAD: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQPNAAWOjt8Qw08IQEDazcZACElei5UNDMGGiwTLQgZEyE3ND0sKxAzEWcKeDILAB06SRcsLmY4NRQmEVBrZVICawB2UgdrCjgNKQkRJBVyNhwhaT8nQz0CdhBRAyAcKD4sGAMiDDQMAzouHg5oB3dWCmN4.glb',
  MODEL_MINI_ROBOT: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQPNAAGOjt8VxAgIy4WKwseIGMkBWt0DldhNA80I0kZEyEwND0sKxAzEWcKfyAAd2U-Nx0XC2M4NRQmEVBrZVICawB2UgdrCjgNKQkRJBVyNhwhaT8nQz0CdhBRAyAcKD4sGAMiDDQMAzouHg5oB3dWCmN4.glb',
  MS_VIOLET: 'https://file.pro-talk.ru/tgf/GTUpJwQ9JCkYKglyGHQPOXoWOi4UFSwbGhM0PAEtCBgscHRdCBgGAnkAIisZEyQxDQ0eCiMGE04KfhxVBHxmDCo_CmEpNQQeLA8YFgdnGHEWMGMtN0F3TWhmWlF1aVhSGBMqZQh2ChAFPTowdRcdJwxTdSsOOjI3D3Itfy0nez8qEiYGJGpZVnRtVVpq.jpg',
  GREENLAND_MAP: 'https://file.pro-talk.ru/tgf/GTUpJwQ9JCkYKglyGHQMM1EGOggsSS03KSUNKQxRNSA6UQEFGRsFfD8uGgw6NSknNhk_Gh5hT1QOcCswZicJGwM9MGIcAwAbLB8QEyMFMnQHGwIUNwVyTWxlXlV9aVlYYxMjcCBUMAgBJzwOAy0pJyMxIygbHxEmAVAPW3MrSjUaHAcRJC5FUXVqXl5uYFQCbA.jpg',
  GREENLAND_GERB: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQMM1FjOggvOz4fHR51Yxk5DGUQbjIHchFFARQPITYZEyM9PS0sKz9nFm8KZCcTQD0eOAQgG2EcDnUfERRuZVYBbwR-UgZhcTgEPCEzHg12LBofHwUTQxJgIBNEJgMNJhwOPF0uPT48DRs5Hkp0AHZRAWd8S3NObQ.png',
  GREENLAND_GERB_FALLBACK: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQMM3gGOgkyDTEqHhEwGTg9bQRPeR4CLQJ6EygQNiUZEyQAMhssKz9nFmcKUCwKQDsSDgQpbTk4NRQmEV9uZlUAaA11VQJrCjgDAzkkAVczLRouDiMXfQxTNBdFGT8aIyw2ZyIcIQsIKjIuHhtsBXZSBGZ5T3FP.png',
  GREENLAND_FLAG: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQMM1YWOggvORolOy8mEycjdBdXByttdDNnaC4_dAkZEyMGPS0sKz9nFm8KbypZVRAxTDRPOWc4NRQmEV9uZlUAaA11VQJrCjgDAzkkAVczLRouDiMXfQxTNBdFGT8aIyw2ZyIcIQsIKjIuHhtsBXZSBGZ5T3FP.png',
  GREENLAND_HERO: 'https://file.pro-talk.ru/tgf/GgMpJwQ9JCkYKglyGHQMM1YGOggvOSk5ChEfbxwwAWExb3QCFDFnJX8UFisZEyMBPS0sKz9nFm8KbHcXa2MJVHEzdRE4NRQmEV9uZlUAaA11VQJrCjgDAzkkAVczLRouDiMXfQxTNBdFGT8aIyw2ZyIcIQsIKjIuHhtsBXZSBGZ5T3FP.png',
} as const;

export const DIRECT_FILE_URLS: Record<string, string> = {
  '3': DIRECT_ASSETS.STEAM_CITY_POSTER,
  'qRw3Dplp': DIRECT_ASSETS.STEAM_CITY_POSTER,
  '4': DIRECT_ASSETS.STEAM_MOBILE_POSTER,
  'KctDRRYg': DIRECT_ASSETS.STEAM_MOBILE_POSTER,
  '9': DIRECT_ASSETS.STEAM_CITY_POSTER,
  'NhENLofF': DIRECT_ASSETS.STEAM_CITY_POSTER,
  'steamcity.png': DIRECT_ASSETS.STEAM_CITY_POSTER,
  '10': DIRECT_ASSETS.STEAM_MOBILE_POSTER,
  '54HuGWRS': DIRECT_ASSETS.STEAM_MOBILE_POSTER,
  'steamcitymobile.png': DIRECT_ASSETS.STEAM_MOBILE_POSTER,
  '12': DIRECT_ASSETS.MODEL_ROBOT_FULL,
  'biH5cJqb': DIRECT_ASSETS.MODEL_ROBOT_FULL,
  'robot full-optimized.glb': DIRECT_ASSETS.MODEL_ROBOT_FULL,
  'robot-full-optimized.glb': DIRECT_ASSETS.MODEL_ROBOT_FULL,
  '13': DIRECT_ASSETS.MODEL_ROBOT_ARMOR,
  'nqMEmOXd': DIRECT_ASSETS.MODEL_ROBOT_ARMOR,
  'robot armor-optimized.glb': DIRECT_ASSETS.MODEL_ROBOT_ARMOR,
  'robot-armor-optimized.glb': DIRECT_ASSETS.MODEL_ROBOT_ARMOR,
  '14': DIRECT_ASSETS.MODEL_STEAMPUNK_HEAD,
  'IgenMnhJ': DIRECT_ASSETS.MODEL_STEAMPUNK_HEAD,
  'steampunk head-optimized.glb': DIRECT_ASSETS.MODEL_STEAMPUNK_HEAD,
  'steampunk-head-optimized.glb': DIRECT_ASSETS.MODEL_STEAMPUNK_HEAD,
  '15': DIRECT_ASSETS.MODEL_MINI_ROBOT,
  'rMpyhQ37': DIRECT_ASSETS.MODEL_MINI_ROBOT,
  'Mini robot-optimized.glb': DIRECT_ASSETS.MODEL_MINI_ROBOT,
  'mini-robot-optimized.glb': DIRECT_ASSETS.MODEL_MINI_ROBOT,
  '16': DIRECT_ASSETS.LOGO,
  'sav_ai_logo_white': DIRECT_ASSETS.LOGO,
  'logo.png': DIRECT_ASSETS.LOGO,
  '17': DIRECT_ASSETS.STEAM_MOBILE_VIDEO,
  'FNQrjutj': DIRECT_ASSETS.STEAM_MOBILE_VIDEO,
  'SteamMobile1080mini.mp4': DIRECT_ASSETS.STEAM_MOBILE_VIDEO,
  'steammobile1080mini.mp4': DIRECT_ASSETS.STEAM_MOBILE_VIDEO,
  '18': DIRECT_ASSETS.STEAM_CITY_VIDEO,
  'GlH3ZbzM': DIRECT_ASSETS.STEAM_CITY_VIDEO,
  'SteamCity1080mini.mp4': DIRECT_ASSETS.STEAM_CITY_VIDEO,
  'steamcity1080mini.mp4': DIRECT_ASSETS.STEAM_CITY_VIDEO,
  '20': DIRECT_ASSETS.MS_VIOLET,
  'wpWm5zZV': DIRECT_ASSETS.MS_VIOLET,
  'MsViolet.jpg': DIRECT_ASSETS.MS_VIOLET,
  '31': DIRECT_ASSETS.GREENLAND_GERB_FALLBACK,
  'pF4yp4HI': DIRECT_ASSETS.GREENLAND_GERB_FALLBACK,
  '34': DIRECT_ASSETS.GREENLAND_MAP,
  'a1oimoET': DIRECT_ASSETS.GREENLAND_MAP,
  'map.jpg': DIRECT_ASSETS.GREENLAND_MAP,
  '36': DIRECT_ASSETS.GREENLAND_GERB,
  'PMAPeLR6': DIRECT_ASSETS.GREENLAND_GERB,
  'Gerb.png': DIRECT_ASSETS.GREENLAND_GERB,
  'gerb.png': DIRECT_ASSETS.GREENLAND_GERB,
  '37': DIRECT_ASSETS.GREENLAND_FLAG,
  '2qu2jS3K': DIRECT_ASSETS.GREENLAND_FLAG,
  'FlagGerb.png': DIRECT_ASSETS.GREENLAND_FLAG,
  'flaggerb.png': DIRECT_ASSETS.GREENLAND_FLAG,
  '38': DIRECT_ASSETS.GREENLAND_HERO,
  'F6nm9ytm': DIRECT_ASSETS.GREENLAND_HERO,
  'HeroCard.png': DIRECT_ASSETS.GREENLAND_HERO,
  'herocard.png': DIRECT_ASSETS.GREENLAND_HERO,
};

/**
 * Returns the direct cloud URL from file_storage in BD ProTalk, resolving /file/... paths and IDs to https://file.pro-talk.ru/tgf/...
 */
export function getDirectFileUrl(query: number | string, fallbackUrl?: string): string {
  const key = String(query || '').trim();
  if (/^https?:\/\//i.test(key)) {
    return key;
  }

  // If query is /file/<idOrKey>/... extract idOrKey
  const fileMatch = key.match(/^\/?files?\/([^/?#]+)/i);
  const lookupKey = fileMatch ? fileMatch[1] : key;

  const file = getStorageFile(lookupKey) || getStorageFile(key);
  if (file?.original_url && /^https?:\/\//i.test(file.original_url)) {
    return file.original_url;
  }

  const staticDirect = DIRECT_FILE_URLS[lookupKey] || DIRECT_FILE_URLS[key];
  if (staticDirect) {
    return staticDirect;
  }

  if (fallbackUrl && /^https?:\/\//i.test(fallbackUrl)) {
    return fallbackUrl;
  }

  return fallbackUrl || key;
}
