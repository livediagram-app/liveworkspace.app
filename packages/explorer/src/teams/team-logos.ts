// The team logos the Explorer keeps (liveworkspace/docs/specs/003-accounts/brand-kit.md "A team's logo is its icon"):
// one store per teams host, read in one request the first time a team icon draws and shared by every icon after it,
// never a request per team or per render. A change to the person's teams reads it again; a save in a team's Brand tab
// lays the saved logos over it, so the new logo shows at once. The icon that reads it is TeamLogo.tsx.

import type { TeamLogos, TeamsHost } from '../data/teams';

export type TeamLogoStore = {
  subscribe: (listener: () => void) => () => void;
  snapshot: () => ReadonlyMap<string, TeamLogos>;
  /** Reads the logos, once: a call while the read runs, or after it was answered, does nothing. */
  load: () => void;
  /** Reads them again (the person's teams changed), when they were read before. */
  refresh: () => void;
  /** A team's kit was saved: its logos, or none. */
  set: (teamId: string, logos: TeamLogos | null) => void;
};

export const NO_TEAM_LOGOS: ReadonlyMap<string, TeamLogos> = new Map();

export function createTeamLogoStore(
  read: (signal?: AbortSignal) => Promise<Record<string, TeamLogos>>,
): TeamLogoStore {
  let logos = NO_TEAM_LOGOS;
  // idle: never asked; reading; read (answered, or failed: a refresh tries again).
  let state: 'idle' | 'reading' | 'read' = 'idle';
  let run = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const fetchLogos = () => {
    const mine = ++run;
    state = 'reading';
    read().then(
      (answer) => {
        if (mine !== run) return;
        state = 'read';
        logos = new Map(Object.entries(answer));
        emit();
      },
      () => {
        // The glyph stays; what was kept before stays too.
        if (mine === run) state = 'read';
      },
    );
  };
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot: () => logos,
    load: () => {
      if (state === 'idle') fetchLogos();
    },
    refresh: () => {
      if (state !== 'idle') fetchLogos();
    },
    set: (teamId, next) => {
      const map = new Map(logos);
      if (next && (next.light || next.dark)) map.set(teamId, next);
      else map.delete(teamId);
      logos = map;
      emit();
    },
  };
}

const stores = new WeakMap<TeamsHost, TeamLogoStore>();

/** The host's one store; null for a host that can't read logos. */
export function teamLogoStore(host: TeamsHost | null | undefined): TeamLogoStore | null {
  const read = host?.teamLogos;
  if (!host || !read) return null;
  let store = stores.get(host);
  if (!store) {
    store = createTeamLogoStore(read);
    stores.set(host, store);
  }
  return store;
}

/** The logo to draw and the ground it was made for: in dark mode the dark-page logo when there is one, else the
 *  light; in light mode the light-page logo, else the dark. Null with neither. */
export function teamLogoFor(
  logos: TeamLogos | null,
  dark: boolean,
): { url: string; ground: 'light' | 'dark' } | null {
  if (!logos) return null;
  const order = dark ? (['dark', 'light'] as const) : (['light', 'dark'] as const);
  for (const ground of order) {
    const url = logos[ground];
    if (url) return { url, ground };
  }
  return null;
}
