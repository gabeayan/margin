import { fromPsi } from '../units.js';

/**
 * Gear material library (DECISIONS E-009, E-010).
 *
 * AGMA 2001-D04 ties allowable stress numbers to heat treatment, hardness and metallurgical
 * grade, not to the alloy name. The alloy is a label; the numbers come from:
 * - Through hardened: AGMA 2001-D04 Fig. 8 (sac) and Fig. 9 (sat), valid 180–400 HB.
 * - Carburized and hardened: AGMA 2001-D04 Table 3 (sac) and Table 4 (sat), 58–64 HRC
 *   surface per AGMA Table 9.
 * Hardness values offered are those the textbook lists for each alloy and heat treatment
 * (Shigley 10e Tables A-21 and A-23, 1 in round specimens). Real hardness depends on section
 * size and the heat treater, so every entry is flagged needs-verification.
 * Elastic properties: steel E = 30 × 10⁶ psi, ν = 0.30 (AGMA 2001-D04 cl. 12 example).
 */

export type Treatment = 'through' | 'carburized';

export interface GearMaterial {
  id: string;
  label: string;
  alloy: string;
  treatment: Treatment;
  /** Brinell hardness used by AGMA Figs. 8/9 (through hardened) or null (carburized). */
  hardnessHB: number | null;
  /** Display string for surface hardness. */
  hardnessLabel: string;
  grade: 1 | 2;
  /** Allowable contact stress number sac, Pa */
  sac: number;
  /** Allowable bending stress number sat, Pa */
  sat: number;
  /** Modulus of elasticity, Pa */
  E: number;
  poisson: number;
  /** Rank for "harder material" suggestions (higher is stronger in contact). */
  rank: number;
  source: string;
  needsVerification: true;
  verificationNote: string;
}

/** AGMA 2001-D04 Fig. 8: allowable contact stress number, through hardened steel, psi. */
export function sacThroughHardenedPsi(hb: number, grade: 1 | 2): number {
  return grade === 1 ? 322 * hb + 29100 : 349 * hb + 34300;
}

/** AGMA 2001-D04 Fig. 9: allowable bending stress number, through hardened steel, psi. */
export function satThroughHardenedPsi(hb: number, grade: 1 | 2): number {
  return grade === 1 ? 77.3 * hb + 12800 : 102 * hb + 16400;
}

/** AGMA 2001-D04 Table 3, carburized and hardened, sac (psi) by grade. */
export const SAC_CARBURIZED_PSI: Record<1 | 2, number> = { 1: 180000, 2: 225000 };
/** AGMA 2001-D04 Table 4, carburized and hardened, sat (psi) by grade (grade 2 base value). */
export const SAT_CARBURIZED_PSI: Record<1 | 2, number> = { 1: 55000, 2: 65000 };

const E_STEEL = fromPsi(30e6);
const NU_STEEL = 0.3;

function through(
  alloy: string,
  treatmentText: string,
  hb: number,
  hbSource: string,
  grade: 1 | 2 = 1,
): GearMaterial {
  return {
    id: `${alloy}-${hb}hb-g${grade}`.toLowerCase(),
    label: `${alloy} ${treatmentText}, ${hb} HB (grade ${grade})`,
    alloy,
    treatment: 'through',
    hardnessHB: hb,
    hardnessLabel: `${hb} HB`,
    grade,
    sac: fromPsi(sacThroughHardenedPsi(hb, grade)),
    sat: fromPsi(satThroughHardenedPsi(hb, grade)),
    E: E_STEEL,
    poisson: NU_STEEL,
    rank: sacThroughHardenedPsi(hb, grade),
    source: `Hardness: ${hbSource}. Allowables: AGMA 2001-D04 Fig. 8 (sac) and Fig. 9 (sat), grade ${grade}. E, ν: AGMA 2001-D04 cl. 12.`,
    needsVerification: true,
    verificationNote:
      'Hardness from textbook specimen data (1 in round). Confirm the hardness your heat treater can reach in your section size.',
  };
}

function carburized(alloy: string, grade: 1 | 2, alloySource: string): GearMaterial {
  return {
    id: `${alloy}-carb-g${grade}`.toLowerCase(),
    label: `${alloy} carburized and hardened, 58–64 HRC (grade ${grade})`,
    alloy,
    treatment: 'carburized',
    hardnessHB: null,
    hardnessLabel: '58–64 HRC case',
    grade,
    sac: fromPsi(SAC_CARBURIZED_PSI[grade]),
    sat: fromPsi(SAT_CARBURIZED_PSI[grade]),
    E: E_STEEL,
    poisson: NU_STEEL,
    rank: SAC_CARBURIZED_PSI[grade],
    source: `Alloy as a carburizing grade: ${alloySource}. Allowables: AGMA 2001-D04 Table 3 (sac) and Table 4 (sat), grade ${grade}; surface 58–64 HRC per Table 9. E, ν: AGMA 2001-D04 cl. 12.`,
    needsVerification: true,
    verificationNote:
      'Allowables assume the case depth, core hardness and quality requirements of AGMA 2001-D04 Table 9 are met. Confirm with your heat treater.',
  };
}

export const MATERIALS: readonly GearMaterial[] = [
  through('1045', 'Q&T', 225, 'Shigley 10e Table A-23'),
  through('1045', 'Q&T', 390, 'Shigley 10e Table A-23'),
  through('4140', 'Q&T 650 °C', 230, 'Shigley 10e Table A-21'),
  through('4140', 'Q&T 540 °C', 285, 'Shigley 10e Table A-21'),
  through('4140', 'Q&T 425 °C', 370, 'Shigley 10e Table A-21'),
  through('4340', 'Q&T 650 °C', 280, 'Shigley 10e Table A-21'),
  through('4340', 'Q&T 540 °C', 360, 'Shigley 10e Table A-21'),
  carburized('8620', 1, 'Shigley 10e §7-2 (carburizing grades)'),
  carburized('8620', 2, 'Shigley 10e §7-2 (carburizing grades)'),
  carburized('9310', 1, 'Dudley 2e §5.2.13; Shigley 10e Prob. 14-27'),
  carburized('9310', 2, 'Dudley 2e §5.2.13; Shigley 10e Prob. 14-27'),
];

export function findMaterial(id: string): GearMaterial | undefined {
  return MATERIALS.find((m) => m.id === id);
}

/** Build a through-hardened material at an arbitrary hardness (used for textbook test cases). */
export function customThroughHardened(hb: number, grade: 1 | 2 = 1): GearMaterial {
  return through('Steel', 'through hardened', hb, 'user-specified', grade);
}
