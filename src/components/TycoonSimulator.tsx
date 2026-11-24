import React, { useEffect, useRef } from 'react';
import type { SeoulDataSet } from '../types';
import { formatWon, formatWonPlain, shortDistrict } from '../utils/formatters';
import { useTheme } from '../theme/theme';
import { Chart, annotations, axis, legend, tooltip, type AnnotationOptions } from '../lib/charts';
import {
  Card,
  CardHeader,
  Section,
  Slider,
  Stat,
  Tag,
  type Tone,
} from './ui';
import { AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';

interface TycoonSimulatorProps {
  data: SeoulDataSet;
  district: string;
  setDistrict: (district: string) => void;
  category: string;
  setCategory: (category: string) => void;
  rent: number;
  setRent: (rent: number) => void;
  staff: number;
  setStaff: (staff: number) => void;
  margin: number;
  setMargin: (margin: number) => void;
  marketShare: number;
  setMarketShare: (marketShare: number) => void;
}

export const TycoonSimulator: React.FC<TycoonSimulatorProps> = ({
  data,
  district,
  setDistrict,
  category,
  setCategory,
  rent,
  setRent,
  staff,
  setStaff,
  margin,
  setMargin,
  marketShare,
  setMarketShare,
}) => {
  const districtSummary = data.district_summaries[district];
  const catSummary = districtSummary?.categories[category];

  const h1Sales = (catSummary?.quarters || [])
    .filter((q) => q.q === '20261' || q.q === '20262')
    .reduce((sum, q) => sum + q.sales, 0);

  const h1Trans = (catSummary?.quarters || [])
    .filter((q) => q.q === '20261' || q.q === '20262')
    .reduce((sum, q) => sum + q.trans, 0);

  const monthlyDistrictSales = h1Sales > 0 ? h1Sales / 6 : 500000000;
  const monthlyDistrictTrans = h1Trans > 0 ? h1Trans / 6 : 5000;
  const avgTicket = monthlyDistrictTrans > 0 ? monthlyDistrictSales / monthlyDistrictTrans : 100000;

  // Unit-economics formulas
  const fixedCosts = rent + staff;
  const grossMarginRatio = margin / 100;
  const breakEvenSales = fixedCosts / grossMarginRatio;
  const breakEvenDailyTrans = Math.round(breakEvenSales / (avgTicket * 30));

  const projectedMonthlySales = monthlyDistrictSales * (marketShare / 100);
  const projectedGrossProfit = projectedMonthlySales * grossMarginRatio;
  const netProfit = projectedGrossProfit - fixedCosts;
  const safetyBufferPct = ((projectedMonthlySales - breakEvenSales) / breakEvenSales) * 100;

  let verdict: { label: string; tone: Tone; icon: React.ReactNode } = {
    label: 'High Risk · Deficit Projected',
    tone: 'neg',
    icon: <AlertCircle className="h-4 w-4" />,
  };
  if (netProfit > 0 && safetyBufferPct >= 20) {
    verdict = {
      label: 'Green Light · Viable Pilot Buffer',
      tone: 'pos',
      icon: <CheckCircle2 className="h-4 w-4" />,
    };
  } else if (netProfit > 0) {
    verdict = {
      label: 'Borderline · Thin Safety Margin',
      tone: 'warn',
      icon: <ShieldAlert className="h-4 w-4" />,
    };
  }

  const { palette } = useTheme();
  const breakEvenChartRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart<'line', { x: number; y: number }[]> | null>(null);
  const annotOptsRef = useRef<AnnotationOptions>({ font: palette.font, xLines: [] });

  // Build chart instance once per theme change (never destroyed when sliders move)
  useEffect(() => {
    if (!breakEvenChartRef.current) return;
    const p = palette;
    const chart = new Chart<'line', { x: number; y: number }[]>(breakEvenChartRef.current, {
      type: 'line',
      data: {
        datasets: [
          {
            label: 'Total Revenue',
            data: [],
            borderColor: p.pos,
            borderWidth: 2.3,
            pointRadius: 0,
            pointHoverRadius: 4,
          },
          {
            label: 'Total Cost (Fixed + COGS)',
            data: [],
            borderColor: p.neg,
            borderWidth: 2.3,
            pointRadius: 0,
            pointHoverRadius: 4,
          },
          {
            label: 'Fixed Overhead (Rent + Staff)',
            data: [],
            borderColor: p.warn,
            borderDash: [5, 5],
            borderWidth: 1.6,
            pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        plugins: {
          legend: legend(p),
          tooltip: tooltip(p, {
            callbacks: {
              title: (items: { parsed: { x: number | null } }[]) =>
                `Monthly Sales: ₩${(items[0]?.parsed.x ?? 0).toFixed(1)}M`,
              label: (ctx: { dataset: { label?: string }; parsed: { y: number | null } }) =>
                ` ${ctx.dataset.label}: ₩${(ctx.parsed.y ?? 0).toFixed(2)}M`,
            },
          }),
        },
        scales: {
          x: axis(p, {
            type: 'linear',
            min: 0,
            max: 30,
            title: 'Monthly Store Sales Volume (₩ Million)',
            ticks: {
              callback: (val: string | number) => `₩${val}M`,
            },
          }),
          y: axis(p, {
            min: 0,
            title: 'Monthly Revenue & Costs (₩ Million)',
            ticks: {
              callback: (val: string | number) => `₩${val}M`,
            },
          }),
        },
      },
      plugins: [annotations(annotOptsRef.current)],
    });
    chartInstanceRef.current = chart;
    return () => {
      chart.destroy();
      chartInstanceRef.current = null;
    };
  }, [palette]);

  // Update datasets, axis max & annotations in place without resetting animation
  useEffect(() => {
    const chart = chartInstanceRef.current;
    if (!chart) return;
    const maxSales = Math.max(breakEvenSales * 1.85, projectedMonthlySales * 1.3, 30000000);
    const maxM = Math.ceil(maxSales / 5e6) * 5;
    const steps = 10;
    const xs = Array.from({ length: steps + 1 }, (_, i) => +((maxM / steps) * i).toFixed(1));

    const fixedM = +(fixedCosts / 1e6).toFixed(2);
    const beM = +(breakEvenSales / 1e6).toFixed(2);
    const projM = +(projectedMonthlySales / 1e6).toFixed(2);

    chart.data.datasets[0].data = xs.map((x) => ({ x, y: x }));
    chart.data.datasets[1].data = xs.map((x) => ({ x, y: +(fixedM + x * (1 - grossMarginRatio)).toFixed(2) }));
    chart.data.datasets[2].data = xs.map((x) => ({ x, y: fixedM }));
    if (chart.options.scales?.x) {
      chart.options.scales.x.max = maxM;
    }

    annotOptsRef.current.font = palette.font;
    annotOptsRef.current.xLines = [
      {
        value: beM,
        color: palette.muted,
        dash: [4, 4],
        width: 1.3,
        label: `Break-even ₩${beM.toFixed(1)}M`,
      },
      {
        value: projM,
        color: netProfit >= 0 ? palette.pos : palette.neg,
        width: 1.8,
        label: `Projected ₩${projM.toFixed(1)}M`,
      },
    ];

    chart.update('none');
  }, [palette, breakEvenSales, projectedMonthlySales, fixedCosts, grossMarginRatio, netProfit]);

  const presets = [
    {
      label: 'Seongsu Tech Pop-Up (#1)',
      apply: () => {
        setDistrict('Seongdong-gu');
        setCategory('Computers and Peripherals');
        setRent(4500000);
        setStaff(3000000);
        setMargin(25);
        setMarketShare(0.8);
      },
    },
    {
      label: 'Gangnam Flagship',
      apply: () => {
        setDistrict('Gangnam-gu');
        setCategory('Computers and Peripherals');
        setRent(16000000);
        setStaff(8000000);
        setMargin(30);
        setMarketShare(0.5);
      },
    },
    {
      label: 'Gangbuk Appliance Backup (#2)',
      apply: () => {
        setDistrict('Gangbuk-gu');
        setCategory('Home Appliances');
        setRent(2500000);
        setStaff(2000000);
        setMargin(20);
        setMarketShare(1.2);
      },
    },
    {
      label: 'Slide 31 Benchmark (₩3M / 25%)',
      apply: () => {
        setDistrict('Seongdong-gu');
        setCategory('Computers and Peripherals');
        setRent(1500000);
        setStaff(1500000);
        setMargin(25);
        setMarketShare(0.3);
      },
    },
  ];

  return (
    <Section
      id="simulator"
      index={9}
      chapter="Business Perspective"
      title="Pop-up break-even simulator"
      aside={
        <Tag tone={verdict.tone} className="px-3 py-1.5 text-sm">
          {verdict.icon}
          <span>{verdict.label}</span>
        </Tag>
      }
    >
      {/* Preset Scenario Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted mr-1">
          Presets:
        </span>
        {presets.map((pr) => (
          <button
            key={pr.label}
            type="button"
            onClick={pr.apply}
            className="rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-2"
          >
            {pr.label}
          </button>
        ))}
      </div>

      {/* Main Split: Operating Assumptions (4 cols) + Financial Output & Break-Even Curve (8 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Controls */}
        <Card className="lg:col-span-4 p-5 space-y-4">
          <div className="border-b border-line pb-2.5">
            <h3 className="text-base font-semibold text-ink">Operating Inputs</h3>
            <p className="text-xs text-muted mt-0.5 num">
              {shortDistrict(district)} demand: {formatWonPlain(monthlyDistrictSales)}/mo
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label htmlFor="sim-district" className="block text-xs font-medium text-muted mb-1">
                Target District
              </label>
              <select
                id="sim-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm font-medium text-ink"
              >
                {data.districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sim-category" className="block text-xs font-medium text-muted mb-1">
                Product Category
              </label>
              <select
                id="sim-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm font-medium text-ink"
              >
                {data.categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Slider
            label="Monthly Pop-Up Rent"
            value={rent}
            min={1500000}
            max={20000000}
            step={500000}
            onChange={setRent}
            display={formatWonPlain(rent)}
            minLabel="₩1.5M (Alleyway)"
            maxLabel="₩20M (Prime Flagship)"
          />

          <Slider
            label="Staffing & Utilities"
            value={staff}
            min={1500000}
            max={12000000}
            step={500000}
            onChange={setStaff}
            display={formatWonPlain(staff)}
            minLabel="₩1.5M (Lean Solo)"
            maxLabel="₩12M (Full Crew)"
          />

          <Slider
            label="Product Gross Margin"
            value={margin}
            min={10}
            max={50}
            step={1}
            onChange={setMargin}
            display={`${margin}%`}
            minLabel="10% (Commodity)"
            maxLabel="50% (High-Margin Accessories)"
          />

          <Slider
            label="Local Market Capture"
            value={marketShare}
            min={0.1}
            max={3.0}
            step={0.1}
            onChange={setMarketShare}
            display={`${marketShare.toFixed(1)}%`}
            minLabel="0.1% of district"
            maxLabel="3.0% of district"
          />
        </Card>

        {/* Right: Metrics + Break-Even Curve */}
        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card className="p-3.5">
              <Stat
                label="Fixed Overhead"
                value={formatWonPlain(fixedCosts)}
                sub="Rent + Staff"
                size="sm"
              />
            </Card>
            <Card className="p-3.5">
              <Stat
                label="Break-Even Sales"
                value={formatWonPlain(breakEvenSales)}
                sub={`@ ${margin}% margin`}
                tone="info"
                size="sm"
              />
            </Card>
            <Card className="p-3.5">
              <Stat
                label="Daily Txn Hurdle"
                value={`${breakEvenDailyTrans} / day`}
                sub={`@ ${formatWonPlain(avgTicket)} avg`}
                size="sm"
              />
            </Card>
            <Card className="p-3.5">
              <Stat
                label="Projected Sales"
                value={formatWonPlain(projectedMonthlySales)}
                sub={`${marketShare.toFixed(1)}% share`}
                size="sm"
              />
            </Card>
            <Card tone={netProfit >= 0 ? 'pos' : 'neg'} className="p-3.5">
              <Stat
                label="Est. Monthly Net"
                value={formatWon(netProfit, false)}
                sub="After fixed costs"
                tone={netProfit >= 0 ? 'pos' : 'neg'}
                size="sm"
              />
            </Card>
            <Card className="p-3.5">
              <Stat
                label="Safety Buffer"
                value={`${safetyBufferPct >= 0 ? '+' : '−'}${Math.abs(safetyBufferPct).toFixed(1)}%`}
                sub="vs. break-even"
                tone={safetyBufferPct >= 0 ? 'pos' : 'neg'}
                size="sm"
              />
            </Card>
          </div>

          <Card as="figure" className="p-5">
            <CardHeader
              title="Break-Even Analysis Curve"
              subtitle="Revenue vs. Total Cost (Fixed + COGS)"
            />
            <div className="mt-3 h-72 sm:h-80 w-full">
              <canvas ref={breakEvenChartRef} />
            </div>
          </Card>
        </div>
      </div>
    </Section>
  );
};
