/**
 * Deep-groove ball bearing library: SKF 60xx, 62xx, 63xx (open, basic design).
 * Values copied from SKF product pages, read 2026-12-15 (DECISIONS E-018).
 * Every entry is `verified: false` until a person checks it against the catalog
 * (docs/OPEN_ITEMS.md). Dimensions and ratings stored in SI.
 */

export interface BearingSpec {
  designation: string;
  series: '60' | '62' | '63';
  /** Bore d, m */
  bore: number;
  /** Outside diameter D, m */
  outerDiameter: number;
  /** Width B, m */
  width: number;
  /** Basic dynamic load rating C (C10), N */
  C: number;
  /** Basic static load rating C0, N */
  C0: number;
  /** Limiting speed, rev/min (SKF catalog) */
  limitingSpeedRpm: number;
  source: string;
  verified: false;
}

const url = (d: string): string =>
  `https://www.skf.com/group/products/rolling-bearings/ball-bearings/deep-groove-ball-bearings/productid-${d}`;

const b = (
  designation: string,
  dMm: number,
  DMm: number,
  BMm: number,
  CkN: number,
  C0kN: number,
  rpm: number,
): BearingSpec => ({
  designation,
  series: designation.slice(0, 2) as BearingSpec['series'],
  bore: dMm / 1000,
  outerDiameter: DMm / 1000,
  width: BMm / 1000,
  C: CkN * 1000,
  C0: C0kN * 1000,
  limitingSpeedRpm: rpm,
  source: url(designation),
  verified: false,
});

export const BEARINGS: readonly BearingSpec[] = [
  b('6000', 10, 26, 8, 4.75, 1.96, 40000),
  b('6001', 12, 28, 8, 5.4, 2.36, 38000),
  b('6002', 15, 32, 9, 5.85, 2.85, 32000),
  b('6003', 17, 35, 10, 6.37, 3.25, 28000),
  b('6004', 20, 42, 12, 9.95, 5, 24000),
  b('6005', 25, 47, 12, 11.9, 6.55, 20000),
  b('6006', 30, 55, 13, 13.8, 8.3, 17000),
  b('6007', 35, 62, 14, 16.8, 10.2, 15000),
  b('6008', 40, 68, 15, 17.8, 11, 14000),
  b('6009', 45, 75, 16, 22.1, 14.6, 12000),
  b('6010', 50, 80, 16, 22.9, 16, 11000),
  b('6200', 10, 30, 9, 5.4, 2.36, 36000),
  b('6201', 12, 32, 10, 7.28, 3.1, 32000),
  b('6202', 15, 35, 11, 8.06, 3.75, 28000),
  b('6203', 17, 40, 12, 9.95, 4.75, 24000),
  b('6204', 20, 47, 14, 13.5, 6.55, 20000),
  b('6205', 25, 52, 15, 14.8, 7.8, 18000),
  b('6206', 30, 62, 16, 20.3, 11.2, 15000),
  b('6207', 35, 72, 17, 27, 15.3, 13000),
  b('6208', 40, 80, 18, 32.5, 19, 11000),
  b('6209', 45, 85, 19, 35.1, 21.6, 11000),
  b('6210', 50, 90, 20, 37.1, 23.2, 10000),
  b('6300', 10, 35, 11, 8.52, 3.4, 32000),
  b('6301', 12, 37, 12, 10.1, 4.15, 28000),
  b('6302', 15, 42, 13, 11.9, 5.4, 24000),
  b('6303', 17, 47, 14, 14.3, 6.55, 22000),
  b('6304', 20, 52, 15, 16.8, 7.8, 19000),
  b('6305', 25, 62, 17, 23.4, 11.6, 16000),
  b('6306', 30, 72, 19, 29.6, 16, 13000),
  b('6307', 35, 80, 21, 35.1, 19, 12000),
  b('6308', 40, 90, 23, 42.3, 24, 11000),
  b('6309', 45, 100, 25, 55.3, 31.5, 9500),
  b('6310', 50, 110, 27, 65, 38, 8500),
];

export function findBearing(designation: string): BearingSpec | undefined {
  return BEARINGS.find((x) => x.designation === designation);
}
