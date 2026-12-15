import type { Stage } from '@margin/engine';

/** Product of the stage ratios, N_gear / N_pinion (Shigley 10e Eq. 13-30). */
export function gearboxRatio(stages: Stage[]): number {
  return stages.reduce((r, s) => r * (s.gearTeeth / s.pinionTeeth), 1);
}

/**
 * Gear tooth count that gives the closest ratio to `ratio` with the stage's pinion. Rounding to a
 * whole tooth is required because the gear checks need real teeth (DECISIONS D-018).
 */
export function gearTeethForRatio(ratio: number, pinionTeeth: number): number {
  return Math.max(pinionTeeth, Math.round(ratio * pinionTeeth));
}
