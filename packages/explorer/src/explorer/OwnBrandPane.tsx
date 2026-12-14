'use client';

// My Work's Brand (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs", owner 2026-12-12): the
// person's own kit in the shared editor, the Assets folder's last kind, as a team's Brand is.
import { OwnBrandTab } from '../teams/page/TeamBrandTab';
import { useTeams } from '../teams/context';

export function OwnBrandPane() {
  const { host } = useTeams();
  return host ? <OwnBrandTab host={host} /> : null;
}
