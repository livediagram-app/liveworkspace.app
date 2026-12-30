'use client';

import { useAppearance } from '@/hooks/ui/useAppearance';
import { useIsLandscapePhone } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { openSearchWithPrefetch } from '@liveworkspace/workbench/lib/open-search';
import { useEditorContext } from '@/app/site/[id]/EditorContext';
import { Canvas } from '@/components/canvas/Canvas';
import { useWorkbenchSession } from '@/components/providers/workbench-session-context';
import { openSiteThread } from '@/components/site/comments/site-thread-route';
import { siteEditorState } from '@/components/site/site-editor-store';
import { useSiteView } from '@/components/site/site-view';
import { track } from '@/lib/telemetry';
import type { ThemeId } from '@/lib/themes';
import { resolveViewBackdrop } from '@/lib/view-backdrop';

// The Canvas's wiring, read straight from EditorContext (the same host pattern as EditorModals), so EditorView just
// renders <EditorCanvasHost />.
export function EditorCanvasHost() {
  const { fit: fitSite } = useSiteView();
  const {
    activeTab,
    activeTabLoadState,
    activeTabLocked,
    actionRows,
    broadcastCursor,
    can,
    cancelIdentity,
    canRedo,
    canShareSite,
    canUndo,
    canvasMainRef,
    canvasTool,
    commentRows,
    completeAction,
    confirmIdentity,
    accountDisplayName,
    accountUserId,
    embedMode,
    fitToScreen,
    followMe,
    hydrated,
    identityOnlyScreenOpen,
    identityTrayOpen,
    isOwner,
    isPinchingRef,
    isReadOnly,
    livePresence,
    loadAllTabs,
    nameSite,
    newSite,
    openActionPopover,
    openComments,
    participating,
    redo,
    remoteCursorRows,
    renameSiteNonce,
    reopenAction,
    retryActiveTabLoad,
    selfParticipant,
    sessionShareCode,
    setExportOpen,
    setMultiSelectedIds,
    setSearchOpen,
    setSelectedId,
    setSettingsOpen,
    setShareDialogOpen,
    setViewportOffset,
    setViewportZoom,
    siteId,
    siteName,
    toggleZenMode,
    undo,
    userPreferences,
    workbenchMode,
    zenMode,
  } = useEditorContext();
  const landscapePhone = useIsLandscapePhone();
  // A workspace frame's hooks: its Back, at the canvas's top left (WB59).
  const workbenchFrame = useWorkbenchSession()?.frame ?? null;
  // The canvas paints the backdrop the VIEWER resolves, not the one the tab stores: a tab on the Default theme follows
  // this browser's appearance (docs/specs/007-editor/live-app.md), so this subscribes to it.
  const { appearance } = useAppearance();
  const backdrop = resolveViewBackdrop(activeTab, appearance);

  return (
    <Canvas
      // The Explorer: the open item and its menu.
      currentSiteId={siteId}
      currentShareCode={sessionShareCode}
      onRenameCurrentSite={nameSite}
      renameCurrentNonce={renameSiteNonce}
      onNewSite={newSite}
      explorerMenuActions={{
        // The header's Share gate: the owner, or a joined member of the site's team
        // (docs/specs/013-workspace/folders.md, docs/specs/013-workspace/team-shared-sites.md).
        onShare:
          canShareSite && hydrated
            ? () => {
                setShareDialogOpen(true);
                track('UI', 'Opened', 'Share');
              }
            : undefined,
        onExport: () => setExportOpen(true),
        onSearch: () => openSearchWithPrefetch(setSearchOpen, loadAllTabs),
        onOpenSettings: () => {
          setSettingsOpen(true);
          track('UI', 'Opened', 'Settings');
        },
      }}
      onDeselect={() => {
        setSelectedId(null);
        setMultiSelectedIds(new Set());
      }}
      // The Collaborate panel (docs/specs/012-collaboration/assigned-actions.md §5).
      commentRows={commentRows}
      onOpenCommentsForElement={(id) => {
        // A site section's thread opens on its section, which the site selects (section-comments.md).
        if (openSiteThread(id)) return;
        setSelectedId(id);
        openComments(id);
      }}
      actionRows={actionRows}
      onOpenActionForElement={(id) => {
        setSelectedId(id);
        openActionPopover(id);
      }}
      onToggleActionDone={
        isReadOnly
          ? undefined
          : (id, done, actionId) =>
              done ? completeAction(id, actionId) : reopenAction(id, actionId)
      }
      canUndo={canUndo && !activeTabLocked}
      canRedo={canRedo && !activeTabLocked}
      onUndo={undo}
      onRedo={redo}
      activeTabId={activeTab.id}
      readOnly={isReadOnly}
      participantPalette={participating && can.addContent}
      siteName={siteName}
      tabBackgroundPattern={backdrop.backgroundPattern ?? 'grid'}
      tabBackgroundColor={backdrop.backgroundColor}
      tabBackgroundOpacity={backdrop.backgroundOpacity ?? 1}
      tabBackgroundPatternScale={activeTab.backgroundPatternScale ?? 1}
      tabBackgroundAnimationSpeed={activeTab.backgroundAnimationSpeed ?? 1}
      tabPatternColor={backdrop.patternColor}
      tabThemeId={(activeTab.theme as ThemeId | undefined) ?? 'brand'}
      mainRef={canvasMainRef}
      isPinchingRef={isPinchingRef}
      setViewportZoom={setViewportZoom}
      setViewportOffset={setViewportOffset}
      onFitToScreen={() => {
        // A site frames its current page's row (site-editor.md "The canvas").
        if (activeTab.site) fitSite(siteEditorState().pageId);
        else fitToScreen();
        track('Canvas', 'Zoomed', 'Fit');
      }}
      remoteCursors={remoteCursorRows}
      onCanvasPointerMove={(x, y) => broadcastCursor(x !== null && y !== null ? { x, y } : null)}
      canvasTool={canvasTool}
      // Follow-me (docs/specs/012-collaboration/follow-me-viewport.md): resolved to a NAME here, where presence lives,
      // so the pill doesn't have to look one up.
      followingName={
        followMe.followingId
          ? (livePresence.find((p) => p.id === followMe.followingId)?.name ?? 'someone')
          : null
      }
      onStopFollowing={followMe.stopFollowing}
      settings={userPreferences}
      // A visitor's name is defaulted (liveworkspace/docs/specs/011-workbench/first-edit.md): the tray offers the change
      // to everyone, view-role visitors included, and its Change Name opens the card. Both write only their own
      // participant row, so there's no 403.
      showIdentityPrompt={identityOnlyScreenOpen}
      showIdentityTray={identityTrayOpen}
      // A signed-in visitor's name is their account's. The owner never sees the prompt, and a guest keeps the
      // editable field.
      identityLockedName={!isOwner && accountUserId ? accountDisplayName : null}
      selfParticipant={selfParticipant}
      onConfirmIdentity={confirmIdentity}
      onCancelIdentity={cancelIdentity}
      // Lazy per-tab load (docs/specs/006-site/per-tab-storage.md), derived once in useEditorState, which gates
      // editsBlocked on it too.
      tabLoadState={activeTabLoadState}
      onRetryTabLoad={retryActiveTabLoad}
      // Embeds (docs/specs/013-workspace/embeds.md) ride the zen chrome-hide gates. The zen TOGGLE is withheld, so the
      // zoom dock doesn't offer an exit from a mode the embed can't leave.
      zenMode={zenMode || embedMode}
      onToggleZen={embedMode ? undefined : toggleZenMode}
      // A phone held sideways has no Explorer at all (docs/specs/007-editor/live-app.md "A phone
      // held sideways"): too short for it, and no way to bring it back; turn the phone upright.
      explorerHidden={workbenchMode || landscapePhone}
      workbenchBack={workbenchFrame}
    />
  );
}
