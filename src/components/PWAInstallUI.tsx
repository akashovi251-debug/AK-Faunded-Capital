import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';
import { Language } from '../types/trading';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'header' | 'hero' | 'footer' | 'portal' | 'drawer';
  brandName?: string;
  appDownloadUrl?: string;
}

export function OfflineIndicator({ lang }: { lang: Language }) {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-50 rounded-xl border border-amber-500/40 bg-[#11161D]/95 backdrop-blur-md px-4 py-3 flex items-center gap-3 shadow-xl"
    >
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
      <p className="text-xs text-amber-200 leading-snug">
        {lang === 'bn'
          ? 'আপনি অফলাইনে আছেন — ক্যাশড অ্যাপ মোড চালু আছে। নেটওয়ার্ক ফিরলে ডাটা সিঙ্ক হবে।'
          : 'You are offline — running cached app shell. Live sync resumes when reconnected.'}
      </p>
    </div>
  );
}

export function PWAInstallButton({
  lang,
  variant = 'header',
  brandName = 'AK Faunded Capital',
  appDownloadUrl = '',
}: PWAInstallButtonProps) {
  const { canInstallNative, isInstalled, isIos, inIframe, promptInstall } =
    usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const safeCustomUrl = (() => {
    const raw = (appDownloadUrl || '').trim();
    return /^https?:\/\//i.test(raw) ? raw : '';
  })();

  if (isInstalled && !safeCustomUrl) {
    return null;
  }

  const standaloneUrl =
    typeof window !== 'undefined' ? window.location.origin : '/';
  const shareableLink = safeCustomUrl || standaloneUrl;

  const handleTrigger = async () => {
    if (!safeCustomUrl && canInstallNative) {
      const accepted = await promptInstall();
      if (accepted) return;
    }
    setModalOpen(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareableLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  const buttonLabel =
    variant === 'hero'
      ? lang === 'bn'
        ? 'অ্যাপ ডাউনলোড করুন (Android / iOS / Desktop)'
        : 'Download App (Android / iOS / Desktop)'
      : lang === 'bn'
        ? 'অ্যাপ ডাউনলোড'
        : 'Get App';

  return (
    <>
      {variant === 'header' && (
        <button
          type="button"
          onClick={() => void handleTrigger()}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold text-emerald-300 bg-[#11161D] hover:bg-[#1A222D] border border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="sm:hidden">{lang === 'bn' ? 'অ্যাপ' : 'App'}</span>
          <span className="hidden sm:inline">{buttonLabel}</span>
        </button>
      )}

      {variant === 'drawer' && (
        <button
          type="button"
          onClick={() => void handleTrigger()}
          className="inline-flex items-center gap-2 py-2 text-left text-sm font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>
            {lang === 'bn'
              ? 'অ্যাপ ডাউনলোড লিংক ও ইনস্টল'
              : 'App Download Link & Install'}
          </span>
        </button>
      )}

      {variant === 'hero' && (
        <button
          type="button"
          onClick={() => void handleTrigger()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-300 bg-[#11161D] hover:bg-[#1A222D] border border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {variant === 'footer' && (
        <button
          type="button"
          onClick={() => void handleTrigger()}
          className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>
            {lang === 'bn' ? 'অ্যাপ ডাউনলোড করুন' : 'Download Trading App'}
          </span>
        </button>
      )}

      {variant === 'portal' && (
        <button
          type="button"
          onClick={() => void handleTrigger()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-300 bg-[#11161D] hover:bg-[#1A222D] border border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            lang === 'bn' ? 'অ্যাপ ডাউনলোড ও ইনস্টল' : 'Download & Install App'
          }
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[#1E2633] bg-[#11161D] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt={brandName}
                  className="w-12 h-12 rounded-xl border border-[#1E2633] bg-[#090C10] shrink-0"
                />
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    {brandName} App
                  </h2>
                  <p className="text-xs text-emerald-400">
                    {lang === 'bn'
                      ? 'Android · iOS · Windows / Mac অফিশিয়াল অ্যাপ'
                      : 'Android · iOS · Windows / Mac Official App'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#8B98A9] hover:text-white border border-[#1E2633] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {safeCustomUrl && (
              <a
                href={safeCustomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>
                  {lang === 'bn'
                    ? 'অ্যাপ ডাউনলোড করুন (Direct Download Link)'
                    : 'Download App Now (Direct Link)'}
                </span>
              </a>
            )}

            {canInstallNative && (
              <button
                type="button"
                onClick={() => void promptInstall()}
                className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${
                  safeCustomUrl
                    ? 'border border-emerald-500/40 bg-[#090C10] hover:bg-[#141B24] text-emerald-300'
                    : 'bg-emerald-400 hover:bg-emerald-300 text-[#062419]'
                }`}
              >
                <Download className="w-4 h-4" />
                <span>
                  {lang === 'bn'
                    ? 'এখনই ডিভাইসে ইনস্টল করুন (১-ক্লিক)'
                    : 'Install App on This Device (1-Tap)'}
                </span>
              </button>
            )}

            <a
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-lg border border-emerald-500/40 bg-[#090C10] hover:bg-[#141B24] text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? 'নতুন ট্যাবে অ্যাপ ডাউনলোড পেজ ওপেন করুন'
                  : 'Open Standalone App Download Page'}
              </span>
            </a>

            {/* Copyable Direct App Download Link */}
            <div className="rounded-lg border border-[#1E2633] bg-[#090C10] p-3 space-y-1.5">
              <div className="text-[11px] text-[#8B98A9]">
                {lang === 'bn'
                  ? 'শেয়ার বা ডাউনলোডের জন্য ডাইরেক্ট অ্যাপ লিংক'
                  : 'Direct Application Link to Download or Share'}
              </div>
              <div className="flex items-center gap-2">
                <span className="flex-1 text-[11px] font-mono-tabular text-[#CBD5E1] truncate">
                  {shareableLink}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#1E2633] bg-[#11161D] hover:border-emerald-400/50 text-[11px] font-medium text-emerald-300 shrink-0 cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {inIframe && !safeCustomUrl && (
              <p className="text-[11px] text-amber-300 leading-relaxed">
                {lang === 'bn'
                  ? 'টিপস: প্রিভিউ ফ্রেমের ভেতর থাকলে উপরের "নতুন ট্যাবে ওপেন করুন" বাটনে ক্লিক করে Chrome/Safari-তে খুলে এক ক্লিকে ইনস্টল করুন।'
                  : 'Tip: In an embedded preview, open the standalone link above in Chrome, Edge, or Safari for 1-tap installation.'}
              </p>
            )}

            <div className="space-y-3 text-xs text-[#CBD5E1] pt-1 border-t border-[#1E2633]">
              <div className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-[#F8FAFC]">
                    {lang === 'bn'
                      ? 'Android (Chrome) ও iPhone (Safari)'
                      : 'Android (Chrome) & iPhone (Safari)'}
                  </div>
                  <p className="text-[#94A3B8] leading-relaxed">
                    {isIos
                      ? lang === 'bn'
                        ? 'Safari-তে Share আইকনে ট্যাপ করে "Add to Home Screen" সিলেক্ট করুন — সাথে সাথে হোম স্ক্রিনে অ্যাপ সেভ হবে।'
                        : 'In Safari, tap Share and choose "Add to Home Screen" to install the full-screen app.'
                      : lang === 'bn'
                        ? 'Android Chrome মেনু (⋮) থেকে "Install App" বা "Add to Home screen" সিলেক্ট করলে সরাসরি ফোনে অ্যাপ ইনস্টল হবে।'
                        : 'In Chrome menu (⋮), tap "Install App" / "Add to Home screen" to install directly on your home screen.'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Monitor className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-[#F8FAFC]">
                    {lang === 'bn'
                      ? 'Windows / Mac (Chrome বা Edge)'
                      : 'Windows / Mac (Chrome or Edge)'}
                  </div>
                  <p className="text-[#94A3B8] leading-relaxed">
                    {lang === 'bn'
                      ? 'ব্রাউজারের অ্যাড্রেস বারের ডানদিকে থাকা "Install" আইকনে ক্লিক করে ডেস্কটপ অ্যাপ হিসেবে পিন করুন।'
                      : 'Click the Install icon inside the browser address bar to install as a standalone desktop window.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
