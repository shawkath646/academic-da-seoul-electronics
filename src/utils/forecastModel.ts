import type { CategoryData } from '../types';
import { quarterLabel } from './analysis';

export interface QuarterPoint {
  code: string;
  label: string;
  actualBn: number | null;
  residualBn: number | null;
  backtestBn: number | null;
  forecastBn: number | null;
  ciLowBn: number | null;
  ciHighBn: number | null;
}

export interface FeatureImportanceItem {
  id: string;
  label: string;
  description: string;
  weightPct: number; // 0..100 normalized importance across features
  signedImpactBn: number; // standardized beta contribution direction on next-year forecast
  direction: 'positive' | 'negative' | 'neutral';
}

export interface ForecastOutput {
  points: QuarterPoint[];
  features: FeatureImportanceItem[];
  next4QTotalBn: number;
  last4QTotalBn: number;
  yoyForecastPct: number;
  peakFutureQ: { label: string; forecastBn: number; ciLowBn: number; ciHighBn: number };
  holdoutMapePct: number | null;
  holdoutRmseBn: number | null;
  rSquared: number;
  sampleSize: number;
  reliability: 'high' | 'moderate' | 'volatile';
  reliabilityNote: string;
}

const QUARTER_INDEX_MAP: Record<string, number> = {};
const ALL_HIST_CODES = [
  '20211', '20212', '20213', '20214',
  '20221', '20222', '20223', '20224',
  '20231', '20232', '20233', '20234',
  '20241', '20242', '20243', '20244',
  '20251', '20252', '20253', '20254',
  '20261', '20262',
];
ALL_HIST_CODES.forEach((c, i) => {
  QUARTER_INDEX_MAP[c] = i;
});

const FUTURE_CODES = ['20263', '20264', '20271', '20272'];

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col += 1) {
    let maxRow = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(M[r][col]) > Math.abs(M[maxRow][col])) {
        maxRow = r;
      }
    }
    if (maxRow !== col) {
      const tmp = M[col];
      M[col] = M[maxRow];
      M[maxRow] = tmp;
    }
    const pivot = Math.abs(M[col][col]) < 1e-10 ? 1e-10 : M[col][col];
    for (let j = col; j <= n; j += 1) {
      M[col][j] /= pivot;
    }
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j <= n; j += 1) {
        M[r][j] -= factor * M[col][j];
      }
    }
  }
  return M.map((row) => row[n]);
}

interface ObsRow {
  t: number;
  qNum: number;
  salesBn: number;
  txK: number;
  lag4SalesBn: number;
  lag4TxK: number;
}

function fitRidge(rows: ObsRow[], lambda = 2.0) {
  const n = rows.length;
  const featureDim = 6; // [t, hinge2024, lag4Sales, lag4Tx, sinQ, cosQ]
  const rawX = rows.map((r) => [
    r.t,
    Math.max(0, r.t - 13), // 2024 Q2+ recent structural slope
    r.lag4SalesBn,
    r.lag4TxK,
    Math.sin((2 * Math.PI * r.qNum) / 4),
    Math.cos((2 * Math.PI * r.qNum) / 4),
  ]);
  const y = rows.map((r) => r.salesBn);

  const yMean = y.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const means = Array.from({ length: featureDim }, (_, j) =>
    rawX.reduce((s, r) => s + r[j], 0) / Math.max(1, n)
  );
  const stds = Array.from({ length: featureDim }, (_, j) => {
    const v = rawX.reduce((s, r) => s + (r[j] - means[j]) ** 2, 0) / Math.max(1, n);
    return Math.sqrt(v) > 1e-8 ? Math.sqrt(v) : 1;
  });

  const Z = rawX.map((r) => r.map((v, j) => (v - means[j]) / stds[j]));

  // (Z^T Z + lambda * I) w = Z^T (y - yMean)
  const XtX: number[][] = Array.from({ length: featureDim }, () => Array(featureDim).fill(0));
  const Xty: number[] = Array(featureDim).fill(0);

  for (let i = 0; i < n; i += 1) {
    const yc = y[i] - yMean;
    for (let j = 0; j < featureDim; j += 1) {
      Xty[j] += Z[i][j] * yc;
      for (let k = 0; k < featureDim; k += 1) {
        XtX[j][k] += Z[i][j] * Z[i][k];
      }
    }
  }
  for (let j = 0; j < featureDim; j += 1) {
    XtX[j][j] += lambda;
  }

  const w = solveLinearSystem(XtX, Xty);

  const predictVec = (vec: number[]) => {
    let pred = yMean;
    for (let j = 0; j < featureDim; j += 1) {
      pred += w[j] * ((vec[j] - means[j]) / stds[j]);
    }
    return Math.max(0, pred);
  };

  return { w, yMean, means, stds, predictVec };
}

/**
 * Fits a Ridge Seasonal Regression model directly in TypeScript on the observed quarterly series
 * using 5 interpretable drivers (YoY Lag-4, Long-Term Trend, Recent Regime, Seasonality, Traffic Momentum).
 */
export function runSeasonalRidgeForecast(catData: CategoryData | undefined): ForecastOutput {
  if (!catData || catData.quarters.length === 0) {
    return {
      points: [],
      features: [],
      next4QTotalBn: 0,
      last4QTotalBn: 0,
      yoyForecastPct: 0,
      peakFutureQ: { label: 'N/A', forecastBn: 0, ciLowBn: 0, ciHighBn: 0 },
      holdoutMapePct: null,
      holdoutRmseBn: null,
      rSquared: 0,
      sampleSize: 0,
      reliability: 'volatile',
      reliabilityNote: 'No quarterly observations available for this selection.',
    };
  }

  const qByCode = new Map(catData.quarters.map((q) => [q.q, q]));
  const avgSalesBn =
    catData.quarters.reduce((s, q) => s + q.sales / 1e9, 0) / catData.quarters.length;
  const avgTxK =
    catData.quarters.reduce((s, q) => s + q.trans / 1e3, 0) / catData.quarters.length;

  // Build observed rows aligned cleanly to quarter index
  const obsRows: ObsRow[] = catData.quarters
    .slice()
    .sort((a, b) => a.q.localeCompare(b.q))
    .map((q) => {
      const t = QUARTER_INDEX_MAP[q.q] ?? 0;
      const year = Number(q.q.slice(0, 4));
      const qNum = Number(q.q.slice(4));
      const prevCode = `${year - 1}${qNum}`;
      const prevQ = qByCode.get(prevCode);
      return {
        t,
        qNum,
        salesBn: q.sales / 1e9,
        txK: q.trans / 1e3,
        lag4SalesBn: prevQ ? prevQ.sales / 1e9 : avgSalesBn,
        lag4TxK: prevQ ? prevQ.trans / 1e3 : avgTxK,
      };
    });

  // Fit full Ridge model (stronger regularization for sparse series like Geumcheon n=11)
  const lambda = obsRows.length < 16 ? 12.0 : 2.0;
  const fullModel = fitRidge(obsRows, lambda);

  // In-sample R^2 & residual SD
  const preds = obsRows.map((r) =>
    fullModel.predictVec([
      r.t,
      Math.max(0, r.t - 13),
      r.lag4SalesBn,
      r.lag4TxK,
      Math.sin((2 * Math.PI * r.qNum) / 4),
      Math.cos((2 * Math.PI * r.qNum) / 4),
    ])
  );
  const fittedMap = new Map<number, number>();
  obsRows.forEach((r, idx) => {
    fittedMap.set(r.t, preds[idx]);
  });
  const yActuals = obsRows.map((r) => r.salesBn);
  const yBar = yActuals.reduce((a, b) => a + b, 0) / yActuals.length;
  const ssTot = yActuals.reduce((s, v) => s + (v - yBar) ** 2, 0);
  const ssRes = yActuals.reduce((s, v, i) => s + (v - preds[i]) ** 2, 0);
  const rSquared = ssTot > 1e-8 ? Math.max(0, 1 - ssRes / ssTot) : 0;
  const trainRmse = Math.sqrt(ssRes / Math.max(1, obsRows.length - 3));

  // Real Out-of-Sample Holdout Backtest (Train <= 2025 Q2, Test 2025 Q3 – 2026 Q2)
  const trainSplit = obsRows.filter((r) => r.t <= 17); // up to 20252
  const testSplit = obsRows.filter((r) => r.t >= 18); // 20253..20262
  const backtestMap = new Map<number, number>();
  let holdoutMapePct: number | null = null;
  let holdoutRmseBn: number | null = null;

  if (trainSplit.length >= 6 && testSplit.length >= 2) {
    const btModel = fitRidge(trainSplit, lambda);
    let sqErr = 0;
    let absPctSum = 0;
    let pctCount = 0;

    testSplit.forEach((r) => {
      const p = btModel.predictVec([
        r.t,
        Math.max(0, r.t - 13),
        r.lag4SalesBn,
        r.lag4TxK,
        Math.sin((2 * Math.PI * r.qNum) / 4),
        Math.cos((2 * Math.PI * r.qNum) / 4),
      ]);
      backtestMap.set(r.t, p);
      sqErr += (r.salesBn - p) ** 2;
      if (r.salesBn > 0.005) {
        absPctSum += Math.abs(r.salesBn - p) / r.salesBn;
        pctCount += 1;
      }
    });

    holdoutRmseBn = Math.sqrt(sqErr / testSplit.length);
    holdoutMapePct = pctCount > 0 ? (absPctSum / pctCount) * 100 : null;
  }

  // Error scale for 80% CI (combine train & holdout RMSE smoothly)
  const sigmaBn = holdoutRmseBn !== null ? Math.max(trainRmse, holdoutRmseBn * 0.85) : trainRmse;

  // Build historical Chart points
  const histPoints: QuarterPoint[] = ALL_HIST_CODES.map((code, idx) => {
    const rec = qByCode.get(code);
    const bt = backtestMap.get(idx);
    const fitted = fittedMap.get(idx);
    const actualBn = rec ? +(rec.sales / 1e9).toFixed(3) : null;
    const residualBn =
      rec && fitted !== undefined ? +(rec.sales / 1e9 - fitted).toFixed(3) : null;
    return {
      code,
      label: quarterLabel(code),
      actualBn,
      residualBn,
      backtestBn: bt !== undefined ? +bt.toFixed(3) : null,
      forecastBn: null,
      ciLowBn: null,
      ciHighBn: null,
    };
  });

  // Connect last observed point smoothly to forecast start
  const lastActual = histPoints[histPoints.length - 1];
  if (lastActual && lastActual.actualBn !== null) {
    lastActual.forecastBn = lastActual.actualBn;
    lastActual.ciLowBn = lastActual.actualBn;
    lastActual.ciHighBn = lastActual.actualBn;
  }

  // Forecast Next 4 Quarters (2026 Q3 – 2027 Q2) using actual lagged values (zero recursive error!)
  const futureVecs: number[][] = [];
  const futurePoints: QuarterPoint[] = FUTURE_CODES.map((code, stepIdx) => {
    const t = 22 + stepIdx;
    const year = Number(code.slice(0, 4));
    const qNum = Number(code.slice(4));
    const prevCode = `${year - 1}${qNum}`;
    const prevQ = qByCode.get(prevCode);
    const vec = [
      t,
      Math.max(0, t - 13),
      prevQ ? prevQ.sales / 1e9 : avgSalesBn,
      prevQ ? prevQ.trans / 1e3 : avgTxK,
      Math.sin((2 * Math.PI * qNum) / 4),
      Math.cos((2 * Math.PI * qNum) / 4),
    ];
    futureVecs.push(vec);

    const pred = fullModel.predictVec(vec);
    const halfWidth = 1.28 * sigmaBn * Math.sqrt(1 + stepIdx * 0.12);
    return {
      code,
      label: quarterLabel(code),
      actualBn: null,
      residualBn: null,
      backtestBn: null,
      forecastBn: +pred.toFixed(3),
      ciLowBn: +Math.max(0, pred - halfWidth).toFixed(3),
      ciHighBn: +(pred + halfWidth).toFixed(3),
    };
  });

  const next4QTotalBn = futurePoints.reduce((s, p) => s + (p.forecastBn ?? 0), 0);
  const last4Codes = ['20253', '20254', '20261', '20262'];
  const last4QTotalBn = last4Codes.reduce((s, c) => {
    const rec = qByCode.get(c);
    return s + (rec ? rec.sales / 1e9 : 0);
  }, 0);
  const yoyForecastPct =
    last4QTotalBn > 1e-6 ? ((next4QTotalBn - last4QTotalBn) / last4QTotalBn) * 100 : 0;

  const peakFuture = futurePoints.reduce(
    (best, p) => ((p.forecastBn ?? 0) > (best.forecastBn ?? 0) ? p : best),
    futurePoints[0]
  );

  // Compute Exact Feature Contributions & Normalized Importance across next 4 predicted quarters
  // Average standardized feature delta on next-year window relative to historical mean
  const avgFutureZ = Array.from({ length: 6 }, (_, j) =>
    futureVecs.reduce((s, v) => s + (v[j] - fullModel.means[j]) / fullModel.stds[j], 0) /
    futureVecs.length
  );

  const wTrend = fullModel.w[0];
  const wRegime = fullModel.w[1];
  const wLagSales = fullModel.w[2];
  const wLagTx = fullModel.w[3];
  const wSeason = Math.hypot(fullModel.w[4], fullModel.w[5]);

  const seasonalImpacts = [0, 1, 2, 3].map(
    (idx) =>
      fullModel.w[4] * ((futureVecs[idx][4] - fullModel.means[4]) / fullModel.stds[4]) +
      fullModel.w[5] * ((futureVecs[idx][5] - fullModel.means[5]) / fullModel.stds[5])
  );
  const seasonAmplitude = Math.max(...seasonalImpacts.map((v) => Math.abs(v)));

  const rawFeatureDefs = [
    {
      id: 'lag_sales',
      label: 'Last Year Sales (Same Quarter)',
      description: 'Actual sales recorded in the matching quarter one year earlier (₩B)',
      mag: Math.abs(wLagSales),
      impact: wLagSales * avgFutureZ[2],
      isCycle: false,
    },
    {
      id: 'regime',
      label: 'Recent Sales Trend (2024–26)',
      description: 'Recent growth or decline since 2024 caused by store openings, closures, or recoveries',
      mag: Math.abs(wRegime),
      impact: wRegime * avgFutureZ[1],
      isCycle: false,
    },
    {
      id: 'trend',
      label: 'Overall Sales Trend (22 Qtrs)',
      description: 'Long-term upward or downward direction in sales since the first quarter of 2021',
      mag: Math.abs(wTrend),
      impact: wTrend * avgFutureZ[0],
      isCycle: false,
    },
    {
      id: 'seasonality',
      label: 'Regular Seasonal Changes',
      description: 'Typical seasonal ups and downs across Spring, Summer, Autumn, and Winter quarters',
      mag: wSeason,
      impact: seasonAmplitude,
      isCycle: true,
    },
    {
      id: 'lag_tx',
      label: 'Last Year Customer Activity',
      description: 'Number of customer transactions in the matching quarter one year earlier',
      mag: Math.abs(wLagTx),
      impact: wLagTx * avgFutureZ[3],
      isCycle: false,
    },
  ];

  const magSum = rawFeatureDefs.reduce((s, f) => s + f.mag, 0) || 1;
  const features: FeatureImportanceItem[] = rawFeatureDefs
    .map((f) => ({
      id: f.id,
      label: f.label,
      description: f.description,
      weightPct: +((f.mag / magSum) * 100).toFixed(1),
      signedImpactBn: +f.impact.toFixed(2),
      direction: f.isCycle
        ? ('neutral' as const)
        : Math.abs(f.impact) < 0.05
          ? ('neutral' as const)
          : f.impact > 0
            ? ('positive' as const)
            : ('negative' as const),
    }))
    .sort((a, b) => b.weightPct - a.weightPct);

  let reliability: 'high' | 'moderate' | 'volatile' = 'high';
  let reliabilityNote = 'Smooth seasonal pattern with consistent tracking during unseen historical data testing.';
  if (obsRows.length < 18) {
    reliability = 'volatile';
    reliabilityNote = `Limited history (${obsRows.length}/22 quarters available) — treat future sales estimates cautiously.`;
  } else if (holdoutMapePct !== null && holdoutMapePct > 35) {
    reliability = 'volatile';
    reliabilityNote = `Large variation in past testing (${holdoutMapePct.toFixed(0)}% average error) due to sudden market changes or very small starting sales.`;
  } else if ((holdoutMapePct !== null && holdoutMapePct > 18) || rSquared < 0.45) {
    reliability = 'moderate';
    reliabilityNote = 'Moderate quarter-to-quarter ups and downs; check the 80% prediction range.';
  }

  return {
    points: [...histPoints, ...futurePoints],
    features,
    next4QTotalBn,
    last4QTotalBn,
    yoyForecastPct,
    peakFutureQ: {
      label: peakFuture?.label ?? 'N/A',
      forecastBn: peakFuture?.forecastBn ?? 0,
      ciLowBn: peakFuture?.ciLowBn ?? 0,
      ciHighBn: peakFuture?.ciHighBn ?? 0,
    },
    holdoutMapePct,
    holdoutRmseBn,
    rSquared,
    sampleSize: obsRows.length,
    reliability,
    reliabilityNote,
  };
}
