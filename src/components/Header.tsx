import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { COPY } from '../data/propFirmData';
import { Language, SiteConfig, ViewMode } from '../types/trading';
import { PWAInstallButton } from './PWAInstallUI';

interface HeaderProps {
  lang: Language;
  viewMode: ViewMode;
  siteConfig: SiteConfig;
  onNavigateSection: (sectionId: string) => void;
  onOpenPortal: () => void;
  onGetFunded: () => void;
}

export function Header({
  lang,
  viewMode,
  siteConfig,
  onNavigateSection,
  onOpenPortal,
  onGetFunded,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = COPY[lang];

  const handleLinkClick = (sectionId: string) => {
    setMobileOpen(false);
    if (sectionId === 'portal') {
      onOpenPortal();
    } else {
      onNavigateSection(sectionId);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#090C10]/95 backdrop-blur-md border-b border-[#1E2633]">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick('top')}
          className="text-lg font-bold tracking-tight text-[#F1F5F9] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
        >
          {siteConfig.brandName || t.brandName}
        </button>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]"
        >
          <button
            type="button"
            onClick={() => handleLinkClick('challenges')}
            className="hover:text-[#F1F5F9] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
          >
            {t.nav.challenges}
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('rules')}
            className="hover:text-[#F1F5F9] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
          >
            {t.nav.rules}
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('payouts')}
            className="hover:text-[#F1F5F9] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
          >
            {t.nav.payouts}
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('portal')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded ${
              viewMode === 'portal'
                ? 'text-emerald-400 underline underline-offset-4'
                : 'hover:text-[#F1F5F9] hover:underline underline-offset-4'
            }`}
          >
            {t.nav.portal}
          </button>
        </nav>

        {/* Zone 3: App Download + 1 Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton
            lang={lang}
            variant="header"
            brandName={siteConfig.brandName || t.brandName}
            appDownloadUrl={siteConfig.appDownloadUrl}
          />
          <button
            type="button"
            onClick={onGetFunded}
            className="px-4 py-2 text-sm font-semibold text-[#062419] bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090C10]"
          >
            {t.nav.getFunded}
          </button>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#94A3B8] hover:text-white border border-[#1E2633] rounded-lg cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#1E2633] bg-[#0D1117] px-6 py-4 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => handleLinkClick('challenges')}
            className="text-left py-2 text-sm font-medium text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            {t.nav.challenges}
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('rules')}
            className="text-left py-2 text-sm font-medium text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            {t.nav.rules}
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('payouts')}
            className="text-left py-2 text-sm font-medium text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            {t.nav.payouts}
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('portal')}
            className="text-left py-2 text-sm font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
          >
            {t.nav.portal}
          </button>
          <PWAInstallButton
            lang={lang}
            variant="drawer"
            brandName={siteConfig.brandName || t.brandName}
            appDownloadUrl={siteConfig.appDownloadUrl}
          />
        </div>
      )}
    </header>
  );
}
