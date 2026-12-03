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
  children?: React.ReactNode;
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
  children,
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
    label: 'High Risk · Estimated Operating Loss',
    tone: 'neg',
    icon: <AlertCircle className="h-4 w-4" />,
  };
  if (netProfit > 0 && safetyBufferPct >= 20) {
    verdict = {
      label: 'Promising Location Based on Current Estimates',
      tone: 'pos',
      icon: <CheckCircle2 className="h-4 w-4" />,
    };
  } else if (netProfit > 0) {
    verdict = {
      label: 'Borderline · Small Margin Above Costs',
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
            label: 'Total Sales Revenue',
            data: [],
            borderColor: p.pos,
            borderWidth: 2.3,
            pointRadius: 0,
            pointHoverRadius: 4,
          },
          {
            label: 'Total Costs (Fixed + Product Costs)',
            data: [],
            borderColor: p.neg,
            borderWidth: 2.3,
            pointRadius: 0,
            pointHoverRadius: 4,
          },
          {
            label: 'Monthly Fixed Costs (Rent + Staff)',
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
                `Monthly Store Sales: ₩${(items[0]?.parsed.x ?? 0).toFixed(1)}M`,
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
            title: 'Monthly Store Sales (₩ Million)',
            ticks: {
              callback: (val: string | number) => `₩${val}M`,
            },
          }),
          y: axis(p, {
            min: 0,
            title: 'Monthly Revenue and Costs (₩ Million)',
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
        label: `Break-Even ₩${beM.toFixed(1)}M`,
      },
      {
        value: projM,
        color: netProfit >= 0 ? palette.pos : palette.neg,
        width: 1.8,
        label: `Estimated Sales ₩${projM.toFixed(1)}M`,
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
      label: 'Reference Break-Even Scenario (₩3M / 25%)',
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
      index={3}
      chapter="Business Opportunities"
      title="Pop-up Store Profitability & Future Sales"
      lede="Select a district and product category once to estimate store profitability and view future sales predictions. All estimates depend on your chosen rent, staff costs, profit percentage, and market share."
      aside={
        <Tag tone={verdict.tone} className="px-3 py-1.5 text-sm">
          {verdict.icon}
          <span>{verdict.label}</span>
        </Tag>
      }
    >
      {/* Shared District Selector + Preset Scenarios */}
      <Card className="mb-4 p-3.5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label htmlFor="sim-district" className="font-semibold text-muted">
            Selected District:
          </label>
          <select
            id="sim-district"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 font-semibold text-ink"
          >
            {data.districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            id="sim-category"
            aria-label="Product Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 font-semibold text-ink"
          >
            {data.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((pr) => (
            <button
              key={pr.label}
              type="button"
              onClick={pr.apply}
              className="rounded-md border border-line-strong bg-surface-2 px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-surface"
            >
              {pr.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Main Split: Cost & Sales Settings (4 cols) + Profitability Results & Chart (8 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left: Controls */}
        <Card className="lg:col-span-4 p-4 sm:p-5 space-y-4">
          <div className="border-b border-line pb-2.5">
            <h3 className="text-base font-semibold text-ink">Business Cost and Sales Settings</h3>
            <p className="text-xs text-muted mt-0.5 num">
              {shortDistrict(district)} Local Market Sales: {formatWonPlain(monthlyDistrictSales)}/month
            </p>
          </div>

          <Slider
            label="Monthly Store Rent"
            value={rent}
            min={1500000}
            max={20000000}
            step={500000}
            onChange={setRent}
            display={formatWonPlain(rent)}
            minLabel="₩1.5M (Lower-Rent Location)"
            maxLabel="₩20M (Premium Store Location)"
          />

          <Slider
            label="Staff and Utility Costs"
            value={staff}
            min={1500000}
            max={12000000}
            step={500000}
            onChange={setStaff}
            display={formatWonPlain(staff)}
            minLabel="₩1.5M (Minimal Staffing)"
            maxLabel="₩12M (Full Staffing Team)"
          />

          <div title="The percentage of product sales revenue remaining after paying for the products themselves.">
            <Slider
              label="Profit Percentage on Product Sales"
              value={margin}
              min={10}
              max={50}
              step={1}
              onChange={setMargin}
              display={`${margin}%`}
              minLabel="10% (Lower-Margin Products)"
              maxLabel="50% (Higher-Profit Accessories)"
            />
            <p className="mt-1 text-[11px] text-muted leading-snug">
              Share of sales kept after paying for the products themselves.
            </p>
          </div>

          <div title="The percentage of total local market sales that the store is expected to capture.">
            <Slider
              label="Expected Share of Local Market"
              value={marketShare}
              min={0.1}
              max={3.0}
              step={0.1}
              onChange={setMarketShare}
              display={`${marketShare.toFixed(1)}%`}
              minLabel="0.1% of district sales"
              maxLabel="3.0% of district sales"
            />
            <p className="mt-1 text-[11px] text-muted leading-snug">
              Estimated share of {shortDistrict(district)} sales this pop-up captures.
            </p>
          </div>
        </Card>

        {/* Right: Metrics + Break-Even Chart */}
        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card className="p-3.5">
              <Stat
                label="Monthly Fixed Costs"
                value={formatWonPlain(fixedCosts)}
                sub="Monthly rent + staff & utilities"
                size="sm"
              />
            </Card>
            <Card
              className="p-3.5"
              title="The amount of monthly sales needed to cover the store's operating costs. At this point, the store is not making a profit or a loss."
            >
              <Stat
                label="Sales Needed to Cover Costs"
                value={formatWonPlain(breakEvenSales)}
                sub={`Break-even at ${margin}% product profit`}
                tone="info"
                size="sm"
              />
            </Card>
            <Card
              className="p-3.5"
              title="The approximate number of daily transactions needed to reach the break-even point."
            >
              <Stat
                label="Customers Needed Per Day"
                value={`${breakEvenDailyTrans} / day`}
                sub={`At ${formatWonPlain(avgTicket)} average purchase`}
                size="sm"
              />
            </Card>
            <Card className="p-3.5">
              <Stat
                label="Estimated Monthly Sales"
                value={formatWonPlain(projectedMonthlySales)}
                sub={`Assuming ${marketShare.toFixed(1)}% market share`}
                size="sm"
              />
            </Card>
            <Card
              tone={netProfit >= 0 ? 'pos' : 'neg'}
              className="p-3.5"
              title="The estimated amount remaining after product costs and fixed operating expenses are deducted from sales, based on the current assumptions."
            >
              <Stat
                label="Estimated Monthly Operating Profit"
                value={formatWon(netProfit, false)}
                sub="Depends on cost & sales settings"
                tone={netProfit >= 0 ? 'pos' : 'neg'}
                size="sm"
              />
            </Card>
            <Card
              className="p-3.5"
              title="Shows how much estimated sales exceed the minimum amount needed to cover costs."
            >
              <Stat
                label="How Far Sales Are Above Break-Even"
                value={`${safetyBufferPct >= 0 ? '+' : '−'}${Math.abs(safetyBufferPct).toFixed(1)}%`}
                sub="Safety buffer vs. break-even"
                tone={safetyBufferPct >= 0 ? 'pos' : 'neg'}
                size="sm"
              />
            </Card>
          </div>

          <Card as="figure" className="p-4 sm:p-5">
            <CardHeader
              title="Sales Revenue vs. Store Costs"
              subtitle="Where the green sales line rises above the red cost line is the break-even point."
            />
            <div className="mt-2.5 h-64 sm:h-72 w-full">
              <canvas ref={breakEvenChartRef} />
            </div>
          </Card>
        </div>
      </div>

      {children}
    </Section>
  );
};
