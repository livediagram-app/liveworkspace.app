// @vitest-environment jsdom
// The reader's own space (liveworkspace/docs/specs/003-accounts/own-space.md) in the Explorer: before it is converted,
// after, for an admin and a member of it, alone and with others, and for a guest.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sayTokenOwnSpace } from '@liveworkspace/ui/own-space';
import { meResponse, serviceFetch } from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro } from '@liveworkspace/subscription-ui/testing/who';
import type { MyTeams, OwnSpace, TeamDetails, TeamMember, TeamsHost } from '../data/teams';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { explorerPath, ownSpaceView, viewFromLocation, type ExplorerView } from '../views';
import { viewOfItem } from '../item-view';
import { Explorer } from './Explorer';

proOnForTests();
afterEach(cleanup);

const OWN = 'my_user_ada';
const NAME = 'Ada’s Space';
const person = (id: string, name: string, role: 'admin' | 'member'): TeamMember => ({
  id: `m_${id}`,
  userId: `user_${id}`,
  email: `${id}@x.test`,
  name,
  role,
  status: 'joined',
});
const ada = person('ada', 'Ada', 'admin');
const ben = person('ben', 'Ben Hart', 'admin');

function accounts({
  members = [ada],
  own = {},
  list = {},
}: { members?: TeamMember[]; own?: Partial<OwnSpace> | null; list?: Partial<MyTeams> } = {}) {
  let name = NAME;
  let people = [...members];
  const myRole = () => people.find((m) => m.id === ada.id)?.role ?? 'member';
  const calls = {
    myTeams: vi.fn(async (): Promise<MyTeams> => ({
      teams: [],
      invitations: [],
      own: own && {
        id: OWN,
        name,
        role: myRole(),
        memberCount: people.length,
        invitedCount: 0,
        renamed: false,
        ...own,
      },
      ...list,
    })),
    team: vi.fn(async (id: string): Promise<TeamDetails | null> =>
      id === OWN && own
        ? {
            team: {
              id: OWN,
              name,
              organisation: null,
              myRole: myRole(),
              myMemberId: ada.id,
              madeForPerson: true,
            },
            members: people,
            inviteLink: null,
          }
        : null,
    ),
    update: vi.fn(async (id: string, patch: { name?: string }) => {
      name = patch.name ?? name;
      return { ok: true as const, value: { id, name, organisation: null } };
    }),
    invite: vi.fn(
      async (_id: string, { email, role }: { email: string; role: 'admin' | 'member' }) => {
        const member: TeamMember = {
          id: 'm_new',
          userId: null,
          email,
          name: null,
          role,
          status: 'invited',
        };
        people = [...people, member];
        return { ok: true as const, value: member };
      },
    ),
    resetInviteLink: vi.fn(async () => ({
      ok: true as const,
      value: { url: 'https://lw.test/join?token=a', expiresAt: Date.now() + 86_400_000 },
    })),
    removeMember: vi.fn(async (_id: string, member: string) => {
      people = people.filter((m) => m.id !== member);
      return { ok: true as const, value: { teamDeleted: false, removed: 'member' as const } };
    }),
    setRole: vi.fn(async () => ({ ok: true as const, value: null })),
    setTeamLogo: vi.fn(),
    shareMyWork: vi.fn(),
    changeOrganisation: vi.fn(),
    remove: vi.fn(),
    ownSpaceNameSeen: vi.fn(async () => ({ ok: true as const, value: null })),
  };
  return { host: calls as unknown as TeamsHost, calls };
}

const files = () => [
  makeItem(1, { title: 'Mine', ownerId: 'user_ada' }),
  // Somebody else's, in the reader's own space: it names no space to them either.
  makeItem(2, { title: 'Theirs', ownerId: 'user_ben' }),
];

function open(host: TeamsHost | null, view: ExplorerView, over: Record<string, unknown> = {}) {
  const onNavigate = vi.fn();
  const props = {
    app: 'liveplanner' as const,
    client: createFakeIndex({ items: files() }).client,
    onNavigate,
    itemHref: (item: { id: string }) => `/plan/${item.id}`,
    onCreate: () => {},
    viewerId: 'user_ada',
    heroHidden: true,
    teamsHost: host,
    ...over,
  };
  const service = serviceFetch({ me: meResponse() }).fetcher;
  const page = render(withPro(<Explorer {...props} view={view} />, service));
  return {
    onNavigate,
    show: (next: ExplorerView) =>
      page.rerender(withPro(<Explorer {...props} view={next} />, service)),
  };
}

const sidebar = () => screen.getByRole('complementary', { name: 'Sections' });

describe('a space’s own addresses', () => {
  it('keeps every address My Work had, whoever’s link names it by its id', () => {
    const at = (path: string, search = '') => ownSpaceView(viewFromLocation(path, search), OWN);
    const own = `id=${OWN}`;
    expect(at('/explorer/team', own)).toEqual({ kind: 'dashboard' });
    expect(at('/explorer/team', `${own}&tab=files&q=made-by:ai`)).toEqual({
      kind: 'all',
      q: 'made-by:ai',
    });
    expect(at('/explorer/team', `${own}&tab=people&at=m1`)).toEqual({ kind: 'people', at: 'm1' });
    expect(at('/explorer/team', `${own}&tab=usage`)).toEqual({ kind: 'usage' });
    expect(at('/explorer/team', `${own}&tab=brand`)).toEqual({ kind: 'brand' });
    expect(at('/explorer/team', `${own}&folder=f1`)).toEqual({ kind: 'folder', id: 'f1' });
    expect(at('/explorer/trash', `team=${OWN}`)).toEqual({ kind: 'trash' });
    expect(at('/explorer/images', `team=${OWN}&at=i1`)).toEqual({ kind: 'gallery', at: 'i1' });
    expect(at('/explorer/archived', `team=${OWN}`)).toEqual({ kind: 'archived', team: null });
    // Its Audit Log has no address of My Work's, so it keeps the id and is still the own space's page.
    const audit = at('/explorer/team', `${own}&tab=audit`);
    expect(audit).toEqual({ kind: 'team', id: OWN, tab: 'audit', own: true });
    expect(explorerPath(audit)).toBe(`/explorer/team?${own}&tab=audit`);
  });

  it('changes no other space’s, nor anything before it is converted', () => {
    const view = viewFromLocation('/explorer/team', 'id=team_1&tab=people');
    expect(ownSpaceView(view, OWN)).toBe(view);
    expect(ownSpaceView(view, null)).toBe(view);
  });
});

describe('a converted own space', () => {
  it('goes by its name everywhere, from the token before the list is read', async () => {
    sayTokenOwnSpace({ id: OWN, name: NAME, role: 'admin' });
    const { host } = accounts();
    open(host, { kind: 'all' });
    expect(within(sidebar()).getByText(NAME)).toBeTruthy();
    expect(screen.queryByText('My Work')).toBeNull();
    expect(await screen.findByRole('heading', { name: NAME })).toBeTruthy();
    expect(await screen.findByText('Theirs')).toBeTruthy();
    expect(screen.queryByText('My Work')).toBeNull();
  });

  it('is any space’s page for its admin, deleted and left as any, but in no organisation', async () => {
    const { host } = accounts({ members: [ada, ben] });
    open(host, { kind: 'people' });
    expect(await screen.findByText('Ben Hart')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Audit Log' })).toBeTruthy();
    // Nobody owns it: the person it was made for has a role like anyone's.
    expect(screen.queryByText('Owner')).toBeNull();
    expect(screen.getByLabelText('Role for Ada')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: `${NAME} options` }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText('Edit Space')).toBeTruthy();
    expect(within(menu).getByText('Space Logo')).toBeTruthy();
    expect(within(menu).getByText('Delete Space')).toBeTruthy();
    expect(within(menu).queryByText(/Organisation/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Leave Space' })).toBeTruthy();
  });

  it('lets a member see who is in it and run nothing, though it was made for them', async () => {
    const { host } = accounts({ members: [{ ...ada, role: 'member' }, ben] });
    open(host, { kind: 'people' });
    expect(await screen.findByText('Ben Hart')).toBeTruthy();
    expect(screen.queryByLabelText('Invite by Email')).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Audit Log' })).toBeNull();
    expect(screen.queryByLabelText('Role for Ada')).toBeNull();
    expect(screen.getByRole('button', { name: 'Leave Space' })).toBeTruthy();
  });

  it('renames in place: the sidebar and the page say the new name with no reload', async () => {
    const { host, calls } = accounts();
    open(host, { kind: 'all' });
    fireEvent.click(await screen.findByRole('button', { name: `${NAME} options` }));
    fireEvent.click(await screen.findByText('Edit Space'));
    expect(screen.queryByText('Change Organisation')).toBeNull();
    fireEvent.change(await screen.findByLabelText('Space Name'), { target: { value: 'Studio' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('heading', { name: 'Studio' })).toBeTruthy();
    expect(within(sidebar()).getByText('Studio')).toBeTruthy();
    expect(calls.update).toHaveBeenCalledWith(OWN, { name: 'Studio' });
  });

  it('opens its Audit Log on its own page, its row still lit', async () => {
    const { host } = accounts();
    const { onNavigate } = open(host, { kind: 'all' });
    fireEvent.click(await screen.findByRole('tab', { name: 'Audit Log' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: OWN, tab: 'audit', own: true },
      `/explorer/team?id=${OWN}&tab=audit`,
    );
    cleanup();
    open(host, { kind: 'team', id: OWN, tab: 'audit' });
    const tab = await screen.findByRole('tab', { name: 'Audit Log' });
    expect(tab.getAttribute('aria-selected')).toBe('true');
    const row = within(sidebar()).getByText(NAME).closest('[role="treeitem"]');
    expect(row?.getAttribute('aria-selected')).toBe('true');
  });

  it('still opens its files when accounts can’t say who is in it', async () => {
    sayTokenOwnSpace({ id: OWN, name: NAME, role: 'admin' });
    const { host, calls } = accounts();
    calls.team.mockRejectedValue(new Error('down'));
    const { show } = open(host, { kind: 'all' });
    expect(await screen.findByText('Mine')).toBeTruthy();
    show({ kind: 'people' });
    expect((await screen.findByRole('alert')).textContent).toContain('Couldn’t load who is in');
  });
});

describe('adding the first other person', () => {
  const invite = async () => {
    fireEvent.change(await screen.findByLabelText('Invite by Email'), {
      target: { value: 'cat@x.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send Invite' }));
  };

  it('says what they will see, and that nobody owns it, before anyone is asked', async () => {
    const { host, calls } = accounts();
    open(host, { kind: 'people' });
    await invite();
    const dialog = await screen.findByRole('dialog', { name: `Share ${NAME}?` });
    expect(dialog.textContent).toContain(`everything in ${NAME}`);
    expect(dialog.textContent).toMatch(/Nobody owns it: any admin can change/);
    expect(calls.invite).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls.invite).not.toHaveBeenCalled();
    await invite();
    fireEvent.click(await screen.findByRole('button', { name: 'Share This Space' }));
    await waitFor(() => expect(calls.invite).toHaveBeenCalledTimes(1));
    // No My Work is shared first: it is a space already.
    expect(calls.shareMyWork).not.toHaveBeenCalled();
  });

  it('asks the same before the join link is on', async () => {
    const { host, calls } = accounts();
    open(host, { kind: 'people' });
    fireEvent.click(await screen.findByRole('button', { name: 'Turn On Link' }));
    expect(await screen.findByRole('dialog', { name: `Share ${NAME}?` })).toBeTruthy();
    expect(calls.resetInviteLink).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Share This Space' }));
    await waitFor(() => expect(calls.resetInviteLink).toHaveBeenCalledWith(OWN));
  });

  it('asks nothing once somebody else is in it', async () => {
    const { host, calls } = accounts({ members: [ada, ben] });
    open(host, { kind: 'people' });
    await invite();
    await waitFor(() => expect(calls.invite).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('private or shared, by who is in the space', () => {
  const badgeOf = async (title: string) => {
    fireEvent.contextMenu((await screen.findAllByText(title))[0]!);
    const menu = await screen.findByRole('menu');
    return within(menu).queryByText('Private') ? 'Private' : 'Team';
  };
  const shared: Partial<MyTeams> = { myWork: { id: OWN, members: 2, invited: 0 } };

  it.each([
    ['a My Work of one', { own: null }, 'Private'],
    ['a My Work with somebody added', { own: null, list: shared }, 'Team'],
    ['a converted space of one', {}, 'Private'],
    ['a converted space of two', { members: [ada, ben] }, 'Team'],
  ])('%s', async (_what, state, says) => {
    const { host, calls } = accounts(state);
    open(host, { kind: 'all' });
    await waitFor(() => expect(calls.myTeams).toHaveBeenCalled());
    await screen.findByText('Mine');
    expect(await badgeOf('Mine')).toBe(says);
  });

  it('calls a team of one private, unless its organisation’s admins can open it', async () => {
    const team = (over = {}) => ({ id: 't1', name: 'Garden', memberCount: 1, ...over });
    const item = makeItem(3, { title: 'Beds', teamId: 't1', lastOpenedAt: Date.now() });
    for (const [over, says] of [
      [{}, 'Private'],
      [{ organisationId: 'o1' }, 'Team'],
      [{ memberCount: 2 }, 'Team'],
    ] as const) {
      const { host } = accounts({ list: { teams: [team(over)] } });
      open(host, { kind: 'recent' }, { client: createFakeIndex({ items: [item] }).client });
      await within(sidebar()).findByText('Garden');
      expect(await badgeOf('Beds')).toBe(says);
      cleanup();
    }
  });

  it.each([
    [[ada], 'Everything in your Trash is deleted for good.'],
    [[ada, ben], `Everything in ${NAME}’s Trash is deleted for good, for everyone in the space.`],
  ])('warns who loses the files in an emptied Trash', async (members, says) => {
    const { host } = accounts({ members });
    open(
      host,
      { kind: 'trash' },
      {
        client: createFakeIndex({ items: [makeItem(1, { trashedAt: Date.now() })] }).client,
      },
    );
    await screen.findByRole('heading', { name: NAME });
    await waitFor(() => expect(host.myTeams).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole('button', { name: /Empty Trash/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain(says);
  });

  it('finds a file somebody else made in it where it is, not in Shared With Me', () => {
    const viewer = { id: 'user_ada', teamIds: [] };
    const theirs = { ownerId: 'user_ben', teamId: null, folderId: null, trashedAt: null };
    expect(viewOfItem(theirs, viewer)).toEqual({ kind: 'shared' });
    sayTokenOwnSpace({ id: OWN, name: NAME, role: 'admin' });
    expect(viewOfItem(theirs, viewer)).toEqual({ kind: 'all' });
    expect(viewOfItem({ ...theirs, sharedVia: 'code' }, viewer)).toEqual({ kind: 'shared' });
  });
});

describe('the new name, said once', () => {
  it('is said until it is closed, which accounts is told', async () => {
    const { host, calls } = accounts({ own: { renamed: true } });
    open(host, { kind: 'home' });
    const notice = await screen.findByText(/is now called/);
    expect(notice.textContent).toBe(
      `My Work is now called ${NAME}. Nothing in it has changed, and nobody new can see it.`,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(/is now called/)).toBeNull();
    expect(calls.ownSpaceNameSeen).toHaveBeenCalledTimes(1);
  });

  it('offers an admin the rename, and is not said to anyone who has read it', async () => {
    const renamed = accounts({ own: { renamed: true } });
    const { onNavigate } = open(renamed.host, { kind: 'home' });
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Space' }));
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'all' }, '/explorer/all');
    cleanup();
    const read = accounts();
    open(read.host, { kind: 'home' });
    await waitFor(() => expect(read.calls.myTeams).toHaveBeenCalled());
    expect(await within(sidebar()).findByText(NAME)).toBeTruthy();
    expect(screen.queryByText(/is now called/)).toBeNull();
  });
});

describe('a guest', () => {
  const asGuest = {
    viewerId: 'guest_1',
    signedIn: false,
    signInHref: '/sign-in?return=/explorer/people',
    signUpHref: '/sign-up?return=/explorer/people',
  };

  it('is asked once for an account in place of every way to add someone, coming back to People', async () => {
    open(null, { kind: 'people' }, asGuest);
    expect(await screen.findByRole('tab', { name: 'People' })).toBeTruthy();
    expect(within(sidebar()).getByText('My Work')).toBeTruthy();
    const panel = await screen.findByRole('region', { name: 'Work on This With Other People' });
    expect(
      within(panel)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      'Invite people by email or with a link',
      'Up to 5 people in your space for free',
      'Everything you’ve made as a guest comes with you',
    ]);
    const href = (name: string) => within(panel).getByRole('link', { name }).getAttribute('href');
    expect(href('Create Account')).toBe('/sign-up?return=/explorer/people');
    expect(href('I already have one')).toBe('/sign-in?return=/explorer/people');
    // Nothing that would be refused, and no second ask: no invite field, join link, Drive or upgrade offer.
    expect(screen.queryByLabelText('Invite by Email')).toBeNull();
    for (const box of ['[data-team-link]', '[data-team-drive]', '[data-team-plan]'])
      expect(document.querySelector(box)).toBeNull();
    expect(screen.queryByRole('button', { name: /Invite|Turn On Link|Upgrade|Pro$/ })).toBeNull();
    expect(document.querySelector('[data-sign-in-nudge]')).toBeNull();
    // Nobody owns their space: their own row reads as anyone's alone in a space.
    expect(screen.getByText('Only admin')).toBeTruthy();
    expect(screen.queryByText('Owner')).toBeNull();
    expect(screen.getByRole('heading', { name: 'What Each Role Can Do' })).toBeTruthy();
    expect(screen.getByText('Everything you make, kept as a guest.')).toBeTruthy();
  });

  it('still has the sidebar’s ask on every other page', async () => {
    open(null, { kind: 'all' }, asGuest);
    await waitFor(() => expect(document.querySelector('[data-sign-in-nudge]')).toBeTruthy());
  });

  it('finds Invite by Email ready on the same People tab once they have an account', async () => {
    open(null, { kind: 'people' }, asGuest);
    await screen.findByRole('region', { name: 'Work on This With Other People' });
    cleanup();
    // Back at the address Create Account named, signed in.
    const { host } = accounts();
    open(host, { kind: 'people' });
    expect(await screen.findByLabelText('Invite by Email')).toBeTruthy();
    expect(document.querySelector('[data-guest-invite]')).toBeNull();
  });
});
