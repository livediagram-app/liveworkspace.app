'use client';

// What the shared Explorer, Share dialog and Inbox ask of livemanage.
import type {
  AnyItemHref,
  InboxHost,
  Placement,
  ShareTelemetry,
  ShareUrl,
  TeamRef,
} from '@liveworkspace/explorer';
import { appLibraryHosts, placeHash } from '@liveworkspace/explorer';
import type { OrganiseTelemetry, ShareHelpHref } from '@liveworkspace/explorer';
import { fileHref } from '@liveworkspace/explorer/files';
import { createInboxActions } from '@liveworkspace/explorer/inbox-actions';
import { isApp } from '@liveworkspace/index-client';
import { ownSpaceOfToken, teamsOfToken } from '@liveworkspace/index-client/browser';
import { APP_ITEMS, siteOfApp, siteUrlHere } from '@liveworkspace/sites';
import { sayTokenOwnSpace } from '@liveworkspace/ui/own-space';
import { appCardItemView } from '@liveworkspace/workbench/components/inbox-card/app-card-item-view';
import { explorerCrossAppApi } from '@liveworkspace/workbench/lib/explorer-cross-app';
import { useEffect, useState } from 'react';
import { API_BASE, currentBearer } from './api/core';
import { helpArticleHref } from './help-articles';
import { inboxRows } from './offline/kept';
import { track } from './telemetry';

/** An item's address: a person's here, another app's on its site, and an uploaded file's, which is no app's. */
export const itemHref: AnyItemHref = (item, at) => {
  if (!isApp(item.app)) return fileHref(item);
  const origin = item.app === 'livemanage' ? '' : siteUrlHere(siteOfApp(item.app));
  const query = item.sharedVia ? `?s=${encodeURIComponent(item.sharedVia)}` : '';
  return `${origin}${APP_ITEMS[item.app].itemPath}${encodeURIComponent(item.id)}${query}${placeHash(at)}`;
};

export const shareUrl: ShareUrl = (link) =>
  `${typeof window === 'undefined' ? '' : window.location.origin}/person/shared?s=${encodeURIComponent(link.code)}`;

export function newHref(placement: Placement | null): string {
  const params = new URLSearchParams();
  if (placement?.folderId) params.set('folder', placement.folderId);
  if (placement?.teamId) params.set('team', placement.teamId);
  return params.size ? `/new?${params}` : '/new';
}

/** New Person where this one is kept: their space, or this browser. */
export const newBesideHref = (teamId: string | null, offline: boolean): string =>
  offline ? '/new?offline' : newHref(teamId ? { teamId, folderId: null } : null);

/** The teams the signed-in person is in, as their token names them. */
export function useTokenTeams(signedIn: boolean): TeamRef[] {
  const [teams, setTeams] = useState<TeamRef[]>([]);
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    void currentBearer().then((token) => {
      if (!live) return;
      setTeams(teamsOfToken(token));
      sayTokenOwnSpace(ownSpaceOfToken(token));
    });
    return () => {
      live = false;
    };
  }, [signedIn]);
  return signedIn ? teams : [];
}

export const explorerLibrary = appLibraryHosts('livemanage', {
  token: currentBearer,
  origin: API_BASE.replace(/\/api\/?$/, ''),
});

export const trackOrganise: OrganiseTelemetry = (event, type) => {
  const [category, action] = event.split('·') as ['Folder' | 'Trash' | 'Team', 'Created'];
  track(category, action, type ?? undefined);
};

export const trackShare: ShareTelemetry = (action, type) => {
  const category = action === 'Removed' || action === 'Shared' ? 'Document' : 'UI';
  track(category, action, type);
};

export const shareHelpHref: ShareHelpHref = () => helpArticleHref('sharing');

export function explorerInboxHost(accountId: string | null): InboxHost {
  return {
    localRows: async () => (accountId ? inboxRows(accountId) : { actions: [], threads: [] }),
    actionsHelpHref: helpArticleHref('assignedActions'),
    onTelemetry: (action, type) => track('Activity', action, type),
    itemView: appCardItemView(accountId, 'livemanage'),
    actions: createInboxActions({
      api: (app) => (accountId ? explorerCrossAppApi(app) : null),
      openAction: null,
    }),
  };
}
