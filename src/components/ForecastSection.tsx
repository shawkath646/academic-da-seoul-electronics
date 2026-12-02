import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { SeoulDataSet } from '../types';
import { runSeasonalRidgeForecast } from '../utils/forecastModel';
import { formatPct, shortCategory, shortDistrict } from '../utils/formatters';
import { useChart } from '../hooks/useChart';
import { annotations, axis, legend, tooltip } from '../lib/charts';
import { alpha } from '../theme/theme';
import { Card, CardHeader, LegendDot, Stat, Tag } from './ui';

interface ForecastSectionProps {
  data: SeoulDataSet;
  district: string;
  category: string;
}

export const ForecastSection: React.FC<ForecastSectionProps> = ({
  data,
  district,
  category,
}) => {
  const catData = data.district_summaries[district]?.categories[category];
  const result = useMemo(() => runSeasonalRidgeForecast(catData), [catData]);

  // 1. Forecast Trajectory + Backtest + 80% Confidence Interval Chart
  const forecastChartRef = useChart(
    (p) => {
      const labels = result.points.map((pt) => pt.label);
      const actuals = result.points.map((pt) => pt.actualBn);
      const backtests = result.points.map((pt) => pt.backtestBn);
      const forecasts = result.points.map((pt) => pt.forecastBn);
      const ciUpper = result.points.map((pt) => pt.ciHighBn);
      const ciLower = result.points.map((pt) => pt.ciLowBn);

      const forecastColor = result.yoyForecastPct >= 0 ? p.pos : p.neg;

      return {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: '80% CI Upper',
              data: ciUpper,
              borderColor: 'transparent',
              backgroundColor: 'transparent',
              pointRadius: 0,
              fill: false,
            },
            {
              label: '80% Confidence Band',
              data: ciLower,
              borderColor: 'transparent',
              backgroundColor: alpha(forecastColor, 0.16),
              pointRadius: 0,
              fill: '-1',
            },
            {
              label: 'Actual Quarterly Sales (₩B)',
              data: actuals,
              borderColor: p.accent,
              backgroundColor: alpha(p.accent, 0.08),
              borderWidth: 2.3,
              pointRadius: 3,
              pointHoverRadius: 5,
              tension: 0.2,
              spanGaps: true,
              segment: {
                borderDash: (ctx: { p0: { skip?: boolean }; p1: { skip?: boolean } }) =>
                  ctx.p0.skip || ctx.p1.skip ? [3, 4] : undefined,
                borderColor: (ctx: { p0: { skip?: boolean }; p1: { skip?: boolean } }) =>
                  ctx.p0.skip || ctx.p1.skip ? alpha(p.muted, 0.55) : p.accent,
              },
            },
            {
              label: 'Holdout Backtest (25Q3–26Q2)',
              data: backtests,
              borderColor: p.muted,
              borderDash: [4, 4],
              borderWidth: 1.8,
              pointRadius: 3,
              tension: 0.15,
            },
            {
              label: 'Ridge Forecast (26Q3–27Q2)',
              data: forecasts,
              borderColor: forecastColor,
              borderDash: [6, 4],
              borderWidth: 2.6,
              pointRadius: 4,
              pointHoverRadius: 6,
              tension: 0.15,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: legend(p, {
              labels: {
                color: p.body,
                filter: (item: { text: string }) => item.text !== '80% CI Upper',
                usePointStyle: true,
                pointStyle: 'rectRounded',
                boxWidth: 10,
                boxHeight: 10,
                padding: 14,
              },
            }),
            tooltip: tooltip(p, {
              filter: (ctx: { dataset: { label?: string } }) =>
                ctx.dataset.label !== '80% CI Upper' && ctx.dataset.label !== '80% Confidence Band',
              callbacks: {
                label: (ctx: { dataset: { label?: string }; parsed: { y: number | null }; dataIndex: number }) => {
                  if (ctx.parsed.y === null) return '';
                  const pt = result.points[ctx.dataIndex];
                  const base = ` ${ctx.dataset.label}: ₩${ctx.parsed.y.toFixed(2)}B`;
                  if (
                    ctx.dataset.label?.startsWith('Ridge Forecast') &&
                    pt?.ciLowBn !== null &&
                    pt?.ciHighBn !== null &&
                    ctx.dataIndex >= 22
                  ) {
                    return [base, ` 80% Range: ₩${pt.ciLowBn.toFixed(2)}B – ₩${pt.ciHighBn.toFixed(2)}B`];
                  }
                  return base;
                },
              },
            }),
          },
          scales: {
            x: axis(p, { grid: false, ticks: { maxTicksLimit: 10 } }),
            y: axis(p, { min: 0, title: 'Estimated Quarterly Sales (₩ Billion)' }),
          },
        },
        plugins: [
          annotations({
            font: p.font,
            xLines: [
              {
                value: 21, // index of '2026 Q2'
                color: p.lineStrong,
                dash: [4, 4],
                width: 1.4,
                label: 'Forecast →',
              },
            ],
          }),
        ],
      };
    },
    [result]
  );

  // 2. Feature Importance & Forecast Driver Figure (Horizontal Chart.js Bar)
  const featureChartRef = useChart(
    (p) => {
      const feats = result.features;
      const labels = feats.map((f) => f.label);
      const weights = feats.map((f) => f.weightPct);
      const colors = feats.map((f) =>
        f.direction === 'positive'
          ? p.pos
          : f.direction === 'negative'
            ? p.neg
            : p.series2
      );

      return {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Model Weight (%)',
              data: weights,
              backgroundColor: colors.map((c) => alpha(c, 0.85)),
              borderColor: colors,
              borderWidth: 1.2,
              borderRadius: 5,
              maxBarThickness: 28,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { right: 128 } },
          plugins: {
            legend: { display: false },
            tooltip: tooltip(p, {
              callbacks: {
                title: (items: { dataIndex: number }[]) =>
                  feats[items[0]?.dataIndex ?? 0]?.label ?? '',
                label: (ctx: { dataIndex: number }) => {
                  const f = feats[ctx.dataIndex];
                  if (!f) return '';
                  const impactStr =
                    f.id === 'seasonality'
                      ? `±₩${Math.abs(f.signedImpactBn).toFixed(2)}B seasonal swing`
                      : `${f.signedImpactBn >= 0 ? '+' : '−'}₩${Math.abs(f.signedImpactBn).toFixed(2)}B avg lift/qtr`;
                  return [
                    ` Feature Weight: ${f.weightPct.toFixed(1)}%`,
                    ` Forecast Effect: ${impactStr}`,
                    ` ${f.description}`,
                  ];
                },
              },
            }),
          },
          scales: {
            x: axis(p, {
              min: 0,
              suggestedMax: Math.max(...weights, 30) + 6,
              title: 'Standardized Feature Weight (%)',
              ticks: { callback: (v: string | number) => `${v}%` },
            }),
            y: axis(p, { grid: false }),
          },
        },
        plugins: [
          {
            id: 'featureValueLabels',
            afterDatasetsDraw(chart) {
              const meta = chart.getDatasetMeta(0);
              if (!meta || !meta.data.length) return;
              const { ctx, width } = chart;
              ctx.save();
              ctx.font = `600 11.5px ${p.font}`;
              ctx.textAlign = 'left';
              ctx.textBaseline = 'middle';
              meta.data.forEach((el, idx) => {
                const f = feats[idx];
                if (!f) return;
                const pos = el.tooltipPosition(true);
                if (pos.x == null || pos.y == null) return;
                const tag =
                  f.id === 'seasonality'
                    ? `±₩${Math.abs(f.signedImpactBn).toFixed(1)}B`
                    : `${f.signedImpactBn >= 0 ? '+' : '−'}₩${Math.abs(f.signedImpactBn).toFixed(1)}B`;
                const text = `${f.weightPct.toFixed(1)}% (${tag})`;
                const textW = ctx.measureText(text).width;
                const drawX = Math.min(pos.x + 8, width - textW - 6);
                ctx.fillStyle =
                  f.direction === 'positive'
                    ? p.pos
                    : f.direction === 'negative'
                      ? p.neg
                      : p.series2;
                ctx.fillText(text, drawX, pos.y);
              });
              ctx.restore();
            },
          },
        ],
      };
    },
    [result]
  );

  // 3. In-Sample Residuals Diagnostic Chart (Observed Quarters)
  const residualChartRef = useChart(
    (p) => {
      const obs = result.points.filter((pt) => pt.residualBn !== null);
      const labels = obs.map((pt) => pt.label);
      const vals = obs.map((pt) => pt.residualBn ?? 0);

      return {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Residual (Actual − Fitted ₩B)',
              data: vals,
              backgroundColor: vals.map((v) => alpha(v >= 0 ? p.pos : p.neg, 0.78)),
              borderColor: vals.map((v) => (v >= 0 ? p.pos : p.neg)),
              borderWidth: 1,
              borderRadius: 3,
              maxBarThickness: 18,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: tooltip(p, {
              callbacks: {
                label: (ctx: { parsed: { y: number | null } }) => {
                  const v = ctx.parsed.y ?? 0;
                  const sign = v >= 0 ? '+' : '−';
                  return ` Residual: ${sign}₩${Math.abs(v).toFixed(2)}B`;
                },
              },
            }),
          },
          scales: {
            x: axis(p, { grid: false, ticks: { maxTicksLimit: 11 } }),
            y: axis(p, { title: 'Residual (₩B)' }),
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
    [result]
  );

  const relTag =
    result.reliability === 'high'
      ? { tone: 'pos' as const, label: 'Exploratory Fit (R² ≥ 0.45)', icon: <CheckCircle2 className="h-3.5 w-3.5" /> }
      : result.reliability === 'moderate'
        ? { tone: 'warn' as const, label: 'Moderate Variance', icon: <ShieldAlert className="h-3.5 w-3.5" /> }
        : { tone: 'neg' as const, label: 'Volatile / Low-N Caution', icon: <AlertTriangle className="h-3.5 w-3.5" /> };

  const topDriver = result.features[0];

  return (
    <div id="forecast" className="scroll-mt-16 mt-6 pt-6 border-t border-line">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-ink">
            Seasonal Ridge forecast &amp; feature drivers (2026 Q3 – 2027 Q2)
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Synced to <strong className="text-ink">{district}</strong> · <strong className="text-ink">{category}</strong>
            {result.reliability === 'volatile' && (
              <span className="ml-2 text-neg font-medium">— {result.reliabilityNote}</span>
            )}
          </p>
        </div>

        <Tag tone={relTag.tone} className="px-3 py-1 text-xs">
          {relTag.icon}
          <span>{relTag.label}</span>
        </Tag>
      </div>

      {/* 4 Summary Forecast Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 mb-4">
        <Card className="p-3.5">
          <Stat
            size="md"
            label="Next 4Q Forecast"
            value={`₩${result.next4QTotalBn.toFixed(1)}B`}
            sub={`${formatPct(result.yoyForecastPct, 1)} vs. prior 4Q`}
            tone={result.yoyForecastPct >= 0 ? 'pos' : 'neg'}
          />
        </Card>
        <Card className="p-3.5">
          <Stat
            size="md"
            label="Peak Quarter"
            value={`${result.peakFutureQ.label} · ₩${result.peakFutureQ.forecastBn.toFixed(1)}B`}
            sub={`80% CI: ₩${result.peakFutureQ.ciLowBn.toFixed(1)}–${result.peakFutureQ.ciHighBn.toFixed(1)}B`}
          />
        </Card>
        <Card className="p-3.5">
          <Stat
            size="md"
            label="Backtest Error"
            value={result.holdoutMapePct !== null ? `${result.holdoutMapePct.toFixed(1)}% MAPE` : 'N/A'}
            sub={`R² = ${result.rSquared.toFixed(2)} · n=${result.sampleSize}/22`}
            tone={result.reliability === 'high' ? 'pos' : result.reliability === 'moderate' ? 'warn' : 'neg'}
          />
        </Card>
        <Card className="p-3.5">
          <Stat
            size="md"
            label="Top Driver"
            value={topDriver ? `${topDriver.weightPct.toFixed(1)}%` : '—'}
            sub={topDriver ? topDriver.label : ''}
            tone="accent"
          />
        </Card>
      </div>

      {/* Main Split: Forecast Trajectory (7 cols) + Feature Drivers Figure (5 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card as="figure" className="lg:col-span-7 p-4 sm:p-5">
          <CardHeader
            title={`${shortDistrict(district)} · ${shortCategory(category)}: Actuals & Forecast`}
            subtitle="Exploratory seasonal Ridge scenario (forecastModel.ts); Slide 25 compares against a seasonal-naive baseline."
          />
          <div className="mt-3 h-68 sm:h-76 w-full">
            <canvas ref={forecastChartRef} />
          </div>
        </Card>

        <Card as="figure" className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <CardHeader title="Feature Drivers (%)" />
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
              <LegendDot color="var(--pos)" label="Lifts Forecast" />
              <LegendDot color="var(--neg)" label="Drags Forecast" />
              <LegendDot color="var(--series-2)" label="Seasonal Swing" />
            </div>
            <div className="mt-2.5 h-60 sm:h-68 w-full">
              <canvas ref={featureChartRef} />
            </div>
          </div>
        </Card>
      </div>

      {/* Model Diagnostics: Residual Check & Extrapolation Caveat */}
      <Card as="figure" className="mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardHeader
            title="In-Sample Residual Diagnostics (Actual − Fitted)"
            subtitle="Balanced residuals near ₩0 indicate seasonality & trend are captured; strong patterns warn of structural breaks."
          />
          <Tag tone="warn">Extrapolation Risk (26Q3–27Q2): 80% CI widens past observed data</Tag>
        </div>
        <div className="mt-2.5 h-36 w-full">
          <canvas ref={residualChartRef} />
        </div>
      </Card>
    </div>
  );
};
