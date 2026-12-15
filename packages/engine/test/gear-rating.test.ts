import { describe, expect, it } from 'vitest';
import { defaultStage, fromRpm, HP, INCH, rateStage, toPsi, type Stage } from '../src/index.js';

/**
 * Shigley 10e Ex. 14-4: 17T pinion, 52T gear, Pd 10, F 1.5 in, 4 hp at 1800 rpm, Qv 6 (Av 11),
 * uniform loading Ko 1, Lewis Ks, commercial enclosed, uncrowned, bearings adjacent,
 * 240 HB / 200 HB grade 1, J 0.30 / 0.40, pinion life 10⁸ cycles, R 0.90, upper YN/ZN curves.
 * Book answers: σP 6417 psi, σG 4854 psi, SF_P 5.62, SF_G 6.82, σc 70 360 psi, SH_P 1.69, SH_G 1.52.
 */
export function ex144(): { stage: Stage; T: number; w: number } {
  const s = defaultStage(0);
  Object.assign(s, {
    pinionTeeth: 17,
    gearTeeth: 52,
    module: INCH / 10,
    pitchSystem: 'diametral',
    faceWidth: 1.5 * INCH,
    qualityAv: 11,
    overloadSource: 'uniform',
    overloadDriven: 'uniform',
    crowned: false,
    meshCurve: 'commercial',
    s1OverS: 0,
    sizeFactorMode: 'lewis',
    life: (1e8 / (60 * 1800)) * 3600,
    reliability: 0.9,
    stressCycleCurve: 'upper',
  });
  s.pinion = { ...s.pinion, materialId: 'custom', customHB: 240, customGrade: 1, jOverride: 0.3 };
  s.gear = { ...s.gear, materialId: 'custom', customHB: 200, customGrade: 1, jOverride: 0.4 };
  const w = fromRpm(1800);
  return { stage: s, T: (4 * HP) / w, w };
}

describe('AGMA rating reproduces Shigley 10e Ex. 14-4', () => {
  const { stage, T, w } = ex144();
  const r = rateStage(stage, T, w);
  if (!r.ok) throw new Error('rating failed');
  it('transmitted load 164.8 lbf (AGMA Eq. 18)', () => {
    expect(r.Wt / 4.4482216152605).toBeCloseTo(164.8, 1);
  });
  it('bending stresses and safety factors', () => {
    expect(toPsi(r.pinion.st)).toBeCloseTo(6417, -1);
    expect(toPsi(r.gear.st)).toBeCloseTo(4854, -1);
    expect(r.pinion.SF).toBeCloseTo(5.62, 1);
    expect(r.gear.SF).toBeCloseTo(6.82, 1);
  });
  it('contact stresses and safety factors', () => {
    // Book uses Cp = 2300 √psi rounded; Eq. 31 gives 2290 √psi, so allow 0.6 %.
    expect(Math.abs(toPsi(r.pinion.sc) / 70360 - 1)).toBeLessThan(0.006);
    expect(r.pinion.SH).toBeCloseTo(1.69, 1);
    expect(r.gear.SH).toBeCloseTo(1.52, 1);
    expect(Math.abs(r.pinion.SH / 1.69 - 1)).toBeLessThan(0.01);
    expect(Math.abs(r.gear.SH / 1.52 - 1)).toBeLessThan(0.01);
  });
  it('reports missing inputs instead of throwing', () => {
    const bad = rateStage({ ...stage, reliability: 0.95 }, T, w);
    expect(bad.ok).toBe(false);
    const hot = rateStage({ ...stage, above250F: true }, T, w);
    expect(hot.ok).toBe(false);
    const noJ = rateStage(
      {
        ...stage,
        pressureAngle: (25 * Math.PI) / 180,
        pinion: { ...stage.pinion, jOverride: null },
      },
      T,
      w,
    );
    expect(noJ.ok).toBe(false);
  });
});
