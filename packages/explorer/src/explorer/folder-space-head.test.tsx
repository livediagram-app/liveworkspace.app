// A folder keeps its space's head (liveworkspace/docs/specs/004-index/one-explorer.md "A folder keeps its space's
// head", Work Tracker 1836): inside a team's or My Work's folder the space's own header and tabs stay, Files lit, then
// the path from Files, Back and the folder's name as the page's heading. The badge and name open the space (never the
// logo's dialog), the path's steps and Files open their levels, the head is the same element going in and out of
// folders, and it reads no team details the page doesn't already hold.
import type { Folder } from '@liveworkspace/index-client';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamDetails, TeamsHost } from '../data/teams';
import { teamChanges } from '../data/teamChanges';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';

const folder = (id: string, name: string, parentId: string | null, teamId: string | null) =>
  ({ id, name, parentId, teamId, ownerId: 'user_me', createdAt: 1, updatedAt: 1 }) satisfies Folder;

const FOLDERS = [
  folder('f1', 'Specs', null, null),
  folder('f2', 'Drafts', 'f1', null),
  folder('t1', 'Team Specs', null, 'team1'),
  folder('t2', 'Team Drafts', 't1', 'team1'),
  folder('t3', 'Team Notes', null, 'team1'),
];

const details = (role: 'admin' | 'member' = 'admin'): TeamDetails => ({
  team: {
    id: 'team1',
    name: 'Design',
    organisation: 'Northwind',
    myRole: role,
    myMemberId: 'm1',
  },
  members: [
    {
      id: 'm1',
      userId: 'user_me',
      email: 'me@x.test',
      name: 'Sam Doe',
      role,
      status: 'joined',
    },
  ],
  inviteLink: null,
});

function teamsHost(role: 'admin' | 'member' = 'admin', over: Partial<TeamsHost> = {}): TeamsHost {
  return {
    myTeams: vi.fn(async () => ({
      teams: [{ id: 'team1', name: 'Design', memberCount: 1, role }],
      invitations: [],
    })),
    team: vi.fn(async () => details(role)),
    setTeamLogo: vi.fn(),
    ...over,
  } as unknown as TeamsHost;
}

function page(
  view: ExplorerView,
  {
    host = teamsHost(),
    teams = [{ id: 'team1', name: 'Design' }],
  }: { host?: TeamsHost; teams?: { id: string; name: string }[] } = {},
) {
  const onNavigate = vi.fn();
  const props = {
    app: 'liveplanner' as const,
    client: createFakeIndex({
      folders: FOLDERS,
      items: [makeItem(1, { teamId: 'team1', folderId: 't2' }), makeItem(2, { folderId: 'f2' })],
    }).client,
    onNavigate,
    itemHref: (i: { id: string }) => `/p/${i.id}`,
    onCreate: vi.fn(),
    viewerId: 'user_me',
    heroHidden: true,
    teams,
    teamsHost: host,
  };
  const out = render(<Explorer {...props} view={view} />);
  return {
    host,
    onNavigate,
    redraw: (next: ExplorerView) => out.rerender(<Explorer {...props} view={next} />),
  };
}

const path = () => within(screen.getByRole('navigation', { name: 'Folder path' }));
const pathSteps = () =>
  path()
    .getAllByRole('button')
    .map((b) => b.textContent);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('liveworkspace:explorer-view-mode', 'list');
});
afterEach(() => {
  cleanup();
  teamChanges.reset();
  vi.restoreAllMocks();
});

describe('a team’s folder', () => {
  it('keeps the team’s header and tabs, Files lit, over the path and the folder’s name', async () => {
    page({ kind: 'team', id: 'team1', folderId: 't1' });
    // The folder's name is the page's heading; the team's name opens the team.
    expect(await screen.findByRole('heading', { level: 1, name: 'Team Specs' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Open Design' })).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1, name: 'Design' })).toBeNull();
    // Its header as on its page: the organisation and members line, Invite People for an admin.
    expect(screen.getByText('Northwind')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Invite People/ })).toBeTruthy();
    const files = screen.getByRole('tab', { name: /Files/ });
    expect(files.getAttribute('aria-selected')).toBe('true');
    expect(pathSteps()).toEqual(['Files']);
    // Back stays, beside the folder's name.
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
  });

  it('in a nested folder names each level above, each opening it', async () => {
    const { onNavigate } = page({ kind: 'team', id: 'team1', folderId: 't2' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Team Drafts' })).toBeTruthy();
    await screen.findByRole('button', { name: 'Open Design' });
    expect(pathSteps()).toEqual(['Files', 'Team Specs']);
    fireEvent.click(path().getByRole('button', { name: 'Team Specs' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 'team1', folderId: 't1' },
      '/explorer/team?id=team1&folder=t1',
    );
    fireEvent.click(path().getByRole('button', { name: 'Files' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 'team1', tab: 'files' },
      '/explorer/team?id=team1&tab=files',
    );
  });

  it('opens the team from its name and its badge, never the logo’s dialog', async () => {
    const { onNavigate } = page({ kind: 'team', id: 'team1', folderId: 't2' });
    fireEvent.click(await screen.findByRole('button', { name: 'Open Design' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 'team1' },
      '/explorer/team?id=team1',
    );
    onNavigate.mockClear();
    // The admin's badge is the logo's button on the team's own page; in a folder it opens the team.
    expect(screen.queryByRole('button', { name: /Team Logo/ })).toBeNull();
    fireEvent.click(document.querySelector('[data-space-open]')!);
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 'team1' },
      '/explorer/team?id=team1',
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the team’s Files root from the lit Files tab', async () => {
    const { onNavigate } = page({ kind: 'team', id: 'team1', folderId: 't1' });
    fireEvent.click(await screen.findByRole('tab', { name: /Files/ }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 'team1', tab: 'files' },
      '/explorer/team?id=team1&tab=files',
    );
  });

  it('keeps the same header going in and out of folders, reading the team no more', async () => {
    const { host, redraw } = page({ kind: 'team', id: 'team1', tab: 'files' });
    const name = await screen.findByRole('heading', { level: 1, name: 'Design' });
    const header = name.closest('header')!;
    await waitFor(() => expect(host.team).toHaveBeenCalledTimes(1));
    redraw({ kind: 'team', id: 'team1', folderId: 't1' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Team Specs' })).toBeTruthy();
    // The same header element, never redrawn or a skeleton between.
    expect(screen.getByRole('button', { name: 'Open Design' }).closest('header')).toBe(header);
    expect(document.querySelector('[data-team-members-loading]')).toBeNull();
    redraw({ kind: 'team', id: 'team1', folderId: 't2' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Team Drafts' })).toBeTruthy();
    redraw({ kind: 'team', id: 'team1', folderId: 't3' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Team Notes' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open Design' }).closest('header')).toBe(header);
    expect(host.team).toHaveBeenCalledTimes(1);
  });

  it('reached by a link, reads the team once, as its Files tab would, and draws its header', async () => {
    const { host } = page({ kind: 'team', id: 'team1', folderId: 't2' });
    expect(await screen.findByRole('button', { name: 'Open Design' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Team Drafts' })).toBeTruthy();
    expect(host.team).toHaveBeenCalledTimes(1);
  });

  it('shows a person not in the team the not-found card alone, nothing of the team', async () => {
    page(
      { kind: 'team', id: 'team1', folderId: 't1' },
      { host: teamsHost('member', { team: vi.fn(async () => null) }), teams: [] },
    );
    expect(await screen.findByText('Team not found')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Open Design' })).toBeNull();
    expect(screen.queryByRole('tab', { name: /Files/ })).toBeNull();
    expect(screen.queryByText('Northwind')).toBeNull();
  });

  it('a Member’s badge opens the team too', async () => {
    const { onNavigate } = page(
      { kind: 'team', id: 'team1', folderId: 't1' },
      { host: teamsHost('member') },
    );
    await screen.findByRole('button', { name: 'Open Design' });
    fireEvent.click(document.querySelector('[data-space-open]')!);
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 'team1' },
      '/explorer/team?id=team1',
    );
  });
});

describe('a My Work folder', () => {
  it('keeps My Work’s head and tabs over the path and the folder’s name', async () => {
    const { onNavigate } = page({ kind: 'folder', id: 'f2' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Drafts' })).toBeTruthy();
    const open = await screen.findByRole('button', { name: 'Open My Work' });
    expect(screen.queryByRole('heading', { level: 1, name: 'My Work' })).toBeNull();
    expect((await screen.findByRole('tab', { name: /Files/ })).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(pathSteps()).toEqual(['Files', 'Specs']);
    fireEvent.click(path().getByRole('button', { name: 'Files' }));
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'all' }, '/explorer/all');
    fireEvent.click(open);
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'dashboard' }, '/explorer/dashboard');
    fireEvent.click(document.querySelector('[data-space-open]')!);
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'dashboard' }, '/explorer/dashboard');
    fireEvent.click(screen.getByRole('tab', { name: /Files/ }));
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'all' }, '/explorer/all');
  });

  it('keeps My Work’s name as the heading on its own Files, with no path', async () => {
    page({ kind: 'all' });
    expect(await screen.findByRole('heading', { level: 1, name: 'My Work' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Folder path' })).toBeNull();
    expect(document.querySelector('[data-space-open]')).toBeNull();
  });

  it('a team folder at its plain folder address wears its team’s header', async () => {
    page({ kind: 'folder', id: 't2' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Team Drafts' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Open Design' })).toBeTruthy();
    expect(pathSteps()).toEqual(['Files', 'Team Specs']);
  });
});
