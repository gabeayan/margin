/**
 * ANSI/AGMA 2001-D04 rating factors for spur gears. One function per factor.
 * Inputs are SI unless a parameter name says otherwise; where AGMA publishes an equation in
 * US customary units the function converts internally and says so.
 */
import {
  CMA_CONSTANTS,
  J_LOW_N,
  J_MATE_COLUMNS,
  J_TABLE,
  KO_TABLE,
  KR_TABLE,
  LEWIS_Y,
  LEWIS_Y_RACK,
  type MeshCurve,
  type ShockDriven,
  type ShockSource,
} from '../data/gear-tables.js';
import { toFtPerMin, toInches } from '../units.js';

/** Linear interpolation in a sorted [x, y] table, clamped at the ends. */
export function interp(table: readonly (readonly [number, number])[], x: number): number {
  const first = table[0]!;
  const last = table[table.length - 1]!;
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i]!;
    const [x0, y0] = table[i - 1]!;
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return last[1];
}

// ---------------------------------------------------------------- Dynamic factor Kv

/** AGMA 2001-D04 Eq. 23: B = 0.25 (Av − 5.0)^0.667, valid 6 ≤ Av ≤ 12. */
export function dynamicB(av: number): number {
  return 0.25 * Math.pow(av - 5.0, 0.667);
}

/** AGMA 2001-D04 Eq. 22: C = 50 + 56 (1.0 − B). */
export function dynamicC(av: number): number {
  return 50 + 56 * (1.0 - dynamicB(av));
}

/**
 * AGMA 2001-D04 Eq. 21: Kv = ((C + √vt) / C)^B, vt in ft/min (converted from m/s here).
 * @param vt pitch-line velocity, m/s
 * @param av transmission accuracy level number, 6–12
 */
export function dynamicFactor(vt: number, av: number): number {
  const B = dynamicB(av);
  const C = dynamicC(av);
  return Math.pow((C + Math.sqrt(toFtPerMin(vt))) / C, B);
}

/**
 * AGMA 2001-D04 Eq. 24: vt max = [C + (14 − Av)]², ft/min. Returned in m/s.
 */
export function maxPitchLineVelocity(av: number): number {
  const fpm = Math.pow(dynamicC(av) + (14 - av), 2);
  return (fpm * 0.3048) / 60;
}

// ---------------------------------------------------------------- Overload factor Ko

/** Overload factor from Shigley 10e Fig. 14-17 table (AGMA cl. 9 gives no values). */
export function overloadFactor(source: ShockSource, driven: ShockDriven): number {
  return KO_TABLE[source][driven];
}

// ---------------------------------------------------------------- Size factor Ks

/** Lewis form factor Y by linear interpolation in Shigley 10e Table 14-2. */
export function lewisY(teeth: number): number {
  if (teeth > 400) {
    // Between 400 teeth (0.480) and rack (0.485): interpolate linearly in 1/N.
    const t = 1 / teeth / (1 / 400);
    return LEWIS_Y_RACK + (0.48 - LEWIS_Y_RACK) * t;
  }
  return interp(LEWIS_Y, teeth);
}

/**
 * Size factor. AGMA 2001-D04 cl. 20.2: Ks may be taken as unity.
 * Optional Lewis form, Shigley 10e §14-10 Eq. (a): Ks = 1.192 (F √Y / P)^0.0535,
 * F in inches, P in teeth/in; if Ks < 1 use 1. Converted from SI here.
 * @param faceWidth m
 * @param module m (P = 1 / module in inches)
 */
export function sizeFactor(
  mode: 'unity' | 'lewis',
  faceWidth: number,
  module: number,
  teeth: number,
): number {
  if (mode === 'unity') return 1;
  const F = toInches(faceWidth);
  const P = 1 / toInches(module);
  const ks = 1.192 * Math.pow((F * Math.sqrt(lewisY(teeth))) / P, 0.0535);
  return Math.max(1, ks);
}

// ---------------------------------------------------------------- Load distribution Km

/**
 * Pinion proportion factor Cpf, AGMA 2001-D04 Eqs. 39–41 (F and d in inches; converted here).
 * F/(10d) is taken as no less than 0.05 (AGMA cl. 15.3.2).
 */
export function pinionProportionFactor(faceWidth: number, pinionDiameter: number): number {
  const F = toInches(faceWidth);
  const d = toInches(pinionDiameter);
  const ratio = Math.max(0.05, F / (10 * d));
  if (F <= 1.0) return ratio - 0.025;
  return ratio - 0.0375 + 0.0125 * F;
}

/** Pinion proportion modifier Cpm, AGMA 2001-D04 cl. 15.3.3: 1.0 if S1/S < 0.175, else 1.1. */
export function pinionProportionModifier(s1OverS: number): number {
  return s1OverS < 0.175 ? 1.0 : 1.1;
}

/** Mesh alignment factor Cma = A + B F + C F², F in inches. AGMA 2001-D04 Eq. 42, Table 2. */
export function meshAlignmentFactor(curve: MeshCurve, faceWidth: number): number {
  const F = toInches(faceWidth);
  const k = CMA_CONSTANTS[curve];
  return k.A + k.B * F + k.C * F * F;
}

/** Mesh alignment correction factor Ce, AGMA 2001-D04 cl. 15.3.5: 0.80 if adjusted/lapped, else 1.0. */
export function meshAlignmentCorrection(adjustedAtAssembly: boolean): number {
  return adjustedAtAssembly ? 0.8 : 1.0;
}

/** Lead correction factor Cmc, AGMA 2001-D04 cl. 15.3.1: 1.0 unmodified leads, 0.8 crowned/modified. */
export function leadCorrectionFactor(crownedOrModified: boolean): number {
  return crownedOrModified ? 0.8 : 1.0;
}

/**
 * Load distribution factor Km = Cmf = 1 + Cmc (Cpf Cpm + Cma Ce).
 * AGMA 2001-D04 Eq. 37 (Km = Cmf for spur gears) and Eq. 38.
 */
export function loadDistributionFactor(p: {
  faceWidth: number;
  pinionDiameter: number;
  crowned: boolean;
  s1OverS: number;
  curve: MeshCurve;
  adjustedAtAssembly: boolean;
}): { Km: number; Cmc: number; Cpf: number; Cpm: number; Cma: number; Ce: number } {
  const Cmc = leadCorrectionFactor(p.crowned);
  const Cpf = pinionProportionFactor(p.faceWidth, p.pinionDiameter);
  const Cpm = pinionProportionModifier(p.s1OverS);
  const Cma = meshAlignmentFactor(p.curve, p.faceWidth);
  const Ce = meshAlignmentCorrection(p.adjustedAtAssembly);
  return { Km: 1 + Cmc * (Cpf * Cpm + Cma * Ce), Cmc, Cpf, Cpm, Cma, Ce };
}

// ---------------------------------------------------------------- Rim thickness KB

/**
 * Rim thickness factor. AGMA 2001-D04 Eq. 17 (annex B) / Shigley 10e Eq. 14-40:
 * KB = 1.6 ln(2.242 / mB) for mB < 1.2, else 1.0. `null` (solid gear blank) gives 1.0.
 */
export function rimThicknessFactor(backupRatio: number | null): number {
  if (backupRatio === null || backupRatio >= 1.2) return 1.0;
  return 1.6 * Math.log(2.242 / backupRatio);
}

// ---------------------------------------------------------------- Geometry factors

/**
 * Bending geometry factor J for a 20° full-depth spur tooth from the digitized Shigley 10e
 * Fig. 14-6 (NEEDS VERIFICATION). Linear interpolation in 1/N for own and mating tooth counts.
 * Returns null when outside the chart (N < 12).
 */
export function geometryFactorJ(teeth: number, mateTeeth: number): number | null {
  if (teeth < 12 || mateTeeth < 12) return null;
  const inv = (n: number): number => 1 / n;
  const firstRowN = J_TABLE[0]![0];
  if (teeth < firstRowN) {
    // Lower part of the chart: one curve for any mate up to 17 teeth; 18 lies between 17 and 19.
    if (teeth <= 17) return interpInv(J_LOW_N, teeth);
    const j17 = J_LOW_N[J_LOW_N.length - 1]![1];
    const j19 = jAtRow(0, mateTeeth);
    const t = (inv(teeth) - inv(17)) / (inv(firstRowN) - inv(17));
    return j17 + (j19 - j17) * t;
  }
  // Find bracketing rows in 1/N.
  let lo = 0;
  for (let i = 0; i < J_TABLE.length; i++) if (J_TABLE[i]![0] <= teeth) lo = i;
  const hi = Math.min(lo + 1, J_TABLE.length - 1);
  const jLo = jAtRow(lo, mateTeeth);
  const jHi = jAtRow(hi, mateTeeth);
  if (lo === hi) return jLo;
  const nLo = J_TABLE[lo]![0];
  const nHi = J_TABLE[hi]![0];
  const t = (inv(teeth) - inv(nLo)) / (inv(nHi) - inv(nLo));
  return jLo + (jHi - jLo) * t;
}

function jAtRow(row: number, mateTeeth: number): number {
  const values = J_TABLE[row]![1];
  // Columns ordered from 1000 down to 17 → increasing 1/N.
  const cols = J_MATE_COLUMNS;
  const m = Math.min(Math.max(mateTeeth, cols[cols.length - 1]!), cols[0]!);
  const x = 1 / m;
  for (let i = 1; i < cols.length; i++) {
    const x0 = 1 / cols[i - 1]!;
    const x1 = 1 / cols[i]!;
    if (x <= x1) {
      const t = (x - x0) / (x1 - x0);
      return values[i - 1]! + (values[i]! - values[i - 1]!) * t;
    }
  }
  return values[values.length - 1]!;
}

function interpInv(table: readonly [number, number][], n: number): number {
  return interp(table.map(([N, j]) => [1 / N, j] as [number, number]).reverse(), 1 / n);
}

/**
 * Pitting geometry factor I for external spur gears (mN = 1).
 * Shigley 10e Eq. 14-23: I = (cos φt sin φt / (2 mN)) · mG / (mG + 1).
 */
export function geometryFactorI(pressureAngle: number, gearRatio: number): number {
  return ((Math.cos(pressureAngle) * Math.sin(pressureAngle)) / 2) * (gearRatio / (gearRatio + 1));
}

// ---------------------------------------------------------------- Elastic coefficient

/**
 * Elastic coefficient Cp = sqrt(1 / (π [(1 − νP²)/EP + (1 − νG²)/EG])), in √Pa.
 * AGMA 2001-D04 Eq. 31 (dimensionally consistent; evaluated in SI).
 */
export function elasticCoefficient(eP: number, nuP: number, eG: number, nuG: number): number {
  return Math.sqrt(1 / (Math.PI * ((1 - nuP * nuP) / eP + (1 - nuG * nuG) / eG)));
}

// ---------------------------------------------------------------- Stress cycle factors

/** Through-hardened YN material curves, AGMA 2001-D04 Fig. 18, valid 10³ to 3 × 10⁶ cycles. */
const YN_CURVES: readonly { hb: number; a: number; b: number }[] = [
  { hb: 160, a: 2.3194, b: -0.0538 },
  { hb: 250, a: 4.9404, b: -0.1045 },
  { hb: 400, a: 9.4518, b: -0.148 },
];
const YN_CASE_CARB = { a: 6.1514, b: -0.1192 };

/**
 * Bending stress cycle factor YN, AGMA 2001-D04 Fig. 18 (DECISIONS E-007).
 * - N < 10³: constant at the 10³ value.
 * - 10³ ≤ N ≤ 3 × 10⁶: material curve (through hardened by HB, or case carburized).
 *   Between 160, 250 and 400 HB, ln(YN) at 10³ cycles is interpolated linearly in HB and joined
 *   by a straight log-log line to the common point YN(3 × 10⁶).
 * - N > 3 × 10⁶: upper curve 1.3558 N^−0.0178 or lower curve 1.6831 N^−0.0323.
 */
export function bendingStressCycleFactor(
  cycles: number,
  material: { treatment: 'through' | 'carburized'; hardnessHB: number | null },
  curve: 'upper' | 'lower',
): number {
  const Nknee = 3e6;
  if (cycles > Nknee) {
    return curve === 'upper'
      ? 1.3558 * Math.pow(cycles, -0.0178)
      : 1.6831 * Math.pow(cycles, -0.0323);
  }
  const N = Math.max(cycles, 1e3);
  if (material.treatment === 'carburized') return YN_CASE_CARB.a * Math.pow(N, YN_CASE_CARB.b);
  const hb = Math.min(Math.max(material.hardnessHB ?? 160, 160), 400);
  const yAt = (c: { a: number; b: number }, n: number): number => c.a * Math.pow(n, c.b);
  let y1000: number;
  const exact = YN_CURVES.find((c) => c.hb === hb);
  if (exact) y1000 = yAt(exact, 1e3);
  else {
    const lo = hb < 250 ? YN_CURVES[0]! : YN_CURVES[1]!;
    const hi = hb < 250 ? YN_CURVES[1]! : YN_CURVES[2]!;
    const t = (hb - lo.hb) / (hi.hb - lo.hb);
    y1000 = Math.exp(
      Math.log(yAt(lo, 1e3)) + t * (Math.log(yAt(hi, 1e3)) - Math.log(yAt(lo, 1e3))),
    );
  }
  const yKnee = 1.3558 * Math.pow(Nknee, -0.0178);
  const slope = (Math.log(yKnee) - Math.log(y1000)) / (Math.log(Nknee) - Math.log(1e3));
  return Math.exp(Math.log(y1000) + slope * (Math.log(N) - Math.log(1e3)));
}

/**
 * Pitting stress cycle factor ZN, AGMA 2001-D04 Fig. 17 (DECISIONS E-007).
 * - N < 10⁴: constant at 2.466 (10⁴)^−0.056.
 * - 10⁴ ≤ N ≤ 10⁷: 2.466 N^−0.056.
 * - N > 10⁷: upper 1.4488 N^−0.023 or lower 2.466 N^−0.056.
 */
export function pittingStressCycleFactor(cycles: number, curve: 'upper' | 'lower'): number {
  const N = Math.max(cycles, 1e4);
  if (N > 1e7 && curve === 'upper') return 1.4488 * Math.pow(N, -0.023);
  return 2.466 * Math.pow(N, -0.056);
}

/** Number of load cycles N = 60 L n q, AGMA 2001-D04 Eq. 48 (L hours, n rev/min, q contacts per rev). */
export function loadCycles(lifeHours: number, rpm: number, contactsPerRev = 1): number {
  return 60 * lifeHours * rpm * contactsPerRev;
}

// ---------------------------------------------------------------- Reliability, temperature

/** Reliability factor KR, AGMA 2001-D04 Table 11 (tabulated reliabilities only; DECISIONS E-005). */
export function reliabilityFactor(reliability: number): number | null {
  const row = KR_TABLE.find(([r]) => Math.abs(r - reliability) < 1e-9);
  return row ? row[1] : null;
}

/** Temperature factor KT, AGMA 2001-D04 cl. 19.1: 1.0 for gear blank temperature ≤ 250 °F (121 °C). */
export function temperatureFactor(above250F: boolean): number | null {
  return above250F ? null : 1.0;
}

/** Surface condition factor Cf, AGMA 2001-D04 cl. 13: unity when the appropriate surface condition is achieved. */
export function surfaceConditionFactor(userValue = 1.0): number {
  return userValue;
}

// ---------------------------------------------------------------- Hardness ratio

/**
 * Hardness ratio factor CH for the gear (pinion CH = 1), AGMA 2001-D04 cl. 14 (DECISIONS E-008).
 * - Both through hardened: Eqs. 32–33, CH = 1 + A (mG − 1), A = 0.00898 (HBP/HBG) − 0.00829;
 *   A = 0 for HBP/HBG < 1.2 and A = 0.00698 for HBP/HBG > 1.7.
 * - Surface-hardened pinion (≥ 48 HRC) with through-hardened gear 180–400 HB: Eqs. 34–35,
 *   CH = 1 + B (450 − HBG), B = 0.00075 e^(−0.0112 fp), fp pinion finish in µin Ra.
 *   If fp is unknown, CH = 1 (conservative).
 * - Otherwise CH = 1.
 */
export function hardnessRatioFactor(p: {
  pinion: { treatment: 'through' | 'carburized'; hardnessHB: number | null };
  gear: { treatment: 'through' | 'carburized'; hardnessHB: number | null };
  gearRatio: number;
  pinionFinishMicroInch: number | null;
}): { CH: number; case: 'through' | 'surface' | 'none'; A?: number; B?: number } {
  const { pinion, gear } = p;
  if (pinion.treatment === 'through' && gear.treatment === 'through') {
    const r = (pinion.hardnessHB ?? 0) / (gear.hardnessHB ?? 1);
    let A: number;
    if (r < 1.2) A = 0;
    else if (r > 1.7) A = 0.00698;
    else A = 0.00898 * r - 0.00829;
    return { CH: 1 + A * (p.gearRatio - 1), case: 'through', A };
  }
  if (
    pinion.treatment === 'carburized' &&
    gear.treatment === 'through' &&
    gear.hardnessHB !== null &&
    gear.hardnessHB >= 180 &&
    gear.hardnessHB <= 400 &&
    p.pinionFinishMicroInch !== null
  ) {
    const B = 0.00075 * Math.exp(-0.0112 * p.pinionFinishMicroInch);
    return { CH: 1 + B * (450 - gear.hardnessHB), case: 'surface', B };
  }
  return { CH: 1, case: 'none' };
}
