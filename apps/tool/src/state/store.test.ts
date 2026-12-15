import { exampleDesign } from '@margin/engine';
import { describe, expect, it } from 'vitest';
import { initHistory } from './history';
import { reducer, type AppState } from './store';

function state(): AppState {
  const d = exampleDesign();
  return { designs: [d], history: initHistory(d) };
}

describe('design store reducer', () => {
  it('patches, undoes and redoes', () => {
    let s = reducer(state(), {
      type: 'patch',
      ops: [{ path: ['stages', 0, 'faceWidth'], value: 0.03 }],
    });
    expect(s.history.present.stages[0]!.faceWidth).toBe(0.03);
    s = reducer(s, { type: 'undo' });
    expect(s.history.present.stages[0]!.faceWidth).toBe(0.022);
    s = reducer(s, { type: 'redo' });
    expect(s.history.present.stages[0]!.faceWidth).toBe(0.03);
  });
  it('creates, duplicates, renames, selects and deletes designs', () => {
    let s = state();
    const first = s.history.present.id;
    s = reducer(s, { type: 'duplicate', id: first });
    expect(s.designs).toHaveLength(2);
    expect(s.history.present.name).toMatch(/copy/);
    s = reducer(s, { type: 'rename', id: s.history.present.id, name: 'Mine' });
    expect(s.history.present.name).toBe('Mine');
    s = reducer(s, { type: 'new', kind: 'blank' });
    expect(s.designs).toHaveLength(3);
    s = reducer(s, { type: 'select', id: first });
    expect(s.history.present.id).toBe(first);
    s = reducer(s, { type: 'delete', id: first });
    expect(s.designs.some((d) => d.id === first)).toBe(false);
    expect(s.history.present.id).not.toBe(first);
  });
});
