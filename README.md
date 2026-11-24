# Seoul Electronics Retail Analytics — Interactive Dataset Companion

Interactive single-page data exploration companion for **Group 2 (Introduction to Data Analysis)**, supporting **Seoul Open Data Plaza (OA-22176, 2021 Q1 – 2026 Q2)**.

## Structure
- **01 · Dataset Overview (`#overview`)** — Filterable 22-quarter sales trajectory and KPIs across Computers & Peripherals, Home Appliances, and Mobile Phones (`₩24.61T` sales, `217.37M` transactions).

### Group 1 · Customer Perspective
- **02 · District Map & Shopper Busyness (`#market`)** — KOSTAT 25-district map paired with `Mon–Sun` and `24h` busyness bars, **Peak Rush** vs. **Chill Buying** windows, and customer age/gender splits.
- **03 · Foot Traffic vs. Spending (`#volume`)** — 74-pair scatter plot comparing trip counts against revenue changes across `Focused %`, `Δ Txn Count (K)`, and `Full %` scales.
- **04 · Shopper Facts (`#facts`)** — Vector-driven dataset facts covering gender split, time-of-day rhythm, weekly cadence, basket size scale, age distribution, and district extremes.

### Group 2 · Business Perspective
- **05 · Three Site-Selection Traps (`#findings`)** — Visual breakdown of Size Bias, Aggregate Illusion, and Small-Denominator Percentage Growth.
- **06 · Yongsan Sensitivity (`#aggregate`)** — Live Yongsan sensitivity toggles (`74`, `73`, `71` matched pairs) with histogram and clickable top-movers views.
- **07 · 74-Pair Commercial Screen (`#screening`)** — Step-by-step `75 → 74 → 45 → 23 → 11` hurdle funnel and searchable, sortable matched-pairs explorer.
- **08 · Head-to-Head (`#head-to-head`)** — Interactive two-district comparison (defaulting to Seongdong-gu vs. Yongsan-gu) with 6-year H1 history and Volume vs. Ticket effect decomposition.
- **09 · Pop-Up Simulator (`#simulator`)** — Live break-even calculator with district/category baselines, operating sliders, presets, and break-even curve.

## Development & Build

```bash
npm install
npm run dev      # Start local Vite dev server
npm run lint     # Run oxlint (0 warnings, 0 errors)
npm run build    # Type-check (tsc -b) and build production bundle
```
