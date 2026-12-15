/**
 * Independent recomputation of 9 reference cases (3 gear, 3 bearing, 3 drivetrain) against the
 * engine (SPEC final review). The "independent" side never imports engine code: it either uses a
 * textbook's published answer or re-derives the result here from the cited equations, in the
 * units the source publishes them in. The engine is then run on the same inputs and the two are
 * compared. Exit code 1 if any value differs by more than its tolerance.
 *
 * Run: pnpm recompute
 */
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'margin-recompute-'));
const out = join(dir, 'engine.mjs');
await build({
  entryPoints: [join(root, 'packages/engine/src/index.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  logLevel: 'error',
});
const E = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

// ------------------------------------------------------------------ independent constants (US)
const INCH = 0.0254;
const LBF = 4.4482216152605;
const PSI = LBF / (INCH * INCH);
const RPM = (2 * Math.PI) / 60;
const HP = 745.69987158227;

let failures = 0;
const rows = [];
function compare(caseName, label, independent, engine, relTol) {
  const rel = Math.abs(engine / independent - 1);
  const ok = Number.isFinite(rel) && rel <= relTol;
  if (!ok) failures++;
  rows.push({
    case: caseName,
    value: label,
    independent: +independent.toPrecision(6),
    engine: +engine.toPrecision(6),
    'diff %': +(rel * 100).toFixed(3),
    'tol %': +(relTol * 100).toPrecision(2),
    result: ok ? 'ok' : 'MISMATCH',
  });
}

// ------------------------------------------------------------------ gear: independent AGMA
/**
 * AGMA 2001-D04 rating of a spur pair, US units throughout, written from the standard:
 * Eq. 18 (Wt), Eqs. 21–23 (Kv), Eqs. 37–42 + Table 2 (Km), Eq. 1 (sc), Eq. 10 (st),
 * Eqs. 4 and 13 with Table 11 (SF, SH), Figs. 17/18 upper curves for N ≥ 10⁷,
 * Figs. 8/9 (through-hardened allowables), Eqs. 32–33 (CH), Eq. 31 (Cp), Shigley 10e Eq. 14-23 (I).
 */
function agmaUS(p) {
  const { NP, NG, Pd, F, T_lbin, n_rpm, Av, Ko, crowned, curve, s1OverS, KR, JP, JG } = p;
  const dP = NP / Pd;
  const mG = NG / NP;
  const Wt = (2 * T_lbin) / dP;
  const vt = (Math.PI * dP * n_rpm) / 12; // ft/min
  const B = 0.25 * Math.pow(Av - 5, 0.667);
  const C = 50 + 56 * (1 - B);
  const Kv = Math.pow((C + Math.sqrt(vt)) / C, B);
  const fd = Math.max(F / (10 * dP), 0.05);
  const Cpf = F <= 1 ? fd - 0.025 : fd - 0.0375 + 0.0125 * F;
  const Cpm = s1OverS < 0.175 ? 1.0 : 1.1;
  const T2 = {
    open: [0.247, 0.0167, -0.765e-4],
    commercial: [0.127, 0.0158, -1.093e-4],
    precision: [0.0675, 0.0128, -0.926e-4],
  }[curve];
  const Cma = T2[0] + T2[1] * F + T2[2] * F * F;
  const Cmc = crowned ? 0.8 : 1.0;
  const Km = 1 + Cmc * (Cpf * Cpm + Cma * 1.0);
  const phi = (20 * Math.PI) / 180;
  const I = ((Math.cos(phi) * Math.sin(phi)) / 2) * (mG / (mG + 1));
  const Cp = Math.sqrt(1 / ((Math.PI * (2 * (1 - 0.3 * 0.3))) / 30e6));
  const Ks = 1;
  const stP = ((Wt * Ko * Kv * Ks * Pd) / F) * (Km / JP);
  const stG = ((Wt * Ko * Kv * Ks * Pd) / F) * (Km / JG);
  const sc = Cp * Math.sqrt((Wt * Ko * Kv * Ks * Km) / (dP * F) / I);
  const allow = (hb, g) =>
    g === 1
      ? { sat: 77.3 * hb + 12800, sac: 322 * hb + 29100 }
      : { sat: 102 * hb + 16400, sac: 349 * hb + 34300 };
  const aP = allow(p.HBP, p.grade);
  const aG = allow(p.HBG, p.grade);
  const NcP = p.cyclesP;
  const NcG = NcP / mG;
  const YN = (N) => 1.3558 * Math.pow(N, -0.0178);
  const ZN = (N) => 1.4488 * Math.pow(N, -0.023);
  const ratio = p.HBP / p.HBG;
  const Ap = ratio < 1.2 ? 0 : ratio > 1.7 ? 0.00698 : 0.00898 * ratio - 0.00829;
  const CH = 1 + Ap * (mG - 1);
  return {
    stP,
    stG,
    sc,
    SFP: (aP.sat * YN(NcP)) / KR / stP,
    SFG: (aG.sat * YN(NcG)) / KR / stG,
    SHP: (aP.sac * ZN(NcP)) / KR / sc,
    SHG: (aG.sac * ZN(NcG) * CH) / KR / sc,
  };
}

function engineStage(p) {
  const s = E.defaultStage(0);
  Object.assign(s, {
    pinionTeeth: p.NP,
    gearTeeth: p.NG,
    module: INCH / p.Pd,
    faceWidth: p.F * INCH,
    qualityAv: p.Av,
    overloadOverride: p.Ko,
    crowned: p.crowned,
    meshCurve: p.curve,
    adjustedAtAssembly: false,
    s1OverS: p.s1OverS,
    sizeFactorMode: 'unity',
    life: (p.cyclesP / (60 * p.n_rpm)) * 3600,
    reliability: p.R,
    stressCycleCurve: 'upper',
    above250F: false,
    surfaceFactorCf: 1,
  });
  s.pinion = {
    ...s.pinion,
    materialId: 'custom',
    customHB: p.HBP,
    customGrade: p.grade,
    jOverride: p.JP,
  };
  s.gear = {
    ...s.gear,
    materialId: 'custom',
    customHB: p.HBG,
    customGrade: p.grade,
    jOverride: p.JG,
  };
  const r = E.rateStage(s, p.T_lbin * LBF * INCH, p.n_rpm * RPM);
  if (!r.ok) throw new Error(`engine refused ${p.name}: ${r.missing.join('; ')}`);
  return r;
}

function gearCase(name, p) {
  const r = engineStage(p);
  const ind = agmaUS(p);
  compare(name, 'σt pinion (psi)', ind.stP, r.pinion.st / PSI, 1e-3);
  compare(name, 'σt gear (psi)', ind.stG, r.gear.st / PSI, 1e-3);
  compare(name, 'SF pinion', ind.SFP, r.pinion.SF, 1e-3);
  compare(name, 'SF gear', ind.SFG, r.gear.SF, 1e-3);
  compare(name, 'SH pinion', ind.SHP, r.pinion.SH, 1e-3);
  compare(name, 'SH gear', ind.SHG, r.gear.SH, 1e-3);
}

// G1: Shigley 10e Ex. 14-4, the book's published answers. Book uses Cp 2300 (rounded), so 1 %.
// Ex. 14-4 uses the Lewis size factor; Ks there is 1.043 (P), 1.052 (G). Rate with Lewis to match.
{
  const s = E.defaultStage(0);
  Object.assign(s, {
    pinionTeeth: 17,
    gearTeeth: 52,
    module: INCH / 10,
    faceWidth: 1.5 * INCH,
    qualityAv: 11,
    overloadSource: 'uniform',
    overloadDriven: 'uniform',
    crowned: false,
    meshCurve: 'commercial',
    s1OverS: 0,
    sizeFactorMode: 'lewis',
    life: (1e8 / (60 * 1800)) * 3600,
    reliability: 0.9,
    stressCycleCurve: 'upper',
  });
  s.pinion = { ...s.pinion, materialId: 'custom', customHB: 240, customGrade: 1, jOverride: 0.3 };
  s.gear = { ...s.gear, materialId: 'custom', customHB: 200, customGrade: 1, jOverride: 0.4 };
  const r = E.rateStage(s, (4 * HP) / (1800 * RPM), 1800 * RPM);
  const book = { stP: 6417, stG: 4854, SFP: 5.62, SFG: 6.82, SHP: 1.69, SHG: 1.52 };
  const n = 'G1 Shigley Ex 14-4';
  compare(n, 'σt pinion (psi)', book.stP, r.pinion.st / PSI, 0.01);
  compare(n, 'σt gear (psi)', book.stG, r.gear.st / PSI, 0.01);
  compare(n, 'SF pinion', book.SFP, r.pinion.SF, 0.01);
  compare(n, 'SF gear', book.SFG, r.gear.SF, 0.01);
  compare(n, 'SH pinion', book.SHP, r.pinion.SH, 0.01);
  compare(n, 'SH gear', book.SHG, r.gear.SH, 0.01);
}

// G2: 18/54, Pd 8, F 1.25 in, grade 2, HB ratio 1.28 (CH active), Ko 1.25, R 0.99, commercial.
gearCase('G2 hand AGMA', {
  name: 'G2',
  NP: 18,
  NG: 54,
  Pd: 8,
  F: 1.25,
  T_lbin: 900,
  n_rpm: 1000,
  Av: 10,
  Ko: 1.25,
  crowned: false,
  curve: 'commercial',
  s1OverS: 0,
  R: 0.99,
  KR: 1.0,
  JP: 0.33,
  JG: 0.42,
  HBP: 320,
  HBG: 250,
  grade: 2,
  cyclesP: 1e8,
});

// G3: 20/50, Pd 12, F 0.75 in (F ≤ 1 branch of Cpf), crowned (Cmc 0.8), precision curve,
// S1/S 0.2 (Cpm 1.1), grade 1, HB ratio 1.17 (A' = 0), R 0.9, 10⁹ pinion cycles.
gearCase('G3 hand AGMA', {
  name: 'G3',
  NP: 20,
  NG: 50,
  Pd: 12,
  F: 0.75,
  T_lbin: 250,
  n_rpm: 3000,
  Av: 8,
  Ko: 1.5,
  crowned: true,
  curve: 'precision',
  s1OverS: 0.2,
  R: 0.9,
  KR: 0.85,
  JP: 0.34,
  JG: 0.4,
  HBP: 350,
  HBG: 300,
  grade: 1,
  cyclesP: 1e9,
});

// ------------------------------------------------------------------ bearings
// B1: Shigley 10e Ex. 11-4, published: Fe 890.8 lbf (Fa 400, Fr 500, C0 4450), L10 at 720 rpm
// with C10 7900 lbf: book 16 150 h.
{
  const eq = E.equivalentLoad(500, 400, 4450, 1);
  compare('B1 Shigley Ex 11-4', 'Fe (lbf)', 890.8, eq.Fe, 0.002);
  compare('B1 Shigley Ex 11-4', 'L10 (h)', 16150, E.l10Hours(7900, eq.Fe, 720), 0.005);
}
// B2: pure radial, Shigley Eq. 11-3 by hand: L10 = (C/F)³·10⁶/(60 n); Weibull factor Eq. 11-9 at
// R = 0.95; static P0 = Fr (MH 27e Eqs. 24–25 with Fa = 0).
{
  const Fr = 3000;
  const C = 14000;
  const n = 1500;
  const L10 = (Math.pow(C / Fr, 3) * 1e6) / (60 * n);
  const xR = 0.02 + 4.439 * Math.pow(Math.log(1 / 0.95), 1 / 1.483);
  compare(
    'B2 hand radial',
    'L10 (h)',
    L10,
    E.l10Hours(C, E.equivalentLoad(Fr, 0, 6950).Fe, n),
    1e-9,
  );
  compare('B2 hand radial', 'life factor R 0.95', xR, E.reliabilityLifeFactor(0.95), 1e-9);
  compare('B2 hand radial', 'P0 (N)', Fr, E.staticEquivalentLoad(Fr, 0), 1e-12);
}
// B3: combined load at a Table 11-1 row (Fa/C0 = 0.17: e 0.34, X2 0.56, Y2 1.31), so no
// interpolation is involved; Fa/Fr = 0.67 > e. P0 = max(0.6 Fr + 0.5 Fa, Fr) per MH 27e.
{
  const Fr = 2000;
  const Fa = 1340;
  const C0 = Fa / 0.17;
  const C = 14000;
  const n = 900;
  const Fe = 0.56 * Fr + 1.31 * Fa;
  const eq = E.equivalentLoad(Fr, Fa, C0, 1);
  compare('B3 hand combined', 'Fe (N)', Fe, eq.Fe, 1e-9);
  compare(
    'B3 hand combined',
    'L10 (h)',
    (Math.pow(C / Fe, 3) * 1e6) / (60 * n),
    E.l10Hours(C, eq.Fe, n),
    1e-9,
  );
  compare(
    'B3 hand combined',
    'P0 (N)',
    Math.max(0.6 * Fr + 0.5 * Fa, Fr),
    E.staticEquivalentLoad(Fr, Fa),
    1e-12,
  );
}

// ------------------------------------------------------------------ drivetrain
/**
 * Hand train calculation (Shigley 10e Eqs. 13-30, 13-31 and H = Tω): torque multiplies by each
 * reduction and efficiency, speed divides by each reduction; v = ω_wheel r; F = T_wheel / r.
 */
function trainHand(d, cvt, Te, ne_rpm) {
  let T = Te * cvt * d.belt;
  let n = ne_rpm / cvt;
  for (const [np, ng, eta] of d.stages) {
    T *= (ng / np) * eta;
    n *= np / ng;
  }
  const Tw = T * d.fd * d.fdEta;
  const nw = n / d.fd;
  const v = nw * RPM * d.r;
  return { Tout: T, nout: n, Tw, v, Ft: Tw / d.r };
}

function drivetrainCase(name, d) {
  const des = E.exampleDesign();
  Object.assign(des.drivetrain, {
    engineTorque: d.Te,
    engineTorqueSpeed: d.nTe * RPM,
    engineMaxSpeed: d.nMax * RPM,
    torqueCurve: [],
    cvtLow: d.low,
    cvtHigh: d.high,
    beltEfficiency: d.belt,
    finalDriveRatio: d.fd,
    finalDriveEfficiency: d.fdEta,
    tireRadius: d.r,
  });
  des.stages = des.stages.slice(0, d.stages.length);
  d.stages.forEach(([np, ng, eta], i) => {
    Object.assign(des.stages[i], { pinionTeeth: np, gearTeeth: ng, meshEfficiency: eta });
  });
  des.shafts = des.shafts.slice(0, d.stages.length + 1);
  const res = E.evaluateDrivetrain(des);
  if (!res.ok) throw new Error(`${name}: ${res.missing.join('; ')}`);
  const lo = trainHand(d, d.low, d.Te, d.nTe);
  const L = res.low;
  compare(name, 'low: output torque (N·m)', lo.Tout, L.shafts.at(-1).torque, 1e-9);
  compare(name, 'low: output speed (rpm)', lo.nout, L.shafts.at(-1).speed / RPM, 1e-9);
  compare(name, 'low: axle torque (N·m)', lo.Tw, L.wheelTorque, 1e-9);
  compare(name, 'low: tractive force (N)', lo.Ft, L.tractiveForce, 1e-9);
  // CVT high: the engine is at its governed speed. With no torque curve Margin carries the peak
  // torque to that point (a conservative stated assumption, DECISIONS.md), so the hand case does too.
  const hi = trainHand(d, d.high, d.Te, d.nMax);
  compare(name, 'high: vehicle speed (m/s)', hi.v, res.high.vehicleSpeed, 1e-9);
  compare(name, 'high: output speed (rpm)', hi.nout, res.high.shafts.at(-1).speed / RPM, 1e-9);
}

drivetrainCase('D1 two-stage', {
  Te: 18.6,
  nTe: 2600,
  nMax: 3800,
  low: 3.0,
  high: 0.9,
  belt: 0.85,
  fd: 1,
  fdEta: 1,
  r: 0.2921,
  stages: [
    [17, 55, 0.98],
    [15, 47, 0.98],
  ],
});
drivetrainCase('D2 single stage + chain', {
  Te: 25,
  nTe: 3000,
  nMax: 4000,
  low: 3.5,
  high: 0.75,
  belt: 0.9,
  fd: 2.5,
  fdEta: 0.97,
  r: 0.3,
  stages: [[14, 70, 0.97]],
});
drivetrainCase('D3 two-stage, ideal', {
  Te: 20,
  nTe: 2800,
  nMax: 3600,
  low: 2.8,
  high: 1.0,
  belt: 1,
  fd: 1,
  fdEta: 1,
  r: 0.28,
  stages: [
    [20, 60, 1],
    [18, 54, 1],
  ],
});

console.table(rows);
console.log(
  failures
    ? `\n${failures} value(s) outside tolerance.`
    : `\nAll ${rows.length} values agree (9 cases).`,
);
process.exit(failures ? 1 : 0);
