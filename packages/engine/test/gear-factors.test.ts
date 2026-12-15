import { describe, expect, it } from 'vitest';
import {
  bendingStressCycleFactor,
  dynamicB,
  dynamicC,
  dynamicFactor,
  elasticCoefficient,
  fromFtPerMin,
  fromPsi,
  geometryFactorI,
  geometryFactorJ,
  hardnessRatioFactor,
  INCH,
  lewisY,
  loadCycles,
  loadDistributionFactor,
  maxPitchLineVelocity,
  meshAlignmentFactor,
  overloadFactor,
  pinionProportionFactor,
  pittingStressCycleFactor,
  reliabilityFactor,
  rimThicknessFactor,
  sizeFactor,
  temperatureFactor,
  toFtPerMin,
  PSI,
} from '../src/index.js';

const DEG = Math.PI / 180;

// Reference case: Shigley 10e Ex. 14-4 (17T/52T, Pd 10, F 1.5 in, Qv 6 → AGMA Av 11, V = 801.1 ft/min).
describe('AGMA 2001-D04 factors against Shigley 10e Ex. 14-4', () => {
  it('Kv (AGMA Eqs. 21–23): B 0.8255, C 59.77, Kv 1.377', () => {
    expect(dynamicB(11)).toBeCloseTo(0.8255, 3);
    expect(dynamicC(11)).toBeCloseTo(59.77, 1);
    // AGMA exponent 0.667 vs Shigley 2/3 differs in the 4th figure (DECISIONS E-003).
    expect(Math.abs(dynamicFactor(fromFtPerMin(801.1), 11) / 1.377 - 1)).toBeLessThan(5e-4);
  });
  it('vt max (AGMA Eq. 24) = [C + (14 − Av)]² ft/min', () => {
    const C = dynamicC(11);
    expect(toFtPerMin(maxPitchLineVelocity(11))).toBeCloseTo((C + 3) ** 2, 6);
  });
  it('Lewis Y (Table 14-2) and Ks (Shigley §14-10): YP 0.303, YG 0.412, Ks 1.043/1.052', () => {
    expect(lewisY(17)).toBeCloseTo(0.303, 6);
    expect(lewisY(52)).toBeCloseTo(0.412, 3); // 0.409 + 0.2(0.013) = 0.4116
    expect(sizeFactor('lewis', 1.5 * INCH, INCH / 10, 17)).toBeCloseTo(1.043, 3);
    expect(sizeFactor('lewis', 1.5 * INCH, INCH / 10, 52)).toBeCloseTo(1.052, 3);
    expect(sizeFactor('unity', 1.5 * INCH, INCH / 10, 52)).toBe(1);
  });
  it('Km (AGMA Eqs. 37–42): Cpf 0.0695, Cma ≈ 0.15, Km 1.22', () => {
    expect(pinionProportionFactor(1.5 * INCH, 1.7 * INCH)).toBeCloseTo(0.0695, 4);
    // AGMA Table 2 commercial: 0.127 + 0.0158(1.5) − 1.093e-4(1.5²) = 0.150454 (book reads 0.15 off the chart)
    expect(meshAlignmentFactor('commercial', 1.5 * INCH)).toBeCloseTo(0.150454, 6);
    const km = loadDistributionFactor({
      faceWidth: 1.5 * INCH,
      pinionDiameter: 1.7 * INCH,
      crowned: false,
      s1OverS: 0,
      curve: 'commercial',
      adjustedAtAssembly: false,
    });
    expect(km.Km).toBeCloseTo(1.22, 2);
    expect(km.Cpm).toBe(1);
    expect(km.Ce).toBe(1);
    expect(km.Cmc).toBe(1);
  });
  it('Cpf branch for F ≤ 1 in and the 0.05 floor (AGMA Eq. 39)', () => {
    // F = 1 in, d = 4 in → F/(10d) = 0.025 → floored at 0.05 → Cpf = 0.025
    expect(pinionProportionFactor(1 * INCH, 4 * INCH)).toBeCloseTo(0.025, 9);
    // F = 0.8 in, d = 1 in → 0.08 − 0.025 = 0.055
    expect(pinionProportionFactor(0.8 * INCH, 1 * INCH)).toBeCloseTo(0.055, 9);
  });
  it('I (Shigley Eq. 14-23) = 0.121 for mG 3.059', () => {
    expect(geometryFactorI(20 * DEG, 52 / 17)).toBeCloseTo(0.121, 3);
  });
  it('Cp (AGMA Eq. 31) = 2300 √psi for steel, E 30 Mpsi, ν 0.3 (AGMA cl. 12 example)', () => {
    const E = fromPsi(30e6);
    expect(elasticCoefficient(E, 0.3, E, 0.3) / Math.sqrt(PSI)).toBeCloseTo(2290, -1);
  });
  it('YN and ZN upper curves (AGMA Figs. 17–18): 0.977/0.996 and 0.948/0.973', () => {
    const mat = { treatment: 'through' as const, hardnessHB: 240 };
    expect(bendingStressCycleFactor(1e8, mat, 'upper')).toBeCloseTo(0.977, 3);
    expect(bendingStressCycleFactor(1e8 / 3.059, mat, 'upper')).toBeCloseTo(0.996, 3);
    expect(pittingStressCycleFactor(1e8, 'upper')).toBeCloseTo(0.948, 3);
    expect(pittingStressCycleFactor(1e8 / 3.059, 'upper')).toBeCloseTo(0.973, 3);
  });
  it('YN material curves meet at 3×10⁶ cycles and are flat below 10³ (AGMA Fig. 18)', () => {
    const at = (hb: number, n: number) =>
      bendingStressCycleFactor(n, { treatment: 'through', hardnessHB: hb }, 'upper');
    expect(at(250, 1e3)).toBeCloseTo(4.9404 * 1e3 ** -0.1045, 6);
    expect(at(400, 1e4)).toBeCloseTo(9.4518 * 1e4 ** -0.148, 3);
    expect(at(160, 1e5)).toBeCloseTo(2.3194 * 1e5 ** -0.0538, 3);
    expect(at(300, 3e6)).toBeCloseTo(1.04, 2);
    expect(at(300, 10)).toBeCloseTo(at(300, 1e3), 12);
    const carb = bendingStressCycleFactor(
      1e5,
      { treatment: 'carburized', hardnessHB: null },
      'upper',
    );
    expect(carb).toBeCloseTo(6.1514 * 1e5 ** -0.1192, 9);
    expect(
      bendingStressCycleFactor(1e9, { treatment: 'through', hardnessHB: 300 }, 'lower'),
    ).toBeCloseTo(1.6831 * 1e9 ** -0.0323, 9);
  });
  it('ZN is flat below 10⁴ and follows the lower curve when chosen (AGMA Fig. 17)', () => {
    expect(pittingStressCycleFactor(100, 'upper')).toBeCloseTo(2.466 * 1e4 ** -0.056, 9);
    expect(pittingStressCycleFactor(1e9, 'lower')).toBeCloseTo(2.466 * 1e9 ** -0.056, 9);
  });
  it('load cycles N = 60 L n q (AGMA Eq. 48)', () => {
    expect(loadCycles(1000, 1800)).toBe(1.08e8);
  });
  it('KR (AGMA Table 11) and KT (cl. 19)', () => {
    expect(reliabilityFactor(0.9)).toBe(0.85);
    expect(reliabilityFactor(0.99)).toBe(1.0);
    expect(reliabilityFactor(0.9999)).toBe(1.5);
    expect(reliabilityFactor(0.95)).toBeNull();
    expect(temperatureFactor(false)).toBe(1);
    expect(temperatureFactor(true)).toBeNull();
  });
  it('CH (AGMA Eqs. 32–33) = 1.005 for 240/200 HB, mG 3.059', () => {
    const r = hardnessRatioFactor({
      pinion: { treatment: 'through', hardnessHB: 240 },
      gear: { treatment: 'through', hardnessHB: 200 },
      gearRatio: 3.059,
      pinionFinishMicroInch: null,
    });
    expect(r.A).toBeCloseTo(0.00249, 5);
    expect(r.CH).toBeCloseTo(1.005, 3);
  });
  it('CH for surface-hardened pinion (AGMA Eqs. 34–35)', () => {
    // fp = 16 µin, HBG = 250: B = 0.00075 e^(−0.1792) = 0.000627; CH = 1 + 0.000627 × 200 = 1.1254
    const r = hardnessRatioFactor({
      pinion: { treatment: 'carburized', hardnessHB: null },
      gear: { treatment: 'through', hardnessHB: 250 },
      gearRatio: 3,
      pinionFinishMicroInch: 16,
    });
    expect(r.CH).toBeCloseTo(1 + 0.00075 * Math.exp(-0.0112 * 16) * 200, 9);
    expect(r.CH).toBeCloseTo(1.1254, 3);
  });
  it('KB (AGMA Eq. 17 / Shigley Eq. 14-40)', () => {
    expect(rimThicknessFactor(null)).toBe(1);
    expect(rimThicknessFactor(1.2)).toBe(1);
    expect(rimThicknessFactor(1.0)).toBeCloseTo(1.6 * Math.log(2.242), 9);
  });
  it('Ko table (Shigley Fig. 14-17)', () => {
    expect(overloadFactor('uniform', 'uniform')).toBe(1);
    expect(overloadFactor('light', 'moderate')).toBe(1.5);
    expect(overloadFactor('medium', 'heavy')).toBe(2.25);
  });
  it('J from digitized Shigley Fig. 14-6 matches the Ex. 14-4 readings (0.30, 0.40) within chart accuracy', () => {
    expect(geometryFactorJ(17, 52)).toBeCloseTo(0.294, 3);
    expect(Math.abs(geometryFactorJ(17, 52)! - 0.3)).toBeLessThan(0.01);
    expect(geometryFactorJ(52, 17)).toBeCloseTo(0.397, 2);
    expect(geometryFactorJ(30, 1000)).toBeCloseTo(0.403, 6);
    expect(geometryFactorJ(11, 50)).toBeNull();
    const j18 = geometryFactorJ(18, 50)!;
    expect(j18).toBeGreaterThan(0.294);
    expect(j18).toBeLessThan(0.323);
  });
});
