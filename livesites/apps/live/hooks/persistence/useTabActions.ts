// Tab-lifecycle actions, lifted out of editor-page.tsx: add / import /
// rename / delete a tab and follow a connected tab's file. A site has one tab
// (docs/specs/004-interface-design/site-editor.md "One site, one tab"), so
// duplicating, reordering, locking, linking and filing tabs went with the tab bar.
//
// This is the busiest of the extracted hooks because tab lifecycle
// genuinely touches a lot: history (`commit` / `commitTabs`),
// selection state, telemetry, the confirm dialog + toasts, and the
// design list.
// The deps object reflects that: the page still owns all that state;
// this hook only relocates the handlers verbatim so the logic lives in
// one auditable place. No behaviour change.
//
// NOT here: design-level lifecycle (new / open / delete / duplicate /
// move-to-folder), the template-picker flow, and the panel-accordion
// helper: those are separate concerns that stay in the page (or move
// in their own pass).

import { defaultTabName, truncateName, type Tab } from '@livesites/design';
import {
  connectionOf,
  followedConnectedTab,
  hasOwnName,
  renamedConnectedTab,
} from '@liveworkspace/workbench/components/connect/tab-connection';
import { newTabSeed } from '@/lib/new-tab-seed';
import { track } from '@/lib/telemetry';
import { useTabImport } from './useTabImport';
import type { useToast } from '@/hooks/ui/useToast';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';

type TabActionsDeps = {
  tabs: Tab[];
  activeId: string;
  // Whether the session may change the design's structure (its tabs): false for a view link and
  // for any tab-scoped link (docs/specs/013-workspace/tab-scoped-share-links.md).
  canEditStructure: boolean;
  // Factory for a blank tab (kept in the page because the initial-state
  // initialiser also uses it).
  createTab: (name: string) => Tab;
  commitTabs: (mapTabs: (ts: Tab[]) => Tab[]) => void;
  // Mark a freshly-created tab as loaded so the lazy per-tab fetch
  // (docs/specs/006-design/per-tab-storage.md) skips it: a locally-created tab has no server row to
  // pull, so without this the canvas would flash its loading overlay
  // over the new (and never-resolving) tab.
  markTabLoaded: (id: string) => void;
  // Whether a tab's content has actually been fetched (docs/specs/006-design/per-tab-storage.md).
  // Duplicate must refuse a still-loading source: copying the empty
  // placeholder and marking the copy loaded persists a permanently
  // empty tab.
  isTabLoaded: (id: string) => boolean;
  // Fetches the given tabs' content (the per-tab loader's loadAllTabs), answering the ids that failed. Delete loads a
  // tab never opened first, so the undo it offers has the tab's content to put back.
  loadTabs?: (only: readonly string[]) => Promise<string[]>;
  setActiveId: (id: string) => void;
  setSelectedId: (id: string | null) => void;
  setEditingId: (id: string | null) => void;
  setFormatSourceId: (id: string | null) => void;
  // Surfaces an import parse error in the header (null clears it).
  setImportError: (message: string | null) => void;
  // Frames the tab once replaced content has rendered (useTabEntryEffects).
  requestFit: () => void;
  // Notes an import's view and elements, so its undo can bring the view back
  // (@liveworkspace/workbench/hooks/canvas/useImportUndoView).
  noteImport?: (tabId: string, elements: readonly { id: string }[]) => void;
  toast: ReturnType<typeof useToast>;
};

export function useTabActions(deps: TabActionsDeps) {
  const {
    tabs,
    activeId,
    createTab,
    commitTabs,
    markTabLoaded,
    setActiveId,
    setSelectedId,
    setEditingId,
    setFormatSourceId,
    setImportError,
    requestFit,
    noteImport,
  } = deps;

  const addTab = () => {
    // A session that cannot change the design's tabs adds none, whichever control asked.
    if (!deps.canEditStructure) return;
    // The new tab takes the active tab's look (newTabSeed).
    // Skips the look when the active tab can't be resolved (mid-mount, or removed in another
    // window), falling back to brand defaults the same way Tab 1 does.
    const seed = newTabSeed(tabs.find((t) => t.id === activeId));
    // A new tab opens on Start Designing (start-diagramming.md).
    const tab: Tab = { ...createTab(defaultTabName(tabs.length + 1)), ...seed };
    commitTabs((ts) => [...ts, tab]);
    markTabLoaded(tab.id);
    track('Tab', 'Created');
    setActiveId(tab.id);
    setSelectedId(null);
    setEditingId(null);
    setFormatSourceId(null);
  };

  // Import (id re-mint, content replace, JSON parsing) lives in useTabImport;
  //
  const { importIntoActiveTab, importTextIntoActiveTab } = useTabImport({
    tabs,
    activeId,
    commitTabs,
    setSelectedId,
    setEditingId,
    setFormatSourceId,
    setImportError,
    requestFit,
    noteImport,
  });

  const renameTab = (id: string, name: string) => {
    const previous = tabs.find((t) => t.id === id)?.name ?? '';
    // Capped here rather than at each input, so every route in (the tab
    // pill's inline rename, the command palette, an import) lands under the
    // same limit (docs/specs/006-design/name-length.md).
    const trimmed = truncateName(name);
    // A connected tab's own name (liveworkspace/docs/specs/004-index/connected-tabs.md "A tab's own name"): the name is
    // this design's label, the file's kept beside it; nothing typed follows the file again.
    const connected = tabs.find((t) => t.id === id);
    if (connected && connectionOf(connected)) {
      const next = renamedConnectedTab(connected, trimmed);
      if (next === connected) return;
      commitTabs((ts) => ts.map((t) => (t.id === id ? next : t)));
      // Its own events: an untyped Renamed counts tabs of content (the dashboard's Tabs Renamed).
      track('Tab', 'Changed', hasOwnName(next) ? 'ConnectedName' : 'ConnectedNameReset');
      return;
    }
    if (trimmed === previous.trim()) return;
    commitTabs((ts) => ts.map((t) => (t.id === id ? { ...t, name: trimmed } : t)));
    track('Tab', 'Renamed');
  };

  // A connected tab's file answered its name (an open): the tab follows it, or keeps its own name and holds the file's
  // beside it. Nobody renamed anything, so it counts nothing.
  const followConnectedTab = (id: string, answered: string) => {
    const target = tabs.find((t) => t.id === id);
    if (!target || !connectionOf(target)) return;
    const next = followedConnectedTab(target, truncateName(answered));
    if (next === target) return;
    commitTabs((ts) => ts.map((t) => (t.id === id ? next : t)));
  };

  // Asks nothing: one commit, so undo brings the tab back (the tab menu asks first only when deleting does what an
  // undo cannot take back, deleteTabWarning). The
  // menu's Delete item is already gated on `canDelete` (tabs.length > 1);
  // the guards here are belt-and-suspenders.
  // A tab never opened holds only the empty placeholder (per-tab-storage.md): deleting it as it stands removed the
  // stored row, and an undo then put back an empty tab that is never saved, its content gone. Its content is
  // fetched first, so the delete and its undo carry it; a fetch that fails deletes nothing.
  const latestDeps = useLatest(deps);
  const deleteTab = (id: string) => {
    const { isTabLoaded: loaded, loadTabs } = latestDeps.current;
    if (!loadTabs || loaded(id)) {
      removeTab(id);
      return;
    }
    const name = toastName(tabs.find((t) => t.id === id)?.name) ?? 'That tab';
    void loadTabs([id]).then((failures) => {
      if (failures.includes(id) || !latestDeps.current.isTabLoaded(id)) {
        latestDeps.current.toast.error(`${name} could not be loaded, so it was not deleted.`);
        return;
      }
      removeTab(id);
    });
  };

  const removeTab = (id: string) => {
    const { tabs, activeId, commitTabs, setActiveId, setSelectedId, setEditingId } =
      latestDeps.current;
    if (tabs.length <= 1) return;
    const idx = tabs.findIndex((t) => t.id === id);
    if (idx < 0) return;
    // A locked tab is protected: its elements can't be deleted, so the
    // tab that holds them can't be deleted out from under them either.
    // Unlock it first. (The TabBar also gates the Delete row on this.)
    if (tabs[idx]?.locked === true) return;
    track('Tab', 'Deleted');
    // Drop the tab AND strip any links on remaining elements that point to
    // it, so we don't leave dangling cross-tab references. Bundled into one
    // commit so undo restores both.
    commitTabs((ts) =>
      ts
        .filter((t) => t.id !== id)
        .map((t) => ({
          ...t,
          elements: t.elements.map((el) => {
            if (!el.link) return el;
            // Tab-level deletion only cleans up links pointing AT the
            // gone tab. Design + url links target somewhere else
            // entirely, so they survive; only tab / element links carry
            // a tabId to check.
            if (el.link.kind !== 'tab' && el.link.kind !== 'element') return el;
            if (el.link.tabId !== id) return el;
            const { link: _drop, ...rest } = el;
            return rest;
          }),
        })),
    );
    if (activeId === id) {
      const fallback = tabs[idx + 1] ?? tabs[idx - 1];
      if (fallback) setActiveId(fallback.id);
    }
    setSelectedId(null);
    setEditingId(null);
  };

  return {
    addTab,
    importIntoActiveTab,
    importTextIntoActiveTab,
    renameTab,
    followConnectedTab,
    deleteTab,
  };
}
