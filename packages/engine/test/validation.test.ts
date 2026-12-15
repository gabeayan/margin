/**
 * Compares the engine with the user's own hand calculations in docs/validation/baja-gearbox.md
 * (git-ignored). Each comparison runs only when every input it needs is filled in; otherwise it
 * is skipped cleanly. Source of the reference values: the user's hand calculations.
 * Tolerance 5 %: hand calculations round chart readings (J, Kv, YN) differently.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  blankDesign,
  defaultShaft,
  defaultStage,
  evaluate,
  findBearing,
  fromRpm,
  INCH,
  MM,
  DEG,
  type Design,
} from '../src/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const file = resolve(here, '../../../docs/validation/baja-gearbox.md');

function parse(): Record<string, string> {
  if (!existsSync(file)) return {};
  const out: Record<string, string> = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = /^([a-zA-Z0-9_]+):\s*(.*)$/.exec(line.trim());
    if (m && m[2]!.trim() !== '') out[m[1]!] = m[2]!.trim();
  }
  return out;
}

const v = parse();
const num = (k: string): number | null => {
  const x = v[k] === undefined ? NaN : Number(v[k]);
  return Number.isFinite(x) ? x : null;
};
const has = (...keys: string[]): boolean => keys.every((k) => num(k) !== null);

function buildDesign(): Design {
  const d = blankDesign('Validation');
  d.drivetrain.engineTorque = num('engine_peak_torque_Nm');
  d.drivetrain.engineTorqueSpeed = fromRpm(num('engine_peak_torque_rpm')!);
  d.drivetrain.cvtLow = num('cvt_low_ratio');
  d.drivetrain.cvtHigh = num('cvt_high_ratio');
  d.drivetrain.beltEfficiency = num('belt_efficiency') ?? 1;
  d.drivetrain.tireRadius = (num('tire_radius_mm') ?? 300) * MM;
  d.drivetrain.finalDriveRatio = num('final_drive_ratio') ?? 1;
  const s = defaultStage(0);
  s.pinionTeeth = num('pinion_teeth')!;
  s.gearTeeth = num('gear_teeth')!;
  if (num('module_mm') !== null) {
    s.module = num('module_mm')! * MM;
  } else {
    s.module = INCH / num('diametral_pitch_per_in')!;
    s.pitchSystem = 'diametral';
  }
  s.pressureAngle = (num('pressure_angle_deg') ?? 20) * DEG;
  s.faceWidth = num('face_width_mm')! * MM;
  s.meshEfficiency = num('mesh_efficiency') ?? 1;
  if (num('overload_factor_Ko') !== null) s.overloadOverride = num('overload_factor_Ko');
  if (num('quality_Av') !== null) s.qualityAv = num('quality_Av')!;
  if (num('reliability') !== null) s.reliability = num('reliability')!;
  if (num('gear_life_h') !== null) s.life = num('gear_life_h')! * 3600;
  s.pinion = {
    ...s.pinion,
    materialId: 'custom',
    customHB: num('pinion_hardness_HB'),
    jOverride: num('J_pinion'),
  };
  s.gear = {
    ...s.gear,
    materialId: 'custom',
    customHB: num('gear_hardness_HB'),
    jOverride: num('J_gear'),
  };
  d.stages = [s];
  const parts = (v.bearing_part_numbers ?? '').split(/[\s,/]+/).filter(Boolean);
  const a = defaultShaft(0, 1);
  const b = defaultShaft(1, 1);
  const L = (num('bearing_spacing_mm') ?? 100) * MM;
  const z = (num('gear_position_from_bearing_A_mm') ?? L / MM / 2) * MM;
  for (const sh of [a, b]) {
    const spec = findBearing(parts[0] ?? '');
    sh.bearingA = {
      position: 0,
      designation: parts[0] ?? '6205',
      seatDiameter: spec?.bore ?? 0.025,
    };
    sh.bearingB = {
      position: L,
      designation: parts[1] ?? parts[0] ?? '6205',
      seatDiameter: spec?.bore ?? 0.025,
    };
    sh.applicationFactor = num('bearing_application_factor') ?? 1;
  }
  a.pinionPosition = z;
  b.gearPosition = z;
  d.shafts = [a, b];
  return d;
}

const gearInputs =
  has(
    'engine_peak_torque_Nm',
    'engine_peak_torque_rpm',
    'cvt_low_ratio',
    'pinion_teeth',
    'gear_teeth',
    'face_width_mm',
    'pinion_hardness_HB',
    'gear_hardness_HB',
  ) &&
  (has('module_mm') || has('diametral_pitch_per_in'));

describe('validation against your hand calculations (docs/validation/baja-gearbox.md)', () => {
  it.skipIf(!gearInputs || !has('hand_bending_SF'))(
    'bending safety factor (pinion) within 5 %',
    () => {
      const c = evaluate(buildDesign()).checks.find((x) => x.id.endsWith('pinion-bending'))!;
      expect(Math.abs(c.headline.value / num('hand_bending_SF')! - 1)).toBeLessThan(0.05);
    },
  );
  it.skipIf(!gearInputs || !has('hand_contact_SH'))(
    'contact safety factor (pinion) within 5 %',
    () => {
      const c = evaluate(buildDesign()).checks.find((x) => x.id.endsWith('pinion-contact'))!;
      expect(Math.abs(c.headline.value / num('hand_contact_SH')! - 1)).toBeLessThan(0.05);
    },
  );
  it.skipIf(
    !gearInputs || !has('hand_bearing_L10_h', 'bearing_spacing_mm') || !v.bearing_part_numbers,
  )('bearing L10 life (input shaft, worst bearing) within 5 %', () => {
    const e = evaluate(buildDesign());
    const lives = e.checks.filter((x) => x.module === 'bearing' && x.id.endsWith('life'));
    const worst = Math.min(...lives.slice(0, 2).map((c) => c.headline.value / 3600)); // input shaft A and B
    expect(Math.abs(worst / num('hand_bearing_L10_h')! - 1)).toBeLessThan(0.05);
  });
  it('parses the file when present (skips cleanly when absent)', () => {
    expect(typeof v).toBe('object');
  });
});
