import React, { useMemo, useState } from 'react';
import type { MatchedPair, SeoulDataSet } from '../types';
import {
  cx,
  formatKRW,
  formatPct,
  formatWon,
  shortCategory,
} from '../utils/formatters';
import { COMPUTERS } from '../utils/analysis';
import {
  Callout,
  Card,
  Section,
  Segmented,
  Tag,
} from './ui';
import { Newspaper, Search } from 'lucide-react';

/* ==================================================================
   SECTION 02 — 74-PAIR EXPLORER & JUMP CONTEXT
================================================================== */

export const ScreeningSection: React.FC<{ data: SeoulDataSet }> = ({ data }) => {
  const [scope, setScope] = useState<'qualified' | 'all'>('qualified');
  const [catFilter, setCatFilter] = useState<'All' | string>('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'krw' | 'pct' | 'txn'>('krw');

  const qualifyingPctRanks = useMemo(() => {
    const sorted = [...data.matched_pairs.filter((p) => p.qualifies)].sort(
      (a, b) => b.sales_growth_pct - a.sales_growth_pct
    );
    const map = new Map<string, number>();
    sorted.forEach((p, idx) => map.set(`${p.district}|${p.category}`, idx + 1));
    return map;
  }, [data.matched_pairs]);

  const rows: MatchedPair[] = useMemo(() => {
    let base = scope === 'qualified' ? data.matched_pairs.filter((p) => p.qualifies) : data.matched_pairs;
    if (catFilter !== 'All') {
      base = base.filter((p) => p.category === catFilter);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      base = base.filter(
        (p) =>
          p.district.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }
    return [...base].sort((a, b) => {
      if (sortBy === 'krw') return b.sales_gain - a.sales_gain;
      if (sortBy === 'pct') return b.sales_growth_pct - a.sales_growth_pct;
      return b.transaction_growth_pct - a.transaction_growth_pct;
    });
  }, [data.matched_pairs, scope, catFilter, search, sortBy]);

  const maxAbsGain = useMemo(
    () => Math.max(...rows.map((r) => Math.abs(r.sales_gain)), 1),
    [rows]
  );

  return (
    <Section
      id="screening"
      index={2}
      chapter="Business Opportunities"
      title="Explore 74 District and Product Markets"
    >
      {/* Interactive Dataset Explorer Table */}
      <Card className="p-5">
        <div className="flex flex-col gap-3 pb-4 border-b border-line">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <h3 className="text-base font-semibold text-ink">
              {scope === 'qualified'
                ? `Districts Showing Growth (${rows.length})`
                : `All District and Product Markets (${rows.length} of 74)`}
            </h3>

            <div className="relative w-full md:w-60">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search district or category…"
                aria-label="Search district or product category in table"
                className="w-full rounded-lg border border-line-strong bg-surface py-1.5 pl-8 pr-2.5 text-xs text-ink placeholder:text-muted"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                label="Filter table scope"
                size="sm"
                value={scope}
                onChange={setScope}
                options={[
                  { id: 'qualified', label: '11 Growing Markets' },
                  { id: 'all', label: 'All 74 Markets' },
                ]}
              />
              <Segmented
                label="Filter table category"
                size="sm"
                value={catFilter}
                onChange={setCatFilter}
                options={[
                  { id: 'All', label: 'All' },
                  { id: COMPUTERS, label: 'Computers' },
                  { id: 'Home Appliances', label: 'Appliances' },
                  { id: 'Mobile Phones', label: 'Mobile' },
                ]}
              />
            </div>

            <Segmented
              label="Sort ranking measure"
              size="sm"
              value={sortBy}
              onChange={setSortBy}
              options={[
                { id: 'krw', label: 'Sort: Sales Increase (₩)' },
                { id: 'pct', label: 'Sort: Sales Growth (%)' },
                { id: 'txn', label: 'Sort: Transaction Growth (%)' },
              ]}
            />
          </div>
        </div>

        {sortBy !== 'krw' && (
          <Callout tone="info" className="mt-3 text-xs">
            <strong>Small-Base Growth Caution:</strong> Eunpyeong Computers jumps to #1 (<span className="num">+2,666.9%</span>) starting from just{' '}
            <span className="num">₩20.7M</span> in sales (<span className="num">+₩0.55B</span> change compared with Seongdong&apos;s{' '}
            <span className="num">+₩26.13B</span>).
          </Callout>
        )}

        <div className="mt-4 overflow-x-auto max-h-130 overflow-y-auto">
          <table className="w-full text-left text-xs sm:text-[0.8125rem] border-collapse">
            <thead className="sticky top-0 z-10 bg-surface text-muted border-b border-line-strong">
              <tr>
                <th title="Rank by Sales Increase (₩)" className="py-2.5 pr-3 font-semibold">
                  Rank by Sales Increase (₩)
                </th>
                {scope === 'qualified' && (
                  <th title="Rank by Percentage Growth" className="py-2.5 px-2 font-semibold">
                    Rank by % Growth
                  </th>
                )}
                <th className="py-2.5 px-2 font-semibold">District</th>
                <th className="py-2.5 px-2 font-semibold">Product Category</th>
                <th className="py-2.5 px-2 text-right font-semibold">First Half of 2025</th>
                <th className="py-2.5 px-2 text-right font-semibold">First Half of 2026</th>
                <th title="Change in Sales (₩)" className="py-2.5 px-3 text-right font-semibold">
                  First-Half Sales Increase
                </th>
                <th className="py-2.5 px-2 text-right font-semibold">Sales Growth (%)</th>
                <th className="py-2.5 pl-2 text-right font-semibold">Transaction Growth (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={scope === 'qualified' ? 9 : 8} className="py-8 text-center text-sm text-muted">
                    No district–category markets match the current filter.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setCatFilter('All');
                        setScope('all');
                      }}
                      className="font-semibold text-accent hover:underline"
                    >
                      Show all 74 markets
                    </button>
                  </td>
                </tr>
              )}
              {rows.map((pair) => {
                const isLead = pair.pilot_rank === 1;
                const pctRank = qualifyingPctRanks.get(`${pair.district}|${pair.category}`);
                const barW = Math.max(2, Math.round((Math.abs(pair.sales_gain) / maxAbsGain) * 100));

                return (
                  <tr
                    key={`${pair.district}-${pair.category}`}
                    className={cx(
                      'transition-colors hover:bg-surface-2/80',
                      isLead && 'bg-pos-soft/35'
                    )}
                  >
                    <td className="py-2.5 pr-3 num">
                      {pair.pilot_rank ? (
                        <Tag tone={isLead ? 'pos' : 'neutral'} solid={isLead}>
                          #{pair.pilot_rank}
                        </Tag>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    {scope === 'qualified' && (
                      <td className="py-2.5 px-2 num text-muted">#{pctRank}</td>
                    )}
                    <td className="py-2.5 px-2 font-semibold text-ink whitespace-nowrap">
                      {pair.district}
                    </td>
                    <td className="py-2.5 px-2 text-body whitespace-nowrap">
                      {shortCategory(pair.category)}
                    </td>
                    <td className="py-2.5 px-2 text-right num text-muted">
                      {formatKRW(pair.h1_sales_2025)}
                    </td>
                    <td className="py-2.5 px-2 text-right num font-medium text-ink">
                      {formatKRW(pair.h1_sales_2026)}
                    </td>
                    <td className="py-2.5 px-3 text-right num">
                      <div className="inline-flex flex-col items-end gap-1 min-w-[6.5rem]">
                        <span className={cx('font-semibold', pair.sales_gain >= 0 ? 'text-pos' : 'text-neg')}>
                          {formatWon(pair.sales_gain)}
                        </span>
                        <span className="h-1 w-20 rounded-full bg-line overflow-hidden">
                          <span
                            className={cx('block h-full', pair.sales_gain >= 0 ? 'bg-pos' : 'bg-neg')}
                            style={{ width: `${barW}%` }}
                          />
                        </span>
                      </div>
                    </td>
                    <td
                      className={cx(
                        'py-2.5 px-2 text-right num font-medium',
                        pair.sales_growth_pct >= 0 ? 'text-pos' : 'text-neg'
                      )}
                    >
                      {formatPct(pair.sales_growth_pct)}
                    </td>
                    <td
                      className={cx(
                        'py-2.5 pl-2 text-right num',
                        pair.transaction_growth_pct >= 0 ? 'text-body' : 'text-neg'
                      )}
                    >
                      {formatPct(pair.transaction_growth_pct)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Reasons Behind Sales Growth Cards */}
      <div className="mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-accent" />
            <h3 className="text-base font-semibold text-ink">
              Why These Markets Are Growing
            </h3>
          </div>
          <span className="text-xs text-muted">
            Reasons behind sales growth · possible explanations without direct proof are labeled as not verified
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {/* 1. Seongdong Computers — Seongsu Tech Pop-Ups & Yongsan Redevelopment */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#1 Seongdong · Computers</strong>
              <Tag tone="info">Related News &amp; Context</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Yongsan Redevelopment Block */}
                <g transform="translate(18, 26)">
                  <rect x="0" y="10" width="44" height="44" rx="4" fill="var(--neg-soft)" stroke="var(--neg)" strokeWidth="1.8" strokeDasharray="3 2" />
                  <line x1="8" y1="18" x2="36" y2="46" stroke="var(--neg)" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="36" y1="18" x2="8" y2="46" stroke="var(--neg)" strokeWidth="2.5" strokeLinecap="round" />
                  <text x="22" y="67" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--neg)">YONGSAN</text>
                </g>

                {/* Flow Arrow */}
                <path d="M74 52 L116 52 M108 45 L117 52 L108 59" fill="none" stroke="var(--accent)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />

                {/* Seongsu Glowing Pop-up Canopy */}
                <g transform="translate(128, 18)">
                  <path d="M6 22 L18 4 L78 4 L90 22 Z" fill="var(--pos)" />
                  <rect x="14" y="22" width="68" height="42" rx="3" fill="var(--pos-soft)" stroke="var(--pos)" strokeWidth="1.8" />
                  <text x="48" y="42" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--pos)">+60–110%</text>
                  <text x="48" y="55" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--ink)">VISITORS</text>
                  <text x="48" y="76" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--pos)">SEONGSU POP-UPS</text>
                </g>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              Technology pop-up stores gained popularity in Seongsu while major redevelopment affected Yongsan.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              Korea Herald · CBRE Korea · Korea Times (2025–2026)
            </div>
          </Card>

          {/* 2. Gangbuk Appliances — Higher Spending Per Purchase & Rebate Timing */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#2 Gangbuk · Appliances</strong>
              <Tag tone="warn">Possible Explanation (Not Verified)</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Small 2025 Tag */}
                <g transform="translate(22, 34)">
                  <rect x="0" y="0" width="54" height="32" rx="6" fill="var(--surface-2)" stroke="var(--line-strong)" strokeWidth="1.6" />
                  <text x="27" y="20" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--muted)">₩546K</text>
                </g>

                <path d="M84 50 L108 50 M102 44 L109 50 L102 56" fill="none" stroke="var(--warn)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                {/* Large 2026 Tag */}
                <g transform="translate(116, 22)">
                  <rect x="0" y="6" width="76" height="44" rx="8" fill="var(--warn)" />
                  <text x="38" y="33" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--on-accent)">₩859K</text>
                  <text x="38" y="65" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--ink)">+57% AVG SPEND</text>
                </g>

                {/* 10% Gov Rebate Coin */}
                <g transform="translate(178, 8)">
                  <circle cx="22" cy="22" r="19" fill="var(--surface)" stroke="var(--warn)" strokeWidth="2.2" />
                  <text x="22" y="21" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--warn)">10%</text>
                  <text x="22" y="31" textAnchor="middle" fontSize="7" fontWeight="700" fill="var(--muted)">REBATE</text>
                </g>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              Most of the sales increase came from higher spending per purchase. The average purchase amount also increased by 57%. This happened around the time of the July 2025 rebate.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              Korea Bizwire (Jul 2025) · Chosun Ilbo · OA-22176
            </div>
          </Card>

          {/* 3. Mobile Jumpers — Unlocked Subsidy Cap + 2x Purchase Amount */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#5 Yangcheon · #6 Gwanak · Mobile</strong>
              <Tag tone="warn">Possible Explanation (Not Verified)</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Open Lock (Cap Repealed) */}
                <g transform="translate(34, 20)">
                  <path d="M12 24 V14 A12 12 0 0 1 36 14" fill="none" stroke="var(--warn)" strokeWidth="3.5" strokeLinecap="round" />
                  <rect x="6" y="24" width="36" height="30" rx="6" fill="var(--warn-soft)" stroke="var(--warn)" strokeWidth="2" />
                  <text x="24" y="43" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--warn)">OPEN</text>
                  <text x="24" y="68" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--muted)">CAP LIFTED</text>
                </g>

                <path d="M90 48 L118 48 M112 42 L119 48 L112 54" fill="none" stroke="var(--series-2)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                {/* Phone + 2x Spend */}
                <g transform="translate(132, 16)">
                  <rect x="0" y="0" width="42" height="68" rx="8" fill="var(--ink)" />
                  <rect x="4" y="7" width="34" height="52" rx="4" fill="var(--series-2)" />
                  <text x="21" y="34" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--on-accent)">2×</text>
                  <text x="21" y="47" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--on-accent)">₩16→33K</text>
                  <text x="21" y="80" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--ink)">GWANAK MOBILE</text>
                </g>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              Mobile subsidy limits were lifted in July 2025; average spending per transaction in Gwanak doubled from ₩16K to ₩33K.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              Korea.kr (Jul 2025) · Chosun Ilbo · OA-22176
            </div>
          </Card>

          {/* 4. Eunpyeong Computers — Small Starting Base + Sudden Spike in Transactions */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#7 Eunpyeong · Computers</strong>
              <Tag tone="warn">Possible Explanation (Not Verified)</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Small 2025 Base */}
                <circle cx="44" cy="72" r="7" fill="var(--neutral-data)" />
                <text x="44" y="90" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--muted)">₩21M BASE</text>

                {/* Single Q1 Spike */}
                <path d="M60 72 L100 72 L114 14 L128 54 L148 54" fill="none" stroke="var(--series-2)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="114" cy="14" r="4.5" fill="var(--warn)" />
                <text x="114" y="90" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--ink)">Q1 SPIKE: 69.8K</text>

                {/* GTX-A Badge */}
                <g transform="translate(166, 26)">
                  <rect x="0" y="0" width="58" height="36" rx="8" fill="var(--surface-2)" stroke="var(--line-strong)" strokeWidth="1.6" />
                  <text x="29" y="16" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--ink)">GTX-A</text>
                  <text x="29" y="28" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--warn)">POSSIBLE?</text>
                </g>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              Sales started from a very small amount, and one quarter showed an unusually large increase in transactions. This may explain the unusually high growth percentage.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              Korea JoongAng Daily · GTX-A (Dec 2024) · OA-22176
            </div>
          </Card>

          {/* 5. Yangcheon & Eunpyeong Appliances — Decline & Partial Recovery */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#9 Yangcheon · #11 Eunpyeong</strong>
              <Tag tone="warn">Possible Explanation (Not Verified)</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Baseline reference */}
                <line x1="28" y1="22" x2="212" y2="22" stroke="var(--line-strong)" strokeDasharray="4 3" strokeWidth="1.3" />
                <text x="210" y="16" textAnchor="end" fontSize="8" fontWeight="600" fill="var(--muted)">2021–23 LEVEL</text>

                {/* Decline & Partial Recovery Path */}
                <path
                  d="M32 24 L82 28 L136 74 L202 52"
                  fill="none"
                  stroke="var(--warn)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="32" cy="24" r="4" fill="var(--muted)" />
                <circle cx="136" cy="74" r="5" fill="var(--neg)" />
                <circle cx="202" cy="52" r="5" fill="var(--warn)" />

                <text x="136" y="90" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--neg)">2025 DECLINE</text>
                <text x="194" y="42" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--warn)">PARTIAL RECOVERY</text>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              Sales have started recovering after a significant decline in 2025, but they are still below their 2021–2023 levels.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              Sales History Over 22 Quarters (OA-22176)
            </div>
          </Card>

          {/* 6. Jung-gu Computers — More Customers or Higher Spending? */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#3 Jung-gu · Computers</strong>
              <Tag tone="warn">Possible Explanation (Not Verified)</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Small Customer Increase (+10%) */}
                <g transform="translate(36, 42)">
                  <circle cx="22" cy="10" r="8" fill="var(--neutral-data)" />
                  <path d="M10 28 C10 21, 34 21, 34 28 L32 42 L12 42 Z" fill="var(--neutral-data)" />
                  <text x="22" y="-4" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--muted)">+10% BUYERS</text>
                </g>

                <text x="104" y="60" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--muted)">vs</text>

                {/* Larger Purchase Amount (+64%) */}
                <g transform="translate(132, 12)">
                  <path d="M0 0 H62 V70 L54 64 L46 70 L39 64 L31 70 L23 64 L16 70 L8 64 L0 70 Z" fill="var(--series-2)" />
                  <text x="31" y="28" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--on-accent)">+64%</text>
                  <text x="31" y="42" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--on-accent)">₩168→276K</text>
                  <text x="31" y="83" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--ink)">HIGHER SPENDING</text>
                </g>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              Most of the sales increase came from customers spending more per purchase, rather than a large increase in customer numbers.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              More Customers or Higher Spending? (OA-22176)
            </div>
          </Card>
        </div>
      </div>
    </Section>
  );
};
