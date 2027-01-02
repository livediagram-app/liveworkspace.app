'use client';

// The Explorer's shared state, made once per <Explorer>: the client, the optimistic overlay, the folder tree,
// the item actions, the Inbox, and the host's routing callbacks. Lists, rows, the sidebar and the
// dialogs read it, so nothing is fetched twice and every surface shows a change at once.

import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import {
  type App,
  type IndexClient,
  type Item,
  isApp,
  type ItemApp,
  FILE_KIND,
} from '@liveworkspace/index-client';
import { FilesProvider } from '../files/context';
import type { FilesHost } from '../files/host';
import { asAppItem, fileHref } from '../files/href';
import { createItemOverlay, type ItemOverlay } from '../data/overlay';
import { useFolderStore, type FolderStore } from '../data/useFolders';
import { DragProvider } from '../drag/store';
import { withApps } from './apps-param';
import { PinsProvider } from './home/pins';
import type { ThisBrowserItem } from '../this-browser';
import {
  useItemActions,
  type HostArchived,
  type HostTrash,
  type ItemActions,
} from '../data/useItemActions';
import { useInbox, type InboxState } from '../data/useInbox';
import { appHasInbox } from '../inbox-apps';
import { defaultEntries, type DefaultEntry, type DefaultFolderOption } from '../defaults/entries';
import {
  usePlacementDefaults,
  type PlacementDefaultsStore,
} from '../defaults/usePlacementDefaults';
import { MY_WORK_NAME, useSpacesHere } from '@liveworkspace/ui/own-space';
import { useToast, type ToastApi } from '../ui/Toasts';
import { createExpansion, type Expansion } from './sidebar/expansion';
import type { LensOption, LensTelemetryType } from '../lens';
import {
  explorerPath,
  lensViewOf,
  ownSpaceView,
  viewLens,
  withLens,
  type ExplorerView,
} from '../views';
import {
  heroWords as heroWordsFor,
  FILE_WORDS,
  kindWords,
  listWords,
  type AppFilter,
  type HeroWords,
  type Words,
} from '../words';
import type {
  AnyItemHref,
  ItemHref,
  LinkComponent,
  LinkProps,
  Placement,
  RenderAppLogo,
  RenderItemMark,
  RenderThumbnail,
  InboxHost,
  ShareHost,
  ShareUrl,
  TeamRef,
  HomeTelemetry,
  WorkspaceTelemetry,
  OrganiseTelemetry,
} from '../types';

const FilePicture = lazyPanel('file-picture', () =>
  import('../files/FilePicture').then((m) => m.FilePicture),
);

export type DialogTarget =
  // `to`: dropped on a team that would see a private file, so it opens on what that shows.
  | { kind: 'move-item'; item: Item; to?: { folderId: string | null; teamId: string | null } }
  // `to`: dropped on a place in another space, so it opens on what moving it there does.
  | {
      kind: 'move-folder';
      folderId: string;
      to?: { folderId: string | null; teamId: string | null };
    }
  | { kind: 'share'; item: Item }
  | { kind: 'delete-folder'; folderId: string }
  // Delete Forever from an item's menu in the Trash: always confirmed.
  | { kind: 'purge-item'; item: Item }
  // Use as Default for…: the entries this folder is the reader's default for, each a checkbox.
  // A folder, or null for the root of My Work (where a create lands without a default).
  | { kind: 'use-as-default'; folderId: string | null }
  // Default Folders: every entry, where its new items go, Change and Clear.
  | { kind: 'default-folders' }
  // A Trash group's: the person's own (teamId null) or a team's, named for the confirmation.
  | { kind: 'empty-trash'; teamId: string | null; title: string }
  // History: what happened to the item.
  | { kind: 'history'; item: Item }
  // Offline's Delete (its menu, or a drop on the Trash): gone for good, since nothing else holds it.
  | { kind: 'delete-local'; item: ThisBrowserItem }
  // An offline item dropped on a place: synced to the account first, then moved there where the host can. From
  // Archived (`archived`), its mark is cleared as it syncs.
  | {
      kind: 'sync-local';
      item: ThisBrowserItem;
      // A place the person chose, or the name of the local folder it is in: the dialog finds the account's own.
      to: { folderId: string | null; teamId: string | null } | { named: string };
      archived?: boolean;
    }
  // An archived document opened: it says so, with Change Folder (one-explorer.md "Archived").
  | { kind: 'archived'; item: Item }
  | { kind: 'archived-local'; item: ThisBrowserItem }
  // Change Folder for an archived Offline item: back Offline, or (signed in) into the account.
  | { kind: 'move-local'; item: ThisBrowserItem }
  // Move to Folder for a live Offline item: one of Offline's folders, or (signed in) the account's places
  // through Sync (one-explorer.md "Offline, a Space").
  | { kind: 'move-local-item'; item: ThisBrowserItem }
  // One of Offline's own folders: moved within Offline, or deleted (its contents up a level).
  | { kind: 'move-local-folder'; folderId: string }
  | { kind: 'delete-local-folder'; folderId: string }
  | null;

type ExplorerContextValue = {
  app: App;
  // Whether the Explorer is in an app (the one the person came from, whose colours it wears): false where it is in
  // no app (liveworkspace.app reached from no app), where `app` only names a fallback. Either way the lists hold
  // every app's items; in no app the hero offers every app's kinds and New every app's (createChoices).
  inApp: boolean;
  client: IndexClient;
  // Which apps' items the lists show (the header's Which apps, one-explorer.md "Which apps"): every app's by default.
  filter: AppFilter;
  setFilter: (filter: AppFilter) => void;
  // The app the lists are narrowed to while exactly one is chosen, or null for several or every app's items.
  only: App | null;
  // The apps the header's Which apps has chosen (owner, 2026-12-12: several at once): null for All Apps.
  apps: readonly App[] | null;
  setApps: (apps: readonly App[] | null) => void;
  // Whether an item of `app` belongs in the lists as chosen: what several chosen apps narrow by, in the page.
  inScope: (app: ItemApp) => boolean;
  // "Plan" for the host's own kind (New makes it); the lists say "file" while they mix every app's items, and the
  // app's kind while narrowed to it.
  kind: Words;
  words: Words;
  overlay: ItemOverlay;
  epoch: number;
  // Bumped when an item changes place, so what folder cards show of their insides is read again.
  placedEpoch: number;
  reloadLists: () => void;
  // Reads every list again quietly, the rows on screen kept (a file added from the computer).
  refreshLists: () => void;
  folders: FolderStore;
  // The reader's default folders (where New files an item made without a place), and the entries they key.
  defaults: PlacementDefaultsStore;
  defaultEntries: readonly DefaultEntry[];
  actions: ItemActions;
  inbox: InboxState;
  // Whether this app's Explorer shows the Inbox at all (appHasInbox): livehuddle's does not.
  hasInbox: boolean;
  toast: ToastApi;
  teams: TeamRef[];
  teamName: (id: string | null) => string | null;
  /** A space's name, wherever a file or folder is said to be: the reader's own for null. */
  spaceName: (id: string | null) => string;
  viewerId: string | null;
  view: ExplorerView;
  // Goes to a view; from one aggregate list to another the lens comes along. `replace`: no new history entry
  // (the lens field's writes).
  navigate: (view: ExplorerView, options?: NavigateOptions) => void;
  viewHref: (view: ExplorerView) => string;
  itemHref: AnyItemHref;
  // Opens an item from a menu (rows and cards are links): the host's onOpenItem, or a page load.
  openItem: (item: Item) => void;
  Link: LinkComponent;
  renderThumbnail?: RenderThumbnail;
  renderItemMark?: RenderItemMark;
  renderAppLogo?: RenderAppLogo;
  shareUrl?: ShareUrl;
  shareHost?: ShareHost;
  inboxHost?: InboxHost;
  // New: an item of `app`'s kind (the host's own when not given) at this placement; `variant` one of the app's other
  // ways to make it (APP_CREATE_VARIANTS: livehuddle's 'meeting').
  onCreate: (placement: Placement, app?: App, variant?: string) => void;
  // The apps New offers (the host's newApps, where the Explorer is in no app); null when New makes the host app's
  // kind alone.
  createChoices: readonly App[] | null;
  // Inline rename: one row at a time, by id (item or folder).
  renamingId: string | null;
  setRenamingId: (id: string | null) => void;
  dialog: DialogTarget;
  openDialog: (target: DialogTarget) => void;
  // A view's help article, when the host has one; the pane header and Home's hero draw a Help button.
  helpHref?: HelpHref;
  // Home's hero: the question after the greeting, and the lead.
  heroWords: HeroWords;
  // Home's reports, for the host's telemetry.
  onHome?: HomeTelemetry;
  // The newer controls' reports, for the host's telemetry.
  onWorkspace?: WorkspaceTelemetry;
  // The lens's Template values: the host's template families (none: no Template filter).
  lensTemplates: readonly LensOption[];
  // The lens's Mode values: the host's editor modes (none: no Mode filter).
  lensModes: readonly LensOption[];
  // A facet of the lens gained a value (`Explorer / Selected / <Facet>`).
  onLensSelected?: (type: LensTelemetryType) => void;
  // Which sidebar rows are open: shared by every sidebar on the page and opened by what makes a folder.
  expansion: Expansion;
  // The folder on screen, once its list is in (FolderShown), for the host.
  onFolderShown?: (shown: FolderShown) => void;
  // The host's take on an item just archived (HostArchived): Offline's archive asks it too.
  hostArchived?: HostArchived;
  // Bumped to read the lists again quietly, the rows on screen kept: a return to the page (the Explorer's own, and the
  // editors' panel's while it shows, Work Tracker 1461). 0 where nothing counts them.
  returns: number;
};

/** A click that means "open it here": no key held, the first button. */
const isPlainClick = (e: MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

/** The folder a view shows, once its list is in: its name (null while the folders load), and how many of the host's
 *  items sit directly in it (`itemCount`, counted from the pages read so far; null while a lens is set, as the list
 *  then reaches its subfolders). A workbench's place says it (livediagram's `livediagram:place`). */
export type FolderShown = { folderId: string; name: string | null; itemCount: number | null };

export type NavigateOptions = { replace?: boolean };

/** Where a move lands: from one aggregate list to another (Recent to Shared With Me) the lens comes along. */
function carryLens(from: ExplorerView, to: ExplorerView): ExplorerView {
  if (from.kind === to.kind) return to;
  if (lensViewOf(from.kind) !== 'aggregate' || lensViewOf(to.kind) !== 'aggregate') return to;
  if (to.kind === 'search' || viewLens(to) !== '') return to;
  return withLens(to, viewLens(from));
}

export type HelpHref = (view: ExplorerView) => string | undefined;

const Ctx = createContext<ExplorerContextValue | null>(null);

export function useExplorer(): ExplorerContextValue {
  const value = useContext(Ctx);
  if (!value) throw new Error('useExplorer outside <Explorer>');
  return value;
}

export function useOptionalExplorer(): ExplorerContextValue | null {
  return useContext(Ctx);
}

/** An archived document's link (`#archived:<id>`): no address, a click opens the archived dialog. */
export const ARCHIVED_HREF = '#archived:';
export function archivedIdOf(href: string): string | null {
  return href.startsWith(ARCHIVED_HREF)
    ? decodeURIComponent(href.slice(ARCHIVED_HREF.length))
    : null;
}

function DefaultLink({
  href,
  className,
  children,
  onClick,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
}: LinkProps) {
  return (
    <a
      href={href}
      className={className}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-describedby={describedBy}
    >
      {children}
    </a>
  );
}

export type ExplorerProviderProps = {
  app: App;
  // Whether the Explorer is in an app (ExplorerContextValue.inApp); in one when omitted.
  inApp?: boolean;
  client: IndexClient;
  // Which apps' items the lists show (ExplorerContextValue.filter): every app's when omitted.
  filter?: AppFilter;
  setFilter?: (filter: AppFilter) => void;
  // The apps chosen (ExplorerContextValue.apps): every app's when omitted. Wins over `filter` when given.
  apps?: readonly App[] | null;
  setApps?: (apps: readonly App[] | null) => void;
  view: ExplorerView;
  onNavigate: (view: ExplorerView, href: string, options?: NavigateOptions) => void;
  itemHref: ItemHref;
  onCreate: (placement: Placement, app?: App, variant?: string) => void;
  // The apps New can make where the Explorer is in no app (liveworkspace.app), in the order offered.
  newApps?: readonly App[];
  onOpenItem?: (href: string, item: Item) => void;
  Link?: LinkComponent;
  basePath?: string;
  teams?: TeamRef[];
  viewerId?: string | null;
  renderThumbnail?: RenderThumbnail;
  renderItemMark?: RenderItemMark;
  renderAppLogo?: RenderAppLogo;
  shareUrl?: ShareUrl;
  shareHost?: ShareHost;
  inboxHost?: InboxHost;
  helpHref?: HelpHref;
  heroWords?: HeroWords;
  onHome?: HomeTelemetry;
  onWorkspace?: WorkspaceTelemetry;
  lensTemplates?: readonly LensOption[];
  lensModes?: readonly LensOption[];
  // Default Folders' entries for what the host's items open in and their kinds (DefaultFolderOption), between the
  // app's own and its templates'; none by default.
  defaultFolderOptions?: readonly DefaultFolderOption[];
  onLensSelected?: (type: LensTelemetryType) => void;
  // Folders, default folders, the Trash and team libraries (OrganiseTelemetry), for the host's telemetry; stable.
  onOrganise?: OrganiseTelemetry;
  // Trashes an item the host handles itself (see HostTrash); stable, or the actions are rebuilt.
  hostTrash?: HostTrash;
  // Takes an item just archived when it is the one the host has open (see HostArchived); stable.
  hostArchived?: HostArchived;
  // After an item took a new title (the host follows it for the item it has open); stable.
  onItemRenamed?: (item: Item, title: string) => void;
  onFolderShown?: (shown: FolderShown) => void;
  // Adding and opening files (files/host.ts); without it they are listed, and each card is a link to its file.
  files?: FilesHost | null;
  // Bumped to read the lists again quietly (see ExplorerContextValue.returns).
  returns?: number;
  children: ReactNode;
};

const NO_TEAMS: TeamRef[] = [];
const NO_TEMPLATES: readonly LensOption[] = [];
const NO_DEFAULT_OPTIONS: readonly DefaultFolderOption[] = [];
const KEEP_FILTER = () => {};

export function ExplorerProvider({
  app,
  inApp = true,
  client,
  filter: askedFilter = 'all',
  setFilter: setAskedFilter = KEEP_FILTER,
  apps: askedApps,
  setApps: setAskedApps,
  view,
  onNavigate,
  itemHref: hostItemHref,
  onCreate,
  newApps,
  onOpenItem,
  Link: HostLink = DefaultLink,
  basePath,
  teams = NO_TEAMS,
  viewerId = null,
  renderThumbnail: hostThumbnail,
  renderItemMark,
  renderAppLogo,
  shareUrl,
  shareHost,
  inboxHost,
  helpHref,
  heroWords,
  onHome,
  onWorkspace,
  lensTemplates = NO_TEMPLATES,
  lensModes = NO_TEMPLATES,
  defaultFolderOptions = NO_DEFAULT_OPTIONS,
  onLensSelected,
  onOrganise,
  hostTrash,
  hostArchived,
  onItemRenamed,
  onFolderShown,
  files = null,
  returns: hostReturns = 0,
  children,
}: ExplorerProviderProps) {
  const toast = useToast();
  // A file's picture stands the same everywhere, the host's loader under it (files/FilePicture.tsx).
  const renderThumbnail = useMemo<RenderThumbnail | undefined>(
    () =>
      hostThumbnail &&
      ((item, size) =>
        item.kind === FILE_KIND ? (
          <FilePicture item={item} size={size} host={hostThumbnail} />
        ) : (
          hostThumbnail(item, size)
        )),
    [hostThumbnail],
  );
  const [overlay] = useState(createItemOverlay);
  const [epoch, setEpoch] = useState(0);
  const reloadLists = useCallback(() => setEpoch((n) => n + 1), []);
  const [refreshed, setRefreshed] = useState(0);
  const returns = hostReturns + refreshed;
  const onFolderGone = useCallback((id: string) => overlay.dropFolder(id), [overlay]);
  const folders = useFolderStore(client, toast.error, reloadLists, onOrganise, onFolderGone);
  const defaults = usePlacementDefaults(client, toast.error, onOrganise);
  const entries = useMemo(
    () => defaultEntries(app, kindWords(app), lensTemplates, defaultFolderOptions),
    [app, lensTemplates, defaultFolderOptions],
  );
  const [placedEpoch, setPlacedEpoch] = useState(0);
  const onPlaced = useCallback(() => setPlacedEpoch((n) => n + 1), []);
  const refreshLists = useCallback(() => {
    setRefreshed((n) => n + 1);
    onPlaced();
  }, [onPlaced]);
  // The reader's own space: its name, and its id once it is an ordinary space.
  const { own } = useSpacesHere();
  const ownName = own?.name ?? MY_WORK_NAME;
  const ownId = own?.converted ? own.id : null;
  // Where a move went, in words: a folder's name, a team's, or My Work.
  const placeName = useCallback(
    (to: { folderId: string | null; teamId: string | null }) => {
      const folder = to.folderId ? folders.byId.get(to.folderId) : undefined;
      if (folder) return folder.name;
      if (to.teamId) return teams.find((t) => t.id === to.teamId)?.name ?? 'the team';
      return ownName;
    },
    [folders.byId, teams, ownName],
  );
  const actions = useItemActions({
    client,
    overlay,
    toast,
    reloadLists,
    hostTrash,
    hostArchived,
    onPlaced,
    onRenamed: onItemRenamed,
    placeName,
    onOrganise,
  });
  const hasInbox = appHasInbox(app);
  const inbox = useInbox(client, inboxHost, hasInbox, viewerId);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [dialog, openDialog] = useState<DialogTarget>(null);
  const [expansion] = useState(createExpansion);
  // An archived document has no address to open: its links carry ARCHIVED_HREF and its id, and a click on one opens
  // the archived dialog instead (the items drawn are kept by id for it).
  const archivedShown = useRef(new Map<string, Item>());
  // A file has an address of its own (files/href.ts), and opens over the page where it can: its links carry that address,
  // for a new tab, and a plain click opens it here (the files drawn are kept by address for it).
  const filesShown = useRef(new Map<string, Item>());
  const openFile = useRef<((item: Item) => void) | null>(null);
  const onFileOpener = useCallback((open: ((item: Item) => void) | null) => {
    openFile.current = open;
  }, []);
  const itemHref = useCallback<AnyItemHref>(
    (item, at) => {
      const full = item as Partial<Item>;
      if (!full.archivedAt) {
        const own = asAppItem(item);
        if (own) return hostItemHref(own, at);
        const href = fileHref(item);
        if (full.summary) filesShown.current.set(href, full as Item);
        return href;
      }
      archivedShown.current.set(item.id, full as Item);
      return `${ARCHIVED_HREF}${encodeURIComponent(item.id)}`;
    },
    [hostItemHref],
  );
  const Link = useMemo<LinkComponent>(() => {
    function ExplorerLink(props: LinkProps) {
      const id = archivedIdOf(props.href);
      if (id === null && filesShown.current.has(props.href))
        return (
          <DefaultLink
            {...props}
            onClick={(e) => {
              props.onClick?.(e);
              const file = filesShown.current.get(props.href);
              if (e.defaultPrevented || !file || !openFile.current || !isPlainClick(e)) return;
              e.preventDefault();
              openFile.current(file);
            }}
          />
        );
      if (id === null) return <HostLink {...props} />;
      return (
        <DefaultLink
          {...props}
          onClick={(e) => {
            e.preventDefault();
            props.onClick?.(e);
            const item = archivedShown.current.get(id);
            if (item) openDialog({ kind: 'archived', item });
          }}
        />
      );
    }
    return ExplorerLink;
  }, [HostLink]);

  // Read when moving, so `navigate` stays the same function across lens writes.
  const viewRef = useRef(view);
  useInsertionEffect(() => {
    viewRef.current = view;
  });
  const navigate = useCallback(
    (v: ExplorerView, options?: NavigateOptions) => {
      const to = carryLens(viewRef.current, ownSpaceView(v, ownId));
      const href = explorerPath(to, basePath);
      if (options) onNavigate(to, href, options);
      else onNavigate(to, href);
    },
    [onNavigate, basePath, ownId],
  );
  // A team's folder lives on its team's page: a folder view on one (a link to it, a workbench frame started on it)
  // moves there in place, its lens with it, once the folders say whose it is.
  const folderId = view.kind === 'folder' ? view.id : null;
  const folderLens = view.kind === 'folder' ? viewLens(view) : '';
  const folderTeam = folderId ? (folders.byId.get(folderId)?.teamId ?? null) : null;
  useEffect(() => {
    if (!folderId || !folderTeam) return;
    const to = withLens({ kind: 'team', id: folderTeam, folderId }, folderLens);
    onNavigate(to, explorerPath(to, basePath), { replace: true });
  }, [folderId, folderTeam, folderLens, onNavigate, basePath]);
  const openItem = useCallback(
    (item: Item) => {
      if (item.archivedAt) return openDialog({ kind: 'archived', item });
      if (item.kind === FILE_KIND && openFile.current) return openFile.current(item);
      const href = itemHref(item);
      if (onOpenItem) onOpenItem(href, item);
      else window.location.assign(href);
    },
    [itemHref, onOpenItem],
  );
  const teamNames = useMemo(() => new Map(teams.map((t) => [t.id, t.name])), [teams]);
  const teamName = useCallback(
    (id: string | null) => (id ? (teamNames.get(id) ?? (id === ownId ? ownName : 'Team')) : null),
    [teamNames, ownId, ownName],
  );
  const spaceName = useCallback(
    (id: string | null) => teamName(id) ?? ownName,
    [teamName, ownName],
  );

  // New offers every app's kind in no app, where the host gives them (liveworkspace.app): the Explorer then speaks of
  // files, not of the one app New would make by default. In an app, New makes that app's kind.
  const createChoices = !inApp && newApps && newApps.length > 1 ? newApps : null;
  // Several apps at once (the header's Which apps, owner 2026-12-12); a host that still speaks the two-sided filter
  // narrows to its own app. Kept as one array while nothing changes, so what depends on it holds.
  const apps = useMemo<readonly App[] | null>(
    () => (askedApps !== undefined ? askedApps : inApp && askedFilter === 'app' ? [app] : null),
    [askedApps, inApp, askedFilter, app],
  );
  const only = apps && apps.length === 1 ? apps[0]! : null;
  // A page's address, the chosen apps in it where the address keeps them (./apps-param).
  const viewHref = useCallback(
    (v: ExplorerView) =>
      withApps(explorerPath(ownSpaceView(v, ownId), basePath), askedApps ?? null),
    [basePath, askedApps, ownId],
  );
  const filter: AppFilter = only ? 'app' : 'all';
  const setApps = useCallback(
    (next: readonly App[] | null) => {
      if (setAskedApps) setAskedApps(next);
      else setAskedFilter(next && next.length === 1 ? 'app' : 'all');
    },
    [setAskedApps, setAskedFilter],
  );
  const setFilter = useCallback(
    (next: AppFilter) => setApps(next === 'app' ? [app] : null),
    [setApps, app],
  );
  const inScope = useCallback((a: ItemApp) => !apps || (isApp(a) && apps.includes(a)), [apps]);
  const value = useMemo<ExplorerContextValue>(
    () => ({
      app,
      inApp,
      client,
      filter,
      setFilter,
      only,
      apps,
      setApps,
      inScope,
      kind: createChoices ? FILE_WORDS : kindWords(app),
      words: listWords(only ?? app, filter),
      overlay,
      epoch,
      placedEpoch,
      reloadLists,
      refreshLists,
      folders,
      defaults,
      defaultEntries: entries,
      actions,
      inbox,
      hasInbox,
      toast,
      teams,
      teamName,
      spaceName,
      viewerId,
      view,
      navigate,
      viewHref,
      itemHref,
      openItem,
      Link,
      renderThumbnail,
      renderItemMark,
      renderAppLogo,
      shareUrl,
      shareHost,
      inboxHost,
      onCreate,
      createChoices,
      renamingId,
      setRenamingId,
      dialog,
      openDialog,
      helpHref,
      // One app chosen: that app's hero; several or All: liveworkspace's (owner, 2026-12-12).
      heroWords: heroWords ?? heroWordsFor(only ?? app, only !== null),
      onHome,
      onWorkspace,
      lensTemplates,
      lensModes,
      onLensSelected,
      expansion,
      onFolderShown,
      hostArchived,
      returns,
    }),
    [
      app,
      inApp,
      client,
      filter,
      setFilter,
      only,
      apps,
      setApps,
      inScope,
      overlay,
      epoch,
      placedEpoch,
      reloadLists,
      refreshLists,
      folders,
      defaults,
      entries,
      actions,
      inbox,
      hasInbox,
      toast,
      teams,
      teamName,
      spaceName,
      viewerId,
      view,
      navigate,
      viewHref,
      itemHref,
      openItem,
      Link,
      renderThumbnail,
      renderItemMark,
      renderAppLogo,
      shareUrl,
      shareHost,
      inboxHost,
      onCreate,
      createChoices,
      renamingId,
      dialog,
      helpHref,
      heroWords,
      onHome,
      onWorkspace,
      lensTemplates,
      lensModes,
      onLensSelected,
      expansion,
      onFolderShown,
      hostArchived,
      returns,
    ],
  );
  return (
    <Ctx.Provider value={value}>
      <PinsProvider client={client} toast={toast}>
        <DragProvider>
          <FilesProvider host={files} onOpener={onFileOpener}>
            {children}
          </FilesProvider>
        </DragProvider>
      </PinsProvider>
    </Ctx.Provider>
  );
}
