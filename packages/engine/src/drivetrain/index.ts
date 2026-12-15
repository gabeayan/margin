/**
 * Module 1: drivetrain torque and speed.
 *
 * Sources:
 * - Gear train value and speed ratio: Shigley 10e §13-13, Eqs. 13-30, 13-31 (e = product of driving
 *   teeth / product of driven teeth; n_out = e n_in).
 * - Power, torque and speed: H = T ω (Shigley 10e Eq. 3-43, Eq. 13-33).
 * - Efficiency: output power = input power × η per element, so T_out = T_in × ratio × η
 *   (Shigley 10e §18-2 losses per mesh; §17-2 belt efficiency). Defaults in DECISIONS E-013.
 * - Vehicle speed v = ω_wheel r and tractive force F = T_wheel / r (statics of a rolling wheel
 *   without slip).
 */
import type { Design } from '../design.js';
import { fmt, type Working } from '../result.js';
import { toRpm } from '../units.js';

export interface ShaftState {
  shaftIndex: number;
  label: string;
  /** N·m */
  torque: number;
  /** rad/s */
  speed: number;
  /** W */
  power: number;
}

export interface CaseResult {
  case: 'cvtLow' | 'cvtHigh';
  engineTorque: number;
  engineSpeed: number;
  cvtRatio: number;
  shafts: ShaftState[];
  /** Total torque at the driven axle (sum over driven wheels), N·m */
  wheelTorque: number;
  /** rad/s */
  wheelSpeed: number;
  /** m/s */
  vehicleSpeed: number;
  /** Total tractive force at the tire contact, N */
  tractiveForce: number;
  overallRatio: number;
  working: Working[];
}

export interface DrivetrainResult {
  ok: boolean;
  missing: string[];
  assumptions: string[];
  low: CaseResult | null;
  high: CaseResult | null;
  /** The case the gear and bearing modules consume */
  design: CaseResult | null;
}

const SRC_TRAIN = 'Shigley 10e §13-13, Eqs. 13-30, 13-31 (train value, n_L = e n_F)';
const SRC_POWER = 'Shigley 10e Eq. 3-43 and Eq. 13-33 (H = Tω); efficiency per Shigley §18-2';

/** Peak torque and its speed, from the curve when given (SPEC item 18). */
export function peakTorque(design: Design): { torque: number; speed: number } | null {
  const dt = design.drivetrain;
  if (dt.torqueCurve.length >= 2) {
    const best = dt.torqueCurve.reduce((a, b) => (b.torque > a.torque ? b : a));
    return { torque: best.torque, speed: best.speed };
  }
  if (dt.engineTorque === null || dt.engineTorqueSpeed === null) return null;
  return { torque: dt.engineTorque, speed: dt.engineTorqueSpeed };
}

/** Torque at a given speed from the curve (linear interpolation), or null with no curve. */
export function torqueAt(design: Design, speed: number): number | null {
  const pts = [...design.drivetrain.torqueCurve].sort((a, b) => a.speed - b.speed);
  if (pts.length < 2) return null;
  if (speed <= pts[0]!.speed) return pts[0]!.torque;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    if (speed <= b.speed)
      return a.torque + ((b.torque - a.torque) * (speed - a.speed)) / (b.speed - a.speed);
  }
  return pts[pts.length - 1]!.torque;
}

/**
 * Torque and speed on every shaft for one engine operating point and CVT ratio.
 * Shaft 0 (input): T0 = Te · r_cvt · η_belt, ω0 = ωe / r_cvt.
 * Shaft k+1: T = T_k · (N_gear / N_pinion) · η_mesh, ω = ω_k · N_pinion / N_gear.
 */
export function solveCase(
  design: Design,
  which: 'cvtLow' | 'cvtHigh',
  engineTorque: number,
  engineSpeed: number,
  cvtRatio: number,
): CaseResult {
  const dt = design.drivetrain;
  const eta = dt.beltEfficiency ?? 1;
  const working: Working[] = [];
  const shafts: ShaftState[] = [];
  let T = engineTorque * cvtRatio * eta;
  let w = engineSpeed / cvtRatio;
  working.push({
    label: 'Input shaft torque',
    equation: 'T₀ = T_e · r_CVT · η_belt',
    substituted: `T₀ = ${fmt(engineTorque)} N·m × ${fmt(cvtRatio)} × ${fmt(eta)}`,
    result: T,
    quantity: 'torque',
    source: SRC_POWER,
  });
  working.push({
    label: 'Input shaft speed',
    equation: 'n₀ = n_e / r_CVT',
    substituted: `n₀ = ${fmt(toRpm(engineSpeed))} rpm / ${fmt(cvtRatio)}`,
    result: w,
    quantity: 'speed',
    source: SRC_TRAIN,
  });
  shafts.push({
    shaftIndex: 0,
    label: design.shafts[0]?.label ?? 'Input shaft',
    torque: T,
    speed: w,
    power: T * w,
  });
  let overall = cvtRatio;
  design.stages.forEach((s, i) => {
    const ratio = s.gearTeeth / s.pinionTeeth;
    const Tn = T * ratio * s.meshEfficiency;
    const wn = w / ratio;
    working.push({
      label: `${design.shafts[i + 1]?.label ?? `Shaft ${i + 1}`} torque`,
      equation: 'T_k+1 = T_k · (N_G / N_P) · η_mesh',
      substituted: `${fmt(T)} N·m × (${s.gearTeeth}/${s.pinionTeeth}) × ${fmt(s.meshEfficiency)}`,
      result: Tn,
      quantity: 'torque',
      source: SRC_POWER,
    });
    working.push({
      label: `${design.shafts[i + 1]?.label ?? `Shaft ${i + 1}`} speed`,
      equation: 'n_k+1 = n_k · N_P / N_G',
      substituted: `${fmt(toRpm(w))} rpm × ${s.pinionTeeth}/${s.gearTeeth}`,
      result: wn,
      quantity: 'speed',
      source: SRC_TRAIN,
    });
    T = Tn;
    w = wn;
    overall *= ratio;
    shafts.push({
      shaftIndex: i + 1,
      label: design.shafts[i + 1]?.label ?? `Shaft ${i + 1}`,
      torque: T,
      speed: w,
      power: T * w,
    });
  });
  const wheelTorque = T * dt.finalDriveRatio * dt.finalDriveEfficiency;
  const wheelSpeed = w / dt.finalDriveRatio;
  overall *= dt.finalDriveRatio;
  const r = dt.tireRadius ?? NaN;
  working.push({
    label: 'Axle torque (all driven wheels)',
    equation: 'T_wheel = T_out · r_FD · η_FD',
    substituted: `${fmt(T)} N·m × ${fmt(dt.finalDriveRatio)} × ${fmt(dt.finalDriveEfficiency)}`,
    result: wheelTorque,
    quantity: 'torque',
    source: SRC_POWER,
  });
  working.push({
    label: 'Vehicle speed',
    equation: 'v = ω_wheel · r_tire',
    substituted: `${fmt(wheelSpeed)} rad/s × ${fmt(r)} m`,
    result: wheelSpeed * r,
    quantity: 'velocity',
    source: 'Rolling without slip: v = ω r',
  });
  working.push({
    label: 'Tractive force (total)',
    equation: 'F_t = T_wheel / r_tire',
    substituted: `${fmt(wheelTorque)} N·m / ${fmt(r)} m`,
    result: wheelTorque / r,
    quantity: 'force',
    source: 'Statics of the driven wheel: F = T / r',
  });
  return {
    case: which,
    engineTorque,
    engineSpeed,
    cvtRatio,
    shafts,
    wheelTorque,
    wheelSpeed,
    vehicleSpeed: wheelSpeed * r,
    tractiveForce: wheelTorque / r,
    overallRatio: overall,
    working,
  };
}

export function evaluateDrivetrain(design: Design): DrivetrainResult {
  const dt = design.drivetrain;
  const missing: string[] = [];
  const assumptions: string[] = [];
  const peak = peakTorque(design);
  if (!peak) missing.push('Engine peak torque and the speed it occurs at (or a torque curve).');
  if (dt.cvtLow === null) missing.push('CVT low ratio.');
  if (dt.beltEfficiency === null) missing.push('CVT belt efficiency.');
  if (dt.tireRadius === null)
    missing.push('Tire radius (needed for vehicle speed and tractive force).');
  if (missing.length > 0 && (!peak || dt.cvtLow === null || dt.beltEfficiency === null))
    return { ok: false, missing, assumptions, low: null, high: null, design: null };
  if (dt.torqueCurve.length >= 2)
    assumptions.push('Peak torque and its speed are taken from the maximum of the torque curve.');
  assumptions.push(
    'CVT low case: engine at peak torque with the CVT at its low ratio. This gives the highest torque on every shaft.',
  );
  const low = solveCase(design, 'cvtLow', peak!.torque, peak!.speed, dt.cvtLow!);
  let high: CaseResult | null = null;
  if (dt.cvtHigh !== null) {
    const speed = dt.engineMaxSpeed ?? peak!.speed;
    let torque = torqueAt(design, speed);
    if (torque === null) {
      torque = peak!.torque;
      assumptions.push(
        'CVT high case: no torque curve was given, so peak torque is used at governed speed. This overstates torque at CVT high (conservative).',
      );
    } else
      assumptions.push('CVT high case: torque at governed speed is read from the torque curve.');
    if (dt.engineMaxSpeed === null)
      assumptions.push('Governed speed not given; the CVT high case uses the peak-torque speed.');
    high = solveCase(design, 'cvtHigh', torque, speed, dt.cvtHigh);
  } else missing.push('CVT high ratio (needed for top speed).');
  assumptions.push(
    'Wheel torque and tractive force are totals for all driven wheels. Efficiencies are steady-state; belt slip and rolling resistance are not modelled.',
  );
  const chosen = dt.loadCase === 'cvtHigh' && high ? high : low;
  return { ok: true, missing, assumptions, low, high, design: chosen };
}
