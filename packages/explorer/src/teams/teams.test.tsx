// Teams run in the Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "Teams are run in the Explorer"): New Team from the
// sidebar, the team card (its members, roles, removals, Invite, Invite by Link, Edit, Leave and
// Delete), the last-admin rule, and what loads when.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamDetails, TeamsHost } from '../data/teams';
import { applyTeamChanges, teamChanges } from '../data/teamChanges';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from '../explorer/Explorer';
import { landOnMyWork } from '../explorer/TeamPane';
import { avatarFill } from '@liveworkspace/account-menu/initials';
import { deleteCopy, lastAdmin, memberName, orderMembers, removalCopy } from './rules';

/** New Team's Organisation Name field, after turning Add to Organisation on. */
function organisationField(form: HTMLElement) {
  const toggle = within(form).getByRole('switch', { name: 'Add to Organisation' });
  if (toggle.getAttribute('aria-checked') !== 'true') fireEvent.click(toggle);
  return within(form).getByLabelText('Organisation Name');
}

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
      role: 'admin',
      status: 'joined',
    },
    {
      id: 'm2',
      userId: 'user_ann',
      email: 'ann@x.test',
      name: 'Ann Lee',
      role: 'member',
      status: 'joined',
    },
    {
      id: 'm3',
      userId: null,
      email: 'kai.moss@x.test',
      name: null,
      role: 'member',
      status: 'invited',
    },
  ],
  inviteLink: null,
});

function fakeHost(team: TeamDetails | null = details(), over: Partial<TeamsHost> = {}) {
  const host: TeamsHost = {
    myTeams: vi.fn(async () => ({
      teams: team ? [{ id: team.team.id, name: team.team.name, memberCount: 2 }] : [],
      invitations: [],
    })),
    team: vi.fn(async () => team),
    create: vi.fn(async ({ name }) => ({ ok: true as const, value: { id: 't-new', name } })),
    update: vi.fn<TeamsHost['update']>(async (id, patch) => ({
      ok: true as const,
      value: { id, name: patch.name ?? 'Design', organisation: patch.organisation ?? null },
    })),
    remove: vi.fn(async () => ({ ok: true as const, value: null })),
    invite: vi.fn<TeamsHost['invite']>(async (_id, input) => ({
      ok: true as const,
      value: {
        id: 'm9',
        userId: null,
        email: input.email,
        name: null,
        role: input.role,
        status: 'invited' as const,
      },
    })),
    resendInvite: vi.fn(async () => ({ ok: true as const, value: null })),
    setRole: vi.fn(async () => ({ ok: true as const, value: null })),
    removeMember: vi.fn(async (_id, memberId) => ({
      ok: true as const,
      value: {
        teamDeleted: false,
        removed: memberId === 'm1' ? ('self' as const) : ('member' as const),
      },
    })),
    resetInviteLink: vi.fn(async () => ({
      ok: true as const,
      value: {
        url: 'https://liveworkspace.app/join?token=abc',
        expiresAt: Date.now() + 7 * 86_400_000,
      },
    })),
    clearInviteLink: vi.fn(async () => ({ ok: true as const, value: null })),
    answer: vi.fn(),
    onTeamsChanged: vi.fn(),
    ...over,
  };
  return host;
}

function page(
  view: ExplorerView,
  host: TeamsHost | null,
  extra: Partial<React.ComponentProps<typeof Explorer>> = {},
) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      // Something in the team's Trash, so its Trash tab shows (Work Tracker 1716).
      client={
        createFakeIndex({
          items: [
            makeItem(1, { teamId: 't1' }),
            makeItem(9, { teamId: 't1', title: 'Binned', trashedAt: Date.now() - 1000 }),
          ],
        }).client
      }
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[{ id: 't1', name: 'Design' }]}
      teamsHost={host}
      {...extra}
    />,
  );
  return onNavigate;
}

const HEADLINE = 'Northwind · 2 members · 1 invited · You’re an admin';
const card = () => screen.findByText((_, el) => el?.tagName === 'P' && el.textContent === HEADLINE);

describe('a team’s view', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => teamChanges.reset());

  // Work Tracker 1895: Files is the first tab and the doors name it; the address with no tab still names the Dashboard,
  // so an old link to it lands there.
  it('opens its Dashboard, the second tab, at the address that names no tab', async () => {
    page({ kind: 'team', id: 't1' }, fakeHost());
    expect(await screen.findByRole('region', { name: 'Recently Changed' })).toBeTruthy();
    expect(await screen.findByText('Item 1')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Design' })).toBeTruthy();
    const tabs = screen.getAllByRole('tab');
    // No Assets: this host keeps no gallery, shapes or walkthroughs.
    expect(tabs.map((t) => t.getAttribute('data-space-tab'))).toEqual([
      'files',
      'dashboard',
      'vault',
      'trash',
      'admin',
      'people',
      'audit',
    ]);
    expect(tabs[1]!.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').id).toBe('space-panel-dashboard');
    expect(screen.queryByRole('heading', { name: 'Waiting to Join' })).toBeNull();
    // Its People from the page's own read of the members: no second ask of accounts.
    expect(await screen.findByRole('region', { name: 'People' })).toBeTruthy();
  });

  it('shows Files and the Dashboard first and People after the Trash to a Member, with no Audit Log', async () => {
    page({ kind: 'team', id: 't1' }, fakeHost(details({ myRole: 'member', myMemberId: 'm2' })));
    expect(await screen.findByText('Item 1')).toBeTruthy();
    expect(screen.getAllByRole('tab').map((t) => t.getAttribute('data-space-tab'))).toEqual([
      'files',
      'dashboard',
      'vault',
      'trash',
      'admin',
      'people',
    ]);
  });

  it('opens People when the address names it: its header, members, invitations and the admin line', async () => {
    page({ kind: 'team', id: 't1', tab: 'people' }, fakeHost());
    expect(await card()).toBeTruthy();
    expect(screen.getByRole('tab', { name: /People/ }).getAttribute('aria-selected')).toBe('true');
    expect(await screen.findByText('you')).toBeTruthy();
    expect(screen.getByText('kai.moss@x.test')).toBeTruthy();
    expect(screen.getByText('Invited')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Waiting to Join' })).toBeTruthy();
    expect(screen.queryByText('Item 1')).toBeNull();
  });

  it('fills a wide screen as the Trash does: no cap, its rows in columns by the Trash’s rule (Work Tracker 1997)', async () => {
    page({ kind: 'team', id: 't1', tab: 'people' }, fakeHost());
    await screen.findByRole('heading', { name: 'Waiting to Join' });
    const people = document.querySelector<HTMLElement>('[data-team-people]')!;
    expect(people.className).not.toMatch(/max-w/);
    // The members and Waiting to Join share the Trash's ROW_COLUMNS, sized by the list's own frame.
    for (const rows of ['[data-team-member-rows]', '[data-team-waiting-rows]']) {
      const list = document.querySelector<HTMLElement>(rows)!;
      expect(list.className.split(' ')).toEqual(
        expect.arrayContaining(['@[80rem]/rows:grid-cols-2', '@[130rem]/rows:grid-cols-3']),
      );
      expect(list.closest('.\\@container\\/rows')).toBeTruthy();
      expect(list.querySelector('li')!.className).toContain('border-l border-t');
    }
    // The column heads stand over each column: the second and third show as those columns appear.
    const heads = [...document.querySelectorAll<HTMLElement>('[data-team-heads] > div > div')];
    expect(heads.map((h) => h.className.split(' ')[0])).toEqual(['grid', 'hidden', 'hidden']);
    expect(heads[1]!.className).toContain('@[80rem]/rows:grid');
    expect(heads[2]!.className).toContain('@[130rem]/rows:grid');
    expect(document.querySelector('[data-team-heads]')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows the list on its Files tab, with the toolbar in place of a title', async () => {
    page({ kind: 'team', id: 't1', tab: 'files' }, fakeHost());
    expect(await screen.findByText('Item 1')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Files/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      'Design',
    ]);
    expect(screen.getByRole('button', { name: 'New' }).getAttribute('aria-haspopup')).toBe('menu');
  });

  it('moves between tabs through the address, and with the arrow keys', async () => {
    const onNavigate = page({ kind: 'team', id: 't1', tab: 'people' }, fakeHost());
    await card();
    // The Trash tab shows once the index reads the team's Trash, which a slow runner reads after the card: without it
    // Files' right arrow lands on People, the open tab, and navigates nowhere.
    await screen.findByRole('tab', { name: /Trash/ });
    fireEvent.click(screen.getByRole('tab', { name: /Files/ }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'files' },
      '/explorer/team?id=t1&tab=files',
    );
    fireEvent.keyDown(screen.getByRole('tab', { name: /People/ }), { key: 'ArrowRight' });
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'audit' },
      '/explorer/team?id=t1&tab=audit',
    );
    // Files is the first tab: left of it wraps to the last.
    fireEvent.keyDown(screen.getByRole('tab', { name: /Files/ }), { key: 'ArrowLeft' });
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'audit' },
      '/explorer/team?id=t1&tab=audit',
    );
    // The Dashboard's address names no tab, as it always has.
    fireEvent.keyDown(screen.getByRole('tab', { name: /Files/ }), { key: 'ArrowRight' });
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'team', id: 't1' }, '/explorer/team?id=t1');
    fireEvent.keyDown(screen.getByRole('tab', { name: /Dashboard/ }), { key: 'ArrowLeft' });
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'files' },
      '/explorer/team?id=t1&tab=files',
    );
    // Right of it is Vault's chip, which unfolds and opens nothing; the Trash is beside it.
    const before = onNavigate.mock.calls.length;
    fireEvent.keyDown(screen.getByRole('tab', { name: /Dashboard/ }), { key: 'ArrowRight' });
    expect(onNavigate.mock.calls.length).toBe(before);
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Vault' }));
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Vault' }), { key: 'ArrowRight' });
    // The Trash is the team's Trash view, at its own address.
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'trash', team: 't1' },
      '/explorer/trash?team=t1',
    );
    fireEvent.keyDown(screen.getByRole('tab', { name: /Trash/ }), { key: 'ArrowLeft' });
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Vault' }), { key: 'ArrowLeft' });
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'team', id: 't1' }, '/explorer/team?id=t1');
  });

  // Work Tracker 1504: a library of folders alone read 0 on its tab.
  it('counts the folders at the Files root on its tab, beside the items', async () => {
    const teamFolder = (id: string) => ({
      id,
      name: `Folder ${id}`,
      parentId: null,
      teamId: 't1',
      ownerId: 'user_me',
      createdAt: 1,
      updatedAt: 1,
    });
    page({ kind: 'team', id: 't1', tab: 'files' }, fakeHost(), {
      client: createFakeIndex({ folders: [teamFolder('fa'), teamFolder('fb')] }).client,
    });
    expect(await screen.findByText('Folder fa')).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /Files/ }).textContent).toBe('Files2'),
    );
  });

  // Work Tracker 1898: no empty row is kept for kind chips that never come.
  describe('the kind chips’ row', () => {
    const teamFolder = {
      id: 'fa',
      name: 'Briefs',
      parentId: null,
      teamId: 't1',
      ownerId: 'user_me',
      createdAt: 1,
      updatedAt: 1,
    };
    const chips = () => document.querySelector('[data-team-kinds]');
    const placeholder = () => document.querySelector('[data-kind-chips-placeholder]');

    it('keeps its height while the root loads, then takes no room over folders alone', async () => {
      const index = createFakeIndex({ folders: [teamFolder] });
      index.hold.add('listItems');
      page({ kind: 'team', id: 't1', tab: 'files' }, fakeHost(), { client: index.client });
      await waitFor(() => expect(placeholder()).not.toBeNull());
      act(() => index.release());
      index.hold.delete('listItems');
      expect(await screen.findByText('Briefs')).toBeTruthy();
      await waitFor(() => expect(placeholder()).toBeNull());
      expect(chips()).toBeNull();
    });

    it('takes no room over files of one kind', async () => {
      page({ kind: 'team', id: 't1', tab: 'files' }, fakeHost(), {
        client: createFakeIndex({ items: [makeItem(1, { teamId: 't1' })], folders: [teamFolder] })
          .client,
      });
      expect(await screen.findByText('Item 1')).toBeTruthy();
      await waitFor(() => expect(placeholder()).toBeNull());
      expect(chips()).toBeNull();
    });

    it('shows the chips as soon as the root holds two kinds', async () => {
      page({ kind: 'team', id: 't1', tab: 'files' }, fakeHost(), {
        client: createFakeIndex({
          items: [
            makeItem(1, { teamId: 't1' }),
            makeItem(2, { teamId: 't1', app: 'livediagram', kind: 'canvas' }),
          ],
        }).client,
      });
      const row = await screen.findByRole('group', { name: 'Show' });
      expect(row.getAttribute('data-team-kinds')).toBe('');
      expect(placeholder()).toBeNull();
    });

    // Work Tracker 1899: a root past one page was never counted whole, so its chips never came.
    it('shows the chips of a root longer than one page, counting the whole root', async () => {
      const items = Array.from({ length: 250 }, (_, i) =>
        makeItem(i + 1, {
          teamId: 't1',
          ...(i < 10 ? { app: 'livediagram' as const, kind: 'canvas' as const } : {}),
        }),
      );
      // Five plans in the folder: a chip counts what pressing it lists (the team at every depth), All the root.
      const filed = Array.from({ length: 5 }, (_, i) =>
        makeItem(500 + i, { teamId: 't1', folderId: 'fa' }),
      );
      page({ kind: 'team', id: 't1', tab: 'files' }, fakeHost(), {
        client: createFakeIndex({ items: [...items, ...filed], folders: [teamFolder] }).client,
      });
      const row = await screen.findByRole('group', { name: 'Show' });
      const chip = (name: RegExp) => within(row).getByRole('button', { name });
      expect(chip(/^All\s*250$/)).toBeTruthy();
      expect(chip(/^livediagram\s*10$/)).toBeTruthy();
      expect(chip(/^liveplanner\s*245$/)).toBeTruthy();
      // Its Files tab counts the whole root too: 250 items and the folder.
      await waitFor(() =>
        expect(screen.getByRole('tab', { name: /Files/ }).textContent).toBe('Files251'),
      );
    });
  });

  it('counts the items and the root folders together', async () => {
    page({ kind: 'team', id: 't1', tab: 'files' }, fakeHost(), {
      client: createFakeIndex({
        items: [makeItem(1, { teamId: 't1' }), makeItem(2, { teamId: 't1' })],
        folders: [
          {
            id: 'fa',
            name: 'Briefs',
            parentId: null,
            teamId: 't1',
            ownerId: 'user_me',
            createdAt: 1,
            updatedAt: 1,
          },
        ],
      }).client,
    });
    expect(await screen.findByText('Item 2')).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /Files/ }).textContent).toBe('Files3'),
    );
  });

  it('keeps the lens when going back to Files', async () => {
    const onNavigate = page(
      { kind: 'team', id: 't1', tab: 'people', q: 'opens-in:plan' },
      fakeHost(),
    );
    await card();
    fireEvent.click(screen.getByRole('tab', { name: /Files/ }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'files', q: 'opens-in:plan' },
      '/explorer/team?id=t1&tab=files&q=opens-in%3Aplan',
    );
  });

  it('lands a Member who follows an Audit Log link on the Dashboard', async () => {
    page(
      { kind: 'team', id: 't1', tab: 'audit' },
      fakeHost(details({ myRole: 'member', myMemberId: 'm2' })),
    );
    expect(await screen.findByText('Item 1')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Dashboard/ }).getAttribute('aria-selected')).toBe(
      'true',
    );
    // A Member's Activity has no Audit Log link: the log is the admins' alone.
    const activity = await screen.findByRole('region', { name: 'Activity' });
    expect(within(activity).queryByRole('link', { name: /Audit Log/ })).toBeNull();
  });

  it('takes Invite People from Files to People', async () => {
    const onNavigate = page({ kind: 'team', id: 't1', tab: 'files' }, fakeHost());
    await card();
    fireEvent.click(screen.getByRole('button', { name: 'Invite People' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'people' },
      '/explorer/team?id=t1&tab=people',
    );
  });

  it('gives People’s field the keyboard though the page is drawn anew on the way', async () => {
    page({ kind: 'team', id: 't1', tab: 'files' }, fakeHost());
    await card();
    fireEvent.click(screen.getByRole('button', { name: 'Invite People' }));
    cleanup();
    page({ kind: 'team', id: 't1', tab: 'people' }, fakeHost());
    await waitFor(() =>
      expect(document.activeElement?.getAttribute('placeholder')).toBe('name@example.com'),
    );
  });

  it.each([
    ['an admin', details()],
    ['a Member', details({ myRole: 'member', myMemberId: 'm2' })],
  ])('opens People from the header’s discs for %s, as the tab does', async (_, team) => {
    // The address follows the click, as the page's host does: the view comes back with the tab it named.
    function Routed() {
      const [view, setView] = useState<ExplorerView>({ kind: 'team', id: 't1', tab: 'files' });
      return (
        <Explorer
          app="liveplanner"
          client={createFakeIndex({ items: [makeItem(1, { teamId: 't1' })] }).client}
          view={view}
          onNavigate={(next, href) => {
            onNavigate(next, href);
            setView(next);
          }}
          itemHref={(i) => `/p/${i.id}`}
          onCreate={vi.fn()}
          viewerId="user_me"
          heroHidden
          teams={[{ id: 't1', name: 'Design' }]}
          teamsHost={fakeHost(team)}
        />
      );
    }
    const onNavigate = vi.fn();
    render(<Routed />);
    expect(await screen.findByText('Item 1')).toBeTruthy();
    const discs = screen.getByRole('button', { name: 'Show people' });
    expect(discs.className).toContain('cursor-pointer');
    fireEvent.click(discs);
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'people' },
      '/explorer/team?id=t1&tab=people',
    );
    expect(await screen.findByRole('tab', { name: /People/, selected: true })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'What Each Role Can Do' })).toBeTruthy();
    expect(screen.getByRole('tabpanel').id).toBe('space-panel-people');
    // Already on People, the discs stay put rather than navigating again.
    fireEvent.click(screen.getByRole('button', { name: 'Show people' }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it('filters people by chip and by search', async () => {
    page({ kind: 'team', id: 't1', tab: 'people' }, fakeHost());
    await card();
    const rows = () =>
      [...document.querySelectorAll('[data-team-member]')].map((r) =>
        r.getAttribute('data-team-member'),
      );
    expect(rows()).toEqual(['m1', 'm2', 'm3']);
    fireEvent.click(screen.getByRole('button', { name: /^Admins/ }));
    expect(rows()).toEqual(['m1']);
    fireEvent.click(screen.getByRole('button', { name: /^Pending/ }));
    expect(rows()).toEqual(['m3']);
    fireEvent.click(screen.getByRole('button', { name: /^Everyone/ }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a person' }), {
      target: { value: 'ANN' },
    });
    expect(rows()).toEqual(['m2']);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a person' }), {
      target: { value: 'nobody' },
    });
    expect(screen.getByText('No one matches “nobody”.')).toBeTruthy();
  });

  it('resends an open invitation, and invites an ended one again', async () => {
    const team = details();
    team.members.push({
      id: 'm4',
      userId: null,
      email: 'old@x.test',
      name: null,
      role: 'admin',
      status: 'invited',
      expired: true,
    });
    const host = fakeHost(team);
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    fireEvent.click(
      within(document.querySelector<HTMLElement>('[data-team-member="m3"]')!).getByRole('button', {
        name: 'Resend',
      }),
    );
    await waitFor(() => expect(host.resendInvite).toHaveBeenCalledWith('t1', 'm3'));
    expect(await screen.findByText('Invitation sent again to kai.moss@x.test.')).toBeTruthy();
    const old = document.querySelector<HTMLElement>('[data-team-member="m4"]')!;
    expect(old.textContent).toContain('Expired');
    fireEvent.click(within(old).getByRole('button', { name: 'Invite Again' }));
    await waitFor(() =>
      expect(host.invite).toHaveBeenCalledWith('t1', { email: 'old@x.test', role: 'admin' }),
    );
    expect(within(old).getByRole('button', { name: 'Remove old@x.test from list' })).toBeTruthy();
  });

  it('says why a resend was refused', async () => {
    const host = fakeHost(details(), {
      resendInvite: vi.fn(async () => ({ ok: false as const, error: 'resend_too_soon' })),
    });
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    fireEvent.click(screen.getByRole('button', { name: 'Resend' }));
    expect(await screen.findByText(/This invitation was just sent/)).toBeTruthy();
  });

  it('shows a Member no invite tools, roles as pills, and no Audit Log', async () => {
    page(
      { kind: 'team', id: 't1', tab: 'people' },
      fakeHost(details({ myRole: 'member', myMemberId: 'm2' })),
    );
    await screen.findByText(/2 members/);
    expect(screen.queryByText('Invite by Email')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Invite People' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: /Role for/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Resend' })).toBeNull();
    expect(screen.queryByRole('tab', { name: /Audit Log/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Invite Link' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'What Each Role Can Do' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Leave Team' }).hasAttribute('disabled')).toBe(false);
  });

  it("paints each member's disc as their account button is painted, own colour or Automatic", async () => {
    const team = details();
    team.members[1]!.color = '#2563eb';
    page({ kind: 'team', id: 't1', tab: 'people' }, fakeHost(team));
    await card();
    const disc = (id: string) =>
      document.querySelector<HTMLElement>(`[data-team-member="${id}"] [data-optical="disc"]`)!;
    const rgb = (colour: string) => {
      const probe = document.createElement('span');
      probe.style.backgroundColor = colour;
      return probe.style.backgroundColor;
    };
    // A custom colour, and Automatic (picked from the name), each the header avatar's own fill for that account.
    expect(rgb(avatarFill('Ann Lee', '#2563eb'))).not.toBe('');
    expect(disc('m2').style.backgroundColor).toBe(rgb(avatarFill('Ann Lee', '#2563eb')));
    expect(disc('m2').textContent).toBe('AL');
    expect(disc('m1').style.backgroundColor).toBe(rgb(avatarFill('Sam Doe', null)));
  });

  it('isolates the organisation, names and addresses, so right-to-left text turns nothing else around', async () => {
    const team = details({ organisation: '\u202Eevil org' });
    team.members[1]!.name = '\u202Eeel nna';
    page({ kind: 'team', id: 't1', tab: 'people' }, fakeHost(team));
    const headline = await screen.findByText(
      (_, el) =>
        el?.tagName === 'P' &&
        el.textContent === `\u202Eevil org · 2 members · 1 invited · You’re an admin`,
    );
    expect(headline.querySelector('bdi')?.textContent).toBe('\u202Eevil org');
    expect(screen.getByText('\u202Eeel nna').tagName).toBe('BDI');
    expect(screen.getByText('ann@x.test').tagName).toBe('BDI');
  });

  it('pins the only admin, and lets an admin change another’s role', async () => {
    const host = fakeHost();
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    expect(screen.queryByRole('combobox', { name: 'Role for Sam Doe' })).toBeNull();
    expect(screen.getByText('Only admin')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: 'Role for Ann Lee' }), {
      target: { value: 'admin' },
    });
    await waitFor(() => expect(host.setRole).toHaveBeenCalledWith('t1', 'm2', 'admin'));
    // Read again after the change.
    await waitFor(() => expect(host.team).toHaveBeenCalledTimes(2));
  });

  it('asks before removing, in words that say who goes', async () => {
    const host = fakeHost();
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw invite to kai.moss@x.test' }));
    const ask = await screen.findByRole('dialog', { name: 'Withdraw Invite?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Withdraw Invite' }));
    await waitFor(() => expect(host.removeMember).toHaveBeenCalledWith('t1', 'm3', undefined));
  });

  it('keeps focus on the card after a removal, not on the row that goes', async () => {
    const host = fakeHost();
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    const withdraw = screen.getByRole('button', { name: 'Withdraw invite to kai.moss@x.test' });
    withdraw.focus();
    fireEvent.click(withdraw);
    const ask = await screen.findByRole('dialog', { name: 'Withdraw Invite?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Withdraw Invite' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Design options' })),
    );
  });

  it('invites an address as a Member or an Admin', async () => {
    const host = fakeHost();
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    fireEvent.change(screen.getByLabelText('Invite by Email'), {
      target: { value: 'zoe@x.test' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Role for the invitation' }), {
      target: { value: 'admin' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send Invite' }));
    await waitFor(() =>
      expect(host.invite).toHaveBeenCalledWith('t1', { email: 'zoe@x.test', role: 'admin' }),
    );
    expect(await screen.findByText('Invitation sent to zoe@x.test.')).toBeTruthy();
  });

  it('invites several pasted addresses at once, keeping the refused ones with why', async () => {
    const invite = vi.fn(async (_team: string, { email }: { email: string }) =>
      email === 'taken@x.test'
        ? { ok: false as const, error: 'already_member' }
        : { ok: true as const, value: undefined },
    );
    const host = fakeHost(details(), { invite } as unknown as Partial<TeamsHost>);
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    const field = screen.getByLabelText('Invite by Email');
    fireEvent.paste(field, {
      clipboardData: { getData: () => 'Zoe <zoe@x.test>, taken@x.test; amy@x.test' },
    });
    expect(
      [...document.querySelectorAll('[data-invite-chip]')].map((c) =>
        c.getAttribute('data-invite-chip'),
      ),
    ).toEqual(['zoe@x.test', 'taken@x.test', 'amy@x.test']);
    fireEvent.click(screen.getByRole('button', { name: 'Send 3 Invites' }));
    await waitFor(() => expect(invite).toHaveBeenCalledTimes(3));
    expect(await screen.findByText('Invitations sent to 2 people.')).toBeTruthy();
    expect(
      [...document.querySelectorAll('[data-invite-chip]')].map((c) =>
        c.getAttribute('data-invite-chip'),
      ),
    ).toEqual(['taken@x.test']);
    expect(screen.getByRole('alert').textContent).toContain('taken@x.test');
  });

  it('keeps an address added while the others are being sent', async () => {
    let answer = () => {};
    const invite = vi.fn(
      () =>
        new Promise((resolve) => {
          answer = () => resolve({ ok: true as const, value: undefined });
        }),
    );
    const host = fakeHost(details(), { invite } as unknown as Partial<TeamsHost>);
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    const field = screen.getByLabelText<HTMLInputElement>('Invite by Email');
    fireEvent.paste(field, { clipboardData: { getData: () => 'zoe@x.test ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send Invite' }));
    await waitFor(() => expect(invite).toHaveBeenCalledTimes(1));
    fireEvent.paste(field, { clipboardData: { getData: () => 'amy@x.test ' } });
    fireEvent.change(field, { target: { value: 'kim@x.te' } });
    await act(async () => answer());
    expect(await screen.findByText('Invitation sent to zoe@x.test.')).toBeTruthy();
    expect(
      [...document.querySelectorAll('[data-invite-chip]')].map((c) =>
        c.getAttribute('data-invite-chip'),
      ),
    ).toEqual(['amy@x.test']);
    expect(field.value).toBe('kim@x.te');
  });

  it('won’t send while a word isn’t an address', async () => {
    const host = fakeHost();
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    fireEvent.paste(screen.getByLabelText('Invite by Email'), {
      clipboardData: { getData: () => 'zoe@x.test nope' },
    });
    expect(screen.getByText(/nope isn’t an email address/)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Send 2 Invites' }).disabled).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove nope' }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Send Invite' }).disabled).toBe(
      false,
    );
  });

  it('keeps the keyboard on Invite while it sends, then hands it to the emptied field', async () => {
    let finish: () => void = () => {};
    const invite = vi.fn(
      () =>
        new Promise<{ ok: true; value: undefined }>(
          (r) => (finish = () => r({ ok: true, value: undefined })),
        ),
    );
    const host = fakeHost(details(), { invite } as unknown as Partial<TeamsHost>);
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    const field = screen.getByLabelText('Invite by Email');
    fireEvent.change(field, { target: { value: 'zoe@x.test' } });
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Send Invite' });
    button.focus();
    fireEvent.click(button);
    await waitFor(() => expect(button.getAttribute('aria-busy')).toBe('true'));
    expect(button.disabled).toBe(false);
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(invite).toHaveBeenCalledTimes(1);
    finish();
    await screen.findByText('Invitation sent to zoe@x.test.');
    expect(document.activeElement).toBe(field);
  });

  it('turns the join link on, and copies it', async () => {
    const team = details();
    const host = fakeHost(team, {
      resetInviteLink: vi.fn(async () => {
        team.inviteLink = {
          url: 'https://liveworkspace.app/join?token=abc',
          expiresAt: Date.now(),
        };
        return { ok: true as const, value: team.inviteLink };
      }),
    });
    const writeText = vi.fn(async () => {});
    Object.assign(navigator, { clipboard: { writeText } });
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    const linkCard = () => document.querySelector<HTMLElement>('[data-team-link]')!;
    expect(linkCard().getAttribute('data-team-link')).toBe('off');
    fireEvent.click(within(linkCard()).getByRole('button', { name: 'Turn On Link' }));
    await waitFor(() => expect(host.resetInviteLink).toHaveBeenCalledWith('t1'));
    await waitFor(() => expect(linkCard().getAttribute('data-team-link')).toBe('on'));
    expect(
      within(linkCard()).getByRole<HTMLInputElement>('textbox', { name: 'Join link' }).value,
    ).toBe('https://liveworkspace.app/join?token=abc');
    fireEvent.click(within(linkCard()).getByRole('button', { name: 'Copy Link' }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith('https://liveworkspace.app/join?token=abc'),
    );
    expect(await screen.findByText('Link copied')).toBeTruthy();
    // The header's Copy Link copies the same link.
    fireEvent.click(screen.getByRole('button', { name: 'Copy Link' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
  });

  it('opens Invite Link from Copy Link while the link is off', async () => {
    page({ kind: 'team', id: 't1', tab: 'people' }, fakeHost());
    await card();
    fireEvent.click(screen.getByRole('button', { name: 'Copy Link' }));
    expect(await screen.findByRole('dialog', { name: /Invite by Link/ })).toBeTruthy();
  });

  it('takes Invite People to the field', async () => {
    page({ kind: 'team', id: 't1', tab: 'people' }, fakeHost());
    await card();
    fireEvent.click(screen.getByRole('button', { name: 'Invite People' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText('Invite by Email')),
    );
  });

  it('renames from Edit Team: the sidebar follows at once', async () => {
    const host = fakeHost();
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    fireEvent.click(screen.getByRole('button', { name: 'Design options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Edit Team' }));
    const form = await screen.findByRole('dialog', { name: 'Edit Team' });
    fireEvent.change(within(form).getByLabelText('Team Name'), { target: { value: 'Product' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      // The organisation is renamed on its own page (Work Tracker 1540): Edit Team sends the name alone.
      expect(host.update).toHaveBeenCalledWith('t1', { name: 'Product' }),
    );
    expect(await screen.findByRole('treeitem', { name: /Product/ })).toBeTruthy();
    expect(host.onTeamsChanged).toHaveBeenCalled();
  });

  it('deletes after asking, then goes to My Work and the team leaves the sidebar', async () => {
    const host = fakeHost();
    const onNavigate = page({ kind: 'team', id: 't1', tab: 'people' }, host);
    await card();
    fireEvent.click(screen.getByRole('button', { name: 'Design options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete Team' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete Team?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Delete Team' }));
    await waitFor(() => expect(host.remove).toHaveBeenCalledWith('t1', undefined));
    await waitFor(() => expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all'));
    expect(await screen.findByText('Design was deleted.')).toBeTruthy();
    // The card and its ⋯ are going: the keyboard lands on My Work's row, where the person now is, not the body.
    expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'My Work' }));
  });

  it('lands on the sections bar when the sidebar is out of reach (a phone, its drawer shut)', () => {
    render(
      <div data-explorer="">
        <button type="button" data-sections-bar="" aria-label="Open Sidebar, Current: My Work" />
      </div>,
    );
    landOnMyWork();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Open Sidebar, Current: My Work' }),
    );
  });

  it('drops a team the person was removed from elsewhere when its view finds them gone', async () => {
    const host = fakeHost(null, {
      myTeams: vi
        .fn()
        .mockResolvedValueOnce({
          teams: [{ id: 't1', name: 'Design', memberCount: 2 }],
          invitations: [],
        })
        .mockResolvedValue({ teams: [], invitations: [] }),
    });
    page({ kind: 'team', id: 't1', tab: 'people' }, host);
    expect(await screen.findByText('Team not found')).toBeTruthy();
    await waitFor(() => expect(host.myTeams).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('treeitem', { name: /^Design/ })).toBeNull());
  });

  it('brings back a team left here once the person is added back elsewhere', async () => {
    const host = fakeHost();
    const now = vi.spyOn(Date, 'now');
    try {
      now.mockReturnValue(2_000_000);
      page({ kind: 'all' }, host);
      await screen.findByRole('treeitem', { name: 'Design' });
      act(() => teamChanges.gone('t1'));
      await waitFor(() => expect(screen.queryByRole('treeitem', { name: /^Design/ })).toBeNull());
      // Back at the tab, accounts lists the team again.
      now.mockReturnValue(2_031_000);
      fireEvent.focus(window);
      expect(await screen.findByRole('treeitem', { name: 'Design' })).toBeTruthy();
    } finally {
      now.mockRestore();
    }
  });

  it('reads the teams again on coming back to the tab, so a removal elsewhere leaves the sidebar', async () => {
    const host = fakeHost(details(), {
      myTeams: vi
        .fn()
        .mockResolvedValueOnce({
          teams: [{ id: 't1', name: 'Design', memberCount: 2 }],
          invitations: [],
        })
        .mockResolvedValue({ teams: [], invitations: [] }),
    });
    const now = vi.spyOn(Date, 'now');
    try {
      now.mockReturnValue(1_000_000);
      page({ kind: 'all' }, host);
      await screen.findByRole('treeitem', { name: 'Design' });
      // Within 30 s of the last read: not asked again.
      now.mockReturnValue(1_010_000);
      fireEvent.focus(window);
      expect(host.myTeams).toHaveBeenCalledTimes(1);
      now.mockReturnValue(1_031_000);
      fireEvent.focus(window);
      await waitFor(() => expect(host.myTeams).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(screen.queryByRole('treeitem', { name: /^Design/ })).toBeNull());
    } finally {
      now.mockRestore();
    }
  });

  it('lets a member leave, but not the only admin of a team with others in it', async () => {
    page({ kind: 'team', id: 't1', tab: 'people' }, fakeHost());
    await card();
    expect(screen.getByRole('button', { name: 'Leave Team' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/You’re its only admin/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Design options' }));
    expect(await screen.findByRole('menuitem', { name: 'Delete Team' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Leave Team' })).toBeNull();
  });

  it('is a not-found card for a team the person is not in', async () => {
    page({ kind: 'team', id: 'gone' }, fakeHost(null));
    expect(await screen.findByText('Team not found')).toBeTruthy();
    // Nothing offers to make or filter anything in a team that isn't there.
    expect(screen.queryByRole('group', { name: 'View mode' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^(Create|New Plan|New Folder)/ })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Filters' })).toBeNull();
    // White on brand-600 (sky, liveworkspace's brand) is 4.09:1: the way back is the shared primary Button, on 700;
    // the 404 label lightens on the dark card (rose-600 there is 3.49:1).
    const notFound = (await screen.findByText('Team not found')).closest('div')!;
    expect(notFound.querySelector('button')?.className).toContain('bg-brand-700');
    expect(screen.getByText('404').className).toContain('dark:text-rose-400');
  });

  it('shows the team’s own Dashboard alone without a TeamsHost', async () => {
    page({ kind: 'team', id: 't1', tab: 'people' }, null);
    expect(await screen.findByText('Item 1')).toBeTruthy();
    expect(screen.queryByText(/members/)).toBeNull();
  });
});

describe('New Team', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => teamChanges.reset());

  it('is the plus at the right of the Spaces heading: the dialog makes the team and opens it', async () => {
    const host = fakeHost();
    const onNavigate = page({ kind: 'all' }, host);
    // A heading action, never a row of the tree.
    const plus = await screen.findByRole('button', { name: 'New Team' });
    expect(plus.closest('[role="tree"]')).toBeNull();
    expect(screen.queryByRole('treeitem', { name: 'New Team' })).toBeNull();
    fireEvent.click(plus);
    const form = await screen.findByRole('dialog', { name: 'New Team' });
    fireEvent.change(within(form).getByLabelText('Team Name'), { target: { value: 'Ops' } });
    fireEvent.change(organisationField(form), { target: { value: 'Acme' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Create Team' }));
    await waitFor(() =>
      expect(host.create).toHaveBeenCalledWith({ name: 'Ops', organisation: 'Acme' }),
    );
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith(
        { kind: 'team', id: 't-new', tab: 'files' },
        '/explorer/team?id=t-new&tab=files',
      ),
    );
    expect(await screen.findByRole('treeitem', { name: /^Ops/ })).toBeTruthy();
    expect(host.onTeamsChanged).toHaveBeenCalled();
  });

  it('says a refusal in words and keeps the dialog', async () => {
    const host = fakeHost(details(), {
      create: vi.fn(async () => ({ ok: false as const, error: 'team_limit_reached' })),
    });
    page({ kind: 'all' }, host);
    fireEvent.click(await screen.findByRole('button', { name: 'New Team' }));
    const form = await screen.findByRole('dialog', { name: 'New Team' });
    fireEvent.change(within(form).getByLabelText('Team Name'), { target: { value: 'Ops' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Create Team' }));
    expect(await within(form).findByText('You can be in up to 50 teams.')).toBeTruthy();
  });

  // Work Tracker 1071: no answer in time, so the team may exist; Refresh checks rather than making a second one.
  describe('when accounts did not answer in time', () => {
    const UNCONFIRMED = 'The team may have been made. Refresh to check.';
    const unconfirmed = (myTeams: TeamsHost['myTeams']) =>
      fakeHost(details(), {
        create: vi.fn(async () => ({ ok: false as const, error: 'team_create_unconfirmed' })),
        myTeams,
      });
    async function tryOps(host: TeamsHost) {
      const onNavigate = page({ kind: 'all' }, host);
      fireEvent.click(await screen.findByRole('button', { name: 'New Team' }));
      const form = await screen.findByRole('dialog', { name: 'New Team' });
      fireEvent.change(within(form).getByLabelText('Team Name'), { target: { value: 'Ops' } });
      fireEvent.click(within(form).getByRole('button', { name: 'Create Team' }));
      const alert = await within(form).findByRole('alert');
      await waitFor(() => expect(alert.textContent).toContain(UNCONFIRMED));
      return { form, alert, onNavigate };
    }
    const listed = (...names: [string, string][]) =>
      vi.fn(async () => ({
        teams: names.map(([id, name]) => ({ id, name, memberCount: 1 })),
        invitations: [],
      }));

    it('says the team may have been made, and Refresh opens it when it was', async () => {
      const myTeams = listed(['t1', 'Design']);
      const host = unconfirmed(myTeams);
      const { alert, onNavigate } = await tryOps(host);
      myTeams.mockResolvedValue({
        teams: [
          { id: 't1', name: 'Design', memberCount: 2 },
          { id: 't-ops', name: 'Ops', memberCount: 1 },
        ],
        invitations: [],
      });
      fireEvent.click(within(alert).getByRole('button', { name: 'Refresh' }));
      await waitFor(() =>
        expect(onNavigate).toHaveBeenCalledWith(
          { kind: 'team', id: 't-ops', tab: 'files' },
          '/explorer/team?id=t-ops&tab=files',
        ),
      );
      expect(screen.queryByRole('dialog', { name: 'New Team' })).toBeNull();
      expect(host.create).toHaveBeenCalledTimes(1);
    });

    it('says none was made when Refresh finds no new team of that name', async () => {
      const { alert } = await tryOps(unconfirmed(listed(['t1', 'Design'])));
      fireEvent.click(within(alert).getByRole('button', { name: 'Refresh' }));
      await waitFor(() =>
        expect(alert.textContent).toBe('No team was made. You can create it now.'),
      );
      expect(within(alert).queryByRole('button', { name: 'Refresh' })).toBeNull();
    });

    it('keeps the question open when the list cannot be read', async () => {
      const myTeams = listed(['t1', 'Design']);
      const { form } = await tryOps(unconfirmed(myTeams));
      myTeams.mockRejectedValue(new Error('offline'));
      fireEvent.click(within(form).getByRole('button', { name: 'Refresh' }));
      await waitFor(() => expect(myTeams).toHaveBeenCalledTimes(2));
      const again = await within(form).findByRole('button', { name: 'Refresh' });
      expect(within(form).getByRole('alert').textContent).toContain(UNCONFIRMED);
      expect(again.getAttribute('aria-disabled')).toBeNull();
    });
  });

  it('is not offered to a guest, nor without a TeamsHost', async () => {
    page({ kind: 'all' }, fakeHost(), { signedIn: false, signInHref: '/sign-in' });
    const nudge = await screen.findByRole('link', { name: /Sign In to Use Teams/ });
    expect(screen.queryByRole('button', { name: 'New Team' })).toBeNull();
    // Outside the Spaces tree, which holds only treeitems (axe aria-required-children).
    expect(nudge.closest('[role="tree"]')).toBeNull();
  });

  it('reads the teams list once as the page opens, and a team only when its view opens', async () => {
    const host = fakeHost();
    page({ kind: 'all' }, host);
    await screen.findByRole('treeitem', { name: 'Design' });
    expect(host.myTeams).toHaveBeenCalledTimes(1);
    expect(host.team).not.toHaveBeenCalled();
  });

  it('draws no member count on a team’s row (Work Tracker 1554)', async () => {
    const host = fakeHost();
    page({ kind: 'all' }, host);
    await waitFor(() => expect(host.myTeams).toHaveBeenCalledTimes(1));
    // Read whole: the team has two members, and its row still says only its name.
    await act(async () => {});
    const design = screen.getByRole('treeitem', { name: 'Design' });
    expect(design.getAttribute('aria-label')).toBe('Design');
    expect(within(design).queryByText('2')).toBeNull();
  });
});

describe('the team rules', () => {
  it('keeps a joined admin', () => {
    const { members } = details();
    expect(lastAdmin(members, 'm1')).toEqual({ onlyAdmin: true, alone: false, canLeave: false });
    expect(lastAdmin(members, 'm2')).toEqual({ onlyAdmin: false, alone: false, canLeave: true });
    expect(lastAdmin(members.slice(0, 1), 'm1')).toEqual({
      onlyAdmin: true,
      alone: true,
      canLeave: true,
    });
  });

  it('orders admins, members, then invitations', () => {
    const { members } = details();
    expect(orderMembers([...members].reverse()).map((m) => m.id)).toEqual(['m1', 'm2', 'm3']);
  });

  it('names someone from their address, and words each removal', () => {
    expect(memberName({ name: null, email: 'anna.smith@x.test' }, false)).toBe('Anna Smith');
    expect(removalCopy('self', 'You', 'Design', true).confirm).toBe('Leave and Delete');
    // Both ways to end a team say where its work goes.
    const goes =
      'Work kept in the team goes to whoever made it, or to you if their account is closed.';
    expect(removalCopy('self', 'You', 'Design', true).message).toContain(goes);
    expect(removalCopy('self', 'You', 'Design').message).not.toContain(goes);
    expect(deleteCopy('Design').message).toContain(goes);
    expect(removalCopy('declined', 'Kai', 'Design').title).toBe('Remove from List?');
    // What deletes a team says its paid plan goes too; leaving one that stays does not.
    const ends = 'Any paid plan of its own ends straight away.';
    expect(deleteCopy('Design').message).toContain(ends);
    expect(removalCopy('self', 'You', 'Design', true).message).toContain(ends);
    expect(removalCopy('self', 'You', 'Design').message).not.toContain(ends);
  });

  it('never calls someone’s My Work a team, leaving it or removed from it', () => {
    const name = 'Ada’s My Work';
    expect(removalCopy('self', 'You', name, false, 'My Work')).toEqual({
      title: 'Leave My Work?',
      message: 'You’ll lose access to Ada’s My Work in every app. You can be invited back.',
      confirm: 'Leave My Work',
    });
    expect(removalCopy('member', 'Bea', 'My Work', false, 'My Work').message).toBe(
      'Bea loses access to My Work in every app. You can invite them back.',
    );
  });

  it('shows a team left here again only once a later read lists it (added back elsewhere)', () => {
    const known = [{ id: 't1', name: 'Design' }];
    const before = teamChanges.stamp();
    teamChanges.gone('t1');
    // A read already out when the person left still lists it: it stays gone.
    teamChanges.listed(['t1'], before);
    expect(applyTeamChanges(known, teamChanges.snapshot())).toEqual([]);
    // A read made after the leave lists it: they were added back.
    const after = teamChanges.stamp();
    teamChanges.listed(['t1'], after);
    expect(applyTeamChanges(known, teamChanges.snapshot())).toEqual(known);
    // Nothing to bring back: the changes stay as they are.
    const same = teamChanges.snapshot();
    teamChanges.listed(['t2'], teamChanges.stamp());
    expect(teamChanges.snapshot()).toBe(same);
    teamChanges.reset();
  });

  it('lays changes made here over the known list', () => {
    const known = [
      { id: 't1', name: 'Design' },
      { id: 't2', name: 'Ops' },
    ];
    teamChanges.made({ id: 't3', name: 'New' });
    teamChanges.renamed('t1', 'Product');
    teamChanges.gone('t2');
    expect(applyTeamChanges(known, teamChanges.snapshot())).toEqual([
      { id: 't1', name: 'Product' },
      { id: 't3', name: 'New' },
    ]);
    teamChanges.reset();
  });
});
