import type { CheckResult, Status, Working } from '@margin/engine';
import { countEvent } from '../../../../shared/analytics';
import { useStore } from '../state/store';
import { formatNumber, show } from '../units';

const STATUS_TEXT: Record<Status, string> = {
  pass: 'Pass',
  marginal: 'Marginal',
  fail: 'Fail',
  incomplete: 'Incomplete',
};

/** Status icon + word; never colour alone (SPEC UX rule 2). */
export function StatusBadge({ status, compact }: { status: Status; compact?: boolean }) {
  return (
    <span className={`badge s-${status}`} data-status={status}>
      <StatusIcon status={status} />
      {compact ? (
        <span className="sr-only">{STATUS_TEXT[status]}</span>
      ) : (
        <span>{STATUS_TEXT[status]}</span>
      )}
    </span>
  );
}

export function StatusIcon({ status }: { status: Status }) {
  const common = {
    width: 14,
    height: 14,
    viewBox: '0 0 16 16',
    'aria-hidden': true,
    focusable: false,
  } as const;
  switch (status) {
    case 'pass':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M4.5 8.2l2.3 2.3 4.7-4.9" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'marginal':
      return (
        <svg {...common}>
          <path
            d="M8 1.5l7 13H1z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M8 6v4M8 11.6v1.2" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'fail':
      return (
        <svg {...common}>
          <rect x="1.5" y="1.5" width="13" height="13" rx="2" fill="currentColor" />
          <path d="M5 5l6 6M11 5l-6 6" stroke="var(--bg)" strokeWidth="1.9" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle
            cx="8"
            cy="8"
            r="7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeDasharray="2.5 2"
          />
          <path d="M5 8h6" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
  }
}

/** Bar from 0 to 2 × target with a tick at the target. */
export function MarginBar({
  value,
  target,
  status,
  label,
}: {
  value: number;
  target: number;
  status: Status;
  label: string;
}) {
  const max = target * 2;
  const pct = Number.isFinite(value)
    ? Math.max(0, Math.min(1, value / max)) * 100
    : status === 'pass'
      ? 100
      : 0;
  return (
    <div
      className={`marginbar s-${status}`}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Number.isFinite(value) ? Math.min(value, max) : 0}
      aria-valuetext={
        Number.isFinite(value)
          ? `${formatNumber(value / target, 3)} times the target`
          : 'not available'
      }
    >
      <div className="fill" style={{ width: `${pct}%` }} />
      <div className="tick" style={{ left: '50%' }} title="Target" />
      <span className="tick-label" style={{ left: '50%' }}>
        target
      </span>
    </div>
  );
}

function WorkingRow({ w }: { w: Working }) {
  const { design } = useStore();
  return (
    <li className="work">
      <div className="work-head">
        <span className="work-label">{w.label}</span>
        {Number.isFinite(w.result) ? (
          <span className="work-result num">{show(design.units, w.result, w.quantity)}</span>
        ) : null}
      </div>
      <code className="eq">{w.equation}</code>
      <code className="sub">{w.substituted}</code>
      <span className="src">Source: {w.source}</span>
    </li>
  );
}

export function MathPanel({ check, open }: { check: CheckResult; open?: boolean }) {
  return (
    <details className="math" open={open}>
      <summary>Show the math</summary>
      <ol className="working">
        {check.working.map((w, i) => (
          <WorkingRow key={i} w={w} />
        ))}
      </ol>
      {check.assumptions.length ? (
        <>
          <h4>Assumptions</h4>
          <ul className="assumptions">
            {check.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </>
      ) : null}
    </details>
  );
}

export function CheckCard({ check, printMode }: { check: CheckResult; printMode?: boolean }) {
  const { design, patch } = useStore();
  const { headline } = check;
  const valueText =
    check.status === 'incomplete'
      ? '—'
      : show(design.units, headline.value, headline.quantity, undefined, 3);
  const targetText = show(design.units, headline.target, headline.quantity, undefined, 3);
  const marginPct = Number.isFinite(check.margin)
    ? `${check.margin >= 0 ? '+' : '−'}${formatNumber(Math.abs(check.margin) * 100, 3)} %`
    : '';
  return (
    <article
      className={`check s-${check.status}`}
      data-check-id={check.id}
      data-testid="check"
      aria-labelledby={`${check.id}-t`}
    >
      <header className="check-head">
        <div>
          <p className="eyebrow">{check.subject}</p>
          <h3 id={`${check.id}-t`}>{check.title}</h3>
        </div>
        <StatusBadge status={check.status} />
      </header>
      <div className="headline">
        <div>
          <p className="hl-label">{headline.label}</p>
          <p className="hl-value num" data-testid="headline-value">
            {valueText}
          </p>
        </div>
        <div className="hl-target">
          <p className="hl-label">Target</p>
          <p className="num">{targetText}</p>
          {marginPct ? (
            <p className="num margin-text" title="(value / target) − 1">
              margin {marginPct}
            </p>
          ) : null}
        </div>
      </div>
      {check.status !== 'incomplete' ? (
        <MarginBar
          value={headline.value}
          target={headline.target}
          status={check.status}
          label={`${check.title}: value against target`}
        />
      ) : (
        <div className="missing">
          <p>Margin needs:</p>
          <ul>
            {check.missing.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
      )}
      {check.flags.length ? (
        <ul className="flags" aria-label="Needs verification">
          {check.flags.map((f) => (
            <li key={f.id}>
              <span className="flag-tag">Needs verification</span> {f.message}
            </li>
          ))}
        </ul>
      ) : null}
      {check.fixes.length && !printMode ? (
        <section className="fixes" aria-label="Suggested fixes">
          <h4>{check.status === 'fail' ? 'Ways to fix this' : 'Ways to add margin'}</h4>
          <ul>
            {check.fixes.map((f) => (
              <li key={f.id} className="fix">
                <div className="fix-body">
                  <p className="fix-title">{f.title}</p>
                  <p className="fix-desc">{f.description}</p>
                  <p className="fix-pred">
                    Predicted:{' '}
                    <strong className="num">
                      {show(design.units, f.predicted.value, headline.quantity, undefined, 3)}
                    </strong>{' '}
                    <StatusBadge status={f.predicted.status} />
                  </p>
                  {f.sideEffects.length ? (
                    <p className="fix-side">Also changes: {f.sideEffects.join('; ')}</p>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    countEvent('ev-fix');
                    patch(f.patch);
                  }}
                  data-testid="apply-fix"
                >
                  Apply
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {check.status !== 'incomplete' ? <MathPanel check={check} open={printMode} /> : null}
      <details className="why" open={printMode}>
        <summary>Why this matters</summary>
        <p>{check.why}</p>
      </details>
    </article>
  );
}
