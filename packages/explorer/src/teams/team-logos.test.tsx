// A team's logo as its icon (liveworkspace/docs/specs/003-accounts/brand-kit.md "A team's logo is its icon", Work
// Tracker 1766; accounts.md "The team's logo", Work Tracker 1790): read once for every team and kept, its own square
// logo first, else its brand kit's (the dark logo in dark mode when set, fitted on its own ground), in the sidebar's
// team row and the editor panel's rail; a team with no logo keeps the team glyph. The organisations' square logos ride
// the same read (organisations.md "The organisation's logo", Work Tracker 1789).
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTeamsHost,
  readTeamLogos,
  type SpaceLogos,
  type TeamLogos,
  type TeamsHost,
} from '../data/teams';
import { teamChanges } from '../data/teamChanges';
import { Explorer } from '../explorer/Explorer';
import { ExplorerPanel } from '../panel/ExplorerPanel';
import { createFakeIndex } from '../test/fakeClient';
import { OrganisationPicture, TeamLogo } from './TeamLogo';
import { TeamsProvider } from './context';
import { createTeamLogoStore, teamLogoFor, teamLogoStore } from './team-logos';

const LIGHT = `data:image/png;base64,${'A'.repeat(40)}`;
const DARK = `data:image/webp;base64,${'B'.repeat(40)}`;
const OWN = `data:image/webp;base64,${'C'.repeat(40)}`;
const ORG = `data:image/png;base64,${'D'.repeat(40)}`;

/** A team's logos with only its kit's. */
const kit = (light: string | null, dark: string | null): TeamLogos => ({ light, dark, own: null });
/** The store's answer with these teams and no organisation. */
const only = (teams: Record<string, TeamLogos>): SpaceLogos => ({ teams, organisations: {} });

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('teamLogoFor', () => {
  it('takes the dark logo in dark mode when set, else the light, and the light in light mode, else the dark', () => {
    const both = kit(LIGHT, DARK);
    expect(teamLogoFor(both, true)).toEqual({ url: DARK, ground: 'dark' });
    expect(teamLogoFor(both, false)).toEqual({ url: LIGHT, ground: 'light' });
    expect(teamLogoFor(kit(LIGHT, null), true)).toEqual({
      url: LIGHT,
      ground: 'light',
    });
    expect(teamLogoFor(kit(null, DARK), false)).toEqual({ url: DARK, ground: 'dark' });
    expect(teamLogoFor(kit(null, null), false)).toBeNull();
    expect(teamLogoFor(null, true)).toBeNull();
  });
});

describe('readTeamLogos', () => {
  it('keeps each team’s valid logos and drops a team left with none', () => {
    expect(
      readTeamLogos({
        logos: {
          t1: { light: LIGHT, dark: 'https://example.com/x.png' },
          t2: { light: 7, dark: null },
          t3: null,
          t4: { dark: DARK },
          t5: { light: null, dark: null, own: OWN },
          t6: { own: 'data:image/svg+xml;base64,PHN2Zz4=' },
        },
        organisations: { o1: ORG, o2: 'data:image/svg+xml;base64,PHN2Zz4=', o3: 4 },
      }),
    ).toEqual({
      teams: {
        t1: kit(LIGHT, null),
        t4: kit(null, DARK),
        t5: { light: null, dark: null, own: OWN },
      },
      organisations: { o1: ORG },
    });
    expect(readTeamLogos(null)).toEqual({ teams: {}, organisations: {} });
    expect(readTeamLogos({ logos: 'x', organisations: 'y' })).toEqual({
      teams: {},
      organisations: {},
    });
  });

  it('is one request to accounts’ team-logos route', async () => {
    const doFetch = vi.fn(
      async (_url: string) =>
        new Response(
          JSON.stringify({ logos: { t1: kit(LIGHT, null) }, organisations: { o1: ORG } }),
        ),
    );
    const host = createTeamsHost({
      baseUrl: '/api/workspace/account/',
      fetch: doFetch as unknown as typeof fetch,
    });
    expect(await host.teamLogos!()).toEqual({
      teams: { t1: kit(LIGHT, null) },
      organisations: { o1: ORG },
    });
    expect(doFetch).toHaveBeenCalledTimes(1);
    expect(doFetch.mock.calls[0]![0]).toBe('/api/workspace/account/brand-kit/team-logos');
  });
});

describe('the kept logos', () => {
  it('reads once however often it is asked, and refreshes only once read', async () => {
    const first = deferred<SpaceLogos>();
    const read = vi.fn(() => first.promise);
    const store = createTeamLogoStore(read);
    const seen = vi.fn();
    const stop = store.subscribe(seen);
    store.refresh();
    expect(read).not.toHaveBeenCalled();
    store.load();
    store.load();
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve(only({ t1: kit(LIGHT, null) })));
    expect(store.snapshot().teams.get('t1')).toEqual(kit(LIGHT, null));
    expect(seen).toHaveBeenCalledTimes(1);
    store.load();
    expect(read).toHaveBeenCalledTimes(1);
    read.mockImplementation(async () => only({ t2: kit(null, DARK) }));
    await act(async () => store.refresh());
    expect(read).toHaveBeenCalledTimes(2);
    expect([...store.snapshot().teams.keys()]).toEqual(['t2']);
    stop();
  });

  it('keeps what it had when a read fails, and a later refresh tries again', async () => {
    const read = vi.fn(async (): Promise<SpaceLogos> => {
      throw new Error('offline');
    });
    const store = createTeamLogoStore(read);
    await act(async () => store.load());
    expect(store.snapshot().teams.size).toBe(0);
    store.load();
    expect(read).toHaveBeenCalledTimes(1);
    read.mockImplementation(async () => only({ t1: kit(LIGHT, null) }));
    await act(async () => store.refresh());
    expect(store.snapshot().teams.get('t1')?.light).toBe(LIGHT);
  });

  it('ignores an older read answered after a newer one', async () => {
    const older = deferred<SpaceLogos>();
    const newer = deferred<SpaceLogos>();
    const read = vi.fn().mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
    const store = createTeamLogoStore(read);
    store.load();
    store.refresh();
    await act(async () => newer.resolve(only({ t2: kit(LIGHT, null) })));
    await act(async () => older.resolve(only({ t1: kit(LIGHT, null) })));
    await act(async () => older.reject(new Error('late')));
    expect([...store.snapshot().teams.keys()]).toEqual(['t2']);
  });

  it('lays a saved kit’s logos over the kept ones, and drops a team saved with none', () => {
    const store = createTeamLogoStore(async () => only({}));
    store.set('t1', { light: LIGHT, dark: null });
    expect(store.snapshot().teams.get('t1')?.light).toBe(LIGHT);
    store.set('t1', { light: null, dark: null });
    expect(store.snapshot().teams.has('t1')).toBe(false);
    store.set('t2', { light: null, dark: DARK });
    store.set('t2', null);
    expect(store.snapshot().teams.size).toBe(0);
  });

  it('keeps a team’s own logo through a kit save, and its kit’s logos through an own-logo save', () => {
    const store = createTeamLogoStore(async () => only({}));
    const seen = vi.fn();
    store.subscribe(seen);
    store.setOwn('t1', OWN);
    store.set('t1', { light: LIGHT, dark: null });
    expect(store.snapshot().teams.get('t1')).toEqual({ light: LIGHT, dark: null, own: OWN });
    store.setOwn('t1', null);
    expect(store.snapshot().teams.get('t1')).toEqual(kit(LIGHT, null));
    store.set('t1', null);
    expect(store.snapshot().teams.has('t1')).toBe(false);
    expect(seen).toHaveBeenCalledTimes(4);
  });

  it('keeps the organisations’ logos, and lays a saved or removed one over them', async () => {
    const store = createTeamLogoStore(async () => ({ teams: {}, organisations: { o1: ORG } }));
    await act(async () => store.load());
    expect(store.snapshot().organisations.get('o1')).toBe(ORG);
    store.setOrganisation('o2', ORG);
    store.setOrganisation('o1', null);
    expect([...store.snapshot().organisations.keys()]).toEqual(['o2']);
  });

  it('is one store per host, and none for a host that can’t read logos', () => {
    const host = { teamLogos: async () => only({}) } as unknown as TeamsHost;
    expect(teamLogoStore(host)).toBe(teamLogoStore(host));
    expect(teamLogoStore({} as TeamsHost)).toBeNull();
    expect(teamLogoStore(null)).toBeNull();
  });
});

describe('<TeamLogo>', () => {
  afterEach(cleanup);

  it('draws one picture fitted whole on its ground when one logo serves both themes', () => {
    const { container } = render(<TeamLogo logos={kit(LIGHT, null)} size="tile" />);
    const imgs = container.querySelectorAll('img');
    expect(imgs).toHaveLength(1);
    expect(imgs[0]!.getAttribute('src')).toBe(LIGHT);
    expect(imgs[0]!.getAttribute('alt')).toBe('');
    expect(imgs[0]!.className).toContain('object-contain');
    expect(imgs[0]!.className).toContain('size-6');
    expect(imgs[0]!.className).toContain('bg-white');
    expect(imgs[0]!.dataset.teamLogo).toBe('light');
  });

  it('draws the light logo in light mode and the dark one in dark mode, each on its ground', () => {
    const { container } = render(<TeamLogo logos={kit(LIGHT, DARK)} size="glyph" />);
    const [light, dark] = [...container.querySelectorAll('img')];
    expect(light!.className).toContain('dark:hidden');
    expect(light!.className).toContain('size-4');
    expect(dark!.getAttribute('src')).toBe(DARK);
    expect(dark!.className).toContain('hidden dark:block');
    expect(dark!.className).toContain('bg-slate-900');
  });

  it('rings the current team’s logo in the brand colour', () => {
    const { container } = render(<TeamLogo logos={kit(null, DARK)} size="tile" current />);
    expect(container.querySelector('img')!.className).toContain('ring-brand-500');
  });

  it('draws the team’s own square logo first, filling its tile, at the rail’s size too', () => {
    const own = { light: LIGHT, dark: DARK, own: OWN };
    const { container, rerender } = render(<TeamLogo logos={own} size="tile" current />);
    const imgs = container.querySelectorAll('img');
    expect(imgs).toHaveLength(1);
    expect(imgs[0]!.getAttribute('src')).toBe(OWN);
    expect(imgs[0]!.dataset.teamLogo).toBe('own');
    expect(imgs[0]!.className).toContain('size-6');
    expect(imgs[0]!.className).toContain('object-cover');
    expect(imgs[0]!.className).toContain('ring-brand-500');
    rerender(<TeamLogo logos={own} size="glyph" />);
    expect(container.querySelector('img')!.className).toContain('size-4');
    expect(container.querySelector('img')!.className).not.toContain('ring-brand-500');
  });

  it('draws nothing with no logo', () => {
    const { container } = render(<TeamLogo logos={kit(null, null)} size="tile" />);
    expect(container.innerHTML).toBe('');
  });
});

function teamsHost(logos: Record<string, TeamLogos>, organisations: Record<string, string> = {}) {
  return {
    myTeams: vi.fn(async () => ({
      teams: [
        { id: 't1', name: 'Design', memberCount: 1 },
        { id: 't2', name: 'Sales', memberCount: 1 },
      ],
      invitations: [],
    })),
    team: vi.fn(async () => null),
    teamLogos: vi.fn(async () => ({ teams: logos, organisations })),
  } as unknown as TeamsHost & { teamLogos: ReturnType<typeof vi.fn> };
}

const TEAMS = [
  { id: 't1', name: 'Design' },
  { id: 't2', name: 'Sales' },
];

describe('in the sidebar and the rail', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    teamChanges.reset();
  });

  it('wears a team’s logo in its row, keeps the glyph for one without, in one request', async () => {
    const host = teamsHost({ t1: kit(LIGHT, DARK) });
    render(
      <Explorer
        app="livedocuments"
        client={createFakeIndex({ items: [] }).client}
        view={{ kind: 'team', id: 't1' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
        teams={TEAMS}
        teamsHost={host}
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    const design = await within(nav).findByRole('treeitem', { name: 'Design' });
    await waitFor(() => expect(design.querySelectorAll('img[data-team-logo]')).toHaveLength(2));
    // The current team's logo is ringed in the brand colour, never filled.
    expect(design.querySelector('img')!.className).toContain('ring-brand-500');
    const sales = within(nav).getByRole('treeitem', { name: 'Sales' });
    expect(sales.querySelector('img')).toBeNull();
    expect(sales.querySelector('svg')).toBeTruthy();
    expect(host.teamLogos).toHaveBeenCalledTimes(1);
  });

  it('wears a team’s own logo over its kit’s in its row', async () => {
    const host = teamsHost({ t2: { light: LIGHT, dark: null, own: OWN } });
    render(
      <Explorer
        app="livediagram"
        client={createFakeIndex({ items: [] }).client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
        teams={TEAMS}
        teamsHost={host}
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    const sales = await within(nav).findByRole('treeitem', { name: 'Sales' });
    await waitFor(() => expect(sales.querySelector('img')?.getAttribute('src')).toBe(OWN));
    expect(sales.querySelectorAll('img')).toHaveLength(1);
  });

  it('wears it on the editor panel’s rail entry', async () => {
    const host = teamsHost({ t2: kit(LIGHT, null) });
    render(
      <ExplorerPanel
        app="liveplanner"
        client={createFakeIndex({ items: [] }).client}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        onOpenExplorer={vi.fn()}
        teams={TEAMS}
        teamsHost={host}
      />,
    );
    const rail = within(screen.getByRole('navigation', { name: 'Explorer sections' }));
    const sales = rail.getByRole('button', { name: 'Sales' });
    await waitFor(() => expect(sales.querySelector('img')?.getAttribute('src')).toBe(LIGHT));
    expect(rail.getByRole('button', { name: 'Design' }).querySelector('img')).toBeNull();
    expect(host.teamLogos).toHaveBeenCalledTimes(1);
  });
});

describe('<OrganisationPicture>', () => {
  afterEach(cleanup);

  it('draws the kept logo, else the one the page read, else the fallback', async () => {
    const host = teamsHost({}, { o1: ORG });
    const wrap = (child: React.ReactNode) => (
      <TeamsProvider host={host} signedIn eager={false}>
        {child}
      </TeamsProvider>
    );
    const { rerender } = render(
      wrap(<OrganisationPicture organisationId="o1" size={40} fallback={<span>OR</span>} />),
    );
    await waitFor(() =>
      expect(document.querySelector('img[data-organisation-logo]')?.getAttribute('src')).toBe(ORG),
    );
    expect(document.querySelector('img')!.className).toContain('size-10');
    rerender(
      wrap(
        <OrganisationPicture
          organisationId="o2"
          size={24}
          known={OWN}
          fallback={<span>OR</span>}
        />,
      ),
    );
    expect(document.querySelector('img')!.getAttribute('src')).toBe(OWN);
    rerender(
      wrap(<OrganisationPicture organisationId="o3" size={24} fallback={<span>NO</span>} />),
    );
    expect(screen.getByText('NO')).toBeTruthy();
    expect(host.teamLogos).toHaveBeenCalledTimes(1);
  });
});
