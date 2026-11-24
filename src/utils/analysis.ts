import type { CategoryData, DistrictSummary, MatchedPair, SeoulDataSet } from '../types';

export const COMPUTERS = 'Computers and Peripherals';
export const WINNER = 'Seongdong-gu';
export const LEGACY = 'Yongsan-gu';

/** Aggregates a district's categories, or returns a single category. */
export function getCategoryData(districtSummary: DistrictSummary | undefined, category: string): CategoryData | undefined {
  if (!districtSummary) return undefined;
  if (category !== 'Overall') {
    return districtSummary.categories[category];
  }

  const cats = Object.values(districtSummary.categories);
  if (cats.length === 0) return undefined;

  const qMap: Record<string, { q: string; sales: number; trans: number }> = {};
  cats.forEach((c) => {
    c.quarters.forEach((q) => {
      if (!qMap[q.q]) qMap[q.q] = { q: q.q, sales: 0, trans: 0 };
      qMap[q.q].sales += q.sales;
      qMap[q.q].trans += q.trans;
    });
  });

  const quarters = Object.values(qMap).sort((a, b) => a.q.localeCompare(b.q));
  const sum = (k: keyof Omit<CategoryData, 'quarters'>) => cats.reduce((s, c) => s + c[k], 0);

  return {
    quarters,
    total_sales: sum('total_sales'),
    total_trans: sum('total_trans'),
    male_sales: sum('male_sales'),
    female_sales: sum('female_sales'),
    age_10s: sum('age_10s'),
    age_20s: sum('age_20s'),
    age_30s: sum('age_30s'),
    age_40s: sum('age_40s'),
    age_50s: sum('age_50s'),
    age_60s: sum('age_60s'),
    t_00_06: sum('t_00_06'),
    t_06_11: sum('t_06_11'),
    t_11_14: sum('t_11_14'),
    t_14_17: sum('t_14_17'),
    t_17_21: sum('t_17_21'),
    t_21_24: sum('t_21_24'),
    mon: sum('mon'),
    tue: sum('tue'),
    wed: sum('wed'),
    thu: sum('thu'),
    fri: sum('fri'),
    sat: sum('sat'),
    sun: sum('sun'),
    weekday: sum('weekday'),
    weekend: sum('weekend'),
  };
}

export interface PairInfo {
  pilot_rank: number | null;
  district: string;
  category: string;
  h1_sales_2025: number;
  h1_sales_2026: number;
  sales_gain: number;
  sales_growth_pct: number;
  transaction_growth_pct: number;
  qualifies: boolean;
}

/** Matched-pair result for a district/category, or an aggregate across categories for "Overall". */
export function getPairInfo(data: SeoulDataSet, district: string, category: string): PairInfo | undefined {
  if (category === 'Overall') {
    const distPairs = data.matched_pairs.filter((p) => p.district === district);
    if (distPairs.length === 0) return undefined;
    const h1_2025 = distPairs.reduce((sum, p) => sum + p.h1_sales_2025, 0);
    const h1_2026 = distPairs.reduce((sum, p) => sum + p.h1_sales_2026, 0);
    const sales_gain = h1_2026 - h1_2025;
    const sales_growth_pct = h1_2025 > 0 ? (sales_gain / h1_2025) * 100 : 0;
    const anyQualifies = distPairs.some((p) => p.qualifies);
    const ranks = distPairs.filter((p) => p.pilot_rank).map((p) => p.pilot_rank as number);
    const bestRank = ranks.length > 0 ? Math.min(...ranks) : null;
    const t25 = distPairs.reduce((s, p) => s + p.trans_2025, 0);
    const t26 = distPairs.reduce((s, p) => s + p.trans_2026, 0);

    return {
      pilot_rank: bestRank,
      district,
      category: 'Overall',
      h1_sales_2025: h1_2025,
      h1_sales_2026: h1_2026,
      sales_gain,
      sales_growth_pct: +sales_growth_pct.toFixed(2),
      transaction_growth_pct: t25 > 0 ? +(((t26 - t25) / t25) * 100).toFixed(2) : 0,
      qualifies: anyQualifies || (sales_gain > 0 && district === WINNER),
    };
  }
  return data.matched_pairs.find((p) => p.district === district && p.category === category);
}

export function findPair(data: SeoulDataSet, district: string, category: string): MatchedPair | undefined {
  return data.matched_pairs.find((p) => p.district === district && p.category === category);
}

export function sumH1(c: CategoryData | undefined, year: number): number {
  if (!c) return 0;
  return c.quarters.filter((q) => q.q === `${year}1` || q.q === `${year}2`).reduce((s, q) => s + q.sales, 0);
}

/** First-half (Q1 + Q2) sales for each year in the series. */
export function h1History(c: CategoryData | undefined): { year: number; sales: number }[] {
  if (!c) return [];
  const years = Array.from(new Set(c.quarters.map((q) => +q.q.slice(0, 4)))).sort();
  return years.map((year) => ({ year, sales: sumH1(c, year) }));
}

export function quarterLabel(q: string): string {
  return `${q.slice(0, 4)} Q${q.slice(4)}`;
}

/** Citywide sales per quarter, split by category. */
export function citywideQuarterly(data: SeoulDataSet) {
  const quarters = new Set<string>();
  const byCat: Record<string, Record<string, number>> = {};
  data.categories.forEach((c) => (byCat[c] = {}));
  Object.values(data.district_summaries).forEach((d) => {
    Object.entries(d.categories).forEach(([cat, cd]) => {
      cd.quarters.forEach((q) => {
        quarters.add(q.q);
        byCat[cat][q.q] = (byCat[cat][q.q] || 0) + q.sales;
      });
    });
  });
  const qs = Array.from(quarters).sort();
  return { quarters: qs, byCat };
}

export function grandTotals(data: SeoulDataSet) {
  let sales = 0;
  let trans = 0;
  Object.values(data.district_summaries).forEach((d) =>
    Object.values(d.categories).forEach((c) => {
      sales += c.total_sales;
      trans += c.total_trans;
    })
  );
  return { sales, trans };
}

export function aggregate(pairs: MatchedPair[]) {
  const total2025 = pairs.reduce((s, p) => s + p.h1_sales_2025, 0);
  const total2026 = pairs.reduce((s, p) => s + p.h1_sales_2026, 0);
  const gain = total2026 - total2025;
  return {
    count: pairs.length,
    total2025,
    total2026,
    gain,
    growthPct: total2025 > 0 ? (gain / total2025) * 100 : 0,
    gains: pairs.filter((p) => p.sales_gain > 0).length,
    losses: pairs.filter((p) => p.sales_gain < 0).length,
  };
}

export function filterYongsan(pairs: MatchedPair[], includeComputers: boolean, includeOthers: boolean) {
  return pairs.filter((p) => {
    if (p.district === LEGACY) {
      if (p.category === COMPUTERS && !includeComputers) return false;
      if (p.category !== COMPUTERS && !includeOthers) return false;
    }
    return true;
  });
}

export const pairKey = (p: { district: string; category: string }) => `${p.district}|${p.category}`;

export interface BusynessSlot {
  id: string;
  label: string;
  sales: number;
  sharePct: number;
  isRetailOpen?: boolean;
}

export interface BusynessWindows {
  days: BusynessSlot[];
  hours: BusynessSlot[];
  peakDay: BusynessSlot;
  chillDay: BusynessSlot;
  peakHour: BusynessSlot;
  chillHour: BusynessSlot;
  dayChillDropPct: number;
}

/** Computes H1 2026 weekday & time-of-day busyness (peak rush vs. quietest open window). */
export function computeBusynessWindows(c: CategoryData | undefined): BusynessWindows | null {
  if (!c) return null;

  const rawDays = [
    { id: 'mon', label: 'Mon', sales: c.mon || 0 },
    { id: 'tue', label: 'Tue', sales: c.tue || 0 },
    { id: 'wed', label: 'Wed', sales: c.wed || 0 },
    { id: 'thu', label: 'Thu', sales: c.thu || 0 },
    { id: 'fri', label: 'Fri', sales: c.fri || 0 },
    { id: 'sat', label: 'Sat', sales: c.sat || 0 },
    { id: 'sun', label: 'Sun', sales: c.sun || 0 },
  ];
  const dayTotal = rawDays.reduce((s, d) => s + d.sales, 0) || 1;
  const days: BusynessSlot[] = rawDays.map((d) => ({
    ...d,
    sharePct: +((d.sales / dayTotal) * 100).toFixed(1),
  }));

  const rawHours = [
    { id: '00_06', label: '00–06', sales: c.t_00_06 || 0, isRetailOpen: false },
    { id: '06_11', label: '06–11', sales: c.t_06_11 || 0, isRetailOpen: true },
    { id: '11_14', label: '11–14', sales: c.t_11_14 || 0, isRetailOpen: true },
    { id: '14_17', label: '14–17', sales: c.t_14_17 || 0, isRetailOpen: true },
    { id: '17_21', label: '17–21', sales: c.t_17_21 || 0, isRetailOpen: true },
    { id: '21_24', label: '21–24', sales: c.t_21_24 || 0, isRetailOpen: false },
  ];
  const hourTotal = rawHours.reduce((s, h) => s + h.sales, 0) || 1;
  const hours: BusynessSlot[] = rawHours.map((h) => ({
    ...h,
    sharePct: +((h.sales / hourTotal) * 100).toFixed(1),
  }));

  const peakDay = days.reduce((best, d) => (d.sales > best.sales ? d : best), days[0]);
  const activeDays = days.filter((d) => d.sales > 0);
  const chillDayPool = activeDays.length > 0 ? activeDays : days;
  const chillDay = chillDayPool.reduce((low, d) => (d.sales < low.sales ? d : low), chillDayPool[0]);

  const peakHour = hours.reduce((best, h) => (h.sales > best.sales ? h : best), hours[0]);
  const openHours = hours.filter((h) => h.isRetailOpen && h.sales > 0);
  const anyActiveHours = hours.filter((h) => h.sales > 0);
  const chillHourPool = openHours.length > 0 ? openHours : anyActiveHours.length > 0 ? anyActiveHours : hours;
  const chillHour = chillHourPool.reduce((low, h) => (h.sales < low.sales ? h : low), chillHourPool[0]);

  const dayChillDropPct =
    peakDay.sales > 0 ? Math.round(((peakDay.sales - chillDay.sales) / peakDay.sales) * 100) : 0;

  return { days, hours, peakDay, chillDay, peakHour, chillHour, dayChillDropPct };
}
