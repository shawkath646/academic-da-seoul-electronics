import React, { useMemo, useState } from 'react';
import type { SeoulDataSet } from '../types';
import {
  formatCount,
  formatKRW,
  formatPct,
  formatWon,
  formatWonPlain,
  shortCategory,
  shortDistrict,
} from '../utils/formatters';
import {
  COMPUTERS,
  LEGACY,
  WINNER,
  citywideQuarterly,
  findPair,
  grandTotals,
  h1History,
  quarterLabel,
} from '../utils/analysis';
import { useChart } from '../hooks/useChart';
import { annotations, axis, legend, tooltip } from '../lib/charts';
import { alpha } from '../theme/theme';
import {
  Button,
  Callout,
  Card,
  CardHeader,
  Section,
  Segmented,
  Stat,
  Tag,
} from './ui';
import { ArrowRight, RotateCcw } from 'lucide-react';

/* ==================================================================
   SECTION 01 — THE QUESTION & INTERACTIVE DATASET OVERVIEW
================================================================== */

export const HeroQuestionSection: React.FC<{ data: SeoulDataSet }> = ({ data }) => {
  const [catFilter, setCatFilter] = useState<'All' | string>('All');
  const totals = useMemo(() => grandTotals(data), [data]);
  const quarterly = useMemo(() => citywideQuarterly(data), [data]);

  // Dynamic KPI values based on category filter
  const kpiStats = useMemo(() => {
    if (catFilter === 'All') {
      const top = findPair(data, WINNER, COMPUTERS);
      return {
        sales: totals.sales,
        salesSub: '25 districts · 3 electronics sectors',
        trans: totals.trans,
        transSub: `Avg ${formatWonPlain(totals.sales / totals.trans)} / txn overall`,
        pairCount: '74 of 75',
        pairSub: 'H1 2026 vs. H1 2025 · 11 qualified',
        leadDistrict: WINNER,
        leadCategory: COMPUTERS,
        leadSub: `Computers · ${formatWon(top?.sales_gain)} (${formatPct(top?.sales_growth_pct)})`,
      };
    }

    let sales = 0;
    let trans = 0;
    Object.values(data.district_summaries).forEach((d) => {
      const c = d.categories[catFilter];
      if (c) {
        sales += c.total_sales;
        trans += c.total_trans;
      }
    });

    const catPairs = data.matched_pairs.filter((p) => p.category === catFilter);
    const qualPairs = catPairs.filter((p) => p.qualifies).sort((a, b) => b.sales_gain - a.sales_gain);
    const best = qualPairs[0];

    return {
      sales,
      salesSub: `${shortCategory(catFilter)} across 25 districts`,
      trans,
      transSub: `Avg ${formatWonPlain(trans > 0 ? sales / trans : 0)} / txn`,
      pairCount: `${catPairs.length} of 25`,
      pairSub: `${qualPairs.length} cleared all 3 hurdles`,
      leadDistrict: best?.district ?? WINNER,
      leadCategory: catFilter,
      leadSub: best
        ? `${shortCategory(catFilter)} · ${formatWon(best.sales_gain)} (${formatPct(best.sales_growth_pct)})`
        : 'No qualifying pair',
    };
  }, [catFilter, data, totals]);

  const macroChartRef = useChart(
    (p) => {
      const labels = quarterly.quarters.map(quarterLabel);
      const comp = quarterly.quarters.map((q) => +((quarterly.byCat[COMPUTERS]?.[q] || 0) / 1e9).toFixed(2));
      const app = quarterly.quarters.map((q) => +((quarterly.byCat['Home Appliances']?.[q] || 0) / 1e9).toFixed(2));
      const mob = quarterly.quarters.map((q) => +((quarterly.byCat['Mobile Phones']?.[q] || 0) / 1e9).toFixed(2));

      if (catFilter !== 'All') {
        const series = quarterly.quarters.map((q) => +((quarterly.byCat[catFilter]?.[q] || 0) / 1e9).toFixed(2));
        return {
          type: 'line',
          data: {
            labels,
            datasets: [
              {
                label: `${catFilter} (₩B)`,
                data: series,
                borderColor: p.accent,
                backgroundColor: alpha(p.accent, 0.14),
                borderWidth: 2.4,
                pointRadius: 3,
                pointHoverRadius: 5,
                fill: true,
                tension: 0.25,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { display: false },
              tooltip: tooltip(p, {
                callbacks: {
                  label: (ctx: { parsed: { y: number | null } }) =>
                    ` ₩${(ctx.parsed.y ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}B`,
                },
              }),
            },
            scales: {
              x: axis(p, { grid: false, ticks: { maxTicksLimit: 9 } }),
              y: axis(p, { title: 'Quarterly Sales (₩ Billion)' }),
            },
          },
        };
      }

      return {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Computers & Peripherals',
              data: comp,
              backgroundColor: p.accent,
              borderRadius: 2,
            },
            {
              label: 'Home Appliances',
              data: app,
              backgroundColor: p.series2,
              borderRadius: 2,
            },
            {
              label: 'Mobile Phones',
              data: mob,
              backgroundColor: p.series3,
              borderRadius: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: legend(p),
            tooltip: tooltip(p, {
              callbacks: {
                label: (ctx: { dataset: { label?: string }; parsed: { y: number | null } }) =>
                  ` ${ctx.dataset.label}: ₩${(ctx.parsed.y ?? 0).toFixed(1)}B`,
                footer: (items: { parsed: { y: number | null } }[]) => {
                  const sum = items.reduce((s, i) => s + (i.parsed.y ?? 0), 0);
                  return `Quarter total: ₩${sum.toFixed(1)}B`;
                },
              },
            }),
          },
          scales: {
            x: axis(p, { stacked: true, grid: false, ticks: { maxTicksLimit: 11 } }),
            y: axis(p, { stacked: true, title: 'Citywide Quarterly Sales (₩ Billion)' }),
          },
        },
      };
    },
    [quarterly, catFilter]
  );

  return (
    <section
      id="overview"
      aria-labelledby="overview-title"
      className="scroll-mt-16 pt-6 pb-10 sm:pt-8 sm:pb-12 border-b border-line"
    >
      {/* Metadata Eyebrow */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted mb-3">
        <span className="num font-mono font-semibold text-accent">01</span>
        <span className="h-px w-5 bg-line-strong" aria-hidden />
        <span className="eyebrow">Dataset Main Overview · OA-22176 (2021 Q1 – 2026 Q2)</span>
      </div>

      {/* Main Title & Dual-Perspective Intro */}
      <div>
        <h1
          id="overview-title"
          className="text-[1.75rem] sm:text-[2.25rem] lg:text-[2.5rem] font-semibold tracking-tight leading-[1.12]"
        >
          Seoul Electronics Retail Analytics
        </h1>
        <p className="mt-2 text-sm sm:text-base text-body">
          Six years of Seoul consumer electronics activity — explored from the{' '}
          <strong className="font-semibold text-ink">Customer Perspective</strong> (busyness &amp; spending) and the{' '}
          <strong className="font-semibold text-ink">Business Perspective</strong> (pop-up site selection).
        </p>
      </div>

      {/* Category Filter + 4 Dynamic Dataset KPIs */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          Scope:
        </span>
        <Segmented
          label="Filter overview dataset category"
          size="sm"
          value={catFilter}
          onChange={setCatFilter}
          options={[
            { id: 'All', label: 'All Electronics' },
            { id: COMPUTERS, label: 'Computers' },
            { id: 'Home Appliances', label: 'Appliances' },
            { id: 'Mobile Phones', label: 'Mobile' },
          ]}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <Stat
            label="22-Quarter Sales"
            value={formatKRW(kpiStats.sales)}
            sub={kpiStats.salesSub}
            size="lg"
          />
        </Card>
        <Card className="p-4">
          <Stat
            label="Transactions"
            value={formatCount(kpiStats.trans, 2)}
            sub={kpiStats.transSub}
            size="lg"
          />
        </Card>
        <Card className="p-4">
          <Stat
            label="Matched YoY Pairs"
            value={kpiStats.pairCount}
            sub={kpiStats.pairSub}
            size="lg"
          />
        </Card>
        <Card tone="pos" className="p-4 bg-pos-soft/35">
          <Stat
            label={catFilter === 'All' ? 'Top Growth District' : `Top ${shortCategory(catFilter)}`}
            value={kpiStats.leadDistrict}
            sub={kpiStats.leadSub}
            tone="pos"
            size="lg"
          />
        </Card>
      </div>

      {/* Primary Opening Visualization: 22-Quarter Citywide Trajectory */}
      <Card as="figure" className="mt-4 p-4 sm:p-5">
        <CardHeader
          title={
            catFilter === 'All'
              ? 'Quarterly Electronics Sales by Category (2021 Q1 – 2026 Q2)'
              : `${catFilter}: Quarterly Sales (2021 Q1 – 2026 Q2)`
          }
          subtitle="1,637 observed district–category–quarter records"
        />
        <div className="mt-3 h-72 sm:h-88 w-full">
          <canvas ref={macroChartRef} />
        </div>
      </Card>
    </section>
  );
};

/* ==================================================================
   SECTION 02 — THREE ANALYTICAL TRAPS
================================================================== */

export const ThreeTrapsSection: React.FC<{ data: SeoulDataSet }> = ({ data }) => {
  const yongsan = findPair(data, LEGACY, COMPUTERS);
  const seongdong = findPair(data, WINNER, COMPUTERS);
  const eunpyeong = findPair(data, 'Eunpyeong-gu', COMPUTERS);

  return (
    <Section
      id="findings"
      index={5}
      chapter="Business Perspective"
      title="Three site-selection traps"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Trap 1 */}
        <Card as="article" className="p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <Tag tone="neg">Trap 01 · Size Bias</Tag>
              <span className="num text-xs font-semibold text-neg">−₩46.74B</span>
            </div>
            <h3 className="mt-2.5 text-base font-semibold text-ink">“Biggest Market” Trap</h3>
            <p className="mt-1.5 text-sm text-body">
              <strong className="text-ink">Yongsan-gu</strong> is the largest hub, yet fell{' '}
              <strong className="num text-neg">{formatWon(yongsan?.sales_gain)}</strong> ({formatPct(yongsan?.sales_growth_pct)}).
              Scale ≠ growth.
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-line space-y-2 text-xs num">
            <div>
              <div className="flex justify-between text-muted">
                <span>H1 2025</span>
                <span className="text-ink font-medium">{formatKRW(yongsan?.h1_sales_2025)}</span>
              </div>
              <div className="mt-1 h-2 w-full rounded bg-line overflow-hidden">
                <div className="h-full bg-body/55" style={{ width: '100%' }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-muted">
                <span>H1 2026</span>
                <span className="text-neg font-semibold">{formatKRW(yongsan?.h1_sales_2026)} (−5.53%)</span>
              </div>
              <div className="mt-1 h-2 w-full rounded bg-line overflow-hidden">
                <div className="h-full bg-neg" style={{ width: '94.5%' }} />
              </div>
            </div>
          </div>
        </Card>

        {/* Trap 2 */}
        <Card as="article" className="p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <Tag tone="warn">Trap 02 · Simpson’s Paradox</Tag>
              <span className="num text-xs font-semibold text-pos">43 / 74 Grew</span>
            </div>
            <h3 className="mt-2.5 text-base font-semibold text-ink">Aggregate Illusion</h3>
            <p className="mt-1.5 text-sm text-body">
              City total fell <strong className="num text-warn">−2.12% (−₩40.22B)</strong>, masking that{' '}
              <strong className="text-ink">58.1% of pairs grew</strong>.
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-line space-y-2 text-xs num">
            <div className="flex justify-between">
              <span className="font-semibold text-pos">43 Gaining (58.1%)</span>
              <span className="text-neg font-medium">31 Declining (41.9%)</span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded bg-line gap-0.5">
              <div className="h-full bg-pos" style={{ width: '58.1%' }} />
              <div className="h-full bg-neg/75" style={{ width: '41.9%' }} />
            </div>
          </div>
        </Card>

        {/* Trap 3 */}
        <Card as="article" className="p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <Tag tone="info">Trap 03 · Small Base</Tag>
              <span className="num text-xs font-semibold text-pos">+₩26.13B #1</span>
            </div>
            <h3 className="mt-2.5 text-base font-semibold text-ink">Percentage Growth Trap</h3>
            <p className="mt-1.5 text-sm text-body">
              Eunpyeong jumped <strong className="num text-ink">+{eunpyeong?.sales_growth_pct.toLocaleString('en-US')}%</strong> from{' '}
              <span className="num">₩20.7M</span>. Absolute KRW ranks <strong className="text-ink">Seongdong #1</strong> ({formatWon(seongdong?.sales_gain)}).
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-line space-y-2 text-xs num">
            <div>
              <div className="flex justify-between">
                <span className="font-semibold text-pos">Seongdong (+45.0%)</span>
                <span className="font-semibold text-pos">+₩26.13B</span>
              </div>
              <div className="mt-1 h-2 w-full rounded bg-line overflow-hidden">
                <div className="h-full bg-pos" style={{ width: '100%' }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-muted">
                <span>Eunpyeong (+2,666.9%)</span>
                <span className="text-ink">+₩0.55B</span>
              </div>
              <div className="mt-1 h-2 w-full rounded bg-line overflow-hidden">
                <div className="h-full bg-series-2" style={{ width: '2.5%' }} />
              </div>
            </div>
          </div>
        </Card>
      </div>
    </Section>
  );
};

/* ==================================================================
   SECTION 07 — INTERACTIVE HEAD-TO-HEAD COMPARISON
================================================================== */

export const HeadToHeadSection: React.FC<{ data: SeoulDataSet }> = ({ data }) => {
  const [distA, setDistA] = useState<string>(WINNER);
  const [distB, setDistB] = useState<string>(LEGACY);
  const [compCat, setCompCat] = useState<string>(COMPUTERS);

  const pairA = findPair(data, distA, compCat);
  const pairB = findPair(data, distB, compCat);
  const gangbuk = findPair(data, 'Gangbuk-gu', 'Home Appliances');

  const isDefaultComparison = distA === WINNER && distB === LEGACY && compCat === COMPUTERS;

  const seriesA = useMemo(
    () => h1History(data.district_summaries[distA]?.categories[compCat]),
    [data, distA, compCat]
  );
  const seriesB = useMemo(
    () => h1History(data.district_summaries[distB]?.categories[compCat]),
    [data, distB, compCat]
  );

  // Chart 1: 6-Year H1 Trajectory for District A (with optional comparison context)
  const historyChartRef = useChart(
    (p) => {
      const years = Array.from(
        new Set([...seriesA.map((r) => r.year), ...seriesB.map((r) => r.year)])
      ).sort();
      const labels = years.map((yr) => `H1 ${yr}`);
      const valsA = years.map((yr) => +((seriesA.find((r) => r.year === yr)?.sales || 0) / 1e9).toFixed(2));
      const maxVal = Math.max(...valsA, 10);

      return {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: `${shortDistrict(distA)} H1 Sales (₩B)`,
              data: valsA,
              backgroundColor: years.map((yr) =>
                yr === 2026
                  ? p.pos
                  : yr === 2025
                    ? alpha(p.pos, 0.62)
                    : alpha(p.neutral, 0.65)
              ),
              borderRadius: 6,
              maxBarThickness: 48,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { top: 22 } },
          plugins: {
            legend: { display: false },
            tooltip: tooltip(p, {
              callbacks: {
                label: (ctx: { parsed: { y: number | null } }) =>
                  ` ${shortDistrict(distA)} H1 Sales: ₩${(ctx.parsed.y ?? 0).toFixed(2)}B`,
              },
            }),
          },
          scales: {
            x: axis(p, { grid: false }),
            y: axis(p, { title: 'H1 Sales (₩ Billion)', suggestedMax: +(maxVal * 1.15).toFixed(0) }),
          },
        },
        plugins: [
          annotations({
            font: p.font,
            points: valsA.map((v, i) => ({
              datasetIndex: 0,
              index: i,
              text: `₩${v.toFixed(1)}B`,
              color: years[i] >= 2025 ? p.pos : p.muted,
              position: 'top',
            })),
          }),
        ],
      };
    },
    [seriesA, seriesB, distA]
  );

  // Chart 2: Volume Effect vs. Ticket Effect Decomposition
  const decompChartRef = useChart(
    (p) => {
      const aVol = +((pairA?.volume_effect || 0) / 1e9).toFixed(2);
      const aTkt = +((pairA?.ticket_effect || 0) / 1e9).toFixed(2);
      const aNet = +((pairA?.sales_gain || 0) / 1e9).toFixed(2);

      const bVol = +((pairB?.volume_effect || 0) / 1e9).toFixed(2);
      const bTkt = +((pairB?.ticket_effect || 0) / 1e9).toFixed(2);
      const bNet = +((pairB?.sales_gain || 0) / 1e9).toFixed(2);

      return {
        type: 'bar',
        data: {
          labels: [distA, distB],
          datasets: [
            {
              label: 'Volume Effect (Δ Transactions)',
              data: [aVol, bVol],
              backgroundColor: p.series2,
              borderRadius: 4,
            },
            {
              label: 'Ticket Effect (Δ Spend / Txn)',
              data: [aTkt, bTkt],
              backgroundColor: [aTkt >= 0 ? alpha(p.pos, 0.72) : p.neg, bTkt >= 0 ? alpha(p.pos, 0.72) : p.neg],
              borderRadius: 4,
            },
            {
              label: 'Net H1 Sales Change',
              data: [aNet, bNet],
              backgroundColor: [aNet >= 0 ? p.pos : alpha(p.neg, 0.6), bNet >= 0 ? p.pos : alpha(p.neg, 0.6)],
              borderColor: [aNet >= 0 ? p.pos : p.neg, bNet >= 0 ? p.pos : p.neg],
              borderWidth: 1.5,
              borderRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: legend(p),
            tooltip: tooltip(p, {
              callbacks: {
                label: (ctx: { dataset: { label?: string }; parsed: { y: number | null } }) => {
                  const v = ctx.parsed.y ?? 0;
                  const sign = v >= 0 ? '+' : '−';
                  return ` ${ctx.dataset.label}: ${sign}₩${Math.abs(v).toFixed(2)}B`;
                },
              },
            }),
          },
          scales: {
            x: axis(p, { grid: false }),
            y: axis(p, { title: 'Contribution to YoY Change (₩ Billion)' }),
          },
        },
        plugins: [
          annotations({
            font: p.font,
            yLines: [{ value: 0, color: p.lineStrong, width: 1.2 }],
          }),
        ],
      };
    },
    [pairA, pairB, distA, distB]
  );

  const renderSideCard = (
    districtName: string,
    pair: typeof pairA,
    roleLabel: string
  ) => {
    const tone = !pair ? 'neutral' : pair.qualifies ? 'pos' : pair.sales_gain < 0 ? 'neg' : 'neutral';
    return (
      <Card tone={tone} className="p-5 sm:p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="eyebrow">{roleLabel}</div>
              <h3 className="mt-1 text-xl font-semibold text-ink">
                {districtName} · {shortCategory(compCat)}
              </h3>
            </div>
            {pair?.qualifies ? (
              <Tag tone="pos" solid={pair.pilot_rank === 1}>
                #{pair.pilot_rank} Qualified
              </Tag>
            ) : pair ? (
              <Tag tone={pair.sales_gain < 0 ? 'neg' : 'neutral'}>Failed Screen</Tag>
            ) : (
              <Tag tone="warn">Unmatched H1</Tag>
            )}
          </div>

          {pair ? (
            <>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg bg-surface-2 p-3.5">
                <Stat label="H1 2026 Sales" value={formatKRW(pair.h1_sales_2026)} size="sm" />
                <Stat
                  label="Net Won Change"
                  value={formatWon(pair.sales_gain)}
                  tone={pair.sales_gain >= 0 ? 'pos' : 'neg'}
                  size="sm"
                />
                <Stat
                  label="Sales Growth"
                  value={formatPct(pair.sales_growth_pct)}
                  tone={pair.sales_growth_pct >= 0 ? 'pos' : 'neg'}
                  size="sm"
                />
                <Stat
                  label="Txn Change"
                  value={formatPct(pair.transaction_growth_pct)}
                  tone={pair.transaction_growth_pct >= 0 ? 'pos' : 'neg'}
                  size="sm"
                />
              </div>

              <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs border-t border-line pt-3 num">
                <div className="flex justify-between">
                  <dt className="text-muted">Q1 YoY Change</dt>
                  <dd className={pair.q1_gain >= 0 ? 'font-semibold text-pos' : 'font-semibold text-neg'}>
                    {formatWon(pair.q1_gain)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Q2 YoY Change</dt>
                  <dd className={pair.q2_gain >= 0 ? 'font-semibold text-pos' : 'font-semibold text-neg'}>
                    {formatWon(pair.q2_gain)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Avg Sale / Txn</dt>
                  <dd className="font-medium text-ink">
                    {formatWonPlain(pair.avg_sale_2025)} → {formatWonPlain(pair.avg_sale_2026)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Volume / Ticket</dt>
                  <dd className="font-medium text-ink">
                    {formatWon(pair.volume_effect)} / {formatWon(pair.ticket_effect)}
                  </dd>
                </div>
              </dl>

              {districtName === WINNER && compCat === COMPUTERS && (
                <div className="mt-3 rounded-md bg-pos-soft/50 px-3 py-2 text-xs font-medium text-pos num">
                  #1 in Q1 (+₩20.44B) &amp; Q2 (+₩5.70B) · 6-year sales peak
                </div>
              )}
              {districtName === LEGACY && compCat === COMPUTERS && (
                <div className="mt-3 rounded-md bg-neg-soft/55 px-3 py-2 text-xs font-medium text-neg num">
                  Q2 dropped −₩74.92B · Avg spend/txn −13.5% · 0/3 Yongsan categories qualified
                </div>
              )}
            </>
          ) : (
            <Callout tone="warn" className="mt-4">
              Missing prior H1 baseline — excluded from matched cohort.
            </Callout>
          )}
        </div>
      </Card>
    );
  };

  return (
    <Section
      id="head-to-head"
      index={8}
      chapter="Business Perspective"
      title="Head-to-head & revenue decomposition"
    >
      {/* Interactive Comparison Bar */}
      <Card className="mb-5 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="text-muted font-semibold" htmlFor="comp-a">
            Candidate A:
          </label>
          <select
            id="comp-a"
            value={distA}
            onChange={(e) => setDistA(e.target.value)}
            className="rounded-md border border-line-strong bg-surface px-2.5 py-1.5 font-semibold text-ink"
          >
            {data.districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <span className="text-muted font-semibold px-1">vs.</span>

          <label className="sr-only" htmlFor="comp-b">
            Benchmark B
          </label>
          <select
            id="comp-b"
            value={distB}
            onChange={(e) => setDistB(e.target.value)}
            className="rounded-md border border-line-strong bg-surface px-2.5 py-1.5 font-semibold text-ink"
          >
            {data.districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <label className="text-muted font-semibold ml-1" htmlFor="comp-cat">
            Category:
          </label>
          <select
            id="comp-cat"
            value={compCat}
            onChange={(e) => setCompCat(e.target.value)}
            className="rounded-md border border-line-strong bg-surface px-2.5 py-1.5 font-semibold text-ink"
          >
            {data.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {!isDefaultComparison && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDistA(WINNER);
              setDistB(LEGACY);
              setCompCat(COMPUTERS);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset: Seongdong vs. Yongsan</span>
          </Button>
        )}
      </Card>

      {/* Two Analytical Evidence Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 mb-6">
        <Card as="figure" className="p-5">
          <CardHeader
            title={`${shortDistrict(distA)} (${shortCategory(compCat)}): 6-Year H1 Sales`}
            subtitle="Q1 + Q2 combined (2021–2026)"
          />
          <div className="mt-4 h-72 sm:h-80 w-full">
            <canvas ref={historyChartRef} />
          </div>
        </Card>

        <Card as="figure" className="p-5">
          <CardHeader
            title="Volume Effect vs. Ticket Effect (H1 YoY)"
            subtitle="Δ Transactions vs. Δ Spend per transaction"
          />
          <div className="mt-4 h-72 sm:h-80 w-full">
            <canvas ref={decompChartRef} />
          </div>
        </Card>
      </div>

      {/* Direct Comparison Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {renderSideCard(distA, pairA, distA === WINNER ? 'Primary Candidate' : 'Candidate A')}
        {renderSideCard(distB, pairB, distB === LEGACY ? 'Legacy Benchmark' : 'Benchmark B')}
      </div>

      {/* Backup Option Callout */}
      {gangbuk && (
        <Card className="mt-4 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-surface-2/50">
          <div className="text-sm">
            <strong className="text-ink">Backup (#2 Overall): Gangbuk-gu · Home Appliances</strong>
            <span className="text-body num">
              {' '}
              — {formatWon(gangbuk.sales_gain)} ({formatPct(gangbuk.sales_growth_pct)} sales ·{' '}
              {formatPct(gangbuk.transaction_growth_pct)} txns)
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setDistA('Gangbuk-gu');
              setDistB(LEGACY);
              setCompCat('Home Appliances');
            }}
            className="shrink-0"
          >
            <span>Compare Gangbuk</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Card>
      )}
    </Section>
  );
};
