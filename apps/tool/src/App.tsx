import { Component, useCallback, useEffect, useState, type ReactNode } from 'react';
import config from '../../../margin.config.json';
import { countEvent } from '../../../shared/analytics';
import { DrivetrainPage } from './pages/DrivetrainPage';
import { GearsPage } from './pages/GearsPage';
import { ComparePage, DesignsPage, ReportPage, ReviewPage, Summary } from './pages/OtherPages';
import { ShaftsPage } from './pages/ShaftsPage';
import { loadSettings, saveSettings } from './state/storage';
import { StoreProvider, useStore } from './state/store';
import { StatusIcon } from './components/CheckCard';
import { FeedbackDialog } from './components/FeedbackDialog';
import { Tour, shouldAutoStartTour } from './components/Tour';
import { worst } from './components/Schematic';

type Route =
  'drivetrain' | 'gears' | 'shafts' | 'review' | 'designs' | 'report' | `compare/${string}`;

function readRoute(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h.startsWith('compare/')) return h as Route;
  return (
    ['drivetrain', 'gears', 'shafts', 'review', 'designs', 'report'].includes(h) ? h : 'drivetrain'
  ) as Route;
}

function useRoute(): [Route, (r: string) => void] {
  const [r, setR] = useState<Route>(readRoute);
  useEffect(() => {
    const on = () => {
      setR(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((next: string) => {
    window.location.hash = `#/${next}`;
  }, []);
  return [r, go];
}

const STEPS: { id: Route; label: string; module?: 'gear' | 'bearing' }[] = [
  { id: 'drivetrain', label: '1 Drivetrain' },
  { id: 'gears', label: '2 Gears', module: 'gear' },
  { id: 'shafts', label: '3 Shafts & bearings', module: 'bearing' },
  { id: 'review', label: 'Review' },
];

function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveSettings({ ...loadSettings(), theme });
  }, [theme]);
  return (
    <button
      type="button"
      className="btn ghost"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      data-testid="theme-toggle"
    >
      {theme === 'dark' ? 'Light' : 'Dark'}
    </button>
  );
}

function Header({
  route,
  go,
  onTour,
  onFeedback,
}: {
  route: Route;
  go: (r: string) => void;
  onTour: () => void;
  onFeedback: () => void;
}) {
  const { design, state, dispatch, saved, evaluation } = useStore();
  const canUndo = state.history.past.length > 0;
  const canRedo = state.history.future.length > 0;
  return (
    <header className="topbar no-print">
      <div className="topbar-row">
        <a
          className="brand"
          href={`${import.meta.env.BASE_URL}../`}
          aria-label={`${config.productName} home page`}
        >
          <span className="brand-mark" aria-hidden="true">
            M
          </span>
          {config.productName}
        </a>
        <div className="design-name">
          <button
            type="button"
            className="link"
            onClick={() => go('designs')}
            title="Manage designs"
          >
            {design.name}
          </button>
          {design.isExample ? (
            <span className="tag example">Example · illustration values</span>
          ) : null}
          <span className="save-state" aria-live="polite">
            {saved ? 'Saved in this browser' : 'Saving…'}
          </span>
        </div>
        <div className="tools">
          <button
            type="button"
            className="btn ghost"
            disabled={!canUndo}
            onClick={() => dispatch({ type: 'undo' })}
            aria-keyshortcuts="Control+Z Meta+Z"
            data-testid="undo"
          >
            Undo
          </button>
          <button
            type="button"
            className="btn ghost"
            disabled={!canRedo}
            onClick={() => dispatch({ type: 'redo' })}
            aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
            data-testid="redo"
          >
            Redo
          </button>
          <div className="seg" role="group" aria-label="Unit system">
            {(['metric', 'imperial'] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={design.units.system === s}
                className={design.units.system === s ? 'on' : ''}
                onClick={() =>
                  design.units.system !== s &&
                  dispatch({ type: 'patch', ops: [{ path: ['units', 'system'], value: s }] })
                }
                data-testid={`units-${s}`}
              >
                {s === 'metric' ? 'Metric' : 'Imperial'}
              </button>
            ))}
          </div>
          <ThemeToggle />
          <button type="button" className="btn ghost" onClick={onTour} data-testid="tour-start">
            Tour
          </button>
          <button
            type="button"
            className="btn feedback-btn"
            onClick={onFeedback}
            data-testid="feedback-open"
          >
            Feedback
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              countEvent('ev-example');
              dispatch({ type: 'new', kind: 'example' });
              go('review');
            }}
            data-testid="load-example"
          >
            Load example
          </button>
        </div>
      </div>
      <nav className="steps" aria-label="Steps">
        <ol>
          {STEPS.map((s) => {
            const st = s.module
              ? worst(evaluation.checks.filter((c) => c.module === s.module))
              : null;
            return (
              <li key={s.id}>
                <a
                  href={`#/${s.id}`}
                  aria-current={route === s.id ? 'page' : undefined}
                  className={st ? `s-${st}` : ''}
                >
                  {st ? <StatusIcon status={st} /> : null}
                  {s.label}
                  {st ? <span className="sr-only"> ({st})</span> : null}
                </a>
              </li>
            );
          })}
        </ol>
        <div className="steps-right">
          <a href="#/designs" aria-current={route === 'designs' ? 'page' : undefined}>
            Designs
          </a>
          <a
            href="#/report"
            aria-current={route === 'report' ? 'page' : undefined}
            data-testid="report-link"
          >
            Report
          </a>
        </div>
      </nav>
    </header>
  );
}

function Issues() {
  const { evaluation } = useStore();
  if (!evaluation.issues.length) return null;
  return (
    <div className="issues no-print" role="alert">
      <p>
        <strong>Some inputs need attention</strong> before every check can run:
      </p>
      <ul>
        {evaluation.issues.slice(0, 8).map((i, k) => (
          <li key={k}>{i.message}</li>
        ))}
      </ul>
    </div>
  );
}

function Shell() {
  const [route, go] = useRoute();
  const { dispatch } = useStore();
  const [touring, setTouring] = useState(shouldAutoStartTour);
  const [feedback, setFeedback] = useState(false);
  const endTour = useCallback(() => setTouring(false), []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'))
        return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        dispatch({ type: 'redo' });
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [dispatch]);
  let page: ReactNode;
  if (route.startsWith('compare/')) {
    const [, a = '', b = ''] = route.split('/');
    page = <ComparePage a={a} b={b} go={go} />;
  } else
    page = {
      drivetrain: <DrivetrainPage />,
      gears: <GearsPage />,
      shafts: <ShaftsPage />,
      review: <ReviewPage />,
      designs: <DesignsPage go={go} />,
      report: <ReportPage />,
    }[route as 'drivetrain'];
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header
        route={route}
        go={go}
        onTour={() => setTouring(true)}
        onFeedback={() => setFeedback(true)}
      />
      <main id="main" tabIndex={-1}>
        <Issues />
        {route !== 'review' &&
        route !== 'report' &&
        !route.startsWith('compare') &&
        route !== 'designs' ? (
          <div className="status-strip no-print">
            <Summary />
            <a href="#/review">See all checks</a>
          </div>
        ) : null}
        <ErrorBoundary key={route}>{page}</ErrorBoundary>
      </main>
      <footer className="foot no-print">
        <p>
          {config.productName} is free, with no account and no paywall. Results are screening-level
          and do not replace FEA, testing or engineering review.{' '}
          <a href={`${import.meta.env.BASE_URL}../methods/`}>Methods and sources</a> ·{' '}
          <button type="button" className="link" onClick={() => setFeedback(true)}>
            Send feedback
          </button>
        </p>
      </footer>
      {touring ? <Tour go={go} onEnd={endTour} /> : null}
      <FeedbackDialog open={feedback} onClose={() => setFeedback(false)} />
    </>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override render() {
    if (this.state.error)
      return (
        <div className="panel issues" role="alert">
          <h2>Something went wrong showing this page</h2>
          <p>
            Your design is still saved. Try Undo, or open another step. Details:{' '}
            {this.state.error.message}
          </p>
        </div>
      );
    return this.props.children;
  }
}

export function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
