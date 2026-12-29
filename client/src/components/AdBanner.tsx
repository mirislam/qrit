import { useEffect, useRef } from 'react';
import { Megaphone } from 'lucide-react';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

const ADSENSE_CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT ?? '').trim();
const ADSENSE_SLOT = (import.meta.env.VITE_ADSENSE_SLOT ?? '').trim();
const IS_ADSENSE_LIVE = Boolean(ADSENSE_CLIENT && ADSENSE_SLOT);

export function AdBanner() {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!IS_ADSENSE_LIVE) return;

    const scriptId = 'google-adsense-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        ADSENSE_CLIENT
      )}`;
      document.head.appendChild(script);
    }

    if (!pushedRef.current) {
      pushedRef.current = true;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // Ignore duplicate/blocked push errors gracefully
      }
    }
  }, []);

  return (
    <aside
      aria-label="Sponsored advertisement"
      className="w-full border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]/80 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-2">
        {IS_ADSENSE_LIVE ? (
          <div className="w-full overflow-hidden text-center">
            <ins
              className="adsbygoogle"
              style={{ display: 'block', minHeight: '60px', maxHeight: '90px' }}
              data-ad-client={ADSENSE_CLIENT}
              data-ad-slot={ADSENSE_SLOT}
              data-ad-format="horizontal"
              data-full-width-responsive="true"
            />
          </div>
        ) : (
          <div className="flex w-full max-w-4xl items-center justify-between gap-3 rounded-xl border border-dashed border-violet-400/40 bg-gradient-to-r from-violet-500/8 via-fuchsia-500/8 to-cyan-500/8 px-4 py-2 text-xs">
            <div className="flex items-center gap-2.5 text-[var(--text-secondary)]">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-cyan-500 text-white shadow-sm">
                <Megaphone className="h-3.5 w-3.5" />
              </span>
              <span className="font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-300">
                Ad
              </span>
              <span className="hidden sm:inline">
                Google AdSense responsive top banner slot — keeps QR_it free for everyone.
              </span>
              <span className="sm:hidden">Google AdSense Banner Slot</span>
            </div>
            <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
              VITE_ADSENSE_SLOT
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
