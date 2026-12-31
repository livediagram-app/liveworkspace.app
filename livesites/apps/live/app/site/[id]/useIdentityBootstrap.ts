// One-shot identity + design hydration (auth gate -> guest id -> participant -> design/share/password resolution
// -> tab seeding), the editors' one copy in @liveworkspace/workbench/hooks/persistence/useIdentityBootstrapCore,
// bound here to this editor's design: its setters, its seed, its arrival and its modules, each read at call time
// (tests mock the modules they come from). Deps array stays [authLoaded, passwordRetry].
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import {
  useIdentityBootstrapCore,
  type BootstrapSeedContext,
  type IdentityBootstrapDeps,
} from '@liveworkspace/workbench/hooks/persistence/useIdentityBootstrapCore';
import { openOwnAddress, openShareLink } from '@liveworkspace/workbench/lib/editor-arrival';
import type { Tab } from '@livesites/design';
import type { LiveDoc } from '@livesites/api-schema';
import { errorNameToken, errorTypeToken } from '@livesites/api-schema';
import { siteIdFromPath, isEditorPath } from '@/lib/legacy-editor-path';
import { isOfflineId } from '@/lib/offline/offline-store';
import type { Participant } from '@liveworkspace/workbench/lib/identity';
import { ensureCollabKey, getGuestSelfId, hasConfirmedName } from '@/lib/local-identity';
import { trackDailyReturn } from '@/lib/daily-return';
import { lastSeenCopies } from '@/lib/last-seen';
import { readSignedInHint } from '@/lib/signed-in-hint';
import { armLoadWatchdog, getLoadProgress, setLoadStep } from '@/lib/load-progress';
import { track } from '@/lib/telemetry';
import { siteLoadOrigin, noteSiteLoadEnded, startEditorTiming } from '@/lib/timing';
import type { WorkbenchSiteSession } from '@/components/providers/workbench-session-context';
import { resolveParticipant } from './resolve-participant';
import { makePaintLastSeen, makeSeedFetchedSite, type SeedDeps } from './seed-fetched-site';
import { arrivalSetters, SITE_ARRIVAL, type BootstrapSet } from './site-arrival';
import { loadWorkbenchSite } from './workbench-bootstrap';

// What the seed and the warm paint show the site through (seed-fetched-site.ts), with the run's setters.
const seedDeps = (s: BootstrapSet, ctx: BootstrapSeedContext<Tab>): SeedDeps => ({
  ...ctx,
  setActiveId: s.setActiveId,
  setSiteName: s.setSiteName,
  setSiteOwnerName: s.setSiteOwnerName,
  setSiteShareable: s.setSiteShareable,
  setSiteShareCode: s.setSiteShareCode,
  setSiteTeamId: s.setSiteTeamId,
  setLoadedExistingSite: s.setLoadedExistingSite,
  setLoadedTabIds: s.setLoadedTabIds,
});

const DEPS: IdentityBootstrapDeps<
  BootstrapSet,
  Tab,
  Participant,
  LiveDoc,
  LiveDoc,
  WorkbenchSiteSession
> = {
  notFoundKey: 'setSiteNotFound',
  setNotFound: (s) => s.setSiteNotFound,
  setLoading: (s) => s.setLoadingSite,
  noun: 'site',
  // The editor's address from before the rename (@/lib/legacy-editor-path) can still arrive while a deploy rolls out:
  // the bar is corrected to /site/<id>.
  readPath: (pathname) => {
    const { id, legacy } = siteIdFromPath(pathname);
    return { id, canonical: id && legacy ? `/site/${id}` : null };
  },
  isEditorPath: (pathname) => isEditorPath(pathname),
  isOfflineId: (id) => isOfflineId(id),
  resolveParticipant: (args) => resolveParticipant(args),
  ensureCollabKey: () => ensureCollabKey(),
  getGuestSelfId: () => getGuestSelfId(),
  hasConfirmedName: () => hasConfirmedName(),
  trackDailyReturn: (signedIn) => trackDailyReturn(signedIn),
  readSignedInHint: () => readSignedInHint(),
  lastSeenCopies: () => lastSeenCopies,
  // A site's pages are drawn by the editor's own code, so a warm paint waits for none.
  warmPaintCode: () => [],
  makeSeed: (s, ctx) => makeSeedFetchedSite(seedDeps(s, ctx)),
  makePaint: (s, ctx) => makePaintLastSeen(seedDeps(s, ctx)),
  openShareLink: ({ set, ...run }, link) =>
    openShareLink(SITE_ARRIVAL, { ...run, set: arrivalSetters(set) }, link),
  openOwnAddress: ({ set, ...run }, own) =>
    openOwnAddress(SITE_ARRIVAL, { ...run, set: arrivalSetters(set) }, own),
  // The editor in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md): see workbench-bootstrap.ts.
  loadWorkbench: ({ set, ...rest }) =>
    loadWorkbenchSite({
      ...rest,
      set: {
        setSelfParticipant: set.setSelfParticipant,
        setSiteId: set.setSiteId,
        setSiteTrashed: set.setSiteTrashed,
        setLoadError: set.setLoadError,
        setSiteNotFound: set.setSiteNotFound,
        setSiteServerStored: set.setSiteServerStored,
        setIsOwner: set.setIsOwner,
        setSessionRole: set.setSessionRole,
        setNameConfirmed: set.setNameConfirmed,
        setHydrated: set.setHydrated,
        setLoadingSite: set.setLoadingSite,
        setSessionShareCode: set.setSessionShareCode,
        setSessionTabScope: set.setSessionTabScope,
        setSharePasswordGate: set.setSharePasswordGate,
      },
    }),
  armLoadWatchdog: (onTimedOut, deps) => armLoadWatchdog(onTimedOut, deps),
  loadStep: () => getLoadProgress().step,
  setLoadStep: (step) => setLoadStep(step),
  track: (category, action, type) => track(category, action, type),
  loadErrorType: (err) => errorTypeToken('SiteLoad', errorNameToken(err)),
  loadOrigin: () => siteLoadOrigin(),
  noteLoadEnded: () => noteSiteLoadEnded(),
  timeLoad: (from) => startEditorTiming('SiteLoad', { from }),
  timeWarmPaint: (from) => startEditorTiming('WarmPaint', { from }),
};

export function useIdentityBootstrap(opts: {
  authLoaded: boolean;
  passwordRetry: number;
  hydrated: boolean;
  accountUserId: string | null | undefined;
  accountDisplayName: string | null | undefined;
  // The read-only embed view (docs/specs/013-workspace/embeds.md): its reads are not opens.
  embed: boolean;
  // The editor in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md): the session
  // names the site and the person; see workbench-bootstrap.ts.
  workbench: WorkbenchSiteSession | null;
  activeId: string;
  selfParticipant: Participant;
  resetTabs: Dispatch<SetStateAction<Tab[]>>;
  refs: {
    lastPersistedSelfRef: MutableRefObject<{ name: string; color: string } | null>;
    lastSavedTabsRef: MutableRefObject<Tab[]>;
    lastSavedNameRef: MutableRefObject<string>;
    loadedTabIdsRef: MutableRefObject<Set<string>>;
    noteChangesetSeen: (tabId: string, rev: number) => void;
  };
  set: BootstrapSet;
}): void {
  useIdentityBootstrapCore(DEPS, opts);
}
