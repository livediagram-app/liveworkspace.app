'use client';

// The editors' floating Explorer panel (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: Home's
// dashboard", Work Tracker 1858 and 2057): no rail, no pane and no Inbox list of its own, but what is about the open
// item on top and Home's own dashboard under it (PanelDashboard.tsx), and the host's foot with an Inbox link at
// its end. Any view the widgets or the shared menus lead to opens the full Explorer. It shares the full Explorer's
// data layer, so a rename shows here at once.
import { useCallback, useMemo, type ReactNode } from 'react';
import { type App, type IndexClient, type Item } from '@liveworkspace/index-client';
import { ExplorerProvider } from '../explorer/context';
import { ExplorerDialogs } from '../explorer/Dialogs';
import { HostExtrasProvider, type ExplorerHostExtras } from '../explorer/host';
import { PeopleProvider } from '../explorer/extras';
import type { ExplorerAccounts } from '../data/accounts';
import { useThisBrowserItems, type ThisBrowserHost } from '../explorer/ThisBrowser';
import { ToastProvider } from '../ui/Toasts';
import { LibraryHostProvider } from '../library/context';
import type { LibraryHostProps } from '../library/types';
import { useLatest } from '../ui/useLatest';
import { useReturnCount } from '../data/useReturnToTab';
import type { ExplorerView } from '../views';
import { ContainingFolderProvider } from '../explorer/containing-folder';
import type { TeamsHost } from '../data/teams';
import { TeamsProvider, useTeams } from '../teams/context';

import type {
  ItemHref,
  LinkComponent,
  Placement,
  RenderAppLogo,
  RenderItemMark,
  RenderThumbnail,
  InboxHost,
  OrganiseTelemetry,
  ShareHost,
  ShareUrl,
  TeamRef,
} from '../types';
import { withDriveMarks } from '../drive/DriveMarks';
import { useDriveMarks, type ExplorerDriveHost } from '../drive/useDriveMarks';
import { CurrentItem, LocalCurrentItem, useLocalCurrent } from './CurrentItem';
import { PanelDashboard } from './PanelDashboard';
import { PanelInboxLink } from './PanelInboxLink';
import type { PanelWidgetMenuKit } from './widget-menu-kit';

export { ExplorerPanelHeaderSlot } from './header-slot';

/**
 * How the panel lays out: `side`, a desktop or tablet popover, its widgets in two columns where it has the room;
 * `stacked`, the same in a narrow corner panel; `sheet`, filling a phone's sheet, one column, with no
 * arranging.
 */
export type PanelLayout = 'side' | 'stacked' | 'sheet';

/**
 * The editors' popover (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: its size and the
 * scrim"): up to 64rem wide, the first width whose dashboard passes Home's own 60rem for two columns with a scrollbar
 * beside it (Work Tracker 2094), and never over the editor's last 10rem on a smaller laptop, down to 44rem, where one
 * column still has Home's wide look; and up to 45rem tall. Each editor's MovablePanel takes these, so the size lives
 * once. The host keeps it 1rem inside the window.
 */
export const EXPLORER_POPOVER_WIDTH = 'w-[clamp(44rem,calc(100vw-10rem),64rem)]';
export const EXPLORER_POPOVER_HEIGHT = '45rem';

export type ExplorerPanelProps = {
  app: App;
  client: IndexClient;
  itemHref: ItemHref;
  // `variant`: one of the app's other ways to make its kind (APP_CREATE_VARIANTS: livehuddle's 'meeting').
  onCreate: (placement: Placement, app?: App, variant?: string) => void;
  // The item open in the editor, shown on top and left out of Home's Most Used and Recent.
  current?: Item | null;
  // The id of the item open in the editor, known before `current` is read.
  currentId?: string | null;
  // The editor's own title for it, which follows its header's rename and a collaborator's or an agent's through its
  // live room: the card shows it over the copy read when the panel opened (one-explorer.md "The Current card").
  currentTitle?: string | null;
  // The editor's word that it is kept only in this browser: its card is Offline's, with the Offline pill,
  // even before Offline's list holds it.
  currentOffline?: boolean;
  // Trashes the item open in the editor, from any of the panel's menus: the host stops saving it first, then leaves
  // it (the Explorer offers the Undo). Settles true once it is in the Trash.
  onTrashCurrent?: (item: Item) => Promise<boolean>;
  // The item open in the editor went to Archived, from any of the panel's menus or Change Folder's Archived: it is
  // closed now, so the host leaves for the Explorer, which says so (one-explorer.md "Archiving the open item"). The
  // panel then says nothing itself.
  onArchivedCurrent?: (item: { id: string; title: string | null }) => void;
  // The item open in the editor took a new title, from its card or any menu: the editor's title follows.
  onRenameCurrent?: (title: string) => void;
  // The editor's Rename <Kind> command (one-explorer.md "Rename from the search"): above 0, the Current card opens its
  // name field once and calls onRenameCurrentHandled, and the host sets it back to 0.
  renameCurrentRequest?: number;
  onRenameCurrentHandled?: () => void;
  // Opens the full Explorer at a view: every view a widget's heading, a row or a menu leads to.
  onOpenExplorer?: (view: ExplorerView) => void;
  renderThumbnail?: RenderThumbnail;
  /** The host's own marks on an item, beside its name (RenderItemMark). */
  renderItemMark?: RenderItemMark;
  /** Google Drive's unseen-folder mark beside a name, as on the Explorer page (ExplorerDriveHost). */
  drive?: ExplorerDriveHost | null;
  /** The apps' logos, as on the Explorer page. */
  renderAppLogo?: RenderAppLogo;
  Link?: LinkComponent;
  onOpenItem?: (href: string, item: Item) => void;
  basePath?: string;
  teams?: TeamRef[];
  /** Making and running teams (createTeamsHost), for the menus' places. Passed for a signed-in person only; the
   *  panel asks nothing about teams until one of those opens. */
  teamsHost?: TeamsHost | null;
  viewerId?: string | null;
  shareUrl?: ShareUrl;
  // The Share dialog's tabs, embed, live image, help and telemetry.
  share?: ShareHost;
  /** The Inbox's extras: rows from items only this browser holds, card glyphs, a help article and telemetry. */
  inbox?: InboxHost;
  /** The app's items kept only in this browser, as the Explorer page's `thisBrowser`, with the editor's own `open`,
   *  `sync` and `remove`: This <Kind> for an item kept only here. */
  thisBrowser?: ThisBrowserHost | null;
  /** Folders, default folders, the Trash and team libraries changed from the panel, for the host's telemetry
   *  (OrganiseTelemetry); stable. */
  onOrganise?: OrganiseTelemetry;
  layout?: PanelLayout;
  // The panel is showing (a popover opened): its widgets read again, quietly, when the person comes back to the page.
  open?: boolean;
  // Under the current card: the host's onboarding notice (the sign-in bar).
  notice?: ReactNode;
  // Pinned under the widgets, outside their scroll (the product's links); the Inbox link stands at its end.
  footer?: ReactNode;
  /** Other people's names and Google pictures, as on the Explorer page (`createExplorerAccounts` over the app's
   *  router with the person's token): the Inbox's and history's avatars then show pictures. Without it, initials. */
  accounts?: ExplorerAccounts | null;
  /** The editor offers a New (its ⋯ menu's New <Kind>): the header's New <Kind> stands first, before Open Explorer. */
  canCreate?: boolean;
  /** The one widget menu every app's widgets share and its opener (the workbench's EXPLORER_PANEL_WIDGET_MENU), which
   *  the widgets and This <Kind> open on a right-click, a long press, the Menu key, Shift+F10 or Enter. The workbench
   *  builds on this package, so each editor hands it in (widget-menu-kit.ts). Without it no widget menu opens. */
  widgetMenu?: PanelWidgetMenuKit | null;
} & LibraryHostProps;

export function ExplorerPanel({
  gallery,
  shapeLibraries,
  walkthroughs,
  imports,
  itemMenu,
  history,
  spaces,
  teamsHost,
  thisBrowser = null,
  accounts = null,
  ...props
}: ExplorerPanelProps) {
  const extras = useMemo<ExplorerHostExtras>(
    () => ({ sidebarLinks: [], thisBrowser }),
    [thisBrowser],
  );
  return (
    <ToastProvider>
      <HostExtrasProvider value={extras}>
        <LibraryHostProvider
          gallery={gallery}
          shapeLibraries={shapeLibraries}
          walkthroughs={walkthroughs}
          imports={imports}
          itemMenu={itemMenu}
          history={history}
          spaces={spaces}
        >
          <TeamsProvider
            host={teamsHost}
            signedIn={Boolean(teamsHost)}
            tokenTeams={props.teams}
            eager={false}
          >
            <PeopleProvider accounts={accounts}>
              <PanelInner {...props} />
            </PeopleProvider>
          </TeamsProvider>
        </LibraryHostProvider>
      </HostExtrasProvider>
    </ToastProvider>
  );
}

function PanelInner({
  app,
  client,
  itemHref,
  onCreate,
  current = null,
  currentId = null,
  currentTitle = null,
  currentOffline = false,
  onTrashCurrent,
  onArchivedCurrent,
  onRenameCurrent,
  renameCurrentRequest = 0,
  onRenameCurrentHandled,
  onOpenExplorer,
  renderThumbnail,
  renderItemMark: hostItemMark,
  drive,
  renderAppLogo,
  Link,
  onOpenItem,
  basePath,
  viewerId,
  shareUrl,
  share,
  inbox: inboxHost,
  onOrganise,
  layout = 'side',
  open = false,
  notice,
  footer,
  canCreate = true,
  widgetMenu = null,
}: Omit<ExplorerPanelProps, keyof LibraryHostProps | 'teamsHost' | 'teams' | 'thisBrowser'>) {
  const { teams } = useTeams();
  const driveMarks = useDriveMarks(drive);
  const renderItemMark = useMemo(
    () => withDriveMarks(hostItemMark, driveMarks),
    [hostItemMark, driveMarks],
  );
  const sheet = layout === 'sheet';
  // Back on the page while the panel shows: its widgets read again, quietly, as the This <Kind> card does, so a rename
  // made in another tab shows with no reopening (one-explorer.md, Work Tracker 1461).
  const returns = useReturnCount(open);
  const { live: thisBrowserLive } = useThisBrowserItems();
  // The open item when it is kept only in this browser (the editor says so, or the index has none for it): its card
  // comes from Offline, or from the editor's title while the list has not heard of it yet.
  const localCurrent = useLocalCurrent(
    current && !currentOffline ? null : currentId,
    thisBrowserLive,
    currentOffline,
    currentTitle,
  );
  const thisItem = localCurrent ? (
    <LocalCurrentItem
      item={localCurrent}
      title={currentTitle}
      onRename={onRenameCurrent}
      renameRequest={renameCurrentRequest}
      onRenameRequestHandled={onRenameCurrentHandled}
    />
  ) : current ? (
    <CurrentItem
      item={current}
      title={currentTitle}
      renameRequest={renameCurrentRequest}
      onRenameRequestHandled={onRenameCurrentHandled}
    />
  ) : null;
  // Every place opens in the full Explorer: the panel shows none of its own.
  const navigate = useCallback((v: ExplorerView) => onOpenExplorer?.(v), [onOpenExplorer]);

  const openId = currentId ?? current?.id ?? null;
  const hostTrash = useCallback(
    (item: Item) => (onTrashCurrent && item.id === openId ? onTrashCurrent(item) : null),
    [onTrashCurrent, openId],
  );
  const hostArchived = useCallback(
    (item: { id: string; title: string | null }) => {
      if (!onArchivedCurrent || item.id !== openId) return false;
      onArchivedCurrent(item);
      return true;
    },
    [onArchivedCurrent, openId],
  );

  const renamed = useLatest(onRenameCurrent);
  const onItemRenamed = useCallback(
    (item: Item, title: string) => {
      if (item.id === openId) renamed.current?.(title);
    },
    [openId, renamed],
  );

  return (
    <ExplorerProvider
      hostTrash={hostTrash}
      hostArchived={hostArchived}
      onItemRenamed={onItemRenamed}
      app={app}
      client={client}
      view={PANEL_VIEW}
      onNavigate={navigate}
      itemHref={itemHref}
      onCreate={onCreate}
      onOpenItem={onOpenItem}
      Link={Link}
      basePath={basePath}
      teams={teams}
      viewerId={viewerId}
      renderThumbnail={renderThumbnail}
      renderItemMark={renderItemMark}
      renderAppLogo={renderAppLogo}
      shareUrl={shareUrl}
      shareHost={share}
      inboxHost={inboxHost}
      onOrganise={onOrganise}
      returns={returns}
    >
      <ContainingFolderProvider here={nowhere} root="[data-explorer-panel]">
        <div
          data-explorer-panel=""
          data-panel-layout={layout}
          className={`flex flex-col ${layout === 'stacked' ? 'max-h-[max(14rem,calc(100dvh-30rem))] min-h-0' : 'min-h-[18rem] flex-1'}`}
        >
          <div
            data-explorer-panel-scroll=""
            className="scrollbar-slim flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
          >
            <PanelDashboard
              thisItem={thisItem}
              shareItem={localCurrent ? null : current}
              currentId={openId}
              aboutId={localCurrent ? null : (current?.id ?? null)}
              notice={notice}
              sheet={sheet}
              canCreate={canCreate}
              widgetMenu={widgetMenu}
            />
          </div>
          <div data-explorer-panel-foot="" className="flex min-w-0 items-center">
            <div className="min-w-0 flex-1">{footer}</div>
            <div className="shrink-0 pr-2 empty:hidden">
              <PanelInboxLink />
            </div>
          </div>
        </div>
      </ContainingFolderProvider>
      <ExplorerDialogs />
    </ExplorerProvider>
  );
}

// The view the shared menus read: the panel shows none, so none is ever "here".
const PANEL_VIEW: ExplorerView = { kind: 'home' };
const nowhere = () => false;
