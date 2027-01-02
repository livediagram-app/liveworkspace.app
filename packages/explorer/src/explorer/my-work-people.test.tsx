// @vitest-environment jsdom
// My Work's People tab (liveworkspace/docs/specs/004-index/one-explorer.md "My Work's People", accounts.md "Sharing My
// Work", Work Tracker 2069): nobody is added before Share My Work? is accepted, and who may do what after it.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { meResponse, serviceFetch } from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro } from '@liveworkspace/subscription-ui/testing/who';
import type { TeamDetails, TeamMember, TeamsHost } from '../data/teams';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { explorerPath, viewFromLocation, type ExplorerView } from '../views';
import type { ExplorerDriveHost } from '../drive/useDriveMarks';
import { Explorer } from './Explorer';
import { sharedAlready } from '../teams/page/ShareSpaceWarning';

proOnForTests();
afterEach(cleanup);

const OWN = 'my_user_ada';
const ada: TeamMember = {
  id: 'm1',
  userId: 'user_ada',
  email: 'ada@x.test',
  name: 'Ada',
  role: 'admin',
  status: 'joined',
};
const ben: TeamMember = {
  id: 'm2',
  userId: 'user_ben',
  email: 'ben@x.test',
  name: 'Ben Hart',
  role: 'member',
  status: 'joined',
};

/** Accounts, holding My Work's members once it is shared, and refusing to add anyone before. */
function accounts({
  shared = false,
  members = [ada] as TeamMember[],
  aiKey = null as 'Anthropic' | 'OpenAI' | null,
} = {}) {
  let open = shared;
  const list = [...members];
  const order: string[] = [];
  const host = {
    myTeams: vi.fn(async () => ({
      teams: [],
      invitations: [],
      myWork: open ? { id: OWN, members: list.length, invited: 0 } : null,
    })),
    team: vi.fn(async (): Promise<TeamDetails | null> =>
      open
        ? {
            team: {
              id: OWN,
              name: 'My Work',
              organisation: null,
              myRole: 'admin',
              myMemberId: 'm1',
            },
            members: [...list],
            inviteLink: null,
          }
        : null,
    ),
    shareMyWork: vi.fn(async () => {
      order.push('share');
      open = true;
      return { ok: true as const, value: { id: OWN, members: 1, invited: 0 } };
    }),
    invite: vi.fn<TeamsHost['invite']>(async (_id, { email, role }) => {
      order.push('invite');
      if (!open) return { ok: false as const, error: 'my_work_not_shared' };
      const member = {
        id: 'm9',
        userId: null,
        email,
        name: null,
        role,
        status: 'invited' as const,
      };
      list.push(member);
      return { ok: true as const, value: member };
    }),
    resetInviteLink: vi.fn(async () => {
      order.push('link');
      return {
        ok: true as const,
        value: { url: 'https://lw.test/join?token=a', expiresAt: Date.now() + 86_400_000 },
      };
    }),
    spaceAiKey: vi.fn(async () => aiKey),
    setRole: vi.fn(async () => ({ ok: true as const, value: null })),
    removeMember: vi.fn(async () => ({
      ok: true as const,
      value: { teamDeleted: false, removed: 'member' as const },
    })),
  };
  return { host: host as unknown as TeamsHost, calls: host, order };
}

function open(
  host: TeamsHost | null,
  view: ExplorerView = { kind: 'people' },
  teams: { id: string; name: string }[] = [],
  drive: ExplorerDriveHost | null = null,
  more: ReturnType<typeof makeItem>[] = [],
) {
  const onNavigate = vi.fn();
  render(
    withPro(
      <Explorer
        app="liveplanner"
        client={createFakeIndex({ items: [makeItem(1), makeItem(2), ...more] }).client}
        view={view}
        onNavigate={onNavigate}
        itemHref={(item) => `/plan/${item.id}`}
        onCreate={() => {}}
        viewerId="user_ada"
        heroHidden
        teams={teams}
        teamsHost={host}
        drive={drive}
      />,
      serviceFetch({ me: meResponse() }).fetcher,
    ),
  );
  return onNavigate;
}

async function invite(address = 'cat@x.test') {
  const field = await screen.findByLabelText('Invite by Email');
  fireEvent.change(field, { target: { value: address } });
  fireEvent.click(screen.getByRole('button', { name: 'Send Invite' }));
}

describe('My Work’s People tab', () => {
  it('has an address of its own', () => {
    expect(explorerPath({ kind: 'people' })).toBe('/explorer/people');
    expect(viewFromLocation('/explorer/people', '')).toEqual({ kind: 'people' });
    // The Google Drive card it can open at (drive.md "The space's card").
    expect(explorerPath({ kind: 'people', at: 'drive' })).toBe('/explorer/people?at=drive');
    expect(viewFromLocation('/explorer/people', '?at=drive')).toEqual({
      kind: 'people',
      at: 'drive',
    });
  });

  it('is there for its owner, who alone is in it, asking accounts for no members', async () => {
    const { host, calls } = accounts();
    open(host);
    const tab = await screen.findByRole('tab', { name: 'People' });
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(await screen.findByText('Owner')).toBeTruthy();
    expect(calls.team).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Leave/ })).toBeNull();
  });

  it('says in Share My Work? when a Google Drive sync is on, and whose Drive it is', async () => {
    const teamConnection = vi.fn(async (_space: string) => ({
      ok: true as const,
      data: {
        connected: true as const,
        included: true,
        status: 'ok' as const,
        reason: null,
        connectedBy: { id: 'user_ada', name: 'Ada', you: true },
        rootFolderName: 'liveworkspace',
        rootFolderUrl: null,
        connectedAt: 1,
        lastSyncedAt: 1,
        syncing: false,
        progress: null,
        items: 1,
      },
    }));
    const drive = {
      client: {
        config: async () => ({
          ok: true as const,
          data: { enabled: true, connected: false, clientId: 'c' },
        }),
        marks: async () => ({ ok: true as const, data: { spaces: [] } }),
      },
      workspaceOrigin: 'https://lw.test',
      team: { teamConnection, checkTeam: teamConnection } as never,
    };
    open(accounts().host, { kind: 'people' }, [], drive);
    await invite();
    const dialog = await screen.findByRole('dialog', { name: 'Share My Work?' });
    expect(
      await within(dialog).findByText(
        'Google Drive sync is on: everything in My Work, what they add included, is copied to your Google Drive.',
      ),
    ).toBeTruthy();
    expect(teamConnection).toHaveBeenCalledWith(OWN);
  });

  it('says in Share My Work? that what is kept about people goes too, only when there is some', async () => {
    open(accounts().host, { kind: 'people' }, [], null, [makeItem(3, { app: 'livemanage' })]);
    await invite();
    const dialog = await screen.findByRole('dialog', { name: 'Share My Work?' });
    expect(await within(dialog).findByText(/It holds people\./)).toBeTruthy();
    cleanup();
    open(accounts().host);
    await invite();
    const plain = await screen.findByRole('dialog', { name: 'Share My Work?' });
    await waitFor(() => expect(plain.textContent).toContain('everything in My Work'));
    expect(within(plain).queryByText(/It holds people\./)).toBeNull();
  });

  it('says so in Share My Work? when the only people are archived', async () => {
    const put = makeItem(3, { app: 'livemanage', archivedAt: 5 });
    open(accounts().host, { kind: 'people' }, [], null, [put]);
    await invite();
    const dialog = await screen.findByRole('dialog', { name: 'Share My Work?' });
    expect(await within(dialog).findByText(/It holds people\./)).toBeTruthy();
  });

  it('says nothing of Google Drive in Share My Work? with no sync', async () => {
    open(accounts().host);
    await invite();
    const dialog = await screen.findByRole('dialog', { name: 'Share My Work?' });
    expect(dialog.querySelector('[data-share-drive]')).toBeNull();
  });

  it('asks Share My Work? before the first invitation, and Cancel adds nobody', async () => {
    const { host, calls } = accounts();
    open(host);
    await invite();
    const dialog = await screen.findByRole('dialog', { name: 'Share My Work?' });
    expect(calls.shareMyWork).not.toHaveBeenCalled();
    expect(calls.invite).not.toHaveBeenCalled();
    expect(dialog.textContent).toContain(
      'Everyone you add can see and edit everything in My Work, including what you made while it was only yours.',
    );
    await waitFor(() => expect(dialog.textContent).toContain('That’s 2 items now'));
    await waitFor(() =>
      expect(dialog.textContent).toContain('Free has 5 places, and you’ve used 1'),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls.shareMyWork).not.toHaveBeenCalled();
    expect(calls.invite).not.toHaveBeenCalled();
    // What was typed is still there.
    expect(screen.getByLabelText<HTMLInputElement>('Invite by Email').value).toBe('cat@x.test');
  });

  // Criterion 4: before the first other person is added, that they can use the space's key and who pays.
  it('says who can use My Work’s AI key and who pays, over the invite and in Share My Work?', async () => {
    const words =
      'This space has an Anthropic key. Everyone you add, and anyone who joins later, can use it in every app. Anthropic bills the key’s owner for what they use.';
    const { host } = accounts({ aiKey: 'Anthropic' });
    open(host);
    expect(await screen.findByText(words)).toBeTruthy();
    await invite();
    const dialog = await screen.findByRole('dialog', { name: 'Share My Work?' });
    await waitFor(() => expect(dialog.textContent).toContain(words));
  });

  it('says nothing of a key where there is none, or once someone else is in it', async () => {
    const none = accounts();
    open(none.host);
    await invite();
    const dialog = await screen.findByRole('dialog', { name: 'Share My Work?' });
    expect(dialog.textContent).not.toContain('key');
    cleanup();
    const { host, calls } = accounts({ shared: true, members: [ada, ben], aiKey: 'OpenAI' });
    open(host);
    await screen.findByText('Ben Hart');
    expect(calls.spaceAiKey).not.toHaveBeenCalled();
    expect(document.querySelector('[data-space-ai-key]')).toBeNull();
  });

  it('shares, then invites, once it is accepted, and never asks again', async () => {
    const { host, calls, order } = accounts();
    open(host);
    await invite();
    const dialog = await screen.findByRole('dialog', { name: 'Share My Work?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Share My Work' }));
    await waitFor(() => expect(calls.invite).toHaveBeenCalledTimes(1));
    expect(calls.invite).toHaveBeenCalledWith(OWN, { email: 'cat@x.test', role: 'member' });
    expect(order).toEqual(['share', 'invite']);
    expect(await screen.findByText('cat@x.test')).toBeTruthy();
    await invite('dan@x.test');
    await waitFor(() => expect(calls.invite).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(calls.shareMyWork).toHaveBeenCalledTimes(1);
  });

  it('asks before the join link is turned on too', async () => {
    const { host, calls, order } = accounts();
    open(host);
    fireEvent.click(await screen.findByRole('button', { name: 'Turn On Link' }));
    const dialog = await screen.findByRole('dialog', { name: 'Share My Work?' });
    expect(calls.resetInviteLink).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Share My Work' }));
    await waitFor(() => expect(order).toEqual(['share', 'link']));
  });

  it('adds nobody when sharing is refused', async () => {
    const { host, calls } = accounts();
    calls.shareMyWork.mockResolvedValueOnce({ ok: false, error: 'failed' } as never);
    open(host);
    await invite();
    const dialog = await screen.findByRole('dialog', { name: 'Share My Work?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Share My Work' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls.invite).not.toHaveBeenCalled();
  });

  it('gives the owner each member’s role and removal, and nobody the owner’s', async () => {
    const { host } = accounts({ shared: true, members: [ada, ben] });
    open(host);
    const row = (await screen.findByText('Ben Hart')).closest('li')!;
    expect(within(row).getByRole('combobox')).toBeTruthy();
    const owner = screen.getByText('Owner').closest('li')!;
    expect(within(owner).queryByRole('combobox')).toBeNull();
    expect(within(owner).queryByRole('button')).toBeNull();
    expect(screen.getByRole('tab', { name: /People/ }).textContent).toContain('2');
  });

  it('is not there without a way to share it, and its address lands on Files', async () => {
    const onNavigate = open(null);
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all', { replace: true }),
    );
    expect(screen.queryByRole('tab', { name: 'People' })).toBeNull();
  });

  it('says how much is in it', () => {
    expect(sharedAlready(null)).toBe('');
    expect(sharedAlready({ count: 0, more: false })).toBe(' There’s nothing in it yet.');
    expect(sharedAlready({ count: 1, more: false })).toContain('1 item now');
    expect(sharedAlready({ count: 1000, more: true })).toContain('1,000+ items now');
  });
});

// Someone added to another person's My Work: a space in the sidebar with a team's page, less what is its owner's own.
describe('Someone else’s My Work', () => {
  const THEIRS = 'my_user_eve';
  const eve: TeamMember = { ...ada, id: 'm1', userId: 'user_eve', name: 'Eve Stone' };
  const me: TeamMember = { ...ben, id: 'm2', userId: 'user_ada', name: 'Ada', role: 'admin' };

  it('has no Brand, no Audit Log and no control over its owner, even for an admin', async () => {
    const { host } = accounts();
    host.myTeams = vi.fn(async () => ({
      teams: [
        {
          id: THEIRS,
          name: 'Eve Stone’s My Work',
          memberCount: 2,
          role: 'admin' as const,
          myWorkOf: { id: 'user_eve', name: 'Eve Stone' },
        },
      ],
      invitations: [],
    }));
    host.team = vi.fn(async () => ({
      team: {
        id: THEIRS,
        name: 'Eve Stone’s My Work',
        organisation: null,
        myRole: 'admin' as const,
        myMemberId: 'm2',
      },
      members: [eve, me],
      inviteLink: null,
    }));
    host.brandKit = vi.fn() as never;
    host.saveBrandKit = vi.fn() as never;
    open(host, { kind: 'team', id: THEIRS, tab: 'people' }, [
      { id: THEIRS, name: 'Eve Stone’s My Work' },
    ]);
    const owner = (await screen.findByText('Owner')).closest('li')!;
    expect(owner.textContent).toContain('Eve Stone');
    expect(within(owner).queryByRole('combobox')).toBeNull();
    expect(within(owner).queryByRole('button')).toBeNull();
    const tabs = screen.getAllByRole('tab').map((t) => t.getAttribute('data-space-tab'));
    expect(tabs).not.toContain('audit');
    expect(screen.getAllByText('Leave My Work').length).toBeGreaterThan(0);
    expect(screen.queryByText('Delete Team')).toBeNull();
  });
});
