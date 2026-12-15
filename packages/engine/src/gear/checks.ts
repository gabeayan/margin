import { MATERIALS } from '../data/materials.js';
import {
  CMA_CONSTANTS,
  J_SOURCE,
  KO_SOURCE,
  PREFERRED_MODULES_MM,
  STANDARD_PD_PER_IN,
  STANDARD_PITCH_SOURCE,
} from '../data/gear-tables.js';
import type { Design, Stage } from '../design.js';
import {
  fmt,
  incompleteCheck,
  marginFor,
  statusFor,
  type CheckResult,
  type Fix,
  type Flag,
  type Working,
} from '../result.js';
import { INCH, MM, toFtPerMin, toInches, toPsi, toRpm } from '../units.js';
import { rateStage, type MemberRating, type StageRating } from './rating.js';

type Kind = 'bending' | 'contact';
type Role = 'pinion' | 'gear';

const WHY: Record<Kind, string> = {
  bending:
    'Every time a tooth goes through the mesh it is bent like a short cantilever beam. Repeated bending can start a fatigue crack at the root fillet, and a cracked tooth breaks off without warning. The bending safety factor compares the root stress with what the material can survive for your number of cycles.',
  contact:
    'Where two teeth touch, the contact patch is tiny, so the surface stress is very high. Millions of repeats make small pits flake out of the tooth face (pitting). The gear gets noisy and rough and eventually fails. Contact stress grows only with the square root of load, so the contact safety factor reacts more slowly than bending.',
};

function memberOf(r: StageRating, role: Role): MemberRating {
  return role === 'pinion' ? r.pinion : r.gear;
}

function value(r: StageRating, role: Role, kind: Kind): number {
  const m = memberOf(r, role);
  return kind === 'bending' ? m.SF : m.SH;
}

function workingFor(
  stage: Stage,
  r: StageRating,
  role: Role,
  kind: Kind,
  T: number,
  w: number,
): Working[] {
  const m = memberOf(r, role);
  const W: Working[] = [];
  const add = (x: Working): void => {
    W.push(x);
  };
  const isMod = stage.pitchSystem === 'module';
  add({
    label: 'Pinion pitch diameter',
    equation: isMod ? 'd_P = N_P · m' : 'd_P = N_P / P_d',
    substituted: isMod
      ? `${stage.pinionTeeth} × ${fmt(stage.module / MM)} mm`
      : `${stage.pinionTeeth} / ${fmt(1 / toInches(stage.module))} teeth/in`,
    result: r.dP,
    quantity: 'length',
    source: 'Shigley 10e §13-3 (d = N/P = N m)',
  });
  add({
    label: 'Transmitted (tangential) load',
    equation: 'W_t = 2T / d_P',
    substituted: `2 × ${fmt(T)} N·m / ${fmt(r.dP)} m`,
    result: r.Wt,
    quantity: 'force',
    source: 'AGMA 2001-D04 Eq. 18',
  });
  add({
    label: 'Pitch-line velocity',
    equation: 'v_t = ω d_P / 2',
    substituted: `${fmt(w)} rad/s (${fmt(toRpm(w))} rpm) × ${fmt(r.dP)} m / 2 = ${fmt(toFtPerMin(r.vt))} ft/min`,
    result: r.vt,
    quantity: 'velocity',
    source: 'AGMA 2001-D04 Eq. 18 (v_t = π d n)',
  });
  add({
    label: 'Overload factor',
    equation:
      stage.overloadOverride === null
        ? 'K_o from table (power source × driven machine)'
        : 'K_o (user value)',
    substituted:
      stage.overloadOverride === null
        ? `${stage.overloadSource} source, ${stage.overloadDriven} driven machine`
        : `K_o = ${fmt(stage.overloadOverride)}`,
    result: r.Ko,
    quantity: 'none',
    source:
      stage.overloadOverride === null
        ? `${KO_SOURCE}; AGMA 2001-D04 cl. 9`
        : 'User value; AGMA 2001-D04 cl. 9',
  });
  const B = 0.25 * Math.pow(stage.qualityAv - 5, 0.667);
  const C = 50 + 56 * (1 - B);
  add({
    label: 'Dynamic factor',
    equation:
      'K_v = ((C + √v_t) / C)^B,  B = 0.25(A_v − 5)^0.667,  C = 50 + 56(1 − B),  v_t in ft/min',
    substituted: `A_v = ${stage.qualityAv}: B = ${fmt(B)}, C = ${fmt(C)}; K_v = ((${fmt(C)} + √${fmt(toFtPerMin(r.vt))}) / ${fmt(C)})^${fmt(B)}`,
    result: r.Kv,
    quantity: 'none',
    source: 'AGMA 2001-D04 Eqs. 21–23',
  });
  add({
    label: 'Size factor',
    equation:
      stage.sizeFactorMode === 'unity' ? 'K_s = 1' : 'K_s = 1.192 (F √Y / P_d)^0.0535, at least 1',
    substituted:
      stage.sizeFactorMode === 'unity'
        ? 'Unity, as AGMA permits for most gears'
        : `F = ${fmt(toInches(stage.faceWidth))} in, P_d = ${fmt(1 / toInches(stage.module))} teeth/in, N = ${m.teeth}`,
    result: m.Ks,
    quantity: 'none',
    source:
      stage.sizeFactorMode === 'unity'
        ? 'AGMA 2001-D04 cl. 20.2'
        : 'Shigley 10e §14-10 Eq. (a), Table 14-2',
  });
  const k = r.km;
  add({
    label: 'Load distribution factor',
    equation: 'K_m = 1 + C_mc (C_pf C_pm + C_ma C_e)',
    substituted: `1 + ${fmt(k.Cmc)} × (${fmt(k.Cpf)} × ${fmt(k.Cpm)} + ${fmt(k.Cma)} × ${fmt(k.Ce)})  [F = ${fmt(toInches(stage.faceWidth))} in, F/(10d) = ${fmt(stage.faceWidth / (10 * r.dP))}, ${CMA_CONSTANTS[stage.meshCurve].label}]`,
    result: k.Km,
    quantity: 'none',
    source: 'AGMA 2001-D04 Eqs. 37–42, Table 2',
  });
  if (kind === 'bending') {
    add({
      label: 'Rim thickness factor',
      equation: 'K_B = 1.6 ln(2.242 / m_B) for m_B < 1.2, else 1',
      substituted:
        stage[role].backupRatio === null
          ? 'Solid blank: K_B = 1'
          : `m_B = ${fmt(stage[role].backupRatio!)}`,
      result: m.KB,
      quantity: 'none',
      source: 'AGMA 2001-D04 Eq. 17 (annex B); Shigley 10e Eq. 14-40',
    });
    add({
      label: 'Bending geometry factor',
      equation: m.jFromChart ? 'J from chart (own teeth, mating teeth)' : 'J (user value)',
      substituted: m.jFromChart
        ? `N = ${m.teeth}, mate = ${role === 'pinion' ? stage.gearTeeth : stage.pinionTeeth}`
        : `J = ${fmt(m.J)}`,
      result: m.J,
      quantity: 'none',
      source: m.jFromChart ? J_SOURCE : 'User value (AGMA 2001-D04 cl. 6.3 refers to AGMA 908)',
    });
    add({
      label: 'Bending stress',
      equation: 's_t = W_t K_o K_v K_s (P_d / F) (K_m K_B / J)',
      substituted: `${fmt(r.Wt)} N × ${fmt(r.Ko)} × ${fmt(r.Kv)} × ${fmt(m.Ks)} / (${fmt(stage.faceWidth)} m × ${fmt(stage.module)} m) × ${fmt(k.Km)} × ${fmt(m.KB)} / ${fmt(m.J)}  (= ${fmt(toPsi(m.st))} psi)`,
      result: m.st,
      quantity: 'stress',
      source: 'AGMA 2001-D04 Eq. 10',
    });
    add({
      label: 'Load cycles',
      equation: role === 'pinion' ? 'N = 60 L n' : 'N_G = N_P / m_G',
      substituted:
        role === 'pinion'
          ? `60 × ${fmt(stage.life / 3600)} h × ${fmt(toRpm(w))} rpm`
          : `${fmt(r.pinion.cycles)} / ${fmt(r.gearRatio)}`,
      result: m.cycles,
      quantity: 'none',
      source: 'AGMA 2001-D04 Eq. 48',
    });
    add({
      label: 'Bending stress cycle factor',
      equation:
        m.cycles > 3e6
          ? stage.stressCycleCurve === 'upper'
            ? 'Y_N = 1.3558 N^−0.0178'
            : 'Y_N = 1.6831 N^−0.0323'
          : 'Y_N from material curve (10³ to 3×10⁶ cycles)',
      substituted: `N = ${fmt(m.cycles)}, ${m.material.hardnessLabel}`,
      result: m.YN,
      quantity: 'none',
      source: 'AGMA 2001-D04 Fig. 18 (DECISIONS E-007)',
    });
    add({
      label: 'Allowable bending stress number',
      equation:
        m.material.treatment === 'through'
          ? m.material.grade === 1
            ? 's_at = 77.3 HB + 12 800 psi'
            : 's_at = 102 HB + 16 400 psi'
          : 's_at from table (carburized)',
      substituted:
        m.material.treatment === 'through'
          ? `HB = ${m.material.hardnessHB}`
          : `grade ${m.material.grade}`,
      result: m.sat,
      quantity: 'stress',
      source: m.material.treatment === 'through' ? 'AGMA 2001-D04 Fig. 9' : 'AGMA 2001-D04 Table 4',
    });
    add({
      label: 'Bending safety factor',
      equation: 'S_F = (s_at Y_N / (K_T K_R)) / s_t',
      substituted: `(${fmt(toPsi(m.sat))} psi × ${fmt(m.YN)} / (${fmt(r.KT)} × ${fmt(r.KR)})) / ${fmt(toPsi(m.st))} psi`,
      result: m.SF,
      quantity: 'none',
      source: 'AGMA 2001-D04 Eq. 13; Shigley 10e Eq. 14-41; K_R Table 11, K_T cl. 19',
    });
  } else {
    add({
      label: 'Pitting geometry factor',
      equation: 'I = (cos φ sin φ / 2) · m_G / (m_G + 1)',
      substituted: `φ = 20°, m_G = ${fmt(r.gearRatio)}`,
      result: r.I,
      quantity: 'none',
      source: 'Shigley 10e Eq. 14-23 (m_N = 1 for spur gears)',
    });
    add({
      label: 'Elastic coefficient',
      equation: 'C_p = √(1 / (π [(1 − ν_P²)/E_P + (1 − ν_G²)/E_G]))',
      substituted: `E = ${fmt(m.material.E / 1e9)} GPa, ν = ${m.material.poisson} (= ${fmt(r.Cp / Math.sqrt(6894.757))} √psi)`,
      result: r.Cp,
      quantity: 'none',
      source: 'AGMA 2001-D04 Eq. 31',
    });
    add({
      label: 'Contact stress',
      equation: 's_c = C_p √(W_t K_o K_v K_s (K_m / (d_P F)) (C_f / I))',
      substituted: `${fmt(r.Cp)} √(${fmt(r.Wt)} × ${fmt(r.Ko)} × ${fmt(r.Kv)} × ${fmt(m.Ks)} × ${fmt(k.Km)} / (${fmt(r.dP)} × ${fmt(stage.faceWidth)}) × ${fmt(r.Cf)} / ${fmt(r.I)})  (= ${fmt(toPsi(m.sc))} psi)`,
      result: m.sc,
      quantity: 'stress',
      source: 'AGMA 2001-D04 Eq. 1; C_f per cl. 13',
    });
    add({
      label: 'Load cycles',
      equation: role === 'pinion' ? 'N = 60 L n' : 'N_G = N_P / m_G',
      substituted:
        role === 'pinion'
          ? `60 × ${fmt(stage.life / 3600)} h × ${fmt(toRpm(w))} rpm`
          : `${fmt(r.pinion.cycles)} / ${fmt(r.gearRatio)}`,
      result: m.cycles,
      quantity: 'none',
      source: 'AGMA 2001-D04 Eq. 48',
    });
    add({
      label: 'Pitting stress cycle factor',
      equation:
        m.cycles > 1e7 && stage.stressCycleCurve === 'upper'
          ? 'Z_N = 1.4488 N^−0.023'
          : 'Z_N = 2.466 N^−0.056 (constant below 10⁴)',
      substituted: `N = ${fmt(m.cycles)}`,
      result: m.ZN,
      quantity: 'none',
      source: 'AGMA 2001-D04 Fig. 17 (DECISIONS E-007)',
    });
    if (role === 'gear')
      add({
        label: 'Hardness ratio factor',
        equation:
          r.chCase.case === 'through'
            ? 'C_H = 1 + A (m_G − 1),  A = 0.00898 (HB_P/HB_G) − 0.00829 (limits 0 and 0.00698)'
            : r.chCase.case === 'surface'
              ? 'C_H = 1 + B (450 − HB_G),  B = 0.00075 e^(−0.0112 f_p)'
              : 'C_H = 1',
        substituted:
          r.chCase.case === 'through'
            ? `HB_P/HB_G = ${fmt((r.pinion.material.hardnessHB ?? 0) / (r.gear.material.hardnessHB ?? 1))}, A = ${fmt(r.chCase.A ?? 0)}`
            : r.chCase.case === 'surface'
              ? `B = ${fmt(r.chCase.B ?? 0)}, HB_G = ${r.gear.material.hardnessHB}`
              : 'No work-hardening credit for this material pair',
        result: m.CH,
        quantity: 'none',
        source: 'AGMA 2001-D04 cl. 14, Eqs. 32–35',
      });
    add({
      label: 'Allowable contact stress number',
      equation:
        m.material.treatment === 'through'
          ? m.material.grade === 1
            ? 's_ac = 322 HB + 29 100 psi'
            : 's_ac = 349 HB + 34 300 psi'
          : 's_ac from table (carburized)',
      substituted:
        m.material.treatment === 'through'
          ? `HB = ${m.material.hardnessHB}`
          : `grade ${m.material.grade}`,
      result: m.sac,
      quantity: 'stress',
      source: m.material.treatment === 'through' ? 'AGMA 2001-D04 Fig. 8' : 'AGMA 2001-D04 Table 3',
    });
    add({
      label: 'Contact safety factor',
      equation: 'S_H = (s_ac Z_N C_H / (K_T K_R)) / s_c',
      substituted: `(${fmt(toPsi(m.sac))} psi × ${fmt(m.ZN)} × ${fmt(m.CH)} / (${fmt(r.KT)} × ${fmt(r.KR)})) / ${fmt(toPsi(m.sc))} psi`,
      result: m.SH,
      quantity: 'none',
      source: 'AGMA 2001-D04 Eq. 4; Shigley 10e Eq. 14-42',
    });
  }
  return W;
}

// ------------------------------------------------------------------ Fixes

function predict(stage: Stage, T: number, w: number, role: Role, kind: Kind): number {
  const r = rateStage(stage, T, w);
  return r.ok ? value(r, role, kind) : NaN;
}

function sideEffects(stage: Stage, T: number, w: number, before: StageRating): string[] {
  const r = rateStage(stage, T, w);
  if (!r.ok) return [];
  const list = [
    ['pinion bending', before.pinion.SF, r.pinion.SF],
    ['gear bending', before.gear.SF, r.gear.SF],
    ['pinion contact', before.pinion.SH, r.pinion.SH],
    ['gear contact', before.gear.SH, r.gear.SH],
  ] as const;
  return list.map(([n, a, b]) => `${n} ${fmt(a, 3)} → ${fmt(b, 3)}`);
}

/** Smallest face width (rounded up to 0.5 mm) that reaches the target, within F/d ≤ 2. */
export function minimumFaceWidth(
  stage: Stage,
  T: number,
  w: number,
  role: Role,
  kind: Kind,
  target: number,
): number | null {
  const dP = stage.pinionTeeth * stage.module;
  const maxF = 2 * dP; // AGMA 2001-D04 cl. 15.3: empirical Km method for F/d ≤ 2.0
  const at = (F: number): number => predict({ ...stage, faceWidth: F }, T, w, role, kind);
  if (!(at(maxF) >= target)) return null;
  let lo = 1e-4;
  let hi = maxF;
  if (at(lo) >= target) return lo;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid) >= target) hi = mid;
    else lo = mid;
  }
  const step = stage.pitchSystem === 'module' ? 0.5 * MM : INCH / 16;
  const rounded = Math.ceil(hi / step - 1e-9) * step;
  return rounded <= maxF ? rounded : hi;
}

function gearFixes(
  design: Design,
  stageIndex: number,
  role: Role,
  kind: Kind,
  T: number,
  w: number,
  r: StageRating,
  target: number,
): Fix[] {
  const stage = design.stages[stageIndex]!;
  const fixes: Fix[] = [];
  const mk = (
    id: string,
    title: string,
    description: string,
    patched: Stage,
    patch: Fix['patch'],
  ): void => {
    const v = predict(patched, T, w, role, kind);
    if (!Number.isFinite(v)) return;
    fixes.push({
      id,
      title,
      description,
      patch,
      predicted: { value: v, status: statusFor(v, target), margin: marginFor(v, target) },
      sideEffects: sideEffects(patched, T, w, r),
    });
  };
  // 1. Face width
  const F = minimumFaceWidth(stage, T, w, role, kind, target);
  if (F !== null && F > stage.faceWidth) {
    const label =
      stage.pitchSystem === 'module' ? `${fmt(F / MM, 3)} mm` : `${fmt(toInches(F), 3)} in`;
    mk(
      'face-width',
      `Widen the face to ${label}`,
      `The smallest face width that reaches the target, rounded up. A wider face spreads the load over more tooth length. Stays within F/d ≤ 2, the range of the AGMA load distribution method.`,
      { ...stage, faceWidth: F },
      [{ path: ['stages', stageIndex, 'faceWidth'], value: F }],
    );
  }
  // 2. Harder material or heat treatment for this member
  const current = r[role].material;
  const candidates = MATERIALS.filter((m) => m.rank > current.rank).sort((a, b) => a.rank - b.rank);
  let added = 0;
  for (const m of candidates) {
    const patched: Stage = { ...stage, [role]: { ...stage[role], materialId: m.id } };
    const v = predict(patched, T, w, role, kind);
    if (v >= target) {
      mk(
        `material-${m.id}`,
        `Use ${m.label} for the ${role}`,
        `A harder surface raises the allowable stress (${m.treatment === 'carburized' ? 'AGMA 2001-D04 Tables 3 and 4' : 'AGMA 2001-D04 Figs. 8 and 9'}). Check cost and lead time with your supplier.`,
        patched,
        [{ path: ['stages', stageIndex, role, 'materialId'], value: m.id }],
      );
      added += 1;
      if (added >= 1) break;
    }
  }
  // 3. Coarser standard tooth size (larger pitch diameters, same tooth counts)
  const sizes =
    stage.pitchSystem === 'module'
      ? PREFERRED_MODULES_MM.map((x) => x * MM)
      : STANDARD_PD_PER_IN.map((pd) => INCH / pd).sort((a, b) => a - b);
  const larger = sizes.filter((s) => s > stage.module * (1 + 1e-9)).slice(0, 4);
  for (const mod of larger) {
    const patched = { ...stage, module: mod };
    const v = predict(patched, T, w, role, kind);
    if (v >= target) {
      const label =
        stage.pitchSystem === 'module'
          ? `module ${fmt(mod / MM, 3)} mm`
          : `P_d ${fmt(INCH / mod, 3)} teeth/in`;
      mk(
        `pitch-${fmt(mod * 1e6)}`,
        `Use a coarser tooth size: ${label}`,
        `Keeps the tooth counts and ratio but makes both gears larger (pinion ${fmt((stage.pinionTeeth * mod) / MM, 3)} mm, centre distance ${fmt(((stage.pinionTeeth + stage.gearTeeth) * mod) / 2 / MM, 3)} mm). Bigger teeth and a larger diameter lower both stresses. Standard sizes from ${STANDARD_PITCH_SOURCE}. Check the gearbox housing still fits.`,
        patched,
        [{ path: ['stages', stageIndex, 'module'], value: mod }],
      );
      break;
    }
  }
  return fixes.slice(0, 4);
}

export function evaluateGearChecks(
  design: Design,
  stageIndex: number,
  pinionTorque: number | null,
  pinionSpeed: number | null,
): CheckResult[] {
  const stage = design.stages[stageIndex]!;
  const roles: Role[] = ['pinion', 'gear'];
  const kinds: Kind[] = ['bending', 'contact'];
  const r =
    pinionTorque !== null && pinionSpeed !== null
      ? rateStage(stage, pinionTorque, pinionSpeed)
      : null;
  const out: CheckResult[] = [];
  for (const kind of kinds)
    for (const role of roles) {
      const target = kind === 'bending' ? design.targets.bendingSF : design.targets.contactSH;
      const id = `gear-${stage.id}-${role}-${kind}`;
      const title = `${role === 'pinion' ? 'Pinion' : 'Gear'} ${kind === 'bending' ? 'tooth bending' : 'surface contact (pitting)'}`;
      const subject = stage.label;
      const headlineLabel =
        kind === 'bending' ? 'Bending safety factor S_F' : 'Contact safety factor S_H';
      if (!r || !r.ok) {
        out.push(
          incompleteCheck(
            { id, module: 'gear', title, subject, why: WHY[kind], headlineLabel, target },
            r && !r.ok
              ? r.missing
              : ['Drivetrain inputs (engine torque, speed and CVT low ratio).'],
          ),
        );
        continue;
      }
      const m = memberOf(r, role);
      const v = value(r, role, kind);
      const flags: Flag[] = [];
      if (m.jFromChart && kind === 'bending')
        flags.push({
          id: 'j-chart',
          message: `J = ${fmt(m.J, 3)} read from a digitized textbook chart (±0.005). Needs verification.`,
        });
      flags.push({
        id: `mat-${m.material.id}`,
        message: `${m.material.label}: ${m.material.verificationNote}`,
      });
      if (kind === 'contact' && role === 'gear' && r.pinion.material.id !== m.material.id)
        flags.push({
          id: `mat-${r.pinion.material.id}`,
          message: `Pinion ${r.pinion.material.label}: affects C_H.`,
        });
      const assumptions = [
        `Load case: ${design.drivetrain.loadCase === 'cvtLow' ? 'CVT low at peak engine torque' : 'CVT high'} applied for the full design life of ${fmt(stage.life / 3600)} h (no duty cycle).`,
        `Spur gears, ${fmt((stage.pressureAngle * 180) / Math.PI)}° pressure angle, full-depth teeth, steel on steel.`,
        `Reliability ${stage.reliability} (K_R = ${fmt(r.KR)}). Gear blank at or below 250 °F (K_T = 1).`,
        `Surface condition factor C_f = ${fmt(r.Cf)} (AGMA cl. 13: unity when a proper surface condition is achieved).`,
        'Gears mounted between bearings and relatively stiff, as the AGMA empirical K_m method requires.',
      ];
      if (r.faceOverDiameter > 2)
        assumptions.push(
          `F/d = ${fmt(r.faceOverDiameter)} exceeds 2.0. The K_m method is outside its range; treat the result with caution.`,
        );
      if (r.vt > r.vtMax)
        flags.push({
          id: 'vt-max',
          message: `Pitch-line velocity ${fmt(toFtPerMin(r.vt))} ft/min exceeds the AGMA maximum ${fmt(toFtPerMin(r.vtMax))} ft/min for A_v = ${stage.qualityAv} (Eq. 24). Choose a more accurate gear (lower A_v).`,
        });
      const status = statusFor(v, target);
      out.push({
        id,
        module: 'gear',
        title,
        subject,
        status,
        headline: { label: headlineLabel, value: v, quantity: 'none', target },
        margin: marginFor(v, target),
        working: workingFor(stage, r, role, kind, pinionTorque!, pinionSpeed!),
        assumptions,
        flags,
        fixes:
          status === 'pass'
            ? []
            : gearFixes(design, stageIndex, role, kind, pinionTorque!, pinionSpeed!, r, target),
        why: WHY[kind],
        missing: [],
      });
    }
  return out;
}
