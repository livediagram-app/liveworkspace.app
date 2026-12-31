'use client';
import { SendToPlanHost } from '@liveworkspace/workbench/components/send-to-plan/SendToPlanHost';
import { canCall, ItemCallHost } from '@liveworkspace/workbench/components/item-call/ItemCallHost';
import { canSendToPlan } from '@liveworkspace/workbench/components/send-to-plan/send-to-plan-entry';

import { useAiSourceScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import dynamic from 'next/dynamic';
import { NewVersionPrompt } from '@/components/chrome/NewVersionPrompt';
import { registerUnsavedWork } from '@liveworkspace/workbench/lib/unsaved-work';
import { useRegionCycle } from '@liveworkspace/workbench/hooks/ui/useRegionCycle';
import { useEffect } from 'react';
import { canvasSurface } from '@livesites/design';
import { resolveViewBackdrop } from '@/lib/view-backdrop';
import { CanvasSurfaceProvider } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import { RemoveBackgroundBar } from '@liveworkspace/workbench/components/canvas/RemoveBackgroundBar';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { ViewportStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { EditorCanvasHost } from '@/components/canvas/EditorCanvasHost';
import { ConnectedTabHost } from '@/components/connect/ConnectedTabHost';
import { useCommunityEnabled } from '@liveworkspace/community-ui';
import { API_BASE, getSessionSharePassword } from '@/lib/api-client';
import { useAutoCopyParam } from '@liveworkspace/workbench/hooks/canvas/useAutoCopyParam';
import { useCommunityState } from '@/lib/community-state-store';
import { siteIsPublic } from '@/lib/community-public';
import { EmbedChrome } from '@/components/chrome/EmbedChrome';
import { WorkbenchReconnectLine } from '@/components/chrome/WorkbenchChrome';

import { LandscapeBarsHandle } from '@/components/chrome/LandscapeBars';
import { useLandscapeBars } from '@/hooks/ui/useLandscapeBars';
import { SplitViewFrame } from '@/components/split/SplitViewFrame';
import { EditorModals } from '@/components/dialogs/EditorModals';
import { EditorTabDialogs } from '@/components/dialogs/EditorTabDialogs';
import { CollaboratorsHost } from '@/components/dialogs/CollaboratorsHost';
import { EditorAnchoredPopovers } from '@/components/panels/EditorAnchoredPopovers';
import { loadEditorSearchPanel } from '@/lib/editor-deferred-code';
import { useSignInToast } from '@liveworkspace/workbench/hooks/ui/useSignInToast';
import { useIsOfflineSite } from '@/hooks/persistence/useIsOfflineSite';
import { useOfflineConversions } from '@/hooks/persistence/useOfflineConversion';
import { useVisibilityActions } from '@liveworkspace/workbench/components/chrome/useVisibilityActions';
import { useEditorAccent } from '@/hooks/ui/useEditorAccent';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { useEditorContext } from './EditorContext';
import { editorViewFooter, editorViewHeader } from './editor-view-bars';
import {
  useEditorWalkthroughs,
  WalkthroughsLayer,
  WalkthroughsTools,
} from '@liveworkspace/walkthrough';
import { useSelectTab } from './useSelectTab';
import { UiScaleProvider } from '@liveworkspace/workbench/components/providers/ui-scale';
import { DockNamesProvider } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { usePublishPinnedTools } from '@liveworkspace/workbench/components/chrome/pinned-tools-host';
import { readUserPreferences, writeUserPreferences } from '@/lib/user-preferences';
import { useEditorUiScales } from '@liveworkspace/workbench/hooks/ui/useEditorUiScales';
// Each major area fails on its own and reports which one it was (docs/specs/017-telemetry/telemetry.md).
import { AreaErrorBoundary } from '@/components/primitives/AreaErrorBoundary';
import { SitePanels } from '@/components/site/SitePanels';
import { SnapshotsDoorProvider, useEditorSnapshotsDoor } from '@liveworkspace/snapshots/ui';
import { SiteAutomationsHost } from '@/components/automations/SiteAutomationsHost';
import { useSiteAutomations } from '@/components/automations/use-site-automations';
import {
  ApprovalBanner,
  ApprovalDoorProvider,
  useEditorApprovalDoor,
} from '@liveworkspace/explorer/approvals';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { apiTeamMembers } from '@/lib/api/team-people';
import {
  API_BASE as ITEM_API_BASE,
  apiFetch as itemApiFetch,
  apiHeaders as itemApiHeaders,
} from '@/lib/api/core';
import { UNTITLED_SITE_NAME } from '@livesites/templates';

// Loaded when first drawn (docs/specs/016-platform/web-performance.md): search while it is open. Its code is
// fetched once the editor is idle (EDITOR_SURFACE_CODE), so opening it does not wait.
const EditorSearchPanel = dynamic(loadEditorSearchPanel, { ssr: false });

// Only a Community link's view draws it, so it stays off every other open's first load.
const CommunityBar = dynamic(
  () => import('@/components/chrome/CommunityBar').then((m) => m.CommunityBar),
  { ssr: false },
);

// Nothing asks for the bars from elsewhere: there is no tab to rename.
const NO_REVEAL_KEYS: readonly string[] = [];

// The editor's full view (header + canvas + tab bar + all dialogs),
// lifted out of editor-page.tsx. Every value/handler it needs is read
// from EditorContext (provided by the page), so the page no longer
// threads ~150 props through this JSX. The JSX is verbatim; only its
// scope changed from the page's locals to the destructured context.
export function EditorView() {
  const ctx = useEditorContext();
  // Offline Mode (docs/specs/006-site/offline-mode.md): a site saved only in this browser. Drives the
  // "Offline" header badge and hides server-only actions (Share).
  const isOffline = useIsOfflineSite(ctx.siteId);
  // Snapshots (docs/specs/013-workspace/snapshots.md): the footer's button and dialog, for an Editor of the whole item.
  const snapshotsDoor = useEditorSnapshotsDoor({
    hydrated: ctx.hydrated,
    isOffline,
    embedMode: ctx.embedMode,
    workbench: ctx.workbench,
    isStructureReadOnly: ctx.isStructureReadOnly,
    level: ctx.can.level,
    itemId: ctx.siteId,
    selfId: ctx.selfParticipant?.id ?? null,
    shareCode: ctx.sessionShareCode,
    apiBase: ITEM_API_BASE,
    collection: 'sites',
    noun: 'site',
    apiFetch: itemApiFetch,
    apiHeaders: itemApiHeaders,
  });
  // Approvals (docs/specs/013-workspace/approvals.md): the header's badge, the approver's banner and the Share dialog's
  // Approval tab, for a signed-in account; asking and cancelling for an Editor of the whole site.
  const approvalDoor = useEditorApprovalDoor({
    hydrated: ctx.hydrated,
    isOffline,
    embedMode: ctx.embedMode,
    workbench: ctx.workbench,
    accountId: ctx.accountUserId ?? null,
    itemId: ctx.siteId,
    teamId: ctx.siteTeamId ?? null,
    level: ctx.can.level,
    isStructureReadOnly: ctx.isStructureReadOnly,
    shareCode: ctx.sessionShareCode,
    client: indexClient,
    noun: 'site',
    teamMembers: apiTeamMembers,
    snapshots: snapshotsDoor?.api ?? null,
    setShareOpen: ctx.setShareDialogOpen,
  });
  // A full page load the app starts itself (a stale build, a chunk recovery) waits for these edits
  // to be saved (docs/specs/016-platform/stale-builds.md).
  const { hasUnsavedChanges } = ctx;
  useEffect(() => registerUnsavedWork(hasUnsavedChanges), [hasUnsavedChanges]);
  // F6 moves between the header, palette, canvas, controls and tab bar (canvas-accessibility.md).
  useRegionCycle();
  // Which team the item is in, for every AI feature's source line (ai-keys.md "The source line").
  useAiSourceScope({
    itemId: ctx.siteId ?? null,
    teamId: ctx.siteTeamId ?? null,
    own: !!ctx.isOwner && !isOffline,
    accountId: ctx.accountUserId ?? null,
  });
  const {
    activeId,
    activeTab,
    embedMode,
    // The app's surroundings, and the workbench session (docs/specs/013-workspace/blueprints/
    // workbench-embeds.md, Surface table).
    appChrome,
    workbench,
    accountUserId,
    copying,
    siteId,
    hydrated,
    canShareSite,
    makeCopy,
    sessionShareCode,
    tabs,
    zenMode,
    userPreferences,
    sessionCommunity,
  } = ctx;
  // `?copy=1` from the Community's Make a Copy (docs/specs/025-community/community.md "Viewing a post's design").
  useAutoCopyParam({
    hydrated,
    sessionShareCode,
    // The author's own post copies nothing: their bar offers Edit Your Site instead.
    community: sessionCommunity !== null && !sessionCommunity.ownSiteId,
    makeCopy,
  });
  // The Share button's Public colour follows the site's Community post (docs/specs/025-community/community.md
  // "Publishing"); the Community's switch is asked only while there is a listed post, and never in an embed.
  const communityState = useCommunityState(siteId);
  const communityOn = useCommunityEnabled(API_BASE, communityState === 'listed' && appChrome);
  const headerCommunity = siteIsPublic({
    communityOn,
    ownPostState: communityState,
    communitySession: sessionCommunity !== null,
  });
  // UI scale (docs/specs/007-editor/ui-scale.md): desktop only, and a dragged Settings slider's patch wins.
  const { uiScales, isMobileViewport } = useEditorUiScales(userPreferences);
  // The tools pinned to the bottom-right bar (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Pinning a
  // tool"): Tools and the cluster read them.
  usePublishPinnedTools({
    pins: userPreferences?.pinnedTools,
    read: readUserPreferences,
    write: writeUserPreferences,
    ownerId: ctx.selfParticipant?.id,
  });

  const selectTab = useSelectTab();
  // Automations (docs/specs/013-workspace/automations.md): the footer's Tools row and the screen, for an Editor of the
  // whole site; the gate for one who must sign in or sync first.
  const automations = useSiteAutomations(ctx, isOffline, selectTab);
  // Retarget the brand-* accent (buttons, rings, focus) to the active tab's
  // theme so the editor chrome matches the site (docs/specs/011-theme/canvas-and-theme-dialog.md).
  useEditorAccent(activeTab.theme);
  // The viewer's own light / dark chrome (docs/specs/007-editor/live-app.md). Read here because the
  // Default theme resolves through it: see the canvas surface below.
  const { appearance } = useAppearance();
  // The guest sign-in toast (docs/specs/014-identity/sign-in-encouragement.md), delayed into the session. Its dismiss
  // key is the banner's it replaced, so whoever closed that stays rid of it.
  useSignInToast({
    dismissKey: 'livesites:signin-banner-dismissed:v1',
    accountUserId,
    appChrome,
    hidden: zenMode,
  });
  const backdrop = resolveViewBackdrop(activeTab, appearance);

  // A phone held sideways folds the header and the tab bar (docs/specs/007-editor/live-app.md "A phone
  // held sideways").
  const landscapeBars = useLandscapeBars(NO_REVEAL_KEYS);

  // The site header and the tab bar (editor-view-bars.tsx). Side by side (docs/specs/007-editor/split-view.md)
  // lays them across both panes.
  // Walkthroughs (docs/specs/012-collaboration/walkthroughs.md): their row in the footer's Tools and the layer over the canvas.
  const walkthroughs = useEditorWalkthroughs({
    itemId: ctx.siteId,
    hydrated: ctx.hydrated,
    embedMode: ctx.embedMode,
    workbench: ctx.workbench,
    offline: isOffline,
    phone: isMobileViewport,
    tabScope: ctx.sessionTabScope,
    apiBase: ITEM_API_BASE,
    apiFetch: itemApiFetch,
    apiHeaders: itemApiHeaders,
    self: ctx.selfParticipant,
    shareCode: ctx.sessionShareCode,
    viewport: ctx.viewport,
    tabs: ctx.tabs,
    activeTab: ctx.activeId,
    selectTab,
    selectionStore: ctx.selectionStore,
  });
  // The Share legend's Offline stop takes the site offline, after Take Offline's confirm, for the person whose
  // Explorer menu would offer it: one who may share it (owner or joined team member), not through a link or the
  // Community, and not already offline (hooks/persistence/useOfflineItemMenu.tsx).
  const offlineOwnerId =
    ctx.selfParticipant?.id === 'self' ? null : (ctx.selfParticipant?.id ?? null);
  const { takeOffline, syncToCloud } = useOfflineConversions(offlineOwnerId);
  const onTakeOffline =
    canShareSite && !isOffline && !sessionShareCode && !sessionCommunity && offlineOwnerId && siteId
      ? () => void takeOffline({ id: siteId, name: ctx.siteName?.trim() || UNTITLED_SITE_NAME })
      : undefined;
  // Its other stops (useVisibilityActions), for the same person: Private syncs an offline site, Team opens the
  // Explorer panel's Change Folder on it, Everyone opens Share on the Community tab (Passes where the Community is off).
  const visibilityActions = useVisibilityActions({
    manage: Boolean(
      canShareSite && !sessionShareCode && !sessionCommunity && offlineOwnerId && siteId,
    ),
    offline: isOffline,
    team: !!ctx.siteTeamId,
    community: !!headerCommunity,
    sync: siteId
      ? () => void syncToCloud({ id: siteId, name: ctx.siteName?.trim() || UNTITLED_SITE_NAME })
      : undefined,
    openShare: () => ctx.setShareDialogOpen(true),
    openCommunity: () => ctx.openShareOn('app'),
  });
  const header = editorViewHeader(ctx, {
    isOffline,
    headerCommunity,
    onTakeOffline,
    visibilityActions,
  });
  const footer = editorViewFooter(ctx, {
    isOffline,
    selectTab,
    landscapeShown: landscapeBars.shown,
  });

  // The bars handle, at the canvas's top-right corner: only on a phone held sideways (CSS), and only
  // where there are bars to fold (not in zen, an embed or the workbench frame).
  const landscapeBarsHandle =
    header && footer ? (
      <LandscapeBarsHandle shown={landscapeBars.shown} onToggle={landscapeBars.toggle} />
    ) : null;

  return (
    // Which paper the canvas is, for whatever is drawn over it (docs/specs/007-editor/live-app.md). Read HERE, above both the canvas and the element
    // menus, so a swatch in a menu can't disagree with the shape it describes.
    // Subscribing to the appearance is what re-renders this on a mode switch:
    // a Default tab's paper is the viewer's, not the tab's.
    <SiteAutomationsHost {...automations}>
      <SnapshotsDoorProvider door={snapshotsDoor}>
        <ApprovalDoorProvider door={approvalDoor}>
          <SelectionStoreProvider store={ctx.selectionStore}>
            {/* Send to Plan (liveworkspace/docs/specs/004-index/send-to-plan.md): the chips' sends and the picker. */}
            <SendToPlanHost
              app="livesites"
              itemId={ctx.authLoaded && hydrated ? siteId : null}
              tabId={activeId}
              title={ctx.siteName?.trim() || UNTITLED_SITE_NAME}
              share={
                sessionShareCode
                  ? { code: sessionShareCode, password: getSessionSharePassword() }
                  : null
              }
              // Send To (liveworkspace/docs/specs/004-index/send-to.md): its dialog, for every session with the app's
              // chrome; signed out or offline, its tiles say why.
              sendTo={
                appChrome && sessionCommunity === null
                  ? { signedIn: !!accountUserId, offline: isOffline }
                  : null
              }
              enabled={canSendToPlan({
                signedIn: !!accountUserId,
                offline: isOffline,
                embed: !appChrome,
                community: sessionCommunity !== null,
              })}
            />
            {/* Start a Call Here (liveworkspace/docs/specs/004-index/item-calls.md): the Call button's item, and
                  Meetings in Tools. */}
            <ItemCallHost
              app="livesites"
              itemId={ctx.authLoaded && hydrated ? siteId : null}
              title={ctx.siteName?.trim() || UNTITLED_SITE_NAME}
              share={
                sessionShareCode
                  ? { code: sessionShareCode, password: getSessionSharePassword() }
                  : null
              }
              signedIn={!!accountUserId}
              enabled={canCall({
                offline: isOffline,
                embed: !appChrome,
                community: sessionCommunity !== null,
              })}
            />
            <ViewportStoreProvider store={ctx.viewport}>
              <CanvasSurfaceProvider surface={canvasSurface(backdrop.backgroundColor)}>
                <UiScaleProvider value={uiScales}>
                  <DockNamesProvider value={userPreferences?.dockButtonNames !== false}>
                    {/* Side by side tabs (docs/specs/007-editor/split-view.md): the editor, and another
                        tab of the site live beside it when one has been dragged to the right. */}
                    <SplitViewFrame
                      // The Community bar leads the header, so the whole header layer starts below it and it spans both panes
                      // side by side (liveworkspace/docs/specs/022-interface-design/blueprints/action-parity.md "Where it sits").
                      header={
                        sessionCommunity && appChrome && hydrated ? (
                          <>
                            <CommunityBar
                              community={sessionCommunity}
                              onMakeCopy={() => void makeCopy()}
                              copying={copying}
                            />
                            {header}
                          </>
                        ) : (
                          header
                        )
                      }
                      footer={footer}
                    >
                      {(headerInColumn, footerInColumn) => (
                        <div className="flex h-dvh flex-col">
                          {/* The approver's banner above the corner card's zero-height layer, so the card floats below it and
                                    never over its buttons (approvals.md "Where it sits"). */}
                          <ApprovalBanner />
                          {headerInColumn}
                          <AreaErrorBoundary area="TabDialogs">
                            <EditorTabDialogs />
                          </AreaErrorBoundary>
                          <AreaErrorBoundary area="Collaborators">
                            <CollaboratorsHost />
                          </AreaErrorBoundary>
                          {/* At the canvas's top edge, under the header and any Community bar. */}
                          {landscapeBarsHandle}
                          <AreaErrorBoundary
                            area="Canvas"
                            fallback="panel"
                            fallbackClassName="flex-1"
                          >
                            {/* A connected tab's page stands in the canvas's place (connected-tabs.md), once a
                                      visitor's name prompt (drawn by the canvas host) is answered. */}
                            {ctx.activeTabConnected && !ctx.identityOnlyScreenOpen ? (
                              <ConnectedTabHost />
                            ) : (
                              <EditorCanvasHost />
                            )}
                          </AreaErrorBoundary>
                          {embedMode ? (
                            // Embed chrome (docs/specs/013-workspace/embeds.md): the link-out badge + a minimal tab
                            // switcher replace the full TabBar. Same selection clears as
                            // the TabBar's onSelect so element state never leaks across a
                            // tab switch.
                            <EmbedChrome
                              tabs={tabs}
                              activeId={activeId}
                              shareCode={sessionShareCode}
                              onSelectTab={selectTab}
                            />
                          ) : null}
                          {workbench ? (
                            // The workbench's Reconnect line; its Open in livesites sits in the tab bar.
                            <WorkbenchReconnectLine
                              workbenchName={workbench.workbenchName}
                              ended={workbench.ended}
                            />
                          ) : null}
                          {footerInColumn}
                          {ctx.searchOpen ? (
                            <AreaErrorBoundary area="Search">
                              <EditorSearchPanel />
                            </AreaErrorBoundary>
                          ) : null}
                          <AreaErrorBoundary area="Modals">
                            <EditorModals />
                          </AreaErrorBoundary>
                          <AreaErrorBoundary area="Popovers">
                            <EditorAnchoredPopovers />
                          </AreaErrorBoundary>
                          {/* Remove Background's bar over a site's picture (components/site/design). */}
                          <RemoveBackgroundBar />

                          {/* A site tab's panels, or Start a Site on a tab with none
                                    (docs/specs/004-interface-design/site-editor.md); the fork's start panels stand down
                                    for it. */}
                          <AreaErrorBoundary area="Site">
                            <SitePanels />
                          </AreaErrorBoundary>

                          {/* An editor older than the server's design format offers a reload, once its edits
              are saved (docs/specs/016-platform/new-version-prompt.md). */}
                          <NewVersionPrompt hasUnsavedChanges={ctx.hasUnsavedChanges} />
                        </div>
                      )}
                    </SplitViewFrame>
                  </DockNamesProvider>
                </UiScaleProvider>
              </CanvasSurfaceProvider>
              <WalkthroughsLayer walkthroughs={walkthroughs} />
              <WalkthroughsTools walkthroughs={walkthroughs} />
            </ViewportStoreProvider>
          </SelectionStoreProvider>
        </ApprovalDoorProvider>
      </SnapshotsDoorProvider>
    </SiteAutomationsHost>
  );
}
