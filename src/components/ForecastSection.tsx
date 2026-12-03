import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calculator, CheckCircle2, ShieldAlert, X } from 'lucide-react';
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
  const [showProcess, setShowProcess] = useState(false);

  useEffect(() => {
    if (!showProcess) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowProcess(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showProcess]);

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
              label: '80% Prediction Range Upper',
              data: ciUpper,
              borderColor: 'transparent',
              backgroundColor: 'transparent',
              pointRadius: 0,
              fill: false,
            },
            {
              label: '80% Prediction Range',
              data: ciLower,
              borderColor: 'transparent',
              backgroundColor: alpha(forecastColor, 0.16),
              pointRadius: 0,
              fill: '-1',
            },
            {
              label: 'Past Actual Sales (₩ Billion)',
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
              label: 'Test on Unseen Past Quarters (25Q3–26Q2)',
              data: backtests,
              borderColor: p.muted,
              borderDash: [4, 4],
              borderWidth: 1.8,
              pointRadius: 3,
              tension: 0.15,
            },
            {
              label: 'Future Sales Prediction (26Q3–27Q2)',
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
                filter: (item: { text: string }) => item.text !== '80% Prediction Range Upper',
                usePointStyle: true,
                pointStyle: 'rectRounded',
                boxWidth: 10,
                boxHeight: 10,
                padding: 14,
              },
            }),
            tooltip: tooltip(p, {
              filter: (ctx: { dataset: { label?: string } }) =>
                ctx.dataset.label !== '80% Prediction Range Upper' && ctx.dataset.label !== '80% Prediction Range',
              callbacks: {
                label: (ctx: { dataset: { label?: string }; parsed: { y: number | null }; dataIndex: number }) => {
                  if (ctx.parsed.y === null) return '';
                  const pt = result.points[ctx.dataIndex];
                  const base = ` ${ctx.dataset.label}: ₩${ctx.parsed.y.toFixed(2)}B`;
                  if (
                    ctx.dataset.label?.startsWith('Future Sales Prediction') &&
                    pt?.ciLowBn !== null &&
                    pt?.ciHighBn !== null &&
                    ctx.dataIndex >= 22
                  ) {
                    return [base, ` 80% Prediction Range: ₩${pt.ciLowBn.toFixed(2)}B – ₩${pt.ciHighBn.toFixed(2)}B`];
                  }
                  return base;
                },
              },
            }),
          },
          scales: {
            x: axis(p, { grid: false, ticks: { maxTicksLimit: 10 } }),
            y: axis(p, { min: 0, title: 'Quarterly Sales (₩ Billion)' }),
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
                label: 'Future Predictions →',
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
              label: 'Influence of Factor (%)',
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
                      ? `±₩${Math.abs(f.signedImpactBn).toFixed(2)}B seasonal change`
                      : `${f.signedImpactBn >= 0 ? '+' : '−'}₩${Math.abs(f.signedImpactBn).toFixed(2)}B average effect per quarter`;
                  return [
                    ` Influence of Factor: ${f.weightPct.toFixed(1)}%`,
                    ` Estimated Effect: ${impactStr}`,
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
              title: 'Relative Influence of Each Factor (%)',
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
              label: 'Difference (Actual − Predicted Sales, ₩B)',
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
                  return ` Difference (Actual − Predicted): ${sign}₩${Math.abs(v).toFixed(2)}B`;
                },
              },
            }),
          },
          scales: {
            x: axis(p, { grid: false, ticks: { maxTicksLimit: 11 } }),
            y: axis(p, { title: 'Actual − Predicted (₩B)' }),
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
      ? { tone: 'pos' as const, label: 'Good Historical Fit (Model Fit Score R² ≥ 0.45)', icon: <CheckCircle2 className="h-3.5 w-3.5" /> }
      : result.reliability === 'moderate'
        ? { tone: 'warn' as const, label: 'Moderate Quarter-to-Quarter Variation', icon: <ShieldAlert className="h-3.5 w-3.5" /> }
        : { tone: 'neg' as const, label: 'High Variation / Limited History', icon: <AlertTriangle className="h-3.5 w-3.5" /> };

  const topDriver = result.features[0];
  const futurePoints = result.points.filter((pt) => pt.forecastBn !== null && pt.actualBn === null);
  const lambdaUsed = result.sampleSize < 16 ? '12.0' : '2.0';

  return (
    <div id="forecast" className="scroll-mt-16 mt-6 pt-6 border-t border-line">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-ink">
            Future Sales Prediction &amp; Factors Affecting Future Sales (Third Quarter 2026 – Second Quarter 2027)
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Using Ridge Regression for <strong className="text-ink">{district}</strong> · <strong className="text-ink">{category}</strong>
            {result.reliability === 'volatile' && (
              <span className="ml-2 text-neg font-medium">— {result.reliabilityNote}</span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowProcess(true)}
          title="Open a plain-English explanation of how future sales are predicted"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink shadow-card hover:border-accent hover:text-accent transition-colors cursor-pointer"
        >
          <Calculator className="h-3.5 w-3.5 text-accent" />
          <span>Process</span>
        </button>
      </div>

      {/* 4 Summary Forecast Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 mb-4">
        <Card className="p-3.5">
          <Stat
            size="md"
            label="Expected Sales for Next 4 Quarters"
            value={`₩${result.next4QTotalBn.toFixed(1)}B`}
            sub={`${formatPct(result.yoyForecastPct, 1)} compared with prior 4 quarters`}
            tone={result.yoyForecastPct >= 0 ? 'pos' : 'neg'}
          />
        </Card>
        <Card
          className="p-3.5"
          title="Shows a range of possible future sales based on the model's uncertainty. The actual result may be higher or lower than the main prediction."
        >
          <Stat
            size="md"
            label="Quarter with Highest Expected Sales"
            value={`${result.peakFutureQ.label} · ₩${result.peakFutureQ.forecastBn.toFixed(1)}B`}
            sub={`80% Prediction Range: ₩${result.peakFutureQ.ciLowBn.toFixed(1)}–${result.peakFutureQ.ciHighBn.toFixed(1)}B`}
          />
        </Card>
        <Card
          className="p-3.5"
          title="Average Prediction Error (MAPE) shows the average percentage difference between predictions and actual sales during past testing. Model Fit Score (R²) shows how closely predictions follow historical patterns."
        >
          <Stat
            size="md"
            label="Prediction Error from Past Testing"
            value={result.holdoutMapePct !== null ? `${result.holdoutMapePct.toFixed(1)}% Average Error (MAPE)` : 'N/A'}
            sub={`Model Fit Score (R²) = ${result.rSquared.toFixed(2)} · ${result.sampleSize}/22 quarters`}
            tone={result.reliability === 'high' ? 'pos' : result.reliability === 'moderate' ? 'warn' : 'neg'}
          />
        </Card>
        <Card
          className="p-3.5"
          title="Shows which factor has the strongest influence on the predicted sales."
        >
          <Stat
            size="md"
            label="Biggest Factor Affecting the Prediction"
            value={topDriver ? `${topDriver.weightPct.toFixed(1)}%` : '—'}
            sub={topDriver ? topDriver.label : ''}
            tone="accent"
          />
        </Card>
      </div>

      {/* Main Split: Past Sales & Future Predictions (7 cols) + Factors Affecting Future Sales (5 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card as="figure" className="lg:col-span-7 p-4 sm:p-5">
          <CardHeader
            title={`${shortDistrict(district)} · ${shortCategory(category)}: Past Sales & Future Predictions`}
            subtitle="Uses Ridge Regression to study past patterns and estimate future sales, with an 80% prediction range for uncertainty."
          />
          <div className="mt-3 h-68 sm:h-76 w-full">
            <canvas ref={forecastChartRef} />
          </div>
        </Card>

        <Card as="figure" className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <CardHeader
              title="Factors Affecting Future Sales (%)"
              subtitle="Shows which factors increase or decrease predicted sales."
            />
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
              <LegendDot color="var(--pos)" label="Increases Predicted Sales" />
              <LegendDot color="var(--neg)" label="Decreases Predicted Sales" />
              <LegendDot color="var(--series-2)" label="Changes Caused by Seasons" />
            </div>
            <div className="mt-2.5 h-60 sm:h-68 w-full">
              <canvas ref={featureChartRef} />
            </div>
          </div>
        </Card>
      </div>

      {/* Model Checks: How Close Were Past Predictions? */}
      <Card as="figure" className="mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardHeader
            title="How Close Were Past Predictions? (Actual − Predicted Sales)"
            subtitle="This chart shows the difference between actual sales and the model's predictions. When these differences are generally small, the model is doing a better job of following past sales patterns. Large or repeated differences may indicate that business conditions have changed."
          />
          <Tag
            tone="warn"
            title="Predictions become less certain when estimating further into the future because the model has less real historical information to rely on."
          >
            Uncertainty When Predicting Further Ahead: 80% prediction range widens into the future
          </Tag>
        </div>
        <div className="mt-2.5 h-36 w-full">
          <canvas ref={residualChartRef} />
        </div>
      </Card>

      {/* Process Explanation Popup / Dialog */}
      {showProcess && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-ink/45 p-4 backdrop-blur-[2px]"
          onClick={() => setShowProcess(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forecast-process-title"
            className="w-full max-w-5xl max-h-[88vh] overflow-y-auto overscroll-contain rounded-2xl border border-line-strong bg-surface p-5 sm:p-7 shadow-float"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dialog Header */}
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h4 id="forecast-process-title" className="text-lg sm:text-xl font-semibold text-ink">
                    How Future Sales Predictions Are Calculated
                  </h4>
                  <Tag tone={relTag.tone} className="px-2.5 py-0.5 text-xs">
                    {relTag.icon}
                    <span>{relTag.label}</span>
                  </Tag>
                </div>
                <p className="text-sm text-muted mt-1">
                  Method: <strong className="text-ink">Ridge Regression</strong> · Selected market:{' '}
                  <strong className="text-ink">{district}</strong> · <strong className="text-ink">{category}</strong>
                </p>
              </div>
              <button
                type="button"
                aria-label="Close process explanation"
                onClick={() => setShowProcess(false)}
                className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-ink transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>


            {/* Plain-English Summary */}
            <div className="mt-4 rounded-xl border border-line bg-surface-2/70 p-4 text-sm sm:text-base text-body leading-relaxed">
              This forecasting system looks at past sales and customer activity to estimate what might happen in the next four quarters.

              Instead of simply assuming that next year's sales will be the same as this year's, it looks for patterns in the data, such as yearly changes, recent growth or decline, and seasonal differences.

              It then checks how well its predictions match real past results before making future predictions. The shaded area shows a possible range of results, because no forecast can be perfectly accurate.
            </div>

            {/* Calculation Steps */}
            <div className="mt-4 space-y-3.5 text-sm sm:text-[0.9375rem]">

              {/* Step 1 */}
              <div className="rounded-xl border border-line p-4">
                <div className="text-base sm:text-[1.0625rem] font-semibold text-ink">1. Look at Past Sales and Customer Activity</div>
                <p className="mt-1.5 text-body leading-relaxed">
                  First, the system collects information from previous quarters
                  (<span className="num">2021 Q1–2026 Q2</span>).
                  It looks at several things to understand how the business is performing:
                </p>
                <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-muted">
                  <li><strong className="text-ink">Previous Year's Sales:</strong> How much was sold during the same quarter last year?</li>
                  <li><strong className="text-ink">Previous Year's Customers:</strong> How many transactions happened during that quarter?</li>
                  <li><strong className="text-ink">Long-Term Trend:</strong> Are sales generally increasing or decreasing over time?</li>
                  <li><strong className="text-ink">Recent Changes:</strong> Has the sales trend changed in recent years?</li>
                  <li className="sm:col-span-2">
                    <strong className="text-ink">Seasonal Patterns:</strong> Does the business usually perform differently in spring, summer, autumn, or winter?
                  </li>
                </ul>
                <p className="mt-2.5 text-muted leading-relaxed">
                  These clues help the system understand both long-term business performance and seasonal changes.
                </p>
              </div>

              {/* Step 2 */}
              <div className="rounded-xl border border-line p-4">
                <div className="text-base sm:text-[1.0625rem] font-semibold text-ink">2. Learn Which Factors Matter Most</div>
                <p className="mt-1.5 text-body leading-relaxed">
                  The system now studies how the different factors are connected to sales.
                  For example, it tries to understand whether higher customer activity usually leads to higher sales, or whether sales have been declining recently.
                </p>
                <p className="mt-2 text-body leading-relaxed">
                  Before learning, it adjusts different types of numbers to a comparable scale so that sales amounts, customer activity, and time-based information can be considered together. It also prevents one unusual result or sudden change from having too much influence on the prediction.
                </p>
                <p className="mt-2 text-body leading-relaxed">
                  This forecasting method is called <strong className="text-ink">Ridge Regression</strong> — it studies relationships between past sales and these factors while limiting how strongly any single factor can push the prediction, helping avoid overly extreme results.
                </p>
                <p className="mt-2 text-muted">
                  Current stability setting: λ = {lambdaUsed} (higher values keep the model extra conservative when fewer quarters of data exist).
                </p>
              </div>

              {/* Step 3 */}
              <div className="rounded-xl border border-line p-4">
                <div className="text-base sm:text-[1.0625rem] font-semibold text-ink">3. Test How Accurate the Predictions Are</div>
                <p className="mt-1.5 text-body leading-relaxed">
                  Before predicting the future, the system checks whether its learning is reliable.
                  It makes predictions for past quarters and compares them with actual sales figures.
                </p>
                <p className="mt-2 text-body leading-relaxed">
                  It performs two checks:
                </p>

                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-lg bg-surface-2 px-3.5 py-2.5">
                    <div className="text-xs sm:text-[0.8125rem] text-muted">How Well the Model Follows Past Data</div>
                    <div className="text-base font-semibold text-ink num mt-0.5">
                      Model Fit Score (R²) = {result.rSquared.toFixed(2)} ({result.sampleSize}/22 quarters)
                    </div>
                    <p className="text-xs sm:text-[0.8125rem] text-muted mt-1 leading-snug">
                      Shows how closely the model&apos;s predictions follow patterns in the historical data used for learning (higher generally means a closer historical fit, not a guaranteed accuracy percentage).
                    </p>
                  </div>

                  <div className="rounded-lg bg-surface-2 px-3.5 py-2.5">
                    <div className="text-xs sm:text-[0.8125rem] text-muted">Test Using Unseen Historical Data</div>
                    <div className="text-base font-semibold text-ink num mt-0.5">
                      {result.holdoutMapePct !== null
                        ? `${result.holdoutMapePct.toFixed(1)}% Average Error (MAPE)`
                        : 'N/A'}
                      {result.holdoutRmseBn !== null
                        ? ` · ₩${result.holdoutRmseBn.toFixed(2)}B Error Measure (RMSE)`
                        : ''}
                    </div>
                    <p className="text-xs sm:text-[0.8125rem] text-muted mt-1 leading-snug">
                      The model learns only up to Second Quarter 2025, then predicts Third Quarter 2025 – Second Quarter 2026 without peeking. Both Average Prediction Error (MAPE) and Prediction Error Measure (RMSE) show how far predictions were from actual sales — smaller numbers mean closer predictions.
                    </p>
                  </div>
                </div>

                <p className="mt-2.5 text-muted leading-relaxed">
                  This second test is especially important because the model is tested on data it did not use while learning.
                </p>
              </div>

              {/* Step 4 */}
              <div className="rounded-xl border border-line p-4">
                <div className="text-base sm:text-[1.0625rem] font-semibold text-ink">4. Predict the Next Four Quarters</div>
                <p className="mt-1.5 text-body leading-relaxed">
                  After learning and testing, the system uses the patterns it discovered to estimate sales for the next four quarters:
                  <strong className="text-ink"> 2026 Q3 – 2027 Q2</strong>.
                </p>
                <p className="mt-2 text-body leading-relaxed">
                  For each prediction, it also considers the actual sales from the same quarter in the previous year. This helps avoid repeatedly building new predictions on top of earlier estimated numbers.
                </p>
                <p className="mt-2 text-body leading-relaxed">
                  Because future results are uncertain, the system also provides an <strong className="text-ink">80% prediction range</strong>.
                  This shows a range of possible future sales based on the model&apos;s uncertainty — actual sales may be higher or lower than the main prediction. The range becomes wider for more distant quarters because uncertainty increases further into the future.
                </p>

                {futurePoints.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5 num">
                    {futurePoints.map((pt) => (
                      <div key={pt.code} className="rounded-lg bg-surface-2 px-3 py-2 text-center">
                        <div className="text-xs text-muted">{pt.label}</div>
                        <div className="text-sm font-semibold text-ink mt-0.5">₩{(pt.forecastBn ?? 0).toFixed(2)}B</div>
                        <div className="text-xs text-muted mt-0.5">
                          ₩{(pt.ciLowBn ?? 0).toFixed(1)}–{(pt.ciHighBn ?? 0).toFixed(1)}B
                        </div>
                        <div className="text-xs text-muted">80% Prediction Range</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3.5 text-sm text-muted">
              <span>{result.reliabilityNote}</span>
              <button
                type="button"
                onClick={() => setShowProcess(false)}
                className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:opacity-90 transition-opacity"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
