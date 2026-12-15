import { describe, expect, it } from 'vitest';
import {
  BEARINGS,
  equivalentLoad,
  fromLbf,
  l10Hours,
  meshForces,
  reliabilityLifeFactor,
  requiredC10,
  solveReactions,
  staticEquivalentLoad,
  suggestBearings,
} from '../src/index.js';

describe('equivalent load and life', () => {
  // Shigley 10e Ex. 11-4: Fa 400 lbf, Fr 500 lbf, C0 4450 lbf, C10 7900 lbf, 720 rpm →
  // e 0.285, Y2 1.527, Fe 890.8 lbf, L10 16 150 h.
  it('reproduces Shigley 10e Ex. 11-4', () => {
    const eq = equivalentLoad(500, 400, 4450, 1);
    expect(eq.ratio).toBeCloseTo(0.0899, 4);
    expect(eq.e).toBeCloseTo(0.285, 3);
    expect(eq.Y).toBeCloseTo(1.527, 3);
    expect(eq.X).toBe(0.56);
    expect(eq.Fe).toBeCloseTo(890.8, 0);
    // Units cancel in (C/F)³, so lbf works as well as N.
    expect(l10Hours(7900, eq.Fe, 720)).toBeCloseTo(16150, -2);
    expect(l10Hours(fromLbf(7900), fromLbf(eq.Fe), 720)).toBeCloseTo(l10Hours(7900, eq.Fe, 720), 6);
  });
  it('uses X = 1, Y = 0 when Fa/(V Fr) ≤ e, and the first table row below Fa/C0 0.014', () => {
    const eq = equivalentLoad(1000, 100, 50000);
    expect(eq.e).toBe(0.19); // ratio 0.002 → first row (Table 11-1 footnote)
    expect(eq.Fe).toBe(1000);
    expect(equivalentLoad(1000, 0, 5000).Fe).toBe(1000);
    expect(equivalentLoad(1000, 0, 5000, 1.2).Fe).toBe(1200);
  });
  it('reproduces Shigley 10e Ex. 11-3 with Eq. 11-10 (C10 = 6696 lbf)', () => {
    expect(requiredC10(1.2, 413, 540, 0.99, true)).toBeCloseTo(6696, -1);
    // Eq. 11-9 (exact ln form): ln(1/0.99) = 0.01005 > 1 − 0.99, so C10 is slightly lower.
    const exact = requiredC10(1.2, 413, 540, 0.99);
    expect(exact).toBeLessThan(6696);
    expect(Math.abs(exact / 6696 - 1)).toBeLessThan(0.005);
  });
  it('reliability life factor is ~1 at R = 0.90 and lower at 0.99 (Shigley Eq. 11-9)', () => {
    expect(reliabilityLifeFactor(0.9)).toBeCloseTo(
      0.02 + 4.439 * Math.log(1 / 0.9) ** (1 / 1.483),
      12,
    );
    expect(reliabilityLifeFactor(0.9)).toBeCloseTo(1.0, 1);
    expect(reliabilityLifeFactor(0.99)).toBeCloseTo(
      0.02 + 4.439 * Math.log(1 / 0.99) ** (1 / 1.483),
      12,
    );
    expect(reliabilityLifeFactor(0.99)).toBeLessThan(0.25);
  });
  it('static equivalent load (MH 27e Eqs. 24–25): max(0.6Fr + 0.5Fa, Fr)', () => {
    expect(staticEquivalentLoad(1000, 0)).toBe(1000);
    expect(staticEquivalentLoad(1000, 2000)).toBe(1600);
  });
});

describe('shaft statics', () => {
  // Hand case: span 100 mm, 1000 N downward at 25 mm → R_A = 750 N up, R_B = 250 N up.
  it('solves a load between bearings', () => {
    const r = solveReactions([{ label: 'F', fx: 0, fy: -1000, z: 0.025 }], 0, 0.1);
    expect(r.A.fy).toBeCloseTo(750, 9);
    expect(r.B.fy).toBeCloseTo(250, 9);
    expect(r.A.radial).toBeCloseTo(750, 9);
  });
  // Hand case: overhung 1000 N to the left at z = −50 mm, span 100 mm →
  // ΣM_A: R_B(0.1) + (−1000)(−0.05)... with F along −x: R_B = −(−1000)(−0.05)/0.1 = −500 (pulls), R_A = 1000 + 500 = 1500.
  it('solves an overhung load', () => {
    const r = solveReactions([{ label: 'belt', fx: -1000, fy: 0, z: -0.05 }], 0, 0.1);
    expect(r.B.fx).toBeCloseTo(-500, 9);
    expect(r.A.fx).toBeCloseTo(1500, 9);
  });
  it('combines two planes', () => {
    const r = solveReactions(
      [
        { label: 'x', fx: 300, fy: 0, z: 0.05 },
        { label: 'y', fx: 0, fy: 400, z: 0.05 },
      ],
      0,
      0.1,
    );
    expect(r.A.radial).toBeCloseTo(250, 9);
    expect(r.B.radial).toBeCloseTo(250, 9);
  });
  // Shigley 10e §13-14: radial component pushes the pinion away from the gear; the tangential
  // component opposes the driving pinion's rotation.
  it('gets mesh force directions right', () => {
    const f = meshForces(1000, 364, 0, true);
    expect(f.onPinion.fx).toBeCloseTo(-364, 9); // away from gear (gear is to the right)
    expect(f.onPinion.fy).toBeCloseTo(-1000, 9); // CCW pinion: contact point moves up, force down
    expect(f.onGear.fx).toBeCloseTo(364, 9);
    expect(f.onGear.fy).toBeCloseTo(1000, 9);
    const cw = meshForces(1000, 364, Math.PI / 2, false);
    expect(cw.onPinion.fx).toBeCloseTo(-1000, 9);
    expect(cw.onPinion.fy).toBeCloseTo(-364, 9);
  });
});

describe('bearing library', () => {
  it('has a source URL and verified: false for every entry', () => {
    expect(BEARINGS.length).toBeGreaterThanOrEqual(30);
    for (const b of BEARINGS) {
      expect(b.source).toMatch(/^https:\/\/www\.skf\.com\//);
      expect(b.source).toContain(b.designation);
      expect(b.verified).toBe(false);
      expect(b.C).toBeGreaterThan(b.C0 * 0.9);
      expect(b.outerDiameter).toBeGreaterThan(b.bore);
    }
  });
  it('suggests the smallest bearings with the same bore first', () => {
    const s = suggestBearings(0.017, '6003', (b) => b.C > 9000);
    expect(s[0]!.spec.designation).toBe('6203');
    expect(s[0]!.sameBore).toBe(true);
    expect(s.every((x) => x.spec.designation !== '6003')).toBe(true);
    const bigger = suggestBearings(0.01, '6000', (b) => b.C > 60000);
    expect(bigger[0]!.sameBore).toBe(false);
    expect(bigger[0]!.spec.designation).toBe('6310');
  });
});
