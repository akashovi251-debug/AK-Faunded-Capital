import { useMemo, useState } from 'react';
import { Search, User } from 'lucide-react';
import { COPY, VERIFIED_PAYOUTS } from '../data/propFirmData';
import { Language } from '../types/trading';

interface ProofAndPayoutsProps {
  lang: Language;
}

const PORTRAIT_PATHS = [
  '/src/assets/images/trader_portrait_one_1796686371930.jpg',
  '/src/assets/images/trader_portrait_two_1796686372890.jpg',
];

export function ProofAndPayouts({ lang }: ProofAndPayoutsProps) {
  const [methodFilter, setMethodFilter] = useState<'all' | 'usdt' | 'local' | 'bank'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  const t = COPY[lang].proof;

  const filteredPayouts = useMemo(() => {
    return VERIFIED_PAYOUTS.filter((item) => {
      const matchesMethod =
        methodFilter === 'all' ||
        (methodFilter === 'usdt' && item.method === 'USDT (TRC20)') ||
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

  return (
    <section id="payouts" className="border-b border-[#1E2633] bg-[#0B0F14]">
      <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20 space-y-16">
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
