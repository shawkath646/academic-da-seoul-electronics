import React, { useState } from 'react';
import type { SeoulDataSet } from '../types';
import { SEOUL_DISTRICT_PATHS } from '../data/seoulMapPaths';
import {
  cx,
  formatKRW,
  formatNumber,
  formatPct,
  formatWon,
  formatWonPlain,
} from '../utils/formatters';
import { SeoulMap } from './SeoulMap';
import {
  COMPUTERS,
  LEGACY,
  WINNER,
  computeBusynessWindows,
  getCategoryData,
  getPairInfo,
  quarterLabel,
  sumH1,
} from '../utils/analysis';
import { useChart } from '../hooks/useChart';
import { axis, legend, tooltip } from '../lib/charts';
import { alpha } from '../theme/theme';
import { Card, Section, Segmented, Tag } from './ui';
import { ChevronDown, ChevronUp, Coffee, Flame, TrendingUp } from 'lucide-react';

interface DistrictExplorerProps {
  data: SeoulDataSet;
  selectedDistrict: string;
  setSelectedDistrict: (district: string) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
}

const CATEGORY_OPTIONS = [
  { id: 'Overall', label: 'All' },
  { id: 'Computers and Peripherals', label: 'Computers' },
  { id: 'Mobile Phones', label: 'Mobile' },
  { id: 'Home Appliances', label: 'Appliances' },
];

const HOUR_NAMES: Record<string, string> = {
  '06_11': 'Morning',
  '11_14': 'Lunch',
  '14_17': 'Afternoon',
  '17_21': 'Evening',
};

const FULL_DAY_NAMES: Record<string, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export const DistrictExplorer: React.FC<DistrictExplorerProps> = ({
  data,
  selectedDistrict,
  setSelectedDistrict,
  selectedCategory,
  setSelectedCategory,
}) => {
  const [showTrend, setShowTrend] = useState(false);

  const districtData = data.district_summaries[selectedDistrict];
  const categoryData = getCategoryData(districtData, selectedCategory);
  const pairInfo = getPairInfo(data, selectedDistrict, selectedCategory);
  const pathMeta = SEOUL_DISTRICT_PATHS.find((d) => d.name === selectedDistrict);

  const totalSales = categoryData?.total_sales || 0;
  const totalTrans = categoryData?.total_trans || 0;
  const avgTicket = totalTrans > 0 ? totalSales / totalTrans : 0;
  const h12026Sales = sumH1(categoryData, 2026);

  const busyness = computeBusynessWindows(categoryData);

  // Gender & age shares within attributed sales value (excludes unattributed spend)
  const genderSum = (categoryData?.male_sales || 0) + (categoryData?.female_sales || 0);
  const maleShare = genderSum > 0 ? (categoryData?.male_sales || 0) / genderSum : 0;
  const malePct = genderSum > 0 ? Math.round(maleShare * 100) : 0;
  const femalePct = genderSum > 0 ? 100 - malePct : 0;

  const ageBrackets = [
    { short: '10–19', label: 'Ages 10–19', val: categoryData?.age_10s || 0 },
    { short: '20–29', label: 'Ages 20–29', val: categoryData?.age_20s || 0 },
    { short: '30–39', label: 'Ages 30–39', val: categoryData?.age_30s || 0 },
    { short: '40–49', label: 'Ages 40–49', val: categoryData?.age_40s || 0 },
    { short: '50–59', label: 'Ages 50–59', val: categoryData?.age_50s || 0 },
    { short: '60+', label: 'Ages 60+', val: categoryData?.age_60s || 0 },
  ];
  const ageSum = ageBrackets.reduce((s, a) => s + a.val, 0);
  const maxAgeVal = Math.max(...ageBrackets.map((a) => a.val), 1);
  const topAge = ageBrackets.reduce((best, a) => (a.val > best.val ? a : best), ageBrackets[0]);
  const topAgePct = ageSum > 0 ? Math.round((topAge.val / ageSum) * 100) : 0;
  const pieCircumference = 2 * Math.PI * 10;

  const weekSum = (categoryData?.weekday || 0) + (categoryData?.weekend || 0);
  const weekdayPct = weekSum > 0 ? Math.round(((categoryData?.weekday || 0) / weekSum) * 100) : 0;
  const weekendPct = weekSum > 0 ? 100 - weekdayPct : 0;

  // Optional 22-quarter trend chart (opened on click)
  const trendChartRef = useChart(
    (p) => {
      if (!categoryData || !showTrend) {
        return { type: 'line', data: { labels: [], datasets: [] } };
      }
      const labels = categoryData.quarters.map((q) => quarterLabel(q.q));
      const salesBn = categoryData.quarters.map((q) => +(q.sales / 1e9).toFixed(2));
      const transK = categoryData.quarters.map((q) => +(q.trans / 1e3).toFixed(1));

      return {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Sales (₩ Billion)',
              data: salesBn,
              borderColor: p.accent,
              backgroundColor: alpha(p.accent, 0.12),
              borderWidth: 2,
              pointRadius: 2,
              fill: true,
              tension: 0.25,
              yAxisID: 'ySales',
            },
            {
              label: 'Transactions (Thousands)',
              data: transK,
              borderColor: p.series2,
              borderDash: [4, 4],
              borderWidth: 1.6,
              pointRadius: 0,
              tension: 0.25,
              yAxisID: 'yTrans',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: legend(p),
            tooltip: tooltip(p),
          },
          scales: {
            x: axis(p, { grid: false, ticks: { maxTicksLimit: 7 } }),
            ySales: axis(p, { position: 'left', title: 'Sales (₩ Billion)' }),
            yTrans: axis(p, { position: 'right', title: 'Transactions (K)', grid: false }),
          },
        },
      };
    },
    [categoryData, showTrend]
  );

  const maxDaySales = busyness ? Math.max(...busyness.days.map((d) => d.sales), 1) : 1;
  const openHourSlots = busyness ? busyness.hours.filter((h) => h.isRetailOpen) : [];
  const maxOpenHourSales = Math.max(...openHourSlots.map((h) => h.sales), 1);

  return (
    <Section
      id="market"
      index={1}
      chapter="Customer Shopping Behavior"
      title="Shopping Activity Across Seoul's 25 Districts"
    >
      {/* Clean Single-Row Controls: Category + District Selector */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Select product category"
          options={CATEGORY_OPTIONS}
          value={selectedCategory}
          onChange={setSelectedCategory}
          size="sm"
        />

        <select
          id="district-jump-select"
          aria-label="Select Seoul district"
          value={selectedDistrict}
          onChange={(e) => setSelectedDistrict(e.target.value)}
          className="rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink"
        >
          {data.districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Main Split: Geographic Map (7 cols) + Instant-Glance District Card (5 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7">
          <SeoulMap
            data={data}
            selectedDistrict={selectedDistrict}
            onSelectDistrict={setSelectedDistrict}
            selectedCategory={selectedCategory}
          />
        </div>

        {/* Right: Visual Shopping Activity Card */}
        <Card className="lg:col-span-5 p-5 space-y-5">
          {/* 1. Selected District Header + Key Numbers */}
          <div className="border-b border-line pb-3.5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-xl font-semibold text-ink flex items-baseline gap-2">
                <span>{selectedDistrict}</span>
                <span className="text-sm font-normal text-muted">{pathMeta?.nameKr}</span>
              </h3>

              {selectedDistrict === WINNER && (selectedCategory === COMPUTERS || selectedCategory === 'Overall') ? (
                <Tag tone="pos" solid>
                  #1 Recommended Location
                </Tag>
              ) : pairInfo?.qualifies ? (
                <Tag tone="pos">Growing Market #{pairInfo.pilot_rank}</Tag>
              ) : selectedDistrict === LEGACY && (pairInfo?.sales_gain ?? 0) < 0 ? (
                <Tag tone="neg">Major Sales Decline</Tag>
              ) : pairInfo ? (
                <Tag tone="neutral">Not in Growth List</Tag>
              ) : (
                <Tag tone="warn">Incomplete First-Half Data</Tag>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-[0.8125rem] num text-muted">
              <span>
                First Half of 2026: <strong className="text-ink font-semibold">{formatKRW(h12026Sales)}</strong>
              </span>
              <span aria-hidden>·</span>
              <span title="Sales change in the first half of 2026 compared with the same period in 2025">
                Compared with Last Year:{' '}
                <strong
                  className={cx(
                    'font-semibold',
                    !pairInfo ? 'text-muted' : pairInfo.sales_gain >= 0 ? 'text-pos' : 'text-neg'
                  )}
                >
                  {pairInfo ? `${formatWon(pairInfo.sales_gain)} (${formatPct(pairInfo.sales_growth_pct)})` : 'N/A'}
                </strong>
              </span>
              <span aria-hidden>·</span>
              <span title="Average Transaction Value: the average amount customers spend per purchase">
                Average Transaction Value:{' '}
                <strong className="text-ink font-semibold">{formatWonPlain(avgTicket)}</strong>
              </span>
            </div>
          </div>

          {/* 2. Busiest vs. Quietest Shopping Time */}
          {busyness && (
            <div className="grid grid-cols-2 gap-3">
              <div
                title="The time period when this district receives the most shopping activity"
                className="rounded-xl border border-warn/35 bg-warn-soft/50 p-3.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-warn">
                  <Flame className="h-4 w-4 shrink-0" />
                  <span>Busiest Shopping Time</span>
                </div>
                <div className="mt-1.5 text-lg font-semibold text-ink num leading-tight">
                  {FULL_DAY_NAMES[busyness.peakDay.label] ?? busyness.peakDay.label} · {busyness.peakHour.label}
                </div>
                <div className="mt-1 text-xs text-muted num">
                  Most shopping activity ({busyness.peakDay.sharePct}% of weekly total)
                </div>
              </div>

              <div
                title="The time period with relatively less shopping activity compared with busy periods"
                className="rounded-xl border border-accent/40 bg-pos-soft/55 p-3.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-pos">
                  <Coffee className="h-4 w-4 shrink-0" />
                  <span>Quietest Shopping Time</span>
                </div>
                <div className="mt-1.5 text-lg font-semibold text-ink num leading-tight">
                  {FULL_DAY_NAMES[busyness.chillDay.label] ?? busyness.chillDay.label} · {busyness.chillHour.label}
                </div>
                <div className="mt-1 text-xs text-muted num">
                  {busyness.dayChillDropPct}% less activity than {FULL_DAY_NAMES[busyness.peakDay.label] ?? busyness.peakDay.label}
                </div>
              </div>
            </div>
          )}

          {/* 3. Shopping Activity by Day (Share of Total Weekly Shopping Activity) */}
          {busyness && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs mb-2.5">
                <span
                  title="Share of total weekly shopping activity occurring on each day of the week"
                  className="font-semibold text-ink"
                >
                  Shopping Activity by Day{' '}
                  <span className="font-normal text-muted">(% of weekly activity)</span>
                </span>
                {weekSum > 0 && (
                  <span className="text-muted num">
                    Monday–Friday {weekdayPct}% · Saturday–Sunday {weekendPct}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-20 pt-2">
                {busyness.days.map((d) => {
                  const isPeak = d.id === busyness.peakDay.id && d.sales > 0;
                  const isChill = d.id === busyness.chillDay.id && d.sales > 0;
                  const heightPct = d.sales > 0 ? Math.max(14, Math.round((d.sales / maxDaySales) * 100)) : 4;
                  const fullDay = FULL_DAY_NAMES[d.label] ?? d.label;

                  return (
                    <div key={d.id} className="flex flex-col items-center gap-1 h-full justify-end">
                      <span
                        className={cx(
                          'num text-[10px] leading-none',
                          isPeak ? 'font-bold text-warn' : isChill ? 'font-bold text-pos' : 'text-muted'
                        )}
                      >
                        {Math.round(d.sharePct)}%
                      </span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          title={`${fullDay}: ${formatKRW(d.sales)} (${d.sharePct}% of total weekly shopping activity)`}
                          className="w-full rounded-md transition-all duration-200"
                          style={{
                            height: `${heightPct}%`,
                            background: isPeak
                              ? 'var(--warn)'
                              : isChill
                                ? 'var(--accent)'
                                : d.sales > 0
                                  ? 'var(--neutral-data)'
                                  : 'var(--line)',
                            opacity: isPeak || isChill ? 0.95 : 0.6,
                          }}
                        />
                      </div>
                      <span
                        title={fullDay}
                        className={cx(
                          'text-[11px] leading-none',
                          isPeak ? 'font-bold text-ink' : isChill ? 'font-bold text-pos' : 'text-muted'
                        )}
                      >
                        {d.label.slice(0, 3)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Shopping Activity by Time of Day (6–21h) */}
          {busyness && (
            <div className="space-y-2">
              <div
                title="Share of shopping activity across daytime store hours"
                className="text-xs font-semibold text-ink"
              >
                Shopping Activity by Time of Day{' '}
                <span className="font-normal text-muted">(share of activity)</span>
              </div>

              <div className="space-y-2">
                {openHourSlots.map((h) => {
                  const isPeak = h.id === busyness.peakHour.id && h.sales > 0;
                  const isChill = h.id === busyness.chillHour.id && h.sales > 0;
                  const wPct = h.sales > 0 ? Math.max(6, Math.round((h.sales / maxOpenHourSales) * 100)) : 0;

                  return (
                    <div
                      key={h.id}
                      title={`${HOUR_NAMES[h.id]} (${h.label}): ${Math.round(h.sharePct)}% of total shopping activity`}
                      className="grid grid-cols-[6.75rem_1fr_3rem] items-center gap-2.5 text-xs"
                    >
                      <span className="text-body truncate">
                        <strong className="font-medium text-ink">{HOUR_NAMES[h.id]}</strong>{' '}
                        <span className="text-muted num">{h.label}</span>
                      </span>
                      <div className="h-2.5 w-full rounded-full bg-surface-2 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${wPct}%`,
                            background: isPeak
                              ? 'var(--warn)'
                              : isChill
                                ? 'var(--accent)'
                                : 'var(--series-2)',
                            opacity: isPeak || isChill ? 0.95 : 0.45,
                          }}
                        />
                      </div>
                      <span
                        className={cx(
                          'text-right num text-[11px]',
                          isPeak ? 'font-bold text-warn' : isChill ? 'font-bold text-pos' : 'text-muted'
                        )}
                      >
                        {Math.round(h.sharePct)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. Sales by Customer Group (Gender Pie + Customer Age Groups) + 6-Year Sales Trend */}
          <div className="border-t border-line pt-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              {ageSum > 0 || genderSum > 0 ? (
                <span
                  title="Shows how sales value is divided among customer groups where age and gender were recorded (excludes unrecorded corporate purchases; not individual shopper counts)"
                  className="font-semibold text-ink"
                >
                  Sales by Customer Group{' '}
                  <span className="font-normal text-muted">(share of sales value)</span>
                </span>
              ) : (
                <span className="num">
                  Total: <strong className="text-ink">{formatNumber(totalTrans)}</strong> transactions
                </span>
              )}

              <button
                type="button"
                onClick={() => setShowTrend((v) => !v)}
                className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                <span>{showTrend ? 'Hide Sales Trend' : 'Sales Trend Over the Last 6 Years'}</span>
                {showTrend ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>

            {(genderSum > 0 || ageSum > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-3 items-center">
                {genderSum > 0 && (
                  <div className="flex items-center gap-3 rounded-lg bg-surface-2/60 px-3 py-2">
                    <svg
                      viewBox="0 0 40 40"
                      className="h-10 w-10 shrink-0"
                      role="img"
                      aria-label={`Sales by gender: ${malePct}% Male Customers, ${femalePct}% Female Customers`}
                    >
                      <title>{`Sales by customer gender: ${malePct}% Male Customers / ${femalePct}% Female Customers`}</title>
                      {malePct >= 100 ? (
                        <circle cx="20" cy="20" r="20" fill="var(--series-2)" />
                      ) : femalePct >= 100 ? (
                        <circle cx="20" cy="20" r="20" fill="var(--series-3)" />
                      ) : (
                        <>
                          <circle cx="20" cy="20" r="20" fill="var(--series-3)" />
                          <circle
                            cx="20"
                            cy="20"
                            r="10"
                            fill="none"
                            stroke="var(--series-2)"
                            strokeWidth="20"
                            strokeDasharray={`${maleShare * pieCircumference} ${pieCircumference}`}
                            transform="rotate(-90 20 20)"
                          />
                        </>
                      )}
                      <circle
                        cx="20"
                        cy="20"
                        r="19.5"
                        fill="none"
                        stroke="var(--surface)"
                        strokeOpacity="0.35"
                        strokeWidth="1"
                      />
                    </svg>

                    <div className="space-y-1 text-[11px] num">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ background: 'var(--series-2)' }}
                        />
                        <span className="text-muted">Male Customers</span>
                        <strong className="text-ink ml-auto pl-1">{malePct}%</strong>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ background: 'var(--series-3)' }}
                        />
                        <span className="text-muted">Female Customers</span>
                        <strong className="text-ink ml-auto pl-1">{femalePct}%</strong>
                      </div>
                    </div>
                  </div>
                )}

                {ageSum > 0 && (
                  <div className="rounded-lg bg-surface-2/60 px-3 py-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] num">
                      <span className="text-muted">Customer Age Groups</span>
                      <span className="text-ink font-semibold">
                        Top: {topAge.label} ({topAgePct}%)
                      </span>
                    </div>

                    <div className="grid grid-cols-6 gap-1.5 items-end h-11">
                      {ageBrackets.map((a) => {
                        const sharePct = Math.round((a.val / ageSum) * 100);
                        const heightPct =
                          a.val > 0 ? Math.max(16, Math.round((a.val / maxAgeVal) * 100)) : 4;
                        const isTop = a.label === topAge.label && a.val > 0;

                        return (
                          <div
                            key={a.label}
                            title={`${a.label}: ${formatKRW(a.val)} (${sharePct}% of sales with age information)`}
                            className="flex flex-col items-center gap-0.5 h-full justify-end"
                          >
                            <span
                              className={cx(
                                'num text-[9px] leading-none',
                                isTop ? 'font-bold text-pos' : 'text-muted'
                              )}
                            >
                              {sharePct}%
                            </span>
                            <div className="w-full flex-1 flex items-end">
                              <div
                                className="w-full rounded-sm transition-all duration-200"
                                style={{
                                  height: `${heightPct}%`,
                                  background: isTop
                                    ? 'var(--accent)'
                                    : a.val > 0
                                      ? 'var(--series-2)'
                                      : 'var(--line)',
                                  opacity: isTop ? 0.95 : 0.45,
                                }}
                              />
                            </div>
                            <span
                              className={cx(
                                'text-[9.5px] leading-none',
                                isTop ? 'font-bold text-ink' : 'text-muted'
                              )}
                            >
                              {a.short}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {showTrend && (
              <div className="h-44 w-full pt-1">
                <canvas ref={trendChartRef} />
              </div>
            )}
          </div>
        </Card>
      </div>
    </Section>
  );
};
