// The site's side of the bootstrap's two ways in (useIdentityBootstrap.ts's `load`; the flow itself is
// @liveworkspace/workbench/lib/editor-arrival): a share link (`?s=<code>`) and the site's own address
// (`/site/<id>`). SITE_ARRIVAL names the site's loaders, share-password store and session kernel, and
// arrivalSetters hands the bootstrap's guarded setters to the arrival under its names.
import type { Dispatch, SetStateAction } from 'react';
import type { CommunityShareInfo } from '@livesites/api-schema';
import type { ArrivalProduct, ArrivalSetters } from '@liveworkspace/workbench/lib/editor-arrival';
import {
  apiLoadSite,
  apiLoadShared,
  getSessionSharePassword,
  readCachedSharePassword,
  setSessionSharePassword,
  writeCachedSharePassword,
  type ShareRole,
} from '@/lib/api-client';
import { OFFLINE_OWNER_ID } from '@/lib/offline/offline-store';
import { lastSeenCopies } from '@/lib/last-seen';
import type { Participant } from '@liveworkspace/workbench/lib/identity';
import { hasConfirmedName } from '@/lib/local-identity';
import { setLoadStep } from '@/lib/load-progress';
import { isSiteTrashedError } from '@/lib/site-trashed';
import { siteGrant, sitePasswordLink } from '@/lib/api/site-grants';
import { isEditorPath } from '@/lib/legacy-editor-path';
import { resolveSiteSession } from './editor-page-helpers';
import type { CommunitySession } from './editor-realtime';
import type { LoadError, ShareGate } from '@liveworkspace/workbench/lib/share-restriction';

type SetState<T> = Dispatch<SetStateAction<T>>;

// The setters the bootstrap writes, each one guarded by its run (guardRun).
export type BootstrapSet = {
  setActiveId: SetState<string>;
  setSiteId: SetState<string | null>;
  setSiteName: SetState<string>;
  setSiteNotFound: SetState<boolean>;
  setLoadError: SetState<LoadError>;
  // The site is in the Trash (docs/specs/013-workspace/trash.md).
  setSiteTrashed: (trashed: boolean) => void;
  setSiteOwnerName: SetState<string | null>;
  setSiteShareable: SetState<boolean>;
  setSiteTeamId: SetState<string | null>;
  setSiteServerStored: SetState<boolean>;
  setSiteShareCode: SetState<string | null>;
  setHydrated: SetState<boolean>;
  setIsOwner: SetState<boolean>;
  setLoadedExistingSite: SetState<boolean>;
  // The tab the warm open painted (offline-mode.md "Warm open of a cloud site"), null once it is gone.
  setWarmTabId: SetState<string | null>;
  setLoadedTabIds: SetState<Set<string>>;
  setLoadingSite: SetState<boolean>;
  setNameConfirmed: SetState<boolean>;
  setSelfParticipant: SetState<Participant>;
  setSessionRole: SetState<ShareRole>;
  setSessionShareCode: SetState<string | null>;
  // The Community post a community link opened (docs/specs/025-community/community.md).
  setSessionCommunity: SetState<CommunitySession | null>;
  // The one tab a tab-scoped link opens (docs/specs/013-workspace/tab-scoped-share-links.md); null = all.
  setSessionTabScope: (scope: string | null) => void;
  setSharePasswordGate: SetState<ShareGate | null>;
  setIdentityPromptOpen: SetState<boolean>;
};

type LoadedSite = NonNullable<Awaited<ReturnType<typeof apiLoadSite>>>;

export const SITE_ARRIVAL: ArrivalProduct<
  LoadedSite,
  ShareRole,
  CommunityShareInfo,
  CommunitySession,
  'site'
> = {
  loadShared: (code, selfId, id) =>
    apiLoadShared(code, selfId, id).then((r) => (r && 'site' in r ? { ...r, item: r.site } : r)),
  loadOwn: apiLoadSite,
  ownStep: 'site',
  setLoadStep,
  sharePassword: {
    readCached: readCachedSharePassword,
    writeCached: writeCachedSharePassword,
    getSession: getSessionSharePassword,
    setSession: setSessionSharePassword,
  },
  hasConfirmedName,
  isTrashedError: isSiteTrashedError,
  resolveSession: ({ ownerId, ...rest }) => resolveSiteSession({ siteOwnerId: ownerId, ...rest }),
  communitySession: (post, ownSiteId) => ({ ...post, ownSiteId }),
  grant: siteGrant,
  // A protected design reopened with no code opens through its link (share-password.md).
  passwordLink: sitePasswordLink,
  offlineOwnerId: OFFLINE_OWNER_ID,
  // The last seen copy a later open warm-opens from (offline-mode.md "Warm open of a cloud site").
  lastSeen: lastSeenCopies,
  // Only on the editor's own route: an embed's frame (/embed?s=) keeps its own address, since only /embed may be framed.
  sharedAddress: (id) =>
    isEditorPath(window.location.pathname) ? `/site/${encodeURIComponent(id)}` : null,
};

// The bootstrap's setters under the arrival's names (each still guarded by its run).
export function arrivalSetters(set: BootstrapSet): ArrivalSetters<ShareRole, CommunitySession> {
  return {
    setItemId: set.setSiteId,
    setNotFound: set.setSiteNotFound,
    setLoadError: set.setLoadError,
    setTrashed: set.setSiteTrashed,
    setServerStored: set.setSiteServerStored,
    setHydrated: set.setHydrated,
    setIsOwner: set.setIsOwner,
    setLoading: set.setLoadingSite,
    setNameConfirmed: set.setNameConfirmed,
    setSessionRole: set.setSessionRole,
    setSessionShareCode: set.setSessionShareCode,
    setSessionCommunity: set.setSessionCommunity,
    setSessionTabScope: set.setSessionTabScope,
    setSharePasswordGate: set.setSharePasswordGate,
    setIdentityPromptOpen: set.setIdentityPromptOpen,
  };
}
