import React, { useEffect, useMemo, useState } from 'react';
import type { BoxPlotDataPoint } from '@sgratzl/chartjs-chart-boxplot';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  Link2,
  Search,
} from 'lucide-react';
import type { SeoulDataSet } from '../types';
import { useChart } from '../hooks/useChart';
import { annotations, axis, tooltip } from '../lib/charts';
import { alpha } from '../theme/theme';
import { Card, CardHeader, Stat, Tag } from './ui';
import { cx, formatKRW, formatNumber } from '../utils/formatters';

type OutlierMode = 'all' | 'z3' | 'iqr' | 'qualifying';
type ColGroup = 'all' | 'keys' | 'totals' | 'days' | 'time' | 'demographics';
type RowColPreset = 'core' | 'days' | 'time' | 'demographics' | 'all';

const STORAGE_EXCEL_URL_KEY = 'seoul_electronics_excel_online_url';

const ALL_QUARTERS = [
  '20211', '20212', '20213', '20214',
  '20221', '20222', '20223', '20224',
  '20231', '20232', '20233', '20234',
  '20241', '20242', '20243', '20244',
  '20251', '20252', '20253', '20254',
  '20261', '20262',
] as const;

interface ColumnSpec {
  name: string;
  group: Exclude<ColGroup, 'all'>;
  dtype: 'string' | 'int64' | 'code';
  note: string;
}

const RAW_SCHEMA: ColumnSpec[] = [
  { name: 'Year_Quarter_Code', group: 'keys', dtype: 'code', note: 'Time key (20211 = 2021 Q1 … 20262 = 2026 Q2)' },
  { name: 'District_Code', group: 'keys', dtype: 'code', note: '5-digit Seoul district ID (11110–11740)' },
  { name: 'District_Name_Korean', group: 'keys', dtype: 'string', note: 'Original Korean district label (자치구명)' },
  { name: 'Industry_Code', group: 'keys', dtype: 'code', note: 'Electronics code (CS300003, CS300031, CS300032)' },
  { name: 'Industry_Name_Korean', group: 'keys', dtype: 'string', note: 'Original Korean category label (서비스업종명)' },
  { name: 'Sales_Amount_KRW', group: 'totals', dtype: 'int64', note: 'Total estimated card spend (₩, 0 zeros/negatives)' },
  { name: 'Sales_Transaction_Count', group: 'totals', dtype: 'int64', note: 'Total estimated transaction count' },
  { name: 'Weekday_Sales_KRW', group: 'days', dtype: 'int64', note: 'Mon–Fri sales (₩)' },
  { name: 'Weekend_Sales_KRW', group: 'days', dtype: 'int64', note: 'Sat–Sun sales (₩)' },
  { name: 'Monday_Sales_KRW', group: 'days', dtype: 'int64', note: 'Monday sales (₩)' },
  { name: 'Tuesday_Sales_KRW', group: 'days', dtype: 'int64', note: 'Tuesday sales (₩)' },
  { name: 'Wednesday_Sales_KRW', group: 'days', dtype: 'int64', note: 'Wednesday sales (₩)' },
  { name: 'Thursday_Sales_KRW', group: 'days', dtype: 'int64', note: 'Thursday sales (₩)' },
  { name: 'Friday_Sales_KRW', group: 'days', dtype: 'int64', note: 'Friday sales (₩)' },
  { name: 'Saturday_Sales_KRW', group: 'days', dtype: 'int64', note: 'Saturday sales (₩)' },
  { name: 'Sunday_Sales_KRW', group: 'days', dtype: 'int64', note: 'Sunday sales (₩)' },
  { name: 'Time_00_06_Sales_KRW', group: 'time', dtype: 'int64', note: '00:00–06:00 sales (₩)' },
  { name: 'Time_06_11_Sales_KRW', group: 'time', dtype: 'int64', note: '06:00–11:00 sales (₩)' },
  { name: 'Time_11_14_Sales_KRW', group: 'time', dtype: 'int64', note: '11:00–14:00 sales (₩)' },
  { name: 'Time_14_17_Sales_KRW', group: 'time', dtype: 'int64', note: '14:00–17:00 sales (₩)' },
  { name: 'Time_17_21_Sales_KRW', group: 'time', dtype: 'int64', note: '17:00–21:00 sales (₩)' },
  { name: 'Time_21_24_Sales_KRW', group: 'time', dtype: 'int64', note: '21:00–24:00 sales (₩)' },
  { name: 'Male_Sales_KRW', group: 'demographics', dtype: 'int64', note: 'Personal male card spend (₩)' },
  { name: 'Female_Sales_KRW', group: 'demographics', dtype: 'int64', note: 'Personal female spend (sum < Total in 1,473 rows)' },
  { name: 'Age_10s_Sales_KRW', group: 'demographics', dtype: 'int64', note: 'Age 10–19 sales (₩)' },
  { name: 'Age_20s_Sales_KRW', group: 'demographics', dtype: 'int64', note: 'Age 20–29 sales (₩)' },
  { name: 'Age_30s_Sales_KRW', group: 'demographics', dtype: 'int64', note: 'Age 30–39 sales (₩)' },
  { name: 'Age_40s_Sales_KRW', group: 'demographics', dtype: 'int64', note: 'Age 40–49 sales (₩)' },
  { name: 'Age_50s_Sales_KRW', group: 'demographics', dtype: 'int64', note: 'Age 50–59 sales (₩)' },
  { name: 'Age_60_Plus_Sales_KRW', group: 'demographics', dtype: 'int64', note: 'Age 60+ sales (₩)' },
  { name: 'Weekday_Transactions', group: 'days', dtype: 'int64', note: 'Mon–Fri transaction count' },
  { name: 'Weekend_Transactions', group: 'days', dtype: 'int64', note: 'Sat–Sun transaction count' },
  { name: 'Monday_Transactions', group: 'days', dtype: 'int64', note: 'Monday transaction count' },
  { name: 'Tuesday_Transactions', group: 'days', dtype: 'int64', note: 'Tuesday transaction count' },
  { name: 'Wednesday_Transactions', group: 'days', dtype: 'int64', note: 'Wednesday transaction count' },
  { name: 'Thursday_Transactions', group: 'days', dtype: 'int64', note: 'Thursday transaction count' },
  { name: 'Friday_Transactions', group: 'days', dtype: 'int64', note: 'Friday transaction count' },
  { name: 'Saturday_Transactions', group: 'days', dtype: 'int64', note: 'Saturday transaction count' },
  { name: 'Sunday_Transactions', group: 'days', dtype: 'int64', note: 'Sunday transaction count' },
  { name: 'Time_00_06_Transactions', group: 'time', dtype: 'int64', note: '00:00–06:00 transaction count' },
  { name: 'Time_06_11_Transactions', group: 'time', dtype: 'int64', note: '06:00–11:00 transaction count' },
  { name: 'Time_11_14_Transactions', group: 'time', dtype: 'int64', note: '11:00–14:00 transaction count' },
  { name: 'Time_14_17_Transactions', group: 'time', dtype: 'int64', note: '14:00–17:00 transaction count' },
  { name: 'Time_17_21_Transactions', group: 'time', dtype: 'int64', note: '17:00–21:00 transaction count' },
  { name: 'Time_21_24_Transactions', group: 'time', dtype: 'int64', note: '21:00–24:00 transaction count' },
  { name: 'Male_Transactions', group: 'demographics', dtype: 'int64', note: 'Male shopper transaction count' },
  { name: 'Female_Transactions', group: 'demographics', dtype: 'int64', note: 'Female shopper transaction count' },
  { name: 'Age_10s_Transactions', group: 'demographics', dtype: 'int64', note: 'Age 10–19 transaction count' },
  { name: 'Age_20s_Transactions', group: 'demographics', dtype: 'int64', note: 'Age 20–29 transaction count' },
  { name: 'Age_30s_Transactions', group: 'demographics', dtype: 'int64', note: 'Age 30–39 transaction count' },
  { name: 'Age_40s_Transactions', group: 'demographics', dtype: 'int64', note: 'Age 40–49 transaction count' },
  { name: 'Age_50s_Transactions', group: 'demographics', dtype: 'int64', note: 'Age 50–59 transaction count' },
  { name: 'Age_60_Plus_Transactions', group: 'demographics', dtype: 'int64', note: 'Age 60+ transaction count' },
  { name: 'Industry_Name_English', group: 'keys', dtype: 'string', note: 'Cleaned English industry label' },
  { name: 'District_Name_English', group: 'keys', dtype: 'string', note: 'Cleaned English district label' },
];

const COL_GROUP_LABEL: Record<ColGroup, string> = {
  all: 'All (55)',
  keys: 'Keys & Labels (7)',
  totals: 'Totals (2)',
  days: 'Days & Week (18)',
  time: 'Time Slots (12)',
  demographics: 'Gender & Age (16)',
};

const ROW_PRESET_COLS: Record<Exclude<RowColPreset, 'all'>, string[]> = {
  core: [
    'Year_Quarter_Code',
    'District_Name_English',
    'Industry_Name_English',
    'Sales_Amount_KRW',
    'Sales_Transaction_Count',
    'Weekday_Sales_KRW',
    'Weekend_Sales_KRW',
  ],
  days: [
    'Year_Quarter_Code',
    'District_Name_English',
    'Industry_Name_English',
    'Monday_Sales_KRW',
    'Tuesday_Sales_KRW',
    'Wednesday_Sales_KRW',
    'Thursday_Sales_KRW',
    'Friday_Sales_KRW',
    'Saturday_Sales_KRW',
    'Sunday_Sales_KRW',
  ],
  time: [
    'Year_Quarter_Code',
    'District_Name_English',
    'Industry_Name_English',
    'Time_00_06_Sales_KRW',
    'Time_06_11_Sales_KRW',
    'Time_11_14_Sales_KRW',
    'Time_14_17_Sales_KRW',
    'Time_17_21_Sales_KRW',
    'Time_21_24_Sales_KRW',
  ],
  demographics: [
    'Year_Quarter_Code',
    'District_Name_English',
    'Industry_Name_English',
    'Male_Sales_KRW',
    'Female_Sales_KRW',
    'Age_20s_Sales_KRW',
    'Age_30s_Sales_KRW',
    'Age_40s_Sales_KRW',
    'Age_50s_Sales_KRW',
    'Age_60_Plus_Sales_KRW',
  ],
};

function parseCsvRecords(text: string): Record<string, string>[] {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const lines = clean.split(/\r?\n/);
  if (lines.length < 2) return [];
  const splitLine = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  };
  const headers = splitLine(lines[0]);
  return lines.slice(1).filter(Boolean).map((line) => {
    const vals = splitLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = vals[idx] ?? '';
    });
    return row;
  });
}

function quantileLinear(sortedVals: number[], q: number): number {
  if (!sortedVals.length) return 0;
  const pos = (sortedVals.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sortedVals[lo];
  return sortedVals[lo] + (sortedVals[hi] - sortedVals[lo]) * (pos - lo);
}

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function readSavedExcelUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(STORAGE_EXCEL_URL_KEY) ?? '';
  } catch {
    return '';
  }
}

/* ------------------------------------------------------------------ Mini Section Header */

function LabStepHeading({
  step,
  title,
  subtitle,
}: {
  step: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
      <div className="flex items-baseline gap-2.5">
        <span className="num font-mono text-xs font-semibold text-accent">{step}</span>
        <h2 className="text-lg sm:text-xl font-semibold text-ink">{title}</h2>
      </div>
      <span className="text-xs sm:text-sm text-muted">{subtitle}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ Chart.js Horizontal Boxplot Row */

interface CategoryBoxplotRowProps {
  cat: string;
  activePairs: { district: string; gainBn: number; isIqrOutlier: boolean; isZOutlier: boolean }[];
  stat: {
    n: number;
    median: number;
    loFence: number;
    hiFence: number;
  };
  zCount: number;
  iqrCount: number;
  excludedCount: number;
}

const CategoryBoxplotRow: React.FC<CategoryBoxplotRowProps> = ({
  cat,
  activePairs,
  stat,
  zCount,
  iqrCount,
  excludedCount,
}) => {
  const values = useMemo(() => activePairs.map((p) => p.gainBn), [activePairs]);

  const boxplotRef = useChart<'boxplot', BoxPlotDataPoint[], string>(
    (p) => {
      const lookupDistrict = (val: number) => {
        const hit = activePairs.find((x) => Math.abs(x.gainBn - val) < 1e-4);
        return hit ? hit.district : '';
      };

      const rawVals = values.length > 0 ? values : [0];
      const vMin = Math.min(...rawVals);
      const vMax = Math.max(...rawVals);
      const pad = Math.max(1.5, (vMax - vMin) * 0.08);
      const axisMin = Math.floor(Math.min(vMin - pad, -1));
      const axisMax = Math.ceil(Math.max(vMax + pad, 1));

      return {
        type: 'boxplot',
        data: {
          labels: [cat],
          datasets: [
            {
              label: cat,
              data: [rawVals],
              backgroundColor: alpha(p.accent, 0.25),
              lowerBackgroundColor: alpha(p.series2, 0.28),
              borderColor: p.accent,
              borderWidth: 2,
              medianColor: p.accent,
              outlierBackgroundColor: p.neg,
              outlierBorderColor: p.surface,
              outlierBorderWidth: 1.5,
              outlierRadius: 5,
              outlierHitRadius: 8,
              itemRadius: 2.5,
              itemHitRadius: 6,
              itemBackgroundColor: alpha(p.ink, 0.35),
              itemBorderColor: 'transparent',
              meanRadius: 4,
              meanBackgroundColor: p.warn,
              meanBorderColor: p.surface,
              coef: 1.5,
              quantiles: 7,
              barThickness: 30,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { top: 4, bottom: 2, right: 8 } },
          plugins: {
            legend: { display: false },
            tooltip: tooltip(p, {
              callbacks: {
                title: () => `${cat} (H1 2026 vs. 2025)`,
                label: (ctx: {
                  parsed?: {
                    min?: number;
                    q1?: number;
                    median?: number;
                    mean?: number;
                    q3?: number;
                    max?: number;
                    hoveredOutlierIndex?: number;
                    outliers?: number[];
                  };
                }) => {
                  const pr = ctx.parsed;
                  if (!pr) return '';
                  if (
                    typeof pr.hoveredOutlierIndex === 'number' &&
                    pr.hoveredOutlierIndex >= 0 &&
                    pr.outliers
                  ) {
                    const ov = pr.outliers[pr.hoveredOutlierIndex];
                    const dist = lookupDistrict(ov);
                    const s = ov >= 0 ? '+' : '−';
                    return ` Outlier · ${dist}: ${s}₩${Math.abs(ov).toFixed(2)}B`;
                  }
                  const fmt = (n?: number) =>
                    n === undefined ? '—' : `${n >= 0 ? '+' : '−'}₩${Math.abs(n).toFixed(2)}B`;
                  return [
                    ` Min: ${fmt(pr.min)}  ·  Q1: ${fmt(pr.q1)}`,
                    ` Median: ${fmt(pr.median)}  ·  Mean: ${fmt(pr.mean)}`,
                    ` Q3: ${fmt(pr.q3)}  ·  Max: ${fmt(pr.max)}`,
                  ];
                },
              },
            }),
          },
          scales: {
            x: axis(p, {
              min: axisMin,
              max: axisMax,
              ticks: {
                callback: (val: string | number) => {
                  const n = Number(val);
                  return n === 0 ? '₩0' : `${n > 0 ? '+' : '−'}₩${Math.abs(n)}B`;
                },
              },
            }),
            y: axis(p, {
              grid: false,
              ticks: { display: false },
            }),
          },
        },
        plugins: [
          annotations({
            font: p.font,
            xLines: [{ value: 0, color: p.lineStrong, dash: [4, 4], width: 1.3 }],
          }),
        ],
      };
    },
    [cat, activePairs, values]
  );

  return (
    <div className="rounded-xl border border-line bg-surface-2 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-semibold text-ink">{cat}</span>
          <span className="font-mono text-xs text-muted">
            n={activePairs.length}
            {excludedCount > 0 ? ` (${excludedCount} hidden)` : ` / ${stat.n}`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
          <span className="text-muted">
            Median: <strong className="text-ink">{stat.median >= 0 ? '+' : '−'}₩{Math.abs(stat.median).toFixed(2)}B</strong>
          </span>
          <span className="text-muted">
            1.5×IQR Fence:{' '}
            <strong className="text-ink">
              [−₩{Math.abs(stat.loFence).toFixed(2)}, +₩{stat.hiFence.toFixed(2)}]B
            </strong>
          </span>
          <span className="text-warn font-semibold">
            {zCount} |z|≥3 · {iqrCount} IQR
          </span>
        </div>
      </div>

      <div className="h-28 sm:h-32 w-full">
        <canvas ref={boxplotRef} />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ Component */

interface DataLabProps {
  data: SeoulDataSet;
}

export const DataLab: React.FC<DataLabProps> = ({ data }) => {
  // Optional OneDrive / Excel Online URL
  const [savedExcelUrl, setSavedExcelUrl] = useState<string>(readSavedExcelUrl);
  const [excelUrlInput, setExcelUrlInput] = useState<string>(readSavedExcelUrl);
  const [showLinkConfig, setShowLinkConfig] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  // Lazy-loaded full raw CSV (1,637 x 55)
  const [rawRows, setRawRows] = useState<Record<string, string>[] | null>(null);
  const [rawError, setRawError] = useState<string | null>(null);
  const rawLoading = rawRows === null && rawError === null && typeof window !== 'undefined';

  // EDA & outlier workbench
  const [outlierMode, setOutlierMode] = useState<OutlierMode>('all');
  const [edaCategoryFilter, setEdaCategoryFilter] = useState<string>('All');
  const [showOutlierTable, setShowOutlierTable] = useState(false);

  // Schema explorer
  const [colGroup, setColGroup] = useState<ColGroup>('all');
  const [colSearch, setColSearch] = useState('');
  const [showSchemaList, setShowSchemaList] = useState(true);

  // Raw row explorer
  const [rowDistrict, setRowDistrict] = useState<string>('All');
  const [rowCategory, setRowCategory] = useState<string>('All');
  const [rowQuarter, setRowQuarter] = useState<string>('All');
  const [rowSearch, setRowSearch] = useState<string>('');
  const [rowPreset, setRowPreset] = useState<RowColPreset>('core');
  const [rowPage, setRowPage] = useState<number>(1);
  const PAGE_SIZE = 15;

  useEffect(() => {
    if (rawRows !== null || rawError !== null) return;
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    let cancelled = false;
    fetch('/data/electronics_data_corrected.csv')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((txt) => {
        if (cancelled) return;
        setRawRows(parseCsvRecords(txt));
      })
      .catch((err) => {
        if (cancelled) return;
        setRawError(err instanceof Error ? err.message : 'Unable to load CSV');
      });
    return () => {
      cancelled = true;
    };
  }, [rawRows, rawError]);

  /* ---------------- Paired Outlier Statistics (74 pairs from seoulData) ---------------- */
  const enrichedPairs = useMemo(() => {
    const byCat = new Map<string, number[]>();
    data.matched_pairs.forEach((p) => {
      const list = byCat.get(p.category) ?? [];
      list.push(p.sales_gain / 1e9);
      byCat.set(p.category, list);
    });

    const catStats = new Map<
      string,
      {
        n: number;
        mean: number;
        sd: number;
        min: number;
        max: number;
        q1: number;
        median: number;
        q3: number;
        iqr: number;
        loFence: number;
        hiFence: number;
      }
    >();

    byCat.forEach((vals, cat) => {
      const sorted = [...vals].sort((a, b) => a - b);
      const n = vals.length;
      const mean = vals.reduce((a, b) => a + b, 0) / n;
      const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1);
      const sd = Math.sqrt(variance);
      const q1 = quantileLinear(sorted, 0.25);
      const median = quantileLinear(sorted, 0.5);
      const q3 = quantileLinear(sorted, 0.75);
      const iqr = q3 - q1;
      catStats.set(cat, {
        n,
        mean,
        sd,
        min: sorted[0],
        max: sorted[sorted.length - 1],
        q1,
        median,
        q3,
        iqr,
        loFence: q1 - 1.5 * iqr,
        hiFence: q3 + 1.5 * iqr,
      });
    });

    const pairsWithFlags = data.matched_pairs.map((p) => {
      const gainBn = p.sales_gain / 1e9;
      const st = catStats.get(p.category)!;
      const zScore = st.sd > 0 ? (gainBn - st.mean) / st.sd : 0;
      const isZOutlier = Math.abs(zScore) >= 3;
      const isIqrOutlier = gainBn < st.loFence || gainBn > st.hiFence;
      return { ...p, gainBn, zScore, isZOutlier, isIqrOutlier };
    });

    return { catStats, pairsWithFlags };
  }, [data.matched_pairs]);

  const edaView = useMemo(() => {
    const base =
      edaCategoryFilter === 'All'
        ? enrichedPairs.pairsWithFlags
        : enrichedPairs.pairsWithFlags.filter((p) => p.category === edaCategoryFilter);

    const active = base.filter((p) => {
      if (outlierMode === 'z3') return !p.isZOutlier;
      if (outlierMode === 'iqr') return !p.isIqrOutlier;
      if (outlierMode === 'qualifying') return p.qualifies;
      return true;
    });

    const removed = base.filter((p) => !active.includes(p));
    const vals = active.map((p) => p.gainBn);
    const sorted = [...vals].sort((a, b) => a - b);
    const n = active.length;
    const netBn = vals.reduce((a, b) => a + b, 0);
    const meanBn = n ? netBn / n : 0;
    const medianBn = quantileLinear(sorted, 0.5);
    const iqrBn = quantileLinear(sorted, 0.75) - quantileLinear(sorted, 0.25);
    const gains = active.filter((p) => p.gainBn > 0).length;
    const declines = active.filter((p) => p.gainBn <= 0).length;

    return { active, removed, n, netBn, meanBn, medianBn, iqrBn, gains, declines };
  }, [enrichedPairs, edaCategoryFilter, outlierMode]);

  /* ---------------- Schema Explorer ---------------- */
  const filteredSchema = useMemo(() => {
    const q = colSearch.trim().toLowerCase();
    return RAW_SCHEMA.filter((col) => {
      if (colGroup !== 'all' && col.group !== colGroup) return false;
      if (q && !col.name.toLowerCase().includes(q) && !col.note.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [colGroup, colSearch]);

  /* ---------------- Raw Rows Explorer ---------------- */
  const fallbackRows = useMemo<Record<string, string>[]>(() => {
    const out: Record<string, string>[] = [];
    Object.values(data.district_summaries).forEach((dist) => {
      Object.entries(dist.categories).forEach(([catName, catObj]) => {
        catObj.quarters.forEach((qr) => {
          out.push({
            Year_Quarter_Code: qr.q,
            District_Code: dist.code,
            District_Name_English: dist.district,
            Industry_Name_English: catName,
            Sales_Amount_KRW: String(Math.round(qr.sales)),
            Sales_Transaction_Count: String(qr.trans),
            Weekday_Sales_KRW: String(Math.round(catObj.weekday ?? 0)),
            Weekend_Sales_KRW: String(Math.round(catObj.weekend ?? 0)),
          });
        });
      });
    });
    return out;
  }, [data.district_summaries]);

  const activeSourceRows = rawRows ?? fallbackRows;

  const filteredRawRows = useMemo(() => {
    const q = rowSearch.trim().toLowerCase();
    return activeSourceRows.filter((r) => {
      if (rowDistrict !== 'All' && r.District_Name_English !== rowDistrict) return false;
      if (rowCategory !== 'All' && r.Industry_Name_English !== rowCategory) return false;
      if (rowQuarter !== 'All' && r.Year_Quarter_Code !== rowQuarter) return false;
      if (q) {
        const hay = `${r.Year_Quarter_Code} ${r.District_Name_English} ${r.District_Name_Korean ?? ''} ${r.Industry_Name_English}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeSourceRows, rowDistrict, rowCategory, rowQuarter, rowSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredRawRows.length / PAGE_SIZE));
  const safePage = Math.min(rowPage, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRawRows.slice(start, start + PAGE_SIZE);
  }, [filteredRawRows, safePage]);

  const visibleRowColumns = useMemo(() => {
    if (rowPreset === 'all') {
      return rawRows ? Object.keys(rawRows[0] ?? {}) : ROW_PRESET_COLS.core;
    }
    return ROW_PRESET_COLS[rowPreset];
  }, [rowPreset, rawRows]);

  const handleExportFilteredCsv = () => {
    if (!filteredRawRows.length) return;
    const cols = Object.keys(filteredRawRows[0]);
    const csvLines = [
      cols.join(','),
      ...filteredRawRows.map((row) =>
        cols
          .map((c) => {
            const v = row[c] ?? '';
            return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
          })
          .join(',')
      ),
    ];
    downloadBlob('seoul_electronics_filtered.csv', csvLines.join('\n'), 'text/csv;charset=utf-8;');
  };

  const handleSaveExcelUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = excelUrlInput.trim();
    setSavedExcelUrl(cleaned);
    try {
      if (cleaned) window.localStorage.setItem(STORAGE_EXCEL_URL_KEY, cleaned);
      else window.localStorage.removeItem(STORAGE_EXCEL_URL_KEY);
    } catch {
      // ignore storage errors
    }
    setShowLinkConfig(false);
  };

  const handleCopyLocalPath = async () => {
    const path = 'C:\\Users\\shawk\\OneDrive\\Desktop\\Data_Analysis\\Seoul_Electronics_Dataset.xlsx';
    try {
      await navigator.clipboard.writeText(path);
      setCopiedPath(true);
      window.setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      id="data-lab"
      className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12 py-8 sm:py-10 pb-20 space-y-10 sm:space-y-12"
    >
      {/* ================= DATASET HEADER & EXCEL REDIRECT ================= */}
      <Card className="p-5 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-tight">
              Seoul Open Data Plaza — Estimated Sales by District (OA-22176)
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-muted">
              <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-ink">electronics_data_corrected.csv</code>
              <span className="mx-2">·</span>
              <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-ink">Seoul_Electronics_Dataset.xlsx</code>
              <span className="mx-2">·</span>
              Downloaded 2026/10/02
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={savedExcelUrl || '/data/Seoul_Electronics_Dataset.xlsx'}
              target={savedExcelUrl ? '_blank' : undefined}
              rel={savedExcelUrl ? 'noopener noreferrer' : undefined}
              download={savedExcelUrl ? undefined : 'Seoul_Electronics_Dataset.xlsx'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-card transition-opacity hover:opacity-90"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{savedExcelUrl ? 'Open Excel Online' : 'Open / Download Excel (.xlsx)'}</span>
              {savedExcelUrl && <ExternalLink className="h-3.5 w-3.5" />}
            </a>

            <button
              type="button"
              onClick={handleExportFilteredCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-xs sm:text-sm font-medium text-ink hover:bg-surface-2"
            >
              <Download className="h-4 w-4 text-accent" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLinkConfig((v) => !v)}
              className={cx(
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                savedExcelUrl
                  ? 'border-accent/50 bg-accent-soft text-accent'
                  : 'border-line bg-surface-2 text-body hover:text-ink'
              )}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>{savedExcelUrl ? 'OneDrive Linked' : 'Link Excel Online'}</span>
            </button>
          </div>
        </div>

        {showLinkConfig && (
          <form
            onSubmit={handleSaveExcelUrl}
            className="mt-4 rounded-xl border border-line-strong bg-surface-2 p-4 flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <input
              type="url"
              value={excelUrlInput}
              onChange={(e) => setExcelUrlInput(e.target.value)}
              placeholder="Paste OneDrive share link for Seoul_Electronics_Dataset.xlsx..."
              className="min-w-[240px] flex-1 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
            />
            <button type="submit" className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white">
              Save Link
            </button>
            <button
              type="button"
              onClick={handleCopyLocalPath}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-2"
            >
              {copiedPath ? <Check className="h-3 w-3 text-pos" /> : <Copy className="h-3 w-3" />}
              <span>{copiedPath ? 'Copied' : 'Copy OneDrive path'}</span>
            </button>
          </form>
        )}

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 border-t border-line pt-4">
          <Stat size="sm" label="Dimensions" value="1,637 × 55" sub="rows × columns" tone="accent" />
          <Stat size="sm" label="Expected Grid" value="1,650 cells" sub="25 × 3 × 22 quarters" />
          <Stat size="sm" label="Missing Cells" value="13 (0.79%)" sub="Kept NA, never 0" tone="warn" />
          <Stat size="sm" label="Nulls / Dupes" value="0 / 0" sub="Clean schema keys" tone="pos" />
          <Stat size="sm" label="Matched Pairs" value="74 / 75" sub="11 qualifying pilots" />
        </div>
      </Card>

      {/* ================= STEP 1 · CLEANING PIPELINE ================= */}
      <section>
        <LabStepHeading
          step="01"
          title="Cleaning & Data Checks"
          subtitle="Core validation rules applied to OA-22176"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-5 sm:p-6 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-muted">
                Electronics Scope
              </span>
              <Tag tone="accent">3 Categories</Tag>
            </div>
            <div className="num text-2xl sm:text-[1.65rem] font-bold tracking-tight text-ink">
              1,637 Rows
            </div>
            <p className="text-xs text-body leading-relaxed">
              Computers, Appliances &amp; Mobile across 25 districts × 22 quarters.
            </p>
          </Card>

          <Card className="p-5 sm:p-6 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-muted">
                Schema Integrity
              </span>
              <Tag tone="pos">Verified</Tag>
            </div>
            <div className="num text-2xl sm:text-[1.65rem] font-bold tracking-tight text-pos">
              0 Missing / 0 Dupes
            </div>
            <p className="text-xs text-body leading-relaxed">
              0 empty cells, 0 duplicate composite keys, and 0 zero/negative sales.
            </p>
          </Card>

          <Card className="p-5 sm:p-6 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-muted">
                Grid Gaps
              </span>
              <Tag tone="warn">Missing ≠ Zero</Tag>
            </div>
            <div className="num text-2xl sm:text-[1.65rem] font-bold tracking-tight text-warn">
              13 N/A
            </div>
            <p className="text-xs text-body leading-relaxed">
              Geumcheon (−11) &amp; Seodaemun (−2) in Computers excluded rather than zeroed.
            </p>
          </Card>

          <Card className="p-5 sm:p-6 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-muted">
                Demographic Split
              </span>
              <Tag tone="info">B2B Gap</Tag>
            </div>
            <div className="num text-2xl sm:text-[1.65rem] font-bold tracking-tight text-ink">
              1,473 Rows
            </div>
            <p className="text-xs text-body leading-relaxed">
              Male + Female &lt; Total Sales due to corporate &amp; unattributed card spend.
            </p>
          </Card>
        </div>
      </section>

      {/* ================= STEP 2 · EDA & OUTLIER SENSITIVITY ================= */}
      <section>
        <LabStepHeading
          step="02"
          title="EDA & Outlier Rules"
          subtitle="Toggle outlier rules on the 74 matched H1 pairs (2026 vs. 2025)"
        />

        <Card className="p-5 sm:p-7 space-y-6">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All 74 Pairs' },
                  { id: 'z3', label: 'Drop |z| ≥ 3 (73)' },
                  { id: 'iqr', label: 'Drop 1.5×IQR (58)' },
                  { id: 'qualifying', label: 'Pilots Only (11)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setOutlierMode(m.id)}
                  className={cx(
                    'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                    outlierMode === m.id
                      ? 'border-accent bg-accent-soft text-accent font-semibold'
                      : 'border-line bg-surface-2 text-body hover:text-ink'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-muted" />
              {['All', ...data.categories].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setEdaCategoryFilter(cat)}
                  className={cx(
                    'rounded-md border px-2.5 py-1 text-xs transition-colors',
                    edaCategoryFilter === cat
                      ? 'border-accent bg-accent-soft text-accent font-semibold'
                      : 'border-line bg-surface text-body hover:bg-surface-2'
                  )}
                >
                  {cat === 'Computers and Peripherals'
                    ? 'Computers'
                    : cat === 'Home Appliances'
                      ? 'Appliances'
                      : cat === 'Mobile Phones'
                        ? 'Mobile'
                        : 'All Categories'}
                </button>
              ))}
            </div>
          </div>

          {/* Live Recomputed KPI Strip */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6 rounded-xl border border-line bg-surface-2 p-4">
            <Stat size="sm" label="Active Pairs" value={`${edaView.n}`} sub={`${edaView.removed.length} excluded`} />
            <Stat
              size="sm"
              label="Net H1 Change"
              value={`${edaView.netBn >= 0 ? '+' : ''}₩${edaView.netBn.toFixed(2)}B`}
              tone={edaView.netBn >= 0 ? 'pos' : 'neg'}
            />
            <Stat
              size="sm"
              label="Mean Gain"
              value={`${edaView.meanBn >= 0 ? '+' : ''}₩${edaView.meanBn.toFixed(2)}B`}
            />
            <Stat
              size="sm"
              label="Median Gain"
              value={`${edaView.medianBn >= 0 ? '+' : ''}₩${edaView.medianBn.toFixed(2)}B`}
              tone="accent"
            />
            <Stat size="sm" label="IQR Spread" value={`₩${edaView.iqrBn.toFixed(2)}B`} />
            <Stat
              size="sm"
              label="Gains / Drops"
              value={`${edaView.gains} / ${edaView.declines}`}
              sub={`${edaView.n ? Math.round((edaView.gains / edaView.n) * 100) : 0}% gained`}
            />
          </div>

          {/* Chart.js Horizontal Boxplots per Category (3 Full-Width Rows) */}
          <div className="grid grid-cols-1 gap-4">
            {data.categories.map((cat) => {
              const st = enrichedPairs.catStats.get(cat);
              if (!st) return null;
              const catAll = enrichedPairs.pairsWithFlags.filter((p) => p.category === cat);
              const catActive = catAll.filter((p) => {
                if (outlierMode === 'z3') return !p.isZOutlier;
                if (outlierMode === 'iqr') return !p.isIqrOutlier;
                if (outlierMode === 'qualifying') return p.qualifies;
                return true;
              });
              const zCount = catAll.filter((p) => p.isZOutlier).length;
              const iqrCount = catAll.filter((p) => p.isIqrOutlier).length;

              return (
                <CategoryBoxplotRow
                  key={cat}
                  cat={cat}
                  activePairs={catActive}
                  stat={st}
                  zCount={zCount}
                  iqrCount={iqrCount}
                  excludedCount={catAll.length - catActive.length}
                />
              );
            })}
          </div>

          {/* Expandable Outlier List */}
          <div>
            <button
              type="button"
              onClick={() => setShowOutlierTable((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
            >
              {showOutlierTable ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              <span>
                {showOutlierTable ? 'Hide' : 'Show'} flagged outlier list ({enrichedPairs.pairsWithFlags.filter((p) => p.isIqrOutlier || p.isZOutlier || p.sales_growth_pct > 500).length} pairs)
              </span>
            </button>

            {showOutlierTable && (
              <div className="mt-3 overflow-x-auto rounded-lg border border-line">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-3 py-2">District · Category</th>
                      <th className="px-3 py-2 text-right">H1 Gain (₩B)</th>
                      <th className="px-3 py-2 text-right">Cat Z-Score</th>
                      <th className="px-3 py-2">Flag Rule</th>
                      <th className="px-3 py-2">View Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {enrichedPairs.pairsWithFlags
                      .filter((p) => p.isIqrOutlier || p.isZOutlier || p.sales_growth_pct > 500)
                      .sort((a, b) => Math.abs(b.gainBn) - Math.abs(a.gainBn))
                      .map((p) => {
                        const isExcluded = edaView.removed.some(
                          (r) => r.district === p.district && r.category === p.category
                        );
                        return (
                          <tr key={`${p.district}-${p.category}`} className={cx(isExcluded ? 'bg-neg/6 opacity-80' : 'bg-surface')}>
                            <td className="px-3 py-2 font-medium text-ink whitespace-nowrap">
                              {p.district} · <span className="text-muted">{p.category}</span>
                            </td>
                            <td className={cx('px-3 py-2 text-right font-mono font-semibold', p.gainBn >= 0 ? 'text-pos' : 'text-neg')}>
                              {p.gainBn >= 0 ? '+' : ''}₩{p.gainBn.toFixed(2)}B
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-ink">
                              {p.zScore >= 0 ? '+' : ''}{p.zScore.toFixed(2)}σ
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex flex-wrap gap-1">
                                {p.isZOutlier && <Tag tone="neg">|z| ≥ 3</Tag>}
                                {p.isIqrOutlier && <Tag tone="warn">1.5×IQR</Tag>}
                                {p.sales_growth_pct > 500 && <Tag tone="info">Base-effect %</Tag>}
                              </div>
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] font-semibold">
                              <span className={isExcluded ? 'text-neg' : 'text-pos'}>
                                {isExcluded ? 'EXCLUDED' : 'INCLUDED'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>
      </section>

      {/* ================= STEP 3 · COLUMN EXPLORER (55 COLUMNS) ================= */}
      <section>
        <LabStepHeading
          step="03"
          title="Column Explorer (55 Columns)"
          subtitle="Schema anatomy across keys, totals, day/time windows & demographics"
        />

        <Card className="p-5 sm:p-7 space-y-5">
          {/* Visual Proportional Anatomy Bar (SVG) */}
          <div className="rounded-xl border border-line bg-surface-2 p-4">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-ink">Schema Anatomy (55 Total Columns)</span>
              <span className="font-mono text-muted">1,637 rows · 100% populated</span>
            </div>
            <svg viewBox="0 0 550 28" className="w-full h-7" aria-hidden="true">
              <rect x="0" y="4" width="68" height="20" rx="4" className="fill-accent" />
              <text x="34" y="17" textAnchor="middle" className="fill-white text-[9px] font-bold">Keys (7)</text>
              <rect x="72" y="4" width="24" height="20" rx="4" className="fill-pos" />
              <text x="84" y="17" textAnchor="middle" className="fill-white text-[9px] font-bold">2</text>
              <rect x="100" y="4" width="174" height="20" rx="4" className="fill-series-2" />
              <text x="187" y="17" textAnchor="middle" className="fill-white text-[9px] font-bold">Day of Week & Weekend (18)</text>
              <rect x="278" y="4" width="114" height="20" rx="4" className="fill-warn" />
              <text x="335" y="17" textAnchor="middle" className="fill-white text-[9px] font-bold">Time Slots (12)</text>
              <rect x="396" y="4" width="154" height="20" rx="4" className="fill-ink/75" />
              <text x="473" y="17" textAnchor="middle" className="fill-white text-[9px] font-bold">Gender & Age (16)</text>
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(COL_GROUP_LABEL) as ColGroup[]).map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => {
                    setColGroup(grp);
                    setShowSchemaList(true);
                  }}
                  className={cx(
                    'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                    colGroup === grp
                      ? 'border-accent bg-accent-soft text-accent font-semibold'
                      : 'border-line bg-surface-2 text-body hover:text-ink'
                  )}
                >
                  {COL_GROUP_LABEL[grp]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative min-w-[200px]">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
                <input
                  type="text"
                  value={colSearch}
                  onChange={(e) => {
                    setColSearch(e.target.value);
                    setShowSchemaList(true);
                  }}
                  placeholder="Filter column names..."
                  className="w-full rounded-lg border border-line-strong bg-surface pl-8 pr-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowSchemaList((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-ink"
              >
                {showSchemaList ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                <span>{showSchemaList ? 'Compact' : 'Expand'}</span>
              </button>
            </div>
          </div>

          {showSchemaList && (
            <div className="max-h-[340px] overflow-y-auto rounded-lg border border-line">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-surface-2 text-[11px] uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-2 w-10">#</th>
                    <th className="px-3 py-2">Column Name</th>
                    <th className="px-3 py-2">Group</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredSchema.map((col) => {
                    const idx = RAW_SCHEMA.indexOf(col) + 1;
                    return (
                      <tr key={col.name} className="hover:bg-surface-2/60">
                        <td className="px-3 py-2 font-mono text-muted">{idx}</td>
                        <td className="px-3 py-2 font-mono font-semibold text-ink whitespace-nowrap">{col.name}</td>
                        <td className="px-3 py-2"><Tag tone="neutral">{col.group}</Tag></td>
                        <td className="px-3 py-2 font-mono text-muted">{col.dtype}</td>
                        <td className="px-3 py-2 text-body">{col.note}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>

      {/* ================= STEP 4 · ANALYTICAL SCOPE & RAW ROWS ================= */}
      <section>
        <LabStepHeading
          step="04"
          title="Analytical Scope & Raw Row Explorer"
          subtitle="How 1,637 quarterly records narrow down to our #1 pilot decision — plus live row inspection"
        />

        <div className="space-y-5">
          {/* Visual Analytical Scope Funnel Diagram */}
          <Card className="p-5 sm:p-7">
            <CardHeader
              title="Analytical Funnel: From Raw Extract to Pop-Up Decision"
              subtitle="Visual summary of filtering rules applied across SQL, Python notebook, and this dashboard"
            />
            <div className="mt-4 overflow-x-auto">
              <svg viewBox="0 0 880 108" className="w-full min-w-[660px] h-28" aria-label="Analytical scope funnel">
                {/* Node 1 */}
                <rect x="4" y="14" width="150" height="78" rx="10" className="fill-surface-2 stroke-line-strong" strokeWidth="1.2" />
                <text x="79" y="34" textAnchor="middle" className="fill-muted text-[10px] font-mono">1. RAW EXTRACT</text>
                <text x="79" y="55" textAnchor="middle" className="fill-ink text-[15px] font-bold font-mono">1,637 rows</text>
                <text x="79" y="73" textAnchor="middle" className="fill-muted text-[10px]">25 dist × 3 cat × 22 qtr</text>

                <polygon points="162,48 174,53 162,58" className="fill-accent" />

                {/* Node 2 */}
                <rect x="182" y="14" width="150" height="78" rx="10" className="fill-surface-2 stroke-line-strong" strokeWidth="1.2" />
                <text x="257" y="34" textAnchor="middle" className="fill-muted text-[10px] font-mono">2. H1 PAIR WINDOW</text>
                <text x="257" y="55" textAnchor="middle" className="fill-ink text-[15px] font-bold font-mono">74 matched</text>
                <text x="257" y="73" textAnchor="middle" className="fill-warn text-[10px]">−1 Geumcheon NA</text>

                <polygon points="340,48 352,53 340,58" className="fill-accent" />

                {/* Node 3 */}
                <rect x="360" y="14" width="160" height="78" rx="10" className="fill-surface-2 stroke-line-strong" strokeWidth="1.2" />
                <text x="440" y="34" textAnchor="middle" className="fill-muted text-[10px] font-mono">3. CONSISTENCY RULE</text>
                <text x="440" y="55" textAnchor="middle" className="fill-ink text-[15px] font-bold font-mono">11 qualifying</text>
                <text x="440" y="73" textAnchor="middle" className="fill-muted text-[10px]">Q1 &gt; 0, Q2 &gt; 0, Tx &gt; 0</text>

                <polygon points="528,48 540,53 528,58" className="fill-accent" />

                {/* Node 4 */}
                <rect x="548" y="14" width="150" height="78" rx="10" className="fill-surface-2 stroke-line-strong" strokeWidth="1.2" />
                <text x="623" y="34" textAnchor="middle" className="fill-muted text-[10px] font-mono">4. SENSITIVITY</text>
                <text x="623" y="55" textAnchor="middle" className="fill-ink text-[15px] font-bold font-mono">Yongsan Flag</text>
                <text x="623" y="73" textAnchor="middle" className="fill-neg text-[10px]">z = −3.72σ (City Drag)</text>

                <polygon points="706,48 718,53 706,58" className="fill-accent" />

                {/* Node 5 */}
                <rect x="726" y="14" width="150" height="78" rx="10" className="fill-accent-soft stroke-accent" strokeWidth="1.5" />
                <text x="801" y="34" textAnchor="middle" className="fill-accent text-[10px] font-bold font-mono">5. PILOT TARGET</text>
                <text x="801" y="55" textAnchor="middle" className="fill-ink text-[14px] font-bold">Seongdong #1</text>
                <text x="801" y="73" textAnchor="middle" className="fill-accent text-[10px] font-mono">+₩26.13B · +45.0%</text>
              </svg>
            </div>
          </Card>

          {/* Compact Raw Row Explorer */}
          <Card className="p-5 sm:p-7">
            <CardHeader
              title="Browse Raw Quarterly Records (1,637 Rows)"
              subtitle={
                rawLoading
                  ? 'Loading full 55-column CSV...'
                  : rawError
                    ? `Fallback snapshot (${rawError})`
                    : rawRows
                      ? `${formatNumber(rawRows.length)} rows × 55 columns loaded from electronics_data_corrected.csv`
                      : `Previewing ${formatNumber(activeSourceRows.length)} records`
              }
              right={
                <span className="font-mono text-xs text-accent font-semibold">
                  {formatNumber(filteredRawRows.length)} matching rows
                </span>
              }
            />

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
                <input
                  type="text"
                  value={rowSearch}
                  onChange={(e) => {
                    setRowSearch(e.target.value);
                    setRowPage(1);
                  }}
                  placeholder="Search district, quarter, category..."
                  className="w-full rounded-lg border border-line-strong bg-surface pl-8 pr-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter by Category"
                value={rowCategory}
                onChange={(e) => {
                  setRowCategory(e.target.value);
                  setRowPage(1);
                }}
                className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs text-ink"
              >
                <option value="All">All Categories</option>
                {data.categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                aria-label="Filter by District"
                value={rowDistrict}
                onChange={(e) => {
                  setRowDistrict(e.target.value);
                  setRowPage(1);
                }}
                className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs text-ink"
              >
                <option value="All">All 25 Districts</option>
                {[...data.districts].sort().map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                aria-label="Filter by Quarter"
                value={rowQuarter}
                onChange={(e) => {
                  setRowQuarter(e.target.value);
                  setRowPage(1);
                }}
                className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs text-ink font-mono"
              >
                <option value="All">All 22 Quarters</option>
                {ALL_QUARTERS.map((q) => (
                  <option key={q} value={q}>{q} ({q.slice(0, 4)} Q{q.slice(4)})</option>
                ))}
              </select>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Database className="h-3.5 w-3.5 text-muted" />
                {(
                  [
                    { id: 'core', label: 'Core Totals' },
                    { id: 'days', label: 'Days of Week' },
                    { id: 'time', label: 'Time Windows' },
                    { id: 'demographics', label: 'Gender & Age' },
                    { id: 'all', label: 'All 55 Cols' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setRowPreset(p.id)}
                    className={cx(
                      'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                      rowPreset === p.id
                        ? 'border-accent bg-accent-soft text-accent font-semibold'
                        : 'border-line bg-surface-2 text-body hover:text-ink'
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setRowPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-line px-2 py-1 disabled:opacity-40 hover:bg-surface-2"
                >
                  Prev
                </button>
                <span className="font-mono text-[11px] text-muted">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setRowPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded border border-line px-2 py-1 disabled:opacity-40 hover:bg-surface-2"
                >
                  Next
                </button>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-2 text-[11px] text-muted">
                  <tr>
                    {visibleRowColumns.map((col) => (
                      <th key={col} className="px-3 py-2 font-mono whitespace-nowrap border-b border-line">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {pagedRows.map((row, rIdx) => (
                    <tr
                      key={`${row.Year_Quarter_Code}-${row.District_Name_English}-${row.Industry_Name_English}-${rIdx}`}
                      className="hover:bg-surface-2/50"
                    >
                      {visibleRowColumns.map((col) => {
                        const rawVal = row[col] ?? '';
                        const isMoney = col.endsWith('_KRW');
                        const isCount = col.endsWith('_Count') || col.endsWith('_Transactions');
                        let formatted = rawVal;
                        if (isMoney && rawVal !== '') formatted = formatKRW(Number(rawVal));
                        else if (isCount && rawVal !== '') formatted = formatNumber(Number(rawVal));
                        return (
                          <td
                            key={col}
                            className={cx(
                              'px-3 py-1.5 whitespace-nowrap',
                              isMoney || isCount ? 'font-mono text-right text-ink' : 'text-body'
                            )}
                            title={rawVal}
                          >
                            {formatted}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
};
