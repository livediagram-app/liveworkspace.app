// What the search panel searches across, and how both of its hosts (the Explorer and the editor) shape their lists
// for it. Kept apart from SearchPanel.tsx, which both hosts load lazily: importing this costs no first-load JS.
import { isInThisBrowser } from '@/lib/site-space';

export type SearchPanelSite = { id: string; name: string; localOnly?: boolean };
export type SearchPanelFolder = { id: string; name: string };
export type SearchPanelShared = { id: string; name: string; shareCode: string };
export type SearchPanelTeam = { id: string; name: string };
export type SearchPanelTeamFolder = { id: string; path: string; teamId: string; teamName: string };
export type SearchPanelTeamSite = {
  id: string;
  name: string;
  teamId: string;
  teamName: string;
};

type Named = { id: string; name: string };

export function searchPanelSources(lists: {
  sites: readonly (Named & { ownerId: string })[];
  folders: readonly Named[];
  shared: readonly (Named & { shareCode: string })[];
  teams: readonly Named[];
  teamSites: readonly (Named & { team: Named })[];
}): {
  sites: SearchPanelSite[];
  folders: SearchPanelFolder[];
  shared: SearchPanelShared[];
  teams: SearchPanelTeam[];
  teamSites: SearchPanelTeamSite[];
} {
  return {
    sites: lists.sites.map((d) => ({
      id: d.id,
      name: d.name,
      localOnly: isInThisBrowser(d),
    })),
    folders: lists.folders.map((f) => ({ id: f.id, name: f.name })),
    shared: lists.shared.map((s) => ({ id: s.id, name: s.name, shareCode: s.shareCode })),
    teams: lists.teams.map((t) => ({ id: t.id, name: t.name })),
    teamSites: lists.teamSites.map((d) => ({
      id: d.id,
      name: d.name,
      teamId: d.team.id,
      teamName: d.team.name,
    })),
  };
}
