// A resync's fetched tab with this editor's unsaved edits put back on top (docs/specs/012-collaboration/
// resync-without-reload.md "Fault 2"). A resync re-reads a tab because ops were missed, but what was edited
// here and not yet saved (offline, or inside the debounce) is not on the server: overwriting with the fetched
// copy threw it away. Each element changed, added or deleted here since the last save (judged against the save
// baseline, by content, since a peer's op makes new objects on both sides) is applied to the fetched elements, but
// for the content everyone shares on it (resync-shared-fields.ts); so is each tab field changed here. The baseline then moves to the fetched copy, so the next save sends exactly
// these edits. Pure.
import {
  COMMENTS_MAX,
  LIVE_ELEMENT_FIELDS,
  RESPONSES_MAX,
  applyFormPatch,
  applyPlanBoardPatch,
  formPatch,
  planBoardPatch,
  type Element,
  type Tab,
} from '@liveplanner/project';
import { keepRounds } from '@liveplanner/forms';
import type { PlanBoardSetup } from '@liveplanner/items';
import {
  mergeById,
  mergeThread,
  mergeThreads,
  mergeVote,
  rebaseSharedFields,
  takeMine,
  type SharedFieldRule,
} from '@liveworkspace/workbench/lib/resync-shared-fields';

// A board set up on both sides takes what changed here as its delta would: column by column, not whole.
const mergeBoard: SharedFieldRule<unknown> = (theirs, mine, base) => {
  if (!theirs || !mine || !base) return mine;
  const patch = planBoardPatch(base as PlanBoardSetup, mine as PlanBoardSetup);
  return patch ? applyPlanBoardPatch(theirs as PlanBoardSetup, patch) : theirs;
};

// What everyone shares on an element, which travels as deltas or presses and not with an edit of it.
const OF_ROUND = ['responses', 'pickerResult', 'pickerDrawn', 'pickerRolledAt'];
const SHARED = {
  ...Object.fromEntries(LIVE_ELEMENT_FIELDS.map((f) => [f, takeMine])),
  commentThread: mergeThread(COMMENTS_MAX),
  cellComments: mergeThreads(COMMENTS_MAX),
  actions: mergeById(Infinity),
  responses: mergeById(RESPONSES_MAX, 'participantId'),
  planBoard: mergeBoard,
};
const rebaseElement = (theirs: Element, mine: Element, was: Element) =>
  rebaseSharedFields(theirs, mine, was, SHARED, { round: 'collabRound', ofRound: OF_ROUND });

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function rebaseLocalEdits(fetched: Tab, screen: Tab, baseline: Tab | undefined): Tab {
  if (!baseline) return fetched;
  const baseById = new Map(baseline.elements.map((e) => [e.id, e] as const));
  const screenIds = new Set(screen.elements.map((e) => e.id));
  const changed = new Map<string, { el: Element; was: Element }>();
  const added: Element[] = [];
  for (const el of screen.elements) {
    const was = baseById.get(el.id);
    if (!was) added.push(el);
    else if (!same(was, el)) changed.set(el.id, { el, was });
  }
  const deleted = new Set(baseline.elements.filter((e) => !screenIds.has(e.id)).map((e) => e.id));
  const fields: Partial<Tab> = {};
  // A field cleared here is a field the screen no longer has (a tab look reset deletes its font, an
  // ended vote or timer is dropped), so the keys come from both sides: one only the baseline holds
  // is an edit too, and the fetched copy must lose it.
  const cleared: (keyof Tab)[] = [];
  const keys = new Set([...Object.keys(screen), ...Object.keys(baseline)] as (keyof Tab)[]);
  for (const key of keys) {
    if (key === 'elements') continue;
    if (same(screen[key], baseline[key])) continue;
    // Everyone casts on the tab's vote, so it is merged by voter, not taken whole from one side.
    if (key === 'vote') {
      const vote = mergeVote(fetched.vote, screen.vote, baseline.vote);
      if (vote) fields.vote = vote;
      else cleared.push(key);
      continue;
    }
    // A form takes what changed here, field by field, and its rounds are the server's: an edit made here before one
    // started is put on top of it.
    if (key === 'form' && screen.form && fetched.form) {
      const mine = formPatch(baseline.form, screen.form);
      const form = (mine && applyFormPatch(fetched.form, mine)) ?? screen.form;
      fields.form = keepRounds(fetched.form, form);
      continue;
    }
    if (key in screen) Object.assign(fields, { [key]: screen[key] });
    else cleared.push(key);
  }
  if (
    changed.size === 0 &&
    added.length === 0 &&
    deleted.size === 0 &&
    Object.keys(fields).length === 0 &&
    cleared.length === 0
  )
    return fetched;
  const fetchedIds = new Set(fetched.elements.map((e) => e.id));
  const elements = [
    ...fetched.elements
      .filter((e) => !deleted.has(e.id))
      .map((e) => {
        const own = changed.get(e.id);
        return own ? rebaseElement(e, own.el, own.was) : e;
      }),
    ...added.filter((e) => !fetchedIds.has(e.id)),
  ];
  const out: Tab = { ...fetched, ...fields, elements };
  for (const key of cleared) delete out[key];
  return out;
}

/** An undo or redo snapshot with a tab read back in a resync: as rebaseLocalEdits, but a form takes what others changed in
 *  it as if their ops had arrived (docs/specs/012-collaboration/collab-race-hardening.md "A form's changes travel with
 *  what changed"), so an undo never puts this snapshot's older copy over theirs. */
export function rebaseSnapshot(fetched: Tab, snapshot: Tab, baseline: Tab | undefined): Tab {
  const out = rebaseLocalEdits(fetched, snapshot, baseline);
  if (!fetched.form || !snapshot.form) return out;
  const theirs = formPatch(baseline?.form, fetched.form);
  const form = theirs && applyFormPatch(snapshot.form, theirs);
  return form ? { ...out, form: keepRounds(fetched.form, form) } : out;
}

/** A peer's whole-tab op on screen: `applied` is `prev` with the op, and `savedBefore` the save baseline from before it.
 *  The op is the peer's tab as they saved it, so what was edited here and not saved yet is put back on top, or a paste
 *  of many elements would take it off the screen and, the baseline moving too, out of every save. */
export function keepUnsavedEdits(
  prev: Tab[],
  applied: Tab[],
  savedBefore: readonly Tab[],
  tabId: string,
): Tab[] {
  const mine = prev.find((t) => t.id === tabId);
  const saved = savedBefore.find((t) => t.id === tabId);
  if (!mine || !saved || mine === saved) return applied;
  return applied.map((t) => (t.id === tabId ? rebaseLocalEdits(t, mine, saved) : t));
}
