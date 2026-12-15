import { describe, expect, it } from 'vitest';
import { formatNumber, parseNumber, show, unitFor } from './units';

describe('UI unit helpers', () => {
  const metric = { system: 'metric' as const, overrides: {} };
  it('uses the system default unless a field overrides it (mixed units)', () => {
    expect(unitFor(metric, 'drivetrain.engineTorque', 'torque')).toBe('N·m');
    expect(unitFor({ system: 'imperial', overrides: {} }, 'x', 'torque')).toBe('lbf·ft');
    expect(unitFor({ system: 'metric', overrides: { x: 'lbf·ft' } }, 'x', 'torque')).toBe('lbf·ft');
    expect(unitFor({ system: 'metric', overrides: { x: 'bogus' } }, 'x', 'torque')).toBe('N·m');
  });
  it('formats SI values in display units (1 lbf·ft = 1.355818 N·m exactly by definition)', () => {
    expect(show({ system: 'imperial', overrides: {} }, 1.3558179483314, 'torque')).toBe('1 lbf·ft');
    expect(show(metric, 7200, 'time')).toBe('2 h');
    expect(show(metric, 0.025, 'length')).toBe('25 mm');
  });
  it('parses user numbers safely', () => {
    expect(parseNumber(' 18.6 ')).toBe(18.6);
    expect(parseNumber('1,200')).toBe(1200);
    expect(parseNumber('')).toBeNull();
    expect(Number.isNaN(parseNumber('abc'))).toBe(true);
    expect(Number.isNaN(parseNumber('1.2.3'))).toBe(true);
    expect(parseNumber('2e3')).toBe(2000);
  });
  it('formats numbers', () => {
    expect(formatNumber(1234.5)).toBe('1,235');
    expect(formatNumber(0.0123456)).toBe('0.01235');
  });
});
