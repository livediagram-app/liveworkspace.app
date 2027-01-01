'use client';

// The sidebar rows' ⋯ menus, and an Offline item's, kept out of the Explorer's first load: a folder's and My Work's
// (folder-menus.tsx), an Offline item's (OfflineItemMenu.tsx), a local folder's and Offline's own row's
// (this-browser-space/LocalFolderMenu.tsx). Each loads as it first opens, and all of them once the page is idle
// (preloadExplorerDialogs), so they are in before the page is used offline.

import { lazyPanel } from '@liveworkspace/ui/lazy-panel';

export const ThisBrowserItemMenu = lazyPanel('offline-item-menu', () =>
  import('./OfflineItemMenu').then((m) => m.ThisBrowserItemMenu),
);
const folderMenus = () => import('./this-browser-space/LocalFolderMenu');
export const LocalFolderMenu = lazyPanel('offline-folder-menu', () =>
  folderMenus().then((m) => m.LocalFolderMenu),
);
export const ThisBrowserSpaceMenu = lazyPanel('offline-space-menu', () =>
  folderMenus().then((m) => m.ThisBrowserSpaceMenu),
);

const spaceMenus = () => import('./folder-menus');
export const FolderMenu = lazyPanel('folder-menu', () => spaceMenus().then((m) => m.FolderMenu));
export const MyWorkMenu = lazyPanel('my-work-menu', () => spaceMenus().then((m) => m.MyWorkMenu));

/** Fetches them all. Never rejects. */
export const preloadRowMenus = (): Promise<void> =>
  Promise.all(
    [ThisBrowserItemMenu, LocalFolderMenu, ThisBrowserSpaceMenu, FolderMenu, MyWorkMenu].map(
      (menu) => menu.preload(),
    ),
  ).then(() => {});
