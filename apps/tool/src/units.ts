import {
  DEFAULT_UNITS,
  findUnit,
  fromSI,
  toSI,
  UNITS,
  type Quantity,
  type UnitPrefs,
} from '@margin/engine';

/** Unit id to show for a field: per-field override, else the global system default. */
export function unitFor(prefs: UnitPrefs, fieldKey: string | undefined, q: Quantity): string {
  const o = fieldKey ? prefs.overrides[fieldKey] : undefined;
  if (o && UNITS[q].some((u) => u.id === o)) return o;
  return DEFAULT_UNITS[prefs.system][q];
}

export function unitLabel(q: Quantity, unitId: string): string {
  return findUnit(q, unitId).label;
}

/** Format a number for display with sensible precision. */
export function formatNumber(x: number, sig = 4): string {
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '—';
  if (x === 0) return '0';
  const abs = Math.abs(x);
  if (abs >= 1e5) return Math.round(x).toLocaleString('en-US');
  const digits = Math.max(0, sig - 1 - Math.floor(Math.log10(abs)));
  return Number(x.toFixed(Math.min(digits, 6))).toLocaleString('en-US', {
    maximumFractionDigits: 6,
  });
}

/** SI → display string in the chosen unit, e.g. "18.6 N·m". */
export function show(
  prefs: UnitPrefs,
  valueSI: number,
  q: Quantity,
  fieldKey?: string,
  sig = 4,
): string {
  if (q === 'none') return formatNumber(valueSI, sig);
  const u = unitFor(prefs, fieldKey, q);
  const v = q === 'time' ? valueSI / 3600 : fromSI(valueSI, q, u);
  const label = unitLabel(q, u);
  return `${formatNumber(v, sig)}${label ? ` ${label}` : ''}`;
}

export function toDisplay(valueSI: number, q: Quantity, unitId: string): number {
  return fromSI(valueSI, q, unitId);
}

export function fromDisplay(value: number, q: Quantity, unitId: string): number {
  return toSI(value, q, unitId);
}

/** Parse a user-typed number. Accepts commas as thousands separators and a leading +. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(/,/g, '').replace(/^\+/, '');
  if (t === '') return null;
  if (!/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(t)) return NaN;
  return Number(t);
}
