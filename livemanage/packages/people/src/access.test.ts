import { describe, expect, it } from 'vitest';
import { can, type Doing, type Level } from './access';

const own = { mine: true };
const EVERY: Doing[] = [
  'read',
  'comment',
  'edit-comment',
  'tick-action',
  'edit',
  'review',
  'style',
  'share',
  'delete',
];
const allowed = (level: Level | null, about = { mine: false }) =>
  EVERY.filter((doing) => can(level, doing, about));

describe('what each role may do', () => {
  it('owner: everything', () => expect(allowed('owner')).toEqual(EVERY));
  it('editor: everything but share and delete', () =>
    expect(allowed('edit')).toEqual(EVERY.slice(0, 7)));
  it('participant: reads and comments, and changes only what is theirs', () => {
    expect(allowed('participate')).toEqual(['read', 'comment']);
    expect(allowed('participate', own)).toEqual(['read', 'comment', 'edit-comment', 'tick-action']);
  });
  it('viewer: reads, even where something is theirs', () => {
    expect(allowed('view')).toEqual(['read']);
    expect(allowed('view', own)).toEqual(['read']);
  });
  it('outsider: nothing', () => expect(allowed(null, own)).toEqual([]));
});
