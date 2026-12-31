// The editor's load in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md "The editor
// in a workbench", I9, "The workspace frame"): the session names the site and the person, so the address is
// not read. The person's participant record is read, never written; the load runs without the share-link
// prefetch, the Explorer lists or an open record; the level is the session's, never above the person's own access;
// the identity screen never opens; the session's tab, when it names one on the site, opens first.
//
// A workspace frame opening a site shared with the person opens it by its link, as the Explorer does (WB53):
// the link's code resolves the site and its role, the password gate asks when the link has one, and the code
// rides every later request of the site.
import { shareLoadErrorOf, type LoadError } from '@liveworkspace/workbench/lib/share-restriction';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { capWorkbenchRole, type LiveDoc, type ShareRole } from '@livesites/api-schema';
import type { WorkbenchSiteSession } from '@/components/providers/workbench-session-context';
import {
  apiLoadSite,
  apiLoadSelf,
  apiLoadShared,
  getSessionSharePassword,
  readCachedSharePassword,
  setSessionSharePassword,
  writeCachedSharePassword,
} from '@/lib/api-client';
import { isSiteTrashedError } from '@/lib/site-trashed';
import { randomColor, randomName, type Participant } from '@liveworkspace/workbench/lib/identity';
import { setLoadStep } from '@/lib/load-progress';
import { ensureCollabKey } from '@/lib/local-identity';
import type { ShareGate } from '@liveworkspace/workbench/lib/share-restriction';

type SetState<T> = Dispatch<SetStateAction<T>>;

type WorkbenchBootstrapDeps = {
  workbench: Pick<WorkbenchSiteSession, 'siteId' | 'tabId' | 'level' | 'person' | 'shareCode'>;
  seed: (
    selfId: string,
    fetched: LiveDoc,
    shareCode: string | null,
    firstTab: string | null,
  ) => Promise<unknown>;
  lastPersistedSelfRef: MutableRefObject<{ name: string; color: string } | null>;
  set: {
    setSelfParticipant: SetState<Participant>;
    setSiteId: SetState<string | null>;
    setSiteTrashed: (trashed: boolean) => void;
    setLoadError: SetState<LoadError>;
    setSiteNotFound: SetState<boolean>;
    setSiteServerStored: (stored: boolean) => void;
    setIsOwner: SetState<boolean>;
    setSessionRole: SetState<ShareRole>;
    setNameConfirmed: SetState<boolean>;
    setHydrated: SetState<boolean>;
    setLoadingSite: SetState<boolean>;
    setSessionShareCode: SetState<string | null>;
    setSessionTabScope: (scope: string | null) => void;
    setSharePasswordGate: SetState<ShareGate | null>;
  };
};

type Loaded = { site: LiveDoc; role: ShareRole; tabScope: string | null };
// The link asks for its password; `invalid` when the one sent was wrong.
type PasswordAsked = { password: ShareGate };

export async function loadWorkbenchSite({
  workbench,
  seed,
  lastPersistedSelfRef,
  set,
}: WorkbenchBootstrapDeps): Promise<void> {
  const { siteId, tabId, level, person, shareCode } = workbench;
  const settle = () => {
    // The person is who the session says: there is no name to confirm.
    set.setNameConfirmed(true);
    set.setHydrated(true);
    set.setLoadingSite(false);
  };

  setLoadStep('participant');
  const stored = await apiLoadSelf(person.id).catch(() => null);
  const self: Participant = {
    ...(stored ?? {
      id: person.id,
      name: person.name ?? randomName(),
      color: person.color ?? randomColor(),
    }),
    status: 'online',
  };
  set.setSelfParticipant({ ...self, key: ensureCollabKey() });
  // What the participant record holds already, so nothing echoes it back.
  lastPersistedSelfRef.current = { name: self.name, color: self.color };

  setLoadStep('site');
  set.setSiteId(siteId);
  let loaded: Loaded | 'gone' | PasswordAsked;
  try {
    loaded = shareCode
      ? await loadByLink(self.id, shareCode, siteId)
      : await loadAsOwner(self.id, siteId);
  } catch (err) {
    if (isSiteTrashedError(err)) set.setSiteTrashed(true);
    else set.setLoadError(shareLoadErrorOf(err));
    settle();
    return;
  }
  if (loaded !== 'gone' && 'password' in loaded) {
    // The link has a password: the gate asks, and its answer runs this load again.
    set.setSharePasswordGate(loaded.password);
    set.setNameConfirmed(true);
    set.setLoadingSite(false);
    return;
  }
  if (loaded === 'gone' || loaded.site.id !== siteId) {
    set.setSiteNotFound(true);
    settle();
    return;
  }

  setLoadStep('first-tab');
  const { site: fetched, role, tabScope } = loaded;
  // A link scoped to one tab opens that tab, whatever the workbench asked for.
  if (tabScope !== null) set.setSessionTabScope(tabScope);
  const asked = tabScope ?? tabId;
  const firstTab = asked !== null && fetched.tabs.some((t) => t.id === asked) ? asked : null;
  await seed(self.id, fetched, shareCode, firstTab);
  set.setSiteServerStored(true);
  set.setIsOwner(fetched.ownerId === self.id);
  // The link's code rides every later request of the site.
  if (shareCode) set.setSessionShareCode(shareCode);
  // Never more than the token, never more than the person's own access to this site.
  set.setSessionRole(capWorkbenchRole(role, level));
  settle();
}

// The person's own access: their site, or their team's, at edit.
async function loadAsOwner(selfId: string, siteId: string): Promise<Loaded | 'gone'> {
  const fetched = await apiLoadSite(selfId, siteId);
  return fetched ? { site: fetched, role: 'edit', tabScope: null } : 'gone';
}

// A site shared with the person: the link's role and scope, its password remembered as the app remembers it.
async function loadByLink(
  selfId: string,
  shareCode: string,
  siteId: string,
): Promise<Loaded | 'gone' | PasswordAsked> {
  const cached = readCachedSharePassword(shareCode);
  if (cached && getSessionSharePassword() === null) setSessionSharePassword(cached);
  const resolution = await apiLoadShared(shareCode, selfId, siteId);
  if (!resolution) return 'gone';
  if ('passwordRequired' in resolution) {
    // The sign-in rule turned the visitor away, not the password: the remembered one still stands.
    if (resolution.restricted)
      return { password: { invalid: false, restricted: resolution.restricted } };
    if (cached) {
      writeCachedSharePassword(shareCode, null);
      setSessionSharePassword(null);
    }
    return { password: { invalid: resolution.invalid } };
  }
  const accepted = getSessionSharePassword();
  if (accepted) writeCachedSharePassword(shareCode, accepted);
  return { site: resolution.site, role: resolution.role, tabScope: resolution.tabId };
}
