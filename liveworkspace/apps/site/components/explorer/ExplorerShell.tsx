'use client';

// The Explorer on liveworkspace.app (liveworkspace/docs/specs/010-site/site.md "The Explorer"): the shared Explorer
// (@liveworkspace/explorer) once, for every app, instead of at each app's /explorer. Mounted by app/explorer's
// layout, so a list already loaded stays loaded from view to view.
//
// It asks the index as the person: the signed-in account, or this browser's guest (lib/explorer/token.ts). It wears
// the colours and logo of the app the person came from (`?from=` or the referrer), opens on every app's items with the
// header's Which apps switch narrowing them to that app's (none in no app; Work Tracker 1671), and sends
// every item, New and template back to its own app (lib/explorer/host.ts). The Settings panel opens over it in place
// (`?settings=`, the bar, the account menu).
//
// No app serves it: an app's `/explorer/…` redirects here (one-explorer.md "One Explorer, on liveworkspace.app"), and
// what an app keeps Offline is listed from the pointers it sends (lib/explorer/offline-pointers.ts). Teams are made
// and run in place, over liveworkspace's account API (createTeamsHost with accountFetch).
//
// Under it all, the bottom bar the apps' Explorers had (ExplorerBottomBar.tsx): Search, which opens the Search panel
// (loaded only when first wanted), Google Drive's sync icon (the Explorer draws the bar through its `footer`, handing it
// the icon), Settings and Appearance. The header's and Home's hero's search boxes open the same
// panel (Work Tracker 1574).

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  createExplorerAccounts,
  createTeamsHost,
  Explorer,
  ExplorerSkeleton,
  holdSearchFocus,
  preloadExplorerView,
  searchClosed,
  searchMoreFor,
  retiredAddressOf,
  sameSpacePage,
  ownSpaceView,
  viewFromLocation,
  type ExplorerView,
  type NavigateOptions,
  type Placement,
  type RenderAppLogo,
  type WelcomeManifest,
  type WelcomeOptions,
} from '@liveworkspace/explorer';
import type { FilesHost } from '@liveworkspace/explorer/files';
import { fileIdOf } from '@/lib/explorer/file-address';
import { createIndexClient } from '@liveworkspace/index-client';
import { useSearchShortcut } from '@liveworkspace/explorer/search-shortcut';
import { BrandMark } from '@livediagram/ui';
import {
  listedAppNames,
  isAppName,
  PLATFORM_SITE,
  siteOfApp,
  type AppName,
} from '@liveworkspace/sites';
import { signInHref, signUpHref } from '@/lib/accounts';
import { useSpacesHere } from '@liveworkspace/ui/own-space';
import { useSession } from '@/lib/session';
import { workspaceHref } from '@/lib/explorer/page-app';
import { WELCOME_PATH, welcomeHref } from '@/lib/onboarding';
import { explorerDrive } from '@/lib/drive/client';
import {
  ENDED_PARAM,
  helpHrefFor,
  itemHref,
  keepFrom,
  keptApp,
  defaultFolderOptionsFor,
  lensTemplatesFor,
  newItemHref,
  platformHelpHref,
  startHref,
  rememberApp,
  shareUrl,
  type Arrival,
} from '@/lib/explorer/host';
import {
  accountFetch,
  teamsOfToken,
  workspaceToken,
  type WorkspaceIdentity,
} from '@/lib/explorer/token';
import { inboxActions, inboxHost, inboxHostFor } from '@/lib/explorer/inbox';
import { everyAppLibrary, libraryHosts } from '@/lib/explorer/library';
import { importsHost } from '@/lib/explorer/imports';
import { trackExplorerDailyReturn } from '@/lib/explorer/daily-return';
import { renewIdentity } from '@/lib/explorer/new-team';
import { useExplorerSettings } from '@/lib/explorer/settings';
import { COMMUNITY_SHARE_APPS, shareHostFor } from '@/lib/explorer/share';
import { useCommunityAppsOn } from '@/lib/explorer/community-apps';
import {
  setExplorerSender,
  trackHome,
  trackInbox,
  trackLens,
  trackOrganise,
  trackViewToggled,
  trackWelcome,
  trackWelcomeOpened,
  trackWorkspace,
} from '@/lib/explorer/telemetry';
import { prefetchPreview, renderPreview } from '@/lib/explorer/previews';
import { prefetchItem } from '@/lib/explorer/item-prefetch';
import { loadPlatformWelcome, loadWelcome } from '@/lib/explorer/welcome';
import { ExplorerBottomBar, EXPLORER_FLOOR } from './ExplorerBottomBar';
import { SiteSubscription } from '@/components/subscription/SiteSubscription';
import { ExplorerHeader } from './ExplorerHeader';
import {
  ARCHIVED_PARAM,
  FALLBACK_APP,
  forgetLanding,
  landingNow,
  noSubscribe,
  TITLE_PARAM,
  TRASHED_PARAM,
} from './explorer-landing';
import { loadSettings, useExplorerSettingsPanel } from './useExplorerSettingsPanel';
import { useExplorerThisBrowser } from './useExplorerThisBrowser';
import { useOfflinePointers } from '@/lib/explorer/offline-pointers';
import { useFileAddress } from './useFileAddress';
import { FileNotFound } from './FileNotFound';
import { useItemArrival } from './useItemArrival';
import { ExplorerUnreachable } from './ExplorerUnreachable';
import { explorerPath, linkKeeping } from './explorer-link';
import { useExplorerIdentity } from './useExplorerIdentity';
import { pickDefaultSpace } from '@/lib/explorer/pick-default-space';
import { takeInviteFromAddress } from '@/lib/invited-address';

// The apps New offers. One array, so a render never hands the Explorer a new one.
const NEW_APPS = listedAppNames('elsewhere');

/** The account the Explorer last sent this tab to a due welcome for. */
const WELCOME_DETOUR_KEY = 'lw.welcome-detour';

// The Search panel and its entries: fetched when Search is pointed at or pressed, never with the page.
const loadSearch = () => import('./ExplorerSearch');
// Finish setting up: only while the first-run setup is due, so its card lands when it is (site.md "Performance and limits").
const SetupCard = lazy(() => import('./SetupCard').then((m) => ({ default: m.SetupCard })));
const ExplorerSearch = lazy(loadSearch);
// The Settings panel: fetched when Settings is pointed at or pressed (or `?settings=` opens it).
const SiteSettingsDialog = lazy(loadSettings);
// The toasts and the Drive reconnect notice stand on the bottom bar.
const FLOOR = { '--explorer-floor': EXPLORER_FLOOR } as CSSProperties;

// The apps' logos: each app's prism in its accent, and liveworkspace's own (the Wordmark's) for the switch's All Apps.
const renderAppLogo: RenderAppLogo = (app) => (
  <BrandMark accentColor={app === 'all' ? PLATFORM_SITE.accent : siteOfApp(app).accent} />
);

const client = createIndexClient({ getToken: workspaceToken, pickSpace: pickDefaultSpace });
// The person's own accounts routes on this origin: people's names (owners, who did what, one cache; a guest's too),
// and, signed in, a team's members and count and the invitations waiting. On an app's address, through its router
// with the page's token (accountFetch).
const accounts = createExplorerAccounts({ fetch: accountFetch });
// The person's teams, made and run in place: the account API on this origin, or through the app's router with the
// page's token on an app's address (accountFetch). The list is read once as the page opens; a team's members only
// when its view opens.
const identityRenewed = new Set<(identity: WorkspaceIdentity) => void>();
const teamsHost = createTeamsHost({
  fetch: accountFetch,
  // A team made, joined, renamed, left or deleted: the token is read again, so it names the teams as they now are.
  onTeamsChanged: async () => {
    const identity = await renewIdentity();
    if (identity) for (const set of identityRenewed) set(identity);
  },
});

const NO_ARRIVAL: Arrival = { app: null, via: null };
const NO_LOCAL: readonly [] = [];

export function ExplorerShell() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const session = useSession();
  // Decided once per visit, and kept on every later move inside the Explorer as `?from=`. Null while prerendered.
  const landed = useSyncExternalStore(noSubscribe, landingNow, () => null);
  const stay = landed && landed.leave === null ? landed : null;
  const ready = stay !== null;
  const arrived = stay?.arrived ?? NO_ARRIVAL;
  // The app every move inside the Explorer keeps on the address, so a reload of a later page stays in it.
  const kept = keptApp(arrived);
  const ExplorerLink = useMemo(() => linkKeeping(kept), [kept]);
  const notice = stay?.notice ?? null;
  const trashed = stay?.trashed ?? null;
  const archived = stay?.archived ?? null;

  // Arrival's effects: going on elsewhere, remembering the app, and dropping what the address handed over.
  useEffect(() => {
    if (!landed) return;
    if (landed.leave !== null) {
      window.location.replace(landed.leave);
      return;
    }
    if (landed.arrived.app) rememberApp(landed.arrived.app);
    // Taken once: a reload doesn't say it again.
    if (landed.strip) {
      const url = new URL(window.location.href);
      for (const key of [ENDED_PARAM, TRASHED_PARAM, ARCHIVED_PARAM, TITLE_PARAM])
        url.searchParams.delete(key);
      window.history.replaceState(null, '', url);
    }
  }, [landed]);
  useEffect(() => forgetLanding, []);

  // The person, asked once the page knows where it is, within a bounded wait (useExplorerIdentity).
  const {
    identity,
    setIdentity,
    failed,
    retry: retryIdentity,
  } = useExplorerIdentity({ ready, sessionState: session.state });

  // In no app (liveworkspace.app reached from no app), every app's work shows; New makes the last app's kind.
  const app: AppName = arrived.app ?? stay?.lastApp ?? FALLBACK_APP;
  // Every event counts for the app the person came from, or liveworkspace.app in no app. Set as the page renders, so
  // the Explorer's first reports (its effects run before this component's) already count for the right one.
  setExplorerSender(arrived.app);
  // Home's banner (synced for an account) and whether events may be sent.
  const settings = useExplorerSettings(app, identity?.kind ?? null, identity?.sub ?? null);
  // On an app's own address, the app's returning visitor once the person is known, as its editor counts it (once a
  // day at most, whichever page opens first).
  // A sign-up through an app lands here with its welcome never opened: it opens once, on liveworkspace.app, coming back
  // to this page after (onboarding.md "Who sees it"). Once a tab, so a welcome that fails open never loops.
  const welcomeDue = settings.welcomeDue;
  const accountSub = identity?.kind === 'account' ? identity.sub : null;
  useEffect(() => {
    if (!welcomeDue || !accountSub) return;
    // Once per account in this tab: a new account signed up in a tab another used still gets its welcome.
    try {
      if (sessionStorage.getItem(WELCOME_DETOUR_KEY) === accountSub) return;
      sessionStorage.setItem(WELCOME_DETOUR_KEY, accountSub);
    } catch {
      return;
    }
    const here = window.location.pathname + window.location.search;
    window.location.assign(workspaceHref(welcomeHref(here)));
  }, [welcomeDue, accountSub]);
  const identityKind = identity?.kind ?? null;
  useEffect(() => {
    if (identityKind) trackExplorerDailyReturn(identityKind === 'account');
  }, [identityKind]);
  // Opened from an invitation email (`?invite=`): the token leaves the address bar, and someone signed out has the
  // invited address kept for the sign-up form (lib/invited-address.ts). Once the person is known.
  useEffect(() => {
    if (identityKind) void takeInviteFromAddress(identityKind !== 'account');
  }, [identityKind]);

  // A link that names the reader's own space by its id opens it at the addresses it always had.
  const { own } = useSpacesHere();
  const ownId = own?.converted ? own.id : null;
  const view: ExplorerView = useMemo(
    () => ownSpaceView(viewFromLocation(pathname, searchParams.toString()), ownId),
    [pathname, searchParams, ownId],
  );
  // A list's code is not in the page's first load (Home's is): landing on one fetches it now, beside the sign-in the
  // skeleton waits on, so the list draws as soon as the person is known (Work Tracker 1791).
  useEffect(() => preloadExplorerView(view), [view]);
  const onNavigate = useCallback(
    (next: ExplorerView, href: string, options?: NavigateOptions) => {
      const to = keepFrom(href, kept);
      if (options?.replace) router.replace(to, { scroll: false });
      // A move between one space's tabs keeps the page where it is: Next would scroll it to the top (Work Tracker 1719).
      else if (sameSpacePage(view, next)) router.push(to, { scroll: false });
      else router.push(to);
    },
    [router, kept, view],
  );
  // New makes the chosen app's kind, where the page offers every app's (newApps), else this app's.
  const onCreate = useCallback(
    (placement: Placement, chosen?: AppName, variant?: string) =>
      window.location.assign(newItemHref(chosen ?? app, placement, variant)),
    [app],
  );
  const teams = useMemo(() => teamsOfToken(identity?.token ?? null), [identity]);
  // In no app the Explorer mixes every app's work: Help is liveworkspace.app's own Explorer articles, never one app's
  // (the last app's) as if it were the platform's.
  const helpHref = useMemo(
    () => (arrived.app ? helpHrefFor(arrived.app) : platformHelpHref),
    [arrived.app],
  );
  // The app's Image Gallery, Shape Libraries and Walkthroughs, where it keeps them; in no app, every app's (stable
  // per app).
  const library = arrived.app ? libraryHosts(app) : everyAppLibrary(app);
  // Its "Import from" sources, each opening the app's /import page (stable per app).
  const imports = importsHost(app);

  // In no app (liveworkspace.app reached from no app) the page is liveworkspace's own: its first run greets to
  // liveworkspace and offers every app's starts (one-explorer.md).
  const inNoApp = !arrived.app;
  // Home's first run: the app's starts, loaded only once Home finds nothing.
  const [loaded, setLoaded] = useState<{ app: AppName; manifest: WelcomeManifest } | null>(null);
  const onFirstRun = useCallback(() => {
    void (inNoApp ? loadPlatformWelcome(app) : loadWelcome(app)).then(
      (manifest) => manifest && setLoaded({ app, manifest }),
    );
  }, [app, inNoApp]);
  const signedIn = identity?.kind === 'account';
  // Google Drive's marks, the bottom bar's sync icon, each space's Sync Enabled pill and card, and the reconnect notice,
  // for an account (a guest has no space to sync).
  const drive = useMemo(() => (signedIn ? explorerDrive() : null), [signedIn]);
  // Signing in comes back here: through the app's own sign-in on its address.
  const explorerSignInHref = signInHref(pathname || '/explorer');
  // Making an account comes back here the same way (Invites offers it beside Sign In).
  const explorerSignUpHref = signUpHref(pathname || '/explorer');
  // After a change to the person's teams the renewed token lists them as they now are.
  useEffect(() => {
    identityRenewed.add(setIdentity);
    return () => {
      identityRenewed.delete(setIdentity);
    };
  }, [setIdentity]);
  const welcome: WelcomeOptions = useMemo(
    () => ({
      manifest: loaded?.app === app ? loaded.manifest : null,
      onFirstRun,
      signedIn,
      signInHref: explorerSignInHref,
      onSelected: trackWelcome,
      onOpened: trackWelcomeOpened,
    }),
    [loaded, app, onFirstRun, signedIn, explorerSignInHref],
  );
  // The Community tab, for the apps with one (APP_ITEMS[app].share.communityPath),
  // for an account and for a guest (who sees Sign In to Share). Each app is asked whether its Community is on the
  // first time one of its items is shared.
  const communityOn = useCommunityAppsOn(COMMUNITY_SHARE_APPS, !!identity);
  const accountName = session.state === 'in' ? session.name : null;
  const share = useMemo(
    () =>
      shareHostFor(
        app,
        identity ? { id: identity.sub, name: accountName, guest: !signedIn } : null,
        communityOn,
        explorerSignInHref,
      ),
    [app, signedIn, identity, accountName, communityOn, explorerSignInHref],
  );
  // The Inbox for the person reading (lib/explorer/inbox.tsx).
  const viewerId = identity?.sub ?? null;
  const inbox = useMemo(
    () =>
      inboxHostFor({ ...inboxHost, onTelemetry: trackInbox, actions: inboxActions() }, viewerId),
    [viewerId],
  );
  // Offline: this origin can't read what an app keeps in its own storage, so the pointers the apps send
  // (one-explorer.md "Offline on liveworkspace.app").
  const pointers = useOfflinePointers(client, viewerId);
  const thisBrowser = useExplorerThisBrowser(signedIn, pointers);

  // An editor's door from an open item: the place that holds it, then the item marked there (useItemArrival).
  const viewer = useMemo(
    () => (identity ? { id: identity.sub, teamIds: teams.map((team) => team.id) } : null),
    [identity, teams],
  );
  // A file open over the page, at an address of its own (useFileAddress).
  const file = useFileAddress({ pathname, view, viewer, client, kept });
  const replaceTo = useCallback(
    (href: string) => router.replace(keepFrom(href, kept), { scroll: false }),
    [router, kept],
  );
  // An older link's address (a team's `tab=brand`) is replaced in place with the view's own, no history entry and no
  // scroll, so the address bar names where the page now is (Work Tracker 1720).
  const retired = retiredAddressOf(pathname, searchParams.toString());
  useEffect(() => {
    if (retired) replaceTo(retired);
  }, [retired, replaceTo]);
  const itemArrival = useItemArrival({
    item: stay?.item ?? null,
    viewer,
    client,
    // Offline's items, the pointers' once read: a door from an Offline item opens Offline.
    local: thisBrowser ? thisBrowser.items : NO_LOCAL,
    localReady: pointers.loaded,
    view: file.view,
    replace: replaceTo,
  });
  const filesHost = useMemo<FilesHost>(
    () => ({
      getToken: workspaceToken,
      signedIn: identityKind ? identityKind === 'account' : undefined,
      signInHref: explorerSignInHref,
      address: file.address,
    }),
    [identityKind, explorerSignInHref, file.address],
  );

  // The Search panel: the bottom bar's Search, the header's and the hero's search boxes, or Cmd/Ctrl+K or Cmd/Ctrl+.
  // (not while typing or in a dialog). The boxes hold the focus themselves; the bar's button has a stand-in field take
  // it inside the tap, so iOS raises its keyboard and the panel's field takes it on (holdSearchFocus).
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    searchClosed();
  }, []);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const tapSearch = useCallback(() => {
    holdSearchFocus();
    setSearchOpen(true);
  }, []);
  const prepareSearch = useCallback(() => void loadSearch(), []);
  useSearchShortcut(openSearch);
  // Its More group: All Results for the words, and Filter This List on a list that takes a filter.
  const searchMore = useMemo(() => searchMoreFor(view), [view]);
  const openFile = file.address.open;
  // A result: the Explorer's own addresses move inside the page, anything else (an item, a settings page) loads.
  const openResult = useCallback(
    (href: string) => {
      const path = explorerPath(href);
      const fileId = fileIdOf(new URL(href, window.location.href).pathname);
      if (fileId) openFile(fileId);
      else if (path !== null) router.push(keepFrom(path, kept));
      else window.location.assign(href);
    },
    [router, kept, openFile],
  );

  // The Settings panel in place over the Explorer, and `?settings=` opening it (useExplorerSettingsPanel).
  const {
    settingsAt,
    settingsSection,
    hasSettings,
    openSettings,
    prepareSettings,
    settingsControl,
    shownSettings,
    closeSettings,
  } = useExplorerSettingsPanel({ arrived, identity, signedIn, ready, searchParams, router });
  const header = useCallback(
    ({ search, scope }: { search: ReactNode; scope: ReactNode }) => (
      <ExplorerHeader app={arrived.app} search={search} scope={scope} settings={settingsControl} />
    ),
    [arrived.app, settingsControl],
  );

  // The page's colours follow the Which apps picker (owner, 2026-12-12): one app chosen wears that app's, several or
  // All wear liveworkspace's. The choice rides in the address (`?apps=`).
  const chosenApps = (searchParams?.get('apps') ?? '').split(',').filter(isAppName);
  const colourApp: AppName | null = chosenApps.length === 1 ? chosenApps[0]! : null;
  // Dialogs and menus render into <body>, outside the page's wrapper: they wear the same colours from there too.
  useEffect(() => {
    if (!colourApp) return;
    document.body.dataset.explorerApp = colourApp;
    return () => {
      delete document.body.dataset.explorerApp;
    };
  }, [colourApp]);

  if (!ready) return null;
  // The bottom bar, drawn by the Explorer once it is up (with Google Drive's sync icon, its `footer`) and by this page
  // before. A plain function: the Explorer calls it as it renders.
  const bottomBar = ({ sync }: { sync?: ComponentType<{ className: string }> }) => (
    <ExplorerBottomBar
      appName={arrived.app ? siteOfApp(arrived.app).name : null}
      onOpenSearch={tapSearch}
      onPrepareSearch={prepareSearch}
      settingsHref={null}
      onOpenSettings={hasSettings ? openSettings : undefined}
      onPrepareSettings={hasSettings ? prepareSettings : undefined}
      settingsKept={signedIn ? 'account' : 'browser'}
      sync={sync}
    />
  );
  return (
    // Pro around the whole page (site.md "The Explorer"): the Library's usage and limit notices know the tier too, not
    // only the account menu. Nothing is asked until the person is known, and nothing for a guest.
    <SiteSubscription account={signedIn ? 'in' : identity ? 'out' : 'checking'}>
      <div
        data-explorer-app={colourApp ?? undefined}
        className="flex min-h-dvh flex-col bg-slate-50 dark:bg-slate-950"
        style={FLOOR}
      >
        {identity && file.missing ? (
          <>
            <ExplorerHeader app={arrived.app} search={null} settings={settingsControl} />
            <FileNotFound />
          </>
        ) : identity && !itemArrival.pending && !file.pending ? (
          <Explorer
            key={identity.sub}
            app={app}
            client={client}
            view={itemArrival.view}
            onNavigate={onNavigate}
            itemHref={itemHref}
            onCreate={onCreate}
            // In no app the hero offers every app's kinds over the dots, and New every app's (newApps); in an app
            // that app's, though the lists hold every app's items either way.
            inApp={arrived.app !== null}
            newApps={NEW_APPS}
            renderThumbnail={renderPreview}
            drive={drive}
            prefetchThumbnail={prefetchPreview}
            prefetchItem={prefetchItem}
            Link={ExplorerLink}
            teams={teams}
            viewerId={identity.sub}
            shareUrl={shareUrl}
            share={share}
            teamsHost={teamsHost}
            header={header}
            onOpenSearch={openSearch}
            onPrepareSearch={prepareSearch}
            helpHref={helpHref}
            trashedOnArrival={trashed}
            archivedOnArrival={archived}
            arrivedItem={itemArrival.arrivedItem}
            welcome={welcome}
            startHref={startHref}
            thisBrowser={thisBrowser}
            renderAppLogo={renderAppLogo}
            // A guest is named people too: accounts answers this browser's guest for names alone.
            accounts={accounts}
            signedIn={signedIn}
            signInHref={explorerSignInHref}
            signUpHref={explorerSignUpHref}
            arrivalNotice={notice}
            inbox={inbox}
            gallery={library.gallery}
            shapeLibraries={library.shapeLibraries}
            walkthroughs={library.walkthroughs}
            spaces={library.spaces}
            imports={imports}
            homeCard={
              settings.setup ? (
                <Suspense fallback={null}>
                  <SetupCard
                    state={settings.setup}
                    href={workspaceHref(WELCOME_PATH)}
                    onDismiss={settings.onDismissSetup}
                  />
                </Suspense>
              ) : undefined
            }
            heroHidden={settings.heroHidden}
            onHideHero={settings.onHideHero}
            spaceLayouts={settings.spaceLayouts}
            onHome={trackHome}
            onWorkspace={trackWorkspace}
            onOrganise={trackOrganise}
            lensTemplates={lensTemplatesFor(app)}
            defaultFolderOptions={defaultFolderOptionsFor(app)}
            onLensSelected={trackLens}
            onViewToggled={trackViewToggled}
            files={filesHost}
            footer={bottomBar}
          />
        ) : (
          <>
            <ExplorerHeader app={arrived.app} search={null} settings={settingsControl} />
            {/* Until the person is known (seconds on a slow session), the Explorer's own shape rather than a blank page. */}
            {failed ? <ExplorerUnreachable onRetry={retryIdentity} /> : <ExplorerSkeleton />}
          </>
        )}
        {/* While the Explorer is up it draws the bar itself (its footer), handing it Google Drive's sync icon. */}
        {identity && !itemArrival.pending && !file.pending && !file.missing ? null : bottomBar({})}
        {shownSettings && signedIn ? (
          <Suspense fallback={null}>
            <SiteSettingsDialog
              key={`${shownSettings.app}:${shownSettings.scope}:${shownSettings.categoryId}`}
              app={shownSettings.app}
              initialScope={shownSettings.scope}
              initialCategoryId={shownSettings.categoryId}
              initialSectionId={settingsAt ? null : settingsSection}
              onClose={closeSettings}
            />
          </Suspense>
        ) : null}
        {searchOpen ? (
          <Suspense fallback={null}>
            <ExplorerSearch
              client={client}
              itemHref={itemHref}
              teams={teams}
              renderAppLogo={renderAppLogo}
              moreFor={searchMore}
              helpApp={arrived.app}
              signedIn={signedIn}
              onOpen={openResult}
              onClose={closeSearch}
            />
          </Suspense>
        ) : null}
      </div>
    </SiteSubscription>
  );
}
