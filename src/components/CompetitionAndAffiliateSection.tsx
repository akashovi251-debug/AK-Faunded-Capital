import { useState } from 'react';
import { ArrowUpRight, Award, Users } from 'lucide-react';
import { AFFILIATE_TIERS, COMPETITION_PRIZES } from '../data/propFirmData';
import { Language, SiteConfig } from '../types/trading';

interface CompetitionAndAffiliateSectionProps {
  lang: Language;
  siteConfig: SiteConfig;
  freeTrialClaimed: boolean;
  claimingTrial: boolean;
  onJoinCompetition: () => void;
  onOpenAffiliatePortal: () => void;
}

export function CompetitionAndAffiliateSection({
  lang,
  siteConfig,
  freeTrialClaimed,
  claimingTrial,
  onJoinCompetition,
  onOpenAffiliatePortal,
}: CompetitionAndAffiliateSectionProps) {
  const [monthlyReferrals, setMonthlyReferrals] = useState<number>(18);
  const [avgOrderFee, setAvgOrderFee] = useState<number>(59);

  const activeTier =
    [...AFFILIATE_TIERS]
      .reverse()
      .find((tier) => monthlyReferrals >= tier.minRefs) ?? AFFILIATE_TIERS[0];

  const estimatedCommission = Math.round(
    (monthlyReferrals * avgOrderFee * activeTier.ratePct) / 100
  );

  return (
    <section id="competitions" className="border-b border-[#1E2633] bg-[#090C10]">
      <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20 space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-[#F8FAFC] text-balance">
            {lang === 'bn'
              ? 'মাসিক ট্রেডিং প্রতিযোগিতা ও ৪-স্তরের অ্যাফিলিয়েট প্রোগ্রাম'
              : 'Monthly Trading Competitions & Tiered Partner Program'}
          </h2>
          <p className="text-sm lg:text-base text-[#94A3B8] leading-relaxed">
            {lang === 'bn'
              ? '$১০০,০০০ ডেমো প্রতিযোগিতায় ফ্রি ফান্ডেড অ্যাকাউন্ট জিতুন অথবা রেফারেল পার্টনার হিসেবে ২০% পর্যন্ত কমিশন আয় করুন।'
              : 'Compete risk-free on a $100,000 demo account to win funded challenges, or earn up to 20% recurring partner commissions.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Monthly $100,000 Demo Competition */}
          <div className="lg:col-span-6 rounded-xl border border-[#1E2633] bg-[#11161D] p-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#1E2633]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                    <Award className="w-4 h-4" />
                    <span>
                      {lang === 'bn'
                        ? 'ফ্রি এন্ট্রি · প্রতি মাসে $100K ডেমো'
                        : 'Free Entry · Monthly $100,000 Sprint'}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#F8FAFC]">
                    {lang === 'bn'
                      ? 'AK Faunded মাসিক ট্রেডিং চ্যাম্পিয়নশিপ'
                      : 'AK Faunded Monthly Trading Competition'}
                  </h3>
                </div>
                <div className="text-right font-mono-tabular shrink-0">
                  <div className="text-base font-bold text-[#F8FAFC]">$100,000</div>
                  <div className="text-[11px] text-[#8B98A9]">
                    {lang === 'bn' ? 'ডেমো ব্যালেন্স' : 'Demo Capital'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[#090C10] border border-[#1E2633]">
                  <div className="text-[#8B98A9]">
                    {lang === 'bn' ? 'দৈনিক ড্রডাউন' : 'Daily Loss'}
                  </div>
                  <div className="font-mono-tabular font-semibold text-[#F8FAFC] mt-1">
                    4% Max
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#090C10] border border-[#1E2633]">
                  <div className="text-[#8B98A9]">
                    {lang === 'bn' ? 'সর্বোচ্চ ড্রডাউন' : 'Max Drawdown'}
                  </div>
                  <div className="font-mono-tabular font-semibold text-[#F8FAFC] mt-1">
                    8% Static
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#090C10] border border-[#1E2633]">
                  <div className="text-[#8B98A9]">
                    {lang === 'bn' ? 'প্ল্যাটফর্ম' : 'Platform'}
                  </div>
                  <div className="font-semibold text-emerald-400 mt-1">
                    AK WebTrader / MT5
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[#1E2633] bg-[#090C10] divide-y divide-[#1E2633] text-xs">
                {COMPETITION_PRIZES.map((prize) => (
                  <div
                    key={prize.rankEn}
                    className="px-4 py-2.5 flex items-center justify-between gap-4"
                  >
                    <span className="font-semibold text-[#F1F5F9]">
                      {lang === 'bn' ? prize.rankBn : prize.rankEn}
                    </span>
                    <span className="font-mono-tabular text-emerald-400 text-right">
                      {lang === 'bn' ? prize.rewardBn : prize.rewardEn}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#8B98A9]">
                {lang === 'bn'
                  ? 'সেরা ১০ জন ট্রেডার রিয়েল মূল্যায়ন অ্যাকাউন্ট জিতবেন'
                  : 'Top 10 performers win funded challenge accounts'}
              </span>
              <button
                type="button"
                disabled={claimingTrial}
                onClick={onJoinCompetition}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {claimingTrial
                    ? 'Activating...'
                    : freeTrialClaimed || !siteConfig.allowFreeTrial
                      ? lang === 'bn'
                        ? 'প্রতিযোগিতা পোর্টাল খুলুন'
                        : 'Open Competition Desk'
                      : lang === 'bn'
                        ? 'ফ্রি প্রতিযোগিতায় যোগ দিন'
                        : 'Join Free Competition'}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right: 4-Tier Affiliate Partner Program */}
          <div className="lg:col-span-6 rounded-xl border border-[#1E2633] bg-[#11161D] p-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#1E2633]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                    <Users className="w-4 h-4" />
                    <span>
                      {lang === 'bn'
                        ? 'ব্রোঞ্জ ১০% থেকে প্ল্যাটিনাম ২০%'
                        : 'Bronze 10% up to Platinum 20%'}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#F8FAFC]">
                    {lang === 'bn'
                      ? 'পার্টনার ও অ্যাফিলিয়েট কমিশন ক্যালকুলেটর'
                      : '4-Tier Affiliate Partner Earnings'}
                  </h3>
                </div>
                <div className="text-right font-mono-tabular shrink-0">
                  <div className="text-lg font-bold text-emerald-400">
                    ${estimatedCommission.toLocaleString('en-US')}/mo
                  </div>
                  <div className="text-[11px] text-[#8B98A9]">
                    {lang === 'bn' ? activeTier.nameBn : activeTier.name} ({activeTier.ratePct}%)
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">
                    {lang === 'bn' ? 'মাসিক রেফারেল সংখ্যা' : 'Monthly Active Referrals'}
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#F8FAFC]">
                    {monthlyReferrals} {lang === 'bn' ? 'জন' : 'traders'}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={60}
                  step={1}
                  value={monthlyReferrals}
                  onChange={(e) => setMonthlyReferrals(Number(e.target.value))}
                  aria-label="Monthly Active Referrals"
                  className="w-full accent-emerald-400 cursor-pointer"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-[#94A3B8]">
                    {lang === 'bn' ? 'গড় চ্যালেঞ্জ ফি' : 'Avg Challenge Fee'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[20, 59, 149, 269].map((fee) => (
                      <button
                        key={fee}
                        type="button"
                        onClick={() => setAvgOrderFee(fee)}
                        className={`px-2.5 py-1 text-xs font-mono-tabular rounded border cursor-pointer ${
                          avgOrderFee === fee
                            ? 'bg-[#1E2633] border-emerald-400/70 text-emerald-300'
                            : 'bg-[#090C10] border-[#1E2633] text-[#8B98A9]'
                        }`}
                      >
                        ${fee}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[#1E2633] bg-[#090C10] divide-y divide-[#1E2633] text-xs">
                {AFFILIATE_TIERS.map((tier) => {
                  const isCurrent = tier.id === activeTier.id;
                  return (
                    <div
                      key={tier.id}
                      className={`px-4 py-2.5 flex items-center justify-between gap-4 ${
                        isCurrent ? 'bg-[#141B24]' : ''
                      }`}
                    >
                      <div>
                        <span
                          className={`font-semibold ${
                            isCurrent ? 'text-emerald-400' : 'text-[#F1F5F9]'
                          }`}
                        >
                          {lang === 'bn' ? tier.nameBn : tier.name}
                        </span>
                        <span className="text-[#8B98A9] ml-2">
                          · {tier.range} {lang === 'bn' ? 'রেফারেল' : 'referrals'}
                        </span>
                      </div>
                      <span className="font-mono-tabular font-semibold text-[#F8FAFC]">
                        {tier.ratePct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#8B98A9]">
                {lang === 'bn'
                  ? 'bKash, Nagad বা Binance USDT-তে কমিশন উত্তোলন'
                  : 'Settle partner commissions via bKash, Nagad, or USDT'}
              </span>
              <button
                type="button"
                onClick={onOpenAffiliatePortal}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#2B3748] bg-[#141B24] hover:border-emerald-400/60 text-xs font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {lang === 'bn' ? 'পার্টনার রেফারেল লিংক নিন' : 'Get Partner Referral Link'}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
