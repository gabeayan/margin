import { exampleDesign, importDesign, type Design } from '@margin/engine';

const KEY = 'margin.designs.v1';
const SETTINGS = 'margin.settings';

export interface Stored {
  activeId: string;
  designs: Design[];
}

export interface Settings {
  theme?: 'light' | 'dark';
}

/** Load saved designs. Corrupt entries are dropped instead of crashing the app. */
export function loadStored(): Stored {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { activeId?: unknown; designs?: unknown };
      if (Array.isArray(parsed.designs)) {
        const designs = parsed.designs
          .map((d) => importDesign(JSON.stringify(d)))
          .flatMap((r) => (r.ok ? [r.design] : []));
        if (designs.length > 0) {
          const activeId =
            typeof parsed.activeId === 'string' && designs.some((d) => d.id === parsed.activeId)
              ? parsed.activeId
              : designs[0]!.id;
          return { activeId, designs };
        }
      }
    }
  } catch {
    /* fall through to a fresh start */
  }
  const ex = exampleDesign();
  return { activeId: ex.id, designs: [ex] };
}

export function saveStored(s: Stored): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(): Settings {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS) ?? '{}') as Settings;
  } catch {
    return {};
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
