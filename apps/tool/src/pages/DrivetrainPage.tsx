import { fromRpm, type CaseResult } from '@margin/engine';
import { NumberField, SelectField } from '../components/fields';
import { useStore } from '../state/store';
import { show } from '../units';

function CaseTable({ c, title }: { c: CaseResult | null; title: string }) {
  const { design } = useStore();
  if (!c) return null;
  const u = design.units;
  return (
    <div className="table-wrap">
      <table className="data">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Shaft</th>
            <th scope="col" className="num">
              Torque
            </th>
            <th scope="col" className="num">
              Speed
            </th>
            <th scope="col" className="num">
              Power
            </th>
          </tr>
        </thead>
        <tbody>
          {c.shafts.map((s) => (
            <tr key={s.shaftIndex}>
              <th scope="row">{s.label}</th>
              <td className="num">{show(u, s.torque, 'torque')}</td>
              <td className="num">{show(u, s.speed, 'speed')}</td>
              <td className="num">{show(u, s.power, 'power')}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Wheels (axle total)</th>
            <td className="num">{show(u, c.wheelTorque, 'torque')}</td>
            <td className="num">{show(u, c.wheelSpeed, 'speed')}</td>
            <td className="num">{show(u, c.wheelTorque * c.wheelSpeed, 'power')}</td>
          </tr>
        </tfoot>
      </table>
      <dl className="kv">
        <div>
          <dt>Vehicle speed</dt>
          <dd className="num">
            {Number.isFinite(c.vehicleSpeed)
              ? show(u, c.vehicleSpeed, 'velocity')
              : '— (needs tire radius)'}
          </dd>
        </div>
        <div>
          <dt>Tractive force</dt>
          <dd className="num">
            {Number.isFinite(c.tractiveForce) ? show(u, c.tractiveForce, 'force') : '—'}
          </dd>
        </div>
        <div>
          <dt>Overall ratio</dt>
          <dd className="num">{c.overallRatio.toFixed(2)} : 1</dd>
        </div>
      </dl>
    </div>
  );
}

export function DrivetrainPage() {
  const { design, evaluation, patch } = useStore();
  const dt = evaluation.drivetrain;
  const curve = design.drivetrain.torqueCurve;
  return (
    <div className="page">
      <header className="page-head">
        <p className="step-no">Step 1 of 3</p>
        <h1>Drivetrain torque and speed</h1>
        <p className="lede">
          Start from the engine. Margin carries torque and speed through the CVT and each gear mesh,
          applying the efficiency of each element, and finds the worst-case load every shaft must
          carry.
        </p>
      </header>
      <div className="two-col">
        <section className="panel" aria-labelledby="eng-h">
          <h2 id="eng-h">Engine</h2>
          <NumberField
            path={['drivetrain', 'engineTorque']}
            label="Peak torque"
            q="torque"
            allowBlank
            testId="engine-torque"
            help="From your engine's published torque curve."
          />
          <NumberField
            path={['drivetrain', 'engineTorqueSpeed']}
            label="Speed at peak torque"
            q="speed"
            allowBlank
          />
          <NumberField
            path={['drivetrain', 'engineMaxSpeed']}
            label="Governed (maximum) speed"
            q="speed"
            allowBlank
            help="Used for the CVT high case and top speed."
          />
          <details className="sub-panel">
            <summary>Torque curve table (optional)</summary>
            <p className="help">
              When two or more rows are entered, Margin uses the curve maximum as peak torque, and
              reads torque at governed speed for the CVT high case.
            </p>
            {curve.map((_, i) => (
              <div className="row-fields" key={i}>
                <NumberField
                  path={['drivetrain', 'torqueCurve', i, 'speed']}
                  label={`Row ${i + 1} speed`}
                  q="speed"
                />
                <NumberField
                  path={['drivetrain', 'torqueCurve', i, 'torque']}
                  label={`Row ${i + 1} torque`}
                  q="torque"
                />
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() =>
                    patch([
                      {
                        path: ['drivetrain', 'torqueCurve'],
                        value: curve.filter((__, j) => j !== i),
                      },
                    ])
                  }
                >
                  Remove row {i + 1}
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn"
              onClick={() => {
                const last = curve[curve.length - 1];
                patch([
                  {
                    path: ['drivetrain', 'torqueCurve'],
                    value: [
                      ...curve,
                      {
                        speed: last
                          ? last.speed + fromRpm(400)
                          : (design.drivetrain.engineTorqueSpeed ?? fromRpm(2000)),
                        torque: last?.torque ?? design.drivetrain.engineTorque ?? 10,
                      },
                    ],
                  },
                ]);
              }}
            >
              Add row
            </button>
          </details>
        </section>
        <section className="panel" aria-labelledby="cvt-h">
          <h2 id="cvt-h">CVT, final drive and wheels</h2>
          <NumberField
            path={['drivetrain', 'cvtLow']}
            label="CVT low ratio"
            q="none"
            allowBlank
            min={0}
            help="Largest reduction, for example 3.0 means the engine turns 3 times per input-shaft turn."
          />
          <NumberField
            path={['drivetrain', 'cvtHigh']}
            label="CVT high ratio"
            q="none"
            allowBlank
            min={0}
            help="Smallest ratio (overdrive is below 1)."
          />
          <NumberField
            path={['drivetrain', 'beltEfficiency']}
            label="CVT belt efficiency (0–1)"
            q="none"
            allowBlank
            min={0}
            max={1}
            help="Shigley §17-2 gives 70–96 % for V-belt drives. Use your CVT maker's figure if you have it."
          />
          <NumberField
            path={['drivetrain', 'finalDriveRatio']}
            label="Final drive ratio after the gearbox"
            q="none"
            min={0}
            help="Use 1 if the gearbox output drives the axle directly."
          />
          <NumberField
            path={['drivetrain', 'finalDriveEfficiency']}
            label="Final drive efficiency (0–1)"
            q="none"
            min={0}
            max={1}
          />
          <NumberField
            path={['drivetrain', 'tireRadius']}
            label="Loaded tire radius"
            q="length"
            allowBlank
          />
          <SelectField
            path={['drivetrain', 'loadCase']}
            label="Design load case for gears and bearings"
            options={[
              { value: 'cvtLow', label: 'CVT low at peak torque (highest torque, recommended)' },
              { value: 'cvtHigh', label: 'CVT high at governed speed' },
            ]}
          />
          <SelectField
            path={['drivetrain', 'inputRotation']}
            label="Input shaft rotation in the end view"
            options={[
              { value: 'ccw', label: 'Counter-clockwise' },
              { value: 'cw', label: 'Clockwise' },
            ]}
            help="Sets the direction of the gear tooth forces on each shaft."
          />
        </section>
      </div>
      <section className="panel" aria-labelledby="eff-h">
        <h2 id="eff-h">Mesh efficiencies</h2>
        <p className="help">
          Shigley §18-2: about 1–2 % loss per mesh. Dudley Table 2.1: external spur gears 97–99.5 %.
        </p>
        <div className="grid-fields">
          {design.stages.map((s, i) => (
            <NumberField
              key={s.id}
              path={['stages', i, 'meshEfficiency']}
              label={`${s.label} mesh efficiency (0–1)`}
              q="none"
              min={0}
              max={1}
            />
          ))}
        </div>
      </section>
      <section className="panel results" aria-labelledby="res-h" aria-live="polite">
        <h2 id="res-h">Results</h2>
        {!dt.ok ? (
          <div className="missing">
            <p>Margin needs:</p>
            <ul>
              {dt.missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <div className="two-col">
              <CaseTable c={dt.low} title="CVT low (peak torque)" />
              <CaseTable c={dt.high} title="CVT high (governed speed)" />
            </div>
            <p className="design-case">
              <strong>Design load case:</strong>{' '}
              {design.drivetrain.loadCase === 'cvtLow' ? 'CVT low at peak torque' : 'CVT high'}. The
              gear and bearing checks use this case.
            </p>
            {dt.missing.length ? (
              <p className="help">Still missing: {dt.missing.join(' ')}</p>
            ) : null}
            <details className="math">
              <summary>Show the math</summary>
              <ol className="working">
                {(design.drivetrain.loadCase === 'cvtHigh' && dt.high
                  ? dt.high
                  : dt.low)!.working.map((w, i) => (
                  <li className="work" key={i}>
                    <div className="work-head">
                      <span className="work-label">{w.label}</span>
                      <span className="work-result num">
                        {Number.isFinite(w.result) ? show(design.units, w.result, w.quantity) : '—'}
                      </span>
                    </div>
                    <code className="eq">{w.equation}</code>
                    <code className="sub">{w.substituted}</code>
                    <span className="src">Source: {w.source}</span>
                  </li>
                ))}
              </ol>
              <h4>Assumptions</h4>
              <ul className="assumptions">
                {dt.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </details>
            <details className="why">
              <summary>Why this matters</summary>
              <p>
                Every later check depends on how much torque each shaft carries. A gearbox reduces
                speed and multiplies torque, so the output shaft sees many times the engine torque.
                Sizing parts for the wrong load, or forgetting that the CVT low ratio multiplies
                torque before the gearbox even starts, is one of the most common reasons student
                drivetrains break.
              </p>
            </details>
          </>
        )}
      </section>
    </div>
  );
}
