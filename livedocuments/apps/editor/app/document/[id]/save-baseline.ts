import { articleOpsAsSaved, articlesOf, parseArticleOps, type Tab } from '@livedocuments/document';
import type { RoomOp } from '@livedocuments/api-schema';
import { opAsSaved } from '@liveworkspace/workbench/lib/resync-own-saves';
import { applyRoomOpToTabs } from './room-op-apply';

// The autosave's baseline (`lastSavedTabsRef` + `lastSavedNameRef`) is the
// "before" of both diffs a save makes: which tabs to PUT, and which ops to
// broadcast. It has to mean "what peers and D1 already have", so a peer's op
// is folded into it as well as into the tabs on screen (docs/specs/012-collaboration/collab-race-hardening.md). Otherwise
// the next local save sees the peer's change as ours and ships it back out in
// our older copy.
//
// The one subtlety is a save in flight. It snapshots the tabs, PUTs, and on
// success resets the baseline to that snapshot, which predates any op that
// arrived meanwhile. So ops are journalled while at least one save is open,
// and a save that lands re-folds the ones that came after its snapshot.

export type RemoteOpJournal = {
  // Monotonic count of ops recorded; a save's mark is the value at snapshot.
  next: number;
  // `overtaken`: the room ordered it before a write of ours to the same element, which everyone ends on.
  entries: { n: number; op: RoomOp; overtaken?: boolean }[];
  // Saves currently in flight. Nothing is kept while this is zero.
  open: number;
};

export function createRemoteOpJournal(): RemoteOpJournal {
  return { next: 0, entries: [], open: 0 };
}

// A save is taking its snapshot: returns the mark its re-fold starts after.
export function openSaveWindow(journal: RemoteOpJournal): number {
  journal.open++;
  return journal.next;
}

// A save finished (either way). The journal empties once none are open.
export function closeSaveWindow(journal: RemoteOpJournal): void {
  journal.open = Math.max(0, journal.open - 1);
  if (journal.open === 0) journal.entries = [];
}

export type SaveBaselineRefs = {
  tabs: { current: Tab[] };
  name: { current: string };
  journal: { current: RemoteOpJournal };
};

// A peer's op has been applied on screen: apply it to the baseline too, and
// journal it if a save is in flight.
export function foldRemoteOpIntoBaseline(
  refs: SaveBaselineRefs,
  op: RoomOp,
  overtaken = false,
): void {
  refs.tabs.current = applyRoomOpToTabs(refs.tabs.current, op);
  if (op.kind === 'document-meta') refs.name.current = op.name;
  const journal = refs.journal.current;
  journal.next++;
  if (journal.open > 0) journal.entries.push({ n: journal.next, op, overtaken });
}

// The baseline a successful save leaves behind: its own snapshot, plus every
// peer op that arrived after the snapshot was taken, but for one the save's own op replaces on every screen.
export function baselineAfterSave(
  journal: RemoteOpJournal,
  mark: number,
  savedTabs: Tab[],
  savedName: string,
): { tabs: Tab[]; name: string } {
  let tabs = savedTabs;
  let name = savedName;
  for (const { n, op, overtaken } of journal.entries) {
    if (n <= mark || overtaken) continue;
    tabs = applyRoomOpToTabs(tabs, op);
    if (op.kind === 'document-meta') name = op.name;
  }
  return { tabs, name };
}

// What a peer's op besides an element's leaves of a tab is the same put on twice, so it goes onto a copy that may hold it.
// Not a dot, a comment or a changeset: each says what to add, and the copy read counts those by itself.
const AGAIN_IS_SAME: ReadonlySet<string> = new Set(['tab', 'tab-meta', 'article']);

// A tab read from the api while these ops arrived, with each peer's change since `mark` put on it: the copy may have been
// read before the change was stored (resync-without-reload.md). `saved` is the tab in the save baseline, which holds every
// one of them and what was saved here since: what was changed again here after a peer's op, and saved, keeps that later
// change (opAsSaved).
export function withOpsSince(
  entries: RemoteOpJournal['entries'],
  mark: number,
  tab: Tab,
  saved: Tab | undefined,
): Tab {
  let tabs = [tab];
  for (const { n, op } of entries) {
    if (n <= mark || !('tabId' in op) || op.tabId !== tab.id) continue;
    if (op.kind === 'el')
      tabs = applyRoomOpToTabs(tabs, { ...op, op: opAsSaved(op.op, saved?.elements) });
    else if (op.kind === 'article' && 'ops' in op)
      tabs = applyRoomOpToTabs(tabs, {
        ...op,
        ops: articleOpsAsSaved(parseArticleOps(op.ops) ?? [], articlesOf(saved)[op.flow]),
      });
    else if (AGAIN_IS_SAME.has(op.kind)) tabs = applyRoomOpToTabs(tabs, op);
  }
  return tabs[0] ?? tab;
}

// How long a save's window stays open after it lands (docs/specs/012-collaboration/collab-race-hardening.md "A save
// that wrote over a peer's change writes again"). A peer's element op is sent only after their own write lands, so
// it can reach us a round trip after ours did. Safe range: 500 ms to 5 s; longer only costs a few journal entries.
export const SAVE_RESAVE_GRACE_MS = 1500;

// The tabs this save wrote that a peer's element change reached after the save's snapshot: what we wrote of those
// may be older than what D1 last had from the peer, so each is written again (content only, no ops).
export function tabsChangedByPeersSince(
  journal: RemoteOpJournal,
  mark: number,
  savedTabIds: ReadonlySet<string>,
): string[] {
  const touched = new Set<string>();
  for (const { n, op } of journal.entries) {
    if (n <= mark) continue;
    if (
      (op.kind === 'el' || op.kind === 'tab' || op.kind === 'tab-meta') &&
      savedTabIds.has(op.tabId)
    ) {
      touched.add(op.tabId);
    }
  }
  return [...touched];
}
