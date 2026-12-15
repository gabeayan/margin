/**
 * Two-bearing shaft statics in two perpendicular planes.
 *
 * The shaft is a simply supported beam on bearings A and B (overhung loads allowed). For each
 * plane (x, y) of the end view: ΣF = 0 and ΣM_A = 0 give
 *   R_B = −Σ F_i (z_i − z_A) / (z_B − z_A),   R_A = −Σ F_i − R_B.
 * The radial reaction at a bearing is the vector sum √(R_x² + R_y²).
 * Source: static equilibrium, Shigley 10e §3-1 / §3-2; two-plane resolution as in Shigley 10e
 * Ex. 7-2 and §13-14 (spur gear force analysis).
 *
 * Gear mesh forces (Shigley 10e §13-14): on the gear the transmitted load Wt acts along the
 * pitch-line velocity and the radial load Wr = Wt tan φ points toward the gear centre. On the
 * pinion both are reversed (Newton's third law).
 */

export interface PlanarForce {
  label: string;
  /** Components in the end view, N (x right, y up) */
  fx: number;
  fy: number;
  /** Axial position along the shaft, m */
  z: number;
}

export interface Reactions {
  A: { fx: number; fy: number; radial: number };
  B: { fx: number; fy: number; radial: number };
}

export function solveReactions(forces: PlanarForce[], zA: number, zB: number): Reactions {
  const L = zB - zA;
  let sx = 0;
  let sy = 0;
  let mx = 0;
  let my = 0;
  for (const f of forces) {
    sx += f.fx;
    sy += f.fy;
    mx += f.fx * (f.z - zA);
    my += f.fy * (f.z - zA);
  }
  const bx = -mx / L;
  const by = -my / L;
  const ax = -sx - bx;
  const ay = -sy - by;
  return {
    A: { fx: ax, fy: ay, radial: Math.hypot(ax, ay) },
    B: { fx: bx, fy: by, radial: Math.hypot(bx, by) },
  };
}

/**
 * Forces of one mesh in the end view.
 * @param meshAngle direction from pinion centre to gear centre, rad
 * @param pinionCcw true when the pinion turns counter-clockwise in the end view
 * @returns force on the pinion and on the gear, N
 */
export function meshForces(
  Wt: number,
  Wr: number,
  meshAngle: number,
  pinionCcw: boolean,
): { onPinion: { fx: number; fy: number }; onGear: { fx: number; fy: number } } {
  const ux = Math.cos(meshAngle);
  const uy = Math.sin(meshAngle);
  // Velocity direction of the pinion at the contact point (ω × r, r = u r_p).
  const s = pinionCcw ? 1 : -1;
  const vx = -uy * s;
  const vy = ux * s;
  // The pinion drives: the gear pushes back on it against its motion; radial pushes it away from the gear.
  const onPinion = { fx: -Wt * vx - Wr * ux, fy: -Wt * vy - Wr * uy };
  return { onPinion, onGear: { fx: -onPinion.fx, fy: -onPinion.fy } };
}
