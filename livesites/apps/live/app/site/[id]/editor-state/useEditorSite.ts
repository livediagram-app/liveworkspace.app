import type { LoadError } from '@liveworkspace/workbench/lib/share-restriction';
import { useWorkbenchSiteSession } from '@/components/providers/workbench-session-context';
import { surfaceFlags, type EditorSurface } from '@liveworkspace/workbench/lib/editor-surface';
import { useState } from 'react';
import { stampTabKind, type Tab } from '@livesites/design';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useSiteHistory } from '@/hooks/canvas/useSiteHistory';
import { createTab } from '../editor-page-helpers';

// The site itself: where the editor runs (surface), the signed-in account, the tabs and their undo history with
// the commit every local edit passes, and the site's load flags (found, failed, loading, joined).
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorSite(opts: { surface?: EditorSurface } = {}) {
  // Where the editor runs (editor-surface.ts). The read-only embed view (docs/specs/013-workspace/
  // embeds.md) forces view behaviour regardless of the share role, suppresses the visitor identity
  // screen, and EditorView swaps the chrome for the embed badge + tab switcher. A workbench
  // (docs/specs/013-workspace/blueprints/workbench-embeds.md "The editor in a workbench") is signed in
  // by its session and drops the app's surroundings and everything beyond its one site.
  // Constant for the lifetime of the page (it comes from which route mounted us), so it's safe in
  // derived consts.
  const surface = opts.surface ?? 'app';
  const { embedMode, workbenchMode, appChrome } = surfaceFlags(surface);
  const workbench = useWorkbenchSiteSession();
  const initialTabs: Tab[] = [createTab('Tab 1')];

  // Embed page-view telemetry (docs/specs/013-workspace/embeds.md) is emitted by editor-page.tsx,
  // exactly one site, so an embed render can't be double-counted.

  // Sign-in wiring (token provider + guest→authed migration). One hook
  // does both: see `hooks/useAccountBootstrap.ts`. The values it
  // returns are the same ones `useAuth()` would; we read them via the
  // hook so the page has one source of truth.
  const { authLoaded, accountUserId, accountDisplayName } = useAccountBootstrap();

  const {
    tabs,
    canUndo: canTabUndo,
    canRedo: canTabRedo,
    commit: rawCommitTabs,
    tick: rawTickTabs,
    markCheckpoint: rawMarkCheckpoint,
    cancelToCheckpoint: rawCancelToCheckpoint,
    reset: rawResetTabs,
    applyRemoteOp,
    undo: tabUndo,
    redo: tabRedo,
  } = useSiteHistory(initialTabs);
  const canHistoryUndo = canTabUndo;
  const canHistoryRedo = canTabRedo;
  const undoHistory = tabUndo;
  const redoHistory = tabRedo;

  // Stable, as the history's own tick is: effects and loaders depend on its identity.
  const tickTabs = rawTickTabs;
  const commitTabs = (mapTabs: (ts: Tab[]) => Tab[]) => {
    rawCommitTabs((ts) => {
      // Tab kind: a committed tab says what KIND it is, rather than leaving a reader to know what absence means.
      // `stampTabKind` returns the tab unchanged when it already has one. Only the tabs this commit changed or added
      // are stamped: an untouched tab may be a placeholder whose content has not loaded, and stamping it would make
      // it look edited to the autosave (docs/specs/006-site/per-tab-storage.md).
      const before = new Set<Tab>(ts);
      return mapTabs(ts).map((t) => (before.has(t) ? t : stampTabKind(t)));
    });
  };
  const markCheckpoint = rawMarkCheckpoint;
  // Stable identity: usePerTabLoad takes this, and an identity that changed
  // every render once turned a failed tab load into a refetch on every
  // re-render (the 30s presence tick included), each one an Error report.
  const resetTabs = rawResetTabs;
  // Escape-cancel for a live change (useLiveSiteEdit): restore its checkpoint and DISCARD the step (no redo entry, a
  // cancelled change never happened).
  const cancelToCheckpoint = rawCancelToCheckpoint;

  // Whether the participant has explicitly confirmed their identity in a
  // modal at least once (either Create Site on the welcome flow, Skip,
  // or Join Design on the join flow). Persisted via localStorage so a
  // returning visitor isn't re-prompted. Brand new visitors landing on a
  // pre-existing site see the join flow until they confirm.
  const [nameConfirmed, setNameConfirmed] = useState(false);
  // True after hydration if we successfully loaded a saved site from
  // the API (i.e. the user is joining someone else's design, not
  // starting a fresh one). Drives the join-screen trigger.
  const [loadedExistingSite, setLoadedExistingSite] = useState(false);
  // True when the URL points at a site that the API didn't return
  // (deleted, never existed, or owned by someone else). Renders the
  // NotFound surface instead of the editor + welcome modal.
  const [siteNotFound, setSiteNotFound] = useState(false);
  // Distinct from siteNotFound (a clean 404): the load call itself
  // FAILED (network down / 5xx), which is retryable. Drives ApiErrorPage.
  const [loadError, setLoadError] = useState<LoadError>(false);
  // Loading screen is the default: every first paint shows the
  // spinner, including SSG output, so users hitting a `?d=` / `?s=`
  // URL never glimpse the empty canvas and assume their data is gone.
  // The hydration useLayoutEffect flips it to false either immediately
  // (no URL params → straight to welcome modal) or once the API call
  // resolves (params → load the site first).
  const [loadingSite, setLoadingSite] = useState(true);

  return {
    surface,
    embedMode,
    workbenchMode,
    appChrome,
    workbench,
    initialTabs,
    authLoaded,
    accountUserId,
    accountDisplayName,
    tabs,
    applyRemoteOp,
    canHistoryUndo,
    canHistoryRedo,
    undoHistory,
    redoHistory,
    tickTabs,
    commitTabs,
    markCheckpoint,
    resetTabs,
    cancelToCheckpoint,
    nameConfirmed,
    setNameConfirmed,
    loadedExistingSite,
    setLoadedExistingSite,
    siteNotFound,
    setSiteNotFound,
    loadError,
    setLoadError,
    loadingSite,
    setLoadingSite,
  };
}

export type EditorSiteSlice = ReturnType<typeof useEditorSite>;
