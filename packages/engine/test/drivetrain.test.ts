import { describe, expect, it } from 'vitest';
import { blankDesign, evaluateDrivetrain, fromRpm, toRpm } from '../src/index.js';

/**
 * Hand-worked case (worked in this file, method of Shigley 10e §13-13 Eqs. 13-30/13-31 and
 * Eq. 3-43 H = Tω): Te = 20 N·m at 3000 rpm, CVT low 3.0, belt η 0.9, stages 15:45 (η 0.98) and
 * 20:60 (η 0.98), final drive 1, tire r = 0.3 m.
 *   T0 = 20 × 3 × 0.9 = 54 N·m, n0 = 1000 rpm
 *   T1 = 54 × 3 × 0.98 = 158.76 N·m, n1 = 333.33 rpm
 *   T2 = 158.76 × 3 × 0.98 = 466.7544 N·m, n2 = 111.11 rpm
 *   v = 111.11 × 2π/60 × 0.3 = 3.4907 m/s, F = 466.7544 / 0.3 = 1555.85 N
 * CVT high 0.8 at governed 3600 rpm with peak torque (no curve):
 *   T0 = 20 × 0.8 × 0.9 = 14.4 N·m, n0 = 4500 rpm, n2 = 500 rpm, v = 15.708 m/s
 */
function hand() {
  const d = blankDesign();
  d.drivetrain = {
    ...d.drivetrain,
    engineTorque: 20,
    engineTorqueSpeed: fromRpm(3000),
    engineMaxSpeed: fromRpm(3600),
    cvtLow: 3,
    cvtHigh: 0.8,
    beltEfficiency: 0.9,
    tireRadius: 0.3,
  };
  d.stages[0]!.pinionTeeth = 15;
  d.stages[0]!.gearTeeth = 45;
  d.stages[1]!.pinionTeeth = 20;
  d.stages[1]!.gearTeeth = 60;
  return d;
}

describe('drivetrain', () => {
  it('reproduces the hand-worked CVT low case', () => {
    const r = evaluateDrivetrain(hand());
    expect(r.ok).toBe(true);
    const low = r.low!;
    expect(low.shafts[0]!.torque).toBeCloseTo(54, 9);
    expect(toRpm(low.shafts[0]!.speed)).toBeCloseTo(1000, 9);
    expect(low.shafts[1]!.torque).toBeCloseTo(158.76, 9);
    expect(low.shafts[2]!.torque).toBeCloseTo(466.7544, 9);
    expect(toRpm(low.shafts[2]!.speed)).toBeCloseTo(111.1111, 3);
    expect(low.vehicleSpeed).toBeCloseTo(3.4907, 4);
    expect(low.tractiveForce).toBeCloseTo(1555.848, 3);
    expect(low.wheelTorque).toBeCloseTo(466.7544, 9);
    expect(low.overallRatio).toBeCloseTo(27, 9);
  });
  it('reproduces the CVT high case and notes the conservative torque assumption', () => {
    const r = evaluateDrivetrain(hand());
    expect(r.high!.shafts[0]!.torque).toBeCloseTo(14.4, 9);
    expect(toRpm(r.high!.shafts[0]!.speed)).toBeCloseTo(4500, 9);
    expect(r.high!.vehicleSpeed).toBeCloseTo(15.70796, 4);
    expect(r.assumptions.join(' ')).toMatch(/conservative/);
  });
  it('uses the torque-curve maximum when a curve is given', () => {
    const d = hand();
    d.drivetrain.torqueCurve = [
      { speed: fromRpm(2000), torque: 18 },
      { speed: fromRpm(2800), torque: 22 },
      { speed: fromRpm(3600), torque: 16 },
    ];
    const r = evaluateDrivetrain(d);
    expect(r.low!.engineTorque).toBe(22);
    expect(toRpm(r.low!.engineSpeed)).toBeCloseTo(2800, 9);
    expect(r.high!.engineTorque).toBeCloseTo(16, 9);
  });
  it('provides the design load case and reports missing inputs', () => {
    const r = evaluateDrivetrain(hand());
    expect(r.design).toBe(r.low);
    const blank = evaluateDrivetrain(blankDesign());
    expect(blank.ok).toBe(false);
    expect(blank.missing.length).toBeGreaterThan(0);
  });
  it('switches the design case to CVT high when selected', () => {
    const d = hand();
    d.drivetrain.loadCase = 'cvtHigh';
    expect(evaluateDrivetrain(d).design!.case).toBe('cvtHigh');
  });
});
