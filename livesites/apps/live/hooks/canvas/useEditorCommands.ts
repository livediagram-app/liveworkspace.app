// Binds the contextual command catalogue (lib/editor-commands.ts) to the live
// editor so the SearchPanel can surface a keyboard-first action palette (docs/specs/008-canvas/canvas-and-palette.md
// "Search panel"). Reads the selection + the editor's existing action
// handlers off EditorContext, returns the searchable `commandItems` the
// panel matches against plus a `runCommand` dispatcher.
//
// Each handler delegates to the SAME editor action the context menu / toolbar
// / header uses (so behaviour + telemetry can't drift); view-only sessions
// get the view-safe subset only (zen / fit / export, docs/specs/007-editor/command-palette.md), with every
// mutating command withheld inside the pure builder.

import { useSelectionOf } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { EMPTY_SELECTION, type Selection } from '@liveworkspace/workbench/lib/selection-store';
import { useCallback, useMemo } from 'react';
import { isBoxed, renumberSteps, supportsRotation } from '@livesites/design';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import type { CanvasTool } from '@/components/palette/palette.types';
import { useIsOfflineDesign } from '@/hooks/persistence/useIsOfflineDesign';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import {
  buildEditorCommands,
  type CommandContext,
  type CommandHandlers,
} from '@/lib/editor-commands';
import type { CommandSearchItem } from '@/lib/search';
import { track } from '@/lib/telemetry';
import { alignChoices } from '@liveworkspace/workbench/lib/align-actions';
import { alignPageTarget } from '@/lib/align-selection';
import { toggleFlowView, useFlowView } from '@/lib/flow-view-store';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { isChromeSlot } from '@livesites/design/site';
import type { SiteCommandAction, SiteCommandContext } from '@/lib/editor-commands-site';
import {
  requestBarFlyout,
  setSiteEditor,
  siteEditorState,
  useSiteEditor,
} from '@/components/site/site-editor-store';
import { defaultKind } from '@/components/site/library/library-model';
import { useSectionActions } from '@/components/site/useSectionActions';
import { useShuffle } from '@/components/site/useShuffle';
import { useSiteView } from '@/components/site/site-view';
import { switchFrame } from '@/components/site/site-frame';
import { pagesRail } from '@/components/site/pages/pages-rail';
import { openPublish } from '@/components/publish/publish-store';

// What the catalogue is built with: which commands exist, and their words, depend on the context
// alone, never on the handlers, so the searchable list needs none.
const noop = () => {};
const INERT_HANDLERS: CommandHandlers = {
  deleteSelection: noop,
  duplicateSelection: noop,
  toggleLockSelection: noop,
  bringToFront: noop,
  sendToBack: noop,
  rotate: noop,
  align: noop,
  clearAnimation: noop,
  renumberSteps: noop,
  setMarker: noop,
  addComment: noop,
  editNote: noop,
  createTab: noop,
  renameDesign: noop,
  deleteDesign: noop,
  renameTab: noop,
  openTheme: noop,
  openCanvasOptions: noop,
  openShare: noop,
  openCollaborators: noop,
  undo: noop,
  redo: noop,
  toggleZen: noop,
  toggleFlowView: noop,
  fitToScreen: noop,
  autoLayout: noop,
  autoAlign: noop,
  openExport: noop,
  openImport: noop,
  openSettings: noop,
  openShortcuts: noop,
  setTool: noop,
  site: noop,
};

// `open`: the search is showing. Only then does the catalogue follow the selection, so a closed search
// never renders for a selection change (docs/specs/008-canvas/blueprints/selection-store.md).
export function useEditorCommands(open: boolean): {
  // Undefined (not []) when there are no commands, so the SearchPanel can omit
  // the prop the same way it omits palette items for read-only sessions.
  commandItems: CommandSearchItem[] | undefined;
  runCommand: (id: string) => void;
} {
  const ctx = useEditorContext();
  const { selectedId, multiSelectedIds } = useSelectionOf(
    useCallback((s: Selection) => (open ? s : EMPTY_SELECTION), [open]),
  );
  const {
    isReadOnly,
    canShareDesign,
    designId,
    activeTab,
    deleteSelected,
    deleteMultiSelected,
    duplicateSelected,
    duplicateMultiSelected,
    toggleLockSelected,
    toggleLockMultiSelected,
    sendSelectedToBack,
    bringSelectedToFront,
    setRotationSelected,
    clearAnimationsSelected,
    commitElements,
    setArrowFlowSelected,
    setMarkerSelected,
    openComments,
    openNote,
    addTab,
    deleteDesign,
    setShareDialogOpen,
    setCanvasThemeTab,
    requestRenameDesign,
    requestRenameTab,
    undo,
    redo,
    canUndo,
    canRedo,
    zenMode,
    toggleZenMode,
    fitToScreen,
    autoLayoutTab,
    autoAlignTab,
    setExportOpen,
    setExportScope,
    setImportOpen,
    setSettingsOpen,
    openSettingsOn,
    canvasTool,
    setCanvasTool,
    workbenchMode,
    pagesMode,
    alignSelection,
  } = ctx;

  // Offline designs (docs/specs/006-design/offline-mode.md) have nothing on the server to share, so the
  // Share command is withheld the same way the header hides its button.
  const isOffline = useIsOfflineDesign(designId);
  // Spotlight is desktop-only, so the tool commands need the same viewport
  // answer the palette's tool dropdown uses.
  const isMobile = useIsMobileViewport();

  const isMulti = multiSelectedIds.size > 0;
  const selectionCount = isMulti ? multiSelectedIds.size : selectedId ? 1 : 0;
  // The single selection's element (null for a multi- or empty selection), so
  // boxed-only / shape-only / animated gating can read its type + fields.
  const single =
    !isMulti && selectedId ? (activeTab.elements.find((e) => e.id === selectedId) ?? null) : null;
  const singleIsBoxed = single ? isBoxed(single) : false;
  const singleIsShape = single?.type === 'shape';
  const singleRotates = single ? supportsRotation(single) : false;
  // Align and Distribute (docs/specs/008-canvas/align-and-distribute.md): one unlocked element aligns to its page.
  const singleOnPage =
    !!single && single.locked !== true && alignPageTarget(single, pagesMode?.pages ?? []) !== null;
  const align = alignChoices(selectionCount, singleOnPage);
  const marker = single?.type === 'shape' ? (single.marker ?? null) : null;
  const hasAnimation = single
    ? single.type === 'arrow'
      ? !!single.flow
      : isBoxed(single) &&
        (!!single.animation || !!(single as { textAnimation?: string }).textAnimation)
    : false;

  // Read-only gating happens inside the pure builder (docs/specs/007-editor/command-palette.md): view-only
  // visitors keep the view-safe subset, editors get the full catalogue.
  const canvasEmpty = activeTab.elements.length === 0;
  const tabHasSteps = activeTab.elements.some((el) => el.type === 'shape' && el.shape === 'step');
  const tabLocked = activeTab.locked === true;
  // One kind a tab: its first page says whether it is a wireframe tab.
  const wireframeTab = pagesMode?.pages[0]?.kind === 'wireframe';
  const flowView = useFlowView();

  // A site tab's own commands (docs/specs/007-editor/command-palette.md "On a site tab"), read from the site editor's
  // store as its toolbar and panels read it.
  const site = activeTab.site;
  const sitePageId = useSiteEditor((s) => s.pageId);
  const siteSelection = useSiteEditor((s) => s.selection);
  const siteScheme = useSiteEditor((s) => s.scheme);
  const sitePagesCollapsed = useSiteEditor((s) => s.pagesCollapsed);
  const siteBreakpoint = useSiteEditor((s) => s.breakpoint);
  const sectionActions = useSectionActions();
  const shuffle = useShuffle();
  const { focus: focusSitePage } = useSiteView();
  const selectedSection = siteSelection
    ? site?.sections.find((sec) => sec.id === siteSelection.sectionId)
    : undefined;
  const siteCtx = useMemo<SiteCommandContext | undefined>(
    () =>
      site
        ? {
            pages: site.pages,
            currentPageId: sitePageId ?? site.pages[0]?.id ?? null,
            pageSectionSelected: !!selectedSection && !isChromeSlot(selectedSection.pageId),
            darkPreview: site.theme.darkMode !== 'always' && !isMobile,
            scheme: siteScheme,
            pagesCollapsed: sitePagesCollapsed ?? false,
            phone: isMobile,
            breakpoint: siteBreakpoint,
            // As the Publish pill shows (editor-view-bars.tsx offersPublish).
            canPublish: ctx.hydrated && !!designId && !isOffline && ctx.can.level === 'edit',
          }
        : undefined,
    [
      site,
      sitePageId,
      selectedSection,
      isMobile,
      siteScheme,
      sitePagesCollapsed,
      siteBreakpoint,
      ctx.hydrated,
      designId,
      isOffline,
      ctx.can.level,
    ],
  );
  const runSite = (action: SiteCommandAction) => {
    const sectionId = siteEditorState().selection?.sectionId;
    if (typeof action === 'object') {
      if ('page' in action) {
        // As a press on the site map's row: the page shows, framed afresh.
        setSiteEditor({ pageId: action.page, selection: null });
        requestAnimationFrame(() => focusSitePage(action.page));
      } else switchFrame(action.breakpoint);
      return;
    }
    switch (action) {
      case 'pages':
        return setSiteEditor({ panel: 'pages', insertAt: null });
      case 'pages-collapse':
        return setSiteEditor({ pagesCollapsed: !pagesRail() });
      case 'add-page':
        return setSiteEditor({
          addingPage: { parentId: null },
          pagesCollapsed: isMobile ? siteEditorState().pagesCollapsed : false,
          panel: isMobile ? 'pages' : siteEditorState().panel,
        });
      case 'add-section':
        // The category bar's flyout of the selected section's kind, else Hero's, as from the keyboard
        // (command-palette.md).
        setSiteEditor({ insertAt: null });
        return requestBarFlyout(
          site ? defaultKind(site, siteEditorState().selection) : 'hero',
          true,
        );
      case 'style':
        return setSiteEditor({ panel: 'style', styleView: null, insertAt: null });
      case 'remix':
        return setSiteEditor({ panel: 'remix', insertAt: null });
      case 'shuffle':
        return shuffle();
      case 'publish':
        return openPublish();
      case 'preview-dark':
        return setSiteEditor({ scheme: siteEditorState().scheme === 'dark' ? 'light' : 'dark' });
      case 'section-up':
        return sectionId ? sectionActions.move(sectionId, -1) : undefined;
      case 'section-down':
        return sectionId ? sectionActions.move(sectionId, 1) : undefined;
      case 'section-duplicate':
        return sectionId ? sectionActions.duplicate(sectionId) : undefined;
      case 'section-delete':
        return sectionId ? sectionActions.remove(sectionId) : undefined;
    }
  };

  const cmdCtx = useMemo<CommandContext>(
    () => ({
      isReadOnly,
      canUndo,
      canRedo,
      zenMode,
      selectionCount,
      singleIsBoxed,
      singleRotates,
      canAlign: align.align,
      canDistribute: align.distribute,
      alignToPage: align.toPage,
      singleIsShape,
      hasAnimation,
      tabHasSteps,
      marker,
      canShare: canShareDesign,
      isOffline,
      workbench: workbenchMode,
      canvasTool,
      // Same emptiness test the palette's tool dropdown uses to disable the
      // content-dependent tools, so search can never offer a tool the palette
      // has greyed out.
      canvasEmpty,
      isMobile,
      tabLocked,
      wireframeTab,
      flowView,
      site: siteCtx,
    }),
    [
      isReadOnly,
      canUndo,
      canRedo,
      zenMode,
      selectionCount,
      singleIsBoxed,
      singleRotates,
      align.align,
      align.distribute,
      align.toPage,
      singleIsShape,
      hasAnimation,
      tabHasSteps,
      marker,
      canShareDesign,
      isOffline,
      workbenchMode,
      canvasTool,
      canvasEmpty,
      isMobile,
      tabLocked,
      wireframeTab,
      flowView,
      siteCtx,
    ],
  );

  // Each handler is the editor's own action for that verb, as it is at the moment a command runs.
  const handlers: CommandHandlers = {
    deleteSelection: () => (isMulti ? deleteMultiSelected() : deleteSelected()),
    duplicateSelection: () => (isMulti ? duplicateMultiSelected() : duplicateSelected()),
    toggleLockSelection: () => (isMulti ? toggleLockMultiSelected() : toggleLockSelected()),
    // Layer-order handlers already act on the whole selection (single +
    // multi), so they need no per-mode branch.
    bringToFront: bringSelectedToFront,
    sendToBack: sendSelectedToBack,
    rotate: setRotationSelected,
    align: (action) => void alignSelection(action),
    clearAnimation: () =>
      single?.type === 'arrow' ? setArrowFlowSelected(null) : clearAnimationsSelected(),
    setMarker: setMarkerSelected,
    // The step menu's own write (ChipMenuSection), one history step over the tab, with its telemetry.
    renumberSteps: () => {
      commitElements(renumberSteps);
      track('Element', 'Changed', 'RenumberSteps');
    },
    // Never on a Plan item.
    addComment: () => {
      if (selectedId) openComments(selectedId);
    },
    editNote: () => {
      if (selectedId) openNote(selectedId);
    },
    createTab: addTab,
    renameDesign: requestRenameDesign,
    // deleteDesign confirms internally and (for the current design)
    // redirects to /explorer; it needs the design's own id.
    deleteDesign: () => {
      if (designId) void deleteDesign(designId);
    },
    renameTab: requestRenameTab,
    // Replicate the telemetry the menu/header entry points fire, since the
    // setters themselves don't track.
    openTheme: () => {
      setCanvasThemeTab('theme');
      track('UI', 'Opened', 'ThemePicker');
    },
    openCanvasOptions: () => {
      setCanvasThemeTab('canvas');
      track('UI', 'Opened', 'CanvasStyle');
    },
    openShare: () => {
      setShareDialogOpen(true);
      track('UI', 'Opened', 'Share');
    },
    // No focusId: search is "show me everyone", not "show me this person",
    // which is what the presence-stack entry point passes. The opener tracks
    // its own UI·Opened·Collaborators, so this adds none.
    openCollaborators: () => ctx.openCollaborators(null),
    // The remaining handlers track internally (undo/redo, zen, fit,
    // auto layout/align) or have untracked entry points everywhere
    // (export / import / templates), so no extra telemetry here.
    undo,
    redo,
    toggleZen: toggleZenMode,
    // The store tracks the flip itself (UI · Toggled · FlowViewOn / FlowViewOff).
    toggleFlowView,
    fitToScreen,
    autoLayout: autoLayoutTab,
    autoAlign: autoAlignTab,
    openExport: () => {
      setExportScope('tab');
      setExportOpen(true);
    },
    openImport: () => setImportOpen(true),
    openSettings: () => {
      setSettingsOpen(true);
      track('UI', 'Opened', 'Settings');
    },
    openShortcuts: () => {
      openSettingsOn('keyboard');
      track('UI', 'Opened', 'Shortcuts');
    },
    // The context's setter, not the raw one: it carries the pressed-state
    // and telemetry the dropdown's onChange relies on.
    setTool: (tool) => setCanvasTool(tool as CanvasTool),
    site: runSite,
  };

  // The searchable catalogue changes only with the gating inputs.
  const commandItems = useMemo(() => {
    const commands = buildEditorCommands(cmdCtx, INERT_HANDLERS).map(({ id, name, keywords }) => ({
      id,
      name,
      keywords,
    }));
    return commands.length ? commands : undefined;
  }, [cmdCtx]);

  // Running one builds the commands from the context and handlers as they are now.
  const liveCtx = useLatest(cmdCtx);
  const liveHandlers = useLatest(handlers);
  const runCommand = useCallback(
    (id: string) => {
      buildEditorCommands(liveCtx.current, liveHandlers.current)
        .find((c) => c.id === id)
        ?.run();
    },
    [liveCtx, liveHandlers],
  );

  return { commandItems, runCommand };
}
