// A team's brand kit logo as its icon (liveworkspace/docs/specs/003-accounts/brand-kit.md "A team's logo is its icon",
// Work Tracker 1766): read once for every team and kept, the dark logo in dark mode when set, fitted on its own
// ground, in the sidebar's team row and the editor panel's rail; a team with no logo keeps the team glyph.
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTeamsHost, readTeamLogos, type TeamLogos, type TeamsHost } from '../data/teams';
import { teamChanges } from '../data/teamChanges';
import { Explorer } from '../explorer/Explorer';
import { ExplorerPanel } from '../panel/ExplorerPanel';
import { createFakeIndex } from '../test/fakeClient';
import { TeamLogo } from './TeamLogo';
import { createTeamLogoStore, teamLogoFor, teamLogoStore } from './team-logos';

const LIGHT = `data:image/png;base64,${'A'.repeat(40)}`;
const DARK = `data:image/webp;base64,${'B'.repeat(40)}`;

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
    const both = { light: LIGHT, dark: DARK };
    expect(teamLogoFor(both, true)).toEqual({ url: DARK, ground: 'dark' });
    expect(teamLogoFor(both, false)).toEqual({ url: LIGHT, ground: 'light' });
    expect(teamLogoFor({ light: LIGHT, dark: null }, true)).toEqual({
      url: LIGHT,
      ground: 'light',
    });
    expect(teamLogoFor({ light: null, dark: DARK }, false)).toEqual({ url: DARK, ground: 'dark' });
    expect(teamLogoFor({ light: null, dark: null }, false)).toBeNull();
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
        },
      }),
    ).toEqual({ t1: { light: LIGHT, dark: null }, t4: { light: null, dark: DARK } });
    expect(readTeamLogos(null)).toEqual({});
    expect(readTeamLogos({ logos: 'x' })).toEqual({});
  });

  it('is one request to accounts’ team-logos route', async () => {
    const doFetch = vi.fn(
      async (_url: string) =>
        new Response(JSON.stringify({ logos: { t1: { light: LIGHT, dark: null } } })),
    );
    const host = createTeamsHost({
      baseUrl: '/api/workspace/account/',
      fetch: doFetch as unknown as typeof fetch,
    });
    expect(await host.teamLogos!()).toEqual({ t1: { light: LIGHT, dark: null } });
    expect(doFetch).toHaveBeenCalledTimes(1);
    expect(doFetch.mock.calls[0]![0]).toBe('/api/workspace/account/brand-kit/team-logos');
  });
});

describe('the kept logos', () => {
  it('reads once however often it is asked, and refreshes only once read', async () => {
    const first = deferred<Record<string, TeamLogos>>();
    const read = vi.fn(() => first.promise);
    const store = createTeamLogoStore(read);
    const seen = vi.fn();
    const stop = store.subscribe(seen);
    store.refresh();
    expect(read).not.toHaveBeenCalled();
    store.load();
    store.load();
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve({ t1: { light: LIGHT, dark: null } }));
    expect(store.snapshot().get('t1')).toEqual({ light: LIGHT, dark: null });
    expect(seen).toHaveBeenCalledTimes(1);
    store.load();
    expect(read).toHaveBeenCalledTimes(1);
    read.mockImplementation(async () => ({ t2: { light: null, dark: DARK } }));
    await act(async () => store.refresh());
    expect(read).toHaveBeenCalledTimes(2);
    expect([...store.snapshot().keys()]).toEqual(['t2']);
    stop();
  });

  it('keeps what it had when a read fails, and a later refresh tries again', async () => {
    const read = vi.fn(async (): Promise<Record<string, TeamLogos>> => {
      throw new Error('offline');
    });
    const store = createTeamLogoStore(read);
    await act(async () => store.load());
    expect(store.snapshot().size).toBe(0);
    store.load();
    expect(read).toHaveBeenCalledTimes(1);
    read.mockImplementation(async () => ({ t1: { light: LIGHT, dark: null } }));
    await act(async () => store.refresh());
    expect(store.snapshot().get('t1')?.light).toBe(LIGHT);
  });

  it('ignores an older read answered after a newer one', async () => {
    const older = deferred<Record<string, TeamLogos>>();
    const newer = deferred<Record<string, TeamLogos>>();
    const read = vi.fn().mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
    const store = createTeamLogoStore(read);
    store.load();
    store.refresh();
    await act(async () => newer.resolve({ t2: { light: LIGHT, dark: null } }));
    await act(async () => older.resolve({ t1: { light: LIGHT, dark: null } }));
    await act(async () => older.reject(new Error('late')));
    expect([...store.snapshot().keys()]).toEqual(['t2']);
  });

  it('lays a saved kit’s logos over the kept ones, and drops a team saved with none', () => {
    const store = createTeamLogoStore(async () => ({}));
    store.set('t1', { light: LIGHT, dark: null });
    expect(store.snapshot().get('t1')?.light).toBe(LIGHT);
    store.set('t1', { light: null, dark: null });
    expect(store.snapshot().has('t1')).toBe(false);
    store.set('t2', { light: null, dark: DARK });
    store.set('t2', null);
    expect(store.snapshot().size).toBe(0);
  });

  it('is one store per host, and none for a host that can’t read logos', () => {
    const host = { teamLogos: async () => ({}) } as unknown as TeamsHost;
    expect(teamLogoStore(host)).toBe(teamLogoStore(host));
    expect(teamLogoStore({} as TeamsHost)).toBeNull();
    expect(teamLogoStore(null)).toBeNull();
  });
});

describe('<TeamLogo>', () => {
  afterEach(cleanup);

  it('draws one picture fitted whole on its ground when one logo serves both themes', () => {
    const { container } = render(<TeamLogo logos={{ light: LIGHT, dark: null }} size="tile" />);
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
    const { container } = render(<TeamLogo logos={{ light: LIGHT, dark: DARK }} size="glyph" />);
    const [light, dark] = [...container.querySelectorAll('img')];
    expect(light!.className).toContain('dark:hidden');
    expect(light!.className).toContain('size-4');
    expect(dark!.getAttribute('src')).toBe(DARK);
    expect(dark!.className).toContain('hidden dark:block');
    expect(dark!.className).toContain('bg-slate-900');
  });

  it('rings the current team’s logo in the brand colour', () => {
    const { container } = render(
      <TeamLogo logos={{ light: null, dark: DARK }} size="tile" current />,
    );
    expect(container.querySelector('img')!.className).toContain('ring-brand-500');
  });

  it('draws nothing with no logo', () => {
    const { container } = render(<TeamLogo logos={{ light: null, dark: null }} size="tile" />);
    expect(container.innerHTML).toBe('');
  });
});

function teamsHost(logos: Record<string, TeamLogos>) {
  return {
    myTeams: vi.fn(async () => ({
      teams: [
        { id: 't1', name: 'Design', memberCount: 1 },
        { id: 't2', name: 'Sales', memberCount: 1 },
      ],
      invitations: [],
    })),
    team: vi.fn(async () => null),
    teamLogos: vi.fn(async () => logos),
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
    const host = teamsHost({ t1: { light: LIGHT, dark: DARK } });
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

  it('wears it on the editor panel’s rail entry', async () => {
    const host = teamsHost({ t2: { light: LIGHT, dark: null } });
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
