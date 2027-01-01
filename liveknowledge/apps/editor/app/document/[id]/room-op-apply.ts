import { settlePeerTabList } from '@liveworkspace/workbench/lib/peer-tab-list';
import {
  createPeerElementOps,
  type PeerElementOp,
  type PeerElementOps,
} from '@liveworkspace/workbench/lib/peer-element-ops';
import type { LeaveAsIs, RemoteOp } from '@liveworkspace/workbench/lib/remote-op-log';
import { carryConnection } from '@liveworkspace/workbench/components/connect/tab-connection';
import {
  LIVE_ELEMENT_FIELDS,
  articleOpsOnSnapshot,
  applyArticleOps,
  pagesOf,
  parseTabParent,
  settleTabFields,
  isArticleId,
  parseArticleOps,
  applyElementDelta,
  articlesOf,
  applyElementOps,
  applyRoomElementOp,
  mergeIncomingElement,
  type ElementDelta,
  type ElementOp,
  withPeerPageSteps,
  type Tab,
  type Element,
} from '@liveknowledge/document';
import type { RoomOp } from '@liveknowledge/api-schema';
import { MINE_LATER, type Side } from '@liveworkspace/workbench/lib/away-edits';
import { draftsToWriteIn, keepUnsavedAfterOp, keepUnsavedEdits } from './rebase-local-edits';
import { META_SKIP, mergeRemoteTab } from './tab-broadcast-ops';
import { markArticleGrow } from '@liveworkspace/workbench/lib/article/article-grow-store';

// The document-changing room ops, as a pure function over a tab list.
//
// ONE definition, applied twice (docs/specs/012-collaboration/collab-race-hardening.md): to the tabs on screen when a
// peer's op arrives, and to the autosave's baseline (`lastSavedTabsRef`), the
// record of what peers already have. The baseline used to ignore remote ops,
// so the next local save diffed against a pre-remote snapshot and re-broadcast
// every peer's element in its local, possibly older, form. Applying the same
// op the same way to both keeps them from drifting.
//
// Returns `tabs` itself when the op changes nothing (an op for a tab we don't
// have, an update for a removed element), so callers keep identity and the autosave sees no phantom change.
export function applyRoomOpToTabs(tabs: Tab[], op: RoomOp): Tab[] {
  switch (op.kind) {
    case 'tab': {
      // A peer's whole tab. A tab we don't have yet (they just added it) is
      // appended; otherwise merged, keeping our folder.
      // The tab keeps the id the op names: a payload naming another would renumber it here, and the next save
      // would write it over that other tab (the room drops such an op too, room-op-gate.ts).
      if (!tabs.some((t) => t.id === op.tabId)) return [...tabs, { ...op.tab, id: op.tabId }];
      return updateTab(tabs, op.tabId, (tab) => ({
        ...mergeRemoteTab(tab, op.tab, op.pageSteps),
        id: tab.id,
      }));
    }
    case 'el':
      // ONE element, applied by id (docs/specs/012-collaboration/realtime-conflict-resolution.md). An op for a tab we don't have is
      // dropped: a follow-up `tab` or `document-meta` op brings it in whole.
      return updateTab(tabs, op.tabId, (tab) => {
        // An add / update is merged, not swapped in: ticks and
        // comments reached us as deltas and ours is the merged copy, where the
        // sender's is a snapshot from their last save (docs/specs/012-collaboration/collab-race-hardening.md).
        const elOp =
          op.op.kind === 'update' || op.op.kind === 'add' ? mergeOpOverLocal(tab, op.op) : op.op;
        // A patch (a Participant's change, relayed by the room) touches only the fields it names.
        const elements = applyRoomElementOp(tab.elements, elOp);
        return elements === tab.elements ? tab : { ...tab, elements };
      });
    case 'el-delta':
      return applyDeltaToTabs(tabs, op.tabId, op.elementId, op.delta);
    case 'changeset': {
      // An agent's changeset (docs/specs/024-agents/agent-changesets.md "In the editor"): a tab it
      // created is appended first, then each element op applies exactly as case `el` does. An op
      // relayed without its element ops (over the relay cap) brings only a created tab here: the
      // editor re-fetches the content.
      const ops = op.elementOps ?? [];
      const withTab =
        op.tab && !tabs.some((t) => t.id === op.tabId)
          ? [...tabs, { ...op.tab, id: op.tabId, elements: [] }]
          : tabs;
      if (ops.length === 0) return withTab;
      return applyElementRun(withTab, op.tabId, ops);
    }
    case 'tab-meta':
      // Non-element fields (docs/specs/012-collaboration/realtime-conflict-resolution.md). `folder` stays owned by document-meta
      // (docs/specs/006-document/tab-folders.md).
      return updateTab(tabs, op.tabId, (tab) => {
        // Only non-element fields: never the id, elements or writing (META_SKIP), whatever the patch carries.
        const patch = Object.fromEntries(
          Object.entries(op.patch ?? {}).filter(([key]) => !META_SKIP.has(key)),
        );
        const merged: Tab = { ...tab, ...patch, id: tab.id, folder: tab.folder };
        // A page list is applied by its steps over our own pages (docs/specs/012-collaboration/
        // collab-race-hardening.md "Pages"), so a page added here meanwhile stays; from an older sender, it stands whole.
        const pages = 'pages' in patch ? withPeerPageSteps(tab, op.pageSteps, patch.pages) : null;
        if (pages) merged.pages = pages;
        // Fields the sender removed (docs/specs/012-collaboration/collab-race-hardening.md); never one a patch can't touch.
        for (const key of Array.isArray(op.clear) ? op.clear : []) {
          if (!META_SKIP.has(key)) delete (merged as Record<string, unknown>)[key];
        }
        // A peer's patch is untrusted like any incoming tab: its raw-read fields are settled.
        return settleTabFields(merged);
      });
    case 'article':
      // ONE article's writing, block by block (docs/specs/007-editor/article-pages.md
      // "Collaboration"): two people writing different blocks merge.
      return updateTab(tabs, op.tabId, (tab) => {
        if (!isArticleId(op.flow)) return tab;
        const articles = { ...articlesOf(tab) };
        if ('removed' in op) {
          if (!Object.hasOwn(articles, op.flow)) return tab;
          delete articles[op.flow];
        } else {
          // Read defensively: a malformed frame changes nothing.
          const ops = parseArticleOps(op.ops);
          if (!ops) return tab;
          // Writing for an article this tab no longer has (removed while the writer typed) is
          // dropped, unless the article is new or its pages are here.
          const known =
            Object.hasOwn(articles, op.flow) ||
            op.created === true ||
            pagesOf(tab).some((p) => p.flow === op.flow);
          if (!known) return tab;
          articles[op.flow] = applyArticleOps(articles[op.flow], ops);
          // An agent's or a Participant's writing has no writer here to add the pages it needs: the
          // next lay-out may.
          if (op.grow === true) markArticleGrow(op.tabId, op.flow);
        }
        if (Object.keys(articles).length > 0) return { ...tab, articles };
        const { articles: _drop, ...rest } = tab;
        void _drop;
        return rest;
      });
    case 'document-meta': {
      // Rename / reorder / add / delete. Reorder to match; a new id lands as a
      // placeholder a follow-up `tab` op fills. Unchanged tabs keep identity
      // (the autosave keys off it); document-meta owns folder membership.
      const localById = new Map(tabs.map((t) => [t.id, t] as const));
      // A summary's connection (a connected tab the index added, or connected again) lands on the tab; one that
      // carries none (an agent's rename relay) leaves the tab's own (carryConnection).
      const listed = op.tabs.map((summary) => {
        const local = localById.get(summary.id);
        if (local) {
          const folder = summary.folder;
          return carryConnection(
            withSummaryParent(
              (local.folder ?? undefined) === (folder ?? undefined) ? local : { ...local, folder },
              summary,
            ),
            summary,
          );
        }
        return carryConnection(
          withSummaryParent(
            { id: summary.id, name: summary.name, elements: [], folder: summary.folder },
            summary,
          ),
          summary,
        );
      });
      // A list that names what its save added and removed changes which tabs there are by those alone, so a tab
      // added or deleted here, crossing the peer's list, stays so (collab-race-hardening.md "Tab lists").
      return settlePeerTabList(tabs, listed, op);
    }
    default:
      return tabs;
  }
}

// ONE tick / comment on one element (docs/specs/012-collaboration/collab-race-hardening.md), through the
// pure function every peer runs, so concurrent presses on the same card
// commute. Shared by the receiver above and the sender (useElementDeltas), so
// the two can't apply a delta differently.
export function applyDeltaToTabs(
  tabs: Tab[],
  tabId: string,
  elementId: string,
  delta: ElementDelta,
): Tab[] {
  return updateTab(tabs, tabId, (tab) => {
    const i = tab.elements.findIndex((el) => el.id === elementId);
    if (i === -1) return tab;
    const next = applyElementDelta(tab.elements[i]!, delta);
    if (next === tab.elements[i]) return tab;
    const elements = [...tab.elements];
    elements[i] = next;
    return { ...tab, elements };
  });
}

// A peer's element ops as the undo snapshots take them: only what each changed
// (liveworkspace/docs/specs/011-workbench/undo-with-others.md).
export const peerElements: PeerElementOps<Element> = createPeerElementOps<Element>({
  merge: mergeIncomingElement,
  applyAll: applyElementOps,
  applyOne: applyRoomElementOp,
  live: LIVE_ELEMENT_FIELDS,
});

// A run of element ops on one tab, each merged over the element as the ops before it left it, all applied in one
// pass (applyMergedElementOps): a changeset's ops, or a run of peers' `el` ops an undo snapshot takes together
// (remoteRoomOp). It costs the tab's size plus the ops', not one walk of the tab per op.
function applyElementRun(
  tabs: Tab[],
  tabId: string,
  ops: readonly unknown[],
  leave?: LeaveAsIs,
): Tab[] {
  return updateTab(tabs, tabId, (tab) => {
    const elements = peerElements.onSnapshot(tab.elements, ops as PeerElementOp<Element>[], leave);
    return elements === tab.elements ? tab : { ...tab, elements };
  });
}

// The op as the undo history logs it (historyApplyRemoteOp, docs/specs/012-collaboration/realtime-conflict-resolution.md
// "Locked decisions"): on screen a pure function of the tabs, what was edited here since `base` and not saved yet kept
// (`side`); on a snapshot only what it changed in `base`, the tabs as everyone had them before it (the save baseline), so undo takes back an edit made here before it. An element op (a
// peer's `el`, a changeset that creates no tab) has the run it can join with the ops beside it, so a snapshot catching up
// on many of them walks the tab once.
export function remoteRoomOp(
  op: RoomOp,
  base?: readonly Tab[],
  side: Side = MINE_LATER,
): RemoteOp<Tab[]> {
  const apply = (tabs: Tab[]) => applyRoomOpToTabs(tabs, op);
  // What was edited here and not saved yet stays beside what the op changed (unsaved-edits.ts).
  const onScreen = (tabs: Tab[]) => keepUnsavedAfterOp(tabs, apply, op, base, side);
  if (op.kind === 'article' && 'ops' in op) {
    const was = base?.find((t) => t.id === op.tabId);
    const onSnapshot = (snapshot: Tab[], leave: LeaveAsIs) => {
      // A snapshot from before the change that made the draft takes what they wrote in it all the same.
      const tabs = draftsToWriteIn(snapshot, op, base);
      const tab = tabs.find((t) => t.id === op.tabId);
      const ops = parseArticleOps(op.ops);
      if (!was || !tab || !ops) return apply(tabs);
      const [before, mine] = [articlesOf(was)[op.flow], articlesOf(tab)[op.flow]];
      const changed = articleOpsOnSnapshot(ops, before, mine, (what, v) => leave(op, what, v));
      return applyRoomOpToTabs(tabs, { ...op, ops: changed });
    };
    return Object.assign(onScreen, { onSnapshot });
  }
  const run = elementRunOf(op, base);
  return Object.assign(
    onScreen,
    run
      ? { run: { ...run, applyAll: applyElementRun } }
      : { onSnapshot: (tabs: Tab[]) => apply(draftsToWriteIn(tabs, op, base)) },
  );
}

// The element ops an op applies to one tab whatever else the tabs hold: an `el` op, or a changeset that creates no tab.
// Anything else is applied alone, as is a patch of an element `base` does not hold.
function elementRunOf(
  op: RoomOp,
  base: readonly Tab[] | undefined,
): { key: string; items: readonly PeerElementOp<Element>[] } | null {
  if (op.kind !== 'el' && (op.kind !== 'changeset' || op.tab)) return null;
  const ops = op.kind === 'el' ? [op.op] : (op.elementOps ?? []);
  const items = peerElements.changedBy(ops, base?.find((t) => t.id === op.tabId)?.elements);
  return items && { key: op.tabId, items };
}

// A peer's whole tab: on screen as applyRoomOpToTabs, what was edited here and not saved yet back on top of it. A snapshot
// keeps its own edits the same way, but for what the peer changed in an element since `savedBefore`, which is theirs.
export function remoteTabOp(
  op: Extract<RoomOp, { kind: 'tab' }>,
  savedBefore: readonly Tab[],
  side: Side = MINE_LATER,
): RemoteOp<Tab[]> {
  const take = (by: Side) => (prev: Tab[]) =>
    keepUnsavedEdits(prev, applyRoomOpToTabs(prev, op), savedBefore, op.tabId, by);
  const theirs = [{ ...op.tab, id: op.tabId }];
  return peerElements.wholeTabs(take(side), savedBefore, theirs, take(MINE_LATER));
}

// Replace one tab by id, keeping the array (and so the autosave's identity
// check) when there is no such tab or `fn` changes nothing.
function updateTab(tabs: Tab[], tabId: string, fn: (tab: Tab) => Tab): Tab[] {
  const i = tabs.findIndex((t) => t.id === tabId);
  if (i === -1) return tabs;
  const next = fn(tabs[i]!);
  if (next === tabs[i]) return tabs;
  const out = [...tabs];
  out[i] = next;
  return out;
}

// An incoming add / update, with the element merged over our copy of it when
// we have one. A racing double-add degrades to an update in applyElementOp,
// so it gets the same merge.
function mergeOpOverLocal(tab: Tab, op: Extract<ElementOp, { kind: 'add' | 'update' }>): ElementOp {
  const local = tab.elements.find((e) => e.id === op.element.id);
  if (!local) return op;
  return { ...op, element: mergeIncomingElement(local, op.element) };
}

// A summary's `parent` on a tab (docs/specs/030-knowledgebase/blueprints/page-tree.md "Storage"): a summary that
// carries the key places the page, whether its body is loaded here or not; one without it leaves the tab's own.
// The same tab back when it already sits there.
function withSummaryParent(tab: Tab, summary: { parent?: string | null }): Tab {
  if (!Object.hasOwn(summary, 'parent')) return tab;
  const parent = parseTabParent(summary.parent);
  if ((tab.parent ?? undefined) === parent) return tab;
  if (parent !== undefined) return { ...tab, parent };
  const { parent: _gone, ...rest } = tab;
  void _gone;
  return rest;
}
