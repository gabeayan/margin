import { evaluateBearingChecks, shaftLoads, type ShaftLoads } from './bearing/checks.js';
import { validateDesign, type Design, type ValidationIssue } from './design.js';
import { evaluateDrivetrain, type DrivetrainResult } from './drivetrain/index.js';
import { evaluateGearChecks } from './gear/checks.js';
import { rateStage, type StageRatingResult } from './gear/rating.js';
import type { CheckResult, Status } from './result.js';

export interface Evaluation {
  drivetrain: DrivetrainResult;
  stageRatings: (StageRatingResult | null)[];
  shaftLoads: ShaftLoads[];
  checks: CheckResult[];
  issues: ValidationIssue[];
  summary: Record<Status, number>;
}

/** Run every module on a design. Never throws: invalid input gives incomplete checks. */
export function evaluate(design: Design): Evaluation {
  const issues = validateDesign(design);
  let drivetrain: DrivetrainResult;
  try {
    drivetrain = evaluateDrivetrain(design);
  } catch {
    drivetrain = {
      ok: false,
      missing: ['Drivetrain could not be evaluated.'],
      assumptions: [],
      low: null,
      high: null,
      design: null,
    };
  }
  const dc = issues.length === 0 ? drivetrain.design : null;
  const checks: CheckResult[] = [];
  const stageRatings: (StageRatingResult | null)[] = [];
  const blocked =
    issues.length > 0 ? ['Fix the input errors listed at the top of the page first.'] : null;
  design.stages.forEach((_, k) => {
    const T = dc?.shafts[k]?.torque ?? null;
    const w = dc?.shafts[k]?.speed ?? null;
    try {
      stageRatings.push(T !== null && w !== null ? rateStage(design.stages[k]!, T, w) : null);
      const cs = evaluateGearChecks(design, k, T, w);
      if (blocked) cs.forEach((c) => c.status === 'incomplete' && c.missing.unshift(...blocked));
      checks.push(...cs);
    } catch {
      stageRatings.push(null);
    }
  });
  let loads: ShaftLoads[] = [];
  try {
    loads = shaftLoads(design, dc);
    const bc = evaluateBearingChecks(design, dc, loads);
    if (blocked) bc.forEach((c) => c.status === 'incomplete' && c.missing.unshift(...blocked));
    checks.push(...bc);
  } catch {
    /* invalid geometry: bearing checks stay absent; validation lists the cause */
  }
  const summary: Record<Status, number> = { pass: 0, marginal: 0, fail: 0, incomplete: 0 };
  checks.forEach((c) => (summary[c.status] += 1));
  return { drivetrain, stageRatings, shaftLoads: loads, checks, issues, summary };
}
