/**
 * Module 2: spur gear bending and pitting per ANSI/AGMA 2001-D04.
 *
 * Fundamental formulas (dimensionally homogeneous, evaluated in SI with Pd = 1/m):
 * - Contact stress, AGMA Eq. 1:  sc = Cp √(Wt Ko Kv Ks (Km / (d F)) (Cf / I))
 * - Bending stress, AGMA Eq. 10: st = Wt Ko Kv Ks (Pd / F) (Km KB / J)
 * - Safety factors from AGMA Eqs. 4 and 13 (Shigley 10e Eqs. 14-41, 14-42):
 *   SH = (sac ZN CH / (KT KR)) / sc,   SF = (sat YN / (KT KR)) / st
 * - Transmitted load, AGMA Eq. 18: Wt = 2T / d
 * - Radial load, Shigley 10e §13-14: Wr = Wt tan φ
 */
import { findMaterial, customThroughHardened, type GearMaterial } from '../data/materials.js';
import type { GearMember, Stage } from '../design.js';
import { INCH, toRpm } from '../units.js';
import {
  bendingStressCycleFactor,
  dynamicFactor,
  elasticCoefficient,
  geometryFactorI,
  geometryFactorJ,
  hardnessRatioFactor,
  loadCycles,
  loadDistributionFactor,
  maxPitchLineVelocity,
  overloadFactor,
  pittingStressCycleFactor,
  reliabilityFactor,
  rimThicknessFactor,
  sizeFactor,
  temperatureFactor,
} from './factors.js';

export function resolveMaterial(member: GearMember): GearMaterial | null {
  if (member.materialId === 'custom') {
    if (member.customHB === null || member.customHB < 180 || member.customHB > 400) return null;
    return customThroughHardened(member.customHB, member.customGrade);
  }
  return findMaterial(member.materialId) ?? null;
}

export interface MemberRating {
  role: 'pinion' | 'gear';
  teeth: number;
  material: GearMaterial;
  diameter: number;
  Ks: number;
  KB: number;
  J: number;
  jFromChart: boolean;
  cycles: number;
  YN: number;
  ZN: number;
  CH: number;
  sat: number;
  sac: number;
  /** Bending stress, Pa */
  st: number;
  /** Contact stress, Pa */
  sc: number;
  SF: number;
  SH: number;
}

export interface StageRating {
  ok: true;
  dP: number;
  dG: number;
  gearRatio: number;
  Wt: number;
  Wr: number;
  vt: number;
  vtMax: number;
  Ko: number;
  Kv: number;
  km: ReturnType<typeof loadDistributionFactor>;
  I: number;
  Cp: number;
  KR: number;
  KT: number;
  Cf: number;
  chCase: ReturnType<typeof hardnessRatioFactor>;
  faceOverDiameter: number;
  pinion: MemberRating;
  gear: MemberRating;
}

export type StageRatingResult = StageRating | { ok: false; missing: string[] };

/**
 * Rate one stage for the pinion torque and speed of the design load case.
 * @param pinionTorque N·m on the pinion shaft
 * @param pinionSpeed rad/s of the pinion shaft
 */
export function rateStage(
  stage: Stage,
  pinionTorque: number,
  pinionSpeed: number,
): StageRatingResult {
  const missing: string[] = [];
  const mp = resolveMaterial(stage.pinion);
  const mg = resolveMaterial(stage.gear);
  if (!mp)
    missing.push(
      'Pinion material (choose one from the library or enter a hardness of 180–400 HB).',
    );
  if (!mg)
    missing.push('Gear material (choose one from the library or enter a hardness of 180–400 HB).');
  const KR = reliabilityFactor(stage.reliability);
  if (KR === null)
    missing.push(
      'Reliability must be one of the AGMA Table 11 values (0.5, 0.9, 0.99, 0.999, 0.9999).',
    );
  const KT = temperatureFactor(stage.above250F);
  if (KT === null)
    missing.push(
      'AGMA 2001-D04 cl. 19 gives no temperature factor above 250 °F (121 °C). Margin cannot rate gears that run hotter.',
    );
  const jP = stage.pinion.jOverride ?? geometryFactorJ(stage.pinionTeeth, stage.gearTeeth);
  const jG = stage.gear.jOverride ?? geometryFactorJ(stage.gearTeeth, stage.pinionTeeth);
  const twenty = Math.abs(stage.pressureAngle - (20 * Math.PI) / 180) < 1e-6;
  if ((!twenty || jP === null) && stage.pinion.jOverride === null)
    missing.push(
      'Pinion J: the chart covers 20° full-depth teeth with 12 or more teeth. Enter J from AGMA 908 or your gear supplier.',
    );
  if ((!twenty || jG === null) && stage.gear.jOverride === null)
    missing.push(
      'Gear J: the chart covers 20° full-depth teeth with 12 or more teeth. Enter J from AGMA 908 or your gear supplier.',
    );
  if (!(pinionTorque > 0) || !(pinionSpeed > 0))
    missing.push('Drivetrain inputs (torque and speed on this stage).');
  if (missing.length) return { ok: false, missing };

  const m = stage.module;
  const F = stage.faceWidth;
  const dP = stage.pinionTeeth * m;
  const dG = stage.gearTeeth * m;
  const mG = stage.gearTeeth / stage.pinionTeeth;
  const Wt = (2 * pinionTorque) / dP;
  const Wr = Wt * Math.tan(stage.pressureAngle);
  const vt = (dP / 2) * pinionSpeed;
  const Ko = stage.overloadOverride ?? overloadFactor(stage.overloadSource, stage.overloadDriven);
  const Kv = dynamicFactor(vt, stage.qualityAv);
  const km = loadDistributionFactor({
    faceWidth: F,
    pinionDiameter: dP,
    crowned: stage.crowned,
    s1OverS: stage.s1OverS,
    curve: stage.meshCurve,
    adjustedAtAssembly: stage.adjustedAtAssembly,
  });
  const I = geometryFactorI(stage.pressureAngle, mG);
  const Cp = elasticCoefficient(mp!.E, mp!.poisson, mg!.E, mg!.poisson);
  const Cf = stage.surfaceFactorCf;
  const lifeH = stage.life / 3600;
  const nP = loadCycles(lifeH, toRpm(pinionSpeed));
  const nG = nP / mG;
  const fpMicroIn =
    stage.pinion.surfaceFinishRa === null ? null : stage.pinion.surfaceFinishRa / (1e-6 * INCH);
  const chCase = hardnessRatioFactor({
    pinion: mp!,
    gear: mg!,
    gearRatio: mG,
    pinionFinishMicroInch: fpMicroIn,
  });

  const member = (
    role: 'pinion' | 'gear',
    teeth: number,
    mat: GearMaterial,
    mem: GearMember,
    J: number,
    cycles: number,
    CH: number,
  ): MemberRating => {
    const Ks = sizeFactor(stage.sizeFactorMode, F, m, teeth);
    const KB = rimThicknessFactor(mem.backupRatio);
    const st = ((Wt * Ko * Kv * Ks) / (F * m)) * ((km.Km * KB) / J);
    const sc = Cp * Math.sqrt(((Wt * Ko * Kv * Ks * km.Km) / (dP * F)) * (Cf / I));
    const YN = bendingStressCycleFactor(cycles, mat, stage.stressCycleCurve);
    const ZN = pittingStressCycleFactor(cycles, stage.stressCycleCurve);
    const SF = (mat.sat * YN) / (KT! * KR!) / st;
    const SH = (mat.sac * ZN * CH) / (KT! * KR!) / sc;
    return {
      role,
      teeth,
      material: mat,
      diameter: teeth * m,
      Ks,
      KB,
      J,
      jFromChart: mem.jOverride === null,
      cycles,
      YN,
      ZN,
      CH,
      sat: mat.sat,
      sac: mat.sac,
      st,
      sc,
      SF,
      SH,
    };
  };

  return {
    ok: true,
    dP,
    dG,
    gearRatio: mG,
    Wt,
    Wr,
    vt,
    vtMax: maxPitchLineVelocity(stage.qualityAv),
    Ko,
    Kv,
    km,
    I,
    Cp,
    KR: KR!,
    KT: KT!,
    Cf,
    chCase,
    faceOverDiameter: F / dP,
    pinion: member('pinion', stage.pinionTeeth, mp!, stage.pinion, jP!, nP, 1),
    gear: member('gear', stage.gearTeeth, mg!, stage.gear, jG!, nG, chCase.CH),
  };
}
