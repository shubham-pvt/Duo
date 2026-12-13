import React, { useState } from 'react';
import { Check, Copy, Download, Share2, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  bondCode?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  bondCode,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Suppress button when already running inside an installed standalone PWA
  if (isInstalled) return null;

  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : './';
  const shareUrl = bondCode ? `${baseUrl}?bond=${encodeURIComponent(bondCode)}` : baseUrl;

  const handleAction = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setGuideOpen(true);
      return;
    }
    setGuideOpen(true);
  };

  const handleCopyInstallLink = () => {
    navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        data-testid="pwa-install-button"
        aria-label="Install DuoStudy app on phone or desktop"
        className={
          compact
            ? 'min-h-[40px] px-2.5 rounded-lg border ds-border ds-elevated ds-text inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ds-border ds-elevated text-xs font-medium ds-text hover:opacity-90 whitespace-nowrap'
        }
      >
        <Download className="w-3.5 h-3.5 ds-accent-text shrink-0" />
        <span>
          {compact ? 'Install' : isInstallable ? 'Install App' : isIOS ? 'Install iPhone' : 'Install App'}
        </span>
      </button>

      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install DuoStudy on your phones"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-xl border ds-border ds-surface p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 ds-accent-text" />
                <h3 className="text-base font-semibold ds-text">
                  Install DuoStudy on Both Phones
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg ds-text-muted hover:ds-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs ds-text-secondary leading-relaxed">
              <div className="p-3 rounded-lg border ds-border ds-elevated space-y-1">
                <p className="font-semibold ds-text">Android (Chrome)</p>
                <p>
                  Open this link in Chrome on your phone, tap the menu{' '}
                  <strong className="ds-text">(⋮)</strong>, and choose{' '}
                  <strong className="ds-text">Add to Home screen / Install app</strong>.
                </p>
              </div>

              <div className="p-3 rounded-lg border ds-border ds-elevated space-y-1">
                <p className="font-semibold ds-text flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5 ds-accent-text" />
                  iPhone / iPad (Safari)
                </p>
                <p>
                  Open in Safari, tap <strong className="ds-text">Share</strong> at the bottom, then
                  tap <strong className="ds-text">Add to Home Screen</strong>.
                </p>
              </div>

              <div className="p-3 rounded-lg border ds-border ds-elevated space-y-1">
                <p className="font-semibold ds-text">Offline + Bond Code Sync</p>
                <p>
                  Tasks, timers, calendar, and cached lists work offline anytime. Sign in with Google
                  on both phones and enter the same <strong className="ds-text font-mono">COUPLE-XXXX</strong>{' '}
                  pairing code so tasks, lists, photos, and messages stay synced.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label="Shareable install link"
                className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-lg border ds-input"
              />
              <button
                type="button"
                onClick={handleCopyInstallLink}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg ds-accent-btn text-xs font-semibold shrink-0"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ isOnline: boolean }> = ({ isOnline }) => {
  if (isOnline) return null;
  return (
    <div
      data-testid="offline-indicator"
      role="status"
      className="fixed bottom-[66px] sm:bottom-[70px] left-3 sm:left-4 z-40 pointer-events-none flex items-center gap-2 rounded-lg border ds-border bg-amber-600/95 px-3 py-1.5 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Changes saved locally &amp; sync when online</span>
    </div>
  );
};
