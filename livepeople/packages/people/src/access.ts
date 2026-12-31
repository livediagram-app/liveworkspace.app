// What each role may do in a person's file (livepeople/docs/specs/013-workspace/sharing.md). The API asks this for every
// request and the editor asks it before showing a control, so the two can't disagree. The level comes from the index's
// grant; null is someone with none.

export type Level = 'owner' | 'edit' | 'participate' | 'view';

export type Doing =
  | 'read'
  | 'comment'
  | 'edit-comment'
  | 'tick-action'
  | 'edit'
  | 'review'
  | 'style'
  | 'share'
  | 'delete';

const RANK: Readonly<Record<Level, number>> = { view: 0, participate: 1, edit: 2, owner: 3 };

const NEEDS: Readonly<Record<Doing, Level>> = {
  read: 'view',
  comment: 'participate',
  'edit-comment': 'edit',
  'tick-action': 'edit',
  edit: 'edit',
  review: 'edit',
  style: 'edit',
  share: 'owner',
  delete: 'owner',
};

/** What a participant may also do where the comment or the action is theirs. */
const OWN: ReadonlySet<Doing> = new Set<Doing>(['edit-comment', 'tick-action']);

/** `mine`: they wrote the comment, or the action is assigned to them. */
export function can(level: Level | null, doing: Doing, about = { mine: false }): boolean {
  if (level === null) return false;
  const needs = about.mine && OWN.has(doing) ? 'participate' : NEEDS[doing];
  return RANK[level] >= RANK[needs];
}
