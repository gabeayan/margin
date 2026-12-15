/**
 * Anonymous usage counts for the site and tool (DECISIONS D-020).
 *
 * Each count is a plain integer on the free Abacus counter API. Nothing personal is sent: no
 * cookies, no IDs, no design data. "Unique" counts use a flag in this browser's localStorage so a
 * browser is counted once (per day for the daily series). Counting is off unless the page is served
 * from the configured host, and it is skipped for automated browsers (tests, Lighthouse via
 * webdriver), Do Not Track / Global Privacy Control, and browsers that opted out on the stats page.
 */
import config from '../margin.config.json';

export const ABACUS = 'https://abacus.jasoncameron.dev';
export const NAMESPACE = config.analytics.namespace;
const OPT_OUT = 'margin.noCount';

/** Event keys and the label the dashboard shows for each. */
export const EVENTS = {
  'ev-example': 'Loaded the example',
  'ev-edit': 'Changed the design (sessions)',
  'ev-fix': 'Applied a suggested fix',
  'ev-export': 'Exported a design',
  'ev-report': 'Opened the report',
  'ev-feedback': 'Sent feedback',
  'ev-tour-done': 'Finished the tour',
  'ev-tour-skip': 'Skipped the tour',
} as const;
export type EventKey = keyof typeof EVENTS;

/** UTC calendar day, YYYY-MM-DD. */
export function utcDay(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function isOptedOut(): boolean {
  try {
    return localStorage.getItem(OPT_OUT) === '1';
  } catch {
    return false;
  }
}

export function setOptOut(on: boolean): void {
  try {
    if (on) localStorage.setItem(OPT_OUT, '1');
    else localStorage.removeItem(OPT_OUT);
  } catch {
    /* storage unavailable: nothing to remember */
  }
}

function enabled(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (location.hostname !== config.analytics.host) return false;
  if (navigator.webdriver) return false;
  // Headless browsers, Lighthouse and crawlers are not people.
  if (/HeadlessChrome|Lighthouse|bot|crawl|spider|slurp/i.test(navigator.userAgent)) return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl === true) return false;
  return !isOptedOut();
}

function hit(key: string): void {
  void fetch(`${ABACUS}/hit/${NAMESPACE}/${key}`, { keepalive: true }).catch(() => undefined);
}

/** True the first time `flag` is seen with `value` in this browser (and records it). */
function firstTime(store: Storage, flag: string, value = '1'): boolean {
  try {
    if (store.getItem(flag) === value) return false;
    store.setItem(flag, value);
    return true;
  } catch {
    return false;
  }
}

/** Count a page view. `tool` also counts tool users and sessions. */
export function countVisit(where: 'site' | 'tool'): void {
  if (!enabled()) return;
  const day = utcDay();
  hit('visits');
  hit(`d-${day}-visits`);
  if (firstTime(localStorage, 'margin.v.ever')) hit('visitors');
  if (firstTime(localStorage, 'margin.v.day', day)) hit(`d-${day}-visitors`);
  if (where === 'tool') {
    if (firstTime(sessionStorage, 'margin.v.session')) hit('tool-sessions');
    if (firstTime(localStorage, 'margin.v.tool')) hit('tool-users');
    if (firstTime(localStorage, 'margin.v.toolDay', day)) hit(`d-${day}-tool-users`);
  }
}

/** Count an action. `oncePerSession` counts it at most once per browser tab session. */
export function countEvent(key: EventKey, oncePerSession = false): void {
  if (!enabled()) return;
  if (oncePerSession && !firstTime(sessionStorage, `margin.e.${key}`)) return;
  hit(key);
}
