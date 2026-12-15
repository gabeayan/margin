/**
 * Tabulated gear data. Each table carries its source.
 */

/**
 * Lewis form factor Y, 20° full-depth teeth, unit diametral pitch.
 * Source: Shigley 10e Table 14-2. Rack (N → ∞) = 0.485.
 */
export const LEWIS_Y: readonly [number, number][] = [
  [12, 0.245],
  [13, 0.261],
  [14, 0.277],
  [15, 0.29],
  [16, 0.296],
  [17, 0.303],
  [18, 0.309],
  [19, 0.314],
  [20, 0.322],
  [21, 0.328],
  [22, 0.331],
  [24, 0.337],
  [26, 0.346],
  [28, 0.353],
  [30, 0.359],
  [34, 0.371],
  [38, 0.384],
  [43, 0.397],
  [50, 0.409],
  [60, 0.422],
  [75, 0.435],
  [100, 0.447],
  [150, 0.46],
  [300, 0.472],
  [400, 0.48],
];
export const LEWIS_Y_RACK = 0.485;
export const LEWIS_Y_SOURCE = 'Shigley 10e Table 14-2';

/**
 * Bending geometry factor J for 20° full-depth spur teeth, load at the highest point of
 * single-tooth contact. Digitized from Shigley 10e Fig. 14-6 (DECISIONS E-001), about ±0.005.
 * NEEDS VERIFICATION: digitized chart values.
 * Rows: own tooth count N. Columns: mating gear tooth count (J_MATE_COLUMNS).
 */
export const J_MATE_COLUMNS: readonly number[] = [1000, 170, 85, 50, 35, 25, 17];
export const J_TABLE: readonly [number, readonly number[]][] = [
  [19, [0.338, 0.334, 0.33, 0.323, 0.319, 0.313, 0.306]],
  [20, [0.345, 0.341, 0.337, 0.33, 0.326, 0.319, 0.312]],
  [21, [0.353, 0.349, 0.344, 0.337, 0.332, 0.325, 0.318]],
  [22, [0.36, 0.355, 0.35, 0.343, 0.338, 0.331, 0.324]],
  [24, [0.373, 0.368, 0.362, 0.354, 0.348, 0.341, 0.333]],
  [26, [0.384, 0.379, 0.372, 0.365, 0.358, 0.35, 0.342]],
  [28, [0.394, 0.389, 0.381, 0.373, 0.366, 0.357, 0.35]],
  [30, [0.403, 0.397, 0.389, 0.381, 0.373, 0.364, 0.356]],
  [35, [0.422, 0.415, 0.405, 0.397, 0.388, 0.379, 0.37]],
  [40, [0.436, 0.428, 0.418, 0.409, 0.4, 0.39, 0.38]],
  [45, [0.448, 0.439, 0.428, 0.419, 0.409, 0.398, 0.388]],
  [50, [0.457, 0.448, 0.436, 0.427, 0.416, 0.405, 0.395]],
  [60, [0.472, 0.462, 0.448, 0.439, 0.427, 0.416, 0.405]],
  [80, [0.49, 0.479, 0.465, 0.454, 0.441, 0.43, 0.417]],
  [100, [0.501, 0.49, 0.475, 0.464, 0.45, 0.438, 0.425]],
  [125, [0.51, 0.498, 0.483, 0.471, 0.457, 0.445, 0.431]],
  [150, [0.516, 0.504, 0.488, 0.476, 0.461, 0.449, 0.435]],
  [200, [0.524, 0.511, 0.495, 0.483, 0.467, 0.455, 0.44]],
  [275, [0.53, 0.517, 0.5, 0.488, 0.472, 0.46, 0.445]],
  [400, [0.535, 0.522, 0.505, 0.492, 0.476, 0.464, 0.448]],
  [1000, [0.542, 0.529, 0.511, 0.498, 0.481, 0.469, 0.453]],
];
/**
 * Shigley 10e Fig. 14-6 lower curve (load at tip, one curve for any mate) used where the
 * single-contact curves end. Digitized, NEEDS VERIFICATION.
 */
export const J_LOW_N: readonly [number, number][] = [
  [12, 0.21],
  [13, 0.219],
  [14, 0.233],
  [15, 0.251],
  [16, 0.271],
  [17, 0.294],
];
export const J_SOURCE = 'Shigley 10e Fig. 14-6 (digitized; DECISIONS E-001)';

/** Standard tooth sizes. Source: Shigley 10e Table 13-2. */
export const STANDARD_PD_PER_IN: readonly number[] = [
  2, 2.25, 2.5, 3, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 120, 150, 200,
];
export const PREFERRED_MODULES_MM: readonly number[] = [
  1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50,
];
export const STANDARD_PITCH_SOURCE = 'Shigley 10e Table 13-2';

/**
 * Overload factor Ko. Source: Shigley 10e Fig. 14-17 table (AGMA 2001-D04 cl. 9 gives no values;
 * DECISIONS E-011). Rows: power source; columns: driven machine.
 */
export type ShockSource = 'uniform' | 'light' | 'medium';
export type ShockDriven = 'uniform' | 'moderate' | 'heavy';
export const KO_TABLE: Record<ShockSource, Record<ShockDriven, number>> = {
  uniform: { uniform: 1.0, moderate: 1.25, heavy: 1.75 },
  light: { uniform: 1.25, moderate: 1.5, heavy: 2.0 },
  medium: { uniform: 1.5, moderate: 1.75, heavy: 2.25 },
};
export const KO_SOURCE = 'Shigley 10e Fig. 14-17 (overload factor table)';

/** Reliability factor KR. Source: AGMA 2001-D04 Table 11. */
export const KR_TABLE: readonly [number, number][] = [
  [0.9999, 1.5],
  [0.999, 1.25],
  [0.99, 1.0],
  [0.9, 0.85],
  [0.5, 0.7],
];

/**
 * Mesh alignment empirical constants A, B, C (F in inches). Source: AGMA 2001-D04 Table 2
 * (follows AGMA where Shigley Table 14-9 differs; DECISIONS E-002).
 */
export type MeshCurve = 'open' | 'commercial' | 'precision' | 'extraPrecision';
export const CMA_CONSTANTS: Record<MeshCurve, { A: number; B: number; C: number; label: string }> =
  {
    open: { A: 0.247, B: 0.0167, C: -0.765e-4, label: 'Open gearing' },
    commercial: { A: 0.127, B: 0.0158, C: -1.093e-4, label: 'Commercial enclosed gear units' },
    precision: { A: 0.0675, B: 0.0128, C: -0.926e-4, label: 'Precision enclosed gear units' },
    extraPrecision: {
      A: 0.038,
      B: 0.0102,
      C: -0.822e-4,
      label: 'Extra precision enclosed gear units',
    },
  };

/**
 * Bearing equivalent radial load factors, deep-groove ball bearings.
 * Source: Shigley 10e Table 11-1. Columns: Fa/C0, e, Y2 (X1 = 1, Y1 = 0, X2 = 0.56).
 */
export const BEARING_XY_TABLE: readonly [number, number, number][] = [
  [0.014, 0.19, 2.3],
  [0.021, 0.21, 2.15],
  [0.028, 0.22, 1.99],
  [0.042, 0.24, 1.85],
  [0.056, 0.26, 1.71],
  [0.07, 0.27, 1.63],
  [0.084, 0.28, 1.55],
  [0.11, 0.3, 1.45],
  [0.17, 0.34, 1.31],
  [0.28, 0.38, 1.15],
  [0.42, 0.42, 1.04],
  [0.56, 0.44, 1.0],
];
export const BEARING_X2 = 0.56;

/** Weibull parameters for reliability-adjusted ball bearing life. Source: Shigley 10e Ex. 11-3. */
export const BEARING_WEIBULL = { x0: 0.02, thetaMinusX0: 4.439, b: 1.483 } as const;

/** Load-application factor guidance. Source: Shigley 10e Table 11-5. */
export const APPLICATION_FACTORS: readonly { label: string; range: [number, number] }[] = [
  { label: 'Precision gearing', range: [1.0, 1.1] },
  { label: 'Commercial gearing', range: [1.1, 1.3] },
  { label: 'Applications with poor bearing seals', range: [1.2, 1.2] },
  { label: 'Machinery with no impact', range: [1.0, 1.2] },
  { label: 'Machinery with light impact', range: [1.2, 1.5] },
  { label: 'Machinery with moderate impact', range: [1.5, 3.0] },
];
