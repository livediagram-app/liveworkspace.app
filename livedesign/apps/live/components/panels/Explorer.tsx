'use client';

import { leaveArchivedItem } from '@liveworkspace/workbench/lib/archived';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import { memo, useCallback, useEffect, useMemo } from 'react';
import {
  EXPLORER_POPOVER_HEIGHT,
  EXPLORER_POPOVER_WIDTH,
  ExplorerPanel,
  ExplorerPanelHeaderSlot,
  explorerPath,
  useOpenItem,
  type RenderAppLogo,
} from '@liveworkspace/explorer';
import { trackOrganise } from '@/lib/explorer-organise';
import { track } from '@/lib/telemetry';
import type { Item } from '@liveworkspace/index-client';
import Link from 'next/link';
import { BrandMark, ProductNavLinks } from '@livedesign/ui';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { EXPLORER_PANEL_WIDGET_MENU } from '@liveworkspace/workbench/components/widget-menu/explorer-panel';
import { MovablePanel } from '@/components/primitives/MovablePanel';
import { SignInPrompt } from '@liveworkspace/workbench/components/chrome/SignInPrompt';
import { ExplorerHeaderMenu } from '@/components/panels/ExplorerHeaderMenu';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useThisBrowserHost } from '@/hooks/persistence/useThisBrowserHost';
import { useIsOfflineDesign } from '@/hooks/persistence/useIsOfflineDesign';
import { useOfflineItemMenu } from '@/hooks/persistence/useOfflineItemMenu';
import { useSignedGuestId } from '@/hooks/persistence/useSignedGuestId';
import { useAppNavigation } from '@liveworkspace/workbench/hooks/navigation/useAppNavigation';
import { API_BASE, getSessionSharePassword } from '@/lib/api-client';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { explorerLibrary } from '@/lib/explorer-library';
import { explorerTeamsHost } from '@liveworkspace/workbench/lib/explorer-teams-host';
import {
  EDITOR_UPLOADS_FLOOR,
  manageFiles,
  useExplorerFiles,
} from '@liveworkspace/workbench/hooks/persistence/useExplorerFiles';
import { UploadsCorner } from '@liveworkspace/explorer/files';
import { itemHref, newDesignHref, shareUrl, useTokenTeams } from '@/lib/explorer-host';
import { explorerShareHost } from '@/lib/explorer-share-host';
import { explorerCommunity } from '@/lib/explorer-community-host';
import { useCommunityEnabled } from '@liveworkspace/community-ui';
import { explorerInboxActions, explorerInboxHost } from '@/lib/explorer-inbox-host';
import { renderDesignThumbnail } from '@/lib/explorer-thumbnail';
import { trashOpenDesign } from '@/lib/design-delete-undo';
import type { ExplorerProps } from './Explorer.types';

// An app's logo (New's choices, Search's results): this app's own mark.
const renderAppLogo: RenderAppLogo = () => <BrandMark />;

// The popover hangs from its button and is never dragged.
const NO_MOVE = () => {};

// The editor's floating Explorer panel: the shared Explorer's panel (@liveworkspace/explorer, drawn as this panel
// always was, with the same lists, menus and dialogs as the /explorer page, from the index) inside the editor's
// movable panel, opened only as the canvas menu button's popover. The open design shows on top, from the
// index and the editor's own title; every list is one request a page, loaded only once its section is chosen.
function ExplorerImpl({
  currentDesignId,
  currentTitle = null,
  inboxOpenAction = null,
  currentShareCode = null,
  onRenameCurrent,
  renameCurrentRequest = 0,
  onRenameCurrentHandled,
  onNewDesign,
  menuActions,
  popoverOpen,
  onPopoverClose,
  popoverAnchor,
}: ExplorerProps) {
  const isMobile = useIsMobileViewport();
  const sheet = isMobile;
  const router = useAppNavigation();
  const { isSignedIn, authLoaded, accountUserId, accountDisplayName } = useAccountBootstrap();
  // The person: an account, or this browser's guest, as the Explorer page has them, so History and the Inbox
  // name their own doings as theirs.
  const guestId = useSignedGuestId(authLoaded, accountUserId);
  const viewerId = accountUserId ?? guestId;
  // Take Offline and Sync Design on a design's menu.
  const itemMenu = useOfflineItemMenu(viewerId);
  const thisBrowser = useThisBrowserHost(viewerId, !!accountUserId, currentDesignId ?? null);
  // The Community tab for the designs in the person's own spaces (lib/explorer-community-host.ts), a guest's included (with Sign
  // In to Share), so whether the Community is on is asked for a guest too.
  const communityOn = useCommunityEnabled(API_BASE);
  const shareHost = useMemo(
    () => ({
      ...explorerShareHost(viewerId),
      community: explorerCommunity(
        accountUserId ? { id: accountUserId, name: accountDisplayName } : null,
        communityOn,
        guestId ?? null,
      ),
    }),
    [viewerId, accountUserId, accountDisplayName, communityOn, guestId],
  );
  const inboxBase = useMemo(() => explorerInboxHost(viewerId), [viewerId]);
  // The Inbox's verbs: this app's threads, and an action on the open design's active tab.
  const inboxActions = useMemo(
    () =>
      explorerInboxActions(
        viewerId,
        currentDesignId && inboxOpenAction ? { itemId: currentDesignId, ...inboxOpenAction } : null,
        !!accountUserId,
      ),
    [viewerId, currentDesignId, inboxOpenAction, accountUserId],
  );
  const inboxHost = useMemo(
    () => ({ ...inboxBase, actions: inboxActions }),
    [inboxBase, inboxActions],
  );
  // The person's teams, made and run in place (New Team, a team's Members) for a signed-in person.
  const teams = useTokenTeams(isSignedIn);
  // Files added and opened from the panel, as this person.
  const files = useExplorerFiles(authLoaded ? isSignedIn === true : undefined);

  // Open, the panel reaches under the palette strip: the trays just under it step aside (PaletteTray).
  const shown = popoverOpen === true;
  // Kept only in this browser? Then the index is not asked and the card is Offline's, with its Offline
  // pill, before the list has heard of it too (one-explorer.md "The Current card"). An opening asks the index again
  // while it had nothing for the design (a new one registered since).
  const offline = useIsOfflineDesign(currentDesignId ?? null);
  const current = useOpenItem(
    indexClient,
    currentDesignId,
    currentShareCode,
    getSessionSharePassword,
    { offline, open: shown },
  );
  useEffect(() => {
    if (!shown) return;
    document.body.setAttribute('data-explorer-open', '');
    return () => document.body.removeAttribute('data-explorer-open');
  }, [shown]);

  const trashCurrent = useCallback((item: Item) => trashOpenDesign(item.id, item.title), []);
  // Archived is closed: the item open here, once archived from the panel, leaves for the Explorer, which says so.
  const archivedCurrent = useCallback(
    (item: { id: string; title: string | null }) => leaveArchivedItem('livedesign', item),
    [],
  );

  const go = (href: string) =>
    href.startsWith('/') ? router.push(href) : window.location.assign(href);

  return (
    <>
      <MovablePanel
        helpArticle="explorerPanel"
        title="Explorer"
        dataTourId="explorer"
        layoutChrome
        // Never faded by Panel opacity: its menus open outside it (docs/specs/007-editor/user-preferences.md).
        opaque
        // Only ever the menu button's popover: never placed in a corner or dragged.
        position={null}
        defaultCorner="top-left"
        // Roomy on a desktop or tablet: up to 64rem wide (kept 1rem inside the window) and 45rem tall (kept on the
        // canvas below its button, 24px short of its edge), over a dimmed scrim on every screen size. Every editor's
        // panel takes the one size from the package.
        popoverWidth={EXPLORER_POPOVER_WIDTH}
        popoverHeight={EXPLORER_POPOVER_HEIGHT}
        popoverScrim
        // On a phone it opens as a sheet: edge to edge, down to the tab bar.
        popoverSheet={sheet}
        onMoveTo={NO_MOVE}
        headerActions={
          <>
            <ExplorerPanelHeaderSlot />
            {sheet ? null : <ExplorerHeaderMenu onNewDesign={onNewDesign} actions={menuActions} />}
          </>
        }
        popoverOpen={popoverOpen}
        onPopoverClose={onPopoverClose}
        popoverAnchor={popoverAnchor}
        asPopover
        dismissOnOutside
      >
        <ExplorerPanel
          // History lives in the footer's Tools, for the open item (footer-tools-menu.md).
          history={false}
          renderAppLogo={renderAppLogo}
          app="livedesign"
          client={indexClient}
          itemHref={itemHref}
          current={currentDesignId ? current : null}
          currentId={currentDesignId ?? null}
          currentTitle={currentTitle}
          currentOffline={offline}
          // The open design stops saving before it goes, then the editor leaves for the Explorer and its Undo.
          onTrashCurrent={trashCurrent}
          onArchivedCurrent={archivedCurrent}
          // Renamed from the Explorer's current item, the editor's one rename since the header bar went (experiment).
          renameCurrentRequest={renameCurrentRequest}
          onRenameCurrentHandled={onRenameCurrentHandled}
          onRenameCurrent={
            onRenameCurrent
              ? (name: string) => {
                  track('Document', 'Renamed');
                  onRenameCurrent(name);
                }
              : undefined
          }
          // New <Kind> first in the header, before Open Explorer, where this editor offers a New (as its ⋯ menu's).
          canCreate={Boolean(onNewDesign)}
          // The one widget menu every app's widgets share (@liveworkspace/workbench), on the panel's widgets.
          widgetMenu={EXPLORER_PANEL_WIDGET_MENU}
          onCreate={(placement) =>
            onNewDesign && !placement.folderId && !placement.teamId
              ? onNewDesign()
              : go(newDesignHref(placement))
          }
          // The whole Explorer page, on the same view (@liveworkspace/workbench/lib/explorer-href.ts says where it is).
          onOpenExplorer={(view) => {
            const [path = '', query = ''] = explorerPath(view).split('?');
            window.location.assign(explorerHref(path.replace(/^\/?explorer\/?/, ''), query));
          }}
          onOpenItem={(href) => go(href)}
          renderThumbnail={renderDesignThumbnail}
          Link={Link}
          teams={teams}
          viewerId={viewerId}
          shareUrl={shareUrl}
          share={shareHost}
          inbox={inboxHost}
          // The designs kept only in this browser, which no index list holds: This card for one kept only here.
          thisBrowser={thisBrowser}
          itemMenu={itemMenu}
          // The Library section: the Image Gallery over this app's API.
          {...explorerLibrary}
          teamsHost={isSignedIn ? explorerTeamsHost : null}
          onOrganise={trackOrganise}
          files={files}
          // Two columns of widgets in a desktop popover; one on a phone's sheet.
          layout={sheet ? 'sheet' : 'side'}
          open={shown}
          // The sign-in note under the card.
          notice={
            <SignInPrompt bar noun="design" dismissKey="livedesign:v2:signin-prompt-dismissed" />
          }
          // The product's surfaces, which the editor header no longer carries as a menu.
          footer={
            <ProductNavLinks
              current="editor"
              className={`overflow-x-auto px-1.5 py-1 [scrollbar-width:none] ${sheet ? 'justify-evenly' : ''}`}
            />
          }
        />
      </MovablePanel>
      {/* Outside the panel: what is on its way still shows with the Explorer closed. */}
      <UploadsCorner onManageFiles={manageFiles} floor={EDITOR_UPLOADS_FLOOR} />
    </>
  );
}

export const Explorer = memo(ExplorerImpl);
