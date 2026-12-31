'use client';

import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import type { ExplorerView } from '../views';
import { SkeletonRows } from './EmptyPane';
import { FilteredEmpty, LensBar } from './lazy-lens';
import { SpaceHead } from './space-tabs/lazy';

import { preloadTeamCard } from './TeamPane';
import { whenIdle } from './when-idle';

// The sections most visits never open, each from its own chunk (liveworkspace/docs/specs/004-index/one-explorer.md
// "Cost and performance"): every list (ItemsPane), Inbox, Invites, Gallery, Shape Libraries, Offline, the Trash and Archived's band, the Details layout and the lens's
// chips (lazy-lens.tsx), kept out of the Explorer's first load. The Explorer fetches them all once it has drawn and the page is idle (preloadExplorerPanes),
// so moving to one later draws it in the move's own commit, as a static import would. Landing on one, its section
// draws as soon as its code is in.

/** Every list (My Work's and a team's Files, Recent, Favourites, Shared With Me, a folder, the Trash and the rest): its
 *  rows, cards, toolbar and lens (Work Tracker 1791). Home, where /explorer opens, draws none of it, so it stays out of
 *  the first load; landing on a list fetches it as the page starts (preloadExplorerView), beside the person's sign-in,
 *  and the list's skeleton rows stand in for the moment it takes. A failed load throws to the page's error card, as
 *  the page has nothing to show without it. */
export const ItemsPane = lazyPanel('items', () => import('./ItemsPane').then((m) => m.ItemsPane), {
  fallback: SkeletonRows,
  onFail: 'throw',
});

export const InboxPane = lazyPanel('inbox', () => import('./InboxPane').then((m) => m.InboxPane));
export const InvitesPane = lazyPanel('invites', () =>
  import('./InvitesPane').then((m) => m.InvitesPane),
);
/** An organisation's page (`/explorer/organisation?id=…`), from a chunk of its own. */
export const OrganisationPane = lazyPanel('organisation', () =>
  import('../organisations/OrganisationPage').then((m) => m.OrganisationPane),
);
export const OwnBrandPane = lazyPanel('brand', () =>
  import('./OwnBrandPane').then((m) => m.OwnBrandPane),
);
export const GalleryView = lazyPanel('gallery', () =>
  import('../library/LibraryViews').then((m) => m.GalleryView),
);
export const ShapeLibrariesView = lazyPanel('shape-libraries', () =>
  import('../library/LibraryViews').then((m) => m.ShapeLibrariesView),
);

export const WalkthroughsView = lazyPanel('walkthroughs', () =>
  import('../library/WalkthroughsPane').then((m) => m.WalkthroughsView),
);

/** Offline's own view (`/explorer/offline`). */
export const ThisBrowserPane = lazyPanel('offline', () =>
  import('./ThisBrowserPane').then((m) => m.ThisBrowserPane),
);

/** The Trash's view, its band and days-left meters (`/explorer/trash`): the list's skeleton rows stand in while its
 *  code lands. */
export const TrashPane = lazyPanel('trash', () => import('./TrashPane').then((m) => m.TrashPane), {
  fallback: SkeletonRows,
});

/** Offline's Trash (`/explorer/trash?space=offline`), from the Trash's chunk. */
export const OfflineTrashPane = lazyPanel(
  'offline-trash',
  () => import('./TrashPane').then((m) => m.OfflineTrashPane),
  { fallback: SkeletonRows },
);

/** A space's Archive (`/explorer/archived?team=`, `?space=mine`), and Offline's. */
export const ArchivePane = lazyPanel(
  'archive',
  () => import('./ArchivePane').then((m) => m.ArchivePane),
  { fallback: SkeletonRows },
);
export const OfflineArchivePane = lazyPanel(
  'offline-archive',
  () => import('./ArchivePane').then((m) => m.OfflineArchivePane),
  { fallback: SkeletonRows },
);

/** Archived's band (`/explorer/archived`), above its list. */
export const ArchivedIntro = lazyPanel('archived-intro', () =>
  import('./ShelfIntro').then((m) => m.ArchivedIntro),
);

/** The Details layout of a list: the list's skeleton rows stand in while its code lands. A list that opens in Details
 *  fetches it as it mounts (ItemsPane), while its items load. */
export const DetailsView = lazyPanel(
  'details',
  () => import('./DetailsView').then((m) => m.DetailsView),
  { fallback: SkeletonRows },
);

/** My Work's Usage tab (`/explorer/usage`, Work Tracker 1633): the usage list stays out of the first load. */
export const MyWorkUsage = lazyPanel(
  'my-work-usage',
  () => import('./space-tabs/MyWorkUsage').then((m) => m.MyWorkUsage),
  { fallback: SkeletonRows },
);

/** My Work's People tab (`/explorer/people`, Work Tracker 2069): the members' list, the invitations and the warning. */
export const MyWorkPeople = lazyPanel(
  'my-work-people',
  () => import('./space-tabs/MyWorkPeople').then((m) => m.MyWorkPeople),
  { fallback: SkeletonRows },
);

/** A space's Dashboard (`/explorer/dashboard`, a team's `/explorer/team?id=`, Work Tracker 1673): its widgets' code, and
 *  their card skeletons, stay out of the first load (the site's first-load budget); the list's skeleton rows stand in
 *  for the moment it takes to land, and the idle preload fetches it early. */
export const SpaceDashboard = lazyPanel(
  'space-dash',
  () => import('./space-dash/SpaceDashboard').then((m) => m.SpaceDashboard),
  { fallback: SkeletonRows },
);

/** The phone's sidebar drawer, opened from the sections bar: only a phone's tap draws it. */
export const SectionsDrawer = lazyPanel('sections-drawer', () =>
  import('./SectionsDrawer').then((m) => m.SectionsDrawer),
);

const PANES = [
  ItemsPane,
  InboxPane,
  InvitesPane,
  GalleryView,
  ShapeLibrariesView,
  WalkthroughsView,
  ThisBrowserPane,
  TrashPane,
  OfflineTrashPane,
  ArchivePane,
  OfflineArchivePane,
  ArchivedIntro,
  DetailsView,
  SectionsDrawer,
  MyWorkUsage,
  MyWorkPeople,
  SpaceDashboard,
  SpaceHead,
  LensBar,
  FilteredEmpty,
];

/** Fetches every section's code, and the team view's card. Never rejects. */
export function preloadExplorerPanes(): Promise<void> {
  return Promise.all([...PANES.map((pane) => pane.preload()), preloadTeamCard()]).then(() => {});
}

/** Fetches the code the view the page opens on draws, as the page starts, before the person is known: a list's
 *  (ItemsPane) for any view but Home. Home's own code is in the first load; the rest arrives on idle. */
export function preloadExplorerView(view: ExplorerView): void {
  if (view.kind !== 'home') void ItemsPane.preload();
}

/** Fetches every section's code once the page is idle; returns a cancel for an unmount before then. */
export function preloadExplorerPanesWhenIdle(): () => void {
  return whenIdle(() => void preloadExplorerPanes());
}
