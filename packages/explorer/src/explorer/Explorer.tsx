'use client';

// <Explorer>: the One Explorer, the same in every app. The host renders it at its own /explorer, reads
// the view from its URL (viewFromLocation) and passes it in; the Explorer asks to go elsewhere through
// onNavigate and links items through itemHref, so it never touches the host's router. It opens on every app's
// items, the header's Which apps switch narrowing them to this app's (HeaderScope), and New makes this app's kind (in no
// app, the host's choice of every app's). It draws the page as
// livediagram's Explorer does: the host's header (with the search field in its middle), then the sidebar and the
// pane, Home's hero heading the pane beside the sidebar.

import { SpaceLayoutsContext } from './space-dash/space-layouts-context';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { APPS, type App } from '@liveworkspace/index-client';
import { EXPLORER_MAIN, EXPLORER_PANE } from '../ui/classes';
import { noteExplorerView } from '../ui/first-load';
import { useItemCount } from '../data/useItemCount';
import { useReturnCount } from '../data/useReturnToTab';
import { ToastProvider } from '../ui/Toasts';
import { LibraryHostProvider } from '../library/context';
import type { LibraryHostProps } from '../library/types';
import { explorerPath, ownSpaceView, withoutOwnSpace, sameView, type ExplorerView } from '../views';
import { useSpacesHere } from '@liveworkspace/ui/own-space';
import { appHasInbox } from '../inbox-apps';
import {
  ExplorerProvider,
  useExplorer as useExplorerContext,
  type NavigateOptions,
} from './context';
import { ExplorerDialogs } from './Dialogs';
import { useSyncPlaces } from './this-browser-space/useSyncPlaces';
import { HomeHero } from './HomeHero';
import { HomePane } from './HomePane';
import {
  GalleryView,
  ItemsPane,
  OwnBrandPane,
  InboxPane,
  ThisBrowserPane,
  InvitesPane,
  OrganisationPane,
  MyWorkPeople,
  MyWorkUsage,
  OfflineArchivePane,
  OfflineTrashPane,
  preloadExplorerPanesWhenIdle,
  SectionsDrawer,
  ShapeLibrariesView,
  SpaceDashboard,
  SpacePage,
  WalkthroughsView,
} from './lazy-panes';
import { useOwnUsage } from './space-tabs/own-usage';
import { useOwnPeople } from './space-tabs/own-people';
import { moveFilesCount, spaceTabOfView } from './space-tabs/space';
import { useSteadyTabSwitch } from './space-tabs/steady';
import { SearchField } from './SearchField';
import { HeaderScope } from './HeaderScope';
import { Sidebar } from './Sidebar';
import { SectionsBar } from './PhoneSections';
import { useHeroPresence } from './useHeroPresence';
import { ContainingFolderProvider } from './containing-folder';
import { arrivalKeyOf, DeleteArrivalContext } from './delete-arrival';
import { HostExtrasProvider } from './host';
import { useThisBrowserItems } from './ThisBrowser';
import { WelcomeProvider } from '../welcome/context';
import { WorkKinds, type StartHref } from '../hero/WorkKinds';
import { ExtrasProvider } from './extras';
import { useIntentPrefetch } from './use-intent-prefetch';
import { TeamsProvider, useTeams } from '../teams/context';
import { withDriveMarks } from '../drive/DriveMarks';
// Only while Google refuses a grant the person gave, which a Drive read says after the page is up.
const DriveReconnectBanner = lazy(() =>
  import('../drive/DriveReconnectBanner').then((m) => ({ default: m.DriveReconnectBanner })),
);
// Shown once, to someone whose space has just taken a name.
const OwnSpaceNameNotice = lazy(() =>
  import('./OwnSpaceNameNotice').then((m) => ({ default: m.OwnSpaceNameNotice })),
);
import { FileDropGuard } from '../files/FileDrop';
import { filesOfSpaceView } from '../files/href';
import { UploadsCorner } from '../files/uploads/UploadsCorner';
import { useDriveMarks } from '../drive/useDriveMarks';
import { toReconnect } from '../drive/sync-state';
import { DriveSyncProvider, LazyDriveSyncButton } from '../drive/drive-context';
import { quoted } from '../quoted';
import { moveTrashCount, trashKeyOfItem } from '../data/trash-count';
import { APPS_PARAM, withApps } from './apps-param';
import { useHeroHidden } from './explorer-prefs';
import type { ExplorerProps } from './explorer-props';
export { type ExplorerProps } from './explorer-props';

export function Explorer({
  gallery,
  shapeLibraries,
  walkthroughs,
  imports,
  itemMenu,
  history,
  spaces,
  teamsHost,
  ...props
}: ExplorerProps) {
  return (
    <ToastProvider viewerId={props.viewerId}>
      <LibraryHostProvider
        gallery={gallery}
        shapeLibraries={shapeLibraries}
        walkthroughs={walkthroughs}
        imports={imports}
        itemMenu={itemMenu}
        history={history}
        spaces={spaces}
      >
        {/* The page reads the person's teams as it opens: the Invites badge and member counts. */}
        <TeamsProvider
          host={teamsHost}
          signedIn={props.signedIn ?? true}
          tokenTeams={props.teams}
          eager
        >
          <ExplorerInner {...props} />
        </TeamsProvider>
      </LibraryHostProvider>
    </ToastProvider>
  );
}

function ExplorerInner({
  app,
  inApp = true,
  client,
  view: askedView,
  onNavigate,
  itemHref,
  onCreate,
  newApps,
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
  toolbar,
  header,
  footer,
  onOpenSearch,
  onPrepareSearch,
  startHref,
  heroWords,
  heroHidden: controlledHeroHidden,
  onHideHero,
  spaceLayouts,
  helpHref,
  trashedOnArrival,
  archivedOnArrival,
  arrivedItem,
  onHome,
  onWorkspace,
  onOrganise,
  lensTemplates,
  lensModes,
  defaultFolderOptions,
  onFolderShown,
  onLensSelected,
  welcome,
  sidebarLinks,
  thisBrowser,
  arrivalNotice,
  homeCard,
  accounts,
  signedIn,
  signInHref,
  signUpHref,
  prefetchThumbnail,
  prefetchItem,
  onViewToggled,
  files,
}: Omit<ExplorerProps, keyof LibraryHostProps | 'teamsHost'>) {
  // An app with no Inbox (appHasInbox) opens Home at the Inbox's address, an old link or a bookmark.
  // The reader's own space opens at the addresses it always had, whoever's link named it by its id.
  const { own, none } = useSpacesHere();
  const ownId = own?.converted ? own.id : null;
  const { teams: shownTeams, myTeams } = useTeams();
  const instead = none ? (myTeams?.defaultSpace?.id ?? shownTeams[0]?.id ?? null) : null;
  const view = useMemo<ExplorerView>(
    () =>
      askedView.kind === 'inbox' && !appHasInbox(app)
        ? { kind: 'home' }
        : withoutOwnSpace(ownSpaceView(askedView, ownId), instead),
    [askedView, app, ownId, instead],
  );
  // Said once: the name their space took (own-space.md "Its name").
  const renamed = myTeams?.own?.renamed === true;
  const [heroHidden, hideHero] = useHeroHidden(
    app,
    controlledHeroHidden,
    onHideHero,
    viewerId ?? null,
  );
  // Which apps' items the lists show: every app's each time the Explorer opens, never remembered between visits
  // (one-explorer.md "Which apps"); kept while the person moves from page to page.
  const [apps, setApps] = useAppsInAddress();
  const heroOnHome = view.kind === 'home' && !heroHidden;
  const hero = useHeroPresence(heroOnHome);
  // The phone's sidebar drawer, open for the view it was opened on: any change of view (a pick, Back, an address)
  // closes it, with no effect to run.
  const viewKey = explorerPath(view);
  // Only the view the Explorer opens on fans in (ui/first-load.ts): any other uses the fan-in up.
  noteExplorerView(viewKey);
  const [navOpenAt, setNavOpenAt] = useState<string | null>(null);
  const navOpen = navOpenAt === viewKey;
  // The view an editor's delete landed on (delete-arrival.ts), taken when its Undo is handed over (by the item's id, so
  // a host that builds the handoff anew each render takes it once).
  const handed = trashedOnArrival?.id ?? null;
  const [deleteArrival, setDeleteArrival] = useState(() => ({
    handed,
    key: handed ? arrivalKeyOf(view) : null,
  }));
  if (deleteArrival.handed !== handed)
    setDeleteArrival({ handed, key: handed ? arrivalKeyOf(view) : null });
  const drawerId = useId();
  const navigate = useCallback(
    (v: ExplorerView, href: string, options?: NavigateOptions) => {
      setNavOpenAt(null);
      // The page moved to names the chosen apps too, so a reload there, its link and Back keep them.
      const to = withApps(href, apps);
      if (options) onNavigate(v, to, options);
      else onNavigate(v, to);
    },
    [onNavigate, apps],
  );
  const openNav = useCallback(() => {
    void SectionsDrawer.preload();
    void ItemsPane.preload();
    setNavOpenAt(viewKey);
  }, [viewKey]);
  const closeNav = useCallback(() => setNavOpenAt(null), []);
  // Work made or synced in an app's own tab shows when the person comes back here (one-explorer.md "Coming back to the
  // page"): one count, so the page's reads go out together and Home's stay one request.
  const returns = useReturnCount();
  const driveMarks = useDriveMarks(drive);
  const reconnect = toReconnect(driveMarks);
  // An item's link pointed at or focused: the host fetches ahead what opening it needs (use-intent-prefetch.ts).
  const root = useRef<HTMLDivElement>(null);
  // A switch between a space's tabs never moves the page (space-tabs/steady.ts, Work Tracker 1719).
  const paneRef = useRef<HTMLElement>(null);
  useSteadyTabSwitch(paneRef, view);
  useIntentPrefetch(root, prefetchItem);
  // What Open Containing Folder would open is on show already: the row is hidden.
  // Keyed on the view's place, so a host that builds a new view object each render keeps the same function.
  const here = useCallback(
    (place: ExplorerView) => sameView(place, view),
    // oxlint-disable-next-line react/exhaustive-deps -- `view` is read through `viewKey`
    [viewKey],
  );
  const renderItemMark = useMemo(
    () => withDriveMarks(hostItemMark, driveMarks),
    [hostItemMark, driveMarks],
  );
  const extras = useMemo(
    () => ({
      sidebarLinks: sidebarLinks ?? [],
      thisBrowser: thisBrowser ?? null,
      ...(onOpenSearch ? { openSearch: onOpenSearch } : {}),
      ...(onPrepareSearch ? { prepareSearch: onPrepareSearch } : {}),
    }),
    [sidebarLinks, thisBrowser, onOpenSearch, onPrepareSearch],
  );
  return (
    <SpaceLayoutsContext.Provider value={spaceLayouts ?? null}>
      <ExplorerProvider
        app={app}
        inApp={inApp}
        client={client}
        apps={apps}
        setApps={setApps}
        view={view}
        onNavigate={navigate}
        itemHref={itemHref}
        onCreate={onCreate}
        newApps={newApps}
        onOpenItem={onOpenItem}
        Link={Link}
        basePath={basePath}
        teams={shownTeams}
        viewerId={viewerId}
        renderThumbnail={renderThumbnail}
        renderItemMark={renderItemMark}
        renderAppLogo={renderAppLogo}
        shareUrl={shareUrl}
        shareHost={share}
        inboxHost={inboxHost}
        helpHref={helpHref}
        heroWords={heroWords}
        onHome={onHome}
        onWorkspace={onWorkspace}
        onOrganise={onOrganise}
        lensTemplates={lensTemplates}
        lensModes={lensModes}
        defaultFolderOptions={defaultFolderOptions}
        onFolderShown={onFolderShown}
        files={files}
        onLensSelected={onLensSelected}
        returns={returns}
      >
        <DriveSyncProvider host={drive} marks={driveMarks}>
          <ExtrasProvider
            accounts={accounts}
            signedIn={signedIn}
            signInHref={signInHref}
            signUpHref={signUpHref}
            prefetchThumbnail={prefetchThumbnail}
            onViewToggled={onViewToggled}
          >
            <HostExtrasProvider value={extras}>
              <WelcomeProvider welcome={welcome} active={view.kind === 'home'}>
                {/* The item an editor's door came from, or Open Containing Folder's, marked in its place. */}
                <ContainingFolderProvider here={here} arrived={arrivedItem}>
                  <div ref={root} data-explorer="" className="flex min-w-0 flex-1 flex-col">
                    {/* The header and, on a phone, the sections bar under it: one sticky block, so they stay at the top
                  together as the page scrolls, never overlapping, whatever the host's header measures. */}
                    <div data-explorer-top="" className="sticky top-0 z-40 shrink-0">
                      {header ? (
                        header({
                          search: heroOnHome ? null : <BarSearch toolbar={toolbar} />,
                          scope: <HeaderScope />,
                        })
                      ) : heroOnHome && !inApp ? null : (
                        // A banner landmark, as a host's header is: the Which apps switch beside the box is in one.
                        <header className="flex h-12 shrink-0 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur dark:border-slate-700 dark:bg-slate-900/85">
                          {/* A `search` container, as a host's slot is: the bar leaves it when its square won't fit. */}
                          <div className="@container/search min-w-0 flex-1 sm:mx-auto sm:max-w-md">
                            {heroOnHome ? null : <BarSearch toolbar={toolbar} />}
                          </div>
                          <HeaderScope />
                        </header>
                      )}
                      <SectionsBar open={navOpen} drawerId={drawerId} onOpen={openNav} />
                    </div>
                    <main className={EXPLORER_MAIN}>
                      {/* No box: the tree sits on the page. Hidden on a phone, where the drawer holds it. It stays on screen
                    as the pane scrolls: the aside itself is sticky (a sticky child of an aside no taller than it never
                    sticks), just under the header, no taller than the screen less the header and the bottom bar, and
                    a long tree scrolls inside it. */}
                      <aside
                        className="sticky top-24 hidden max-h-[calc(100dvh-9.5rem)] w-64 shrink-0 self-start overflow-y-auto overscroll-contain [scrollbar-width:thin] sm:block"
                        aria-label="Sections"
                        // A list's code, should the page not yet have been idle: a pointer or focus reaching the sections
                        // fetches it before the press (lazy-panes.ts ItemsPane).
                        onPointerEnter={preloadLists}
                        onFocus={preloadLists}
                      >
                        <div className="px-1 py-1">
                          <Sidebar />
                        </div>
                      </aside>
                      {navOpen ? <SectionsDrawer id={drawerId} onClose={closeNav} /> : null}
                      <section ref={paneRef} className={EXPLORER_PANE}>
                        {/* Home's hero heads the pane, beside the sidebar (owner, 2026-11-24): a band of its own on a
                      phone, flush to the screen's edges, and a rounded panel from `sm`. */}
                        {hero.mounted ? (
                          <div
                            data-home-hero-fold={hero.open ? 'open' : 'closed'}
                            inert={!hero.open}
                            aria-hidden={!hero.open || undefined}
                            className={`grid transition-[grid-template-rows,opacity,margin] duration-long ease-out motion-reduce:transition-none ${
                              hero.open
                                ? '-mx-4 -mt-8 mb-6 grid-rows-[1fr] opacity-100 sm:mx-0 sm:mt-0 sm:mb-8'
                                : 'grid-rows-[0fr] opacity-0'
                            }`}
                          >
                            <div className="min-h-0 overflow-hidden">
                              <HeroWithCount startHref={startHref} onHide={hideHero} />
                            </div>
                          </div>
                        ) : null}
                        {renamed ? (
                          <Suspense fallback={null}>
                            <OwnSpaceNameNotice />
                          </Suspense>
                        ) : null}
                        <DeleteArrivalContext.Provider value={deleteArrival.key}>
                          <Pane view={view} hero={heroOnHome} homeCard={homeCard} />
                        </DeleteArrivalContext.Provider>
                      </section>
                    </main>
                    {reconnect ? (
                      <Suspense fallback={null}>
                        <DriveReconnectBanner space={reconnect} />
                      </Suspense>
                    ) : null}
                  </div>
                  {/* The host's bottom bar, with Google Drive's sync icon left of its Settings (drive.md "The
                      Explorer's sync indicator"): inside the Drive state, so the icon reads it. */}
                  {footer?.({ sync: LazyDriveSyncButton })}
                </ContainingFolderProvider>
              </WelcomeProvider>
              {/* Inside the host's extras: Offline's dialogs run its verbs. */}
              <ExplorerDialogs />
              <FileDropGuard />
              {files ? <PageUploads /> : null}
              <SyncPlaces />
            </HostExtrasProvider>
            {trashedOnArrival ? <ArrivalUndo trashed={trashedOnArrival} /> : null}
            {archivedOnArrival ? (
              <ArrivalNotice
                text={`Moved ${quoted(archivedOnArrival.title || 'Untitled')} to Archived.`}
                tone="success"
              />
            ) : null}
            {arrivalNotice ? <ArrivalNotice text={arrivalNotice} tone="warning" /> : null}
          </ExtrasProvider>
        </DriveSyncProvider>
      </ExplorerProvider>
    </SpaceLayoutsContext.Provider>
  );
}

/** Fetches the lists' code (lazy-panes.ts ItemsPane). Never rejects. */
function preloadLists() {
  void ItemsPane.preload();
}

/** The page's uploads in its corner; Manage Files opens the space's files, where they are deleted. */
function PageUploads() {
  const { navigate } = useExplorerContext();
  const manage = useCallback(
    (teamId: string | null) => navigate(filesOfSpaceView(teamId)),
    [navigate],
  );
  return <UploadsCorner onManageFiles={manage} />;
}

/** Moves a handed-over Sync to the place it was asked for, once the index has it (useSyncPlaces). */
function SyncPlaces() {
  useSyncPlaces();
  return null;
}

/** The Trash toast for an item trashed before the page opened, with its Undo; offered once per item. */
function ArrivalUndo({ trashed }: { trashed: { id: string; title: string | null } }) {
  const { client, toast, reloadLists } = useExplorerContext();
  const offered = useRef<string | null>(null);
  useEffect(() => {
    if (offered.current === trashed.id) return;
    offered.current = trashed.id;
    const name = trashed.title || 'Untitled';
    toast.show(`Moved ${quoted(name)} to the Trash.`, {
      action: {
        label: 'Undo',
        run: () =>
          void client.restoreItem(trashed.id).then(
            ({ item }) => {
              // Out of its space's Trash and back in its Files, as the Explorer's own Restore moves them: the
              // Trash tab, counted from a read made after the editor's delete, goes once it is empty again.
              moveTrashCount(client, trashKeyOfItem(item), -1);
              moveFilesCount(client, item, 1);
              reloadLists();
              toast.show(`${quoted(name)} restored.`, { tone: 'success' });
            },
            () => toast.error(`Couldn’t restore ${quoted(name)}. It is in the Trash.`),
          ),
      },
    });
  }, [trashed, client, toast, reloadLists]);
  return null;
}

/** The host's word on arrival, said once: a warning (a revoked link), or the item it archived on the way here. */
function ArrivalNotice({ text, tone }: { text: string; tone: 'warning' | 'success' }) {
  const { toast } = useExplorerContext();
  const said = useRef<string | null>(null);
  useEffect(() => {
    if (said.current === text) return;
    said.current = text;
    // A revoked link is a warning: the person lost access to something, which is news, not their mistake.
    toast.show(text, { tone });
  }, [text, tone, toast]);
  return null;
}

/** The header's field, with the host's own controls beside it. */
function BarSearch({ toolbar }: { toolbar?: ReactNode }) {
  if (!toolbar) return <SearchField />;
  return (
    <div className="flex items-center gap-2">
      <SearchField />
      {toolbar}
    </div>
  );
}

/** The hero with My Work's count: asked for only while the hero is in the page. */
function HeroWithCount({ startHref, onHide }: { startHref?: StartHref; onHide: () => void }) {
  const { client, app, epoch, only, apps, returns } = useExplorerContext();
  const indexed = useItemCount(client, true, epoch, only, returns);
  // What this browser keeps is the person's too, and Most Used and Recent lists it: the pill counts it beside the index's.
  const { live: local } = useThisBrowserItems();
  const items = useMemo(
    () => (indexed && local.length ? { ...indexed, count: indexed.count + local.length } : indexed),
    [indexed, local.length],
  );
  // What the ticked apps make (all of them on All Apps), the same set on a first run as on any other visit.
  const kinds = useMemo(
    () => <WorkKinds app={app} apps={apps} startHref={startHref} />,
    [app, apps, startHref],
  );
  return <HomeHero items={items} kinds={kinds} onHide={onHide} />;
}

const OFFLINE = { offline: true } as const;
const MY_WORK = { team: null } as const;

/** My Work's Usage tab (one-explorer.md "A space's tabs", Work Tracker 1633): its page while usage can be shown or the
 *  service has yet to answer; else its address gives way to My Work's Files, as a team's Usage link lands on its Files. */
function OwnUsagePane() {
  const { navigate } = useExplorerContext();
  const gone = useOwnUsage() === null;
  useEffect(() => {
    if (gone) navigate({ kind: 'all' }, { replace: true });
  }, [gone, navigate]);
  if (gone) return null;
  return (
    <SpacePage space={MY_WORK} tab="usage">
      <MyWorkUsage />
    </SpacePage>
  );
}

/** The own space's People tab (one-explorer.md "My Work's People"): its page wherever it can be shown; else its address
 *  gives way to the space's Files. Once the space is an ordinary one its page draws its own People, as any space's. */
function OwnPeoplePane() {
  const { navigate } = useExplorerContext();
  const can = useOwnPeople();
  useEffect(() => {
    if (!can) navigate({ kind: 'all' }, { replace: true });
  }, [can, navigate]);
  if (!can) return null;
  return (
    <SpacePage space={MY_WORK} tab="people">
      <MyWorkPeople />
    </SpacePage>
  );
}

function Pane({
  view,
  hero,
  homeCard,
}: {
  view: ExplorerView;
  hero: boolean;
  homeCard?: ReactNode;
}) {
  // The other sections' code, fetched once the page is idle so a move to one draws at once (lazy-panes.ts).
  useEffect(() => preloadExplorerPanesWhenIdle(), []);
  switch (view.kind) {
    case 'home':
      return <HomePane hero={hero} card={homeCard} />;
    case 'inbox':
      return <InboxPane />;
    case 'invites':
      return <InvitesPane />;
    case 'organisation':
      return <OrganisationPane organisationId={view.id} tab={view.tab} />;
    case 'usage':
      return <OwnUsagePane />;
    case 'people':
      return <OwnPeoplePane />;
    // A space's Dashboard (one-explorer.md "A space's Dashboard"): My Work's, and a team's at its own address. A team's
    // People, Brand (in its Assets), Usage and Audit Log are drawn by its page; the Dashboard stands as its content, so a tab the reader
    // can't see (Usage with Pro off, the Audit Log for a Member) lands on it.
    case 'dashboard':
    case 'team': {
      if (view.kind === 'team' && (view.folderId || view.tab === 'files'))
        return <ItemsPane view={view} />;
      const team = view.kind === 'team' && !view.own ? view.id : null;
      return (
        <SpacePage space={{ team }} tab={spaceTabOfView(view)?.tab ?? 'dashboard'}>
          <SpaceDashboard team={team} />
        </SpacePage>
      );
    }

    // A space's Assets tab, one kind at a time, and Offline's own tabs (one-explorer.md "A space's tabs"): the space's
    // page around them. My Work's and a team's Files and Trash draw theirs in ItemsPane, which counts the list.
    case 'gallery':
    case 'shape-libraries':
    case 'walkthroughs': {
      const team = view.team ?? null;
      return (
        <SpacePage space={{ team }} tab="assets">
          {view.kind === 'gallery' ? (
            <GalleryView team={team} at={view.at ?? null} />
          ) : view.kind === 'shape-libraries' ? (
            <ShapeLibrariesView team={team} />
          ) : (
            <WalkthroughsView team={team} />
          )}
        </SpacePage>
      );
    }
    case 'brand':
      return (
        <SpacePage space={{ team: null }} tab="assets">
          <OwnBrandPane />
        </SpacePage>
      );
    case 'offline':
      // A folder too, under Offline's head and tabs (one-explorer.md "A folder keeps its space's head").
      return (
        <SpacePage space={OFFLINE} tab="files">
          <ThisBrowserPane folder={view.folder ?? null} inSpacePage />
        </SpacePage>
      );
    case 'archived':
      // Offline's Archive is this browser's own; every other is an index list.
      return view.offline ? (
        <SpacePage space={OFFLINE} tab="archive">
          <OfflineArchivePane />
        </SpacePage>
      ) : (
        <ItemsPane view={view} />
      );
    case 'trash':
      // Offline's Trash is this browser's own; My Work's and a team's are index lists.
      return view.offline ? (
        <SpacePage space={OFFLINE} tab="trash">
          <OfflineTrashPane />
        </SpacePage>
      ) : (
        <ItemsPane view={view} />
      );
    default:
      return <ItemsPane view={view} />;
  }
}

/** The apps the header's Which apps chose, kept in the address (`?apps=livediagram,liveplanner`) so a reload, a link
 *  and Back keep them; All Apps when the address names none (one-explorer.md "Which apps", owner 2026-12-12). */
function useAppsInAddress(): [readonly App[] | null, (apps: readonly App[] | null) => void] {
  const read = (): readonly App[] | null => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get(APPS_PARAM);
    if (!raw) return null;
    const chosen = APPS.filter((a) => raw.split(',').includes(a));
    return chosen.length === 0 || chosen.length === APPS.length ? null : chosen;
  };
  const [apps, setState] = useState<readonly App[] | null>(read);
  useEffect(() => {
    const onPop = () => setState(read());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const set = useCallback((next: readonly App[] | null) => {
    const value = next && next.length > 0 && next.length < APPS.length ? next : null;
    setState(value);
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(APPS_PARAM, value.join(','));
    else url.searchParams.delete(APPS_PARAM);
    window.history.replaceState(null, '', url.toString());
  }, []);
  return [apps, set];
}
