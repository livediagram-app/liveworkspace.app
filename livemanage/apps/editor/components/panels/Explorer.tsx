'use client';

// The one Explorer, over a person's page.
import {
  EXPLORER_POPOVER_HEIGHT,
  EXPLORER_POPOVER_WIDTH,
  ExplorerPanel,
  ExplorerPanelHeaderSlot,
  explorerPath,
  useOpenItem,
  useThisBrowserList,
  type OrganiseTelemetry,
  type ThisBrowserHost,
} from '@liveworkspace/explorer';
import { thisBrowserNewHref } from '@liveworkspace/explorer/this-browser';
import { BrandMark } from '@livemanage/ui';
import { SignInPrompt } from '@liveworkspace/workbench/components/chrome/SignInPrompt';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { assignAppLocation } from '@liveworkspace/workbench/lib/app-location';
import { leaveArchivedItem } from '@liveworkspace/workbench/lib/archived';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import { explorerTeamsHost } from '@liveworkspace/workbench/lib/explorer-teams-host';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { removeThisBrowserItem } from '@liveworkspace/workbench/lib/this-browser-remove';
import type { Item } from '@liveworkspace/index-client';
import Link from 'next/link';
import { useCallback, useMemo } from 'react';
import { MovablePanel } from '@/components/primitives/MovablePanel';
import { useOfflineItemMenu } from '@/hooks/persistence/useOfflineItemMenu';
import { useOfflineMoves } from '@/hooks/persistence/useOfflineMoves';
import {
  explorerInboxHost,
  explorerLibrary,
  itemHref,
  newHref,
  shareHelpHref,
  shareUrl,
  trackOrganise,
  trackShare,
  useTokenTeams,
} from '@/lib/explorer-host';
import { helpArticleHref } from '@/lib/help-articles';
import { removeKept } from '@/lib/offline/kept';
import { usePersonPage } from '../person/context';

const go = (href: string) => window.location.assign(href);
const SHARE = { helpHref: shareHelpHref, onTelemetry: trackShare };
async function trashed(item: Item): Promise<boolean> {
  await indexClient.deleteItem(item.id);
  go(explorerHref(''));
  return true;
}
const NO_MOVE = () => {};

/** The panel hangs from its button. Its width is the panel's own, so the arrow only follows the button's middle. */
function under(button: HTMLElement) {
  const { left, width, bottom } = button.getBoundingClientRect();
  const from = Math.max(8, left);
  return { left: from, top: bottom, arrowOffset: Math.max(14, left + width / 2 - from) };
}

type Props = {
  anchor: HTMLElement;
  /** A move into, between or out of teams saved, perhaps after this closed. */
  onMoved: () => void;
  onClose: () => void;
};

export function Explorer({ anchor, onMoved, onClose }: Props) {
  const { person, as, offline, change } = usePersonPage();
  const sheet = useIsMobileViewport();
  const signedIn = as.who.id !== '';
  const viewer = signedIn ? as.who.id : null;
  const teams = useTokenTeams(signedIn);
  const { syncToCloud } = useOfflineMoves();
  const itemMenu = useOfflineItemMenu();
  const password = useCallback(() => as.password ?? null, [as.password]);
  const current = useOpenItem(indexClient, person.id, as.shareCode ?? null, password, {
    offline,
    open: true,
  });
  const items = useThisBrowserList('livemanage');
  const organised: OrganiseTelemetry = (event, ...rest) => {
    trackOrganise(event, ...rest);
    if (event.startsWith('Team·')) onMoved();
  };
  const inbox = useMemo(() => explorerInboxHost(viewer), [viewer]);
  const thisBrowser: ThisBrowserHost = {
    items,
    itemHref: (item) => `/person/${encodeURIComponent(item.id)}`,
    helpHref: helpArticleHref('offline'),
    open: (item) => go(`/person/${encodeURIComponent(item.id)}`),
    create: (folderId, variant) => assignAppLocation(thisBrowserNewHref('/new', folderId, variant)),
    ...(signedIn
      ? { sync: (item) => syncToCloud({ id: item.id, name: item.title || 'Untitled' }) }
      : {}),
    remove: (item) =>
      void removeThisBrowserItem(item.id, person.id, { remove: removeKept, tombstone: () => {} }),
  };
  return (
    <MovablePanel
      helpArticle="explorerPanel"
      title="Explorer"
      dataTourId="explorer"
      layoutChrome
      opaque
      position={null}
      defaultCorner="top-left"
      popoverWidth={EXPLORER_POPOVER_WIDTH}
      popoverHeight={EXPLORER_POPOVER_HEIGHT}
      popoverScrim
      popoverSheet={sheet}
      onMoveTo={NO_MOVE}
      headerActions={<ExplorerPanelHeaderSlot />}
      popoverOpen
      onPopoverClose={onClose}
      popoverAnchor={under(anchor)}
      asPopover
      dismissOnOutside
    >
      <ExplorerPanel
        history={false}
        renderAppLogo={() => <BrandMark />}
        app="livemanage"
        client={indexClient}
        itemHref={itemHref}
        current={current}
        currentId={person.id}
        currentTitle={person.name}
        currentOffline={offline}
        onTrashCurrent={trashed}
        onArchivedCurrent={(item) => leaveArchivedItem('livemanage', item)}
        {...(person.level === 'owner' || person.level === 'edit'
          ? { onRenameCurrent: (name: string) => void change('PATCH', '', { name }) }
          : {})}
        canCreate
        onCreate={(placement) => go(newHref(placement))}
        onOpenExplorer={(view) => {
          const [path = '', query = ''] = explorerPath(view).split('?');
          go(explorerHref(path.replace(/^\/?explorer\/?/, ''), query));
        }}
        onOpenItem={go}
        Link={Link}
        teams={teams}
        viewerId={viewer}
        shareUrl={shareUrl}
        share={SHARE}
        inbox={inbox}
        thisBrowser={thisBrowser}
        itemMenu={itemMenu}
        {...explorerLibrary}
        teamsHost={signedIn ? explorerTeamsHost : null}
        onOrganise={organised}
        layout={sheet ? 'sheet' : 'side'}
        open
        notice={
          <SignInPrompt bar noun="person" dismissKey="livemanage:v1:signin-prompt-dismissed" />
        }
      />
    </MovablePanel>
  );
}
