export interface QuarterRecord {
    q: string;
    sales: number;
    trans: number;
}

export interface CategoryData {
    quarters: QuarterRecord[];
    total_sales: number;
    total_trans: number;
    male_sales: number;
    female_sales: number;
    age_10s: number;
    age_20s: number;
    age_30s: number;
    age_40s: number;
    age_50s: number;
    age_60s: number;
    t_00_06: number;
    t_06_11: number;
    t_11_14: number;
    t_14_17: number;
    t_17_21: number;
    t_21_24: number;
    mon: number;
    tue: number;
    wed: number;
    thu: number;
    fri: number;
    sat: number;
    sun: number;
    weekday: number;
    weekend: number;
}

export interface DistrictSummary {
    district: string;
    code: string;
    categories: Record<string, CategoryData>;
}

export interface MatchedPair {
    pilot_rank: number | null;
    district: string;
    category: string;
    h1_sales_2025: number;
    h1_sales_2026: number;
    sales_gain: number;
    sales_growth_pct: number;
    transaction_growth_pct: number;
    qualifies: boolean;
    q1_gain: number;
    q2_gain: number;
    trans_2025: number;
    trans_2026: number;
    avg_sale_2025: number;
    avg_sale_2026: number;
    volume_effect: number;
    ticket_effect: number;
    district_code: string;
    industry_code: string;
}

export interface SeoulDataSet {
    districts: string[];
    categories: string[];
    district_summaries: Record<string, DistrictSummary>;
    matched_pairs: MatchedPair[];
}

export type TabType = 'overview' | 'explorer' | 'matched' | 'simulator' | 'glossary';
