// A space's Google Drive card (liveworkspace/docs/specs/005-drive/drive.md "The space's card"): who sees what (an
// organisation's admin entering a team, an admin, a member, My Work's owner), the ⋯ menu's Google Drive Sync, and every
// state the card draws: not connected, connecting back from Google, cancelled, connected by another admin, offline, paused
// (by an admin, the connector gone, or their grant revoked), stopped, rename, disconnect, a refusal, and no Drive in the
// deployment.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DriveAdminConnectionAnswer, DriveTeamConnectionAnswer } from '@liveworkspace/drive';
import type { DriveResult } from '@liveworkspace/drive/client';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import type { ExplorerView } from '../../views';
import { Explorer } from '../../explorer/Explorer';
import type { ExplorerDriveHost, TeamDriveClient } from '../../drive/useDriveMarks';
import {
  meResponse,
  serviceFetch,
  setProForTests,
  team,
} from '@liveworkspace/subscription-ui/testing';
import { withPro } from '@liveworkspace/subscription-ui/testing/who';
import { TeamDriveCard } from './TeamDriveCard';

const ok = <T,>(data: T): DriveResult<T> => ({ ok: true, data });
const refused = (status: number, error: string): DriveResult<never> =>
  ({ ok: false, status, error }) as DriveResult<never>;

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

function teamClient(
  answer: DriveResult<DriveTeamConnectionAnswer> = ok({ connected: false, included: true }),
) {
  const client = {
    teamConnection: vi.fn(async () => answer),
    checkTeam: vi.fn(async () => answer),
    renameTeamFolder: vi.fn(
      async (_t: string, name: string): Promise<DriveResult<DriveTeamConnectionAnswer>> =>
        ok({ ...CONNECTED, rootFolderName: name }),
    ),
    pauseTeam: vi.fn(
      async (_t: string, paused: boolean): Promise<DriveResult<DriveTeamConnectionAnswer>> =>
        ok({ ...CONNECTED, reason: paused ? 'admin' : null }),
    ),
    disconnectTeam: vi.fn(async () => ok<unknown>(null)),
  };
  return client as typeof client & TeamDriveClient;
}

function driveHost(team: TeamDriveClient | undefined): ExplorerDriveHost {
  return {
    client: {
      config: async () => ok({ enabled: true, connected: false, clientId: 'c' }),
      marks: async () => ok({ spaces: [] }),
    },
    workspaceOrigin: 'https://lw.test',
    ...(team ? { team } : {}),
  };
}

let assign: ReturnType<typeof vi.fn>;
beforeEach(() => {
  assign = vi.fn();
  vi.stubGlobal('location', {
    ...window.location,
    href: 'https://lw.test/explorer/team?id=t1&tab=people',
    search: '?id=t1&tab=people',
    assign,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const ground = () =>
  document.querySelector('[data-team-drive] [data-picture]')?.getAttribute('data-picture');
const arrow = () => document.querySelector('[data-drive-arrow]')?.getAttribute('data-drive-arrow');

function card(client: TeamDriveClient, { admin = true, teamId = 't1' } = {}) {
  render(
    <TeamDriveCard
      teamId={teamId}
      teamName="Design"
      admin={admin}
      host={{ ...driveHost(client), team: client }}
    />,
  );
  return () => document.querySelector<HTMLElement>('[data-team-drive]');
}

describe('what the page already knows while the card asks', () => {
  const waiting = () => {
    const client = teamClient();
    client.checkTeam.mockImplementation(() => new Promise(() => {}));
    client.teamConnection.mockImplementation(() => new Promise(() => {}));
    return client;
  };

  it('stands as the setup card, nothing to press, when nothing is known', () => {
    const el = card(waiting());
    expect(el()!.getAttribute('data-team-drive')).toBe('not-connected');
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Connect Google Drive' }).disabled,
    ).toBe(true);
    expect([ground(), arrow()]).toEqual(['quiet', 'flowing']);
  });

  it('stands on the offer where the space is on Free, and keeps the same box when the answer lands', async () => {
    setProForTests(true);
    try {
      const client = teamClient();
      let answer!: (a: DriveResult<DriveTeamConnectionAnswer>) => void;
      client.checkTeam.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
      const { fetcher } = serviceFetch({
        me: meResponse({ teams: [team('t:t1', 'Design', 'admin')] }),
      });
      render(
        withPro(
          <TeamDriveCard
            teamId="t1"
            teamName="Design"
            admin
            host={{ ...driveHost(client), team: client }}
          />,
          fetcher,
        ),
      );
      await waitFor(() => expect(ground()).toBe('offer'));
      const box = document.querySelector('[data-team-drive]')!;
      expect(box.getAttribute('data-team-drive')).toBe('checking');
      expect(within(box as HTMLElement).queryByRole('button')).toBeNull();
      await act(async () => answer(ok({ connected: false, included: false })));
      expect(await screen.findByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
      expect(document.querySelector('[data-team-drive]')).toBe(box);
    } finally {
      setProForTests(false);
    }
  });
});

describe('the card’s states', () => {
  it('offers the folder name and Connect when not connected, and leaves for Google with the team', async () => {
    const client = teamClient();
    const el = card(client);
    const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Folder name' });
    await waitFor(() => expect(field.disabled).toBe(false));
    expect(field.value).toBe('Design (liveworkspace)');
    expect(el()!.getAttribute('data-team-drive')).toBe('not-connected');
    expect(screen.getByText(/One admin connects it for everyone/)).toBeTruthy();
    expect(client.checkTeam).toHaveBeenCalledWith('t1');
    fireEvent.change(field, { target: { value: '  ' } });
    expect(screen.getByText('Give the folder a name.')).toBeTruthy();
    const connect = screen.getByRole<HTMLButtonElement>('button', { name: 'Connect Google Drive' });
    expect(connect.disabled).toBe(true);
    fireEvent.change(field, { target: { value: 'Design Drive' } });
    fireEvent.click(connect);
    expect(assign).toHaveBeenCalledTimes(1);
    const to = new URL(assign.mock.calls[0]![0] as string);
    expect(to.origin + to.pathname).toBe('https://lw.test/drive/connect');
    expect(to.searchParams.get('team')).toBe('t1');
    expect(to.searchParams.get('folder')).toBe('Design Drive');
    const back = new URL(to.searchParams.get('return')!);
    expect(back.searchParams.get('tab')).toBe('people');
    expect(back.searchParams.get('at')).toBe('drive');
    // Pressed once: a second press doesn't leave twice.
    fireEvent.click(connect);
    expect(assign).toHaveBeenCalledTimes(1);
    // Back from Google out of the browser's cache: the button is let go, and a press leaves again.
    const shown = new Event('pageshow');
    Object.defineProperty(shown, 'persisted', { value: true });
    act(() => void window.dispatchEvent(shown));
    expect(connect.getAttribute('aria-busy')).not.toBe('true');
    fireEvent.click(connect);
    expect(assign).toHaveBeenCalledTimes(2);
  });

  it('shows another admin who connected it, the folder as a link to Drive, and when it last synced', async () => {
    card(teamClient(ok(CONNECTED)));
    expect(await screen.findByText('Connected by \u2068Ann Lee\u2069')).toBeTruthy();
    const link = screen.getByRole('link', { name: /Design \(liveworkspace\)/ });
    expect(link.getAttribute('href')).toBe('https://drive.google.com/drive/folders/f1');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(screen.getByText('Last synced 2 min ago')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rename Folder' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reconnect' })).toBeNull();
    expect([ground(), arrow()]).toEqual(['calm', 'flowing']);
  });

  it('says by you to the admin who connected it, and copying while a first copy runs', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const client = teamClient(
      ok({
        ...CONNECTED,
        connectedBy: { id: 'user_me', name: 'Sam', you: true },
        progress: { done: 3, total: 12 },
        syncing: true,
      }),
    );
    card(client);
    expect(await screen.findByText('Connected by you')).toBeTruthy();
    expect(screen.getAllByText('Copying 3 of 12…').length).toBeGreaterThan(0);
    // While it copies the card reads again every 5 s.
    client.teamConnection.mockResolvedValue(ok(CONNECTED));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_100);
    });
    expect(client.teamConnection).toHaveBeenCalled();
    await screen.findByText('Last synced 2 min ago');
  });

  it('says it can’t reach Drive when a pass failed, keeping the connection', async () => {
    card(teamClient(ok({ ...CONNECTED, status: 'error' })));
    expect(
      await screen.findByText('Can’t reach Google Drive. Trying again automatically.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeTruthy();
  });

  // Work Tracker 1973 (drive.md "Pro").
  describe('on a team on Free', () => {
    beforeEach(() => setProForTests(true));
    afterEach(() => setProForTests(false));

    it('keeps the card, with the Pro badge and Upgrade to Pro, and never the connect flow', async () => {
      const el = card(teamClient(ok({ connected: false, included: false })));
      expect(
        await screen.findByText(
          'Copy this space’s files and folders into one Google Drive folder.',
        ),
      ).toBeTruthy();
      // On Upgrade to Pro's own ground, its picture hidden from a screen reader.
      expect(ground()).toBe('offer');
      expect(el()!.querySelector('[data-picture]')!.getAttribute('aria-hidden')).toBe('true');
      expect(el()!.getAttribute('data-team-drive')).toBe('pro');
      expect(screen.getByRole('img', { name: 'Part of Pro' })).toBeTruthy();
      expect(screen.queryByRole('textbox', { name: 'Folder name' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Connect Google Drive' })).toBeNull();
      // No upgrade dialog mounted here: Upgrade to Pro goes to the pricing page.
      fireEvent.click(screen.getByRole('button', { name: 'Upgrade to Pro' }));
      expect(assign).toHaveBeenCalledTimes(1);
      expect(String(assign.mock.calls[0]![0])).toMatch(/\/pricing/);
    });

    it('shows a mirror its team took off Pro paused, its folder kept, with Upgrade to Pro and Disconnect', async () => {
      const el = card(
        teamClient(
          ok({
            ...CONNECTED,
            included: false,
            reason: 'plan',
            connectedBy: { id: 'user_me', name: 'Sam', you: true },
          }),
        ),
      );
      expect(
        await screen.findByText(
          'Syncing is paused because this space is on Free. The folder and files already in Google Drive stay, and syncing picks up where it left off once it has Pro.',
        ),
      ).toBeTruthy();
      expect(el()!.getAttribute('data-team-drive')).toBe('paused');
      expect(screen.getAllByText('Paused').length).toBeGreaterThan(0);
      expect(screen.getByRole('link', { name: /Design \(liveworkspace\)/ })).toBeTruthy();
      expect(ground()).toBe('offer');
      expect(arrow()).toBe('stopped');
      expect(screen.getByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Disconnect' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Reconnect' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Rename Folder' })).toBeNull();
    });

    it('offers the upgrade once a mirror paused for another reason on a team off Pro is disconnected', async () => {
      // needs_reconnect wins over the plan's pause (drive.md "Two reasons at once"), so `reason` is revoked.
      const client = teamClient(
        ok({ ...CONNECTED, included: false, status: 'needs_reconnect', reason: 'revoked' }),
      );
      card(client);
      fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Disconnect' }),
      );
      expect(await screen.findByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Connect Google Drive' })).toBeNull();
    });

    it('offers the upgrade, not Connect, once a paused mirror is disconnected', async () => {
      const client = teamClient(ok({ ...CONNECTED, included: false, reason: 'plan' }));
      card(client);
      fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Disconnect' }),
      );
      expect(await screen.findByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Connect Google Drive' })).toBeNull();
      expect(client.disconnectTeam).toHaveBeenCalledWith('t1');
    });
  });

  it('pauses when the admin who connected it left: why, and Disconnect only', async () => {
    const el = card(
      teamClient(ok({ ...CONNECTED, status: 'needs_reconnect', reason: 'admin_left' })),
    );
    expect(
      await screen.findByText(
        'Syncing is paused. \u2068Ann Lee\u2069 is no longer an admin of this space. Disconnect, then connect your own Google Drive to carry on.',
      ),
    ).toBeTruthy();
    expect(el()!.getAttribute('data-team-drive')).toBe('paused');
    expect(screen.queryByRole('button', { name: 'Reconnect' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Rename Folder' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeTruthy();
  });

  it('offers Reconnect to the admin whose grant was revoked, with the folder kept, and not to others', async () => {
    const paused = { ...CONNECTED, status: 'needs_reconnect' as const, reason: 'revoked' as const };
    card(teamClient(ok({ ...paused, connectedBy: { id: 'user_me', name: 'Sam', you: true } })));
    expect(
      await screen.findByText(
        'Syncing is paused. Google Drive needs reconnecting by you. Files already in Drive stay.',
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
    const to = new URL(assign.mock.calls[0]![0] as string);
    expect(to.searchParams.get('folder')).toBe('Design (liveworkspace)');
  });

  it('tells another admin who must reconnect', async () => {
    card(teamClient(ok({ ...CONNECTED, status: 'needs_reconnect', reason: 'revoked' })));
    expect(
      await screen.findByText(
        'Syncing is paused. Google Drive needs reconnecting by \u2068Ann Lee\u2069. Files already in Drive stay.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reconnect' })).toBeNull();
  });

  it('pauses and resumes, the button and its focus staying put', async () => {
    const client = teamClient(ok(CONNECTED));
    const el = card(client);
    const pause = await screen.findByRole('button', { name: 'Pause' });
    pause.focus();
    fireEvent.click(pause);
    const resume = await screen.findByRole('button', { name: 'Resume' });
    expect(client.pauseTeam).toHaveBeenLastCalledWith('t1', true);
    // Chosen, so it wears no warning.
    expect(el()!.querySelector('[data-team-drive-status] svg')).toBeNull();
    expect(resume).toBe(document.activeElement);
    expect(el()!.getAttribute('data-team-drive')).toBe('paused');
    expect(screen.getByText(/^Syncing is paused\. The folder and files already/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Rename Folder' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeTruthy();
    fireEvent.click(resume);
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(client.pauseTeam).toHaveBeenLastCalledWith('t1', false);
    // A refusal is said, and nothing changes.
    client.pauseTeam.mockResolvedValueOnce(refused(403, 'not_team_admin'));
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(
      await screen.findByText('Only the space’s admins can set up Google Drive.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  });

  it.each([
    ['left', /the person who connected it left this space/],
    ['closed', /the person who connected it closed their account/],
  ] as const)('says why the last sync stopped (%s), and offers Connect', async (stopped, words) => {
    card(teamClient(ok({ connected: false, included: true, stopped })));
    expect(await screen.findByText(words)).toBeTruthy();
    expect(screen.queryByText(/One admin connects it/)).toBeNull();
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Connect Google Drive' }).disabled,
    ).toBe(false);
  });

  it('renames the folder, and says a refusal', async () => {
    const client = teamClient(ok(CONNECTED));
    card(client);
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Folder' }));
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'New folder name' });
    expect(field.value).toBe('Design (liveworkspace)');
    // Escape leaves it as it was.
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByRole('textbox', { name: 'New folder name' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Rename Folder' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'New folder name' }), {
      target: { value: 'Design Team' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(client.renameTeamFolder).toHaveBeenCalledWith('t1', 'Design Team'));
    expect(await screen.findByRole('link', { name: /Design Team/ })).toBeTruthy();
    // Google refusing it says so, the field kept.
    client.renameTeamFolder.mockResolvedValueOnce(refused(502, 'google_failed'));
    fireEvent.click(screen.getByRole('button', { name: 'Rename Folder' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'New folder name' }), {
      target: { value: 'Again' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('Can’t reach Google Drive. Trying again automatically.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('textbox', { name: 'New folder name' })).toBeNull();
  });

  it('keeps the new name, and goes on reading a copy, when a read asked before the rename answers late', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const copying = { ...CONNECTED, progress: { done: 3, total: 12 }, syncing: true };
    const client = teamClient(ok(copying));
    let late!: (answer: DriveResult<DriveTeamConnectionAnswer>) => void;
    client.teamConnection.mockReturnValueOnce(new Promise((resolve) => (late = resolve)));
    client.renameTeamFolder.mockResolvedValue(ok({ ...copying, rootFolderName: 'Design Team' }));
    card(client);
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Folder' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'New folder name' }), {
      target: { value: 'Design Team' },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_100);
    });
    expect(client.teamConnection).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('link', { name: /Design Team/ })).toBeTruthy();
    await act(async () => late(ok(copying)));
    expect(screen.getByRole('link', { name: /Design Team/ })).toBeTruthy();
    client.teamConnection.mockResolvedValue(ok({ ...CONNECTED, rootFolderName: 'Design Team' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_100);
    });
    expect(await screen.findByText('Last synced 2 min ago')).toBeTruthy();
  });

  it('hands the keyboard to what takes the place of Disconnect, Cancel and Save', async () => {
    const client = teamClient(ok(CONNECTED));
    const el = card(client);
    const press = (name: string) => {
      const button = screen.getByRole('button', { name });
      button.focus();
      fireEvent.click(button);
    };
    await screen.findByRole('button', { name: 'Rename Folder' });
    press('Rename Folder');
    press('Cancel');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rename Folder' }));
    press('Rename Folder');
    press('Save');
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rename Folder' })),
    );
    press('Disconnect');
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Disconnect' }),
    );
    await waitFor(() => expect(el()!.getAttribute('data-team-drive')).toBe('not-connected'));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Connect Google Drive' }),
    );
  });

  it('disconnects after asking, whoever connected it', async () => {
    const client = teamClient(ok(CONNECTED));
    const el = card(client);
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Disconnect Google Drive for Design?',
    });
    expect(within(dialog).getByText(/folder and files already in Google Drive stay/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Disconnect' }));
    await waitFor(() => expect(client.disconnectTeam).toHaveBeenCalledWith('t1'));
    await waitFor(() => expect(el()!.getAttribute('data-team-drive')).toBe('not-connected'));
  });

  it('says a disconnect that failed, and a refusal by name', async () => {
    const client = teamClient(ok(CONNECTED));
    client.disconnectTeam.mockResolvedValueOnce(refused(403, 'not_team_admin'));
    card(client);
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Disconnect' }),
    );
    expect(
      await screen.findByText('Only the space’s admins can set up Google Drive.'),
    ).toBeTruthy();
  });

  it('draws nothing where the deployment has no Drive', async () => {
    const client = teamClient(refused(503, 'drive_not_configured'));
    const el = card(client);
    await waitFor(() => expect(client.checkTeam).toHaveBeenCalled());
    await waitFor(() => expect(el()).toBeNull());
  });

  it('says offline when nothing could be read', async () => {
    card(teamClient(refused(0, 'offline')));
    expect(
      await screen.findByText('Couldn’t read this space’s Google Drive sync just now.'),
    ).toBeTruthy();
    expect(screen.getAllByText('Offline').length).toBeGreaterThan(0);
  });

  it('reads Check now’s not connected as not connected', async () => {
    const client = teamClient(refused(404, 'not_connected'));
    card(client);
    expect(await screen.findByRole('button', { name: 'Connect Google Drive' })).toBeTruthy();
  });
});

describe('a team without a connection', () => {
  it('asks the plain read for the plan when Check now says not connected, so Free shows Upgrade to Pro', async () => {
    const client = teamClient(ok({ connected: false, included: false }));
    client.checkTeam.mockResolvedValue(refused(404, 'not_connected'));
    card(client);
    expect(await screen.findByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Connect Google Drive' })).toBeNull();
  });
});

describe('back from Google', () => {
  it('says Connecting… until the connection shows, reading every 5 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal('location', {
      ...window.location,
      href: 'https://lw.test/explorer/team?id=t1&tab=people&at=drive&drive=connected',
      search: '?id=t1&tab=people&at=drive&drive=connected',
      assign,
    });
    const replace = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {});
    const client = teamClient();
    card(client);
    await waitFor(() => expect(client.checkTeam).toHaveBeenCalled());
    expect(screen.getAllByText('Connecting…').length).toBeGreaterThan(0);
    // The outcome is taken out of the address.
    expect(String(replace.mock.calls[0]![2])).not.toContain('drive=connected');
    client.teamConnection.mockResolvedValue(ok({ ...CONNECTED, lastSyncedAt: null }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_100);
    });
    expect(await screen.findByText('Not synced yet')).toBeTruthy();
  });

  it('says a cancel at Google calmly', async () => {
    vi.stubGlobal('location', {
      ...window.location,
      href: 'https://lw.test/explorer/team?id=t1&drive=cancelled',
      search: '?id=t1&drive=cancelled',
      assign,
    });
    vi.spyOn(window.history, 'replaceState').mockImplementation(() => {});
    card(teamClient());
    expect(
      await screen.findByText('Connection cancelled. Connect whenever you’re ready.'),
    ).toBeTruthy();
  });
});

// Who sees it, on the team's page (one-explorer.md "Run a team"): the team's admins, and an organisation's admin
// entering the team (accounts counts them as running it); a member only whose Drive it is. A guest has no team page and no Drive host.
describe('who sees it', () => {
  const details = (over: Partial<TeamDetails['team']> = {}): TeamDetails => ({
    team: {
      id: 't1',
      name: 'Design',
      organisation: 'Northwind',
      myRole: 'admin',
      myMemberId: 'm1',
      ...over,
    },
    members: [
      {
        id: 'm1',
        userId: 'user_me',
        email: 'me@x.test',
        name: 'Sam Doe',
        role: over.myRole ?? 'admin',
        status: 'joined',
      },
      {
        id: 'm2',
        userId: 'user_ann',
        email: 'ann@x.test',
        name: 'Ann Lee',
        role: 'admin',
        status: 'joined',
      },
    ],
    inviteLink: null,
  });

  function host(team: TeamDetails): TeamsHost {
    return {
      myTeams: vi.fn(async () => ({
        teams: [{ id: 't1', name: 'Design', memberCount: 2 }],
        invitations: [],
      })),
      team: vi.fn(async () => team),
    } as unknown as TeamsHost;
  }

  function page(
    view: ExplorerView,
    team: TeamDetails,
    drive: ExplorerDriveHost,
    more: Partial<TeamsHost> = {},
  ) {
    const onNavigate = vi.fn();
    render(
      <Explorer
        app="liveplanner"
        client={createFakeIndex({ items: [makeItem(1, { teamId: 't1' })] }).client}
        view={view}
        onNavigate={onNavigate}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
        teams={[{ id: 't1', name: 'Design' }]}
        teamsHost={{ ...host(team), ...more }}
        drive={drive}
      />,
    );
    return onNavigate;
  }

  const people: ExplorerView = { kind: 'team', id: 't1', tab: 'people' };
  const aside = () => screen.findByRole('complementary', { name: 'About the space' });

  it('shows an admin the card on People, and the ⋯ menu’s Google Drive Sync opens it', async () => {
    const client = teamClient(ok(CONNECTED));
    const onNavigate = page(people, details(), driveHost(client));
    expect(
      await within(await aside()).findByRole('heading', { name: 'Google Drive' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Design options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Google Drive Sync' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'people', at: 'drive' },
      '/explorer/team?id=t1&tab=people&at=drive',
    );
  });

  it('shows an organisation’s admin who entered the team the card', async () => {
    const client = teamClient();
    page(people, details({ via: 'organisation', myMemberId: null }), driveHost(client));
    expect(
      await within(await aside()).findByRole('heading', { name: 'Google Drive' }),
    ).toBeTruthy();
  });

  const MEMBER: DriveTeamConnectionAnswer = {
    view: 'member',
    connected: true,
    paused: false,
    connectedBy: { name: 'Ann Lee', you: false },
  };

  it('tells a member whose Drive it is, with nothing to press and no menu row', async () => {
    const client = teamClient(ok(MEMBER));
    page(people, details({ myRole: 'member' }), driveHost(client));
    const side = await aside();
    expect(
      await within(side).findByText(
        'Files in this space are copied to \u2068Ann Lee\u2069’s Google Drive.',
      ),
    ).toBeTruthy();
    const drive = side.querySelector<HTMLElement>('[data-team-drive="member"]')!;
    expect(within(drive).getByText('On')).toBeTruthy();
    expect(within(drive).queryAllByRole('button')).toHaveLength(0);
    expect(within(drive).queryAllByRole('link')).toHaveLength(0);
    const more = screen.queryByRole('button', { name: 'Design options' });
    if (more) {
      fireEvent.click(more);
      expect(screen.queryByRole('menuitem', { name: 'Google Drive Sync' })).toBeNull();
    }
    // Check now is an admin's.
    expect(client.checkTeam).not.toHaveBeenCalled();
  });

  it('says Paused to a member, and draws nothing with no sync, offline or before the answer', async () => {
    const el = card(teamClient(ok({ ...MEMBER, paused: true })), { admin: false });
    expect(await screen.findByText('Paused')).toBeTruthy();
    cleanup();
    for (const answer of [
      ok({ view: 'member', connected: false } as const),
      refused(0, 'offline'),
    ]) {
      const client = teamClient(answer);
      card(client, { admin: false });
      expect(el()).toBeNull();
      await waitFor(() => expect(client.teamConnection).toHaveBeenCalled());
      await act(async () => {});
      expect(el()).toBeNull();
      cleanup();
    }
  });

  it('is My Work’s too, for its owner, opened at by its address', async () => {
    const client = teamClient(ok(CONNECTED));
    page({ kind: 'people', at: 'drive' }, details(), driveHost(client), {
      shareMyWork: vi.fn(),
    });
    const side = await aside();
    expect(await within(side).findByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(client.checkTeam).toHaveBeenCalledWith('my_user_me');
    await waitFor(() =>
      expect(document.querySelector('[data-team-drive]')?.hasAttribute('data-arrived')).toBe(true),
    );
  });

  it('draws no card where the host offers no team Drive', async () => {
    page(people, details(), driveHost(undefined));
    const side = await aside();
    expect(within(side).queryByRole('heading', { name: 'Google Drive' })).toBeNull();
  });

  it('rings the card when People opens at it', async () => {
    page({ ...people, at: 'drive' }, details(), driveHost(teamClient()));
    await waitFor(() =>
      expect(document.querySelector('[data-team-drive]')?.hasAttribute('data-arrived')).toBe(true),
    );
  });
});
