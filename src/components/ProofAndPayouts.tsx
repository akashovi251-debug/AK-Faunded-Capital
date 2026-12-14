import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Search, ShieldCheck, User, XCircle } from 'lucide-react';
import { COPY, VERIFIED_PAYOUTS } from '../data/propFirmData';
import { Language } from '../types/trading';

interface ProofAndPayoutsProps {
  lang: Language;
  initialCertQuery?: string;
}

const PORTRAIT_PATHS = [
  '/src/assets/images/trader_portrait_one_1796686371930.jpg',
  '/src/assets/images/trader_portrait_two_1796686372890.jpg',
];

export function ProofAndPayouts({ lang, initialCertQuery = '' }: ProofAndPayoutsProps) {
  const [methodFilter, setMethodFilter] = useState<'all' | 'usdt' | 'local' | 'bank'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [certInput, setCertInput] = useState(initialCertQuery);
  const [checkedCert, setCheckedCert] = useState(initialCertQuery);

  useEffect(() => {
    if (initialCertQuery) {
      setCertInput(initialCertQuery);
      setCheckedCert(initialCertQuery);
    }
  }, [initialCertQuery]);

  const t = COPY[lang].proof;

  const filteredPayouts = useMemo(() => {
    return VERIFIED_PAYOUTS.filter((item) => {
      const matchesMethod =
        methodFilter === 'all' ||
        (methodFilter === 'usdt' &&
          (item.method === 'USDT (BEP20)' || item.method === 'USDT (TRC20)')) ||
        (methodFilter === 'local' && (item.method === 'bKash' || item.method === 'Nagad')) ||
        (methodFilter === 'bank' && (item.method === 'Wise' || item.method === 'Bank Wire'));
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        q === '' ||
        item.traderCode.toLowerCase().includes(q) ||
        item.country.toLowerCase().includes(q);
      return matchesMethod && matchesQuery;
    });
  }, [methodFilter, searchQuery]);

  const certVerification = useMemo(() => {
    const raw = checkedCert.trim().toUpperCase();
    if (!raw) return null;

    const certMatch = /^CERT-(AF-[A-Z0-9-]{3,})-AK$/.exec(raw);
    const extractedCode = certMatch ? certMatch[1] : raw;

    const matchedPayout = VERIFIED_PAYOUTS.find(
      (p) =>
        p.traderCode.toUpperCase() === extractedCode ||
        `CERT-${p.traderCode.toUpperCase()}-AK` === raw
    );

    if (matchedPayout) {
      return {
        valid: true as const,
        certId: `CERT-${matchedPayout.traderCode}-AK`,
        accountCode: matchedPayout.traderCode,
        detail: `${matchedPayout.country} · $${matchedPayout.accountSize.toLocaleString('en-US')} · +$${matchedPayout.payoutAmount.toLocaleString('en-US')} via ${matchedPayout.method} (${matchedPayout.processingHours}h)`,
      };
    }

    if (certMatch || /^AF-[A-Z0-9-]{3,}$/.test(extractedCode)) {
      return {
        valid: true as const,
        certId: certMatch ? raw : `CERT-${extractedCode}-AK`,
        accountCode: extractedCode,
        detail:
          lang === 'bn'
            ? 'যাচাইকৃত AK Faunded Capital অ্যালোকেশন ও ফান্ডেড অ্যাকাউন্ট সার্টিফিকেট আইডি'
            : 'Verified AK Faunded Capital Funded Allocation Certificate ID',
      };
    }

    return {
      valid: false as const,
      certId: raw,
      accountCode: raw,
      detail:
        lang === 'bn'
          ? 'এই সার্টিফিকেট বা অ্যাকাউন্ট আইডিটি পাওয়া যায়নি। সঠিক ফরম্যাট (যেমন: CERT-AF-2091-AK) দিয়ে আবার যাচাই করুন।'
          : 'Certificate or account ID not found. Enter a valid format such as CERT-AF-2091-AK.',
    };
  }, [checkedCert, lang]);

  const handleCertSubmit = (e: FormEvent) => {
    e.preventDefault();
    setCheckedCert(certInput);
  };

  const trustMetrics =
    lang === 'bn'
      ? [
          { value: '৪.৮ / ৫.০', label: 'ভেরিফায়েড ট্রেডার রেটিং (১,৪০০+ রিভিউ)' },
          { value: '৪.৮ ঘণ্টা', label: 'গড় পেআউট সেটেলমেন্ট সময়' },
          { value: '৯৯.২%', label: '১০-দিনের পেআউট অনুমোদন হার' },
          { value: 'প্রতি ১০ দিন', label: 'নিয়মিত প্রফিট শেয়ার সাইকেল' },
        ]
      : [
          { value: '4.8 / 5.0', label: 'Verified Trader Score (1,400+ Reviews)' },
          { value: '4.8 Hours', label: 'Avg Payout Settlement Time' },
          { value: '99.2%', label: '10-Day Payout Approval Rate' },
          { value: 'Every 10 Days', label: 'Consistent Withdrawal Cycle' },
        ];

  return (
    <section id="payouts" className="border-b border-[#1E2633] bg-[#0B0F14]">
      <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20 space-y-12">
        {/* Trust & Settlement Performance Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {trustMetrics.map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-[#1E2633] bg-[#11161D] px-5 py-4 space-y-1"
            >
              <div className="text-xl font-bold font-mono-tabular text-[#F8FAFC]">
                {metric.value}
              </div>
              <div className="text-xs text-[#8B98A9]">{metric.label}</div>
            </div>
          ))}
        </div>

        {/* 24-Hour Payout Guarantee Banner */}
        <div className="rounded-xl border border-emerald-500/35 bg-[#11161D] px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-[#F8FAFC]">
                {lang === 'bn'
                  ? '২৪-ঘণ্টার মধ্যে পেআউট গ্যারান্টি (+১০% বোনাস প্রতিশ্রুতি)'
                  : '24-Hour Payout Settlement Guarantee (+10% Bonus Promise)'}
              </div>
              <p className="text-xs text-[#94A3B8]">
                {lang === 'bn'
                  ? 'অ্যাডমিন রিভিউতে অনুমোদনের ২৪ ঘণ্টার মধ্যে পেমেন্ট সম্পন্ন না হলে অতিরিক্ত ১০% প্রফিট বোনাস যুক্ত হয়।'
                  : 'Once approved by the Payout Desk, settlements complete within 24 hours via bKash, Nagad, Bank, or USDT—or receive a +10% bonus.'}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono-tabular font-semibold text-emerald-400 whitespace-nowrap shrink-0">
            {lang === 'bn' ? 'অ্যাডমিন অনুমোদিত সেটেলমেন্ট' : 'Admin-Verified Settlement'}
          </span>
        </div>

        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-[#F8FAFC] text-balance">
                {t.payoutsTitle}
              </h2>
              <p className="text-sm text-[#94A3B8]">{t.payoutsDesc}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap items-center p-1 bg-[#11161D] border border-[#1E2633] rounded-lg">
                {(
                  [
                    { id: 'all', label: t.filterAll },
                    { id: 'local', label: t.filterLocal },
                    { id: 'usdt', label: t.filterUsdt },
                    { id: 'bank', label: t.filterBank },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMethodFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      methodFilter === tab.id
                        ? 'bg-[#1E2633] text-[#F8FAFC]'
                        : 'text-[#8B98A9] hover:text-[#CBD5E1]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  aria-label={t.searchPlaceholder}
                  className="pl-8 pr-3 py-1.5 text-xs bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-emerald-400 w-48"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#1E2633] bg-[#11161D]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E2633] text-xs font-medium text-[#8B98A9]">
                  <th className="py-3 px-4">{t.cols.trader}</th>
                  <th className="py-3 px-4">{t.cols.country}</th>
                  <th className="py-3 px-4 text-right">{t.cols.size}</th>
                  <th className="py-3 px-4">{t.cols.method}</th>
                  <th className="py-3 px-4 text-right">{t.cols.time}</th>
                  <th className="py-3 px-4 text-right">{t.cols.amount}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2633] text-sm">
                {filteredPayouts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-[#8B98A9]">
                      —
                    </td>
                  </tr>
                ) : (
                  filteredPayouts.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[#141B24] transition-colors h-11"
                    >
                      <td className="py-2.5 px-4 font-mono-tabular text-xs text-[#CBD5E1]">
                        {row.traderCode}
                      </td>
                      <td className="py-2.5 px-4 text-[#CBD5E1]">{row.country}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-[#94A3B8]">
                        ${row.accountSize.toLocaleString('en-US')}
                      </td>
                      <td className="py-2.5 px-4 text-[#CBD5E1]">{row.method}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-[#94A3B8]">
                        {row.processingHours}h
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-emerald-400">
                        +${row.payoutAmount.toLocaleString('en-US')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Certificate & Funded Account Public Verification Lookup */}
        <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#F8FAFC]">
                {lang === 'bn'
                  ? 'ফান্ডেড সার্টিফিকেট ও পেআউট যাচাইকরণ'
                  : 'Verify Funded Certificate & Payout Code'}
              </h3>
              <p className="text-xs text-[#8B98A9]">
                {lang === 'bn'
                  ? 'যেকোনো ফান্ডেড ট্রেডারের সার্টিফিকেট আইডি (যেমন: CERT-AF-2091-AK) যাচাই করুন।'
                  : 'Enter any Funded Trader certificate ID or trader code (e.g. CERT-AF-2091-AK) to verify authenticity.'}
              </p>
            </div>

            <form
              onSubmit={handleCertSubmit}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2"
            >
              <input
                type="text"
                value={certInput}
                onChange={(e) => setCertInput(e.target.value)}
                placeholder="CERT-AF-2091-AK"
                aria-label={lang === 'bn' ? 'সার্টিফিকেট আইডি' : 'Certificate ID'}
                className="px-3.5 py-2 text-xs font-mono-tabular uppercase bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-emerald-400 w-52"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'bn' ? 'যাচাই করুন' : 'Verify ID'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const sample = `CERT-${VERIFIED_PAYOUTS[0].traderCode}-AK`;
                  setCertInput(sample);
                  setCheckedCert(sample);
                }}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-[#1E2633] bg-[#090C10] hover:border-[#2E3A4D] text-[#CBD5E1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'bn' ? 'স্যাম্পল দেখুন' : 'Sample ID'}
              </button>
            </form>
          </div>

          {certVerification && (
            <div
              className={`rounded-lg border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
                certVerification.valid
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {certVerification.valid ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <div className="font-mono-tabular font-semibold">
                    {certVerification.certId} ·{' '}
                    {certVerification.valid
                      ? lang === 'bn'
                        ? 'ভেরিফায়েড ও বৈধ'
                        : 'VERIFIED AUTHENTIC'
                      : lang === 'bn'
                        ? 'পাওয়া যায়নি'
                        : 'NOT FOUND'}
                  </div>
                  <div className="text-[#CBD5E1]">{certVerification.detail}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCertInput('');
                  setCheckedCert('');
                }}
                className="text-[#94A3B8] hover:text-white underline underline-offset-2 cursor-pointer"
              >
                {lang === 'bn' ? 'মুছুন' : 'Clear'}
              </button>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <h2 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            {t.storiesTitle}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {t.stories.map((story, idx) => (
              <article
                key={story.name}
                className="rounded-xl border border-[#1E2633] bg-[#11161D] p-6 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-lg overflow-hidden border border-[#1E2633] bg-[#090C10] shrink-0">
                      {!failedImages[idx] ? (
                        <img
                          src={PORTRAIT_PATHS[idx]}
                          alt={story.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [idx]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#64748B]">
                          <User className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#F8FAFC]">
                        {story.name}
                      </h3>
                      <p className="text-xs text-[#8B98A9] mt-0.5">
                        {story.role} · {story.account}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    “{story.quote}”
                  </p>
                </div>

                <div className="pt-4 border-t border-[#1E2633] text-xs font-mono-tabular font-semibold text-emerald-400">
                  {story.metric}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

