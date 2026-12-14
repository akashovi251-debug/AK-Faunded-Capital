import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { COPY } from '../data/propFirmData';
import { Language, SiteConfig } from '../types/trading';
import { PWAInstallButton } from './PWAInstallUI';

interface FaqAndFooterProps {
  lang: Language;
  siteConfig: SiteConfig;
  onNavigateSection: (id: string) => void;
  onOpenPortal: () => void;
}

export function FaqAndFooter({
  lang,
  siteConfig,
  onNavigateSection,
  onOpenPortal,
}: FaqAndFooterProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const t = COPY[lang];

  return (
    <>
      {/* FAQ Section */}
      <section className="border-b border-[#1E2633]">
        <div className="max-w-[900px] mx-auto px-6 py-16 lg:py-20">
          <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-[#F8FAFC] mb-8">
            {t.faq.title}
          </h2>

          <div className="divide-y divide-[#1E2633] border-t border-b border-[#1E2633]">
            {t.faq.items.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded"
                  >
                    <span className="text-sm lg:text-base font-medium text-[#F1F5F9]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#8B98A9] shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 text-sm text-[#94A3B8] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Institutional Footer */}
      <footer className="bg-[#07090C]">
        <div className="max-w-[1200px] mx-auto px-6 py-12 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-8 border-b border-[#1E2633]">
            <div className="text-base font-bold tracking-tight text-[#F1F5F9]">
              {siteConfig.brandName || t.brandName}
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#8B98A9]">
              <button
                type="button"
                onClick={() => onNavigateSection('challenges')}
                className="hover:text-[#F1F5F9] cursor-pointer"
              >
                {t.nav.challenges}
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('rules')}
                className="hover:text-[#F1F5F9] cursor-pointer"
              >
                {t.nav.rules}
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('payouts')}
                className="hover:text-[#F1F5F9] cursor-pointer"
              >
                {t.nav.payouts}
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('competitions')}
                className="hover:text-[#F1F5F9] cursor-pointer"
              >
                {lang === 'bn' ? 'প্রতিযোগিতা ও পার্টনার' : 'Competitions & Partners'}
              </button>
              <button
                type="button"
                onClick={onOpenPortal}
                className="hover:text-emerald-400 cursor-pointer"
              >
                {t.nav.portal}
              </button>
              <PWAInstallButton
                lang={lang}
                variant="footer"
                brandName={siteConfig.brandName || t.brandName}
                appDownloadUrl={siteConfig.appDownloadUrl}
              />
            </div>
          </div>

          <p className="text-xs text-[#64748B] leading-relaxed max-w-4xl">
            {t.footer.riskNote}
          </p>

          <p className="text-xs text-[#64748B]">
            {siteConfig.footerCopyright || t.footer.copyright}
          </p>
        </div>
      </footer>
    </>
  );
}
