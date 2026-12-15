/**
 * Deep-groove ball bearing load and life functions (Shigley 10e Ch. 11; MH 27e for static load).
 */
import { BEARING_WEIBULL, BEARING_X2, BEARING_XY_TABLE } from '../data/gear-tables.js';
import { interp } from '../gear/factors.js';

/**
 * Equivalent radial load, Shigley 10e Eq. 11-12 with Table 11-1:
 * Fe = X V Fr + Y Fa; i = 1 (X = 1, Y = 0) when Fa/(V Fr) ≤ e, else X2 = 0.56, Y2 from the table.
 * e and Y2 are interpolated linearly on Fa/C0; below 0.014 use the first row (table footnote);
 * above 0.56 the table ends and the last row is used (flagged by `clamped`).
 */
export function equivalentLoad(
  Fr: number,
  Fa: number,
  C0: number,
  V = 1,
): { Fe: number; e: number; X: number; Y: number; ratio: number; clamped: boolean } {
  if (Fa <= 0) return { Fe: V * Fr, e: NaN, X: 1, Y: 0, ratio: 0, clamped: false };
  const ratio = Fa / C0;
  const eTable = BEARING_XY_TABLE.map(([r, e]) => [r, e] as [number, number]);
  const yTable = BEARING_XY_TABLE.map(([r, , y]) => [r, y] as [number, number]);
  const e = interp(eTable, ratio);
  const clamped = ratio > 0.56;
  if (Fa / (V * Fr) <= e) return { Fe: V * Fr, e, X: 1, Y: 0, ratio, clamped };
  const Y = interp(yTable, ratio);
  return { Fe: BEARING_X2 * V * Fr + Y * Fa, e, X: BEARING_X2, Y, ratio, clamped };
}

/**
 * Rating life in hours for a ball bearing, Shigley 10e Eq. 11-3 with a = 3 and the catalog rating
 * at 10⁶ revolutions: L10 = (C / F)³ · 10⁶ / (60 n). `F` should already include the application
 * factor (Shigley §11-5).
 * @param rpm shaft speed, rev/min
 */
export function l10Hours(C: number, F: number, rpm: number): number {
  if (F <= 0) return Infinity;
  return (Math.pow(C / F, 3) * 1e6) / (60 * rpm);
}

/**
 * Reliability factor on life from Shigley 10e Eq. 11-9 (Weibull, x0 = 0.02, θ − x0 = 4.439,
 * b = 1.483): x_R = x0 + (θ − x0) [ln(1/R)]^(1/b). At R = 0.90 this is ≈ 1.
 * Life at reliability R = L10 · x_R (dimensionless life measure).
 */
export function reliabilityLifeFactor(R: number): number {
  const { x0, thetaMinusX0, b } = BEARING_WEIBULL;
  return x0 + thetaMinusX0 * Math.pow(Math.log(1 / R), 1 / b);
}

/**
 * Catalog rating needed, Shigley 10e Eq. 11-9 (exact) or Eq. 11-10 (approximation, R ≥ 0.90):
 * C10 = af FD [xD / (x0 + (θ − x0) [ln(1/R) or (1 − R)]^(1/b))]^(1/a), a = 3 for ball bearings.
 */
export function requiredC10(
  af: number,
  FD: number,
  xD: number,
  R: number,
  approximate = false,
): number {
  const { x0, thetaMinusX0, b } = BEARING_WEIBULL;
  const term = approximate ? 1 - R : Math.log(1 / R);
  return af * FD * Math.pow(xD / (x0 + thetaMinusX0 * Math.pow(term, 1 / b)), 1 / 3);
}

/**
 * Static equivalent radial load for radial deep-groove ball bearings,
 * Machinery's Handbook 27e p. 2322, Eqs. 24–25 and Table 36 (X0 = 0.6, Y0 = 0.5):
 * P0 = max(X0 Fr + Y0 Fa, Fr).
 */
export function staticEquivalentLoad(Fr: number, Fa: number): number {
  return Math.max(0.6 * Fr + 0.5 * Fa, Fr);
}
