'use client';

// The editor view's bars: the Share card at the top right, and no footer (livesites has no tab bar). Built here and
// handed to SplitViewFrame by EditorView. Plain functions over the editor context, not components, so the view's tree
// is what it always was; each is null where its bar is hidden.

import type { VisibilityActions } from '@liveworkspace/workbench/components/chrome/useVisibilityActions';
import type { ReactNode } from 'react';
import { offersPrototype, PrototypeHeaderButton } from '@/components/chrome/PrototypeHeaderButton';
import { track } from '@/lib/telemetry';
import { SiteCornerActions } from '@/components/site/chrome/SiteCornerActions';
import { ApprovalBadge } from '@liveworkspace/explorer/approvals';
import { AreaErrorBoundary } from '@/components/primitives/AreaErrorBoundary';
import type { useEditorContext } from './EditorContext';
import type { useSelectTab } from './useSelectTab';
import { ItemCallButton } from '@liveworkspace/workbench/components/item-call/ItemCallButton';
// Publish (docs/specs/040-publishing/blueprints/publish-panel.md "Wiring"): the pill and the sheet (its line is at the
// Pages sidebar's foot).
import { GatedPublishPill, PublishPill } from '@/components/publish/PublishPill';
import { PublishHost } from '@/components/publish/PublishHost';
// Preview (docs/specs/004-interface-design/site-editor.md "Preview"): directly left of Publish, wherever Publish is.
import { PreviewButton } from '@/components/site/preview/PreviewButton';

type EditorContextValue = ReturnType<typeof useEditorContext>;

// The site header. Zen / focus mode (docs/specs/007-editor/zen-mode.md) hides it entirely so the
// canvas gets the full height; embeds (docs/specs/013-workspace/embeds.md) never show it. Side by
// side (docs/specs/007-editor/split-view.md) lays it across both panes.
export function editorViewHeader(
  ctx: EditorContextValue,
  view: {
    isOffline: boolean;
    headerCommunity: boolean;
    onTakeOffline: (() => void) | undefined;
    visibilityActions: VisibilityActions | undefined;
  },
): ReactNode {
  const {
    appChrome,
    copying,
    siteId,
    siteShareable,
    siteTeamId,
    hydrated,
    canShareSite,
    makeCopy,
    openSettingsOn,
    setShareDialogOpen,
    zenMode,
    sessionCommunity,
    activeTab,
    can,
  } = ctx;
  // Prototype (docs/specs/007-editor/wireframe-pages.md "Prototype mode"): on a wireframe tab, for every role.
  const prototype = offersPrototype(can, activeTab) ? <PrototypeHeaderButton /> : undefined;
  // Publish (docs/specs/040-publishing/publishing.md "The Publish panel"): an Editor's, on a site saved to the cloud.
  const publishing = offersPublish(ctx, view.isOffline);
  // An Offline site's Editor still finds Publish in its place: it opens the gate that syncs (or signs in) first.
  const gatedPublish = !publishing && offersGatedPublish(ctx, view.isOffline);
  const lead =
    prototype || publishing || gatedPublish ? (
      <>
        {prototype}
        {publishing || gatedPublish ? <PreviewButton /> : null}
        {publishing ? <PublishPill /> : gatedPublish ? <GatedPublishPill /> : null}
      </>
    ) : undefined;
  // Experiment: no header bar. The name and its visibility badge are gone; Prototype, Copy, Share and the account float in a
  // card at the top right.
  return zenMode || !appChrome ? null : (
    <AreaErrorBoundary area="Header" fallback="panel">
      <SiteCornerActions
        approval={<ApprovalBadge corner />}
        call={<ItemCallButton />}
        leadAction={lead}
        itemName={ctx.siteName}
        showShare={canShareSite && hydrated}
        shareable={siteShareable}
        // The Share button's colour reads the site's visibility, as the header's badge did.
        visibility={{
          team: !!siteTeamId,
          offline: view.isOffline,
          community: view.headerCommunity,
        }}
        // Visitors see "Make a copy" instead of "Share" (a joined team member is no visitor). Hidden during
        // hydration; a Community visitor gets it from the Community bar instead.
        onMakeCopy={
          !canShareSite && hydrated && siteId && !sessionCommunity
            ? () => void makeCopy()
            : undefined
        }
        onTakeOffline={view.onTakeOffline}
        visibilityActions={view.visibilityActions}
        copying={copying}
        copyDescription="Duplicate this site into your own files."
        onOpenAccount={() => openSettingsOn('account')}
        onOpenShare={() => {
          setShareDialogOpen(true);
          track('UI', 'Opened', 'Share');
        }}
      />
      {publishing && siteId ? (
        <PublishHost
          siteId={siteId}
          ownerId={ctx.selfParticipant.id}
          shareCode={ctx.sessionShareCode}
          siteName={ctx.siteName}
          editsVersion={ctx.tabs}
          hasUnsavedChanges={ctx.hasUnsavedChanges}
          onUpgrade={() => openSettingsOn('subscription')}
        />
      ) : null}
    </AreaErrorBoundary>
  );
}

// Who sees Publish: an Editor (a Participant and a Viewer never publish), on a site the cloud holds (an Offline one is
// in this browser only), once the site has loaded.
function offersPublish(ctx: EditorContextValue, isOffline: boolean): boolean {
  return ctx.hydrated && !!ctx.siteId && !isOffline && ctx.can.level === 'edit';
}

// The same Editor on an Offline site: Publish shows, gated (GatedPublishPill), rather than going missing.
function offersGatedPublish(ctx: EditorContextValue, isOffline: boolean): boolean {
  return ctx.hydrated && !!ctx.siteId && isOffline && ctx.can.level === 'edit';
}

// No footer (docs/specs/004-interface-design/site-editor.md "One site, one tab"): livesites has no bottom bar and no
// tabs to switch between. Its controls live at the Pages sidebar's foot (SiteChromeControls), who is here in the Share
// card (SitePresence), and the site's name beside the menu box.
export function editorViewFooter(
  _ctx: EditorContextValue,
  _view: {
    isOffline: boolean;
    selectTab: ReturnType<typeof useSelectTab>;
    landscapeShown: boolean;
  },
): ReactNode {
  return null;
}
