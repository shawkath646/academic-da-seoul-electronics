import { Chart, registerables, type Plugin, type ChartType, type Scale } from 'chart.js';
import { BoxPlotController, BoxAndWiskers } from '@sgratzl/chartjs-chart-boxplot';
import type { Palette } from '../theme/theme';

Chart.register(...registerables, BoxPlotController, BoxAndWiskers);

/* ------------------------------------------------------------------
   Shared option builders – keep every chart visually consistent.
------------------------------------------------------------------- */

export function baseFont(p: Palette, size = 13, weight: number | 'normal' | 'bold' = 'normal') {
  return { family: p.font, size, weight } as const;
}

export function axis(
  p: Palette,
  opts: { title?: string; grid?: boolean; ticks?: Record<string, unknown>; [k: string]: unknown } = {}
) {
  const { title, grid = true, ticks, ...rest } = opts;
  return {
    border: { display: false },
    grid: { display: grid, color: p.grid, drawTicks: false },
    ticks: { color: p.muted, font: baseFont(p, 12), padding: 8, ...(ticks || {}) },
    title: title
      ? { display: true, text: title, color: p.muted, font: baseFont(p, 12, 'normal'), padding: { top: 8, bottom: 4 } }
      : { display: false },
    ...rest,
  };
}

export function tooltip(p: Palette, extra: Record<string, unknown> = {}) {
  return {
    backgroundColor: p.surface,
    titleColor: p.ink,
    bodyColor: p.body,
    footerColor: p.muted,
    borderColor: p.lineStrong,
    borderWidth: 1,
    padding: 12,
    cornerRadius: 8,
    boxPadding: 4,
    usePointStyle: true,
    titleFont: baseFont(p, 13, 'bold'),
    bodyFont: baseFont(p, 13),
    footerFont: baseFont(p, 12),
    caretSize: 6,
    ...extra,
  };
}

export function legend(p: Palette, extra: Record<string, unknown> = {}) {
  return {
    position: 'top' as const,
    align: 'start' as const,
    labels: {
      color: p.body,
      font: baseFont(p, 12),
      usePointStyle: true,
      pointStyle: 'rectRounded',
      boxWidth: 10,
      boxHeight: 10,
      padding: 16,
    },
    ...extra,
  };
}

/* ------------------------------------------------------------------
   Lightweight annotation plugin (no extra dependency).
   Draws bands, reference lines and labels for selected data points.
------------------------------------------------------------------- */

export interface RefLine {
  value: number;
  color: string;
  label?: string;
  dash?: number[];
  width?: number;
  labelAlign?: 'start' | 'end';
}

export interface Band {
  from: number;
  to: number;
  color: string;
  label?: string;
  labelColor?: string;
}

export interface PointLabel {
  datasetIndex: number;
  index: number;
  text: string;
  color: string;
  /** Where to place the label relative to the element */
  position?: 'top' | 'bottom' | 'left' | 'right';
}

export interface AnnotationOptions {
  font: string;
  xLines?: RefLine[];
  yLines?: RefLine[];
  yBands?: Band[];
  points?: PointLabel[];
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  font: string,
  align: CanvasTextAlign,
  baseline: CanvasTextBaseline,
  weight = 600
) {
  ctx.save();
  ctx.font = `${weight} 12px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function annotations<T extends ChartType>(o: AnnotationOptions): Plugin<T> {
  return {
    id: 'storyAnnotations',
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea } = chart;
      const yScale = chart.scales.y as Scale | undefined;
      if (!yScale || !o.yBands) return;
      o.yBands.forEach((b) => {
        const y1 = yScale.getPixelForValue(b.to);
        const y2 = yScale.getPixelForValue(b.from);
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.fillRect(chartArea.left, y1, chartArea.right - chartArea.left, y2 - y1);
        ctx.restore();
        if (b.label) {
          drawText(ctx, b.label, chartArea.right - 6, y1 - 6, b.labelColor || b.color, o.font, 'right', 'bottom', 500);
        }
      });
    },
    afterDatasetsDraw(chart) {
      const { ctx, chartArea } = chart;
      const xScale = chart.scales.x as Scale | undefined;
      const yScale = chart.scales.y as Scale | undefined;

      o.yLines?.forEach((l) => {
        if (!yScale) return;
        const y = yScale.getPixelForValue(l.value);
        if (y < chartArea.top - 1 || y > chartArea.bottom + 1) return;
        ctx.save();
        ctx.strokeStyle = l.color;
        ctx.lineWidth = l.width ?? 1;
        ctx.setLineDash(l.dash ?? []);
        ctx.beginPath();
        ctx.moveTo(chartArea.left, y);
        ctx.lineTo(chartArea.right, y);
        ctx.stroke();
        ctx.restore();
        if (l.label) {
          const start = l.labelAlign === 'start';
          drawText(ctx, l.label, start ? chartArea.left + 6 : chartArea.right - 6, y - 5, l.color, o.font, start ? 'left' : 'right', 'bottom');
        }
      });

      o.xLines?.forEach((l) => {
        if (!xScale) return;
        const x = xScale.getPixelForValue(l.value);
        if (x < chartArea.left - 1 || x > chartArea.right + 1) return;
        ctx.save();
        ctx.strokeStyle = l.color;
        ctx.lineWidth = l.width ?? 1;
        ctx.setLineDash(l.dash ?? []);
        ctx.beginPath();
        ctx.moveTo(x, chartArea.top);
        ctx.lineTo(x, chartArea.bottom);
        ctx.stroke();
        ctx.restore();
        if (l.label) {
          const nearRight = x > chartArea.right - 120;
          drawText(ctx, l.label, nearRight ? x - 6 : x + 6, chartArea.top + 4, l.color, o.font, nearRight ? 'right' : 'left', 'top');
        }
      });

      o.points?.forEach((pl) => {
        const meta = chart.getDatasetMeta(pl.datasetIndex);
        const el = meta?.data?.[pl.index];
        if (!el || meta.hidden) return;
        const { x, y } = el.getProps(['x', 'y'], true) as { x: number; y: number };
        const pos = pl.position ?? 'top';
        const off = 10;
        const map = {
          top: { dx: 0, dy: -off, align: 'center', base: 'bottom' },
          bottom: { dx: 0, dy: off, align: 'center', base: 'top' },
          left: { dx: -off, dy: 0, align: 'right', base: 'middle' },
          right: { dx: off, dy: 0, align: 'left', base: 'middle' },
        } as const;
        const m = map[pos];
        let tx = x + m.dx;
        // keep labels inside the plotting area
        ctx.save();
        ctx.font = `600 12px ${o.font}`;
        const w = ctx.measureText(pl.text).width;
        ctx.restore();
        if (m.align === 'center') tx = Math.min(Math.max(tx, chartArea.left + w / 2 + 2), chartArea.right - w / 2 - 2);
        if (m.align === 'left') tx = Math.min(tx, chartArea.right - w - 2);
        if (m.align === 'right') tx = Math.max(tx, chartArea.left + w + 2);
        drawText(ctx, pl.text, tx, y + m.dy, pl.color, o.font, m.align, m.base);
      });
    },
  };
}

export { Chart };
