import { defaultStage } from '@margin/engine';
import { describe, expect, it } from 'vitest';
import { gearboxRatio, gearTeethForRatio } from './gearbox';

describe('gearbox ratio helpers', () => {
  it('multiplies stage ratios (hand case: 55/17 × 47/15 = 10.137)', () => {
    const a = { ...defaultStage(0), pinionTeeth: 17, gearTeeth: 55 };
    const b = { ...defaultStage(1), pinionTeeth: 15, gearTeeth: 47 };
    expect(gearboxRatio([a, b])).toBeCloseTo((55 / 17) * (47 / 15), 12);
    expect(gearboxRatio([])).toBe(1);
  });
  it('picks the nearest whole gear tooth count for a typed ratio', () => {
    expect(gearTeethForRatio(3.2, 17)).toBe(54); // 54.4 → 54
    expect(gearTeethForRatio(2.98, 15)).toBe(45); // 44.7 → 45
    expect(gearTeethForRatio(0.5, 17)).toBe(17); // never smaller than the pinion
  });
});
