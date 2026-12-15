import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { countEvent } from '../../../../shared/analytics';

const SEEN = 'margin.tour';

interface Step {
  /** Route to show first, e.g. 'gears' */
  route?: string;
  /** CSS selector of the element to spotlight; the card is centred when absent or not found */
  target?: string;
  title: string;
  body: string;
}

/** About 230 words: a 60–90 second read. */
export const TOUR: Step[] = [
  {
    title: 'Welcome to Margin',
    body: 'Margin checks a CVT-driven spur gearbox the way a design review would: will the gears and bearings survive, by how much, and what should change if they won’t. It’s free, and your designs stay in this browser. This takes about a minute.',
  },
  {
    route: 'drivetrain',
    target: '[data-testid="load-example"]',
    title: 'Start from the example',
    body: 'Load example opens a complete two-stage gearbox to explore. Change anything; you can always load a fresh copy.',
  },
  {
    route: 'drivetrain',
    target: 'nav.steps ol',
    title: 'Three steps',
    body: 'Drivetrain carries engine torque to every shaft. Gears checks tooth stress to AGMA 2001-D04. Shafts & bearings checks bearing life. A red mark shows where something fails.',
  },
  {
    route: 'drivetrain',
    target: '[data-tour="gearbox"]',
    title: 'Ratios or tooth counts',
    body: 'Type the tooth counts, or type a ratio and Margin picks the teeth for you.',
  },
  {
    route: 'gears',
    target: '[data-testid="check"]',
    title: 'Every check is a card',
    body: 'The big number is the safety factor. The bar shows how far it sits from your target, and Pass, Marginal or Fail says where you stand.',
  },
  {
    route: 'gears',
    target: '.check .fixes',
    title: 'Fix it in one click',
    body: 'When a check falls short, Margin suggests fixes and predicts the result before you apply one. Undo puts it back.',
  },
  {
    route: 'gears',
    target: '.check details.math > summary',
    title: 'Show the math',
    body: 'Every equation, the numbers in it, and the clause or table it comes from. Check it yourself, or drop it into your report.',
  },
  {
    route: 'shafts',
    target: '[data-testid="bearing-0-A"]',
    title: 'Click a bearing',
    body: 'Swap it for another size and watch its life update instantly.',
  },
  {
    target: '[aria-label="Unit system"]',
    title: 'Metric or imperial',
    body: 'Switch the whole design, or change the unit on any single field.',
  },
  {
    route: 'review',
    target: '.steps-right',
    title: 'Save, compare, print',
    body: 'Designs save automatically. Compare two side by side, export a file for your team, or print the report for your design review.',
  },
  {
    target: '[data-testid="feedback-open"]',
    title: 'Tell us what’s wrong',
    body: 'A number that looks off, or a step that confused you? Feedback goes straight to the person who builds Margin. Replay this tour any time from the Tour button.',
  },
];

/** Start automatically on a first visit, except in automated browsers (tests, screenshots). */
export function shouldAutoStartTour(): boolean {
  try {
    return !navigator.webdriver && !localStorage.getItem(SEEN);
  } catch {
    return false;
  }
}

function remember(how: 'done' | 'skipped') {
  try {
    localStorage.setItem(SEEN, how);
  } catch {
    /* storage unavailable */
  }
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function Tour({ go, onEnd }: { go: (r: string) => void; onEnd: () => void }) {
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const id = useId();
  const step = TOUR[i]!;
  const last = i === TOUR.length - 1;

  const end = useCallback(
    (how: 'done' | 'skipped') => {
      remember(how);
      countEvent(how === 'done' ? 'ev-tour-done' : 'ev-tour-skip');
      onEnd();
    },
    [onEnd],
  );

  // Go to the step's page, wait for its target to render, then spotlight it.
  useEffect(() => {
    if (step.route && !window.location.hash.startsWith(`#/${step.route}`)) go(step.route);
    setBox(null);
    let raf = 0;
    let tries = 0;
    let el: Element | null = null;
    const measure = () => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      setBox({ top: r.top - 6, left: r.left - 6, width: r.width + 12, height: r.height + 12 });
    };
    const find = () => {
      el = step.target ? document.querySelector(step.target) : null;
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
        measure();
      } else if (step.target && tries++ < 60) raf = requestAnimationFrame(find);
    };
    raf = requestAnimationFrame(find);
    const on = () => measure();
    window.addEventListener('resize', on);
    window.addEventListener('scroll', on, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', on);
      window.removeEventListener('scroll', on, true);
    };
  }, [i, step.route, step.target, go]);

  // Focus the card on each step; Esc skips; Tab stays inside the card.
  useLayoutEffect(() => {
    card.current?.querySelector<HTMLElement>('h2')?.focus();
  }, [i]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        end('skipped');
      } else if (e.key === 'Tab' && card.current) {
        const f = [...card.current.querySelectorAll<HTMLElement>('button')];
        const first = f[0];
        const lastEl = f[f.length - 1];
        if (!first || !lastEl) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          first.focus();
        } else if (!card.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [end]);

  // Card below the target when there is room, else above; centred with no target; docked on phones.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const W = Math.min(380, vw - 24);
  let style: CSSProperties;
  if (vw < 600) style = { left: 12, right: 12, bottom: 12 };
  else if (!box) style = { left: (vw - W) / 2, top: Math.max(24, vh / 2 - 140), width: W };
  else {
    const CARD_H = 230;
    const left = Math.min(Math.max(12, box.left), vw - W - 12);
    const below = box.top + box.height + 12;
    const right = box.left + box.width + 12;
    const top = Math.min(Math.max(12, box.top), vh - CARD_H - 12);
    if (below + CARD_H < vh) style = { left, top: below, width: W };
    else if (box.top - 12 - CARD_H > 0) style = { left, top: box.top - 12 - CARD_H, width: W };
    else if (right + W + 12 < vw) style = { left: right, top, width: W };
    else if (box.left - 12 - W > 0) style = { left: box.left - 12 - W, top, width: W };
    else style = { left, top: vh - CARD_H - 12, width: W };
  }

  return (
    <div className="tour no-print" data-testid="tour">
      <div className="tour-shade" aria-hidden="true" data-solid={box ? undefined : ''} />
      {box ? (
        <div
          className="tour-spot"
          aria-hidden="true"
          style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
        />
      ) : null}
      <div
        ref={card}
        className="tour-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        aria-describedby={`${id}-b`}
        style={style}
      >
        <p className="tour-count">
          {i + 1} of {TOUR.length}
        </p>
        <h2 id={`${id}-t`} tabIndex={-1}>
          {step.title}
        </h2>
        <p id={`${id}-b`}>{step.body}</p>
        <div className="tour-actions">
          <button
            type="button"
            className="btn ghost"
            onClick={() => end('skipped')}
            data-testid="tour-skip"
          >
            Skip tour
          </button>
          <span className="tour-nav">
            {i > 0 ? (
              <button type="button" className="btn" onClick={() => setI(i - 1)}>
                Back
              </button>
            ) : null}
            <button
              type="button"
              className="btn primary"
              onClick={() => (last ? end('done') : setI(i + 1))}
              data-testid="tour-next"
            >
              {last ? 'Done' : i === 0 ? 'Show me' : 'Next'}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
