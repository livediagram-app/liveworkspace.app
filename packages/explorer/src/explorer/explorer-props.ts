// What a host hands <Explorer> (Explorer.tsx), which re-exports the type.

import type { FilesHost } from '../files/host';
import type { SpaceLayoutsHost } from './space-dash/space-layouts-context';
import { type ComponentType, type ReactNode } from 'react';
import type { App, IndexClient, Item } from '@liveworkspace/index-client';
import type { LibraryHostProps } from '../library/types';
import { type ExplorerView } from '../views';
import type { HeroWords } from '../words';
import type {
  ItemHref,
  LinkComponent,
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
import type { LensOption, LensTelemetryType } from '../lens';
import type { DefaultFolderOption } from '../defaults/entries';
import { type HelpHref, type FolderShown, type NavigateOptions } from './context';
import { type SidebarLink } from './host';
import { type ThisBrowserHost } from './ThisBrowser';
import { type StartHref } from '../hero/WorkKinds';
import type { WelcomeOptions } from '../welcome/types';
import { type ViewModeTelemetry } from './extras';
import type { ExplorerAccounts } from '../data/accounts';
import type { TeamsHost } from '../data/teams';
import { type ExplorerDriveHost } from '../drive/useDriveMarks';
import type { PrefetchItem } from './intent-prefetch';

export type ExplorerProps = {
  /** The host app: its kind is what New makes, and its colours, backdrop and kinds are the page's. The lists hold
   *  every app's items. */
  app: App;
  /** Whether the Explorer is in an app. False where it is in no app (liveworkspace.app reached from no app): `app` is
   *  then only a fallback, Home's hero offers every app's kinds over the dots, and New offers `newApps`. In an app
   *  when omitted. */
  inApp?: boolean;
  client: IndexClient;
  view: ExplorerView;
  /** Go to another view; `href` is its address under `basePath`. `replace`: replace the history entry rather
   *  than add one (the filter field's writes, at most every 250 ms while typing). */
  onNavigate: (view: ExplorerView, href: string, options?: NavigateOptions) => void;
  /** An item's address in its own app (another app's item opens there), optionally at a tab and element. */
  itemHref: ItemHref;
  /** New: make an item of this app's kind (or `app`'s, one of `newApps`) at this placement, then open it. `variant`:
   *  one of the app's other ways to make it (APP_CREATE_VARIANTS: livehuddle's 'meeting'). */
  onCreate: (placement: Placement, app?: App, variant?: string) => void;
  /** In no app (`inApp` false): the apps New offers, as a choice. Without it, with one app, or in an app, New makes
   *  this app's kind. */
  newApps?: readonly App[];
  /** A preview for a row (small) or a card (large); without it rows show the kind's icon. */
  renderThumbnail?: RenderThumbnail;
  /** The host's own marks on an item, beside its name and its Updated time (RenderItemMark). */
  renderItemMark?: RenderItemMark;
  /** Google Drive's marks, pills, cards and reconnect notice (liveworkspace/docs/specs/005-drive/drive.md "The Explorer shows each item's sync"):
   *  the Drive service over the host's origin, for a signed-in person. Without it, or for someone in no space with
   *  a sync, nothing but the cards shows and only the config is read. */
  drive?: ExplorerDriveHost | null;
  /** The apps' logos, and the platform's for `'all'` (RenderAppLogo). */
  renderAppLogo?: RenderAppLogo;
  /** The host's link component (Next.js `Link`); a plain `<a>` by default. */
  Link?: LinkComponent;
  /** Opens an item from a menu; a page load by default. */
  onOpenItem?: (href: string, item: Item) => void;
  /** Where the Explorer lives in the host, `/explorer` by default. */
  basePath?: string;
  /** Teams the person has joined (their token's `teams` claim), for the sidebar and Move. */
  teams?: TeamRef[];
  /** Making and running teams in place (createTeamsHost; packages/explorer/README.md "Teams"): New Team, the team
   *  card, and answering invitations. Without it teams show, but nothing about them changes here. */
  teamsHost?: TeamsHost | null;
  /** The person's id, for "Assigned to You" in the Inbox. */
  viewerId?: string | null;
  /** A share link's address; `${origin}/s/<code>` by default. */
  shareUrl?: ShareUrl;
  /** The Share dialog's extras, per item: its tabs (a link can open one), its embed and live image, help articles and
   *  telemetry. */
  share?: ShareHost;
  /** The Inbox's extras: rows from items only this browser holds, card glyphs, a help article and telemetry. */
  inbox?: InboxHost;
  /** Rendered beside the search box (the host's own controls). */
  toolbar?: ReactNode;
  /** The host's top bar, given the search box to set in it (null while Home's hero holds the box) and the Which apps
   *  switch to set beside its account menu (null in no app; one-explorer.md "Which apps"), the one place the scope
   *  changes. Without it the Explorer draws a slim bar of its own with both. */
  header?: (parts: { search: ReactNode; scope: ReactNode }) => ReactNode;
  /** The host's bottom bar, drawn under the Explorer, given Google Drive's sync icon to set left of its Settings (drive.md
   *  "The Explorer's sync indicator"): `sync` takes the bar's control chrome as its `className`, and draws nothing
   *  for whoever runs no space with a sync. Without it the Explorer draws no bar. */
  footer?: (parts: { sync: ComponentType<{ className: string }> }) => ReactNode;
  /** Opens the host's Search panel: the header's and the hero's search boxes are launchers of it (Work Tracker 1574).
   *  Without it neither box is drawn. */
  onOpenSearch?: () => void;
  /** Fetches the Search panel's code ahead, as a search box is pointed at or focused. */
  onPrepareSearch?: () => void;
  /** Where Home's hero starts a kind of work: the app's New route with the template (`/new?template=`), or null for
   *  no link. By default the host app's own `/new?template=<template>` on this origin, and another app's on that
   *  app's site. */
  startHref?: StartHref;
  /** The hero's question and lead; each app's kind has its own by default. */
  heroWords?: HeroWords;
  /** Controlled: whether the person hid Home's hero (a synced setting). Uncontrolled (remembered in this
   *  browser) when omitted. A host still reading its setting passes undefined: the setting as this browser last read
   *  it stands in, so the first paint matches it (Work Tracker 1833). */
  heroHidden?: boolean;
  /** Called when the person hides the hero with its close. */
  onHideHero?: () => void;
  /** The account's Dashboard layouts for its spaces (one-explorer.md "One set of widgets"): read and written through
   *  the host's settings. Kept in this browser when omitted. */
  spaceLayouts?: SpaceLayoutsHost;
  /** A view's help article; a Help button shows in its header (and Home's hero) when there is one. */
  helpHref?: HelpHref;
  /** An item the host trashed just before landing here (the plan open in its editor): the Explorer says so, once,
   *  with an Undo that restores it and re-reads the lists. */
  trashedOnArrival?: { id: string; title: string | null } | null;
  /** An item the host archived just before landing here (the item open in its editor, closed once archived): the
   *  Explorer says so, once, with no Undo (one-explorer.md "Archiving the open item"). */
  archivedOnArrival?: { id: string; title: string | null } | null;
  /** The item an editor's door came from (`?item=`), once the host has opened the place that holds it: its row or
   *  card is scrolled into view and marked (one-explorer.md "Opening from an open item"). */
  arrivedItem?: string | null;
  /** Home's reports (a failed read retried, a card or See More followed), for the host's telemetry. */
  onHome?: HomeTelemetry;
  /** The newer controls' reports (WorkspaceTelemetry), for the host's telemetry. */
  onWorkspace?: WorkspaceTelemetry;
  /** Folders made, moved and deleted, default folders set and cleared, the Trash restored from, deleted from and
   *  emptied, and items moved into, within and out of a team (OrganiseTelemetry), for the host's telemetry. */
  onOrganise?: OrganiseTelemetry;
  /** The filter lens's Template values: the host app's template families, matched against the last word of each
   *  item's creation intent. Without them there is no Template filter. */
  lensTemplates?: readonly LensOption[];
  /** The filter lens's Mode values: the host app's editor modes (livediagram's Diagram, Draw and Workshop), matched
   *  against the mode each item's summary reports. Without them there is no Mode filter. */
  lensModes?: readonly LensOption[];
  /** Default Folders' entries for what the host's items open in and the kinds of their first tabs (livediagram's
   *  Diagrams, Drawings, Workshops), between the app's own and its templates'. A mode-only app (index-client
   *  filesByModeOnly) lists these alone. */
  defaultFolderOptions?: readonly DefaultFolderOption[];
  /** The folder on screen, once its list is in: its name and how many items sit directly in it (FolderShown). */
  onFolderShown?: (shown: FolderShown) => void;
  /** A facet of the filter lens gained a value (`Explorer / Selected / <Facet>`), for the host's telemetry. */
  onLensSelected?: (type: LensTelemetryType) => void;
  /** Home's first run: for a person with nothing yet, the app's starting points in place of empty lists, and the
   *  hero's welcome. Without it Home shows its empty sections. */
  welcome?: WelcomeOptions;
  /** The host's own rows in the sidebar's More group, after the Library (liveworkspace.app's Offline link). */
  sidebarLinks?: readonly SidebarLink[];
  /** The host app's items kept only in this browser, where the host can read them (the Explorer on the app's own
   *  address): Offline's Space in the sidebar (with its local folders), `/explorer/offline`, Home's tile, a
   *  Trash group and Most Used and Recent. */
  thisBrowser?: ThisBrowserHost | null;
  /** The host's card at the top of Home (liveworkspace.app's Finish setting up, onboarding.md): above Home's lists or
   *  its first run, on Home only. */
  homeCard?: ReactNode;
  /** A sentence said once on arrival, as a toast (why the person was sent here: a revoked link, say). */
  arrivalNotice?: string | null;
  /** liveworkspace accounts, for people's names (the Owner column, the Inbox, History: one cache). On
   *  liveworkspace.app: `createExplorerAccounts()`. Without it those go unsaid. */
  accounts?: ExplorerAccounts | null;
  /** Adding and opening files (@liveworkspace/explorer/files): keep it stable between renders. Without it files are listed,
   *  each a link to its own page. */
  files?: FilesHost | null;
  /** Whether the person is signed in; a guest is nudged to sign in for Teams. Signed in when omitted. */
  signedIn?: boolean;
  /** Where a guest signs in (the Teams nudge). */
  signInHref?: string;
  /** Where a guest makes an account, back to the same page (Invites, signed out, offers it beside Sign In). */
  signUpHref?: string;
  /** Loads an item's preview ahead, as its Details row comes near the screen (the hover preview then paints at
   *  once). */
  prefetchThumbnail?: (item: Item) => void;
  /** Fetches ahead what opening an item's address needs, once a pointer rests on its link or focus reaches it
   *  (intent-prefetch.ts: gated, delayed, one at a time, once per address). Null when it fetches nothing for that
   *  address. Without it nothing is prefetched. */
  prefetchItem?: PrefetchItem;
  /** The List / Card / Details toggle switched (`UI / Toggled / <type>`), for the host's telemetry. */
  onViewToggled?: (type: ViewModeTelemetry) => void;
} & LibraryHostProps;
