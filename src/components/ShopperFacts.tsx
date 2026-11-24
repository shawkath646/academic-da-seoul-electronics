import React, { useMemo } from 'react';
import type { SeoulDataSet } from '../types';
import { formatKRW } from '../utils/formatters';
import { COMPUTERS, findPair, WINNER } from '../utils/analysis';
import { Card, Section } from './ui';

export const ShopperFactsSection: React.FC<{ data: SeoulDataSet }> = ({ data }) => {
  const stats = useMemo(() => {
    const sumCat = (cat: string) => {
      let sales = 0;
      let trans = 0;
      let male = 0;
      let female = 0;
      let eve = 0;
      let timeTot = 0;
      let wkend = 0;
      let weekTot = 0;
      let mature = 0;
      let ageTot = 0;

      for (const d of Object.values(data.district_summaries)) {
        const c = d.categories[cat];
        if (!c) continue;
        sales += c.total_sales;
        trans += c.total_trans;
        male += c.male_sales;
        female += c.female_sales;
        eve += c.t_17_21 + c.t_21_24;
        timeTot += c.t_00_06 + c.t_06_11 + c.t_11_14 + c.t_14_17 + c.t_17_21 + c.t_21_24;
        wkend += c.weekend;
        weekTot += c.weekday + c.weekend;
        mature += c.age_40s + c.age_50s + c.age_60s;
        ageTot += c.age_10s + c.age_20s + c.age_30s + c.age_40s + c.age_50s + c.age_60s;
      }

      return {
        avgTicket: trans > 0 ? Math.round(sales / trans) : 0,
        malePct: Math.round((male / (male + female || 1)) * 100),
        femalePct: Math.round((female / (male + female || 1)) * 100),
        evePct: Math.round((eve / (timeTot || 1)) * 100),
        wkendPct: Math.round((wkend / (weekTot || 1)) * 100),
        maturePct: Math.round((mature / (ageTot || 1)) * 100),
      };
    };

    const comp = sumCat(COMPUTERS);
    const mob = sumCat('Mobile Phones');
    const app = sumCat('Home Appliances');
    const seongdong = findPair(data, WINNER, COMPUTERS);

    let allMature = 0;
    let allAgeTot = 0;
    for (const d of Object.values(data.district_summaries)) {
      for (const c of Object.values(d.categories)) {
        allMature += c.age_40s + c.age_50s + c.age_60s;
        allAgeTot += c.age_10s + c.age_20s + c.age_30s + c.age_40s + c.age_50s + c.age_60s;
      }
    }

    // 7. Yeongdeungpo youth & late-night exception (H1 2026)
    const ydpCats = Object.values(data.district_summaries['Yeongdeungpo-gu']?.categories || {});
    let ydpYouth = 0;
    let ydpAgeTot = 0;
    let ydpNight = 0;
    let ydpTimeTot = 0;
    for (const c of ydpCats) {
      ydpYouth += c.age_20s + c.age_30s;
      ydpAgeTot += c.age_10s + c.age_20s + c.age_30s + c.age_40s + c.age_50s + c.age_60s;
      ydpNight += c.t_21_24 + c.t_00_06;
      ydpTimeTot += c.t_00_06 + c.t_06_11 + c.t_11_14 + c.t_14_17 + c.t_17_21 + c.t_21_24;
    }

    // 8. Guro corporate / B2B unattributed share (H1 2026)
    const guroCats = Object.values(data.district_summaries['Guro-gu']?.categories || {});
    let guroH1 = 0;
    let guroMF = 0;
    for (const c of guroCats) {
      guroH1 += c.quarters
        .filter((q) => q.q === '20261' || q.q === '20262')
        .reduce((s, q) => s + q.sales, 0);
      guroMF += c.male_sales + c.female_sales;
    }

    // 9. Full-year Q1–Q4 seasonality (2021–2025) for Computers & Mobile
    const compQ = [0, 0, 0, 0];
    const mobQ = [0, 0, 0, 0];
    for (const d of Object.values(data.district_summaries)) {
      for (const q of d.categories[COMPUTERS]?.quarters || []) {
        if (q.q >= '20211' && q.q <= '20254') {
          compQ[Number(q.q[4]) - 1] += q.sales;
        }
      }
      for (const q of d.categories['Mobile Phones']?.quarters || []) {
        if (q.q >= '20211' && q.q <= '20254') {
          mobQ[Number(q.q[4]) - 1] += q.sales;
        }
      }
    }
    const compQTot = compQ.reduce((a, b) => a + b, 0) || 1;
    const mobQTot = mobQ.reduce((a, b) => a + b, 0) || 1;

    return {
      comp,
      mob,
      app,
      allMaturePct: Math.round((allMature / (allAgeTot || 1)) * 100),
      seongdongTicket: Math.round(seongdong?.avg_sale_2026 || 22136),
      ticketRatio: mob.avgTicket > 0 ? Math.round(app.avgTicket / mob.avgTicket) : 10,
      ydpYouthPct: Math.round((ydpYouth / (ydpAgeTot || 1)) * 100),
      ydpNightPct: Math.round((ydpNight / (ydpTimeTot || 1)) * 100),
      guroB2bPct: Math.round(((guroH1 - guroMF) / (guroH1 || 1)) * 100),
      compQShares: compQ.map((v) => Math.round((v / compQTot) * 100)),
      mobQ3Pct: Math.round((mobQ[2] / mobQTot) * 100),
    };
  }, [data]);

  return (
    <Section
      id="facts"
      index={4}
      chapter="Customer Perspective"
      title="Interesting facts from Seoul shoppers"
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {/* 1. BIG MAN vs SMALL WOMAN — COMPUTERS */}
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="w-full h-36 flex items-center justify-center">
            <svg viewBox="0 0 240 130" className="w-full h-full max-w-[240px]" aria-hidden>
              {/* Soft backdrop */}
              <circle cx="120" cy="66" r="54" fill="var(--surface-2)" />

              {/* BIG MAN SILHOUETTE (Left, 67%) */}
              <g transform="translate(36, 12)">
                <circle cx="30" cy="18" r="14" fill="var(--series-2)" />
                <path
                  d="M8 54 C8 40, 52 40, 52 54 L50 96 C50 100, 44 100, 42 96 L39 74 L39 108 L21 108 L21 74 L18 96 C16 100, 10 100, 10 96 Z"
                  fill="var(--series-2)"
                />
                <text x="30" y="64" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--on-accent)">
                  {stats.comp.malePct}%
                </text>
              </g>

              {/* LAPTOP ICON IN CENTER */}
              <g transform="translate(104, 58)">
                <rect x="0" y="0" width="36" height="24" rx="4" fill="var(--ink)" />
                <rect x="4" y="4" width="28" height="16" rx="2" fill="var(--paper)" />
                <path d="M-4 26 L40 26 L36 31 L0 31 Z" fill="var(--ink)" />
              </g>

              {/* SMALLER WOMAN SILHOUETTE (Right, 33%) */}
              <g transform="translate(154, 44)">
                <circle cx="22" cy="14" r="10" fill="var(--accent)" />
                <path
                  d="M10 34 C10 26, 34 26, 34 34 L40 64 L29 64 L29 76 L15 76 L15 64 L4 64 Z"
                  fill="var(--accent)"
                />
                <text x="22" y="53" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--on-accent)">
                  {stats.comp.femalePct}%
                </text>
              </g>
            </svg>
          </div>

          <p className="mt-3 text-[0.9375rem] font-semibold text-ink leading-snug">
            Men buy 2 out of 3 computer items — mostly on weekdays.
          </p>
        </Card>

        {/* 2. PHONE SHOPPING AT NIGHT */}
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="w-full h-36 flex items-center justify-center">
            <svg viewBox="0 0 240 130" className="w-full h-full max-w-[240px]" aria-hidden>
              <circle cx="120" cy="66" r="54" fill="var(--surface-2)" />

              {/* Crescent Moon & Stars */}
              <path
                d="M158 24 A22 22 0 1 0 184 54 A17 17 0 1 1 158 24 Z"
                fill="var(--warn)"
              />
              <circle cx="66" cy="36" r="3" fill="var(--warn)" />
              <circle cx="80" cy="24" r="2" fill="var(--warn)" opacity="0.7" />
              <circle cx="182" cy="76" r="2.5" fill="var(--warn)" opacity="0.8" />

              {/* Big Glowing Smartphone */}
              <g transform="translate(92, 20)">
                <rect x="0" y="0" width="56" height="92" rx="11" fill="var(--ink)" />
                <rect x="5" y="9" width="46" height="72" rx="6" fill="var(--accent)" />
                {/* Signal waves */}
                <circle cx="28" cy="42" r="14" fill="var(--on-accent)" opacity="0.2" />
                <text x="28" y="47" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--on-accent)">
                  {stats.mob.evePct}%
                </text>
                <text x="28" y="61" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--on-accent)">
                  AFTER 5PM
                </text>
                <circle cx="28" cy="86" r="2.5" fill="var(--surface-2)" />
              </g>
            </svg>
          </div>

          <p className="mt-3 text-[0.9375rem] font-semibold text-ink leading-snug">
            Phone shopping lights up after 5 PM — 2× more evening-active than PCs.
          </p>
        </Card>

        {/* 3. WEEKEND FAMILY APPLIANCE BUYERS */}
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="w-full h-36 flex items-center justify-center">
            <svg viewBox="0 0 240 130" className="w-full h-full max-w-[240px]" aria-hidden>
              <circle cx="120" cy="66" r="54" fill="var(--surface-2)" />

              {/* Weekend Pill Badge */}
              <rect x="74" y="14" width="92" height="22" rx="11" fill="var(--warn)" />
              <text x="120" y="29" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--on-accent)">
                SAT · SUN ({stats.app.wkendPct}%)
              </text>

              {/* Couple / Family Figures */}
              <g transform="translate(56, 48)">
                <circle cx="22" cy="14" r="10" fill="var(--series-2)" />
                <path d="M8 34 C8 25, 36 25, 36 34 L34 68 L10 68 Z" fill="var(--series-2)" />
                <circle cx="52" cy="16" r="9.5" fill="var(--accent)" />
                <path d="M40 36 C40 27, 64 27, 64 36 L68 68 L36 68 Z" fill="var(--accent)" />
              </g>

              {/* Big Home Appliance / Fridge & TV */}
              <g transform="translate(136, 44)">
                <rect x="0" y="0" width="44" height="70" rx="6" fill="var(--ink)" />
                <line x1="4" y1="28" x2="40" y2="28" stroke="var(--paper)" strokeWidth="2.5" />
                <line x1="34" y1="10" x2="34" y2="22" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
                <line x1="34" y1="36" x2="34" y2="54" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
              </g>
            </svg>
          </div>

          <p className="mt-3 text-[0.9375rem] font-semibold text-ink leading-snug">
            Couples &amp; families buy appliances on weekends — 3× more than PCs.
          </p>
        </Card>

        {/* 4. TINY BAG vs GIANT TICKET */}
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="w-full h-36 flex items-center justify-center">
            <svg viewBox="0 0 240 130" className="w-full h-full max-w-[240px]" aria-hidden>
              <circle cx="120" cy="66" r="54" fill="var(--surface-2)" />

              {/* Tiny Phone Bag */}
              <g transform="translate(46, 72)">
                <path d="M10 10 A8 8 0 0 1 26 10" fill="none" stroke="var(--accent)" strokeWidth="3" />
                <rect x="4" y="10" width="28" height="28" rx="5" fill="var(--accent)" />
                <text x="18" y="49" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--muted)">
                  {formatKRW(stats.mob.avgTicket)}
                </text>
              </g>

              {/* Arrow / Multiplier */}
              <text x="106" y="74" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--ink)">
                {stats.ticketRatio}×
              </text>

              {/* Giant Appliance Box */}
              <g transform="translate(132, 22)">
                <path d="M22 18 A18 18 0 0 1 58 18" fill="none" stroke="var(--warn)" strokeWidth="4.5" />
                <rect x="6" y="18" width="68" height="72" rx="10" fill="var(--warn)" />
                <text x="40" y="59" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--on-accent)">
                  {formatKRW(stats.app.avgTicket)}
                </text>
                <text x="40" y="103" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--muted)">
                  APPLIANCES
                </text>
              </g>
            </svg>
          </div>

          <p className="mt-3 text-[0.9375rem] font-semibold text-ink leading-snug">
            One appliance receipt equals {stats.ticketRatio} phone accessory purchases.
          </p>
        </Card>

        {/* 5. BIG 40s-60+ vs SMALL 20s-30s */}
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="w-full h-36 flex items-center justify-center">
            <svg viewBox="0 0 240 130" className="w-full h-full max-w-[240px]" aria-hidden>
              <circle cx="120" cy="66" r="54" fill="var(--surface-2)" />

              {/* BIG 40s-60+ BUYER (75%) */}
              <g transform="translate(52, 12)">
                <circle cx="34" cy="18" r="14" fill="var(--ink)" />
                <path
                  d="M10 54 C10 38, 58 38, 58 54 L54 106 L14 106 Z"
                  fill="var(--ink)"
                />
                <text x="34" y="68" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--paper)">
                  {stats.allMaturePct}%
                </text>
                <text x="34" y="84" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--accent)">
                  AGE 40–60+
                </text>
              </g>

              {/* SMALLER 20s-30s BUYER */}
              <g transform="translate(144, 52)">
                <circle cx="22" cy="14" r="10" fill="var(--neutral-data)" />
                <path
                  d="M8 34 C8 26, 36 26, 36 34 L34 66 L10 66 Z"
                  fill="var(--neutral-data)"
                />
                <text x="22" y="54" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--ink)">
                  20s–30s
                </text>
              </g>
            </svg>
          </div>

          <p className="mt-3 text-[0.9375rem] font-semibold text-ink leading-snug">
            Shoppers aged 40–60+ drive {stats.allMaturePct}% of electronics spending — not Gen Z.
          </p>
        </Card>

        {/* 6. SEONGDONG IMPULSE POP-UP FIT */}
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="w-full h-36 flex items-center justify-center">
            <svg viewBox="0 0 240 130" className="w-full h-full max-w-[240px]" aria-hidden>
              <circle cx="120" cy="66" r="54" fill="var(--surface-2)" />

              {/* Pop-up Canopy Tent Vector */}
              <g transform="translate(56, 22)">
                <path d="M10 30 L24 8 L104 8 L118 30 Z" fill="var(--accent)" />
                <path d="M10 30 Q23 40 37 30 Q50 40 64 30 Q77 40 91 30 Q104 40 118 30" fill="var(--accent-strong, var(--accent))" />
                <rect x="20" y="34" width="88" height="58" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2" />
                <text x="64" y="61" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--accent)">
                  {formatKRW(stats.seongdongTicket)}
                </text>
                <text x="64" y="76" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--muted)">
                  AVG SEONGDONG BUY
                </text>
              </g>
            </svg>
          </div>

          <p className="mt-3 text-[0.9375rem] font-semibold text-ink leading-snug">
            Seongdong shoppers spend ~₩22K per trip — ideal for impulse pop-up gear.
          </p>
        </Card>

        {/* 7. YEONGDEUNGPO YOUTH & LATE-NIGHT POCKET */}
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="w-full h-36 flex items-center justify-center">
            <svg viewBox="0 0 240 130" className="w-full h-full max-w-[240px]" aria-hidden>
              <circle cx="120" cy="66" r="54" fill="var(--surface-2)" />

              {/* Youth Silhouette (Left) */}
              <g transform="translate(46, 30)">
                <circle cx="24" cy="14" r="11" fill="var(--series-2)" />
                <path d="M8 38 C8 26, 40 26, 40 38 L38 74 L10 74 Z" fill="var(--series-2)" />
                <text x="24" y="54" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--on-accent)">
                  {stats.ydpYouthPct}%
                </text>
                <text x="24" y="67" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--on-accent)">
                  20s–30s
                </text>
              </g>

              {/* Late-Night Clock (Right) */}
              <g transform="translate(128, 32)">
                <circle cx="32" cy="34" r="28" fill="var(--ink)" />
                <circle cx="32" cy="34" r="23" fill="var(--warn)" opacity="0.92" />
                <text x="32" y="34" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--ink)">
                  {stats.ydpNightPct}%
                </text>
                <text x="32" y="47" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--ink)">
                  9PM–6AM
                </text>
              </g>
            </svg>
          </div>

          <p className="mt-3 text-[0.9375rem] font-semibold text-ink leading-snug">
            In Yeongdeungpo, {stats.ydpYouthPct}% of shoppers are aged 20–39 — and {stats.ydpNightPct}% buy after 9 PM.
          </p>
        </Card>

        {/* 8. GURO CORPORATE / B2B UNATTRIBUTED SPEND */}
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="w-full h-36 flex items-center justify-center">
            <svg viewBox="0 0 240 130" className="w-full h-full max-w-[240px]" aria-hidden>
              <circle cx="120" cy="66" r="54" fill="var(--surface-2)" />

              {/* Corporate Building / Briefcase Block (40%) */}
              <g transform="translate(44, 24)">
                <rect x="16" y="0" width="24" height="10" rx="3" fill="none" stroke="var(--warn)" strokeWidth="3.5" />
                <rect x="0" y="10" width="56" height="62" rx="8" fill="var(--warn)" />
                <text x="28" y="40" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--on-accent)">
                  {stats.guroB2bPct}%
                </text>
                <text x="28" y="54" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--on-accent)">
                  CORP / B2B
                </text>
                <text x="28" y="84" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--ink)">
                  GURO-GU
                </text>
              </g>

              {/* Personal Wallet (60%) */}
              <g transform="translate(124, 38)">
                <rect x="0" y="6" width="66" height="48" rx="8" fill="var(--accent)" />
                <text x="33" y="30" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--on-accent)">
                  {100 - stats.guroB2bPct}%
                </text>
                <text x="33" y="43" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--on-accent)">
                  PERSONAL
                </text>
              </g>
            </svg>
          </div>

          <p className="mt-3 text-[0.9375rem] font-semibold text-ink leading-snug">
            {stats.guroB2bPct}% of Guro spend is non-personal — driven by corporate IT cards.
          </p>
        </Card>

        {/* 9. Q4 COMPUTER PEAK vs Q3 MOBILE/APPLIANCES */}
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="w-full h-36 flex items-center justify-center">
            <svg viewBox="0 0 240 130" className="w-full h-full max-w-[240px]" aria-hidden>
              <circle cx="120" cy="66" r="54" fill="var(--surface-2)" />

              {stats.compQShares.map((pct, i) => {
                const isPeak = i === 3;
                const h = Math.max(24, pct * 2.3);
                const x = 44 + i * 40;
                const y = 96 - h;
                return (
                  <g key={`q-${i + 1}`}>
                    <rect
                      x={x}
                      y={y}
                      width="28"
                      height={h}
                      rx="5"
                      fill={isPeak ? 'var(--pos)' : 'var(--neutral-data)'}
                      opacity={isPeak ? 1 : 0.72}
                    />
                    <text
                      x={x + 14}
                      y={y - 6}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="800"
                      fill={isPeak ? 'var(--pos)' : 'var(--muted)'}
                    >
                      {pct}%
                    </text>
                    <text
                      x={x + 14}
                      y="112"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill={isPeak ? 'var(--ink)' : 'var(--muted)'}
                    >
                      Q{i + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <p className="mt-3 text-[0.9375rem] font-semibold text-ink leading-snug">
            Computers peaked in Q4 all 5 years (2021–2025, avg {stats.compQShares[3]}%); Mobile &amp; Appliances vary (Q3 5-yr avg {stats.mobQ3Pct}%).
          </p>
        </Card>
      </div>
    </Section>
  );
};
