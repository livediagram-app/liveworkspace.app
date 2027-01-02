// A file's address (one-explorer.md "A file's own address"): on liveworkspace.app, whichever page shows it, so a link
// copied from an app's panel opens anywhere.

import { withLens, type ExplorerView } from '../views';
import { filePagePath, fileSharePath } from '@liveworkspace/files';
import { isApp, type Item, type ShareLink } from '@liveworkspace/index-client';
import { workspaceOriginFor } from '@liveworkspace/sites';
import type { AppItemRef, ItemHref, ItemRef, ShareUrl } from '../types';

/** liveworkspace.app as this page knows it: this origin on the site itself (its staging and local addresses too). */
export const filesOrigin = (): string => {
  if (typeof window === 'undefined') return '';
  const { host, hostname, origin } = window.location;
  return hostname === 'liveworkspace.app' || hostname.endsWith('.liveworkspace.app')
    ? origin
    : workspaceOriginFor(host);
};

/** The item as a host may be asked about it, or null for a file, which is no app's. */
export const asAppItem = <T extends ItemRef>(item: T): (T & AppItemRef) | null =>
  isApp(item.app) ? { ...item, app: item.app } : null;

/** An item's address: its app's, as the host has it, or a file's. */
export const hrefOf = (item: ItemRef, itemHref: ItemHref): string => {
  const own = asAppItem(item);
  return own ? itemHref(own) : fileHref(item);
};

/** A share link's address: its app's, as the host has it, or a file's. */
export const linkHref = (link: ShareLink, item: ItemRef, shareUrl: ShareUrl): string => {
  const own = asAppItem(item);
  return own ? shareUrl(link, own) : fileShareHref(link.code);
};

/** Where a file opens: its own address, or its link's for somebody who reached it through one. */
export const fileHref = (item: Pick<Item, 'id' | 'sharedVia'>): string =>
  `${filesOrigin()}${item.sharedVia ? fileSharePath(item.sharedVia) : filePagePath(item.id)}`;

/** A share link's address, for a file. */
export const fileShareHref = (code: string): string => `${filesOrigin()}${fileSharePath(code)}`;

/** Where a space's files are looked after: its whole work, held to what was uploaded. */
export const filesOfSpaceView = (teamId: string | null): ExplorerView =>
  withLens(teamId ? { kind: 'team', id: teamId, tab: 'files' } : { kind: 'all' }, 'opens-in:file');
