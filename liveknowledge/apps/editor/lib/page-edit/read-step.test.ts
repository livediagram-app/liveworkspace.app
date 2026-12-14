import { afterEach, describe, expect, it } from 'vitest';
import { clearReadStep, markReadStep, readStepRedoable, readStepUndoable } from './read-step';

// docs/specs/030-knowledgebase/links-and-embeds.md "What a send made": the step made while reading is reading's to
// undo while it is the newest, and to redo once undone; no other step is.
afterEach(clearReadStep);

describe('read step', () => {
  it('is undoable while the newest step, redoable once undone, on its tab only', () => {
    markReadStep('t', 4, 7);
    expect(readStepUndoable('t', 5, 8)).toBe(true);
    expect(readStepUndoable('other', 5, 8)).toBe(false);
    expect(readStepRedoable('t', 5, 8)).toBe(false);
    // Undone: one step back, the same branch.
    expect(readStepUndoable('t', 4, 8)).toBe(false);
    expect(readStepRedoable('t', 4, 8)).toBe(true);
    expect(readStepRedoable('other', 4, 8)).toBe(false);
  });

  it('is neither once a newer step lands, nor before any mark', () => {
    expect(readStepUndoable('t', 5, 8)).toBe(false);
    expect(readStepRedoable('t', 4, 8)).toBe(false);
    markReadStep('t', 4, 7);
    // A newer step: a new branch.
    expect(readStepUndoable('t', 6, 9)).toBe(false);
    expect(readStepRedoable('t', 5, 9)).toBe(false);
  });
});
