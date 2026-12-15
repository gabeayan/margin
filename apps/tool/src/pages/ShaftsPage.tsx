import { BEARINGS, findBearing, MM, newId, type Shaft } from '@margin/engine';
import { useState } from 'react';
import { CheckCard } from '../components/CheckCard';
import { CheckField, NumberField, SelectField, TextField } from '../components/fields';
import { Schematic, type BearingRef } from '../components/Schematic';
import { useStore } from '../state/store';
import { show } from '../units';

const bearingOptions = BEARINGS.map((b) => ({
  value: b.designation,
  label: `${b.designation} — ${b.bore * 1000}×${b.outerDiameter * 1000}×${b.width * 1000} mm, C ${b.C / 1000} kN`,
}));

function BearingPanel({ sel }: { sel: BearingRef }) {
  const { design, evaluation, patch } = useStore();
  const sh = design.shafts[sel.shaft];
  if (!sh) return null;
  const key = sel.which === 'A' ? 'bearingA' : 'bearingB';
  const seat = sh[key];
  const spec = findBearing(seat.designation);
  const checks = evaluation.checks.filter((c) => c.id.startsWith(`bearing-${sh.id}-${sel.which}-`));
  return (
    <section className="panel bearing-panel" aria-labelledby="bp-h" data-testid="bearing-panel">
      <h2 id="bp-h">
        {sh.label}, bearing {sel.which}
      </h2>
      <div className="grid-fields">
        <div className="field">
          <label htmlFor="bearing-swap">Bearing (SKF deep-groove ball, library)</label>
          <select
            id="bearing-swap"
            data-testid="bearing-select"
            value={seat.designation}
            onChange={(e) =>
              patch([{ path: ['shafts', sel.shaft, key, 'designation'], value: e.target.value }])
            }
          >
            {!spec ? (
              <option value={seat.designation}>{seat.designation} (not in library)</option>
            ) : null}
            {bearingOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {spec ? (
            <p className="help">
              d × D × B {spec.bore * 1000} × {spec.outerDiameter * 1000} × {spec.width * 1000} mm ·
              C {spec.C / 1000} kN · C0 {spec.C0 / 1000} kN · limiting speed {spec.limitingSpeedRpm}{' '}
              rpm.{' '}
              <a href={spec.source} target="_blank" rel="noreferrer">
                Catalog page
              </a>{' '}
              <span className="flag-tag">Unverified</span>
            </p>
          ) : null}
        </div>
        <NumberField
          path={['shafts', sel.shaft, key, 'seatDiameter']}
          label="Shaft seat diameter"
          q="smallLength"
        />
        <NumberField
          path={['shafts', sel.shaft, key, 'position']}
          label="Axial position"
          q="length"
        />
      </div>
      <div className="checks-grid">
        {checks.map((c) => (
          <CheckCard key={c.id} check={c} />
        ))}
      </div>
    </section>
  );
}

function ShaftEditor({ sh, index }: { sh: Shaft; index: number }) {
  const { design, evaluation, patch } = useStore();
  const p = (...k: (string | number)[]) => ['shafts', index, ...k];
  const loads = evaluation.shaftLoads[index];
  const speed = evaluation.drivetrain.design?.shafts[index]?.speed;
  return (
    <section className="panel" aria-labelledby={`sh-${sh.id}`}>
      <h2 id={`sh-${sh.id}`}>
        {sh.label}
        {speed ? <span className="muted"> · {show(design.units, speed, 'speed')}</span> : null}
      </h2>
      <div className="grid-fields">
        <TextField path={p('label')} label="Shaft name" />
        <SelectField
          path={p('bearingA', 'designation')}
          label="Bearing A"
          options={bearingOptions}
        />
        <NumberField path={p('bearingA', 'position')} label="Bearing A position" q="length" />
        <NumberField
          path={p('bearingA', 'seatDiameter')}
          label="Bearing A seat diameter"
          q="smallLength"
        />
        <SelectField
          path={p('bearingB', 'designation')}
          label="Bearing B"
          options={bearingOptions}
        />
        <NumberField path={p('bearingB', 'position')} label="Bearing B position" q="length" />
        <NumberField
          path={p('bearingB', 'seatDiameter')}
          label="Bearing B seat diameter"
          q="smallLength"
        />
        {sh.gearPosition !== null ? (
          <NumberField
            path={p('gearPosition')}
            label={`${design.stages[index - 1]?.label ?? ''} gear position`}
            q="length"
          />
        ) : null}
        {sh.pinionPosition !== null ? (
          <NumberField
            path={p('pinionPosition')}
            label={`${design.stages[index]?.label ?? ''} pinion position`}
            q="length"
          />
        ) : null}
      </div>
      <fieldset className="member">
        <legend>Other loads on this shaft (belt, sprocket, CV joint)</legend>
        <p className="help">
          Direction is the angle in the end view: 0° points right, 90° up, 180° left. Position is
          along the shaft, on the same axis as the bearings; a position outside the bearings is an
          overhung load.
        </p>
        {sh.externalLoads.map((l, j) => (
          <div className="row-fields" key={l.id}>
            <TextField path={p('externalLoads', j, 'label')} label="Load name" />
            <NumberField
              path={p('externalLoads', j, 'magnitude')}
              label="Magnitude"
              q="force"
              min={0}
            />
            <NumberField path={p('externalLoads', j, 'angle')} label="Direction" q="angle" />
            <NumberField path={p('externalLoads', j, 'position')} label="Position" q="length" />
            <button
              type="button"
              className="btn ghost"
              onClick={() =>
                patch([
                  { path: p('externalLoads'), value: sh.externalLoads.filter((_, k) => k !== j) },
                ])
              }
            >
              Remove load
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn"
          onClick={() =>
            patch([
              {
                path: p('externalLoads'),
                value: [
                  ...sh.externalLoads,
                  {
                    id: newId('l'),
                    label: 'New load',
                    magnitude: 0,
                    angle: 0,
                    position: sh.bearingA.position - 30 * MM,
                  },
                ],
              },
            ])
          }
        >
          Add a load
        </button>
      </fieldset>
      <details className="sub-panel">
        <summary>Life target and factors</summary>
        <div className="grid-fields">
          <NumberField path={p('targetLife')} label="Target bearing life" q="time" min={0} />
          <NumberField
            path={p('applicationFactor')}
            label="Application factor a_f"
            q="none"
            min={1}
            help="Shigley Table 11-5: precision gearing 1.0–1.1, commercial gearing 1.1–1.3, light impact 1.2–1.5."
          />
          <NumberField path={p('axialLoad')} label="Axial (thrust) load" q="force" min={0} />
          <SelectField
            path={p('axialBearing')}
            label="Bearing that takes the thrust"
            options={[
              { value: 'A', label: 'Bearing A' },
              { value: 'B', label: 'Bearing B' },
            ]}
          />
          <SelectField
            path={p('rotationFactor')}
            label="Rotating ring (V)"
            options={[
              { value: 1, label: 'Inner ring rotates (V = 1)' },
              { value: 1.2, label: 'Outer ring rotates (V = 1.2)' },
            ]}
          />
          <CheckField
            path={p('reliabilityAdjust')}
            label="Adjust life for reliability other than 90 %"
          />
          {sh.reliabilityAdjust ? (
            <NumberField
              path={p('reliability')}
              label="Reliability R"
              q="none"
              min={0.5}
              max={0.9999}
            />
          ) : null}
        </div>
      </details>
      {loads?.reactions ? (
        <p className="reactions num">
          Reactions: A {show(design.units, loads.reactions.A.radial, 'force')} · B{' '}
          {show(design.units, loads.reactions.B.radial, 'force')}
        </p>
      ) : null}
    </section>
  );
}

export function ShaftsPage() {
  const { design, evaluation } = useStore();
  const [sel, setSel] = useState<BearingRef | null>(null);
  const bearingChecks = evaluation.checks.filter((c) => c.module === 'bearing');
  return (
    <div className="page">
      <header className="page-head">
        <p className="step-no">Step 3 of 3</p>
        <h1>Shafts and bearings</h1>
        <p className="lede">
          Margin resolves the gear tooth forces and any belt or sprocket load into reactions at each
          bearing, then checks fatigue life (L10) and static load against the library ratings.
        </p>
      </header>
      <section className="panel" aria-label="Schematic">
        <Schematic selected={sel} onSelect={setSel} />
      </section>
      {sel ? (
        <BearingPanel sel={sel} />
      ) : (
        <p className="hint">Select a bearing in the schematic to swap it and see its checks.</p>
      )}
      {design.shafts.map((sh, i) => (
        <ShaftEditor key={sh.id} sh={sh} index={i} />
      ))}
      <section aria-labelledby="bc-h">
        <h2 id="bc-h">All bearing checks</h2>
        <div className="checks-grid">
          {bearingChecks.map((c) => (
            <CheckCard key={c.id} check={c} />
          ))}
        </div>
      </section>
    </div>
  );
}
