'use client';

// What the shared Explorer (@liveworkspace/explorer) needs from livehuddle to be its host: an item's address in
// its own app, a share link's, where New goes, and the person's teams from their token
// (liveworkspace/docs/specs/004-index/one-explorer.md). The editor's panel uses these.

import { useEffect, useState } from 'react';
import { ownSpaceOfToken, teamsOfToken } from '@liveworkspace/index-client/browser';
import { sayTokenOwnSpace } from '@liveworkspace/ui/own-space';
import type {
  ExplorerView,
  HelpHref,
  ItemHref,
  Placement,
  ShareUrl,
  TeamRef,
} from '@liveworkspace/explorer';
import { placeHash } from '@liveworkspace/explorer';
import { assignAppLocation } from '@liveworkspace/workbench/lib/app-location';
import { APP_ITEMS, siteOfApp, siteUrlHere, type AppName } from '@liveworkspace/sites';
import { helpArticleHref, type HelpArticleKey } from './help-articles';
import { currentBearer } from './api/core';

// Where each app opens its own items (@liveworkspace/sites APP_ITEMS). livehuddle's open here; another app's open on
// its own site.
export const itemHref: ItemHref = (item, at) => {
  const origin = item.app === 'livehuddle' ? '' : siteUrlHere(siteOfApp(item.app));
  const query = item.sharedVia ? `?s=${encodeURIComponent(item.sharedVia)}` : '';
  // The editor's deep link (lib/collab-deep-link.ts), built by the Explorer.
  const pin = placeHash(at);
  return `${origin}${APP_ITEMS[item.app].itemPath}${encodeURIComponent(item.id)}${query}${pin}`;
};

// A link opens the canvas on this site as `/document/shared?s=<code>`: the code names the canvas, and that address is
// the one whose page head names it, so the link previews as the canvas in chat apps (src/share-page.ts).
export const shareUrl: ShareUrl = (link) =>
  `${typeof window === 'undefined' ? '' : window.location.origin}/document/shared?s=${encodeURIComponent(link.code)}`;

// New from the Explorer: the /new flow, filed where the person pressed it.
// `variant` 'meeting' is Start a Meeting (docs/specs/012-collaboration/meetings.md "Starting a Meeting"): /new?as=meeting.
export function newDocumentHref(placement: Placement | null, variant?: string): string {
  const params = new URLSearchParams();
  if (variant === 'meeting') params.set('as', 'meeting');
  if (placement?.folderId) params.set('folder', placement.folderId);
  if (placement?.teamId) params.set('team', placement.teamId);
  const query = params.toString();
  return query ? `/new?${query}` : '/new';
}

// New from the editor's Explorer panel, in a full load as every New from the editor is (docs/specs/007-editor/
// new-document-route.md): the Space open now saves as its page goes, and /new starts afresh even on the page it has just
// made a Space in, which only changed its address and would not make another.
export function openNewDocument(placement: Placement | null, variant?: string): void {
  assignAppLocation(newDocumentHref(placement, variant));
}

// Another app's New flow on its own site, filed in `placement` (docs/specs/009-elements/app-boards.md "Choosing what it
// shows": an app board's New <File>, in this Space's own folder or team).
export function appNewHref(app: AppName, placement: Placement | null): string {
  const params = new URLSearchParams();
  if (placement?.folderId) params.set('folder', placement.folderId);
  if (placement?.teamId) params.set('team', placement.teamId);
  const query = params.toString();
  return `${siteUrlHere(siteOfApp(app))}${APP_ITEMS[app].newPath}${query ? `?${query}` : ''}`;
}

// The teams an access token names (its `teams` claim): @liveworkspace/index-client/browser's.
export { teamsOfToken };

// The teams the person's access token names (its `teams` claim, liveworkspace/docs/specs/003-accounts/accounts.md "Teams"); none for a
// guest.
export function useTokenTeams(signedIn: boolean | undefined): TeamRef[] {
  const [teams, setTeams] = useState<TeamRef[]>([]);
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    currentBearer()
      .then((token) => {
        if (!live) return;
        setTeams(teamsOfToken(token));
        // Their own space's name, everywhere the page says it.
        sayTokenOwnSpace(ownSpaceOfToken(token));
      })
      // A session that could not hand out a token names no teams; the list stays as it was.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [signedIn]);
  return signedIn ? teams : [];
}

// Each Explorer view's Help article: the Help button in its page header, and Home's in the hero's corner. Search opens
// Search and Filter. A view with no article (Invites) shows no Help button.
const VIEW_HELP: Partial<Record<ExplorerView['kind'], HelpArticleKey>> = {
  home: 'home',
  all: 'myWork',
  folder: 'folders',
  team: 'teamSpaces',
  recent: 'recent',
  shared: 'sharedWithYou',
  trash: 'trash',
  search: 'explorerFilters',
  gallery: 'imageGallery',
};

export const explorerHelpHref: HelpHref = (view) => {
  const key = VIEW_HELP[view.kind];
  return key ? helpArticleHref(key) : undefined;
};
