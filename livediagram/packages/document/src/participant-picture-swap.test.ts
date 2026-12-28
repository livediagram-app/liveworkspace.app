import { describe, expect, it } from 'vitest';
import type { Element, Tab } from './index';
import { createImage } from './factories';
import { applyParticipantOp, participantTabChange } from './participant-content';

const ME = 'adder-key-of-this-visitor';
const tabOf = (elements: Element[]): Tab => ({ id: 't', name: 't', elements });

// docs/specs/013-workspace/share-roles.md "What a Participant changes": swapping a picture takes its own fields with it.
describe("a Participant's swap of a cut-out", () => {
  const theirs = (over: object) =>
    ({ ...createImage(0, 0), id: 'pic', imageId: 'old', ...over }) as Element;
  const before = tabOf([theirs({ originalImageId: 'first' })]);
  const after = tabOf([theirs({ imageId: 'new' })]);

  it('lands whole, and its undo puts the old picture back whole', () => {
    expect(participantTabChange(before, after, ME)).toEqual(after);
    expect(participantTabChange(after, before, ME)).toEqual(before);
  });

  it('leaves them as stored on any other change', () => {
    const op = { kind: 'update', element: theirs({ width: 9 }) } as const;
    const r = applyParticipantOp(before, op, ME);
    if (r.result !== 'applied') throw new Error('refused');
    expect(r.tab.elements[0]).toEqual({ ...before.elements[0], width: 9 });
  });
});
