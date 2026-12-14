'use client';

// A team's Brand tab (liveworkspace/docs/specs/004-index/one-explorer.md "The Brand tab", 003-accounts/brand-kit.md):
// the team's kit in the shared editor, which its admins change and every member sees, read only when the tab opens.
import { useMemo } from 'react';
import { BrandKitView, type BrandKitSource } from '@liveworkspace/settings-ui/brand-kit';
import type { TeamResult, TeamsHost } from '../../data/teams';
import { teamLogoStore } from '../team-logos';

// The teams host's answer in the shape the editor reads; the status rides the error code alone.
const asSettings = <T,>(result: TeamResult<T>) =>
  result.ok
    ? { ok: true as const, data: result.value }
    : { ok: false as const, status: 0, error: result.error };

export function TeamBrandTab({
  teamId,
  teamName,
  host,
}: {
  teamId: string;
  teamName: string;
  host: TeamsHost;
}) {
  const source = useMemo<BrandKitSource | null>(() => {
    const { brandKit, saveBrandKit } = host;
    if (!brandKit || !saveBrandKit) return null;
    return {
      read: async () => asSettings(await brandKit(teamId)),
      save: async (kit) => {
        const result = await saveBrandKit(teamId, kit);
        // The sidebar's icon wears the saved logo at once (brand-kit.md "A team's logo is its icon").
        if (result.ok) teamLogoStore(host)?.set(teamId, result.value.kit?.logos ?? null);
        return asSettings(result);
      },
    };
  }, [host, teamId]);
  const team = useMemo(() => ({ name: teamName }), [teamName]);
  if (!source) return null;
  return (
    <div data-team-brand={teamId}>
      <BrandKitView source={source} team={team} />
    </div>
  );
}

/** My Work's Brand (owner, 2026-12-12; brand-kit.md "Where people edit it"): the person's own kit, theirs to change. */
export function OwnBrandTab({ host }: { host: TeamsHost }) {
  const source = useMemo<BrandKitSource | null>(() => {
    const { ownBrandKit, saveOwnBrandKit } = host;
    if (!ownBrandKit || !saveOwnBrandKit) return null;
    return {
      read: async () => asSettings(await ownBrandKit()),
      save: async (kit) => asSettings(await saveOwnBrandKit(kit)),
    };
  }, [host]);
  if (!source) return null;
  return (
    <div data-own-brand="">
      <BrandKitView source={source} team={null} />
    </div>
  );
}
