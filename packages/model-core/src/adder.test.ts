import { describe, expect, it } from 'vitest';
import { stampNewAdder } from './adder';

// A Participant's adds carry its key before they are sent (each product's docs/specs/013-workspace/share-roles.md).
const ME = 'a'.repeat(32);
type El = { id: string; addedBy?: string };
const before: El[] = [{ id: 'theirs' }];

describe('stampNewAdder', () => {
  it('stamps what the change added, never what was there', () => {
    const next = [...before, { id: 'n' }];
    const out = stampNewAdder(before, next, ME);
    expect(out).toEqual([{ id: 'theirs' }, { id: 'n', addedBy: ME }]);
    expect(out[0]).toBe(before[0]);
  });

  it('takes over a copy that names someone else', () => {
    expect(stampNewAdder<El>([], [{ id: 'n', addedBy: 'b' }], ME)).toEqual([
      { id: 'n', addedBy: ME },
    ]);
  });

  it('hands back the same elements with no key, no change, or a stamp already there', () => {
    const next = [...before, { id: 'n' }];
    expect(stampNewAdder(before, next, null)).toBe(next);
    expect(stampNewAdder(before, before, ME)).toBe(before);
    const stamped = [...before, { id: 'n', addedBy: ME }];
    expect(stampNewAdder(before, stamped, ME)).toBe(stamped);
  });
});
