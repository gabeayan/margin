import { describe, expect, it } from 'vitest';
import { fromSI, HP, LBF, PSI, RPM, toFtPerMin, toSI, MPH, INCH } from '../src/units.js';

// Source: exact unit definitions (NIST SP 811 Appendix B: 1 in = 0.0254 m, 1 lbf = 4.448 221 615 260 5 N).
describe('units', () => {
  it('uses exact definitions', () => {
    expect(INCH).toBe(0.0254);
    expect(LBF).toBeCloseTo(4.4482216152605, 13);
    expect(PSI).toBeCloseTo(6894.757293168, 6);
    expect(HP).toBeCloseTo(745.69987158, 6);
    expect(RPM * 60).toBeCloseTo(2 * Math.PI, 12);
    expect(MPH).toBeCloseTo(0.44704, 10);
  });
  it('round-trips through every unit', () => {
    expect(fromSI(toSI(10, 'torque', 'lbf·ft'), 'torque', 'lbf·ft')).toBeCloseTo(10, 12);
    expect(toSI(1, 'length', 'in')).toBe(0.0254);
    expect(fromSI(1e6, 'stress', 'psi')).toBeCloseTo(145.0377, 3);
  });
  it('converts pitch-line velocity to ft/min (Shigley 10e Ex. 14-4: 801.1 ft/min)', () => {
    // d = 1.7 in, n = 1800 rpm → V = π d n / 12 = 801.1 ft/min
    const v = Math.PI * 1.7 * INCH * (1800 / 60);
    expect(toFtPerMin(v)).toBeCloseTo(801.1, 1);
  });
});
