import {
  importDesign,
  type CheckResult,
  type Design,
  evaluate,
  type ModuleId,
} from '@margin/engine';
import { useEffect, useMemo, useRef, useState } from 'react';
import { countEvent } from '../../../../shared/analytics';
import { CheckCard, StatusBadge } from '../components/CheckCard';
import { useStore } from '../state/store';
import { show } from '../units';
import config from '../../../../margin.config.json';

const MODULE_TITLES: Record<ModuleId, string> = {
  drivetrain: 'Drivetrain',
  gear: 'Gears (AGMA 2001-D04)',
  bearing: 'Bearings',
};

export function Summary() {
  const { evaluation } = useStore();
  const s = evaluation.summary;
  return (
    <p className="summary" aria-live="polite" data-testid="summary">
      <span className="s-pass">
        <StatusBadge status="pass" compact /> {s.pass} pass
      </span>
      <span className="s-marginal">
        <StatusBadge status="marginal" compact /> {s.marginal} marginal
      </span>
      <span className="s-fail">
        <StatusBadge status="fail" compact /> {s.fail} fail
      </span>
      {s.incomplete ? (
        <span className="s-incomplete">
          <StatusBadge status="incomplete" compact /> {s.incomplete} incomplete
        </span>
      ) : null}
    </p>
  );
}

export function ReviewPage() {
  const { evaluation } = useStore();
  const [onlyProblems, setOnly] = useState(false);
  const checks = evaluation.checks.filter((c) => !onlyProblems || c.status !== 'pass');
  const groups: ModuleId[] = ['gear', 'bearing'];
  return (
    <div className="page">
      <header className="page-head">
        <p className="step-no">Review</p>
        <h1>Every check</h1>
        <p className="lede">
          All checks for this design in one place. Failing checks list fixes you can apply with one
          click.
        </p>
        <Summary />
        <label className="inline-check">
          <input
            type="checkbox"
            checked={onlyProblems}
            onChange={(e) => setOnly(e.target.checked)}
          />{' '}
          Show only checks that are not passing
        </label>
      </header>
      {groups.map((g) => {
        const list = checks.filter((c) => c.module === g);
        if (!list.length) return null;
        return (
          <section key={g} aria-labelledby={`rv-${g}`}>
            <h2 id={`rv-${g}`}>{MODULE_TITLES[g]}</h2>
            <div className="checks-grid">
              {list.map((c) => (
                <CheckCard key={c.id} check={c} />
              ))}
            </div>
          </section>
        );
      })}
      {checks.length === 0 ? <p className="hint">Every check passes.</p> : null}
    </div>
  );
}

function download(name: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slug(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'design'
  );
}

export function DesignsPage({ go }: { go: (route: string) => void }) {
  const { designs, design, dispatch } = useStore();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pick, setPick] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="page">
      <header className="page-head">
        <h1>Your designs</h1>
        <p className="lede">
          Designs are saved in this browser automatically. Nothing is uploaded. Export a design to
          keep a copy or share it.
        </p>
      </header>
      <div className="actions">
        <button
          type="button"
          className="btn"
          onClick={() => dispatch({ type: 'new', kind: 'blank' })}
          data-testid="new-design"
        >
          New blank design
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            countEvent('ev-example');
            dispatch({ type: 'new', kind: 'example' });
          }}
        >
          New copy of the example
        </button>
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          Import JSON…
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          data-testid="import-file"
          aria-label="Import a design file"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const r = importDesign(await f.text());
            if (r.ok) {
              dispatch({ type: 'import', design: r.design });
              setMsg(`Imported “${r.design.name}” and opened it.`);
            } else setMsg(`Could not import: ${r.error}`);
          }}
        />
      </div>
      {msg ? (
        <p className="notice" role="status">
          {msg}
        </p>
      ) : null}
      <div className="table-wrap">
        <table className="data designs">
          <caption className="sr-only">Saved designs</caption>
          <thead>
            <tr>
              <th scope="col">Compare</th>
              <th scope="col">Name</th>
              <th scope="col">Last changed</th>
              <th scope="col">Checks</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {designs.map((d) => {
              const ev = evaluate(d);
              const active = d.id === design.id;
              return (
                <tr key={d.id} className={active ? 'active' : ''} data-testid="design-row">
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${d.name} to compare`}
                      checked={pick.includes(d.id)}
                      onChange={(e) =>
                        setPick((p) =>
                          e.target.checked
                            ? [...p.filter((x) => x !== d.id), d.id].slice(-2)
                            : p.filter((x) => x !== d.id),
                        )
                      }
                    />
                  </td>
                  <th scope="row">
                    {renaming === d.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          dispatch({ type: 'rename', id: d.id, name });
                          setRenaming(null);
                        }}
                      >
                        <label className="sr-only" htmlFor={`rn-${d.id}`}>
                          New name
                        </label>
                        <input
                          id={`rn-${d.id}`}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          autoFocus
                          data-testid="rename-input"
                        />
                        <button className="btn small" type="submit">
                          Save
                        </button>
                      </form>
                    ) : (
                      <>
                        {d.name} {d.isExample ? <span className="tag">Example</span> : null}{' '}
                        {active ? <span className="tag">Open</span> : null}
                      </>
                    )}
                  </th>
                  <td>{new Date(d.updatedAt).toLocaleString()}</td>
                  <td className="nowrap">
                    {ev.summary.fail} fail · {ev.summary.marginal} marginal · {ev.summary.pass} pass
                  </td>
                  <td className="row-actions">
                    <button
                      type="button"
                      className={`btn small${active ? '' : ' primary'}`}
                      onClick={() => {
                        if (!active) dispatch({ type: 'select', id: d.id });
                        go('drivetrain');
                      }}
                      aria-label={active ? `${d.name} is open. Go to its inputs` : `Open ${d.name}`}
                      data-testid="open-design"
                    >
                      {active ? 'Continue' : 'Open'}
                    </button>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => {
                        setRenaming(d.id);
                        setName(d.name);
                      }}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => dispatch({ type: 'duplicate', id: d.id })}
                    >
                      Duplicate
                    </button>
                    {d.isExample ? (
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => dispatch({ type: 'unmark-example', id: d.id })}
                        data-testid="unmark-example"
                      >
                        Remove example label
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => {
                        countEvent('ev-export');
                        download(`${slug(d.name)}.margin.json`, JSON.stringify(d, null, 2));
                      }}
                    >
                      Export
                    </button>
                    <button
                      type="button"
                      className="btn small danger"
                      onClick={() => {
                        if (window.confirm(`Delete “${d.name}”? This cannot be undone.`))
                          dispatch({ type: 'delete', id: d.id });
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="actions">
        <button
          type="button"
          className="btn primary"
          disabled={pick.length !== 2}
          onClick={() => go(`compare/${pick[0]}/${pick[1]}`)}
          data-testid="compare-btn"
        >
          Compare selected ({pick.length}/2)
        </button>
      </div>
    </div>
  );
}

function headlineText(d: Design, c: CheckResult | undefined): string {
  if (!c) return '—';
  if (c.status === 'incomplete') return 'incomplete';
  return show(d.units, c.headline.value, c.headline.quantity, undefined, 3);
}

export function ComparePage({ a, b, go }: { a: string; b: string; go: (r: string) => void }) {
  const { designs } = useStore();
  const da = designs.find((d) => d.id === a);
  const db = designs.find((d) => d.id === b);
  const ea = useMemo(() => (da ? evaluate(da) : null), [da]);
  const eb = useMemo(() => (db ? evaluate(db) : null), [db]);
  if (!da || !db || !ea || !eb)
    return (
      <div className="page">
        <h1>Compare designs</h1>
        <p>
          Choose two designs on the{' '}
          <button className="link" onClick={() => go('designs')}>
            Designs
          </button>{' '}
          page.
        </p>
      </div>
    );
  // Match checks by position (subject + title), since ids include per-design element ids.
  const keyOf = (c: CheckResult) => `${c.subject.replace(/\(.*\)/, '')}|${c.title}`;
  const keys = Array.from(new Set([...ea.checks.map(keyOf), ...eb.checks.map(keyOf)]));
  const dtRow = (label: string, f: (d: Design, e: typeof ea) => string) => (
    <tr>
      <th scope="row">{label}</th>
      <td className="num">{f(da, ea)}</td>
      <td className="num">{f(db, eb)}</td>
    </tr>
  );
  return (
    <div className="page" data-testid="compare">
      <header className="page-head">
        <h1>Compare designs</h1>
      </header>
      <div className="table-wrap">
        <table className="data compare">
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">{da.name}</th>
              <th scope="col">{db.name}</th>
            </tr>
          </thead>
          <tbody>
            {dtRow('Checks failing', (_, e) => String(e!.summary.fail))}
            {dtRow('Overall ratio (CVT low)', (_, e) =>
              e!.drivetrain.low ? `${e!.drivetrain.low.overallRatio.toFixed(2)} : 1` : '—',
            )}
            {dtRow('Top speed (CVT high)', (d, e) =>
              e!.drivetrain.high && Number.isFinite(e!.drivetrain.high.vehicleSpeed)
                ? show(d.units, e!.drivetrain.high.vehicleSpeed, 'velocity')
                : '—',
            )}
            {dtRow('Output torque (CVT low)', (d, e) => {
              const s = e!.drivetrain.low?.shafts;
              return s ? show(d.units, s[s.length - 1]!.torque, 'torque') : '—';
            })}
            {keys.map((k) => {
              const ca = ea.checks.find((c) => keyOf(c) === k);
              const cb = eb.checks.find((c) => keyOf(c) === k);
              const ref = ca ?? cb!;
              return (
                <tr key={k}>
                  <th scope="row">
                    {ref.subject.replace(/\s*\(.*\)/, '')} — {ref.title}
                  </th>
                  <td className="num">
                    {ca ? <StatusBadge status={ca.status} compact /> : null} {headlineText(da, ca)}
                    {ca && ref.module === 'bearing' ? (
                      <span className="muted"> {ca.subject.match(/\((.*)\)/)?.[1]}</span>
                    ) : null}
                  </td>
                  <td className="num">
                    {cb ? <StatusBadge status={cb.status} compact /> : null} {headlineText(db, cb)}
                    {cb && ref.module === 'bearing' ? (
                      <span className="muted"> {cb.subject.match(/\((.*)\)/)?.[1]}</span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReportPage() {
  const { design, evaluation } = useStore();
  useEffect(() => countEvent('ev-report', true), []);
  const dt = evaluation.drivetrain;
  const u = design.units;
  return (
    <div className="page report" data-testid="report">
      <header className="page-head">
        <p className="step-no">Calculation report</p>
        <h1>{design.name}</h1>
        <p className="lede">
          Generated by {config.productName} on {new Date().toLocaleDateString()}. Screening-level
          results: not a replacement for FEA, testing or engineering review. Every value below shows
          its equation, substituted numbers and source.
        </p>
        {design.isExample ? (
          <p className="notice">
            This is the bundled example design. Its engine, CVT and tire values are illustration
            values only.
          </p>
        ) : null}
        <Summary />
        <div className="actions no-print">
          <button
            type="button"
            className="btn primary"
            onClick={() => window.print()}
            data-testid="print-btn"
          >
            Print or save as PDF
          </button>
        </div>
      </header>
      <section aria-labelledby="r-dt">
        <h2 id="r-dt">1. Drivetrain</h2>
        {dt.low ? (
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Shaft</th>
                <th scope="col" className="num">
                  Torque, CVT low
                </th>
                <th scope="col" className="num">
                  Speed, CVT low
                </th>
                <th scope="col" className="num">
                  Torque, CVT high
                </th>
                <th scope="col" className="num">
                  Speed, CVT high
                </th>
              </tr>
            </thead>
            <tbody>
              {dt.low.shafts.map((s, i) => (
                <tr key={i}>
                  <th scope="row">{s.label}</th>
                  <td className="num">{show(u, s.torque, 'torque')}</td>
                  <td className="num">{show(u, s.speed, 'speed')}</td>
                  <td className="num">
                    {dt.high ? show(u, dt.high.shafts[i]!.torque, 'torque') : '—'}
                  </td>
                  <td className="num">
                    {dt.high ? show(u, dt.high.shafts[i]!.speed, 'speed') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Drivetrain inputs are incomplete: {dt.missing.join(' ')}</p>
        )}
        {dt.assumptions.length ? (
          <ul className="assumptions">
            {dt.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        ) : null}
      </section>
      <section aria-labelledby="r-g">
        <h2 id="r-g">2. Gear checks</h2>
        {evaluation.checks
          .filter((c) => c.module === 'gear')
          .map((c) => (
            <CheckCard key={c.id} check={c} printMode />
          ))}
      </section>
      <section aria-labelledby="r-b">
        <h2 id="r-b">3. Bearing checks</h2>
        {evaluation.checks
          .filter((c) => c.module === 'bearing')
          .map((c) => (
            <CheckCard key={c.id} check={c} printMode />
          ))}
      </section>
    </div>
  );
}
