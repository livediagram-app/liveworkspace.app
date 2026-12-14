import { describe, expect, it } from 'vitest';
import { cardReleaseOf } from './plan-room-card-locks';

// docs/specs/012-collaboration/README.md "The card lock": an Editor may free another person's hold on a card.
describe('the card lock release (plan-room-card-locks.ts)', () => {
  const op = { kind: 'card-release', itemId: 'c1', holder: 'p2' };
  const editor = { id: 'p1', role: 'edit' };

  it("passes on an Editor's release of someone else's hold", () => {
    expect(cardReleaseOf(op, editor, null)).toEqual({ itemId: 'c1', holder: 'p2' });
  });

  it("refuses a Participant's, a Viewer's, a tab-scoped link's and one's own", () => {
    expect(cardReleaseOf(op, { id: 'p1', role: 'participate' }, null)).toBeNull();
    expect(cardReleaseOf(op, { id: 'p1', role: 'view' }, null)).toBeNull();
    expect(cardReleaseOf(op, editor, 'tab-1')).toBeNull();
    expect(cardReleaseOf({ ...op, holder: 'p1' }, editor, null)).toBeNull();
  });

  it('refuses one without a card or a holder', () => {
    expect(cardReleaseOf({ ...op, itemId: '' }, editor, null)).toBeNull();
    expect(cardReleaseOf({ ...op, holder: 7 }, editor, null)).toBeNull();
    expect(cardReleaseOf({ ...op, itemId: 'x'.repeat(200) }, editor, null)).toBeNull();
  });
});
