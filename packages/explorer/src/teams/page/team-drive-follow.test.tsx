// The rest of the page follows a space's Google Drive card, and the card follows the people beside it
// (liveworkspace/docs/specs/005-drive/drive.md "The space's card"): the header's pill after Pause, Resume, Rename Folder,
// Disconnect and a connection just made, with no reload; the card after its connector is removed or made a member; and
// a card that couldn't be read, which offers to try again and never to connect.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DriveAdminConnectionAnswer, DriveTeamConnectionAnswer } from '@liveworkspace/drive';
import type { DriveResult } from '@liveworkspace/drive/client';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import { Explorer } from '../../explorer/Explorer';
import type { ExplorerDriveHost } from '../../drive/useDriveMarks';
import { TeamDriveCard } from './TeamDriveCard';

const ok = <T,>(data: T): DriveResult<T> => ({ ok: true, data });
const offline = { ok: false, status: 0, error: 'offline' } as DriveResult<never>;

const CONNECTED: Extract<DriveAdminConnectionAnswer, { connected: true }> = {
  connected: true,
  included: true,
  status: 'ok',
  reason: null,
  connectedBy: { id: 'user_ann', name: 'Ann Lee', you: false },
  rootFolderName: 'Design (liveworkspace)',
  rootFolderUrl: 'https://drive.google.com/drive/folders/f1',
  connectedAt: 1,
  lastSyncedAt: Date.now() - 2 * 60_000,
  syncing: false,
  progress: null,
  items: 4,
};
const STOPPED: DriveTeamConnectionAnswer = { connected: false, included: true, stopped: 'left' };

/** A Drive service whose one connection the card changes and the marks report. */
function service(start: DriveTeamConnectionAnswer = CONNECTED) {
  const state = { answer: start };
  const set = (answer: DriveTeamConnectionAnswer) => {
    state.answer = answer;
    return ok(answer);
  };
  const connection = () =>
    'connected' in state.answer && state.answer.connected && !('view' in state.answer)
      ? state.answer
      : null;
  const team = {
    teamConnection: vi.fn(async () => ok(state.answer)),
    checkTeam: vi.fn(async () => ok(state.answer)),
    renameTeamFolder: vi.fn(async (_t: string, name: string) =>
      set({ ...CONNECTED, rootFolderName: name }),
    ),
    pauseTeam: vi.fn(async (_t: string, paused: boolean) =>
      set({ ...CONNECTED, reason: paused ? 'admin' : null }),
    ),
    disconnectTeam: vi.fn(async () => {
      set({ connected: false, included: true });
      return ok<unknown>(null);
    }),
  };
  const client = {
    config: vi.fn(async () =>
      ok({ enabled: true, connected: connection() !== null, clientId: 'c' }),
    ),
    marks: vi.fn(async () => {
      const at = connection();
      return ok({
        spaces: at
          ? [{ space: 't1', connectedBy: at.connectedBy, paused: at.reason !== null, admin: null }]
          : [],
      });
    }),
  };
  const host: ExplorerDriveHost = {
    client,
    workspaceOrigin: 'https://lw.test',
    team,
  };
  return { state, set, team, client, host };
}

const details = (annRole: 'admin' | 'member' = 'admin', ann = true): TeamDetails => ({
  team: { id: 't1', name: 'Design', organisation: null, myRole: 'admin', myMemberId: 'm1' },
  members: [
    {
      id: 'm1',
      userId: 'user_me',
      email: 'me@x.test',
      name: 'Sam Doe',
      role: 'admin',
      status: 'joined',
    },
    ...(ann
      ? [
          {
            id: 'm2',
            userId: 'user_ann',
            email: 'ann@x.test',
            name: 'Ann Lee',
            role: annRole,
            status: 'joined' as const,
          },
        ]
      : []),
  ],
  inviteLink: null,
});

function page(drive: ExplorerDriveHost, teams: Partial<TeamsHost>) {
  render(
    <Explorer
      app="liveplanner"
      client={createFakeIndex({ items: [makeItem(1, { teamId: 't1' })] }).client}
      view={{ kind: 'team', id: 't1', tab: 'people' }}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[{ id: 't1', name: 'Design' }]}
      teamsHost={
        {
          myTeams: vi.fn(async () => ({
            teams: [{ id: 't1', name: 'Design', memberCount: 2 }],
            invitations: [],
          })),
          ...teams,
        } as unknown as TeamsHost
      }
      drive={drive}
    />,
  );
}

const card = () => document.querySelector<HTMLElement>('[data-team-drive]')!;
/** The card once it is drawn: its code loads lazily (PeopleTab), so the header's pill can show first. */
const findCard = () =>
  waitFor(() => {
    expect(card()).not.toBeNull();
    return card();
  });
const pill = (name: 'Sync Enabled' | 'Sync Paused') =>
  screen.findByRole('button', { name: new RegExp(`^${name}`) });
const noPill = () =>
  waitFor(() =>
    expect(screen.queryByRole('button', { name: /^Sync (Enabled|Paused)/ })).toBeNull(),
  );
const press = async (name: string) =>
  fireEvent.click(await within(await findCard()).findByRole('button', { name }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the header’s pill follows the card', () => {
  it('says Sync Paused after Pause, Sync Enabled after Resume, and goes after Disconnect', async () => {
    const drive = service();
    page(drive.host, { team: vi.fn(async () => details()) });
    expect(await pill('Sync Enabled')).toBeTruthy();
    await press('Pause');
    expect(await pill('Sync Paused')).toBeTruthy();
    await press('Resume');
    expect(await pill('Sync Enabled')).toBeTruthy();
    await press('Disconnect');
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Disconnect' }),
    );
    await noPill();
  });

  it('reads the marks again after Rename Folder', async () => {
    const drive = service();
    page(drive.host, { team: vi.fn(async () => details()) });
    await pill('Sync Enabled');
    const reads = drive.client.marks.mock.calls.length;
    await press('Rename Folder');
    fireEvent.change(within(card()).getByRole('textbox', { name: 'New folder name' }), {
      target: { value: 'Elsewhere' },
    });
    await press('Save');
    await waitFor(() => expect(drive.client.marks.mock.calls.length).toBe(reads + 1));
  });

  it('shows once a connection just made reaches the card, with none when the page opened', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal('location', {
      ...window.location,
      href: 'https://lw.test/explorer/team?id=t1&tab=people&drive=connected',
      search: '?id=t1&tab=people&drive=connected',
      assign: vi.fn(),
    });
    vi.spyOn(window.history, 'replaceState').mockImplementation(() => {});
    const drive = service({ connected: false, included: true });
    page(drive.host, { team: vi.fn(async () => details()) });
    await waitFor(() => expect(drive.team.checkTeam).toHaveBeenCalled());
    await noPill();
    drive.set(CONNECTED);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_100);
    });
    expect(await pill('Sync Enabled')).toBeTruthy();
  });
});

describe('a card come back from Google', () => {
  it('offers Connect again once that connection is disconnected, rather than staying busy', async () => {
    vi.stubGlobal('location', {
      ...window.location,
      href: 'https://lw.test/explorer/team?id=t1&tab=people&drive=connected',
      search: '?id=t1&tab=people&drive=connected',
      assign: vi.fn(),
    });
    vi.spyOn(window.history, 'replaceState').mockImplementation(() => {});
    const drive = service();
    render(
      <TeamDriveCard
        teamId="t1"
        teamName="Design"
        admin
        host={{ ...drive.host, team: drive.host.team! }}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Disconnect' }),
    );
    const connect = await screen.findByRole('button', { name: 'Connect Google Drive' });
    expect(connect.getAttribute('aria-busy')).not.toBe('true');
    expect(card().querySelector('[aria-live] span:not(.invisible)')?.textContent).toBe(
      'Not connected',
    );
  });
});

describe('the card follows the people beside it', () => {
  it('says why the sync stopped once its connector is removed, with nothing left to pause', async () => {
    const drive = service();
    let members = details();
    page(drive.host, {
      team: vi.fn(async () => members),
      removeMember: vi.fn(async () => {
        drive.set(STOPPED);
        members = details('admin', false);
        return { ok: true as const, value: { teamDeleted: false, removed: 'member' as const } };
      }),
    });
    expect(await pill('Sync Enabled')).toBeTruthy();
    expect(await within(await findCard()).findByRole('button', { name: 'Pause' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ann Lee options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Remove Member' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove Member' }),
    );
    expect(await within(card()).findByText(/the person who connected it left/)).toBeTruthy();
    expect(within(card()).queryByRole('button', { name: 'Pause' })).toBeNull();
    expect(within(card()).queryByRole('button', { name: 'Disconnect' })).toBeNull();
    await noPill();
  });

  it('reads again when a role changes, and once more for the pass that pauses the sync', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const drive = service();
    const host = drive.host;
    const cardFor = (roster: string) => (
      <TeamDriveCard
        teamId="t1"
        teamName="Design"
        admin
        roster={roster}
        host={{ ...host, team: host.team! }}
      />
    );
    const view = render(cardFor('m2:admin'));
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeTruthy();
    view.rerender(cardFor('m2:member'));
    await waitFor(() => expect(drive.team.checkTeam).toHaveBeenCalledTimes(2));
    // The check only queued the pass: what it found is read a moment later.
    drive.set({ ...CONNECTED, status: 'needs_reconnect', reason: 'admin_left' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_100);
    });
    expect(await screen.findByText(/Ann Lee\u2069 is no longer an admin/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
  });
});

describe('a card that couldn’t be read', () => {
  it('says so and tries again, and never offers to connect', async () => {
    const drive = service();
    drive.team.checkTeam.mockResolvedValueOnce(offline).mockResolvedValueOnce(offline);
    render(
      <TeamDriveCard
        teamId="t1"
        teamName="Design"
        admin
        host={{ ...drive.host, team: drive.host.team! }}
      />,
    );
    expect(
      await screen.findByText('Couldn’t read this space’s Google Drive sync just now.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Connect Google Drive' })).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(drive.team.checkTeam).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Try Again' }).getAttribute('aria-busy')).not.toBe(
        'true',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeTruthy();
  });
});
