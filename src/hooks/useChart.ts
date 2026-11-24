import { useEffect, useRef } from 'react';
import type { ChartConfiguration, ChartType, DefaultDataPoint } from 'chart.js';
import { Chart } from '../lib/charts';
import { useTheme, type Palette } from '../theme/theme';

/**
 * Creates (and re-creates) a Chart.js instance bound to a canvas.
 * The chart rebuilds whenever the theme or any value in `deps` changes.
 */
export function useChart<TType extends ChartType, TData = DefaultDataPoint<TType>, TLabel = unknown>(
  build: (p: Palette) => ChartConfiguration<TType, TData, TLabel>,
  deps: readonly unknown[]
) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const { palette } = useTheme();

  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart<TType, TData, TLabel>(ref.current, build(palette));
    return () => chart.destroy();
    // `build` is intentionally excluded – callers declare its inputs via `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palette, ...deps]);

  return ref;
}
