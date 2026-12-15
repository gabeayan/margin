import type { Quantity } from './units.js';

export type Status = 'pass' | 'marginal' | 'fail' | 'incomplete';
export type ModuleId = 'drivetrain' | 'gear' | 'bearing';

/** One line of "Show the math": equation, substituted values, result, source. */
export interface Working {
  label: string;
  equation: string;
  substituted: string;
  /** Result in SI (or dimensionless). */
  result: number;
  quantity: Quantity;
  source: string;
}

/** A needs-verification item that affects a result. */
export interface Flag {
  id: string;
  message: string;
}

/** A single change to a design: set the value at `path` (object keys / array indices). */
export interface PatchOp {
  path: (string | number)[];
  value: unknown;
}

export interface Fix {
  id: string;
  title: string;
  description: string;
  patch: PatchOp[];
  /** Predicted headline value of this check after the fix, from re-running the engine. */
  predicted: { value: number; status: Status; margin: number };
  /** Other effects worth knowing (e.g. the other safety factor). */
  sideEffects: string[];
}

export interface Headline {
  label: string;
  value: number;
  quantity: Quantity;
  target: number;
}

export interface CheckResult {
  id: string;
  module: ModuleId;
  title: string;
  subject: string;
  status: Status;
  headline: Headline;
  /** (value / target) − 1. Negative means the check fails. NaN when incomplete. */
  margin: number;
  working: Working[];
  assumptions: string[];
  flags: Flag[];
  fixes: Fix[];
  why: string;
  /** Plain-language reasons the check could not run. */
  missing: string[];
}

/**
 * Status rule (Margin UX rule, DECISIONS D-006 — not engineering data):
 * pass if value ≥ 1.10 × target; marginal if target ≤ value < 1.10 × target; fail below target.
 */
export const MARGINAL_BAND = 0.1;

export function statusFor(value: number, target: number): Status {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) {
    if (value === Infinity && target > 0) return 'pass';
    return 'incomplete';
  }
  if (value >= target * (1 + MARGINAL_BAND)) return 'pass';
  if (value >= target) return 'marginal';
  return 'fail';
}

export function marginFor(value: number, target: number): number {
  if (!(target > 0)) return NaN;
  if (value === Infinity) return Infinity;
  return value / target - 1;
}

/** Compact number formatting for substituted-value strings. */
export function fmt(x: number, sig = 4): string {
  if (!Number.isFinite(x)) return x > 0 ? '∞' : x < 0 ? '−∞' : '—';
  if (x === 0) return '0';
  const abs = Math.abs(x);
  if (abs >= 1e6 || abs < 1e-3) return x.toExponential(sig - 1).replace('e', '×10^');
  const digits = Math.max(0, sig - 1 - Math.floor(Math.log10(abs)));
  return Number(x.toFixed(Math.min(digits, 8))).toString();
}

export function incompleteCheck(
  base: Pick<CheckResult, 'id' | 'module' | 'title' | 'subject' | 'why'> & {
    headlineLabel: string;
    quantity?: Quantity;
    target: number;
  },
  missing: string[],
): CheckResult {
  return {
    id: base.id,
    module: base.module,
    title: base.title,
    subject: base.subject,
    status: 'incomplete',
    headline: {
      label: base.headlineLabel,
      value: NaN,
      quantity: base.quantity ?? 'none',
      target: base.target,
    },
    margin: NaN,
    working: [],
    assumptions: [],
    flags: [],
    fixes: [],
    why: base.why,
    missing,
  };
}
