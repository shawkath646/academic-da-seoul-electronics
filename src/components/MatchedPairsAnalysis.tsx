import React, { useMemo, useState } from 'react';
import type { MatchedPair, SeoulDataSet } from '../types';
import {
  cx,
  formatKRW,
  formatPct,
  formatWon,
  shortCategory,
} from '../utils/formatters';
import {
  COMPUTERS,
  aggregate,
  filterYongsan,
} from '../utils/analysis';
import {
  Callout,
  Card,
  Section,
  Segmented,
  Stat,
  Switch,
  Tag,
} from './ui';
import { Newspaper, Search } from 'lucide-react';

/* ==================================================================
   SECTION 02 — YONGSAN SENSITIVITY (LIVE INTERACTIVE TOGGLES)
================================================================== */

export interface AggregateIllusionProps {
  data: SeoulDataSet;
  includeYongsanComputers: boolean;
  setIncludeYongsanComputers: (val: boolean) => void;
  includeYongsanOthers: boolean;
  setIncludeYongsanOthers: (val: boolean) => void;
}

export const AggregateIllusionSection: React.FC<AggregateIllusionProps> = ({
  data,
  includeYongsanComputers,
  setIncludeYongsanComputers,
  includeYongsanOthers,
  setIncludeYongsanOthers,
}) => {
  const filteredPairs = useMemo(
    () => filterYongsan(data.matched_pairs, includeYongsanComputers, includeYongsanOthers),
    [data.matched_pairs, includeYongsanComputers, includeYongsanOthers]
  );

  const stats = useMemo(() => aggregate(filteredPairs), [filteredPairs]);
  const within2B = useMemo(
    () => filteredPairs.filter((p) => Math.abs(p.sales_gain) <= 2e9).length,
    [filteredPairs]
  );

  const activePreset =
    includeYongsanComputers && includeYongsanOthers
      ? 'all'
      : !includeYongsanComputers && includeYongsanOthers
        ? 'no-comp'
        : !includeYongsanComputers && !includeYongsanOthers
          ? 'no-yongsan'
          : 'custom';

  return (
    <Section
      id="aggregate"
      index={2}
      chapter="Business Perspective"
      title="Yongsan distortion: 43 of 74 markets grew"
    >
      {/* Interactive Sensitivity Card */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h3 className="text-base font-semibold text-ink">
              Yongsan Sensitivity
            </h3>

            {/* 3 Notebook Sensitivity Presets */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIncludeYongsanComputers(true);
                  setIncludeYongsanOthers(true);
                }}
                className={cx(
                  'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                  activePreset === 'all'
                    ? 'border-accent bg-accent-soft font-semibold text-accent'
                    : 'border-line bg-surface-2 text-body hover:text-ink'
                )}
              >
                All 74 (−₩40.22B)
              </button>
              <button
                type="button"
                onClick={() => {
                  setIncludeYongsanComputers(false);
                  setIncludeYongsanOthers(true);
                }}
                className={cx(
                  'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                  activePreset === 'no-comp'
                    ? 'border-accent bg-accent-soft font-semibold text-accent'
                    : 'border-line bg-surface-2 text-body hover:text-ink'
                )}
              >
                Excl. Yongsan Comp: 73 (+₩6.52B)
              </button>
              <button
                type="button"
                onClick={() => {
                  setIncludeYongsanComputers(false);
                  setIncludeYongsanOthers(false);
                }}
                className={cx(
                  'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                  activePreset === 'no-yongsan'
                    ? 'border-accent bg-accent-soft font-semibold text-accent'
                    : 'border-line bg-surface-2 text-body hover:text-ink'
                )}
              >
                Excl. all Yongsan: 71 (−₩0.69B)
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 rounded-xl border border-line bg-surface-2/70 p-3.5 lg:w-80 shrink-0">
            <Switch
              checked={includeYongsanComputers}
              onChange={setIncludeYongsanComputers}
              label="Yongsan Computers (−₩46.74B)"
            />
            <Switch
              checked={includeYongsanOthers}
              onChange={setIncludeYongsanOthers}
              label="Yongsan Mobile & Appliances (+₩7.22B)"
            />
          </div>
        </div>

        {/* Live Recalculated KPI Row */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-4">
          <div className="rounded-lg bg-surface-2 p-3">
            <Stat
              label="Evaluated Markets"
              value={`${stats.count} of 74`}
              sub={`${within2B} within ±₩2B`}
              size="md"
            />
          </div>
          <div className="rounded-lg bg-surface-2 p-3">
            <Stat
              label="Net Won Change"
              value={formatWon(stats.gain)}
              sub={`${formatKRW(stats.total2025)} → ${formatKRW(stats.total2026)}`}
              tone={stats.gain >= 0 ? 'pos' : 'neg'}
              size="md"
            />
          </div>
          <div className="rounded-lg bg-surface-2 p-3">
            <Stat
              label="Growth Rate"
              value={formatPct(stats.growthPct)}
              sub="H1 2026 vs. 2025"
              tone={stats.growthPct >= 0 ? 'pos' : 'neg'}
              size="md"
            />
          </div>
          <div className="rounded-lg bg-surface-2 p-3">
            <Stat
              label="Up vs. Down"
              value={`${stats.gains} Up / ${stats.losses} Down`}
              sub={`${((stats.gains / stats.count) * 100).toFixed(1)}% gained`}
              tone="pos"
              size="md"
            />
          </div>
        </div>
      </Card>
    </Section>
  );
};

/* ==================================================================
   SECTION 03 — 74-PAIR EXPLORER & JUMP CONTEXT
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
      index={3}
      chapter="Business Perspective"
      title="74-market explorer & candidate drivers"
    >
      {/* Interactive Dataset Explorer Table */}
      <Card className="p-5">
        <div className="flex flex-col gap-3 pb-4 border-b border-line">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <h3 className="text-base font-semibold text-ink">
              {scope === 'qualified'
                ? `Qualifying Candidates (${rows.length})`
                : `All Matched Markets (${rows.length} of 74)`}
            </h3>

            <div className="relative w-full md:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search district…"
                aria-label="Search district in table"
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
                  { id: 'qualified', label: '11 Qualified' },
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
                { id: 'krw', label: 'Sort: KRW Gain' },
                { id: 'pct', label: 'Sort: Sales %' },
                { id: 'txn', label: 'Sort: Txn %' },
              ]}
            />
          </div>
        </div>

        {sortBy !== 'krw' && (
          <Callout tone="info" className="mt-3 text-xs">
            <strong>% Trap:</strong> Eunpyeong Computers jumps to #1 (<span className="num">+2,666.9%</span>) on just{' '}
            <span className="num">₩20.7M</span> base (<span className="num">+₩0.55B</span> gain vs. Seongdong’s{' '}
            <span className="num">+₩26.13B</span>).
          </Callout>
        )}

        <div className="mt-4 overflow-x-auto max-h-130 overflow-y-auto">
          <table className="w-full text-left text-xs sm:text-[0.8125rem] border-collapse">
            <thead className="sticky top-0 z-10 bg-surface text-muted border-b border-line-strong">
              <tr>
                <th className="py-2.5 pr-3 font-semibold">KRW Rank</th>
                {scope === 'qualified' && <th className="py-2.5 px-2 font-semibold">% Rank</th>}
                <th className="py-2.5 px-2 font-semibold">District</th>
                <th className="py-2.5 px-2 font-semibold">Category</th>
                <th className="py-2.5 px-2 text-right font-semibold">H1 2025</th>
                <th className="py-2.5 px-2 text-right font-semibold">H1 2026</th>
                <th className="py-2.5 px-3 text-right font-semibold">H1 Won Change</th>
                <th className="py-2.5 px-2 text-right font-semibold">Sales %</th>
                <th className="py-2.5 pl-2 text-right font-semibold">Txn %</th>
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

      {/* Visual Jump-Driver Cards Below the Qualifying List */}
      <div className="mt-6">
        <div className="flex items-center gap-2 mb-3">
          <Newspaper className="h-4 w-4 text-accent" />
          <h3 className="text-base font-semibold text-ink">
            Why These Candidates Jumped
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {/* 1. Seongdong Computers — Yongsan Demolished -> Seongsu Pop-Up Boom */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#1 Seongdong · Computers</strong>
              <Tag tone="info">News Context</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Yongsan Demolished Block */}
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
                  <text x="48" y="55" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--ink)">TOURISTS</text>
                  <text x="48" y="76" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--pos)">SEONGSU POP-UPS</text>
                </g>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              Seongsu tech pop-ups boomed while Yongsan demolished.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              Korea Herald · CBRE Korea · Korea Times (2025–2026)
            </div>
          </Card>

          {/* 2. Gangbuk Appliances — Ticket Jump + 10% Rebate Badge */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#2 Gangbuk · Appliances</strong>
              <Tag tone="warn">Unconfirmed</Tag>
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
                  <text x="38" y="65" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--ink)">+57% · 87% OF GAIN</text>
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
              87% of sales gain from bigger receipts (+57% ticket); aligns with Jul 2025 rebate.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              Korea Bizwire (Jul 2025) · Chosun Ilbo · OA-22176
            </div>
          </Card>

          {/* 3. Mobile Jumpers — Unlocked Subsidy Cap + 2x Ticket */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#5 Yangcheon · #6 Gwanak Mob.</strong>
              <Tag tone="warn">Unconfirmed</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Open Lock (Cap Repealed) */}
                <g transform="translate(34, 20)">
                  <path d="M12 24 V14 A12 12 0 0 1 36 14" fill="none" stroke="var(--warn)" strokeWidth="3.5" strokeLinecap="round" />
                  <rect x="6" y="24" width="36" height="30" rx="6" fill="var(--warn-soft)" stroke="var(--warn)" strokeWidth="2" />
                  <text x="24" y="43" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--warn)">OPEN</text>
                  <text x="24" y="68" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--muted)">단통법 REPEAL</text>
                </g>

                <path d="M90 48 L118 48 M112 42 L119 48 L112 54" fill="none" stroke="var(--series-2)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                {/* Phone + 2x Ticket */}
                <g transform="translate(132, 16)">
                  <rect x="0" y="0" width="42" height="68" rx="8" fill="var(--ink)" />
                  <rect x="4" y="7" width="34" height="52" rx="4" fill="var(--series-2)" />
                  <text x="21" y="34" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--on-accent)">2×</text>
                  <text x="21" y="47" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--on-accent)">₩16→33K</text>
                  <text x="21" y="80" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--ink)">GWANAK MOB.</text>
                </g>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              Subsidy cap lifted Jul 2025; Gwanak phone ticket 2×.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              Korea.kr (Jul 2025) · Chosun Ilbo · OA-22176
            </div>
          </Card>

          {/* 4. Eunpyeong Computers — Tiny Pebble -> 1-Quarter Spike + GTX-A */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#7 Eunpyeong · Computers</strong>
              <Tag tone="warn">Unconfirmed</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Tiny 2025 Base */}
                <circle cx="44" cy="72" r="7" fill="var(--neutral-data)" />
                <text x="44" y="90" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--muted)">₩21M (H1 25)</text>

                {/* Single Q1 Spike */}
                <path d="M60 72 L100 72 L114 14 L128 54 L148 54" fill="none" stroke="var(--series-2)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="114" cy="14" r="4.5" fill="var(--warn)" />
                <text x="114" y="90" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--ink)">Q1: 69.8K TXNS</text>

                {/* GTX-A Mixed Badge */}
                <g transform="translate(166, 26)">
                  <rect x="0" y="0" width="56" height="36" rx="8" fill="var(--surface-2)" stroke="var(--line-strong)" strokeWidth="1.6" />
                  <text x="28" y="16" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--ink)">GTX-A</text>
                  <text x="28" y="28" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--warn)">MIXED?</text>
                </g>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              Tiny ₩21M base + 1-quarter micro-txn spike (GTX-A mixed).
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              Korea JoongAng Daily · GTX-A (Dec 2024) · OA-22176
            </div>
          </Card>

          {/* 5. Yangcheon & Eunpyeong Appliances — U-Shaped Crash & Partial Rebound */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#9 Yangcheon · #11 Eunpyeong</strong>
              <Tag tone="warn">Unconfirmed</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Baseline reference */}
                <line x1="28" y1="22" x2="212" y2="22" stroke="var(--line-strong)" strokeDasharray="4 3" strokeWidth="1.3" />
                <text x="210" y="16" textAnchor="end" fontSize="8" fontWeight="600" fill="var(--muted)">2021–23 LEVEL</text>

                {/* Crash & Half-Bounce Path */}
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

                <text x="136" y="90" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--neg)">2025 CRASH</text>
                <text x="200" y="42" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--warn)">HALF BOUNCE</text>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              Partial bounce off a 2025 crash — still below 2021–23.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              22-Quarter Series (OA-22176)
            </div>
          </Card>

          {/* 6. Jung-gu Computers — Flat Crowd vs. Tall Receipt */}
          <Card className="p-4 flex flex-col justify-between text-center">
            <div className="flex items-center justify-between gap-2 text-xs">
              <strong className="text-ink">#3 Jung-gu · Computers</strong>
              <Tag tone="warn">Unconfirmed</Tag>
            </div>

            <div className="my-3 h-28 flex items-center justify-center">
              <svg viewBox="0 0 240 100" className="w-full h-full max-w-60" aria-hidden>
                {/* Flat Shoppers (+9.7%) */}
                <g transform="translate(36, 42)">
                  <circle cx="22" cy="10" r="8" fill="var(--neutral-data)" />
                  <path d="M10 28 C10 21, 34 21, 34 28 L32 42 L12 42 Z" fill="var(--neutral-data)" />
                  <text x="22" y="-4" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--muted)">+10% TRIPS</text>
                </g>

                <text x="104" y="60" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--muted)">vs</text>

                {/* Tall Receipt (+64% Ticket) */}
                <g transform="translate(132, 12)">
                  <path d="M0 0 H62 V70 L54 64 L46 70 L39 64 L31 70 L23 64 L16 70 L8 64 L0 70 Z" fill="var(--series-2)" />
                  <text x="31" y="28" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--on-accent)">+64%</text>
                  <text x="31" y="42" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--on-accent)">₩168→276K</text>
                  <text x="31" y="83" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--ink)">84% OF GAIN</text>
                </g>
              </svg>
            </div>

            <p className="text-sm font-semibold text-ink leading-snug">
              84% came from bigger receipts, not more shoppers.
            </p>
            <div className="mt-2.5 pt-2 border-t border-line text-[11px] text-muted">
              Volume / Ticket Split (OA-22176)
            </div>
          </Card>
        </div>
      </div>
    </Section>
  );
};
