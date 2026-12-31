'use client';

import dynamic from 'next/dynamic';
import { laidOutPagesOf } from '@livesites/design';

import { useEditorContext } from '@/app/site/[id]/EditorContext';
import { useIsOfflineSite } from '@/hooks/persistence/useIsOfflineSite';
import { tabAsSeen } from '@/lib/export-as-seen';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { apiTeamMembers } from '@/lib/api-client';
import { shareUrl } from '@/lib/explorer-host';
import { siteHandOver, shareHelpHref, trackShare } from '@/lib/explorer-share-host';
import { randomName } from '@liveworkspace/workbench/lib/identity';
import { firstPageLooksEmpty } from '@/lib/community-first-page';
import { useToast } from '@/hooks/ui/useToast';
import { useSharedSpace } from '@liveworkspace/workbench/hooks/collab/useSharedSpace';

const ExportTabDialog = dynamic(
  () => import('@/components/dialogs/ExportTabDialog').then((m) => m.ExportTabDialog),
  { ssr: false },
);
// A site tab exports its pages, not the canvas (docs/specs/020-import-export/site-export.md).
const SiteExportDialog = dynamic(
  () => import('@/components/dialogs/SiteExportDialog').then((m) => m.SiteExportDialog),
  { ssr: false },
);
// The shared Explorer's Share dialog (@liveworkspace/explorer), with livesites's Community tab
// (docs/specs/025-community/community.md "Publishing"): links are the index's, managed there.
const ShareDialog = dynamic(
  () =>
    import('@/components/dialogs/community/ShareDialogWithCommunity').then(
      (m) => m.ShareDialogWithCommunity,
    ),
  { ssr: false },
);
const ShareOfflineGate = dynamic(
  () => import('@/components/dialogs/ShareOfflineGate').then((m) => m.ShareOfflineGate),
  { ssr: false },
);

// The export and share dialogs. Each is gated on its own open flag and reads everything from EditorContext, so
// EditorView just renders <EditorTabDialogs />.
const NO_SHARE_TABS: { id: string; name: string }[] = [];

export function EditorTabDialogs() {
  const {
    exportOpen,
    activeTab,
    tabs,
    siteName,
    imageContext,
    setExportOpen,
    shareDialogOpen,
    shareStartView,
    selfParticipant,
    siteId,
    setShareDialogOpen,
    syncToCloud,
    accountUserId,
    accountDisplayName,
    siteTeamId,
    setSelfParticipant,
  } = useEditorContext();
  // Who else can open it: the people of its space, once there are any.
  const sharedSpace = useSharedSpace(siteTeamId);
  const toast = useToast();
  // Offline sites (docs/specs/006-site/offline-mode.md) can't be shared until they're synced to the
  // owner's account; the Share dialog says so and offers Sync Site, which converts the open site
  // in place ("Syncing in place"), and then shows the share options. Never as the 'self' placeholder an
  // early open runs under: the gate waits for the reader (`syncReady`).
  const isOffline = useIsOfflineSite(siteId);
  const readerKnown = selfParticipant.id !== 'self';

  return (
    <>
      {exportOpen && activeTab.site ? (
        <SiteExportDialog
          tab={activeTab}
          site={activeTab.site}
          siteName={siteName}
          onClose={() => setExportOpen(false)}
        />
      ) : exportOpen ? (
        <ExportTabDialog
          // Export what the author is LOOKING at: a tab on the Default colour
          // scheme paints in the viewer's appearance (docs/specs/007-editor/live-app.md), so the export
          // takes the resolved backdrop rather than the stored one, and, from
          // it, the ink for every element that carries no colours of its own. It is the tab's
          // canvas backdrop as the viewer sees it (docs/specs/011-theme/light-and-dark.md "What a viewer sees").
          tab={tabAsSeen(activeTab, undefined, { plainPaper: '#ffffff' })}
          pages={laidOutPagesOf(activeTab)}
          siteName={siteName}
          // A stored tab window's frame is named for its tab (docs/specs/009-elements/tab-window.md).
          siteTabs={tabs}
          imageContext={imageContext}
          onClose={() => setExportOpen(false)}
        />
      ) : null}
      {shareDialogOpen && isOffline ? (
        <ShareOfflineGate
          onSyncToCloud={syncToCloud}
          ready={readerKnown}
          onClose={() => setShareDialogOpen(false)}
        />
      ) : shareDialogOpen && siteId ? (
        <ShareDialog
          // The Team tab's list: the team's members, for a signed-in member (the dialog keeps the joined ones).
          loadTeamMembers={
            accountUserId && sharedSpace
              ? () => apiTeamMembers(accountUserId, sharedSpace)
              : undefined
          }
          viewerUserId={accountUserId}
          client={indexClient}
          item={{
            id: siteId,
            app: 'livesites',
            kind: 'site',
            sharedVia: null,
            title: siteName,
            teamId: sharedSpace,
          }}
          // No tabs: a site has one (site-editor.md "One site, one tab"), so every pass opens the whole site and the
          // dialog offers no tab choice (docs/specs/013-workspace/tab-scoped-share-links.md "Owner experience").
          tabs={NO_SHARE_TABS}
          shareUrl={shareUrl}
          handOver={siteHandOver}
          helpHref={shareHelpHref}
          onTelemetry={trackShare}
          notify={(text, tone) => toast[tone](text)}
          // A guest's name is theirs to change here; an account's is the account's (auth-and-guest-access.md).
          identity={
            accountUserId
              ? undefined
              : {
                  name: selfParticipant.name,
                  color: selfParticipant.color,
                  randomName,
                  onSave: (name) => setSelfParticipant((p) => ({ ...p, name })),
                }
          }
          ownerId={selfParticipant.id}
          siteName={siteName}
          signedIn={!!accountUserId}
          author={{
            name: (accountUserId ? accountDisplayName : null) || selfParticipant.name,
            color: selfParticipant.color,
          }}
          // Known only for the open tab (the editor holds its elements); another first tab is left to the server
          // (docs/specs/025-community/community.md "Something to show").
          firstTabEmpty={
            !!activeTab && tabs[0]?.id === activeTab.id && firstPageLooksEmpty(activeTab)
          }
          // The Share legend's Everyone stop opens it on the Community tab (openShareOn).
          initialView={shareStartView}
          onClose={() => setShareDialogOpen(false)}
        />
      ) : null}
    </>
  );
}
