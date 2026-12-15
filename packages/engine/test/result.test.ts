import { describe, expect, it } from 'vitest';
import { fmt, marginFor, statusFor } from '../src/result.js';

// Source: Margin status rule, DECISIONS D-006 (UX rule, not engineering data).
describe('status rule', () => {
  it('classifies pass, marginal, fail and incomplete', () => {
    expect(statusFor(2.2, 2)).toBe('pass');
    expect(statusFor(2.19, 2)).toBe('marginal');
    expect(statusFor(2, 2)).toBe('marginal');
    expect(statusFor(1.99, 2)).toBe('fail');
    expect(statusFor(NaN, 2)).toBe('incomplete');
    expect(statusFor(Infinity, 2)).toBe('pass');
  });
  it('computes margin as value/target − 1', () => {
    expect(marginFor(3, 2)).toBeCloseTo(0.5);
    expect(marginFor(1, 2)).toBeCloseTo(-0.5);
  });
  it('formats numbers', () => {
    expect(fmt(1234.567)).toBe('1235');
    expect(fmt(0.012345)).toBe('0.01235');
    expect(fmt(Infinity)).toBe('∞');
  });
});
