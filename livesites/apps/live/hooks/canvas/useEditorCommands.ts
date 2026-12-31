// Binds the contextual command catalogue (lib/editor-commands.ts) to the live
// editor so the SearchPanel can surface a keyboard-first action palette (docs/specs/008-canvas/canvas-and-palette.md
// "Search panel"). Reads the editor's existing action
// handlers off EditorContext, returns the searchable `commandItems` the
// panel matches against plus a `runCommand` dispatcher.
//
// Each handler delegates to the SAME editor action the toolbar / header uses (so behaviour + telemetry can't drift); view-only sessions
// get the view-safe subset only (zen / fit / export, docs/specs/007-editor/command-palette.md), with every
// mutating command withheld inside the pure builder.

import { useCallback, useMemo } from 'react';
import { useEditorContext } from '@/app/site/[id]/EditorContext';
import { useIsOfflineSite } from '@/hooks/persistence/useIsOfflineSite';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import {
  buildEditorCommands,
  type CommandContext,
  type CommandHandlers,
} from '@/lib/editor-commands';
import type { CommandSearchItem } from '@/lib/search';
import { track } from '@/lib/telemetry';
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
import { publishAccess } from '@/lib/publish-access';

// What the catalogue is built with: which commands exist, and their words, depend on the context
// alone, never on the handlers, so the searchable list needs none.
const noop = () => {};
const INERT_HANDLERS: CommandHandlers = {
  renameSite: noop,
  deleteSite: noop,
  openShare: noop,
  openCollaborators: noop,
  undo: noop,
  redo: noop,
  toggleZen: noop,
  fitToScreen: noop,
  openExport: noop,
  openSettings: noop,
  openShortcuts: noop,
  site: noop,
};

export function useEditorCommands(): {
  // Undefined (not []) when there are no commands, so the SearchPanel can omit
  // the prop the same way it omits palette items for read-only sessions.
  commandItems: CommandSearchItem[] | undefined;
  runCommand: (id: string) => void;
} {
  const ctx = useEditorContext();
  const {
    isReadOnly,
    canShareSite,
    siteId,
    activeTab,
    deleteSite,
    setShareDialogOpen,
    requestRenameSite,
    undo,
    redo,
    canUndo,
    canRedo,
    zenMode,
    toggleZenMode,
    fitToScreen,
    setExportOpen,
    setSettingsOpen,
    openSettingsOn,
    workbenchMode,
  } = ctx;

  // Offline sites (docs/specs/006-site/offline-mode.md) have nothing on the server to share, so the
  // Share command is withheld the same way the header hides its button.
  const isOffline = useIsOfflineSite(siteId);
  const isMobile = useIsMobileViewport();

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
            // As the corner card's button shows: the one rule.
            publish: publishAccess({
              hydrated: ctx.hydrated,
              siteId,
              isOffline,
              level: ctx.can.level,
              tabScope: ctx.sessionTabScope,
            }),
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
      siteId,
      isOffline,
      ctx.can.level,
      ctx.sessionTabScope,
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
      canShare: canShareSite,
      isOffline,
      workbench: workbenchMode,
      site: siteCtx,
    }),
    [isReadOnly, canUndo, canRedo, zenMode, canShareSite, isOffline, workbenchMode, siteCtx],
  );

  // Each handler is the editor's own action for that verb, as it is at the moment a command runs.
  const handlers: CommandHandlers = {
    renameSite: requestRenameSite,
    // deleteSite confirms internally and (for the current site)
    // redirects to /explorer; it needs the site's own id.
    deleteSite: () => {
      if (siteId) void deleteSite(siteId);
    },
    // Replicate the telemetry the menu/header entry points fire, since the
    // setters themselves don't track.
    openShare: () => {
      setShareDialogOpen(true);
      track('UI', 'Opened', 'Share');
    },
    // No focusId: search is "show me everyone", not "show me this person",
    // which is what the presence-stack entry point passes. The opener tracks
    // its own UI·Opened·Collaborators, so this adds none.
    openCollaborators: () => ctx.openCollaborators(null),
    // Undo, redo, zen and fit track themselves, and Export is untracked everywhere, so no extra telemetry here.
    undo,
    redo,
    toggleZen: toggleZenMode,
    fitToScreen,
    openExport: () => setExportOpen(true),
    openSettings: () => {
      setSettingsOpen(true);
      track('UI', 'Opened', 'Settings');
    },
    openShortcuts: () => {
      openSettingsOn('keyboard');
      track('UI', 'Opened', 'Shortcuts');
    },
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
