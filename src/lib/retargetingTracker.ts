import { getOrGenerateUID } from './uidHelper';

export interface AttributionData {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  yclid?: string;
  vk_click_id?: string;
  fbclid?: string;
  landing_path?: string;
  referrer?: string;
  first_seen_at?: string;
  last_cluster?: string;
  last_city?: string;
}

const ATTRIBUTION_KEY = 'sav_attribution';

export function captureAttributionFromUrl(): AttributionData {
  if (typeof window === 'undefined') return {};
  let stored: AttributionData = {};
  try {
    const raw = localStorage.getItem(ATTRIBUTION_KEY);
    if (raw) stored = JSON.parse(raw) || {};
  } catch {}

  const params = new URLSearchParams(window.location.search);
  const next: AttributionData = {
    ...stored,
    utm_source: params.get('utm_source') || stored.utm_source,
    utm_medium: params.get('utm_medium') || stored.utm_medium,
    utm_campaign: params.get('utm_campaign') || stored.utm_campaign,
    utm_content: params.get('utm_content') || stored.utm_content,
    utm_term: params.get('utm_term') || stored.utm_term,
    yclid: params.get('yclid') || stored.yclid,
    vk_click_id: params.get('vk_click_id') || params.get('vk_ad') || stored.vk_click_id,
    fbclid: params.get('fbclid') || stored.fbclid,
    landing_path: stored.landing_path || window.location.pathname,
    referrer: stored.referrer || (document.referrer || undefined),
    first_seen_at: stored.first_seen_at || new Date().toISOString()
  };

  try {
    localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(next));
  } catch {}

  return next;
}

export function getStoredAttribution(): AttributionData {
  return captureAttributionFromUrl();
}

export function updateAttributionCluster(clusterSlug?: string, city?: string) {
  if (typeof window === 'undefined') return;
  const current = captureAttributionFromUrl();
  const updated: AttributionData = {
    ...current,
    ...(clusterSlug ? { last_cluster: clusterSlug } : {}),
    ...(city ? { last_city: city } : {})
  };
  try {
    localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(updated));
  } catch {}
}

let pixelsInitialized = false;

export async function initConfiguredRetargetingPixels(): Promise<void> {
  if (typeof window === 'undefined' || pixelsInitialized) return;
  pixelsInitialized = true;
  try {
    const res = await fetch('/api/v1/ai/retargeting/config');
    if (!res.ok) return;
    const json = await res.json();
    const pixels = json?.pixels || {};

    if (pixels.yandex_metrika_id && !(window as any).ym) {
      const ymId = Number(pixels.yandex_metrika_id);
      if (Number.isFinite(ymId) && ymId > 0) {
        (window as any).__SAV_YM_ID = ymId;
      }
    }
    if (pixels.vk_pixel_id) {
      (window as any).__SAV_VK_PIXEL = String(pixels.vk_pixel_id);
    }
  } catch {}
}

export function trackRetargetingEvent(
  eventName: string,
  opts?: {
    pagePath?: string;
    clusterSlug?: string;
    city?: string;
    niche?: string;
    meta?: Record<string, any>;
  }
): void {
  if (typeof window === 'undefined') return;

  const attribution = captureAttributionFromUrl();
  if (opts?.clusterSlug || opts?.city) {
    updateAttributionCluster(opts.clusterSlug, opts.city);
  }

  const uid = getOrGenerateUID();
  const pagePath = opts?.pagePath || window.location.pathname;

  try {
    const ymId = (window as any).__SAV_YM_ID;
    if (typeof (window as any).ym === 'function' && ymId) {
      (window as any).ym(ymId, 'reachGoal', eventName, {
        cluster: opts?.clusterSlug,
        city: opts?.city,
        niche: opts?.niche
      });
    }
    if (typeof (window as any).VK?.Retargeting?.Event === 'function') {
      (window as any).VK.Retargeting.Event(eventName);
    }
    if (typeof (window as any).gtag === 'function') {
      (window as any).gtag('event', eventName, {
        event_category: 'sav_funnel',
        event_label: opts?.clusterSlug || opts?.niche || pagePath
      });
    }
    window.dispatchEvent(
      new CustomEvent('sav:retargeting', {
        detail: { eventName, pagePath, ...opts, attribution }
      })
    );
  } catch {}

  const payload = JSON.stringify({
    uid,
    eventName,
    pagePath,
    clusterSlug: opts?.clusterSlug || attribution.last_cluster || '',
    city: opts?.city || attribution.last_city || '',
    niche: opts?.niche || '',
    attribution,
    meta: opts?.meta || {}
  });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/v1/ai/retargeting/track', blob);
    } else {
      fetch('/api/v1/ai/retargeting/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true
      }).catch(() => {});
    }
  } catch {}
}
