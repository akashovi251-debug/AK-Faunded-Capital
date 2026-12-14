import { useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, CandlestickChart, CheckCircle2, LogIn, LogOut } from 'lucide-react';
import { COPY } from '../data/propFirmData';
import { ADMIN_EMAIL } from '../lib/firebase';
import { Language, SiteConfig, ViewMode } from '../types/trading';
import { PWAInstallButton } from './PWAInstallUI';

interface HeroSectionProps {
  lang: Language;
  viewMode: ViewMode;
  user: User | null;
  siteConfig: SiteConfig;
  freeTrialClaimed: boolean;
  claimingTrial: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onChangeLang: (lang: Language) => void;
  onChangeView: (view: ViewMode) => void;
  onConfigureClick: () => void;
  onClaimFreeTrial: () => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/hero_trading_desk_1796686371246.jpg';

export function HeroSection({
  lang,
  viewMode,
  user,
  siteConfig,
  freeTrialClaimed,
  claimingTrial,
  onSignIn,
  onSignOut,
  onChangeLang,
  onChangeView,
  onConfigureClick,
  onClaimFreeTrial,
}: HeroSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const t = COPY[lang];
  const isAdmin =
    Boolean(user?.emailVerified) && user?.email === ADMIN_EMAIL;
  const announcementText =
    lang === 'bn' ? siteConfig.announcementBn : siteConfig.announcementEn;
  const headlineText =
    (lang === 'bn' ? siteConfig.heroHeadlineBn : siteConfig.heroHeadlineEn) ||
    t.hero.headline;
  const subheadlineText =
    (lang === 'bn' ? siteConfig.heroSubheadlineBn : siteConfig.heroSubheadlineEn) ||
    t.hero.subheadline;

  return (
    <section id="top" className="border-b border-[#1E2633]">
      {/* Sub-header Utility Bar */}
      <div className="border-b border-[#1E2633] bg-[#0B0F14]">
        <div className="max-w-[1200px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-[#8B98A9] tracking-wide">
            {t.utilityBar.instruments}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Workspace mode"
              className="flex items-center p-0.5 bg-[#11161D] border border-[#1E2633] rounded-lg"
            >
              <button
                type="button"
                onClick={() => onChangeView('landing')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'landing'
                    ? 'bg-[#1E2633] text-[#F1F5F9]'
                    : 'text-[#8B98A9] hover:text-[#F1F5F9]'
                }`}
              >
                {t.utilityBar.overviewTab}
              </button>
              <button
                type="button"
                onClick={() => onChangeView('portal')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'portal'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-[#8B98A9] hover:text-[#F1F5F9]'
                }`}
              >
                {t.utilityBar.portalTab}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onChangeView('admin')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'admin'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'text-[#8B98A9] hover:text-[#F1F5F9]'
                  }`}
                >
                  {t.utilityBar.adminTab}
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Language switch"
              className="flex items-center p-0.5 bg-[#11161D] border border-[#1E2633] rounded-lg"
            >
              <button
                type="button"
                onClick={() => onChangeLang('bn')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'bn'
                    ? 'bg-[#1E2633] text-[#F1F5F9]'
                    : 'text-[#8B98A9] hover:text-[#F1F5F9]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[#1E2633] text-[#F1F5F9]'
                    : 'text-[#8B98A9] hover:text-[#F1F5F9]'
                }`}
              >
                EN
              </button>
            </div>

            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#11161D] hover:bg-[#1A222D] border border-[#1E2633] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="max-w-[120px] truncate">
                  {user.displayName || user.email}
                </span>
                <LogOut className="w-3.5 h-3.5 text-[#8B98A9]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-300 bg-[#11161D] hover:bg-[#1A222D] border border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t.utilityBar.signIn}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Hero Split */}
      <div className="max-w-[1200px] mx-auto px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <p className="text-xs font-medium text-emerald-400/90 tracking-wide">
                {announcementText || t.hero.regionTag}
              </p>

              <h1
                className="font-bold tracking-tight text-[#F8FAFC] text-balance leading-[1.15]"
                style={{ fontSize: 'clamp(2.125rem, 3.6vw, 3.25rem)' }}
              >
                {headlineText}
              </h1>

              <p className="text-base text-[#94A3B8] leading-relaxed max-w-[54ch]">
                {subheadlineText}
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onConfigureClick}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#062419] bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  <span>{t.hero.primaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {siteConfig.allowFreeTrial && (
                  <button
                    type="button"
                    disabled={freeTrialClaimed || claimingTrial}
                    onClick={onClaimFreeTrial}
                    className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      freeTrialClaimed
                        ? 'bg-[#11161D] border-[#1E2633] text-emerald-400 cursor-default'
                        : 'bg-[#11161D] hover:bg-[#1A222D] border-[#2B3748] text-[#F1F5F9]'
                    }`}
                  >
                    {freeTrialClaimed && <CheckCircle2 className="w-4 h-4" />}
                    <span>
                      {claimingTrial
                        ? 'Activating...'
                        : freeTrialClaimed
                          ? t.hero.freeTrialClaimed
                          : t.hero.freeTrialCta}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => onChangeView('portal')}
                  className="text-xs font-medium text-[#94A3B8] hover:text-emerald-400 underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.hero.secondaryLink}
                </button>
                <PWAInstallButton
                  lang={lang}
                  variant="hero"
                  brandName={siteConfig.brandName || t.brandName}
                  appDownloadUrl={siteConfig.appDownloadUrl}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[280px] lg:min-h-[380px] relative rounded-xl overflow-hidden border border-[#1E2633] bg-[#11161D]">
            {!imgFailed ? (
              <>
                <img
                  src={HERO_IMAGE_PATH}
                  alt={t.hero.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover lg:h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090C10]/80 via-[#090C10]/20 to-transparent pointer-events-none" />
              </>
            ) : (
              <div className="w-full h-full min-h-[320px] flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#11161D] to-[#090C10] text-center gap-3">
                <CandlestickChart className="w-10 h-10 text-emerald-400" />
                <p className="text-sm font-medium text-[#CBD5E1]">
                  {siteConfig.brandName || t.brandName}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Full-Width 4-Column Institutional KPI Strip */}
        <div className="mt-10 pt-8 border-t border-[#1E2633] grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {t.hero.kpis.map((kpi) => (
            <div key={kpi.label} className="space-y-1.5">
              <div className="text-2xl lg:text-3xl font-bold text-[#F8FAFC] font-mono-tabular tracking-tight">
                {kpi.value}
              </div>
              <div className="text-xs text-[#8B98A9] leading-snug">{kpi.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
