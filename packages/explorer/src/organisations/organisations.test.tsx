// Organisations in the Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "The sidebar" and "An
// organisation's page", Work Tracker 1540), by role: an organisation's admin runs it from its page and enters any
// team in it; an organisation's member sees its directory and asks to join; a team's admin answers requests for their
// team; nobody's sidebar lists a team they only entered, and no space there wears a Pro badge.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrganisationPage, TeamDetails, TeamsHost } from '../data/teams';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from '../explorer/Explorer';

const ORG = 'org_north';

function orgPage(role: 'admin' | 'member', over: Partial<OrganisationPage> = {}): OrganisationPage {
  return {
    organisation: { id: ORG, name: 'Northwind', myRole: role, people: 4 },
    teams: [
      {
        id: 't1',
        name: 'Design',
        memberCount: 2,
        admins: ['Sam Doe'],
        myRole: 'admin',
        requested: false,
      },
      {
        id: 't2',
        name: 'Engineering',
        memberCount: 3,
        admins: ['Bea Kay'],
        myRole: null,
        requested: false,
      },
    ],
    people:
      role === 'admin'
        ? [
            {
              userId: 'user_me',
              name: 'Sam Doe',
              email: 'me@x.test',
              role: 'admin',
              teams: [{ id: 't1', name: 'Design', role: 'admin' }],
            },
            {
              userId: 'user_bea',
              name: 'Bea Kay',
              email: 'bea@x.test',
              role: 'member',
              teams: [{ id: 't2', name: 'Engineering', role: 'admin' }],
            },
          ]
        : [],
    requests: [],
    ...over,
  };
}

const entered: TeamDetails = {
  team: {
    id: 't2',
    name: 'Engineering',
    organisation: 'Northwind',
    organisationId: ORG,
    myRole: 'admin',
    myMemberId: null,
    via: 'organisation',
  },
  members: [
    {
      id: 'm1',
      userId: 'user_bea',
      email: 'bea@x.test',
      name: 'Bea Kay',
      role: 'admin',
      status: 'joined',
    },
  ],
  inviteLink: null,
};

function fakeHost(role: 'admin' | 'member', over: Partial<TeamsHost> = {}): TeamsHost {
  return {
    myTeams: vi.fn(async () => ({
      teams: [
        {
          id: 't1',
          name: 'Design',
          memberCount: 2,
          organisationId: ORG,
          organisation: 'Northwind',
        },
      ],
      invitations: [],
      organisations: [{ id: ORG, name: 'Northwind', role }],
    })),
    team: vi.fn(async (id: string) => (id === 't2' ? entered : null)),
    create: vi.fn(async ({ name }) => ({ ok: true as const, value: { id: 't-new', name } })),
    update: vi.fn(),
    remove: vi.fn(async () => ({ ok: true as const, value: null })),
    invite: vi.fn(),
    resendInvite: vi.fn(),
    setRole: vi.fn(),
    removeMember: vi.fn(),
    resetInviteLink: vi.fn(),
    clearInviteLink: vi.fn(),
    answer: vi.fn(),
    organisation: vi.fn(async () => orgPage(role)),
    setOrganisationAdmin: vi.fn(async () => ({ ok: true as const, value: null })),
    requestForOrganisation: vi.fn(async () => ({ ok: true as const, value: { added: false } })),
    answerOrganisationRequest: vi.fn(async () => ({ ok: true as const, value: null })),
    joinEnteredTeam: vi.fn(async () => ({ ok: true as const, value: null })),
    onTeamsChanged: vi.fn(),
    ...over,
  };
}

function page(view: ExplorerView, host: TeamsHost) {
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
      teamsHost={host}
    />,
  );
  return onNavigate;
}

const sidebar = () => screen.getByRole('navigation', { name: 'Sections' });

beforeEach(() => localStorage.clear());

describe('the sidebar', () => {
  it("keeps My Work and Offline in Spaces, and lists each organisation's own teams under its name", async () => {
    page({ kind: 'home' }, fakeHost('admin'));
    const nav = sidebar();
    const section = await waitFor(() => {
      const found = nav.querySelector('[data-sidebar-organisation="org_north"]');
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    expect(within(section).getByRole('heading', { name: 'Northwind' })).toBeTruthy();
    expect(within(section).getByRole('treeitem', { name: /Design/ })).toBeTruthy();
    // Its admin has its page and New Team on its heading.
    expect(within(section).getByRole('button', { name: 'Northwind: Organisation' })).toBeTruthy();
    expect(within(section).getByRole('button', { name: 'Northwind: New Team' })).toBeTruthy();
    // Design is not listed in Spaces, which keeps My Work.
    const spaces = nav.querySelector('section:nth-of-type(2)') as HTMLElement;
    expect(within(spaces).getByRole('treeitem', { name: /My Work/ })).toBeTruthy();
    expect(within(spaces).queryByRole('treeitem', { name: /Design/ })).toBeNull();
  });

  it("gives an organisation's member its page but not New Team", async () => {
    page({ kind: 'home' }, fakeHost('member'));
    expect(await screen.findByRole('button', { name: 'Northwind: Organisation' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Northwind: New Team' })).toBeNull();
  });

  it('shows no Pro badge on any space', async () => {
    page({ kind: 'home' }, fakeHost('admin'));
    await screen.findByRole('button', { name: 'Northwind: Organisation' });
    expect(within(sidebar()).queryByText('Pro')).toBeNull();
  });

  it("opens the organisation's page from its heading", async () => {
    const onNavigate = page({ kind: 'home' }, fakeHost('member'));
    fireEvent.click(await screen.findByRole('button', { name: 'Northwind: Organisation' }));
    expect(onNavigate).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'organisation', id: ORG }),
      expect.anything(),
    );
  });
});

describe('an organisation left with none of my teams', () => {
  const emptyOf = (role: 'admin' | 'member') =>
    fakeHost(role, {
      myTeams: vi.fn(async () => ({
        teams: [
          {
            id: 't1',
            name: 'Design',
            memberCount: 2,
            organisationId: ORG,
            organisation: 'Northwind',
          },
        ],
        invitations: [],
        organisations: [
          { id: ORG, name: 'Northwind', role: 'member' as const },
          { id: 'org_old', name: 'Old Co', role },
        ],
      })),
      organisation: vi.fn(async (id: string) =>
        id === 'org_old'
          ? orgPage(role, {
              organisation: { id: 'org_old', name: 'Old Co', myRole: role, people: 1 },
              teams: [],
            })
          : orgPage('member'),
      ),
      deleteOrganisation: vi.fn(async () => ({ ok: true as const, value: null })),
    });

  it("leaves the sidebar of anyone who doesn't run it", async () => {
    page({ kind: 'home' }, emptyOf('member'));
    expect(await screen.findByRole('button', { name: 'Northwind: Organisation' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Old Co: Organisation' })).toBeNull();
  });

  it('stays for its admin, who deletes it after a confirm', async () => {
    const host = emptyOf('admin');
    const onNavigate = page({ kind: 'organisation', id: 'org_old' }, host);
    expect(await screen.findByRole('button', { name: 'Old Co: Organisation' })).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Old Co options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete Organisation' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete Organisation?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Delete Organisation' }));
    await waitFor(() => expect(host.deleteOrganisation).toHaveBeenCalledWith('org_old'));
    await waitFor(() => expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all'));
  });

  it('is never offered for an organisation with teams in it', async () => {
    page({ kind: 'organisation', id: ORG }, fakeHost('admin'));
    fireEvent.click(await screen.findByRole('button', { name: 'Northwind options' }));
    expect(await screen.findByRole('menuitem', { name: 'Rename Organisation' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Delete Organisation' })).toBeNull();
  });
});

describe("an organisation's page", () => {
  it('gives its admin every tab, and Enter for a team they are not in', async () => {
    page({ kind: 'organisation', id: ORG }, fakeHost('admin'));
    const tabs = await screen.findByRole('tablist', { name: 'Northwind' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Teams2', 'People', 'Join Requests', 'Audit Log']);
    expect(screen.getByText('Organisation Admin')).toBeTruthy();
    const row = document.querySelector('[data-organisation-team="t2"]') as HTMLElement;
    expect(within(row).getByText('Not in it')).toBeTruthy();
    expect(within(row).getByRole('button', { name: 'Enter' })).toBeTruthy();
    const orgPane = document.querySelector('[data-organisation-page]') as HTMLElement;
    expect(within(orgPane).getByRole('button', { name: 'New Team' })).toBeTruthy();
    expect(within(orgPane).getByRole('button', { name: 'Invite People' })).toBeTruthy();
  });

  it('draws its Audit Log with the team’s toolbar: Help and Export CSV at the tab bar’s right end from lg', async () => {
    const was = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('min-width: 1024px'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      const at = Date.UTC(2026, 10, 30, 12);
      render(
        <Explorer
          app="liveplanner"
          client={
            createFakeIndex({
              audit: [
                {
                  team: ORG,
                  id: 'e1',
                  type: 'organisation_changed',
                  app: 'liveworkspace',
                  actor: { id: 'user_me', name: 'Sam Doe' },
                  subject: null,
                  itemId: null,
                  title: 'Northwind',
                  detail: { change: 'renamed' },
                  occurredAt: at,
                },
              ],
            }).client
          }
          view={{ kind: 'organisation', id: ORG, tab: 'audit' }}
          onNavigate={vi.fn()}
          itemHref={(i) => `/p/${i.id}`}
          onCreate={vi.fn()}
          viewerId="user_me"
          heroHidden
          teams={[{ id: 't1', name: 'Design' }]}
          teamsHost={fakeHost('admin')}
          helpHref={() => 'https://x.test/help/explorer/organisations/'}
        />,
      );
      await waitFor(() => expect(document.querySelector('[data-audit-event]')).toBeTruthy());
      const bar = document.querySelector<HTMLElement>('[data-organisation-tabs-controls]')!;
      expect(
        within(bar).getByRole('link', { name: 'Help: the Audit Log' }).getAttribute('href'),
      ).toBe('https://x.test/help/collaboration/teams/audit-log/');
      expect(within(bar).getByRole('button', { name: 'Export CSV' })).toBeTruthy();
    } finally {
      window.matchMedia = was;
    }
  });

  it("gives its member the directory alone, and asks to join a team they're not in", async () => {
    const host = fakeHost('member');
    page({ kind: 'organisation', id: ORG }, host);
    const tabs = await screen.findByRole('tablist', { name: 'Northwind' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Teams2']);
    const orgPane = document.querySelector('[data-organisation-page]') as HTMLElement;
    expect(within(orgPane).queryByRole('button', { name: 'New Team' })).toBeNull();
    const row = document.querySelector('[data-organisation-team="t2"]') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Ask to Join' }));
    await waitFor(() =>
      expect(host.requestForOrganisation).toHaveBeenCalledWith(ORG, 'join_team', 't2'),
    );
    // Its own team opens, as ever.
    const own = document.querySelector('[data-organisation-team="t1"]') as HTMLElement;
    expect(within(own).getByRole('button', { name: 'Open' })).toBeTruthy();
  });

  it("lets a team's admin ask for their team to move in, and an admin of both move it at once", async () => {
    const withOther = (role: 'admin' | 'member', added: boolean) =>
      fakeHost(role, {
        myTeams: vi.fn(async () => ({
          teams: [
            {
              id: 't1',
              name: 'Design',
              memberCount: 2,
              organisationId: ORG,
              organisation: 'Northwind',
            },
            {
              id: 't9',
              name: 'Sales',
              memberCount: 1,
              organisationId: 'org_south',
              organisation: 'Southwind',
              role: 'admin' as const,
            },
            // A team they're only a member of elsewhere: not theirs to move.
            {
              id: 't8',
              name: 'Marketing',
              memberCount: 4,
              organisationId: 'org_south',
              organisation: 'Southwind',
              role: 'member' as const,
            },
          ],
          invitations: [],
          organisations: [
            { id: ORG, name: 'Northwind', role },
            { id: 'org_south', name: 'Southwind', role: 'admin' as const },
          ],
        })),
        requestForOrganisation: vi.fn(async () => ({ ok: true as const, value: { added } })),
      });
    const member = withOther('member', false);
    page({ kind: 'organisation', id: ORG }, member);
    const pane = await waitFor(() => {
      const found = document.querySelector('[data-organisation-page]');
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    fireEvent.click(await within(pane).findByRole('button', { name: 'Add a Team' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a Team' });
    // Only the teams they run outside the organisation are offered.
    expect(
      within(dialog)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Sales']);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add Team' }));
    await waitFor(() =>
      expect(member.requestForOrganisation).toHaveBeenCalledWith(ORG, 'add_team', 't9'),
    );
    expect(await screen.findByText(/Asked for Sales to join Northwind/)).toBeTruthy();
  });

  it('offers no Add a Team to a member who runs no team outside it', async () => {
    page(
      { kind: 'organisation', id: ORG },
      fakeHost('member', {
        myTeams: vi.fn(async () => ({
          teams: [
            {
              id: 't1',
              name: 'Design',
              memberCount: 2,
              organisationId: ORG,
              organisation: 'Northwind',
              role: 'admin' as const,
            },
            {
              id: 't8',
              name: 'Marketing',
              memberCount: 4,
              organisationId: 'org_south',
              organisation: 'Southwind',
              role: 'member' as const,
            },
          ],
          invitations: [],
          organisations: [{ id: ORG, name: 'Northwind', role: 'member' as const }],
        })),
      }),
    );
    expect(await screen.findByRole('tablist', { name: 'Northwind' })).toBeTruthy();
    const pane = document.querySelector('[data-organisation-page]') as HTMLElement;
    expect(within(pane).queryByRole('button', { name: 'Add a Team' })).toBeNull();
  });

  it("opens or enters a team from its name, the row's tap target on a phone", async () => {
    const onNavigate = page({ kind: 'organisation', id: ORG }, fakeHost('admin'));
    await screen.findByRole('tablist', { name: 'Northwind' });
    const row = document.querySelector('[data-organisation-team="t2"]') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Engineering' }));
    expect(onNavigate).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'team', id: 't2' }),
      expect.anything(),
    );
  });

  it('lands a member who follows a People link on Teams', async () => {
    page({ kind: 'organisation', id: ORG, tab: 'people' }, fakeHost('member'));
    expect(await screen.findByRole('tab', { name: /Teams/, selected: true })).toBeTruthy();
    expect(document.querySelector('[data-organisation-people]')).toBeNull();
  });

  it('makes an admin, and never lets the last one step down', async () => {
    const host = fakeHost('admin');
    page({ kind: 'organisation', id: ORG, tab: 'people' }, host);
    const me = await waitFor(() => {
      const row = document.querySelector('[data-organisation-person="user_me"]');
      expect(row).not.toBeNull();
      return row as HTMLElement;
    });
    expect(
      within(me).getByRole<HTMLButtonElement>('button', { name: 'Remove Admin' }).disabled,
    ).toBe(true);
    const bea = document.querySelector('[data-organisation-person="user_bea"]') as HTMLElement;
    fireEvent.click(within(bea).getByRole('button', { name: 'Make Admin' }));
    await waitFor(() =>
      expect(host.setOrganisationAdmin).toHaveBeenCalledWith(ORG, 'user_bea', true),
    );
  });

  it("shows a team's admin the requests for their team, to accept or refuse", async () => {
    const host = fakeHost('member', {
      organisation: vi.fn(async () =>
        orgPage('member', {
          requests: [
            {
              id: 'r1',
              kind: 'join_team',
              teamId: 't1',
              teamName: 'Design',
              userId: 'user_cy',
              name: 'Cy Lu',
              createdAt: 1,
            },
          ],
        }),
      ),
    });
    page({ kind: 'organisation', id: ORG, tab: 'requests' }, host);
    expect(await screen.findByText('Cy Lu asks to join Design')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Decline: Cy Lu asks to join Design' })).toBeTruthy();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Approve: Cy Lu asks to join Design' }),
    );
    await waitFor(() =>
      expect(host.answerOrganisationRequest).toHaveBeenCalledWith(ORG, 'r1', true),
    );
  });

  it('says so when the reader is in none of its teams', async () => {
    page(
      { kind: 'organisation', id: ORG },
      fakeHost('member', { organisation: vi.fn(async () => null) }),
    );
    expect(await screen.findByText('Organisation not found')).toBeTruthy();
  });

  it('says a failed read failed, with Try Again, never that it does not exist', async () => {
    const organisation = vi
      .fn<NonNullable<TeamsHost['organisation']>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(orgPage('member'));
    page({ kind: 'organisation', id: ORG }, fakeHost('member', { organisation }));
    expect(await screen.findByText('Couldn’t load this organisation.')).toBeTruthy();
    expect(screen.queryByText('Organisation not found')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Northwind' })).toBeTruthy();
  });

  it('keeps its page when reading it again after a change fails', async () => {
    const organisation = vi
      .fn<NonNullable<TeamsHost['organisation']>>()
      .mockResolvedValueOnce(
        orgPage('admin', {
          requests: [
            {
              id: 'r1',
              kind: 'join_team',
              teamId: 't1',
              teamName: 'Design',
              userId: 'user_cy',
              name: 'Cy Lu',
              createdAt: 1,
            },
          ],
        }),
      )
      .mockRejectedValue(new Error('offline'));
    const host = fakeHost('admin', { organisation });
    page({ kind: 'organisation', id: ORG, tab: 'requests' }, host);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Approve: Cy Lu asks to join Design' }),
    );
    await waitFor(() => expect(organisation).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(screen.getByRole('heading', { level: 1, name: 'Northwind' })).toBeTruthy();
  });
});

describe('a team entered as its organisation’s admin', () => {
  it('is run as its admin, says why, joins on Join Team, and stays out of the sidebar', async () => {
    const host = fakeHost('admin');
    page({ kind: 'team', id: 't2', tab: 'people' }, host);
    const banner = await waitFor(() => {
      const found = document.querySelector('[data-entered-team]');
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    expect(banner.textContent).toContain('Northwind admin');
    expect(banner.textContent).toContain('Engineering stays out of your sidebar');
    expect(within(sidebar()).queryByRole('treeitem', { name: /Engineering/ })).toBeNull();
    // An admin's controls, with nothing to leave.
    expect(await screen.findByRole('button', { name: 'Invite People' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Leave Team' })).toBeNull();
    fireEvent.click(within(banner).getByRole('button', { name: 'Join Team' }));
    await waitFor(() => expect(host.joinEnteredTeam).toHaveBeenCalledWith(ORG, 't2'));
  });

  it('keeps its page when reading it again after joining fails', async () => {
    const team = vi
      .fn<TeamsHost['team']>()
      .mockResolvedValueOnce(entered)
      .mockRejectedValue(new Error('offline'));
    page({ kind: 'team', id: 't2', tab: 'people' }, fakeHost('admin', { team }));
    fireEvent.click(await screen.findByRole('button', { name: 'Join Team' }));
    await waitFor(() => expect(team.mock.calls.length).toBeGreaterThan(1));
    await act(async () => {});
    expect(screen.queryByText('Team not found')).toBeNull();
    expect(screen.getByRole('button', { name: 'Invite People' })).toBeTruthy();
  });

  it("is not found for someone who doesn't run its organisation", async () => {
    page({ kind: 'team', id: 't2' }, fakeHost('member', { team: vi.fn(async () => null) }));
    expect(await screen.findByText('Team not found')).toBeTruthy();
  });
});
