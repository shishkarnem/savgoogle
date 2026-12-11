import React, { useState, useEffect, useCallback } from 'react';
import RealisticSmokeBackdrop from './RealisticSmokeBackdrop';
import FooterCloudLinks from './footer/FooterCloudLinks';
import {
  DEFAULT_CLOUD_SETTINGS,
  FooterCloudSettings,
  FooterLinkItem
} from './footer/footerCloudLayout';

interface GlobalFooterProps {
  className?: string;
}

export const GlobalFooter: React.FC<GlobalFooterProps> = ({ className = '' }) => {
  const [appVersion, setAppVersion] = useState<string>('v.2.38');
  const [links, setLinks] = useState<FooterLinkItem[]>([]);
  const [cloudSettings, setCloudSettings] = useState<FooterCloudSettings>(DEFAULT_CLOUD_SETTINGS);
  const [loadingLinks, setLoadingLinks] = useState<boolean>(true);

  const loadFooterLinks = useCallback(async () => {
    try {
      const res = await fetch('/api/footer-links', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success && Array.isArray(data.links)) {
        setLinks(data.links);
        if (data.settings) {
          setCloudSettings(data.settings);
        }
      }
    } catch {
      // Keep existing state silently on transient network error
    } finally {
      setLoadingLinks(false);
    }
  }, []);

  useEffect(() => {
    fetch('/api/app-version')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.version) {
          setAppVersion(data.version);
        }
      })
      .catch(() => {});

    void loadFooterLinks();

    const handleUpdated = () => {
      void loadFooterLinks();
    };
    window.addEventListener('sav:footer-links-updated', handleUpdated);
    return () => window.removeEventListener('sav:footer-links-updated', handleUpdated);
  }, [loadFooterLinks]);

  return (
    <div className="w-full flex justify-center">
      <footer
        className={`w-[90vw] max-w-[90vw] shrink-0 mt-12 mb-8 p-3.5 sm:p-5 rounded-3xl bg-transparent border border-white/10 backdrop-blur-sm flex flex-col gap-4 text-slate-100 z-10 relative ${className}`}
      >
        {/* Subtle Smoke Backdrop behind footer */}
        <RealisticSmokeBackdrop speed="slow" opacity={0.35} className="-inset-2" />

        {/* Requisites on Left, Cloud Links on Right across 90% viewport width */}
        <div className="relative z-10 flex flex-col lg:flex-row items-stretch justify-between gap-4 w-full">
          {/* Left: Requisites Card & Version Badge */}
          <div className="bg-black/45 backdrop-blur-2xl rounded-2xl p-4 sm:p-5 border border-amber-400/25 lg:w-[32%] xl:w-[29%] shrink-0 space-y-2.5 text-sm text-zinc-200 leading-relaxed shadow-lg flex flex-col justify-center">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="font-bold text-amber-300 text-sm sm:text-base">ООО «РентРоп»</p>
              <span className="px-2.5 py-1 rounded-xl border border-amber-300/40 bg-black/30 backdrop-blur-md text-amber-200 text-sm font-mono flex items-center gap-1.5 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                Версия приложения {appVersion}
              </span>
            </div>
            <p className="text-zinc-200 break-words text-sm">
              Юридический адрес: 115191, г. Москва, пер. Духовской, д. 17, стр. 15, помещ. 11Н/2
            </p>
            <p className="text-zinc-300 text-sm">
              ОГРН: 1217700234157 · ИНН: 7726477438
            </p>
            <p className="text-zinc-300 text-sm break-words">
              Электронная почта:{' '}
              <a
                href="mailto:info@arenda-ropa.com"
                className="text-amber-300 hover:text-amber-200 underline transition-colors"
              >
                info@arenda-ropa.com
              </a>
            </p>
          </div>

          {/* Right: Balanced Cloud of DB-driven Links */}
          <div className="bg-black/45 backdrop-blur-2xl rounded-2xl p-4 sm:p-5 border border-amber-400/25 flex-1 min-w-0 flex flex-col justify-center shadow-lg">
            <div className="relative z-10 w-full">
              <FooterCloudLinks
                links={links}
                settings={cloudSettings}
                loading={loadingLinks}
              />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default GlobalFooter;
