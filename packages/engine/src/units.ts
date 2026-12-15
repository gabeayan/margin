/**
 * Unit conversions. The engine works in SI (m, N, N·m, Pa, rad/s, W, s).
 * Conversions here are exact by definition:
 * - 1 in = 0.0254 m exactly (international inch, 1959)
 * - 1 lbf = 4.4482216152605 N exactly (0.45359237 kg × 9.80665 m/s²)
 * - 1 hp = 550 ft·lbf/s (mechanical horsepower; Shigley 10e Eq. 13-35 uses H = Wt V / 33 000)
 */

export const INCH = 0.0254;
export const FOOT = 12 * INCH;
export const MM = 0.001;
export const LBF = 4.4482216152605;
export const PSI = LBF / (INCH * INCH);
export const KSI = 1000 * PSI;
export const MPA = 1e6;
export const LBF_FT = LBF * FOOT;
export const LBF_IN = LBF * INCH;
export const HP = 550 * LBF_FT; // W
export const RPM = (2 * Math.PI) / 60; // rad/s per rev/min
export const KMH = 1000 / 3600; // m/s
export const MPH = (5280 * FOOT) / 3600; // m/s
export const DEG = Math.PI / 180;
export const HOUR = 3600;

export const toInches = (m: number): number => m / INCH;
export const fromInches = (inch: number): number => inch * INCH;
export const toLbf = (n: number): number => n / LBF;
export const fromLbf = (lbf: number): number => lbf * LBF;
export const toPsi = (pa: number): number => pa / PSI;
export const fromPsi = (psi: number): number => psi * PSI;
export const toRpm = (radPerSec: number): number => radPerSec / RPM;
export const fromRpm = (rpm: number): number => rpm * RPM;
/** Pitch-line velocity m/s → ft/min (AGMA 2001-D04 Eq. 24 uses ft/min). */
export const toFtPerMin = (mps: number): number => (mps * 60) / FOOT;
export const fromFtPerMin = (fpm: number): number => (fpm * FOOT) / 60;

/** Physical quantity kinds used by the UI for unit selection. */
export type Quantity =
  | 'length'
  | 'smallLength'
  | 'force'
  | 'torque'
  | 'speed'
  | 'velocity'
  | 'stress'
  | 'power'
  | 'angle'
  | 'time'
  | 'roughness'
  | 'none';

export interface UnitDef {
  id: string;
  label: string;
  /** SI value of one of this unit. */
  factor: number;
}

export const UNITS: Record<Quantity, UnitDef[]> = {
  length: [
    { id: 'mm', label: 'mm', factor: MM },
    { id: 'm', label: 'm', factor: 1 },
    { id: 'in', label: 'in', factor: INCH },
  ],
  smallLength: [
    { id: 'mm', label: 'mm', factor: MM },
    { id: 'in', label: 'in', factor: INCH },
  ],
  force: [
    { id: 'N', label: 'N', factor: 1 },
    { id: 'kN', label: 'kN', factor: 1000 },
    { id: 'lbf', label: 'lbf', factor: LBF },
  ],
  torque: [
    { id: 'N·m', label: 'N·m', factor: 1 },
    { id: 'lbf·ft', label: 'lbf·ft', factor: LBF_FT },
    { id: 'lbf·in', label: 'lbf·in', factor: LBF_IN },
  ],
  speed: [
    { id: 'rpm', label: 'rpm', factor: RPM },
    { id: 'rad/s', label: 'rad/s', factor: 1 },
  ],
  velocity: [
    { id: 'km/h', label: 'km/h', factor: KMH },
    { id: 'mph', label: 'mph', factor: MPH },
    { id: 'm/s', label: 'm/s', factor: 1 },
    { id: 'ft/min', label: 'ft/min', factor: FOOT / 60 },
  ],
  stress: [
    { id: 'MPa', label: 'MPa', factor: MPA },
    { id: 'psi', label: 'psi', factor: PSI },
    { id: 'ksi', label: 'ksi', factor: KSI },
  ],
  power: [
    { id: 'kW', label: 'kW', factor: 1000 },
    { id: 'hp', label: 'hp', factor: HP },
    { id: 'W', label: 'W', factor: 1 },
  ],
  angle: [{ id: 'deg', label: '°', factor: DEG }],
  time: [{ id: 'h', label: 'h', factor: HOUR }],
  roughness: [
    { id: 'µm', label: 'µm Ra', factor: 1e-6 },
    { id: 'µin', label: 'µin Ra', factor: 1e-6 * INCH },
  ],
  none: [{ id: '', label: '', factor: 1 }],
};

export type UnitSystem = 'metric' | 'imperial';

/** Default unit per quantity for each system. */
export const DEFAULT_UNITS: Record<UnitSystem, Record<Quantity, string>> = {
  metric: {
    length: 'mm',
    smallLength: 'mm',
    force: 'N',
    torque: 'N·m',
    speed: 'rpm',
    velocity: 'km/h',
    stress: 'MPa',
    power: 'kW',
    angle: 'deg',
    time: 'h',
    roughness: 'µm',
    none: '',
  },
  imperial: {
    length: 'in',
    smallLength: 'in',
    force: 'lbf',
    torque: 'lbf·ft',
    speed: 'rpm',
    velocity: 'mph',
    stress: 'psi',
    power: 'hp',
    angle: 'deg',
    time: 'h',
    roughness: 'µin',
    none: '',
  },
};

export function findUnit(q: Quantity, id: string): UnitDef {
  const list = UNITS[q];
  return list.find((u) => u.id === id) ?? (list[0] as UnitDef);
}

/** Convert an SI value into the given unit. */
export function fromSI(value: number, q: Quantity, unitId: string): number {
  return value / findUnit(q, unitId).factor;
}

/** Convert a value expressed in the given unit into SI. */
export function toSI(value: number, q: Quantity, unitId: string): number {
  return value * findUnit(q, unitId).factor;
}
