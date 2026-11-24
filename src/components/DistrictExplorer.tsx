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

  // Gender & top age group (H1 2026)
  const genderSum = (categoryData?.male_sales || 0) + (categoryData?.female_sales || 0);
  const malePct = genderSum > 0 ? Math.round(((categoryData?.male_sales || 0) / genderSum) * 100) : 0;
  const femalePct = genderSum > 0 ? 100 - malePct : 0;

  const ageBrackets = [
    { label: '10s', val: categoryData?.age_10s || 0 },
    { label: '20s', val: categoryData?.age_20s || 0 },
    { label: '30s', val: categoryData?.age_30s || 0 },
    { label: '40s', val: categoryData?.age_40s || 0 },
    { label: '50s', val: categoryData?.age_50s || 0 },
    { label: '60+', val: categoryData?.age_60s || 0 },
  ];
  const ageSum = ageBrackets.reduce((s, a) => s + a.val, 0);
  const topAge = ageBrackets.reduce((best, a) => (a.val > best.val ? a : best), ageBrackets[0]);
  const topAgePct = ageSum > 0 ? Math.round((topAge.val / ageSum) * 100) : 0;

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
              label: 'Sales (₩B)',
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
              label: 'Txns (K)',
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
            ySales: axis(p, { position: 'left', title: '₩B' }),
            yTrans: axis(p, { position: 'right', title: 'Txns (K)', grid: false }),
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
      index={2}
      chapter="Customer Perspective"
      title="Seoul 25-district map & shopper busyness"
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

        <div className="flex items-center gap-2 text-xs">
          <label className="font-semibold text-muted" htmlFor="district-jump-select">
            District:
          </label>
          <select
            id="district-jump-select"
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

        {/* Right: Visual Shopper Timing Card */}
        <Card className="lg:col-span-5 p-5 space-y-5">
          {/* 1. Compact Header + 1-Line Key Numbers */}
          <div className="border-b border-line pb-3.5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-xl font-semibold text-ink flex items-baseline gap-2">
                <span>{selectedDistrict}</span>
                <span className="text-sm font-normal text-muted">{pathMeta?.nameKr}</span>
              </h3>

              {selectedDistrict === WINNER && (selectedCategory === COMPUTERS || selectedCategory === 'Overall') ? (
                <Tag tone="pos" solid>
                  #1 Pilot Winner
                </Tag>
              ) : pairInfo?.qualifies ? (
                <Tag tone="pos">Qualified #{pairInfo.pilot_rank}</Tag>
              ) : selectedDistrict === LEGACY && (pairInfo?.sales_gain ?? 0) < 0 ? (
                <Tag tone="neg">Failed Screen</Tag>
              ) : pairInfo ? (
                <Tag tone="neutral">Did Not Qualify</Tag>
              ) : (
                <Tag tone="warn">Incomplete H1</Tag>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-[0.8125rem] num text-muted">
              <span>
                H1 2026: <strong className="text-ink font-semibold">{formatKRW(h12026Sales)}</strong>
              </span>
              <span aria-hidden>·</span>
              <span>
                YoY:{' '}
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
              <span>
                Avg <strong className="text-ink font-semibold">{formatWonPlain(avgTicket)}</strong>
              </span>
            </div>
          </div>

          {/* 2. HERO TAKEAWAY FIRST: Peak Rush vs. Best Chill Time */}
          {busyness && (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-warn/35 bg-warn-soft/50 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-warn">
                  <Flame className="h-4 w-4 shrink-0" />
                  <span>Busiest Rush</span>
                </div>
                <div className="mt-1.5 text-lg font-semibold text-ink num leading-tight">
                  {busyness.peakDay.label} · {busyness.peakHour.label}
                </div>
                <div className="mt-1 text-xs text-muted num">
                  {busyness.peakDay.sharePct}% of week on {busyness.peakDay.label}
                </div>
              </div>

              <div className="rounded-xl border border-accent/40 bg-pos-soft/55 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-pos">
                  <Coffee className="h-4 w-4 shrink-0" />
                  <span>Best Chill Time</span>
                </div>
                <div className="mt-1.5 text-lg font-semibold text-ink num leading-tight">
                  {busyness.chillDay.label} · {busyness.chillHour.label}
                </div>
                <div className="mt-1 text-xs text-muted num">
                  {busyness.dayChillDropPct}% quieter than {busyness.peakDay.label}
                </div>
              </div>
            </div>
          )}

          {/* 3. Axis-Free Visual Day Strip (Mon–Sun) */}
          {busyness && (
            <div>
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="font-semibold text-ink">Weekly Busyness</span>
                {weekSum > 0 && (
                  <span className="text-muted num">
                    Mon–Fri {weekdayPct}% · Sat–Sun {weekendPct}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-20 pt-2">
                {busyness.days.map((d) => {
                  const isPeak = d.id === busyness.peakDay.id && d.sales > 0;
                  const isChill = d.id === busyness.chillDay.id && d.sales > 0;
                  const heightPct = d.sales > 0 ? Math.max(14, Math.round((d.sales / maxDaySales) * 100)) : 4;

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
                          title={`${d.label}: ${formatKRW(d.sales)} (${d.sharePct}%)`}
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

          {/* 4. Axis-Free Daytime Shopping Meters (6–21h) */}
          {busyness && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">Daytime Shopping Hours</span>
                <span className="text-muted">Quiet → Busy</span>
              </div>

              <div className="space-y-2">
                {openHourSlots.map((h) => {
                  const isPeak = h.id === busyness.peakHour.id && h.sales > 0;
                  const isChill = h.id === busyness.chillHour.id && h.sales > 0;
                  const wPct = h.sales > 0 ? Math.max(6, Math.round((h.sales / maxOpenHourSales) * 100)) : 0;

                  return (
                    <div key={h.id} className="grid grid-cols-[6.75rem_1fr_3rem] items-center gap-2.5 text-xs">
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

          {/* 5. Compact Shopper Summary + Optional 1-Click 22-Qtr Trend */}
          <div className="border-t border-line pt-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted num">
              <span>
                {ageSum > 0 && (
                  <>
                    Top buyers: <strong className="text-ink">{topAge.label} ({topAgePct}%)</strong> ·{' '}
                  </>
                )}
                {genderSum > 0 && (
                  <>
                    <strong className="text-ink">{malePct}% M / {femalePct}% F</strong>
                  </>
                )}
                {ageSum === 0 && genderSum === 0 && (
                  <>Total: <strong className="text-ink">{formatNumber(totalTrans)}</strong> txns</>
                )}
              </span>

              <button
                type="button"
                onClick={() => setShowTrend((v) => !v)}
                className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                <span>{showTrend ? 'Hide 6-yr trend' : '6-yr trend'}</span>
                {showTrend ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>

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
