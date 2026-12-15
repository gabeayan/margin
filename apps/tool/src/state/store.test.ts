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
  it('only designs made by Load example carry the example label', () => {
    let s = state();
    const ex = s.history.present.id;
    expect(s.history.present.isExample).toBe(true);
    s = reducer(s, { type: 'duplicate', id: ex });
    expect(s.history.present.isExample).toBe(false);
    const file = { ...exampleDesign(), id: ex }; // same id and isExample: true, as in an export
    s = reducer(s, { type: 'import', design: file });
    expect(s.history.present.isExample).toBe(false);
    expect(s.history.present.id).not.toBe(ex);
    expect(s.designs.find((d) => d.id === ex)!.isExample).toBe(true);
  });
  it('removes the example label from the open design (undoable) and from others', () => {
    let s = state();
    const ex = s.history.present.id;
    s = reducer(s, { type: 'unmark-example', id: ex });
    expect(s.history.present.isExample).toBe(false);
    s = reducer(s, { type: 'undo' });
    expect(s.history.present.isExample).toBe(true);
    s = reducer(s, { type: 'new', kind: 'blank' });
    s = reducer(s, { type: 'unmark-example', id: ex });
    expect(s.designs.find((d) => d.id === ex)!.isExample).toBe(false);
  });
  it('Load example reopens an untouched example instead of adding a copy', () => {
    let s = state();
    const ex = s.history.present.id;
    s = reducer(s, { type: 'new', kind: 'blank' });
    s = reducer(s, { type: 'new', kind: 'example' });
    expect(s.designs).toHaveLength(2);
    expect(s.history.present.id).toBe(ex);
    s = reducer(s, { type: 'patch', ops: [{ path: ['stages', 0, 'faceWidth'], value: 0.03 }] });
    s = reducer(s, { type: 'new', kind: 'example' });
    expect(s.designs).toHaveLength(3);
    expect(s.history.present.id).not.toBe(ex);
  });
});
