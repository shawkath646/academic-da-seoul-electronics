export function formatWon(val: number | null | undefined, compact: boolean = true): string {
  if (val === null || val === undefined || isNaN(val)) return '₩0';
  const absVal = Math.abs(val);
  const sign = val < 0 ? '−' : val > 0 ? '+' : '';

  if (compact) {
    if (absVal >= 1e12) {
      return `${sign}₩${(absVal / 1e12).toFixed(2)}T`;
    } else if (absVal >= 1e9) {
      return `${sign}₩${(absVal / 1e9).toFixed(2)}B`;
    } else if (absVal >= 1e6) {
      return `${sign}₩${(absVal / 1e6).toFixed(1)}M`;
    }
  }
  return `${sign}₩${Math.round(absVal).toLocaleString('en-US')}`;
}

/** Unsigned compact won amount, e.g. ₩24.61T, ₩84.18B, ₩20.7M. */
export function formatKRW(val: number | null | undefined, digits?: number): string {
  if (val === null || val === undefined || isNaN(val)) return '₩0';
  const a = Math.abs(val);
  const neg = val < 0 ? '−' : '';
  if (a >= 1e12) return `${neg}₩${(a / 1e12).toFixed(digits ?? 2)}T`;
  if (a >= 1e9) return `${neg}₩${(a / 1e9).toFixed(digits ?? 2)}B`;
  if (a >= 1e6) return `${neg}₩${(a / 1e6).toFixed(digits ?? 1)}M`;
  return `${neg}₩${Math.round(a).toLocaleString('en-US')}`;
}

export function formatWonPlain(val: number | null | undefined): string {
  if (val === null || val === undefined || isNaN(val)) return '₩0';
  const neg = val < 0 ? '−' : '';
  return `${neg}₩${Math.round(Math.abs(val)).toLocaleString('en-US')}`;
}

export function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || isNaN(val)) return '0';
  return Math.round(val).toLocaleString('en-US');
}

/** Compact count, e.g. 217.4M, 744K. */
export function formatCount(val: number, digits = 1): string {
  const a = Math.abs(val);
  const s = val < 0 ? '−' : '';
  if (a >= 1e9) return `${s}${(a / 1e9).toFixed(digits)}B`;
  if (a >= 1e6) return `${s}${(a / 1e6).toFixed(digits)}M`;
  if (a >= 1e3) return `${s}${(a / 1e3).toFixed(0)}K`;
  return `${s}${Math.round(a)}`;
}

/** Signed percentage with a true minus sign, e.g. +45.02%, −5.53%. */
export function formatPct(val: number | null | undefined, digits = 2): string {
  if (val === null || val === undefined || isNaN(val)) return '0%';
  const sign = val > 0 ? '+' : val < 0 ? '−' : '';
  return `${sign}${Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

/** "Computers and Peripherals" → "Computers" for compact labels. */
export function shortCategory(cat: string): string {
  if (cat.startsWith('Computers')) return 'Computers';
  if (cat.startsWith('Mobile')) return 'Mobile';
  if (cat.startsWith('Home')) return 'Appliances';
  return cat;
}

export function shortDistrict(d: string): string {
  return d.replace(/-gu$/, '');
}

export const cx = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(' ');

