import { Check, CheckCircle2 } from 'lucide-react';
import { ACCOUNT_SIZES, CHALLENGE_SPECS, COPY } from '../data/propFirmData';
import {
  AccountSize,
  Language,
  PaidProgramId,
  TradingPlatform,
} from '../types/trading';

interface ChallengeConfiguratorProps {
  lang: Language;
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
}

const PLATFORMS: TradingPlatform[] = ['MetaTrader 5', 'cTrader', 'Match-Trader'];
const PROGRAMS: PaidProgramId[] = ['two-step', 'one-step', 'instant'];

export function ChallengeConfigurator({
  lang,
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
}: ChallengeConfiguratorProps) {
  const t = COPY[lang].configurator;
  const spec = CHALLENGE_SPECS[program];

  const baseFee = spec.feesBySize[size];
  const originalFee = spec.originalFeesBySize?.[size];
  const splitMultiplier = upgradeSplit ? 0.15 : 0;
  const weeklyMultiplier = upgradeWeekly ? 0.1 : 0;
  const finalFee = Math.round(baseFee * (1 + splitMultiplier + weeklyMultiplier));

  const finalSplit = upgradeSplit ? 90 : spec.baseSplitPct;
  const finalCadence = upgradeWeekly ? 5 : spec.payoutCadenceDays;

  const formatUsd = (val: number) => `$${val.toLocaleString('en-US')}`;

  const specRows = [
    {
      label: t.labels.phase1Target,
      value:
        spec.phase1TargetPct !== null
          ? `${spec.phase1TargetPct}% (${formatUsd((size * spec.phase1TargetPct) / 100)})`
          : t.labels.none,
    },
    {
      label: t.labels.phase2Target,
      value:
        spec.phase2TargetPct !== null
          ? `${spec.phase2TargetPct}% (${formatUsd((size * spec.phase2TargetPct) / 100)})`
          : t.labels.none,
    },
    {
      label: t.labels.dailyLoss,
      value: `${spec.dailyLossPct}% (${formatUsd((size * spec.dailyLossPct) / 100)})`,
    },
    {
      label: t.labels.maxDrawdown,
      value: `${spec.maxDrawdownPct}% (${formatUsd((size * spec.maxDrawdownPct) / 100)})`,
    },
    {
      label: t.labels.drawdownModel,
      value: spec.drawdownType,
    },
    {
      label: t.labels.minDays,
      value: `${spec.minTradingDays} ${t.labels.daysUnit}`,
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
        <div className="max-w-2xl space-y-2.5">
          <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-[#F8FAFC] text-balance">
            {t.sectionTitle}
          </h2>
          <p className="text-sm lg:text-base text-[#94A3B8] leading-relaxed">
            {t.sectionDesc}
          </p>
        </div>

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
                  const itemFee = spec.feesBySize[s];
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
                        {formatUsd(s)}
                      </div>
                      <div
                        className={`text-[11px] font-mono-tabular mt-0.5 ${
                          active ? 'text-[#062419]/80' : 'text-[#8B98A9]'
                        }`}
                      >
                        ${itemFee}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Platform */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#8B98A9] tracking-wide">
                {t.labels.platform}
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
                  {formatUsd(size)} · {platform}
                </p>
              </div>
              <div className="text-right">
                <div className="flex items-baseline justify-end gap-2">
                  {originalFee && !upgradeSplit && !upgradeWeekly && (
                    <span className="text-sm text-[#64748B] line-through font-mono-tabular">
                      {formatUsd(originalFee)}
                    </span>
                  )}
                  <span className="text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
                    {formatUsd(finalFee)}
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
            </div>

            <button
              type="button"
              onClick={() => onProceedCheckout(finalFee, finalSplit, finalCadence)}
              className="w-full py-3 px-5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              {t.labels.startCta} — {formatUsd(finalFee)}
            </button>
          </div>
        </div>

        {/* Dedicated One-Time Free $10,000 Demo Trial Strip */}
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
      </div>
    </section>
  );
}
