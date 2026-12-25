// The logos the Explorer keeps (liveworkspace/docs/specs/003-accounts/brand-kit.md "A team's logo is its icon",
// accounts.md "The team's logo", organisations.md "The organisation's logo"): one store per teams host, read in one
// request the first time a team icon or an organisation's logo draws and shared by every one after it, never a request
// per team or per render. A change to the person's teams reads it again; a save in a team's Brand tab, or of a team's
// or an organisation's logo, lays the saved logo over it, so it shows at once. The icon that reads it is TeamLogo.tsx.

import type { SpaceLogos, TeamLogos, TeamsHost } from '../data/teams';

/** What the store holds: each team's logos and each organisation's, by id. */
export type KeptLogos = {
  teams: ReadonlyMap<string, TeamLogos>;
  organisations: ReadonlyMap<string, string>;
};

export type TeamLogoStore = {
  subscribe: (listener: () => void) => () => void;
  snapshot: () => KeptLogos;
  /** Reads the logos, once: a call while the read runs, or after it was answered, does nothing. */
  load: () => void;
  /** Reads them again (the person's teams changed), when they were read before. */
  refresh: () => void;
  /** A team's kit was saved: its kit's logos, or none. Its own logo stays. */
  set: (teamId: string, logos: { light: string | null; dark: string | null } | null) => void;
  /** A team's own square logo was saved, or removed (null). Its kit's logos stay. */
  setOwn: (teamId: string, logo: string | null) => void;
  /** An organisation's logo was saved, or removed (null). */
  setOrganisation: (organisationId: string, logo: string | null) => void;
};

export const NO_TEAM_LOGOS: KeptLogos = { teams: new Map(), organisations: new Map() };

const NONE: TeamLogos = { light: null, dark: null, own: null };

export function createTeamLogoStore(
  read: (signal?: AbortSignal) => Promise<SpaceLogos>,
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
        logos = {
          teams: new Map(Object.entries(answer.teams)),
          organisations: new Map(Object.entries(answer.organisations)),
        };
        emit();
      },
      () => {
        // The glyph stays; what was kept before stays too.
        if (mine === run) state = 'read';
      },
    );
  };
  // Something saved while a read is out: that read may be from before it, so it is asked again.
  const saved = () => {
    emit();
    if (state === 'reading') fetchLogos();
  };
  const putTeam = (teamId: string, next: TeamLogos) => {
    const teams = new Map(logos.teams);
    if (next.light || next.dark || next.own) teams.set(teamId, next);
    else teams.delete(teamId);
    logos = { ...logos, teams };
    saved();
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
      const was = logos.teams.get(teamId) ?? NONE;
      putTeam(teamId, { ...was, light: next?.light ?? null, dark: next?.dark ?? null });
    },
    setOwn: (teamId, logo) => {
      putTeam(teamId, { ...(logos.teams.get(teamId) ?? NONE), own: logo });
    },
    setOrganisation: (organisationId, logo) => {
      const organisations = new Map(logos.organisations);
      if (logo) organisations.set(organisationId, logo);
      else organisations.delete(organisationId);
      logos = { ...logos, organisations };
      saved();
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

/** The brand kit logo to draw and the ground it was made for: in dark mode the dark-page logo when there is one, else
 *  the light; in light mode the light-page logo, else the dark. Null with neither. */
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
