import { describe, expect, it } from 'vitest';
import {
  applyPatch,
  blankDesign,
  exampleDesign,
  getIn,
  importDesign,
  validateDesign,
  MATERIALS,
} from '../src/index.js';

describe('design model', () => {
  it('bundles a labelled example design', () => {
    const d = exampleDesign();
    expect(d.isExample).toBe(true);
    expect(d.name).toMatch(/Example/);
    expect(d.notes).toMatch(/illustration/i);
    expect(d.shafts.length).toBe(d.stages.length + 1);
    expect(validateDesign(d)).toEqual([]);
  });
  it('a blank design has no invented engine data', () => {
    const d = blankDesign();
    expect(d.drivetrain.engineTorque).toBeNull();
    expect(d.drivetrain.cvtLow).toBeNull();
    expect(d.drivetrain.beltEfficiency).toBeNull();
    expect(d.drivetrain.tireRadius).toBeNull();
  });
  it('gives plain-language validation messages', () => {
    const d = exampleDesign();
    d.stages[0]!.pinionTeeth = 8;
    d.drivetrain.beltEfficiency = 1.5;
    d.shafts[0]!.bearingB.position = d.shafts[0]!.bearingA.position;
    const msgs = validateDesign(d).map((i) => i.message);
    expect(msgs.some((m) => /at least 12/.test(m))).toBe(true);
    expect(msgs.some((m) => /between 0 and 1/.test(m))).toBe(true);
    expect(msgs.some((m) => /same position/.test(m))).toBe(true);
  });
  it('round-trips through JSON import', () => {
    const d = exampleDesign();
    const r = importDesign(JSON.stringify(d));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.design).toEqual(d);
  });
  it('rejects malformed imports without throwing', () => {
    for (const bad of [
      '',
      'not json',
      '[]',
      '{}',
      '{"schemaVersion":1}',
      '{"schemaVersion":99}',
      '{"schemaVersion":1,"drivetrain":{},"stages":[1],"shafts":[]}',
      'null',
    ]) {
      const r = importDesign(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(5);
    }
  });
  it('applies patches immutably', () => {
    const d = exampleDesign();
    const p = applyPatch(d, [{ path: ['stages', 1, 'faceWidth'], value: 0.04 }]);
    expect(getIn(p, ['stages', 1, 'faceWidth'])).toBe(0.04);
    expect(d.stages[1]!.faceWidth).toBe(0.025);
    expect(p.stages[0]).toBe(d.stages[0]);
  });
  it('every material has a source and needs-verification flag', () => {
    for (const m of MATERIALS) {
      expect(m.source).toMatch(/AGMA 2001-D04/);
      expect(m.needsVerification).toBe(true);
    }
  });
});
