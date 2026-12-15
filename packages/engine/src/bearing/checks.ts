import { BEARINGS, findBearing, type BearingSpec } from '../data/bearings.js';
import type { Design, Shaft } from '../design.js';
import type { CaseResult } from '../drivetrain/index.js';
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
import { MM, toRpm } from '../units.js';
import { equivalentLoad, l10Hours, reliabilityLifeFactor, staticEquivalentLoad } from './life.js';
import { meshForces, solveReactions, type PlanarForce, type Reactions } from './statics.js';

export interface ShaftLoads {
  shaftIndex: number;
  /** rad/s */
  speed: number;
  ccw: boolean;
  forces: PlanarForce[];
  reactions: Reactions | null;
}

const WHY_LIFE =
  'A ball bearing fails by fatigue: after enough revolutions under load, the races start to flake. L10 is the life that 90 % of identical bearings reach. Life falls with the cube of load, so doubling the load cuts life to one eighth. Comparing L10 with the hours your vehicle must run tells you whether the bearing is big enough.';
const WHY_STATIC =
  'The static rating C0 is the load that leaves a tiny permanent dent in the races. Above it, the bearing runs rough even if fatigue life looks fine. C0/P0 shows how far the peak load is from that limit, which matters for shock loads and slow, heavily loaded shafts.';

/**
 * Forces acting on each shaft in the design load case (Shigley 10e §13-14).
 * Bearing loads use the nominal transmitted load Wt = 2T/d, without Ko or Kv (DECISIONS E-019);
 * the application factor is applied in the life calculation instead (Shigley §11-5).
 */
export function shaftLoads(design: Design, dc: CaseResult | null): ShaftLoads[] {
  const n = design.shafts.length;
  const out: ShaftLoads[] = design.shafts.map((sh, i) => ({
    shaftIndex: i,
    speed: dc?.shafts[i]?.speed ?? NaN,
    ccw: (design.drivetrain.inputRotation === 'ccw') === (i % 2 === 0),
    forces: sh.externalLoads.map((l) => ({
      label: l.label,
      fx: l.magnitude * Math.cos(l.angle),
      fy: l.magnitude * Math.sin(l.angle),
      z: l.position,
    })),
    reactions: null,
  }));
  if (dc) {
    design.stages.forEach((s, k) => {
      const T = dc.shafts[k]?.torque;
      if (T === undefined || k + 1 >= n) return;
      const dP = s.pinionTeeth * s.module;
      const Wt = (2 * T) / dP;
      const Wr = Wt * Math.tan(s.pressureAngle);
      const f = meshForces(Wt, Wr, s.meshAngle, out[k]!.ccw);
      const pz = design.shafts[k]!.pinionPosition;
      const gz = design.shafts[k + 1]!.gearPosition;
      if (pz !== null)
        out[k]!.forces.push({ label: `${s.label} pinion mesh force`, ...f.onPinion, z: pz });
      if (gz !== null)
        out[k + 1]!.forces.push({ label: `${s.label} gear mesh force`, ...f.onGear, z: gz });
    });
  }
  out.forEach((o, i) => {
    const sh = design.shafts[i]!;
    if (Math.abs(sh.bearingB.position - sh.bearingA.position) > 1e-9)
      o.reactions = solveReactions(o.forces, sh.bearingA.position, sh.bearingB.position);
  });
  return out;
}

interface BearingEval {
  spec: BearingSpec;
  Fr: number;
  Fa: number;
  eq: ReturnType<typeof equivalentLoad>;
  L10: number;
  life: number;
  xR: number;
  P0: number;
  S0: number;
  rpm: number;
}

function evalBearing(
  spec: BearingSpec,
  Fr: number,
  Fa: number,
  sh: Shaft,
  speed: number,
): BearingEval {
  const eq = equivalentLoad(Fr, Fa, spec.C0, sh.rotationFactor);
  const rpm = toRpm(speed);
  const L10 = l10Hours(spec.C, sh.applicationFactor * eq.Fe, rpm);
  const xR = sh.reliabilityAdjust ? reliabilityLifeFactor(sh.reliability) : 1;
  const P0 = staticEquivalentLoad(Fr, Fa);
  return {
    spec,
    Fr,
    Fa,
    eq,
    L10,
    life: L10 * xR,
    xR,
    P0,
    S0: P0 > 0 ? spec.C0 / P0 : Infinity,
    rpm,
  };
}

/** Smallest library bearings (by outside diameter, then width) meeting `ok`, same bore first. */
export function suggestBearings(
  seatDiameter: number,
  currentDesignation: string,
  ok: (spec: BearingSpec) => boolean,
): { spec: BearingSpec; sameBore: boolean }[] {
  const sorted = [...BEARINGS].sort(
    (a, b) => a.outerDiameter - b.outerDiameter || a.width - b.width || a.C - b.C,
  );
  const same = sorted.filter(
    (b) => Math.abs(b.bore - seatDiameter) < 1e-6 && b.designation !== currentDesignation && ok(b),
  );
  const out = same.slice(0, 3).map((spec) => ({ spec, sameBore: true }));
  if (out.length < 2) {
    const larger = [...BEARINGS]
      .filter((b) => b.bore > seatDiameter + 1e-6 && ok(b))
      .sort((a, b) => a.bore - b.bore || a.outerDiameter - b.outerDiameter);
    for (const spec of larger.slice(0, 3 - out.length)) out.push({ spec, sameBore: false });
  }
  return out;
}

export function evaluateBearingChecks(
  design: Design,
  dc: CaseResult | null,
  loads: ShaftLoads[],
): CheckResult[] {
  const out: CheckResult[] = [];
  design.shafts.forEach((sh, i) => {
    const L = loads[i]!;
    (['A', 'B'] as const).forEach((which) => {
      const seat = which === 'A' ? sh.bearingA : sh.bearingB;
      const key = which === 'A' ? 'bearingA' : 'bearingB';
      const subject = `${sh.label}, bearing ${which} (${seat.designation})`;
      const idLife = `bearing-${sh.id}-${which}-life`;
      const idStatic = `bearing-${sh.id}-${which}-static`;
      const targetH = sh.targetLife / 3600;
      const spec = findBearing(seat.designation);
      const missing: string[] = [];
      if (!spec)
        missing.push(
          `Bearing ${seat.designation} is not in the library. Choose a library bearing.`,
        );
      if (!dc) missing.push('Drivetrain inputs (engine torque, speed and CVT low ratio).');
      if (!L.reactions)
        missing.push('Bearing positions (the two bearings must be at different positions).');
      if (missing.length) {
        out.push(
          incompleteCheck(
            {
              id: idLife,
              module: 'bearing',
              title: 'Bearing fatigue life (L10)',
              subject,
              why: WHY_LIFE,
              headlineLabel: 'L10 life',
              quantity: 'time',
              target: sh.targetLife,
            },
            missing,
          ),
        );
        out.push(
          incompleteCheck(
            {
              id: idStatic,
              module: 'bearing',
              title: 'Bearing static load',
              subject,
              why: WHY_STATIC,
              headlineLabel: 'Static safety C0/P0',
              target: design.targets.staticS0,
            },
            missing,
          ),
        );
        return;
      }
      const R = L.reactions![which];
      const Fa = sh.axialBearing === which ? sh.axialLoad : 0;
      const ev = evalBearing(spec!, R.radial, Fa, sh, L.speed);
      const flags: Flag[] = [
        {
          id: `brg-${spec!.designation}`,
          message: `SKF ${spec!.designation} ratings (C = ${fmt(spec!.C / 1000)} kN, C0 = ${fmt(spec!.C0 / 1000)} kN) are unverified catalog values. Check them against ${spec!.source}.`,
        },
      ];
      if (ev.rpm > spec!.limitingSpeedRpm)
        flags.push({
          id: 'limiting-speed',
          message: `Shaft speed ${fmt(ev.rpm)} rpm exceeds the catalog limiting speed ${spec!.limitingSpeedRpm} rpm.`,
        });
      if (Math.abs(spec!.bore - seat.seatDiameter) > 1e-6)
        flags.push({
          id: 'bore-mismatch',
          message: `Bearing bore ${fmt(spec!.bore / MM)} mm does not match the ${fmt(seat.seatDiameter / MM)} mm shaft seat.`,
        });
      if (ev.eq.clamped)
        flags.push({
          id: 'xy-clamped',
          message: 'F_a/C0 is above 0.56, beyond Shigley Table 11-1. The last row was used.',
        });

      const forceLines = L.forces
        .map((f) => `${f.label}: (${fmt(f.fx)}, ${fmt(f.fy)}) N at z = ${fmt(f.z / MM)} mm`)
        .join('; ');
      const zA = sh.bearingA.position;
      const zB = sh.bearingB.position;
      const common: Working[] = [
        {
          label: 'Loads on the shaft (end-view components)',
          equation: 'Gear: W_t = 2T/d, W_r = W_t tan φ; external loads as entered',
          substituted: forceLines || 'No loads',
          result: NaN,
          quantity: 'force',
          source: 'Shigley 10e §13-14 (spur gear force analysis); nominal W_t per DECISIONS E-019',
        },
        {
          label: `Reaction at bearing ${which}`,
          equation:
            which === 'B'
              ? 'R_B = −Σ F_i (z_i − z_A) / (z_B − z_A), each plane; R = √(R_x² + R_y²)'
              : 'R_A = −Σ F_i − R_B, each plane; R = √(R_x² + R_y²)',
          substituted: `z_A = ${fmt(zA / MM)} mm, z_B = ${fmt(zB / MM)} mm; R_x = ${fmt(R.fx)} N, R_y = ${fmt(R.fy)} N`,
          result: R.radial,
          quantity: 'force',
          source: 'Static equilibrium in two planes (Shigley 10e §3-1, §3-2)',
        },
      ];
      // Life check
      const lifeWorking: Working[] = [
        ...common,
        {
          label: 'Equivalent radial load',
          equation: 'F_e = X V F_r + Y F_a',
          substituted:
            Fa > 0
              ? `F_a/C0 = ${fmt(ev.eq.ratio)}, e = ${fmt(ev.eq.e)}; X = ${fmt(ev.eq.X)}, Y = ${fmt(ev.eq.Y)}, V = ${sh.rotationFactor}`
              : `No axial load: F_e = V F_r = ${sh.rotationFactor} × ${fmt(R.radial)} N`,
          result: ev.eq.Fe,
          quantity: 'force',
          source: 'Shigley 10e Eq. 11-12, Table 11-1',
        },
        {
          label: 'Rating life',
          equation: 'L10 = (C / (a_f F_e))³ · 10⁶ / (60 n)',
          substituted: `(${fmt(spec!.C)} N / (${fmt(sh.applicationFactor)} × ${fmt(ev.eq.Fe)} N))³ × 10⁶ / (60 × ${fmt(ev.rpm)} rpm)`,
          result: ev.L10 * 3600,
          quantity: 'time',
          source: 'Shigley 10e Eq. 11-3 (a = 3, ball bearings); a_f per §11-5, Table 11-5',
        },
      ];
      if (sh.reliabilityAdjust)
        lifeWorking.push({
          label: `Life at ${sh.reliability} reliability`,
          equation: 'L_R = L10 · [x0 + (θ − x0) (ln 1/R)^(1/b)]',
          substituted: `${fmt(ev.L10)} h × [0.02 + 4.439 (ln 1/${sh.reliability})^(1/1.483)] = ${fmt(ev.L10)} × ${fmt(ev.xR)}`,
          result: ev.life * 3600,
          quantity: 'time',
          source: 'Shigley 10e Eq. 11-9, Weibull parameters of Ex. 11-3',
        });
      const lifeStatus = statusFor(ev.life, targetH);
      const lifeFixes: Fix[] =
        lifeStatus === 'pass'
          ? []
          : suggestBearings(seat.seatDiameter, spec!.designation, (b) => {
              const e = evalBearing(b, R.radial, Fa, sh, L.speed);
              return e.life >= targetH && e.S0 >= design.targets.staticS0;
            }).map(({ spec: b, sameBore }) => {
              const e = evalBearing(b, R.radial, Fa, sh, L.speed);
              const patch: Fix['patch'] = [
                { path: ['shafts', i, key, 'designation'], value: b.designation },
              ];
              if (!sameBore)
                patch.push({ path: ['shafts', i, key, 'seatDiameter'], value: b.bore });
              return {
                id: `bearing-${b.designation}`,
                title: `Use ${b.designation} (${fmt(b.bore / MM)}×${fmt(b.outerDiameter / MM)}×${fmt(b.width / MM)} mm)`,
                description: sameBore
                  ? `Same ${fmt(b.bore / MM)} mm bore, so it fits the existing shaft seat. C = ${fmt(b.C / 1000)} kN. Check the housing bore (${fmt(b.outerDiameter / MM)} mm).`
                  : `Needs the shaft seat enlarged to ${fmt(b.bore / MM)} mm: no bearing with the current bore reaches the target. C = ${fmt(b.C / 1000)} kN.`,
                patch,
                predicted: {
                  value: e.life * 3600,
                  status: statusFor(e.life, targetH),
                  margin: marginFor(e.life, targetH),
                },
                sideEffects: [`C0/P0 ${fmt(ev.S0, 3)} → ${fmt(e.S0, 3)}`],
              };
            });
      const assumptions = [
        `Shaft speed ${fmt(ev.rpm)} rpm in the ${design.drivetrain.loadCase === 'cvtLow' ? 'CVT low' : 'CVT high'} design case, held for the whole target life.`,
        `Inner ring rotates (V = ${sh.rotationFactor}). Application factor a_f = ${fmt(sh.applicationFactor)} (Shigley Table 11-5).`,
        'Shaft treated as rigid and simply supported at the bearing centres; bearings carry no moment.',
        'Gear loads use the nominal transmitted load; dynamic and overload effects are covered by a_f.',
      ];
      if (!sh.reliabilityAdjust)
        assumptions.push('Life is the L10 rating life (90 % reliability).');
      out.push({
        id: idLife,
        module: 'bearing',
        title: 'Bearing fatigue life (L10)',
        subject,
        status: lifeStatus,
        headline: {
          label: sh.reliabilityAdjust ? `Life at R = ${sh.reliability}` : 'L10 life',
          value: ev.life * 3600,
          quantity: 'time',
          target: sh.targetLife,
        },
        margin: marginFor(ev.life, targetH),
        working: lifeWorking,
        assumptions,
        flags,
        fixes: lifeFixes.slice(0, 4),
        why: WHY_LIFE,
        missing: [],
      });
      // Static check
      const target0 = design.targets.staticS0;
      const staticStatus = statusFor(ev.S0, target0);
      out.push({
        id: idStatic,
        module: 'bearing',
        title: 'Bearing static load',
        subject,
        status: staticStatus,
        headline: { label: 'Static safety C0/P0', value: ev.S0, quantity: 'none', target: target0 },
        margin: marginFor(ev.S0, target0),
        working: [
          ...common,
          {
            label: 'Static equivalent load',
            equation: 'P0 = max(0.6 F_r + 0.5 F_a, F_r)',
            substituted: `max(0.6 × ${fmt(R.radial)} + 0.5 × ${fmt(Fa)}, ${fmt(R.radial)}) N`,
            result: ev.P0,
            quantity: 'force',
            source: "Machinery's Handbook 27e p. 2322, Eqs. 24–25, Table 36",
          },
          {
            label: 'Static safety factor',
            equation: 'S0 = C0 / P0',
            substituted: `${fmt(spec!.C0)} N / ${fmt(ev.P0)} N`,
            result: ev.S0,
            quantity: 'none',
            source: 'Shigley 10e §11-6 (definition of C0); target per DECISIONS E-016',
          },
        ],
        assumptions: [
          'Static load is the steady design-case load without the application factor. Shock loads above this are not included.',
          'The core references give no recommended C0/P0; the target is user-set (default 1.0).',
        ],
        flags,
        fixes:
          staticStatus === 'pass'
            ? []
            : suggestBearings(
                seat.seatDiameter,
                spec!.designation,
                (b) => b.C0 / ev.P0 >= target0,
              ).map(({ spec: b, sameBore }) => {
                const s0 = b.C0 / ev.P0;
                const patch: Fix['patch'] = [
                  { path: ['shafts', i, key, 'designation'], value: b.designation },
                ];
                if (!sameBore)
                  patch.push({ path: ['shafts', i, key, 'seatDiameter'], value: b.bore });
                return {
                  id: `bearing-static-${b.designation}`,
                  title: `Use ${b.designation}`,
                  description: `C0 = ${fmt(b.C0 / 1000)} kN.${sameBore ? ' Same bore.' : ` Needs a ${fmt(b.bore / MM)} mm seat.`}`,
                  patch,
                  predicted: {
                    value: s0,
                    status: statusFor(s0, target0),
                    margin: marginFor(s0, target0),
                  },
                  sideEffects: [],
                };
              }),
        why: WHY_STATIC,
        missing: [],
      });
    });
  });
  return out;
}
