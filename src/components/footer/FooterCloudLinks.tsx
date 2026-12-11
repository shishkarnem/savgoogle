import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  computeFooterCloudRows,
  FooterCloudSettings,
  FooterLinkItem,
  isSafeFooterHref,
  renderFooterIcon
} from './footerCloudLayout';

interface FooterCloudLinksProps {
  links: FooterLinkItem[];
  settings: FooterCloudSettings;
  loading?: boolean;
  containerBudgetPx?: number;
}

export const FooterCloudLinks: React.FC<FooterCloudLinksProps> = ({
  links,
  settings,
  loading = false,
  containerBudgetPx
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(containerBudgetPx || 940);

  useEffect(() => {
    if (containerBudgetPx && containerBudgetPx > 0) {
      setMeasuredWidth(containerBudgetPx);
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextWidth = Math.round(el.getBoundingClientRect().width);
      if (nextWidth > 120) {
        setMeasuredWidth(nextWidth);
      }
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => updateWidth());
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [containerBudgetPx]);

  const effectiveBudget = containerBudgetPx && containerBudgetPx > 0 ? containerBudgetPx : measuredWidth;

  const rows = useMemo(
    () => computeFooterCloudRows(links, settings, effectiveBudget),
    [links, settings, effectiveBudget]
  );

  const isStretched =
    settings.alignment === 'stretch' || settings.distributionMode === 'justified_cloud';

  const rowJustifyClass =
    settings.distributionMode === 'centered_pyramid' || settings.alignment === 'center'
      ? 'justify-center'
      : settings.alignment === 'left'
        ? 'justify-start'
        : settings.alignment === 'stretch' || settings.distributionMode === 'justified_cloud'
          ? 'justify-between'
          : 'justify-start lg:justify-end';

  if (loading && links.length === 0) {
    return (
      <div ref={containerRef} className="flex flex-wrap gap-2.5 w-full justify-between">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div
            key={n}
            className="h-10 flex-1 min-w-[140px] rounded-xl border border-amber-400/20 bg-black/35 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return <div ref={containerRef} className="w-full" />;
  }

  return (
    <div ref={containerRef} className="flex flex-col gap-2.5 w-full">
      {rows.map((rowItems, rowIdx) => (
        <div
          key={`cloud-row-${rowIdx}`}
          className={`flex flex-wrap items-stretch gap-2.5 w-full ${rowJustifyClass}`}
        >
          {rowItems.map((item) => {
            const safeHref = isSafeFooterHref(item.url);
            if (!safeHref) return null;

            const isInternal = safeHref.startsWith('/');
            const isGold = item.variant === 'gold';

            const baseClasses = isGold
              ? 'liquid-bubble-gold text-amber-950 font-bold px-3.5 py-2.5 rounded-xl border border-amber-300 shadow-md inline-flex items-center justify-center gap-2 hover:scale-[1.015] active:scale-95 transition-all text-sm cursor-pointer'
              : 'liquid-bubble-secondary bg-black/50 text-zinc-100 hover:text-white font-medium px-3.5 py-2.5 rounded-xl border border-amber-400/35 hover:border-amber-300/70 shadow-md inline-flex items-center justify-center gap-2 hover:scale-[1.015] active:scale-95 transition-all text-sm cursor-pointer';

            const flexStretchClass =
              isStretched && rowItems.length > 1 ? 'flex-auto min-w-fit' : 'shrink-0';
            const content = (
              <>
                <span className="liquid-bubble-glare" />
                {renderFooterIcon(item.icon_key, isGold)}
                <span className="relative z-10 text-center break-words">{item.label}</span>
              </>
            );

            if (isInternal && !item.open_in_new_tab) {
              return (
                <Link
                  key={item.id}
                  to={safeHref}
                  className={`${baseClasses} ${flexStretchClass}`}
                  title={item.description || item.label}
                >
                  {content}
                </Link>
              );
            }

            return (
              <a
                key={item.id}
                href={safeHref}
                target={item.open_in_new_tab ? '_blank' : undefined}
                rel={item.open_in_new_tab ? 'noopener noreferrer' : undefined}
                className={`${baseClasses} ${flexStretchClass}`}
                title={item.description || item.label}
              >
                {content}
              </a>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export default FooterCloudLinks;
