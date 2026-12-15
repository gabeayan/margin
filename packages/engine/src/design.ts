/**
 * Margin Design data model (SPEC.md §2). Every quantity is SI.
 * Topology: N gear stages ⇒ N + 1 shafts. Shaft 0 is the gearbox input (CVT driven pulley).
 * Shaft k carries the gear of stage k−1 and the pinion of stage k. The last shaft is the output.
 */
import type { MeshCurve, ShockDriven, ShockSource } from './data/gear-tables.js';
import { DEG, fromRpm, MM } from './units.js';
import type { Quantity, UnitSystem } from './units.js';

export const SCHEMA_VERSION = 1;

export interface TorquePoint {
  /** rad/s */
  speed: number;
  /** N·m */
  torque: number;
}

export interface Drivetrain {
  /** Engine peak torque, N·m */
  engineTorque: number | null;
  /** Engine speed at peak torque, rad/s */
  engineTorqueSpeed: number | null;
  /** Governed (maximum) engine speed, rad/s; used for the CVT-high case */
  engineMaxSpeed: number | null;
  /** Optional torque curve; when it has ≥ 2 points its maximum replaces the peak values */
  torqueCurve: TorquePoint[];
  /** CVT low ratio (reduction, e.g. 3.0) */
  cvtLow: number | null;
  /** CVT high ratio (e.g. 0.9) */
  cvtHigh: number | null;
  /** CVT belt efficiency, 0–1 */
  beltEfficiency: number | null;
  /** Ratio after the gearbox (sprocket/chain or 1 if the gearbox output is the axle) */
  finalDriveRatio: number;
  finalDriveEfficiency: number;
  /** Loaded tire radius, m */
  tireRadius: number | null;
  /** Which case the gear and bearing checks use */
  loadCase: 'cvtLow' | 'cvtHigh';
  /** Rotation of the input shaft viewed from the schematic: counter-clockwise or clockwise */
  inputRotation: 'ccw' | 'cw';
}

export interface GearMember {
  /** Material library id, or 'custom' for a through-hardened steel at customHB */
  materialId: string;
  customHB: number | null;
  customGrade: 1 | 2;
  /** Backup ratio mB = tR/ht, or null for a solid blank (KB = 1) */
  backupRatio: number | null;
  /** User-entered bending geometry factor J (overrides the chart) */
  jOverride: number | null;
  /** Tooth flank surface finish Ra, m (used for CH with a surface-hardened pinion) */
  surfaceFinishRa: number | null;
}

export interface Stage {
  id: string;
  label: string;
  pinionTeeth: number;
  gearTeeth: number;
  /** Module, m (diametral pitch Pd = 1 / module in inches) */
  module: number;
  /** How the user specifies tooth size; only affects display and standard-size suggestions */
  pitchSystem: 'module' | 'diametral';
  /** rad */
  pressureAngle: number;
  /** Net face width, m */
  faceWidth: number;
  meshEfficiency: number;
  /** Direction from pinion centre to gear centre in the end view, rad (0 = to the right) */
  meshAngle: number;
  /** AGMA transmission accuracy level Av, 6–12 */
  qualityAv: number;
  overloadSource: ShockSource;
  overloadDriven: ShockDriven;
  /** Optional numeric Ko override */
  overloadOverride: number | null;
  crowned: boolean;
  meshCurve: MeshCurve;
  adjustedAtAssembly: boolean;
  /** Pinion offset ratio S1/S for Cpm */
  s1OverS: number;
  surfaceFactorCf: number;
  sizeFactorMode: 'unity' | 'lewis';
  /** Design life, s */
  life: number;
  reliability: number;
  above250F: boolean;
  stressCycleCurve: 'upper' | 'lower';
  pinion: GearMember;
  gear: GearMember;
}

export interface BearingSeat {
  /** Axial position along the shaft, m */
  position: number;
  designation: string;
  /** Shaft diameter at this bearing seat, m */
  seatDiameter: number;
}

export interface ExternalLoad {
  id: string;
  label: string;
  /** N */
  magnitude: number;
  /** Direction in the end view, rad (0 = to the right, π/2 = up) */
  angle: number;
  /** Axial position along the shaft, m */
  position: number;
}

export interface Shaft {
  id: string;
  label: string;
  bearingA: BearingSeat;
  bearingB: BearingSeat;
  /** Axial position of the gear from stage k−1 (null on the input shaft), m */
  gearPosition: number | null;
  /** Axial position of the pinion of stage k (null on the output shaft), m */
  pinionPosition: number | null;
  externalLoads: ExternalLoad[];
  /** Axial (thrust) load, N, taken by `axialBearing` */
  axialLoad: number;
  axialBearing: 'A' | 'B';
  /** Shigley 10e Eq. 11-12 rotation factor V (1 inner ring rotates, 1.2 outer ring rotates) */
  rotationFactor: number;
  /** Load application factor af, Shigley 10e Table 11-5 */
  applicationFactor: number;
  /** Target bearing life, s */
  targetLife: number;
  reliability: number;
  reliabilityAdjust: boolean;
}

export interface Targets {
  bendingSF: number;
  contactSH: number;
  staticS0: number;
}

export interface UnitPrefs {
  system: UnitSystem;
  /** Per-field overrides: field key → unit id */
  overrides: Record<string, string>;
}

export interface Design {
  schemaVersion: typeof SCHEMA_VERSION;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  isExample: boolean;
  notes: string;
  drivetrain: Drivetrain;
  stages: Stage[];
  shafts: Shaft[];
  targets: Targets;
  units: UnitPrefs;
}

let counter = 0;
export function newId(prefix = 'd'): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function defaultMember(materialId = '4140-285hb-g1'): GearMember {
  return {
    materialId,
    customHB: null,
    customGrade: 1,
    backupRatio: null,
    jOverride: null,
    surfaceFinishRa: null,
  };
}

/** Defaults for a new stage. Values that are choices rather than data are listed in DECISIONS. */
export function defaultStage(index: number): Stage {
  return {
    id: newId('s'),
    label: `Stage ${index + 1}`,
    pinionTeeth: 17,
    gearTeeth: 51,
    module: 2 * MM,
    pitchSystem: 'module',
    pressureAngle: 20 * DEG,
    faceWidth: 15 * MM,
    meshEfficiency: 0.98, // DECISIONS E-013: Shigley §18-2, Dudley Table 2.1
    meshAngle: index % 2 === 0 ? 0 : -Math.PI / 2,
    qualityAv: 10,
    overloadSource: 'light',
    overloadDriven: 'moderate',
    overloadOverride: null,
    crowned: false,
    meshCurve: 'commercial',
    adjustedAtAssembly: false,
    s1OverS: 0,
    surfaceFactorCf: 1.0,
    sizeFactorMode: 'unity',
    life: 100 * 3600,
    reliability: 0.99,
    above250F: false,
    stressCycleCurve: 'upper',
    pinion: defaultMember(),
    gear: defaultMember(),
  };
}

export function defaultShaft(index: number, stageCount: number): Shaft {
  const isInput = index === 0;
  const isOutput = index === stageCount;
  return {
    id: newId('sh'),
    label: isInput ? 'Input shaft' : isOutput ? 'Output shaft' : `Intermediate shaft ${index}`,
    bearingA: { position: 0, designation: '6205', seatDiameter: 25 * MM },
    bearingB: { position: 100 * MM, designation: '6205', seatDiameter: 25 * MM },
    gearPosition: isInput ? null : 30 * MM,
    pinionPosition: isOutput ? null : 70 * MM,
    externalLoads: [],
    axialLoad: 0,
    axialBearing: 'A',
    rotationFactor: 1,
    applicationFactor: 1.2, // DECISIONS E-017: Shigley Table 11-5, commercial gearing 1.1–1.3
    targetLife: 100 * 3600,
    reliability: 0.9,
    reliabilityAdjust: false,
  };
}

export function defaultTargets(): Targets {
  // DECISIONS E-012 and E-016
  return { bendingSF: 2.0, contactSH: Math.SQRT2, staticS0: 1.0 };
}

export function blankDesign(name = 'Untitled gearbox'): Design {
  const now = new Date().toISOString();
  const stages = [defaultStage(0), defaultStage(1)];
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId(),
    name,
    createdAt: now,
    updatedAt: now,
    isExample: false,
    notes: '',
    drivetrain: {
      engineTorque: null,
      engineTorqueSpeed: null,
      engineMaxSpeed: null,
      torqueCurve: [],
      cvtLow: null,
      cvtHigh: null,
      beltEfficiency: null,
      finalDriveRatio: 1,
      finalDriveEfficiency: 1,
      tireRadius: null,
      loadCase: 'cvtLow',
      inputRotation: 'ccw',
    },
    stages,
    shafts: [0, 1, 2].map((i) => defaultShaft(i, stages.length)),
    targets: defaultTargets(),
    units: { system: 'metric', overrides: {} },
  };
}

/**
 * The bundled example gearbox. ILLUSTRATION VALUES ONLY: plausible numbers for a
 * small-engine CVT two-stage reduction, not taken from any real vehicle or engine datasheet.
 * It is built so that one bearing and one gear check fail, to demonstrate the fix loop.
 */
export function exampleDesign(): Design {
  const d = blankDesign('Example: two-stage Baja-style reduction');
  d.isExample = true;
  d.notes =
    'Example design with illustration values only. The engine, CVT and tire numbers are made-up round values of a plausible size for a small single-cylinder engine. They are not data for any real product.';
  d.drivetrain = {
    engineTorque: 18.6,
    engineTorqueSpeed: fromRpm(2600),
    engineMaxSpeed: fromRpm(3800),
    torqueCurve: [],
    cvtLow: 3.0,
    cvtHigh: 0.9,
    beltEfficiency: 0.85,
    finalDriveRatio: 1,
    finalDriveEfficiency: 1,
    tireRadius: 0.2921,
    loadCase: 'cvtLow',
    inputRotation: 'ccw',
  };
  const s1 = defaultStage(0);
  Object.assign(s1, {
    label: 'Stage 1',
    pinionTeeth: 17,
    gearTeeth: 55,
    module: 2.5 * MM,
    faceWidth: 22 * MM,
    meshAngle: 0,
    qualityAv: 10,
    life: 20 * 3600,
    reliability: 0.9,
  });
  s1.pinion = defaultMember('9310-carb-g2');
  s1.gear = defaultMember('9310-carb-g2');
  const s2 = defaultStage(1);
  Object.assign(s2, {
    label: 'Stage 2',
    pinionTeeth: 15,
    gearTeeth: 47,
    module: 3.5 * MM,
    faceWidth: 25 * MM,
    meshAngle: -60 * DEG,
    qualityAv: 10,
    life: 20 * 3600,
    reliability: 0.9,
  });
  s2.pinion = defaultMember('9310-carb-g2');
  s2.gear = defaultMember('9310-carb-g2');
  d.stages = [s1, s2];
  const [a, b, c] = [defaultShaft(0, 2), defaultShaft(1, 2), defaultShaft(2, 2)];
  Object.assign(a, {
    bearingA: { position: 0, designation: '6003', seatDiameter: 17 * MM },
    bearingB: { position: 80 * MM, designation: '6003', seatDiameter: 17 * MM },
    pinionPosition: 60 * MM,
    externalLoads: [
      {
        id: newId('l'),
        label: 'CVT belt pull (example value)',
        magnitude: 2000,
        angle: Math.PI,
        position: -45 * MM,
      },
    ],
  });
  Object.assign(b, {
    bearingA: { position: 0, designation: '6205', seatDiameter: 25 * MM },
    bearingB: { position: 80 * MM, designation: '6205', seatDiameter: 25 * MM },
    gearPosition: 60 * MM,
    pinionPosition: 25 * MM,
  });
  Object.assign(c, {
    bearingA: { position: 0, designation: '6206', seatDiameter: 30 * MM },
    bearingB: { position: 80 * MM, designation: '6206', seatDiameter: 30 * MM },
    gearPosition: 25 * MM,
  });
  d.shafts = [a, b, c];
  return d;
}

// ---------------------------------------------------------------- Field metadata for the UI

export interface FieldMeta {
  quantity: Quantity;
  label: string;
}

// ---------------------------------------------------------------- Validation

export interface ValidationIssue {
  path: (string | number)[];
  message: string;
}

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Plain-language validation of a design. Never throws. */
export function validateDesign(d: Design): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const push = (path: (string | number)[], message: string): void => {
    issues.push({ path, message });
  };
  const dt = d.drivetrain;
  const pos = (v: number | null, path: (string | number)[], what: string): void => {
    if (v !== null && (!isNum(v) || v <= 0))
      push(path, `${what} must be a number greater than zero.`);
  };
  pos(dt.engineTorque, ['drivetrain', 'engineTorque'], 'Engine torque');
  pos(dt.engineTorqueSpeed, ['drivetrain', 'engineTorqueSpeed'], 'Engine speed at peak torque');
  pos(dt.engineMaxSpeed, ['drivetrain', 'engineMaxSpeed'], 'Governed engine speed');
  pos(dt.cvtLow, ['drivetrain', 'cvtLow'], 'CVT low ratio');
  pos(dt.cvtHigh, ['drivetrain', 'cvtHigh'], 'CVT high ratio');
  pos(dt.tireRadius, ['drivetrain', 'tireRadius'], 'Tire radius');
  if (dt.cvtLow !== null && dt.cvtHigh !== null && dt.cvtHigh > dt.cvtLow)
    push(['drivetrain', 'cvtHigh'], 'CVT high ratio should be smaller than the low ratio.');
  if (
    dt.engineMaxSpeed !== null &&
    dt.engineTorqueSpeed !== null &&
    dt.engineMaxSpeed < dt.engineTorqueSpeed
  )
    push(
      ['drivetrain', 'engineMaxSpeed'],
      'Governed speed is below the peak-torque speed. Check both numbers.',
    );
  const eff = (v: number | null, path: (string | number)[], what: string): void => {
    if (v !== null && (!isNum(v) || v <= 0 || v > 1))
      push(path, `${what} must be between 0 and 1 (for example 0.98 for 98 %).`);
  };
  eff(dt.beltEfficiency, ['drivetrain', 'beltEfficiency'], 'Belt efficiency');
  eff(dt.finalDriveEfficiency, ['drivetrain', 'finalDriveEfficiency'], 'Final drive efficiency');
  if (!isNum(dt.finalDriveRatio) || dt.finalDriveRatio <= 0)
    push(
      ['drivetrain', 'finalDriveRatio'],
      'Final drive ratio must be greater than zero (use 1 if there is none).',
    );
  dt.torqueCurve.forEach((p, i) => {
    if (!isNum(p.speed) || p.speed <= 0 || !isNum(p.torque) || p.torque <= 0)
      push(
        ['drivetrain', 'torqueCurve', i],
        `Torque curve row ${i + 1} needs a positive speed and torque.`,
      );
  });

  if (d.stages.length < 1) push(['stages'], 'Add at least one gear stage.');
  if (d.shafts.length !== d.stages.length + 1)
    push(['shafts'], 'There must be one more shaft than gear stages.');

  d.stages.forEach((s, i) => {
    const p = (k: string): (string | number)[] => ['stages', i, k];
    const name = s.label || `Stage ${i + 1}`;
    if (!Number.isInteger(s.pinionTeeth) || s.pinionTeeth < 12)
      push(p('pinionTeeth'), `${name}: pinion needs a whole number of teeth, at least 12.`);
    if (!Number.isInteger(s.gearTeeth) || s.gearTeeth < 12)
      push(p('gearTeeth'), `${name}: gear needs a whole number of teeth, at least 12.`);
    if (s.gearTeeth < s.pinionTeeth)
      push(
        p('gearTeeth'),
        `${name}: the gear has fewer teeth than the pinion. In a reduction the pinion is the smaller gear.`,
      );
    if (!isNum(s.module) || s.module <= 0)
      push(p('module'), `${name}: tooth size must be greater than zero.`);
    if (!isNum(s.faceWidth) || s.faceWidth <= 0)
      push(p('faceWidth'), `${name}: face width must be greater than zero.`);
    if (!isNum(s.qualityAv) || s.qualityAv < 6 || s.qualityAv > 12)
      push(
        p('qualityAv'),
        `${name}: transmission accuracy level Av must be between 6 and 12 (AGMA 2001-D04 cl. 8.3).`,
      );
    if (!isNum(s.meshEfficiency) || s.meshEfficiency <= 0 || s.meshEfficiency > 1)
      push(p('meshEfficiency'), `${name}: mesh efficiency must be between 0 and 1.`);
    if (!isNum(s.life) || s.life <= 0)
      push(p('life'), `${name}: design life must be greater than zero.`);
    if (s.overloadOverride !== null && (!isNum(s.overloadOverride) || s.overloadOverride < 1))
      push(p('overloadOverride'), `${name}: overload factor must be 1 or more.`);
    (['pinion', 'gear'] as const).forEach((m) => {
      const mem = s[m];
      if (
        mem.materialId === 'custom' &&
        (mem.customHB === null || mem.customHB < 180 || mem.customHB > 400)
      )
        push(
          ['stages', i, m, 'customHB'],
          `${name} ${m}: through-hardened hardness must be 180–400 HB (AGMA 2001-D04 Figs. 8 and 9).`,
        );
      if (
        mem.jOverride !== null &&
        (!isNum(mem.jOverride) || mem.jOverride <= 0 || mem.jOverride > 1)
      )
        push(['stages', i, m, 'jOverride'], `${name} ${m}: J must be between 0 and 1.`);
      if (mem.backupRatio !== null && (!isNum(mem.backupRatio) || mem.backupRatio <= 0))
        push(
          ['stages', i, m, 'backupRatio'],
          `${name} ${m}: backup ratio must be greater than zero.`,
        );
    });
  });

  d.shafts.forEach((sh, i) => {
    const p = (k: string): (string | number)[] => ['shafts', i, k];
    const name = sh.label || `Shaft ${i + 1}`;
    if (!isNum(sh.bearingA.position) || !isNum(sh.bearingB.position))
      push(p('bearingA'), `${name}: bearing positions must be numbers.`);
    else if (Math.abs(sh.bearingB.position - sh.bearingA.position) < 1e-6)
      push(p('bearingB'), `${name}: the two bearings cannot be at the same position.`);
    (['bearingA', 'bearingB'] as const).forEach((k) => {
      if (!isNum(sh[k].seatDiameter) || sh[k].seatDiameter <= 0)
        push(
          ['shafts', i, k, 'seatDiameter'],
          `${name}: bearing seat diameter must be greater than zero.`,
        );
    });
    if (!isNum(sh.applicationFactor) || sh.applicationFactor < 1)
      push(p('applicationFactor'), `${name}: application factor must be 1 or more.`);
    if (!isNum(sh.targetLife) || sh.targetLife <= 0)
      push(p('targetLife'), `${name}: target life must be greater than zero.`);
    if (!isNum(sh.axialLoad) || sh.axialLoad < 0)
      push(p('axialLoad'), `${name}: axial load cannot be negative.`);
    sh.externalLoads.forEach((l, j) => {
      if (!isNum(l.magnitude) || l.magnitude < 0 || !isNum(l.angle) || !isNum(l.position))
        push(
          ['shafts', i, 'externalLoads', j],
          `${name}: load "${l.label}" needs a magnitude, direction and position.`,
        );
    });
  });
  const t = d.targets;
  if (!isNum(t.bendingSF) || t.bendingSF <= 0)
    push(['targets', 'bendingSF'], 'Bending safety factor target must be greater than zero.');
  if (!isNum(t.contactSH) || t.contactSH <= 0)
    push(['targets', 'contactSH'], 'Contact safety factor target must be greater than zero.');
  if (!isNum(t.staticS0) || t.staticS0 <= 0)
    push(['targets', 'staticS0'], 'Static safety factor target must be greater than zero.');
  return issues;
}

// ---------------------------------------------------------------- Import

export type ImportResult = { ok: true; design: Design } | { ok: false; error: string };

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/**
 * Parse and structurally check an imported design. Never throws. Fills missing optional
 * fields from defaults so older or hand-edited files still load.
 */
export function importDesign(json: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }
  if (!isObj(raw)) return { ok: false, error: 'That file does not contain a Margin design.' };
  if (raw.schemaVersion !== SCHEMA_VERSION)
    return {
      ok: false,
      error: `This design uses schema version ${String(raw.schemaVersion)}; this version of Margin reads version ${SCHEMA_VERSION}.`,
    };
  if (!isObj(raw.drivetrain) || !Array.isArray(raw.stages) || !Array.isArray(raw.shafts))
    return { ok: false, error: 'The design is missing its drivetrain, stages or shafts.' };
  const base = blankDesign();
  try {
    const stages = (raw.stages as unknown[]).map((s, i) => {
      if (!isObj(s)) throw new Error('bad');
      const def = defaultStage(i);
      return {
        ...def,
        ...s,
        pinion: { ...def.pinion, ...(isObj(s.pinion) ? s.pinion : {}) },
        gear: { ...def.gear, ...(isObj(s.gear) ? s.gear : {}) },
      } as Stage;
    });
    const design: Design = {
      ...base,
      ...(raw as Partial<Design>),
      drivetrain: { ...base.drivetrain, ...(raw.drivetrain as Partial<Drivetrain>) },
      stages,
      shafts: (raw.shafts as unknown[]).map((sh, i) => {
        if (!isObj(sh)) throw new Error('bad');
        const def = defaultShaft(i, stages.length);
        return {
          ...def,
          ...sh,
          bearingA: { ...def.bearingA, ...(isObj(sh.bearingA) ? sh.bearingA : {}) },
          bearingB: { ...def.bearingB, ...(isObj(sh.bearingB) ? sh.bearingB : {}) },
          externalLoads: Array.isArray(sh.externalLoads) ? sh.externalLoads : [],
        } as Shaft;
      }),
      targets: { ...base.targets, ...(isObj(raw.targets) ? raw.targets : {}) },
      units: { ...base.units, ...(isObj(raw.units) ? raw.units : {}) } as UnitPrefs,
    };
    if (typeof design.name !== 'string' || typeof design.id !== 'string')
      return { ok: false, error: 'The design needs a name and an id.' };
    if (design.shafts.length !== design.stages.length + 1)
      return { ok: false, error: 'The design must have one more shaft than gear stages.' };
    return { ok: true, design };
  } catch {
    return { ok: false, error: 'A stage or shaft in the file is not in the expected format.' };
  }
}

/** Apply patch operations immutably (structural sharing along the changed paths). */
export function applyPatch<T>(obj: T, ops: { path: (string | number)[]; value: unknown }[]): T {
  let out: unknown = obj;
  for (const op of ops) out = setIn(out, op.path, op.value);
  return out as T;
}

function setIn(obj: unknown, path: (string | number)[], value: unknown): unknown {
  if (path.length === 0) return value;
  const [head, ...rest] = path;
  if (Array.isArray(obj)) {
    const copy = obj.slice();
    copy[head as number] = setIn(copy[head as number], rest, value);
    return copy;
  }
  const o = (isObj(obj) ? obj : {}) as Record<string, unknown>;
  return { ...o, [head as string]: setIn(o[head as string], rest, value) };
}

export function getIn(obj: unknown, path: (string | number)[]): unknown {
  let cur: unknown = obj;
  for (const k of path) {
    if (cur === null || cur === undefined) return undefined;
    cur = (cur as Record<string | number, unknown>)[k];
  }
  return cur;
}
