import { useState } from 'react';
import {
  ACCOUNT_SIZES,
  COPY,
  ECONOMIC_EVENTS,
  INSTRUMENT_SPECS,
} from '../data/propFirmData';
import { AccountSize, Language } from '../types/trading';

interface PayoutScalingSectionProps {
  lang: Language;
  defaultSize: AccountSize;
}

export function PayoutScalingSection({ lang, defaultSize }: PayoutScalingSectionProps) {
  const [calcSize, setCalcSize] = useState<AccountSize>(defaultSize);
  const [monthlyReturnPct, setMonthlyReturnPct] = useState<number>(6);
  const [splitPct, setSplitPct] = useState<number>(85);

  const t = COPY[lang].calculator;

  const grossProfit = Math.round((calcSize * monthlyReturnPct) / 100);
  const netTraderPayout = Math.round((grossProfit * splitPct) / 100);
  const perCyclePayout = Math.round(netTraderPayout / 3); // 3 payout cycles per 30-day month (every 10 days)
  const yearOneScaled = Math.min(2000000, Math.round(calcSize * Math.pow(1.25, 4)));

  // Live UTC Market Session Status
  const utcHour = new Date().getUTCHours();
  const sessions = [
    { name: 'Sydney', open: utcHour >= 21 || utcHour < 6, hours: '21:00–06:00 UTC' },
    { name: 'Tokyo', open: utcHour >= 0 && utcHour < 9, hours: '00:00–09:00 UTC' },
    { name: 'London', open: utcHour >= 8 && utcHour < 17, hours: '08:00–17:00 UTC' },
    { name: 'New York', open: utcHour >= 13 && utcHour < 22, hours: '13:00–22:00 UTC' },
  ];

  return (
    <section id="rules" className="border-b border-[#1E2633]">
      <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left: Payout & Capital Scaling Calculator */}
          <div className="lg:col-span-5 rounded-xl border border-[#1E2633] bg-[#11161D] p-6 space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-[#F8FAFC] tracking-tight">
                {t.title}
              </h2>
              <p className="text-xs text-[#8B98A9] leading-relaxed">{t.desc}</p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#94A3B8]">
                {t.accountLabel}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {ACCOUNT_SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setCalcSize(s)}
                    className={`py-2 px-2 rounded-lg border text-xs font-semibold font-mono-tabular transition-colors cursor-pointer ${
                      calcSize === s
                        ? 'bg-[#1E2633] border-emerald-400/70 text-[#F8FAFC]'
                        : 'bg-[#090C10] border-[#1E2633] text-[#8B98A9] hover:text-[#CBD5E1]'
                    }`}
                  >
                    ${(s / 1000).toFixed(0)}K
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#94A3B8] font-medium">{t.monthlyReturn}</span>
                <span className="font-mono-tabular font-semibold text-emerald-400">
                  {monthlyReturnPct}%
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={20}
                step={0.5}
                value={monthlyReturnPct}
                onChange={(e) => setMonthlyReturnPct(Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2">
              {[80, 85, 90].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSplitPct(sp)}
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-mono-tabular font-medium transition-colors cursor-pointer ${
                    splitPct === sp
                      ? 'bg-[#1E2633] border-emerald-400/60 text-[#F8FAFC]'
                      : 'bg-[#090C10] border-[#1E2633] text-[#8B98A9]'
                  }`}
                >
                  {sp}% Split
                </button>
              ))}
            </div>

            <div className="pt-4 border-t border-[#1E2633] space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-[#8B98A9]">{t.perCyclePayout}</div>
                  <div className="text-2xl font-bold text-emerald-400 font-mono-tabular mt-1">
                    ${perCyclePayout.toLocaleString('en-US')}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#8B98A9]">{t.netMonthlyPayout}</div>
                  <div className="text-2xl font-bold text-[#F8FAFC] font-mono-tabular mt-1">
                    ${netTraderPayout.toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#1E2633]">
                <div>
                  <div className="text-xs text-[#8B98A9]">{t.grossProfit}</div>
                  <div className="text-base font-semibold text-[#F1F5F9] font-mono-tabular mt-0.5">
                    ${grossProfit.toLocaleString('en-US')}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#8B98A9]">{t.yearOneScaling}</div>
                  <div className="text-base font-semibold text-[#F1F5F9] font-mono-tabular mt-0.5">
                    ${yearOneScaled.toLocaleString('en-US')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Numbered Editorial Trading Rules */}
          <div className="lg:col-span-7 space-y-6">
            <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-[#F8FAFC] text-balance">
              {t.rulesTitle}
            </h2>

            <div className="divide-y divide-[#1E2633] border-t border-b border-[#1E2633]">
              {t.rules.map((rule) => (
                <div key={rule.title} className="py-5 space-y-1.5">
                  <h3 className="text-base font-semibold text-[#F8FAFC]">
                    {rule.title}
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    {rule.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Institutional Spreads + Economic Calendar & Live Market Sessions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
              {t.instrumentsTitle}
            </h3>
            <div className="overflow-x-auto rounded-xl border border-[#1E2633] bg-[#11161D]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1E2633] text-xs font-medium text-[#8B98A9]">
                    <th className="py-3 px-4">Symbol</th>
                    <th className="py-3 px-4 text-right">Raw Spread</th>
                    <th className="py-3 px-4 text-right">Commission</th>
                    <th className="py-3 px-4 text-right">Max Leverage</th>
                    <th className="py-3 px-4 text-right">Session</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2633] text-sm">
                  {INSTRUMENT_SPECS.map((inst) => (
                    <tr key={inst.symbol} className="hover:bg-[#141B24] h-11">
                      <td className="py-2.5 px-4 font-mono-tabular font-semibold text-[#F8FAFC]">
                        {inst.symbol}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-emerald-400">
                        {inst.spread}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-[#CBD5E1]">
                        {inst.commission}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-[#CBD5E1]">
                        {inst.leverage}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-[#8B98A9]">
                        {inst.session}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
              {t.calendarTitle}
            </h3>

            {/* Live Market Sessions */}
            <div className="grid grid-cols-2 gap-2.5">
              {sessions.map((s) => (
                <div
                  key={s.name}
                  className="rounded-lg border border-[#1E2633] bg-[#11161D] px-3.5 py-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#F8FAFC]">{s.name}</div>
                    <div className="text-[11px] font-mono-tabular text-[#8B98A9]">
                      {s.hours}
                    </div>
                  </div>
                  <span
                    className={`font-medium ${
                      s.open ? 'text-emerald-400' : 'text-[#64748B]'
                    }`}
                  >
                    {s.open ? 'Open' : 'Closed'}
                  </span>
                </div>
              ))}
            </div>

            {/* Upcoming Economic Releases */}
            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] divide-y divide-[#1E2633]">
              {ECONOMIC_EVENTS.map((ev) => (
                <div
                  key={ev.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-medium text-[#F1F5F9]">
                      {ev.currency} · {ev.event}
                    </div>
                    <div className="text-[11px] font-mono-tabular text-[#8B98A9]">
                      {ev.timeUtc} · Forecast {ev.forecast} (Prev {ev.previous})
                    </div>
                  </div>
                  <span
                    className={`font-medium shrink-0 ${
                      ev.impact === 'High' ? 'text-amber-400' : 'text-[#94A3B8]'
                    }`}
                  >
                    {ev.impact}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4-Stage Capital Scaling Plan Ladder & Allowed vs Restricted Strategy Matrix */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-4 border-t border-[#1E2633]">
          <div className="lg:col-span-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
                {lang === 'bn'
                  ? 'ক্যাপিটাল স্কেলিং রোডম্যাপ (২,০০০,০০০ ডলার পর্যন্ত)'
                  : 'Funded Capital Scaling Plan (Up to $2,000,000)'}
              </h3>
              <p className="text-xs text-[#8B98A9]">
                {lang === 'bn'
                  ? 'ধারাবাহিক প্রফিট টার্গেট পূরণ করলে অতিরিক্ত কোনো ফি ছাড়াই ক্যাপিটাল ও প্রফিট স্প্লিট স্বয়ংক্রিয়ভাবে বৃদ্ধি পায়।'
                  : 'Consistent profitability unlocks automatic balance increases and higher profit splits with zero extra evaluation fees.'}
              </p>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] divide-y divide-[#1E2633]">
              {(lang === 'bn'
                ? [
                    {
                      stage: '০১. ফান্ডেড বেস',
                      req: 'মূল্যায়ন পাস (২-স্টেপ / ১-স্টেপ / ইনস্ট্যান্ট)',
                      boost: '৮০% স্প্লিট · প্রতি ১০ দিনে পেআউট',
                    },
                    {
                      stage: '০২. স্কেলিং মাইলস্টোন ১',
                      req: '৩ মাসে মোট +১০% প্রফিট ও কমপক্ষে ২টি পেআউট',
                      boost: '+২৫% ক্যাপিটাল বৃদ্ধি · ৮৫% স্প্লিট',
                    },
                    {
                      stage: '০৩. স্কেলিং মাইলস্টোন ২',
                      req: 'ধারাবাহিক +১২% রিটার্ন ও শূন্য ড্রডাউন ভঙ্গ',
                      boost: '+৫০% ক্যাপিটাল বৃদ্ধি · ৯০% স্প্লিট',
                    },
                    {
                      stage: '০৪. ইনস্টিটিউশনাল প্রাইম',
                      req: '৬+ সফল পেআউট সাইকেল সম্পন্ন',
                      boost: '২x ক্যাপিটাল · সর্বোচ্চ $2,000,000 সীমা',
                    },
                  ]
                : [
                    {
                      stage: '01. Funded Baseline',
                      req: 'Pass evaluation or start Instant Funding',
                      boost: '80% Split · Payouts every 10 days',
                    },
                    {
                      stage: '02. Scaling Milestone 1',
                      req: '+10% net profit over 90 days & 2 payouts',
                      boost: '+25% Capital Boost · 85% Split',
                    },
                    {
                      stage: '03. Scaling Milestone 2',
                      req: '+12% cumulative return with zero rule breaches',
                      boost: '+50% Capital Boost · 90% Split',
                    },
                    {
                      stage: '04. Institutional Prime',
                      req: '6+ verified funded payout cycles completed',
                      boost: '2x Capital Scale · Up to $2,000,000 Cap',
                    },
                  ]
              ).map((step) => (
                <div
                  key={step.stage}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#F8FAFC]">{step.stage}</div>
                    <div className="text-[#8B98A9] mt-0.5">{step.req}</div>
                  </div>
                  <div className="font-mono-tabular font-semibold text-emerald-400 shrink-0">
                    {step.boost}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
                {lang === 'bn'
                  ? 'অনুমোদিত ট্রেডিং কৌশল বনাম নিষিদ্ধ নিয়ম'
                  : 'Allowed Trading Conditions vs Prohibited Rules'}
              </h3>
              <p className="text-xs text-[#8B98A9]">
                {lang === 'bn'
                  ? 'স্বচ্ছ রুলস পলিসি — রিয়েল মার্কেট আচরণের জন্য সম্পূর্ণ স্বাধীনতা, শুধু প্রতারণামূলক এক্সপ্লয়েট নিষিদ্ধ।'
                  : 'Clear execution guidelines built for real market strategies with zero hidden consistency traps.'}
              </p>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] divide-y divide-[#1E2633] text-xs">
              {(lang === 'bn'
                ? [
                    { rule: 'হাই-ইমপ্যাক্ট নিউজ ট্রেডিং (NFP / CPI)', status: 'অনুমোদিত', allowed: true },
                    { rule: 'উইকেন্ড ও ওভারনাইট পজিশন হোল্ডিং', status: 'অনুমোদিত', allowed: true },
                    { rule: 'এক্সপার্ট অ্যাডভাইজার (EA) ও ট্রেড কপি', status: 'অনুমোদিত (নিজস্ব অ্যাকাউন্ট)', allowed: true },
                    { rule: 'ল্যাটেন্সি / টিক আর্বিট্রেজ ও ফ্ল্যাশ এক্সপ্লয়েট', status: 'নিষিদ্ধ', allowed: false },
                    { rule: 'একাধিক অ্যাকাউন্টে বিপরীত হেজিং (Group Hedge)', status: 'নিষিদ্ধ', allowed: false },
                    { rule: 'অ্যাকাউন্ট পাসিং সার্ভিস বা ৩য়-পক্ষ শেয়ারিং', status: 'নিষিদ্ধ', allowed: false },
                  ]
                : [
                    { rule: 'High-Impact News Trading (NFP / CPI / FOMC)', status: 'Allowed', allowed: true },
                    { rule: 'Overnight & Weekend Position Holding', status: 'Allowed', allowed: true },
                    { rule: 'Automated EAs, Bots & Personal Copy Trading', status: 'Allowed', allowed: true },
                    { rule: 'Latency / Tick Arbitrage & Feed Exploitation', status: 'Prohibited', allowed: false },
                    { rule: 'Cross-Account Reverse Group Hedging', status: 'Prohibited', allowed: false },
                    { rule: 'Third-Party Account Sharing / Passing Services', status: 'Prohibited', allowed: false },
                  ]
              ).map((item) => (
                <div
                  key={item.rule}
                  className="px-4 py-3 flex items-center justify-between gap-4"
                >
                  <span className="text-[#CBD5E1]">{item.rule}</span>
                  <span
                    className={`font-medium shrink-0 ${
                      item.allowed ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
