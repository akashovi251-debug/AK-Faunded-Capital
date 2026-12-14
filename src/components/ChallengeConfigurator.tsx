import { useState } from 'react';
import { ArrowUpRight, Check, CheckCircle2, Table2 } from 'lucide-react';
import {
  ACCOUNT_SIZES,
  CHALLENGE_SPECS,
  COPY,
  CURRENCY_META,
} from '../data/propFirmData';
import {
  AccountSize,
  Language,
  PaidProgramId,
  SiteConfig,
  TradingPlatform,
} from '../types/trading';

type DisplayCurrency = keyof typeof CURRENCY_META;

interface ChallengeConfiguratorProps {
  lang: Language;
  siteConfig: SiteConfig;
  program: PaidProgramId;
  size: AccountSize;
  platform: TradingPlatform;
  upgradeSplit: boolean;
  upgradeWeekly: boolean;
  freeTrialClaimed: boolean;
  claimingTrial: boolean;
  onSelectProgram: (p: PaidProgramId) => void;
  onSelectSize: (s: AccountSize) => void;
  onSelectPlatform: (p: TradingPlatform) => void;
  onToggleSplit: () => void;
  onToggleWeekly: () => void;
  onProceedCheckout: (finalFee: number, finalSplit: number, finalCadence: number) => void;
  onClaimFreeTrial: () => void;
  onOpenPortal: () => void;
}

const PLATFORMS: TradingPlatform[] = ['MetaTrader 5', 'cTrader', 'Match-Trader'];
const PROGRAMS: PaidProgramId[] = ['two-step', 'one-step', 'instant'];

export function ChallengeConfigurator({
  lang,
  siteConfig,
  program,
  size,
  platform,
  upgradeSplit,
  upgradeWeekly,
  freeTrialClaimed,
  claimingTrial,
  onSelectProgram,
  onSelectSize,
  onSelectPlatform,
  onToggleSplit,
  onToggleWeekly,
  onProceedCheckout,
  onClaimFreeTrial,
  onOpenPortal,
}: ChallengeConfiguratorProps) {
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>('USD');
  const [showCompare, setShowCompare] = useState(false);

  const t = COPY[lang].configurator;
  const spec = CHALLENGE_SPECS[program];
  const liveFees = siteConfig.programFees[program] || spec.feesBySize;
  const liveRules = siteConfig.programRules[program] || spec;

  const baseFee = liveFees[size] ?? spec.feesBySize[size];
  const originalFee = spec.originalFeesBySize?.[size];
  const splitMultiplier = upgradeSplit ? 0.15 : 0;
  const weeklyMultiplier = upgradeWeekly ? 0.1 : 0;
  const finalFee = Math.round(baseFee * (1 + splitMultiplier + weeklyMultiplier));

  const finalSplit = upgradeSplit ? 90 : liveRules.baseSplitPct;
  const finalCadence = upgradeWeekly ? 5 : liveRules.payoutCadenceDays;

  const curr = CURRENCY_META[displayCurrency];
  const formatUsd = (val: number) => `$${val.toLocaleString('en-US')}`;
  const formatDisplayMoney = (usdVal: number) =>
    `${curr.symbol}${Math.round(usdVal * curr.rate).toLocaleString('en-US')}`;

  const specRows = [
    {
      label: t.labels.phase1Target,
      value:
        liveRules.phase1TargetPct !== null
          ? `${liveRules.phase1TargetPct}% (${formatUsd((size * liveRules.phase1TargetPct) / 100)})`
          : t.labels.none,
    },
    {
      label: t.labels.phase2Target,
      value:
        liveRules.phase2TargetPct !== null
          ? `${liveRules.phase2TargetPct}% (${formatUsd((size * liveRules.phase2TargetPct) / 100)})`
          : t.labels.none,
    },
    {
      label: t.labels.dailyLoss,
      value: `${liveRules.dailyLossPct}% (${formatUsd((size * liveRules.dailyLossPct) / 100)})`,
    },
    {
      label: t.labels.maxDrawdown,
      value: `${liveRules.maxDrawdownPct}% (${formatUsd((size * liveRules.maxDrawdownPct) / 100)})`,
    },
    {
      label: t.labels.drawdownModel,
      value: spec.drawdownType,
    },
    {
      label: t.labels.minDays,
      value: `${liveRules.minTradingDays} ${t.labels.daysUnit}`,
    },
    {
      label: t.labels.leverage,
      value: spec.leverage,
    },
    {
      label: t.labels.profitSplit,
      value: `${finalSplit}%`,
    },
    {
      label: t.labels.payoutCycle,
      value: t.labels.everyDays.replace('{n}', String(finalCadence)),
    },
  ];

  return (
    <section id="challenges" className="border-b border-[#1E2633] bg-[#0B0F14]">
      <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-[#F8FAFC] text-balance">
              {t.sectionTitle}
            </h2>
            <p className="text-sm lg:text-base text-[#94A3B8] leading-relaxed">
              {t.sectionDesc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label="Account Currency"
              className="flex items-center p-1 bg-[#11161D] border border-[#1E2633] rounded-lg"
            >
              {(Object.keys(CURRENCY_META) as DisplayCurrency[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setDisplayCurrency(code)}
                  className={`px-2.5 py-1 text-xs font-mono-tabular font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    displayCurrency === code
                      ? 'bg-[#1E2633] text-emerald-300'
                      : 'text-[#8B98A9] hover:text-[#F1F5F9]'
                  }`}
                >
                  {CURRENCY_META[code].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowCompare((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showCompare
                  ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-300'
                  : 'bg-[#11161D] border-[#1E2633] text-[#CBD5E1] hover:border-[#2E3A4D]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>
                {showCompare
                  ? lang === 'bn'
                    ? 'তুলনা টেবিল বন্ধ করুন'
                    : 'Hide Comparison'
                  : lang === 'bn'
                    ? 'সব মডেল পাশাপাশি তুলনা করুন'
                    : 'Compare All Models'}
              </span>
            </button>
          </div>
        </div>

        {showCompare && (
          <div className="overflow-x-auto rounded-xl border border-[#1E2633] bg-[#11161D]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1E2633] text-[#8B98A9]">
                  <th className="py-3 px-4 font-medium">
                    {lang === 'bn' ? 'প্যারামিটার' : 'Specification'}
                  </th>
                  <th className="py-3 px-4 font-semibold text-[#F8FAFC]">
                    {t.programs['two-step'].name}
                  </th>
                  <th className="py-3 px-4 font-semibold text-[#F8FAFC]">
                    {t.programs['one-step'].name}
                  </th>
                  <th className="py-3 px-4 font-semibold text-[#F8FAFC]">
                    {t.programs.instant.name}
                  </th>
                  <th className="py-3 px-4 font-semibold text-emerald-400">
                    {lang === 'bn' ? 'ফ্রি $10K ডেমো' : 'Free $10K Trial'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2633] text-[#CBD5E1]">
                <tr className="h-10">
                  <td className="py-2 px-4 text-[#8B98A9]">{t.labels.phase1Target}</td>
                  <td className="py-2 px-4 font-mono-tabular">
                    {siteConfig.programRules['two-step']?.phase1TargetPct ?? 8}%
                  </td>
                  <td className="py-2 px-4 font-mono-tabular">
                    {siteConfig.programRules['one-step']?.phase1TargetPct ?? 10}%
                  </td>
                  <td className="py-2 px-4 text-[#64748B]">{t.labels.none}</td>
                  <td className="py-2 px-4 font-mono-tabular">8%</td>
                </tr>
                <tr className="h-10">
                  <td className="py-2 px-4 text-[#8B98A9]">{t.labels.phase2Target}</td>
                  <td className="py-2 px-4 font-mono-tabular">
                    {siteConfig.programRules['two-step']?.phase2TargetPct ?? 5}%
                  </td>
                  <td className="py-2 px-4 text-[#64748B]">{t.labels.none}</td>
                  <td className="py-2 px-4 text-[#64748B]">{t.labels.none}</td>
                  <td className="py-2 px-4 text-[#64748B]">{t.labels.none}</td>
                </tr>
                <tr className="h-10">
                  <td className="py-2 px-4 text-[#8B98A9]">{t.labels.dailyLoss}</td>
                  <td className="py-2 px-4 font-mono-tabular">
                    {siteConfig.programRules['two-step']?.dailyLossPct ?? 5}%
                  </td>
                  <td className="py-2 px-4 font-mono-tabular">
                    {siteConfig.programRules['one-step']?.dailyLossPct ?? 4}%
                  </td>
                  <td className="py-2 px-4 font-mono-tabular">
                    {siteConfig.programRules.instant?.dailyLossPct ?? 3}%
                  </td>
                  <td className="py-2 px-4 font-mono-tabular">5%</td>
                </tr>
                <tr className="h-10">
                  <td className="py-2 px-4 text-[#8B98A9]">{t.labels.maxDrawdown}</td>
                  <td className="py-2 px-4 font-mono-tabular">
                    {siteConfig.programRules['two-step']?.maxDrawdownPct ?? 10}% (Balance)
                  </td>
                  <td className="py-2 px-4 font-mono-tabular">
                    {siteConfig.programRules['one-step']?.maxDrawdownPct ?? 8}% (Balance)
                  </td>
                  <td className="py-2 px-4 font-mono-tabular">
                    {siteConfig.programRules.instant?.maxDrawdownPct ?? 6}% (Equity)
                  </td>
                  <td className="py-2 px-4 font-mono-tabular">10% (Balance)</td>
                </tr>
                <tr className="h-10">
                  <td className="py-2 px-4 text-[#8B98A9]">{t.labels.profitSplit}</td>
                  <td className="py-2 px-4 font-mono-tabular text-emerald-400">
                    {siteConfig.programRules['two-step']?.baseSplitPct ?? 80}% – 90%
                  </td>
                  <td className="py-2 px-4 font-mono-tabular text-emerald-400">
                    {siteConfig.programRules['one-step']?.baseSplitPct ?? 85}% – 90%
                  </td>
                  <td className="py-2 px-4 font-mono-tabular text-emerald-400">
                    {siteConfig.programRules.instant?.baseSplitPct ?? 75}% – 90%
                  </td>
                  <td className="py-2 px-4 text-[#8B98A9]">Practice Only</td>
                </tr>
                <tr className="h-10">
                  <td className="py-2 px-4 text-[#8B98A9]">
                    {lang === 'bn' ? 'নির্বাচিত সাইজে ফি' : `Fee (${formatDisplayMoney(size)})`}
                  </td>
                  <td className="py-2 px-4 font-mono-tabular font-semibold text-[#F8FAFC]">
                    <button
                      type="button"
                      onClick={() => onSelectProgram('two-step')}
                      className="text-emerald-400 hover:underline cursor-pointer"
                    >
                      {formatDisplayMoney(siteConfig.programFees['two-step']?.[size] ?? 20)}
                    </button>
                  </td>
                  <td className="py-2 px-4 font-mono-tabular font-semibold text-[#F8FAFC]">
                    <button
                      type="button"
                      onClick={() => onSelectProgram('one-step')}
                      className="text-emerald-400 hover:underline cursor-pointer"
                    >
                      {formatDisplayMoney(siteConfig.programFees['one-step']?.[size] ?? 29)}
                    </button>
                  </td>
                  <td className="py-2 px-4 font-mono-tabular font-semibold text-[#F8FAFC]">
                    <button
                      type="button"
                      onClick={() => onSelectProgram('instant')}
                      className="text-emerald-400 hover:underline cursor-pointer"
                    >
                      {formatDisplayMoney(siteConfig.programFees.instant?.[size] ?? 139)}
                    </button>
                  </td>
                  <td className="py-2 px-4 font-mono-tabular font-semibold text-emerald-400">
                    $0
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Configuration Column */}
          <div className="lg:col-span-7 space-y-8">
            {/* Step 1: Program Type */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#8B98A9] tracking-wide">
                {t.labels.programType}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {PROGRAMS.map((pid) => {
                  const active = program === pid;
                  const meta = t.programs[pid];
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onSelectProgram(pid)}
                      className={`p-4 text-left rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                        active
                          ? 'bg-[#141B24] border-emerald-400/70 text-[#F8FAFC]'
                          : 'bg-[#11161D] border-[#1E2633] text-[#94A3B8] hover:border-[#2E3A4D] hover:text-[#E2E8F0]'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[#F8FAFC] whitespace-nowrap truncate">
                        {meta.name}
                      </div>
                      <div className="mt-1.5 text-xs text-[#8B98A9] leading-snug">
                        {meta.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Account Capital Allocation */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-[#8B98A9] tracking-wide">
                  {t.labels.accountSize}
                </div>
                <span className="text-xs font-medium text-emerald-400">
                  {t.labels.specialBadge}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {ACCOUNT_SIZES.map((s) => {
                  const active = size === s;
                  const itemFee = liveFees[s] ?? spec.feesBySize[s];
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onSelectSize(s)}
                      className={`py-2.5 px-2 rounded-lg border text-center transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                        active
                          ? 'bg-emerald-400 text-[#062419] border-emerald-400'
                          : 'bg-[#11161D] text-[#CBD5E1] border-[#1E2633] hover:border-[#2E3A4D]'
                      }`}
                    >
                      <div className="text-sm font-semibold font-mono-tabular">
                        {formatDisplayMoney(s)}
                      </div>
                      <div
                        className={`text-[11px] font-mono-tabular mt-0.5 ${
                          active ? 'text-[#062419]/80' : 'text-[#8B98A9]'
                        }`}
                      >
                        {formatDisplayMoney(itemFee)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Platform + WebTrader Direct Launch */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs font-semibold text-[#8B98A9] tracking-wide">
                  {t.labels.platform}
                </div>
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  <span>{lang === 'bn' ? 'AK WebTrader চালু করুন' : 'Launch AK WebTrader'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {PLATFORMS.map((plat) => {
                  const active = platform === plat;
                  return (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => onSelectPlatform(plat)}
                      className={`py-3 px-4 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                        active
                          ? 'bg-[#141B24] border-emerald-400/70 text-[#F8FAFC]'
                          : 'bg-[#11161D] border-[#1E2633] text-[#94A3B8] hover:border-[#2E3A4D]'
                      }`}
                    >
                      {plat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 4: Optional Upgrades */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#8B98A9] tracking-wide">
                {t.labels.addons}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={upgradeSplit}
                  onClick={onToggleSplit}
                  className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    upgradeSplit
                      ? 'bg-[#141B24] border-emerald-400/70 text-[#F8FAFC]'
                      : 'bg-[#11161D] border-[#1E2633] text-[#94A3B8] hover:border-[#2E3A4D]'
                  }`}
                >
                  <span className="text-xs font-medium">{t.labels.addonSplit}</span>
                  <span
                    className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border ${
                      upgradeSplit
                        ? 'bg-emerald-400 border-emerald-400 text-[#062419]'
                        : 'border-[#334155]'
                    }`}
                  >
                    {upgradeSplit && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>

                <button
                  type="button"
                  role="checkbox"
                  aria-checked={upgradeWeekly}
                  onClick={onToggleWeekly}
                  className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    upgradeWeekly
                      ? 'bg-[#141B24] border-emerald-400/70 text-[#F8FAFC]'
                      : 'bg-[#11161D] border-[#1E2633] text-[#94A3B8] hover:border-[#2E3A4D]'
                  }`}
                >
                  <span className="text-xs font-medium">{t.labels.addonWeekly}</span>
                  <span
                    className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border ${
                      upgradeWeekly
                        ? 'bg-emerald-400 border-emerald-400 text-[#062419]'
                        : 'border-[#334155]'
                    }`}
                  >
                    {upgradeWeekly && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Live Specification Ledger & Checkout Card */}
          <div className="lg:col-span-5 rounded-xl border border-[#1E2633] bg-[#11161D] p-6 space-y-6">
            <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#1E2633]">
              <div>
                <h3 className="text-base font-semibold text-[#F8FAFC]">
                  {t.programs[program].name}
                </h3>
                <p className="text-xs text-[#8B98A9] mt-0.5">
                  {formatDisplayMoney(size)} ({displayCurrency}) · {platform}
                </p>
              </div>
              <div className="text-right">
                <div className="flex items-baseline justify-end gap-2">
                  {originalFee && !upgradeSplit && !upgradeWeekly && (
                    <span className="text-sm text-[#64748B] line-through font-mono-tabular">
                      {formatDisplayMoney(originalFee)}
                    </span>
                  )}
                  <span className="text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
                    {formatDisplayMoney(finalFee)}
                  </span>
                </div>
                <div className="text-[11px] text-emerald-400">
                  {program !== 'instant' ? t.labels.firstPayoutRefund : t.labels.refundableFee}
                </div>
              </div>
            </div>

            <div className="divide-y divide-[#1E2633]">
              {specRows.map((row) => (
                <div
                  key={row.label}
                  className="py-2.5 flex items-center justify-between gap-4 text-sm"
                >
                  <span className="text-[#94A3B8]">{row.label}</span>
                  <span className="font-medium text-[#F1F5F9] font-mono-tabular text-right">
                    {row.value}
                  </span>
                </div>
              ))}
              <div className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <span className="text-[#94A3B8]">
                  {lang === 'bn' ? 'ট্রেডিং সুবিধা' : 'Trading Permissions'}
                </span>
                <span className="font-medium text-emerald-400 text-right">
                  {lang === 'bn'
                    ? 'নিউজ · উইকেন্ড হোল্ডিং · EA অনুমোদিত'
                    : 'News · Weekend Holding · EAs Allowed'}
                </span>
              </div>
            </div>

            {siteConfig.allowNewOrders ? (
              <button
                type="button"
                onClick={() => onProceedCheckout(finalFee, finalSplit, finalCadence)}
                className="w-full py-3 px-5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {t.labels.startCta} — {formatUsd(finalFee)}
              </button>
            ) : (
              <div className="w-full py-3 px-4 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs font-medium text-center">
                {lang === 'bn'
                  ? 'নতুন চ্যালেঞ্জ অর্ডার সাময়িকভাবে অ্যাডমিন কর্তৃক স্থগিত রয়েছে।'
                  : 'New challenge orders are temporarily paused by Admin.'}
              </div>
            )}
          </div>
        </div>

        {/* Dedicated One-Time Free $10,000 Demo Trial Strip */}
        {siteConfig.allowFreeTrial && (
          <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-2xl">
              <div className="text-base font-bold text-[#F8FAFC]">
                {t.labels.freeTrialBannerTitle}
              </div>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                {t.labels.freeTrialBannerDesc}
              </p>
            </div>

            <button
              type="button"
              disabled={freeTrialClaimed || claimingTrial}
              onClick={onClaimFreeTrial}
              className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                freeTrialClaimed
                  ? 'bg-[#141B24] border border-emerald-500/40 text-emerald-400 cursor-default'
                  : 'bg-[#1E2633] hover:bg-[#283344] border border-emerald-400/50 text-[#F8FAFC]'
              }`}
            >
              {freeTrialClaimed && <CheckCircle2 className="w-4 h-4" />}
              <span>
                {claimingTrial
                  ? 'Activating...'
                  : freeTrialClaimed
                    ? t.labels.freeTrialAlreadyUsed
                    : t.labels.freeTrialBannerBtn}
              </span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
