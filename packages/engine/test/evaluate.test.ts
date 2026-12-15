import { describe, expect, it } from 'vitest';
import { applyPatch, blankDesign, evaluate, exampleDesign, findBearing } from '../src/index.js';

describe('evaluate (integration on the bundled example)', () => {
  const d = exampleDesign();
  const e = evaluate(d);
  it('runs every module and returns structured checks', () => {
    expect(e.issues).toEqual([]);
    expect(e.drivetrain.ok).toBe(true);
    expect(e.checks.filter((c) => c.module === 'gear')).toHaveLength(8);
    expect(e.checks.filter((c) => c.module === 'bearing')).toHaveLength(12);
    for (const c of e.checks) {
      expect(['pass', 'marginal', 'fail']).toContain(c.status);
      expect(c.working.length).toBeGreaterThan(2);
      expect(c.working.every((w) => w.source.length > 3)).toBe(true);
      expect(c.why.length).toBeGreaterThan(40);
      expect(c.assumptions.length).toBeGreaterThan(0);
    }
  });
  it('has a failing input bearing whose suggested swap passes', () => {
    const c = e.checks.find((x) => x.id.startsWith(`bearing-${d.shafts[0]!.id}-A-life`))!;
    expect(c.status).toBe('fail');
    expect(c.fixes.length).toBeGreaterThanOrEqual(2);
    const fix = c.fixes[0]!;
    expect(fix.predicted.status).not.toBe('fail');
    const after = evaluate(applyPatch(d, fix.patch));
    const c2 = after.checks.find((x) => x.id === c.id)!;
    expect(c2.status).toBe(fix.predicted.status);
    expect(c2.headline.value).toBeCloseTo(fix.predicted.value, 6);
    expect(findBearing(d.shafts[0]!.bearingA.designation)!.bore).toBe(
      findBearing(String(fix.patch[0]!.value))!.bore,
    );
  });
  it('has a failing gear check with face width and pitch fixes that predict correctly', () => {
    const c = e.checks.find((x) => x.module === 'gear' && x.status === 'fail')!;
    expect(c).toBeDefined();
    expect(c.fixes.length).toBeGreaterThanOrEqual(2);
    for (const fix of c.fixes) {
      const after = evaluate(applyPatch(d, fix.patch)).checks.find((x) => x.id === c.id)!;
      expect(after.headline.value).toBeCloseTo(fix.predicted.value, 9);
      expect(after.status).not.toBe('fail');
    }
    expect(c.fixes.some((f) => f.id === 'face-width')).toBe(true);
  });
  it('flags needs-verification data on results', () => {
    expect(e.checks.every((c) => c.flags.length > 0)).toBe(true);
  });
  it('never throws on a blank or broken design and marks checks incomplete', () => {
    const b = evaluate(blankDesign());
    expect(b.checks.every((c) => c.status === 'incomplete')).toBe(true);
    const broken = exampleDesign();
    (broken.stages[0] as unknown as Record<string, unknown>).faceWidth = 'abc';
    broken.shafts[1]!.bearingA.designation = 'nope';
    expect(() => evaluate(broken)).not.toThrow();
    expect(evaluate(broken).issues.length).toBeGreaterThan(0);
  });
  it('evaluates in well under 100 ms (bearing swap budget)', () => {
    const t0 = performance.now();
    for (let i = 0; i < 10; i++)
      evaluate(applyPatch(d, [{ path: ['shafts', 0, 'bearingA', 'designation'], value: '6203' }]));
    expect((performance.now() - t0) / 10).toBeLessThan(100);
  });
});
