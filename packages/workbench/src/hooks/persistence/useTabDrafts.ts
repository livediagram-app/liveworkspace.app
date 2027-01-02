'use client';

// This browser's drafts of unsaved changes, on the editor's side (each product's docs/specs/006-*/delta-saves.md
// "Drafts of unsaved changes"). A tab's load decides on its draft (lib/api/tab-calls.ts): one put back is taken here
// and put on screen as an unsaved edit over the stored tab, so the autosave saves it and relays it to the room like
// any edit (a tab already edited since it loaded keeps its edits, and the draft goes); one somebody's newer save
// overtook is said in a toast. Only an Editor takes one back: a session that may not save leaves the draft where it
// is, for a later load that can. Every editor mounts it once, with its own tab calls' draft doors.
import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { toastName } from '../../lib/toast-name';
import { useLatest } from '../ui/useLatest';
import type { TabDraftEvent } from '../../lib/api/tab-drafts';
import { debugLog } from '../../lib/debug-log';
import type { ToastOptions } from '../ui/useToast';

// The tab fields a draft touches.
type DraftTab = {
  id: string;
  elements: unknown;
  name?: unknown;
  folder?: string;
  folderColor?: string;
};

/** The toast when a draft was dropped: somebody saved the tab since it was made. */
export function draftDroppedMessage(tabName: string | null): string {
  return `Couldn't apply your last unsaved edit to ${toastName(tabName) ?? 'this tab'}: the tab changed since.`;
}

/** The toast when a draft is back on screen, saving. */
export function draftRestoredMessage(tabName: string | null): string {
  return `Restored your last unsaved edit to ${toastName(tabName) ?? 'this tab'}.`;
}

/** The dropped edit's Copy: what it added or changed, for the person to paste. None where it only took things away. */
export function copyAction(
  changed: readonly unknown[],
  copyOf: (elements: never[]) => string,
): ToastOptions | undefined {
  if (changed.length === 0) return undefined;
  return {
    action: {
      label: 'Copy Edit',
      ariaLabel: 'Copy the edit that was not applied',
      onSelect: () =>
        void navigator.clipboard
          ?.writeText(copyOf([...changed] as never[]))
          .catch((err: unknown) => debugLog('[tab-draft] edit not copied', { error: String(err) })),
    },
    // Up until it is read: it is the only copy left.
    sticky: true,
  };
}

/** The words in some elements, one a line, for an editor whose canvas takes no pasted elements. */
export function wordsOf(elements: readonly unknown[]): string {
  const words: string[] = [];
  const read = (value: unknown, key?: string): void => {
    if (typeof value === 'string') {
      if (key && /^(label|text|title|name|caption|value)$/.test(key) && value.trim())
        words.push(value);
    } else if (value && typeof value === 'object')
      for (const [k, v] of Object.entries(value)) read(v, Array.isArray(value) ? key : k);
  };
  read([...elements]);
  return words.join('\n');
}

type WithId = { id: string };
const elementsOf = (tab: DraftTab | undefined): WithId[] =>
  Array.isArray(tab?.elements) ? (tab.elements as WithId[]) : [];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// The tab with the draft in place, when the tab on screen is still the stored one the load put there (its elements
// the baseline's own): a tab edited since keeps its edits, and its next save carries them.
export function withDraft<T extends DraftTab>(tabs: T[], baseline: readonly T[], draft: T): T[] {
  const at = tabs.findIndex((t) => t.id === draft.id);
  const screen = tabs[at];
  const stored = baseline.find((t) => t.id === draft.id);
  if (!screen || !stored || screen.elements !== stored.elements) return tabs;
  const next = [...tabs];
  next[at] = { ...screen, ...draft, folder: screen.folder, folderColor: screen.folderColor };
  return next;
}

/** The product's tab calls' draft doors (createTabCalls' takeDraftReplay, discardDraft, onDraft). */
export type TabDraftDoors<T> = {
  takeReplay: (ownerId: string, itemId: string, tabId: string) => T | null;
  discard: (ownerId: string, itemId: string, tabId: string) => void;
  onDraft: (listener: (event: TabDraftEvent) => void) => () => void;
};

export function useTabDrafts<T extends DraftTab>(opts: {
  drafts: TabDraftDoors<T>;
  hydrated: boolean;
  itemId: string | null;
  selfId: string;
  // An Editor's session: a Participant's changes go to the room, a Viewer saves nothing.
  mayEdit: boolean;
  tabsRef: MutableRefObject<T[]>;
  lastSavedTabsRef: MutableRefObject<T[]>;
  // The tabs whose content has landed: a draft goes on screen only over its loaded tab.
  loadedTabIds: ReadonlySet<string>;
  applyLoaded: (apply: (tabs: T[]) => T[]) => void;
  toast: {
    info: (message: string) => void;
    warning: (message: string, options?: ToastOptions) => void;
  };
  // The clipboard's text for some elements, as the editor's own Copy writes it (its lib/clipboard-payload.ts), so an edit
  // that could not be put back can be pasted.
  copyOf: (elements: never[]) => string;
  // Set while the item takes nobody's edits for now (kept in GitHub and locked): a draft goes there instead of on
  // screen, one overtaken since included.
  whileShut?: ((draft: T) => void) | null;
}): void {
  const latest = useLatest(opts);
  // Bumped when a load puts a draft back or drops one, so the effects below act once the item is known.
  const [replays, setReplays] = useState(0);
  // Drafts a load dropped, waiting to be said: the first tab's load can settle before the editor knows its item id,
  // and the draft is already gone by then, so the toast must not be lost.
  const dropped = useRef<TabDraftEvent[]>([]);

  useEffect(
    () =>
      latest.current.drafts.onDraft((event) => {
        if (event.kind === 'stale') dropped.current.push(event);
        setReplays((n) => n + 1);
      }),
    [latest],
  );

  const { hydrated, itemId, selfId, mayEdit, loadedTabIds } = opts;
  const shut = !!opts.whileShut;
  useEffect(() => {
    if (!itemId || dropped.current.length === 0) return;
    const said = dropped.current;
    dropped.current = [];
    for (const event of said) {
      if (event.itemId !== itemId || event.ownerId !== selfId) continue;
      const { whileShut } = latest.current;
      if (whileShut && event.tab) {
        whileShut(event.tab as T);
        continue;
      }
      latest.current.toast.warning(
        draftDroppedMessage(event.name),
        copyAction(event.changed ?? [], latest.current.copyOf),
      );
    }
  }, [replays, itemId, selfId, latest]);
  useEffect(() => {
    if (!hydrated || !itemId || (!mayEdit && !shut)) return;
    const o = latest.current;
    for (const tab of o.tabsRef.current) {
      if (!loadedTabIds.has(tab.id)) continue;
      const draft = o.drafts.takeReplay(selfId, itemId, tab.id);
      if (!draft) continue;
      if (o.whileShut) {
        o.whileShut(draft);
        continue;
      }
      const baseline = o.lastSavedTabsRef.current;
      // A tab edited since it loaded keeps those edits: the draft goes, so no later load brings it back over them.
      if (withDraft(o.tabsRef.current, baseline, draft) === o.tabsRef.current) {
        o.drafts.discard(selfId, itemId, tab.id);
        const was = new Map(
          elementsOf(baseline.find((t) => t.id === tab.id)).map((el) => [el.id, el] as const),
        );
        const changed = elementsOf(draft).filter((el) => !same(was.get(el.id), el));
        o.toast.warning(
          draftDroppedMessage(typeof draft.name === 'string' ? draft.name : null),
          copyAction(changed, o.copyOf),
        );
        continue;
      }
      o.applyLoaded((tabs) => withDraft(tabs, baseline, draft));
      o.toast.info(draftRestoredMessage(typeof draft.name === 'string' ? draft.name : null));
    }
  }, [replays, hydrated, itemId, selfId, mayEdit, shut, loadedTabIds, latest]);
}
