// Whether the person who connected a repository may manage a diagram now (docs/specs/027-repositories/
// github-diagrams.md "When a diagram is locked", rule 3): they own it, or are in the team that owns it. Asked of the
// index with their teams as accounts has them at this moment, never from a cache and never from what was true when they
// connected. A share link, however much it lets them do, is never enough. An index or accounts that doesn't answer
// is `unknown`, which locks nothing new and unlocks nothing.
import { accountsTeamReader } from '@liveworkspace/index-app';
import { IndexError, type Folder } from '@liveworkspace/index-client';
import { accountCredentials } from '../auth/accounts';
import { indexService, type GrantCaller } from '../index-service';
import type { ItemHead } from '@liveworkspace/subscription';
import type { Env } from '../types';
import type { Included, KeepIncluded } from './keep-tier';

export type Manages = 'yes' | 'no' | 'trashed' | 'unknown';

const PAGES_MAX = 25;

const refused = (err: unknown): boolean =>
  err instanceof IndexError && (err.status === 403 || err.status === 404 || err.status === 410);

export type ConnectorAccess = {
  manages(documentId: string): Promise<Manages>;
  /** Who a diagram belongs to, for anyone in its space whatever they may do there; `outside` for one that isn't in a space of
   *  theirs, a share link's included. */
  spaceOf(documentId: string): Promise<ItemHead | 'outside' | 'unknown'>;
  /** Whether the space of a diagram they manage has Pro's diagrams kept in GitHub; null when that can't be told. */
  included(documentId: string): Promise<Included | null>;
  /** What a diagram they manage is called, for their own GitHub page; null when that can't be told. */
  nameOf(documentId: string): Promise<string | null>;
  /** Whether the diagram is in the folder or below it; null when that can't be told. */
  inFolder(documentId: string, folderId: string): Promise<boolean | null>;
};

/** One person's access, for one sync: their teams and folders are read once. */
export function connectorAccess(env: Env, personId: string, tierOf: KeepIncluded): ConnectorAccess {
  // Who each diagram they manage belongs to, as the index's grant names them.
  const heads = new Map<string, ItemHead>();
  let caller: Promise<GrantCaller | null> | null = null;
  let folders: Promise<Map<string, Folder> | null> | null = null;

  const callerNow = (): Promise<GrantCaller | null> =>
    (caller ??= (async () => {
      const read = accountsTeamReader(accountCredentials(env));
      try {
        const teams = read ? await read(personId) : [];
        return { kind: 'delegate' as const, personId, teams: teams.map((t) => t.id) };
      } catch (err) {
        console.warn('[github-diagrams] teams not read', {
          error: err instanceof Error ? err.name : 'error',
        });
        return null;
      }
    })());

  const clientNow = async () => {
    const as = await callerNow();
    return as && indexService.clientFor(env, as);
  };

  const foldersNow = () =>
    (folders ??= (async () => {
      const client = await clientNow();
      if (!client) return null;
      const out = new Map<string, Folder>();
      let cursor: string | undefined;
      for (let page = 0; page < PAGES_MAX; page += 1) {
        const answer = await client.listFolders({ limit: 200, ...(cursor ? { cursor } : {}) });
        for (const folder of answer.folders) out.set(folder.id, folder);
        if (!answer.nextCursor) return out;
        cursor = answer.nextCursor;
      }
      return null;
    })().catch(() => null));

  // The index's word on the diagram for them, and whether it is in their own space or a team of theirs.
  const claimsOf = async (documentId: string) => {
    const as = await callerNow();
    const client = as && indexService.clientFor(env, as);
    if (!as || as.kind !== 'delegate' || !client) return 'unknown';
    try {
      const { grant } = await client.grant(documentId, null);
      const claims = await indexService.verifyGrant(env, grant, documentId);
      if (!claims) return 'unknown';
      // In its space, whoever made it: a diagram that names none is in its owner's own.
      const theirs =
        claims.team === null ? claims.owner === personId : as.teams.includes(claims.team);
      return theirs ? claims : 'outside';
    } catch (err) {
      return refused(err) ? 'outside' : 'unknown';
    }
  };

  return {
    async manages(documentId) {
      const claims = await claimsOf(documentId);
      if (claims === 'unknown') return 'unknown';
      if (claims === 'outside' || claims.level !== 'edit' || claims.tab !== null || claims.link)
        return 'no';
      heads.set(documentId, { owner: claims.owner, team: claims.team });
      return claims.trashed ? 'trashed' : 'yes';
    },
    async spaceOf(documentId) {
      const claims = await claimsOf(documentId);
      return typeof claims === 'string' ? claims : { owner: claims.owner, team: claims.team };
    },
    async included(documentId) {
      const head = heads.get(documentId);
      return head ? tierOf(head) : null;
    },
    async nameOf(documentId) {
      try {
        const client = await clientNow();
        return client ? (await client.getItem(documentId)).item.title : null;
      } catch {
        return null;
      }
    },
    async inFolder(documentId, folderId) {
      const [client, all] = await Promise.all([clientNow(), foldersNow()]);
      if (!client || !all) return null;
      try {
        const { item } = await client.getItem(documentId);
        const seen = new Set<string>();
        for (let at = item.folderId; at && !seen.has(at); at = all.get(at)?.parentId ?? null) {
          if (at === folderId) return true;
          seen.add(at);
        }
        return false;
      } catch (err) {
        return refused(err) ? false : null;
      }
    },
  };
}
