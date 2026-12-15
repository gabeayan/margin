import {
  applyPatch,
  blankDesign,
  evaluate,
  exampleDesign,
  newId,
  type Design,
  type Evaluation,
  type PatchOp,
} from '@margin/engine';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { commit, initHistory, redo, undo, type History } from './history';
import { loadStored, saveStored } from './storage';

export interface AppState {
  designs: Design[];
  history: History<Design>;
}

export type Action =
  | { type: 'patch'; ops: PatchOp[] }
  | { type: 'replace'; design: Design }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'select'; id: string }
  | { type: 'new'; kind: 'blank' | 'example' }
  | { type: 'duplicate'; id: string }
  | { type: 'rename'; id: string; name: string }
  | { type: 'delete'; id: string }
  | { type: 'import'; design: Design };

function withActive(state: AppState): Design[] {
  const p = state.history.present;
  return state.designs.map((d) => (d.id === p.id ? p : d));
}

function touch(d: Design): Design {
  return { ...d, updatedAt: new Date().toISOString() };
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'patch': {
      const next = touch(applyPatch(state.history.present, action.ops));
      return { ...state, history: commit(state.history, next) };
    }
    case 'replace':
      return { ...state, history: commit(state.history, touch(action.design)) };
    case 'undo':
      return { ...state, history: undo(state.history) };
    case 'redo':
      return { ...state, history: redo(state.history) };
    case 'select': {
      const designs = withActive(state);
      const d = designs.find((x) => x.id === action.id);
      if (!d) return state;
      return { designs, history: initHistory(d) };
    }
    case 'new': {
      const designs = withActive(state);
      const d =
        action.kind === 'example'
          ? exampleDesign()
          : blankDesign(`Untitled gearbox ${designs.filter((x) => !x.isExample).length + 1}`);
      return { designs: [...designs, d], history: initHistory(d) };
    }
    case 'duplicate': {
      const designs = withActive(state);
      const src = designs.find((x) => x.id === action.id);
      if (!src) return state;
      const now = new Date().toISOString();
      const copy: Design = {
        ...structuredClone(src),
        id: newId(),
        name: `${src.name} (copy)`,
        createdAt: now,
        updatedAt: now,
      };
      return { designs: [...designs, copy], history: initHistory(copy) };
    }
    case 'rename': {
      const name = action.name.trim() || 'Untitled gearbox';
      if (action.id === state.history.present.id) {
        return reducer(state, { type: 'patch', ops: [{ path: ['name'], value: name }] });
      }
      return {
        ...state,
        designs: state.designs.map((d) => (d.id === action.id ? touch({ ...d, name }) : d)),
      };
    }
    case 'delete': {
      let designs = withActive(state).filter((d) => d.id !== action.id);
      if (designs.length === 0) designs = [blankDesign()];
      const active = action.id === state.history.present.id ? designs[0]! : state.history.present;
      return {
        designs,
        history: action.id === state.history.present.id ? initHistory(active) : state.history,
      };
    }
    case 'import': {
      const designs = withActive(state);
      const exists = designs.some((d) => d.id === action.design.id);
      const d = exists
        ? { ...action.design, id: newId(), name: `${action.design.name} (imported)` }
        : action.design;
      return { designs: [...designs, d], history: initHistory(d) };
    }
  }
}

interface Store {
  state: AppState;
  design: Design;
  designs: Design[];
  evaluation: Evaluation;
  dispatch: (a: Action) => void;
  patch: (ops: PatchOp[]) => void;
  set: (path: (string | number)[], value: unknown) => void;
  saved: boolean;
}

const Ctx = createContext<Store | null>(null);

export function initState(): AppState {
  const s = loadStored();
  const active = s.designs.find((d) => d.id === s.activeId) ?? s.designs[0]!;
  return { designs: s.designs, history: initHistory(active) };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initState);
  const [saved, setSaved] = useState(true);
  const timer = useRef<number | undefined>(undefined);
  const design = state.history.present;
  const designs = useMemo(() => withActive(state), [state]);
  const evaluation = useMemo(() => evaluate(design), [design]);

  useEffect(() => {
    setSaved(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setSaved(saveStored({ activeId: design.id, designs }));
    }, 250);
    return () => window.clearTimeout(timer.current);
  }, [design, designs]);

  const value = useMemo<Store>(
    () => ({
      state,
      design,
      designs,
      evaluation,
      dispatch,
      patch: (ops) => dispatch({ type: 'patch', ops }),
      set: (path, v) => dispatch({ type: 'patch', ops: [{ path, value: v }] }),
      saved,
    }),
    [state, design, designs, evaluation, saved],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside provider');
  return s;
}
