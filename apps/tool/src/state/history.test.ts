import { describe, expect, it } from 'vitest';
import { commit, HISTORY_LIMIT, initHistory, redo, undo } from './history';

// Reference behaviour: standard linear undo/redo (a new edit clears the redo stack).
describe('undo/redo history', () => {
  it('undoes and redoes in order', () => {
    let h = initHistory(1);
    h = commit(h, 2);
    h = commit(h, 3);
    h = undo(h);
    expect(h.present).toBe(2);
    h = undo(h);
    expect(h.present).toBe(1);
    h = undo(h);
    expect(h.present).toBe(1);
    h = redo(h);
    expect(h.present).toBe(2);
    h = commit(h, 9);
    expect(h.future).toEqual([]);
    expect(redo(h).present).toBe(9);
  });
  it('caps the history length', () => {
    let h = initHistory(0);
    for (let i = 1; i <= HISTORY_LIMIT + 20; i++) h = commit(h, i);
    expect(h.past.length).toBe(HISTORY_LIMIT);
  });
});
