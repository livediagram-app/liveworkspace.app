// The brand kits a document offers (docs/specs/011-theme/brand-kit.md "Which kit a document offers"): a team's document
// the team's kit first, then the person's own; anyone else's the person's own. Read from liveworkspace's account API
// through this app's router with the person's token when Tab Style or a picker first asks, and kept for the page's
// life; a read that fails offers no kit and is asked again the next time.
import { useEffect, useState } from 'react';
import {
  brandKitLabel,
  isEmptyBrandKit,
  parseBrandKit,
  type BrandKit,
} from '@liveworkspace/settings/brand-kit';
import { bearerSettingsRequest, type SettingsRequest } from '@liveworkspace/settings-ui/request';
import { teamsOfToken } from '@liveworkspace/index-client/browser';
import { currentBearer } from '@/lib/api/core';

export type OfferedKit = {
  // Whose it is: the document's team's, or the person's own.
  owner: 'team' | 'you';
  kit: BrandKit;
  // The kit's name, else its team's, else My Kit.
  label: string;
};

type Answer = { kit?: unknown };

let request: SettingsRequest | null = null;
const accountRequest = (): SettingsRequest =>
  (request ??= bearerSettingsRequest({ baseUrl: '/api/workspace/account', token: currentBearer }));

// One read per team (or none) for the page's life; a failed read is forgotten so the next ask tries again.
const reads = new Map<string, Promise<readonly OfferedKit[]>>();

async function readKit(path: string): Promise<BrandKit | null | 'failed'> {
  const result = await accountRequest()<Answer>(path);
  if (!result.ok) return result.status === 401 || result.status === 404 ? null : 'failed';
  const kit = parseBrandKit(result.data.kit);
  return kit && !isEmptyBrandKit(kit) ? kit : null;
}

async function tokenTeamName(teamId: string): Promise<string | undefined> {
  try {
    return teamsOfToken(await currentBearer()).find((t) => t.id === teamId)?.name;
  } catch {
    return undefined;
  }
}

/** The kits a document in `teamId` (null: no team) offers, team first. */
export function offeredKits(
  teamId: string | null,
  teamName?: string,
): Promise<readonly OfferedKit[]> {
  const key = teamId ?? '';
  const cached = reads.get(key);
  if (cached) return cached;
  const read = (async () => {
    const [team, own, named] = await Promise.all([
      teamId ? readKit(`/teams/${encodeURIComponent(teamId)}/brand-kit`) : null,
      readKit('/brand-kit'),
      // An unnamed team kit is called after its team, as the kit editor calls it: the name the person's token
      // carries for the team (its `teams` claim), unless the caller knows it.
      teamId && !teamName ? tokenTeamName(teamId) : teamName,
    ]);
    if (team === 'failed' || own === 'failed') reads.delete(key);
    const out: OfferedKit[] = [];
    if (team && team !== 'failed')
      out.push({ owner: 'team', kit: team, label: brandKitLabel(team, named ?? 'Team Kit') });
    if (own && own !== 'failed') out.push({ owner: 'you', kit: own, label: brandKitLabel(own) });
    return out;
  })();
  reads.set(key, read);
  return read;
}

/** Forgets every read, for tests. */
export function forgetOfferedKits(): void {
  reads.clear();
  request = null;
}

/** The kits the document offers, read when `enabled` first holds; empty until they come (and for a guest). */
export function useOfferedKits(
  teamId: string | null,
  enabled = true,
  teamName?: string,
): readonly OfferedKit[] {
  const [kits, setKits] = useState<{ key: string; kits: readonly OfferedKit[] }>({
    key: '',
    kits: NONE,
  });
  const key = teamId ?? '';
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void offeredKits(teamId, teamName).then((next) => {
      if (live) setKits({ key, kits: next });
    });
    return () => {
      live = false;
    };
  }, [teamId, teamName, enabled, key]);
  return enabled && kits.key === key ? kits.kits : NONE;
}

const NONE: readonly OfferedKit[] = [];
