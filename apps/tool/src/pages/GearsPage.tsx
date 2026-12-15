import {
  CMA_CONSTANTS,
  defaultShaft,
  defaultStage,
  INCH,
  MATERIALS,
  MM,
  type Design,
  type Stage,
} from '@margin/engine';
import { useEffect, useId, useState } from 'react';
import { CheckCard } from '../components/CheckCard';
import { CheckField, NumberField, SelectField, TextField } from '../components/fields';
import { useStore } from '../state/store';
import { formatNumber, parseNumber, show } from '../units';

function PitchField({ index }: { index: number }) {
  const { design, set } = useStore();
  const id = useId();
  const s = design.stages[index]!;
  const isMod = s.pitchSystem === 'module';
  const shown = isMod ? formatNumber(s.module / MM, 6) : formatNumber(INCH / s.module, 6);
  const [text, setText] = useState(shown);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setText(shown), [shown]);
  const commit = (): void => {
    const n = parseNumber(text);
    if (n === null || Number.isNaN(n) || n <= 0) {
      setErr('Enter a positive number.');
      return;
    }
    setErr(null);
    const m = isMod ? n * MM : INCH / n;
    if (Math.abs(m - s.module) > 1e-12) set(['stages', index, 'module'], m);
  };
  return (
    <div className={`field${err ? ' has-error' : ''}`}>
      <label htmlFor={id}>{isMod ? 'Module m' : 'Diametral pitch P_d'}</label>
      <div className="input-row">
        <input
          id={id}
          inputMode="decimal"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          data-testid={`pitch-${index}`}
        />
        <span className="unit static">{isMod ? 'mm' : 'teeth/in'}</span>
      </div>
      <p className="help">
        Pitch diameters: pinion {show(design.units, s.pinionTeeth * s.module, 'length')}, gear{' '}
        {show(design.units, s.gearTeeth * s.module, 'length')}.
      </p>
      {err ? (
        <p className="error" role="alert">
          {err}
        </p>
      ) : null}
    </div>
  );
}

const materialOptions = [
  ...MATERIALS.map((m) => ({ value: m.id, label: m.label })),
  { value: 'custom', label: 'Other through-hardened steel (enter HB)' },
];

function MemberFields({ index, role }: { index: number; role: 'pinion' | 'gear' }) {
  const { design } = useStore();
  const mem = design.stages[index]![role];
  const title = role === 'pinion' ? 'Pinion' : 'Gear';
  return (
    <fieldset className="member">
      <legend>{title}</legend>
      <SelectField
        path={['stages', index, role, 'materialId']}
        label={`${title} material and heat treatment`}
        options={materialOptions}
        testId={`material-${index}-${role}`}
      />
      {mem.materialId === 'custom' ? (
        <>
          <NumberField
            path={['stages', index, role, 'customHB']}
            label="Brinell hardness (180–400 HB)"
            q="none"
            allowBlank
          />
          <SelectField
            path={['stages', index, role, 'customGrade']}
            label="AGMA metallurgical grade"
            options={[
              { value: 1, label: 'Grade 1 (basic quality)' },
              { value: 2, label: 'Grade 2 (controlled quality)' },
            ]}
          />
        </>
      ) : null}
      <NumberField
        path={['stages', index, role, 'jOverride']}
        label="Bending geometry factor J (optional override)"
        q="none"
        allowBlank
        help="Leave blank to read J from the textbook chart (flagged for verification)."
      />
      <NumberField
        path={['stages', index, role, 'backupRatio']}
        label="Rim backup ratio m_B (optional)"
        q="none"
        allowBlank
        help="Rim thickness under the root ÷ tooth height. Blank means a solid gear blank."
      />
      {role === 'pinion' ? (
        <NumberField
          path={['stages', index, role, 'surfaceFinishRa']}
          label="Pinion flank finish Ra (optional)"
          q="roughness"
          allowBlank
          help="Used only for C_H with a case-hardened pinion and through-hardened gear."
        />
      ) : null}
    </fieldset>
  );
}

function addStage(d: Design): Design {
  const n = d.stages.length;
  const stages = [...d.stages, defaultStage(n)];
  const shafts = d.shafts.map((sh, i) =>
    i === n
      ? {
          ...sh,
          label: sh.label === 'Output shaft' ? `Intermediate shaft ${n}` : sh.label,
          pinionPosition: sh.pinionPosition ?? (sh.bearingA.position + sh.bearingB.position) / 2,
        }
      : sh,
  );
  const out = defaultShaft(n + 1, n + 1);
  return { ...d, stages, shafts: [...shafts, out] };
}

function removeStage(d: Design): Design {
  const n = d.stages.length;
  if (n <= 1) return d;
  const stages = d.stages.slice(0, -1);
  const shafts = d.shafts.slice(0, -1).map((sh, i) =>
    i === n - 1
      ? {
          ...sh,
          label: sh.label.startsWith('Intermediate') ? 'Output shaft' : sh.label,
          pinionPosition: null,
        }
      : sh,
  );
  return { ...d, stages, shafts };
}

function StageEditor({ s, index }: { s: Stage; index: number }) {
  const checks = useChecks(s.id);
  const p = (k: string) => ['stages', index, k];
  return (
    <section className="panel stage" aria-labelledby={`st-${s.id}`}>
      <h2 id={`st-${s.id}`}>
        {s.label} <span className="muted">· {(s.gearTeeth / s.pinionTeeth).toFixed(3)} : 1</span>
      </h2>
      <div className="grid-fields">
        <TextField path={p('label')} label="Stage name" />
        <NumberField
          path={p('pinionTeeth')}
          label="Pinion teeth"
          q="none"
          integer
          testId={`pinion-teeth-${index}`}
        />
        <NumberField path={p('gearTeeth')} label="Gear teeth" q="none" integer />
        <SelectField
          path={p('pitchSystem')}
          label="Tooth size system"
          options={[
            { value: 'module', label: 'Module (mm)' },
            { value: 'diametral', label: 'Diametral pitch (teeth/in)' },
          ]}
        />
        <PitchField index={index} />
        <NumberField
          path={p('faceWidth')}
          label="Face width"
          q="smallLength"
          testId={`face-width-${index}`}
        />
        <NumberField
          path={p('pressureAngle')}
          label="Pressure angle"
          q="angle"
          help="20° is the standard. Other angles need J entered by hand."
        />
        <NumberField
          path={p('qualityAv')}
          label="Transmission accuracy level A_v (6–12)"
          q="none"
          help="Lower is more accurate. Use the accuracy grade your gear maker quotes (ANSI/AGMA 2015-1-A01), as AGMA 2001-D04 cl. 8.3 describes."
        />
      </div>
      <details className="sub-panel">
        <summary>Load, mounting and life factors</summary>
        <div className="grid-fields">
          <SelectField
            path={p('overloadSource')}
            label="Power source (overload)"
            options={[
              { value: 'uniform', label: 'Uniform' },
              { value: 'light', label: 'Light shock' },
              { value: 'medium', label: 'Medium shock' },
            ]}
          />
          <SelectField
            path={p('overloadDriven')}
            label="Driven machine (overload)"
            options={[
              { value: 'uniform', label: 'Uniform' },
              { value: 'moderate', label: 'Moderate shock' },
              { value: 'heavy', label: 'Heavy shock' },
            ]}
            help="K_o from Shigley 10e Fig. 14-17."
          />
          <NumberField
            path={p('overloadOverride')}
            label="K_o override (optional)"
            q="none"
            allowBlank
          />
          <SelectField
            path={p('meshCurve')}
            label="Gear unit accuracy (mesh alignment)"
            options={Object.entries(CMA_CONSTANTS).map(([k, v]) => ({ value: k, label: v.label }))}
          />
          <CheckField path={p('crowned')} label="Teeth crowned or leads modified (C_mc = 0.8)" />
          <CheckField
            path={p('adjustedAtAssembly')}
            label="Mesh adjusted at assembly or lapped (C_e = 0.8)"
          />
          <NumberField
            path={p('s1OverS')}
            label="Pinion offset ratio S₁/S"
            q="none"
            min={0}
            help="Offset of the pinion from the bearing span centre ÷ span. Below 0.175 gives C_pm = 1.0."
          />
          <SelectField
            path={p('sizeFactorMode')}
            label="Size factor K_s"
            options={[
              { value: 'unity', label: 'Unity (AGMA 2001-D04 cl. 20.2)' },
              { value: 'lewis', label: 'Lewis form (Shigley §14-10)' },
            ]}
          />
          <NumberField
            path={p('life')}
            label="Design life at this load"
            q="time"
            min={0}
            help="Hours at the design load case. Pinion cycles = 60 × hours × rpm."
          />
          <SelectField
            path={p('reliability')}
            label="Reliability (AGMA Table 11)"
            options={[
              { value: 0.5, label: '0.5 (K_R 0.70)' },
              { value: 0.9, label: '0.9 (K_R 0.85)' },
              { value: 0.99, label: '0.99 (K_R 1.00)' },
              { value: 0.999, label: '0.999 (K_R 1.25)' },
              { value: 0.9999, label: '0.9999 (K_R 1.50)' },
            ]}
          />
          <SelectField
            path={p('stressCycleCurve')}
            label="Stress cycle curve above the knee"
            options={[
              { value: 'upper', label: 'Upper (general applications)' },
              { value: 'lower', label: 'Lower (critical service)' },
            ]}
          />
          <CheckField path={p('above250F')} label="Gear blank runs above 250 °F (121 °C)" />
          <NumberField
            path={p('surfaceFactorCf')}
            label="Surface condition factor C_f"
            q="none"
            min={1}
            help="1.0 unless a detrimental surface finish is known (AGMA cl. 13)."
          />
        </div>
      </details>
      <div className="two-col">
        <MemberFields index={index} role="pinion" />
        <MemberFields index={index} role="gear" />
      </div>
      <div className="checks-grid">
        {checks.map((c) => (
          <CheckCard key={c.id} check={c} />
        ))}
      </div>
    </section>
  );
}

function useChecks(stageId: string) {
  const { evaluation } = useStore();
  return evaluation.checks.filter((c) => c.id.startsWith(`gear-${stageId}-`));
}

export function GearsPage() {
  const { design, dispatch } = useStore();
  return (
    <div className="page">
      <header className="page-head">
        <p className="step-no">Step 2 of 3</p>
        <h1>Spur gear stress (AGMA 2001-D04)</h1>
        <p className="lede">
          Each mesh is checked four ways: bending at the tooth root and pitting at the tooth
          surface, for the pinion and the gear. The load comes from the design case on the
          Drivetrain step.
        </p>
      </header>
      <section className="panel" aria-labelledby="tg-h">
        <h2 id="tg-h">Targets</h2>
        <div className="grid-fields">
          <NumberField
            path={['targets', 'bendingSF']}
            label="Bending safety factor target S_F"
            q="none"
            min={0}
            help="Margin default 2.0 (Shigley Ex. 14-8 uses a design factor of 2)."
          />
          <NumberField
            path={['targets', 'contactSH']}
            label="Contact safety factor target S_H"
            q="none"
            min={0}
            help="Default √2 ≈ 1.41, the same load margin as S_F = 2, because contact stress grows with √load."
          />
        </div>
      </section>
      {design.stages.map((s, i) => (
        <StageEditor key={s.id} s={s} index={i} />
      ))}
      <div className="actions">
        <button
          type="button"
          className="btn"
          onClick={() => dispatch({ type: 'replace', design: addStage(design) })}
        >
          Add a gear stage
        </button>
        <button
          type="button"
          className="btn ghost"
          disabled={design.stages.length <= 1}
          onClick={() => dispatch({ type: 'replace', design: removeStage(design) })}
        >
          Remove last stage
        </button>
      </div>
    </div>
  );
}
