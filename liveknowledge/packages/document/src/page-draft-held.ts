// What of a stored page its readers do not have yet, for who is told of a comment or an action and when
// (docs/specs/030-knowledgebase/editing.md "Who hears of a comment or an action, and when"): while a draft is open, the
// notes only its writing marks and the elements it added. Save puts them on the page, Discard takes them off. Pure.
import { articleNoteIds } from './article-notes';
import { elementActions, type ElementAction } from './element-action';
import type { Comment } from '@liveworkspace/document-model/comments';
import type { Element } from './index';
import { DRAFT_FLOW, draftOf, savedArticlesOf } from './page-draft';
import type { Tab } from './tab-type';

/** What is read of a stored page: its elements, its writing and its draft. */
export type HoldingTab = Pick<Tab, 'elements' | 'articles' | 'draft'>;

const NONE: ReadonlySet<string> = new Set();

/** The elements only the page's open draft has. Empty for a page with no draft. */
export function heldElementIds(tab: Pick<HoldingTab, 'articles' | 'draft'>): ReadonlySet<string> {
  const draft = draftOf(tab);
  if (!draft) return NONE;
  const held = new Set(draft.record.made);
  const saved = articleNoteIds(savedArticlesOf(tab));
  for (const id of articleNoteIds({ [DRAFT_FLOW]: draft.flow })) if (!saved.has(id)) held.add(id);
  return held;
}

/** Whether what is put on this element waits for Save, as the editor asks just after making it: a note's words may not
 *  have reached the draft yet, so while editing any note the saved writing does not mark waits. */
export function waitsForSave(tab: HoldingTab, elementId: string, editing: boolean): boolean {
  if (heldElementIds(tab).has(elementId)) return true;
  if (!editing) return false;
  const el = tab.elements.find((e) => e.id === elementId);
  return el?.type === 'article-note' && !articleNoteIds(savedArticlesOf(tab)).has(elementId);
}

// A comment as it is stored. `waits`: put on something only the draft had, and not told of yet. The server's own mark,
// never taken from a save (`withWaiting`).
type HeldComment = Comment & { waits?: true };
type Threaded = { commentThread?: { comments?: HeldComment[] } };
const commentsOf = (el: object): HeldComment[] => (el as Threaded).commentThread?.comments ?? [];
// Posted live and stored by somebody else's save: nobody's to announce until its author's own save names them.
const unclaimed = (c: HeldComment): boolean => c.roomCredited === true && !c.authorId;

const withComments = (el: Element, comments: HeldComment[]): Element =>
  ({ ...el, commentThread: { ...(el as Threaded).commentThread, comments } }) as Element;

const actionOf = (el: object): ElementAction | undefined =>
  elementActions({ action: (el as { action?: unknown }).action })[0];

const assignmentOf = ({ id, assignee, assignerId }: ElementAction): string =>
  JSON.stringify([id, assignee.userId, assignee.memberId ?? null, assignerId]);

// The proven `tell` of each assignment among these elements.
function tellsIn(elements: readonly Element[]): Map<string, NonNullable<ElementAction['tell']>> {
  return new Map(
    elements.flatMap((el) => {
      const action = actionOf(el);
      return action?.tell ? [[assignmentOf(action), action.tell] as const] : [];
    }),
  );
}

/**
 * A page as it is written, with what waits for Save marked by the server alone, whatever the save sent:
 * - a comment new to the page waits while only the draft has what it is on, and stops waiting once readers have that. One
 *   that was told of, or was on the page before, never waits again.
 * - an assignment keeps its `tell` only when `writerId` is its assigner, or it is stored with it for the same people: its
 *   email goes in the assigner's name, so no save claims another person's. `told` once readers have it. `writerId` null: an
 *   agent, who tells nobody.
 * The same tab when nothing changes.
 */
export function withWaiting<T extends HoldingTab>(
  next: T,
  stored: HoldingTab | null,
  writerId: string | null,
): T {
  const held = heldElementIds(next);
  let known: Map<string, HeldComment> | null = null;
  let tells: ReturnType<typeof tellsIn> | null = null;
  const waits = (c: HeldComment, isHeld: boolean): boolean => {
    known ??= new Map((stored?.elements ?? []).flatMap(commentsOf).map((k) => [k.id, k]));
    const was = known.get(c.id);
    return isHeld && !!c.authorId && (!was || unclaimed(was) || was.waits === true);
  };
  let changed = false;
  const elements = next.elements.map((el) => {
    let out = el;
    const isHeld = held.has(el.id);
    const comments = commentsOf(el);
    if (comments.some((c) => waits(c, isHeld) !== (c.waits === true)))
      out = withComments(
        out,
        comments.map((c) => {
          const { waits: _sent, ...rest } = c;
          return waits(c, isHeld) ? { ...rest, waits: true as const } : rest;
        }),
      );
    const action = actionOf(el);
    if (action?.tell) {
      tells ??= tellsIn(stored?.elements ?? []);
      const was = tells.get(assignmentOf(action));
      const { tell, ...rest } = action;
      const told = was?.told === true || !isHeld;
      if (!was && action.assignerId !== writerId) out = { ...out, action: rest } as Element;
      else if (told !== (tell.told === true))
        out = {
          ...out,
          action: { ...rest, tell: { email: tell.email, ...(told ? { told } : {}) } },
        } as Element;
    }
    if (out !== el) changed = true;
    return out;
  });
  return changed ? { ...next, elements } : next;
}

/** The elements as the Inbox and the automations read them: without what waits for Save. The tab's own array when a page
 *  holds nothing. */
export function elementsWithoutWaiting(tab: HoldingTab): Element[] {
  const held = heldElementIds(tab);
  if (held.size === 0) return tab.elements;
  return tab.elements.map((el) => {
    if (!held.has(el.id)) return el;
    const kept = commentsOf(el).filter((c) => !c.waits && !unclaimed(c));
    const shown = kept.length < commentsOf(el).length ? withComments(el, kept) : el;
    const tell = actionOf(el)?.tell;
    if (!tell || tell.told) return shown;
    const { action: _waiting, ...rest } = shown as Element & { action?: unknown };
    return rest;
  });
}

// What was stored with the page: its elements, and the ones its draft took off, which Cancel puts back.
const storedOf = (stored: HoldingTab | null): Element[] =>
  stored
    ? [...stored.elements, ...(draftOf(stored)?.record.taken ?? []).map((t) => t.element)]
    : [];

/** One author's comments a save tells of. */
export type CommentsToTell = { authorId: string; agent: boolean; comments: Comment[] };

/** The comments a write of `next` (as `withWaiting` left it) over `stored` tells of, by author: the writer's new ones
 *  that do not wait, and everyone's that waited until this write. `agent`: whether the writer is one. */
export function commentsToTell(
  next: HoldingTab,
  stored: HoldingTab | null,
  writer: { id: string; agent: boolean },
): CommentsToTell[] {
  const known = new Map(
    storedOf(stored)
      .flatMap(commentsOf)
      .map((c) => [c.id, c]),
  );
  const groups = new Map<string, CommentsToTell>();
  for (const c of next.elements.flatMap(commentsOf)) {
    const was = known.get(c.id);
    const waited = was?.waits === true;
    const fresh = (!was || unclaimed(was)) && c.authorId === writer.id;
    if (c.waits || !c.authorId || !(waited || fresh)) continue;
    const agent = c.ai === true || (writer.agent && fresh);
    const key = `${c.authorId} ${agent}`;
    const group = groups.get(key) ?? { authorId: c.authorId, agent, comments: [] };
    group.comments.push(c);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** The assignments that waited and this write tells of, those still open. */
export function actionsToTell(
  next: HoldingTab,
  stored: HoldingTab | null,
): { elementId: string; action: ElementAction }[] {
  const ready = next.elements.flatMap((el) => {
    const action = actionOf(el);
    return action?.tell?.told && action.status === 'open' ? [{ elementId: el.id, action }] : [];
  });
  if (ready.length === 0) return [];
  const before = tellsIn(storedOf(stored));
  return ready.filter(({ action }) => !before.get(assignmentOf(action))?.told);
}

/** A tab a create brings in, which no server marked: none of its comments waits, and an assignment keeps its `tell` only
 *  when `personId` made it, so no later Save sends in another person's name. */
export const asSeeded = <T extends HoldingTab>(tab: T, personId: string): T => {
  const sent = withWaiting(tab, null, personId);
  const elements = sent.elements.map((el) =>
    commentsOf(el).some((c) => c.waits)
      ? withComments(
          el,
          commentsOf(el).map(({ waits: _unproven, ...c }) => c),
        )
      : el,
  );
  return elements.some((el, i) => el !== sent.elements[i]) ? { ...sent, elements } : sent;
};
