import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MyTeams, TeamDetails, TeamsHost } from '../data/teams';
import { teamChanges } from '../data/teamChanges';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from '../explorer/Explorer';
import { matchOf } from './organisation-name';
import { noticeWords, requestWords } from '../organisations/OrganisationInbox';
import { organisationInboxCount } from '../organisations/inbox-count';
import {
  askChangeOrganisation,
  askTeamPage,
  clearTeamPageAsk,
  teamPageAsked,
} from './change-organisation-ask';

/** New Team's Organisation Name field, after turning Add to Organisation on. */
function organisationField(form: HTMLElement) {
  const toggle = within(form).getByRole('switch', { name: 'Add to Organisation' });
  if (toggle.getAttribute('aria-checked') !== 'true') fireEvent.click(toggle);
  return within(form).getByLabelText('Organisation Name');
}

// Unique organisation names in the Explorer (liveworkspace/docs/specs/003-accounts/organisations.md "Organisation
// names are unique", "Changing a team's organisation", "Telling people"): New Team's Organisation field, a team's
// Change Organisation, its request waiting, and the Inbox's Organisations.

const JET = { id: 'org_jet', name: 'Just Eat Takeaway' };
const MINE = { id: 'org_mine', name: 'Northwind' };

const details = (over: Partial<TeamDetails['team']> = {}): TeamDetails => ({
  team: {
    id: 't1',
    name: 'Design',
    organisation: 'Northwind',
    organisationId: MINE.id,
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
  ],
  inviteLink: null,
});

const search = vi.fn<NonNullable<TeamsHost['searchOrganisations']>>(async (q) => {
  const key = q.trim().toLowerCase();
  const all = [JET, MINE, { id: 'org_te', name: 'Takeaway Express' }];
  return {
    exact: all.find((o) => o.name.toLowerCase() === key) ?? null,
    matches:
      key.length >= 3
        ? all.filter((o) =>
            o.name
              .toLowerCase()
              .split(' ')
              .some((w) => w.startsWith(key)),
          )
        : [],
  };
});

function fakeHost(team: TeamDetails | null = details(), over: Partial<TeamsHost> = {}) {
  const mine: MyTeams = {
    teams: team
      ? [
          {
            id: team.team.id,
            name: team.team.name,
            memberCount: 1,
            organisationId: team.team.organisationId,
            role: 'admin',
          },
        ]
      : [],
    invitations: [],
    organisations: [{ ...MINE, role: 'admin' }],
    organisationInbox: { requests: [], notices: [] },
  };
  const host: TeamsHost = {
    myTeams: vi.fn(async () => mine),
    team: vi.fn(async () => team),
    create: vi.fn(async ({ name }) => ({ ok: true as const, value: { id: 't-new', name } })),
    update: vi.fn(),
    remove: vi.fn(),
    invite: vi.fn(),
    resendInvite: vi.fn(),
    setRole: vi.fn(),
    removeMember: vi.fn(),
    resetInviteLink: vi.fn(),
    clearInviteLink: vi.fn(),
    answer: vi.fn(),
    searchOrganisations: search,
    changeOrganisation: vi.fn(async (_team, to) => ({
      ok: true as const,
      value: { moved: 'name' in to, requestId: 'name' in to ? null : 'r1' },
    })),
    answerOrganisationRequest: vi.fn(async () => ({ ok: true as const, value: null })),
    dismissOrganisationNotice: vi.fn(async () => ({ ok: true as const, value: null })),
    onTeamsChanged: vi.fn(),
    ...over,
  };
  return host;
}

function page(view: ExplorerView, host: TeamsHost | null) {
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

beforeEach(() => {
  localStorage.clear();
  search.mockClear();
});
afterEach(() => {
  teamChanges.reset();
  clearTeamPageAsk('t1');
});

describe('matchOf', () => {
  it('tells a free name, another’s and one the person runs apart', () => {
    expect(matchOf(null, [])).toEqual({ state: 'free' });
    expect(matchOf(JET, [MINE])).toEqual({ state: 'taken', organisation: JET });
    expect(matchOf(MINE, [MINE])).toEqual({ state: 'runs', organisation: MINE });
  });
});

describe('New Team’s Organisation field', () => {
  async function openNewTeam(host: TeamsHost) {
    page({ kind: 'all' }, host);
    fireEvent.click(await screen.findByRole('button', { name: 'New Team' }));
    const form = await screen.findByRole('dialog', { name: 'New Team' });
    fireEvent.change(within(form).getByLabelText('Team Name'), { target: { value: 'Riders' } });
    return form;
  }

  it('offers only Ask to Join for a name that is taken, and makes the team asking to join', async () => {
    const host = fakeHost();
    const form = await openNewTeam(host);
    fireEvent.change(organisationField(form), {
      target: { value: '  just eat takeaway ' },
    });
    expect(
      await within(form).findByText(
        /An organisation with this name already exists\. Ask its admins to add this team\./,
      ),
    ).toBeTruthy();
    expect(within(form).queryByRole('button', { name: 'Create Team' })).toBeNull();
    expect(
      within(form).queryByText('A new organisation, run by you, with this team in it.'),
    ).toBeNull();
    fireEvent.click(within(form).getByRole('button', { name: 'Create and Ask to Join' }));
    await waitFor(() =>
      expect(host.create).toHaveBeenCalledWith({ name: 'Riders', joinOrganisationId: JET.id }),
    );
    expect(
      await screen.findByText(/It joins Just Eat Takeaway once one of its admins approves\./),
    ).toBeTruthy();
  });

  it('makes the team in an organisation the person runs', async () => {
    const host = fakeHost();
    const form = await openNewTeam(host);
    fireEvent.change(organisationField(form), {
      target: { value: 'northwind' },
    });
    expect(
      await within(form).findByText('You run Northwind, so the team is made in it.'),
    ).toBeTruthy();
    // No new organisation is made, so the switch's line no longer says one is.
    expect(
      within(form).queryByText('A new organisation, run by you, with this team in it.'),
    ).toBeNull();
    expect(within(form).getByText('This team, in the organisation named below.')).toBeTruthy();
    fireEvent.click(within(form).getByRole('button', { name: 'Create Team' }));
    await waitFor(() =>
      expect(host.create).toHaveBeenCalledWith({ name: 'Riders', organisationId: MINE.id }),
    );
  });

  it('takes a refusal naming a taken organisation, and asks to join it next', async () => {
    const host = fakeHost(details(), {
      searchOrganisations: vi.fn(async () => ({ exact: null, matches: [] })),
      create: vi
        .fn<TeamsHost['create']>()
        .mockResolvedValueOnce({
          ok: false,
          error: 'organisation_name_taken',
          organisation: JET,
        })
        .mockResolvedValue({ ok: true, value: { id: 't-new', name: 'Riders' } }),
    });
    const form = await openNewTeam(host);
    fireEvent.change(organisationField(form), { target: { value: 'JET' } });
    await waitFor(() => expect(host.searchOrganisations).toHaveBeenCalled());
    fireEvent.click(await within(form).findByRole('button', { name: 'Create Team' }));
    fireEvent.click(await within(form).findByRole('button', { name: 'Create and Ask to Join' }));
    await waitFor(() =>
      expect(host.create).toHaveBeenLastCalledWith({ name: 'Riders', joinOrganisationId: JET.id }),
    );
  });
});

describe('a team’s organisation', () => {
  // Change Organisation's dialog is a lazy chunk (useTeamActions): fetched cold by the first test that opens it, it took
  // longer than the one second a find waits on a busy runner. Fetched here once, opening it only resolves.
  beforeAll(async () => {
    await import('../organisations/ChangeOrganisationDialog');
  });

  it('shows a request waiting on the team’s page', async () => {
    page(
      { kind: 'team', id: 't1' },
      fakeHost(
        details({
          organisation: null,
          organisationId: null,
          pendingOrganisation: {
            requestId: 'r1',
            organisationId: JET.id,
            name: JET.name,
            createdAt: 1,
          },
        }),
      ),
    );
    expect(await screen.findByText('Just Eat Takeaway')).toBeTruthy();
    expect(document.querySelector('[data-team-pending-organisation]')?.textContent).toBe(
      'Waiting for Just Eat Takeaway to approve',
    );
  });

  it('opens Change Organisation asked for by the Inbox, even when the team’s page mounts twice', async () => {
    askChangeOrganisation('t1');
    page({ kind: 'team', id: 't1' }, fakeHost(details({})));
    expect(await screen.findByRole('dialog', { name: 'Change Organisation' })).toBeTruthy();
    // The page mounts again as it opens (seen in the browser): the ask still stands until the dialog closes.
    cleanup();
    page({ kind: 'team', id: 't1' }, fakeHost(details({})));
    const dialog = await screen.findByRole('dialog', { name: 'Change Organisation' });
    // Once it has settled (the keyboard in it), so Cancel reaches the dialog on show.
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Change Organisation' })).toBeNull(),
    );
    cleanup();
    page({ kind: 'team', id: 't1' }, fakeHost(details({})));
    expect(await screen.findByRole('button', { name: 'Design options' })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Change Organisation' })).toBeNull();
  });

  it('opens Change Organisation asked for by the Inbox while the team’s page is already open', async () => {
    page({ kind: 'team', id: 't1' }, fakeHost(details({})));
    expect(await screen.findByRole('button', { name: 'Design options' })).toBeTruthy();
    act(() => askChangeOrganisation('t1'));
    expect(await screen.findByRole('dialog', { name: 'Change Organisation' })).toBeTruthy();
  });

  async function openChange(host: TeamsHost) {
    page({ kind: 'team', id: 't1' }, host);
    fireEvent.click(await screen.findByRole('button', { name: 'Design options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Change Organisation' }));
    return screen.findByRole('dialog', { name: 'Change Organisation' });
  }

  it('makes a new organisation with a free name', async () => {
    const host = fakeHost();
    const dialog = await openChange(host);
    expect(within(dialog).getByText('Design is in Northwind.')).toBeTruthy();
    fireEvent.change(await within(dialog).findByLabelText('Organisation name'), {
      target: { value: 'Riders Co' },
    });
    expect(
      await within(dialog).findByText('A new organisation, run by you. Design moves into it now.'),
    ).toBeTruthy();
    // Checked first: the button waits for the answer.
    const create = within(dialog).getByRole('button', { name: 'Create Organisation' });
    await waitFor(() => expect(create).toHaveProperty('disabled', false));
    fireEvent.click(create);
    await waitFor(() =>
      expect(host.changeOrganisation).toHaveBeenCalledWith('t1', { name: 'Riders Co' }),
    );
    expect(await screen.findByText('Design is in Riders Co now.')).toBeTruthy();
  });

  it('offers only Ask to Join for a taken name', async () => {
    const host = fakeHost();
    const dialog = await openChange(host);
    fireEvent.change(await within(dialog).findByLabelText('Organisation name'), {
      target: { value: 'Just Eat Takeaway' },
    });
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Ask to Join' }));
    await waitFor(() =>
      expect(host.changeOrganisation).toHaveBeenCalledWith('t1', { organisationId: JET.id }),
    );
    expect(
      await screen.findByText(
        'Asked Just Eat Takeaway’s admins to add Design. It stays where it is until one approves.',
      ),
    ).toBeTruthy();
  });

  it('finds an existing one by name, from 3 letters, names only', async () => {
    const host = fakeHost();
    const dialog = await openChange(host);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Join an Existing One' }));
    const field = await within(dialog).findByLabelText('Find an organisation');
    fireEvent.change(field, { target: { value: 'ta' } });
    expect(within(dialog).getByText('Type at least 3 letters. Only names are shown.')).toBeTruthy();
    fireEvent.change(field, { target: { value: 'take' } });
    const results = await within(dialog).findByRole('radiogroup', { name: 'Organisations' });
    expect(
      within(results)
        .getAllByRole('radio')
        .map((r) => r.textContent),
    ).toEqual(['Just Eat Takeaway', 'Takeaway Express']);
    expect(within(dialog).getByRole('button', { name: 'Ask to Join' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.click(within(results).getByRole('radio', { name: 'Just Eat Takeaway' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ask to Join' }));
    await waitFor(() =>
      expect(host.changeOrganisation).toHaveBeenCalledWith('t1', { organisationId: JET.id }),
    );
  });

  it('is not offered to a team’s member', async () => {
    page({ kind: 'team', id: 't1' }, fakeHost(details({ myRole: 'member' })));
    const options = await screen.findByRole('button', { name: 'Design options' });
    fireEvent.click(options);
    await screen.findByRole('menu');
    expect(screen.queryByRole('menuitem', { name: 'Change Organisation' })).toBeNull();
  });
});

// The sidebar's team menu (one-explorer.md "Row menus"): each team action opens the team's page with its dialog open,
// whether that page is open already or not (Work Tracker 1783: opening a page that is open doesn't mount it again).
describe('the sidebar’s team menu', () => {
  const actions = [
    ['Edit Team', 'Edit Team'],
    ['Invite Link', /Invite by Link/],
    ['Change Organisation', 'Change Organisation'],
    ['Leave Team', 'Leave Team?'],
    ['Delete Team', 'Delete Team?'],
  ] as const;

  async function choose(action: string) {
    // The row is drawn again as the person's teams load: open its menu once it has settled.
    await screen.findByRole('treeitem', { name: /Design/ });
    await waitFor(() => {
      const trigger = screen.getByRole('button', { name: 'Menu for Design' });
      if (trigger.getAttribute('aria-expanded') !== 'true') fireEvent.click(trigger);
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
    });
    const menu = await screen.findByRole('menu', { name: 'Actions for Design' });
    fireEvent.click(await within(menu).findByRole('menuitem', { name: action }));
  }

  // Escape once the dialog has taken the keyboard (it closes the dialog on top, read as it settles).
  async function escape(dialog: string | RegExp) {
    const open = await screen.findByRole('dialog', { name: dialog });
    await waitFor(() => expect(open.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(open, { key: 'Escape' });
  }

  it.each(actions)('opens %s with the team’s page already open', async (action, dialog) => {
    const onNavigate = page({ kind: 'team', id: 't1' }, fakeHost());
    expect(await screen.findByRole('button', { name: 'Design options' })).toBeTruthy();
    await choose(action);
    // Already on the team's page: it stays on the tab it is on.
    expect(onNavigate).not.toHaveBeenCalled();
    // Taken once its dialog closes: the page opening again opens nothing.
    await escape(dialog);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: dialog })).toBeNull());
    expect(teamPageAsked('t1')).toBeNull();
    cleanup();
    page({ kind: 'team', id: 't1' }, fakeHost());
    expect(await screen.findByRole('button', { name: 'Design options' })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: dialog })).toBeNull();
  });

  it.each(actions)('opens %s from another page, with the team’s page', async (action, dialog) => {
    const onNavigate = page({ kind: 'all' }, fakeHost());
    await choose(action);
    expect(onNavigate).toHaveBeenCalledWith(
      { kind: 'team', id: 't1', tab: 'files' },
      '/explorer/team?id=t1&tab=files',
    );
    cleanup();
    page({ kind: 'team', id: 't1' }, fakeHost());
    await escape(dialog);
    await waitFor(() => expect(teamPageAsked('t1')).toBeNull());
  });

  it('opens nothing for an ask the person may not act on, and drops it', async () => {
    page({ kind: 'team', id: 't1' }, fakeHost(details({ myRole: 'member' })));
    expect(await screen.findByRole('button', { name: 'Design options' })).toBeTruthy();
    act(() => askTeamPage('t1', 'delete'));
    await waitFor(() => expect(teamPageAsked('t1')).toBeNull());
    expect(screen.queryByRole('dialog', { name: 'Delete Team?' })).toBeNull();
  });
  it('opens no Leave Team for the last admin of a team with others in it, and drops the ask', async () => {
    const team = details();
    team.members.push({
      id: 'm2',
      userId: 'user_two',
      email: 'two@x.test',
      name: 'Jo Roe',
      role: 'member',
      status: 'joined',
    });
    page({ kind: 'team', id: 't1' }, fakeHost(team));
    expect(await screen.findByRole('button', { name: 'Design options' })).toBeTruthy();
    act(() => askTeamPage('t1', 'leave'));
    await waitFor(() => expect(teamPageAsked('t1')).toBeNull());
    expect(screen.queryByRole('dialog', { name: 'Leave Team?' })).toBeNull();
  });
});

describe('the Inbox’s Organisations', () => {
  function withInbox(): TeamsHost {
    const host = fakeHost();
    host.myTeams = vi.fn(async (): Promise<MyTeams> => ({
      teams: [{ id: 't1', name: 'Design', memberCount: 1, organisationId: MINE.id, role: 'admin' }],
      invitations: [],
      organisations: [{ ...MINE, role: 'admin' }],
      organisationInbox: {
        requests: [
          {
            id: 'req1',
            organisationId: MINE.id,
            organisationName: MINE.name,
            kind: 'add_team',
            teamId: 't9',
            teamName: 'Riders',
            userId: 'user_cy',
            name: 'Cy',
            createdAt: Date.now() - 60_000,
          },
        ],
        notices: [
          {
            id: 'n1',
            kind: 'request_declined',
            organisationId: JET.id,
            organisationName: JET.name,
            teamId: 't1',
            teamName: 'Design',
            previousName: null,
            createdAt: Date.now() - 60_000,
          },
        ],
      },
    }));
    return host;
  }

  it('lets an admin approve or decline a team asking in', async () => {
    const host = withInbox();
    page({ kind: 'inbox' }, host);
    const section = await screen.findByRole('region', { name: 'Organisations' });
    expect(section.textContent).toContain('Cy asks to add Riders to Northwind');
    // The sidebar's Inbox count adds them.
    await waitFor(() =>
      expect(screen.getByRole('treeitem', { name: /^Inbox/ }).textContent).toContain('2'),
    );
    fireEvent.click(
      within(section).getByRole('button', { name: 'Approve: Cy asks to add Riders to Northwind' }),
    );
    await waitFor(() =>
      expect(host.answerOrganisationRequest).toHaveBeenCalledWith(MINE.id, 'req1', true),
    );
    expect(await screen.findByText('Riders is in Northwind now.')).toBeTruthy();
  });

  it('tells its creator of a decline, with Change Organisation and Dismiss', async () => {
    const host = withInbox();
    const onNavigate = page({ kind: 'inbox' }, host);
    const section = await screen.findByRole('region', { name: 'Organisations' });
    expect(section.textContent).toContain('Just Eat Takeaway declined the request to add Design.');
    fireEvent.click(within(section).getByRole('button', { name: 'Change Organisation' }));
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'team', id: 't1' }, expect.any(String)),
    );
    expect(host.dismissOrganisationNotice).toHaveBeenCalledWith('n1');
  });
});

describe('the Organisations rows’ words', () => {
  const notice = {
    id: 'n',
    organisationId: 'o',
    organisationName: 'Acme',
    teamId: 't',
    teamName: 'Ops',
    previousName: 'acme',
    createdAt: 0,
  };
  it('says each notice plainly', () => {
    expect(noticeWords({ ...notice, kind: 'request_approved' })).toBe(
      'Ops is in Acme now: its admins approved your request.',
    );
    expect(noticeWords({ ...notice, kind: 'team_moved_out' })).toBe('Ops moved out of Acme.');
    expect(noticeWords({ ...notice, kind: 'renamed_duplicate' })).toBe(
      'acme is now Acme: another organisation already had that name.',
    );
    expect(noticeWords({ ...notice, kind: 'request_declined', teamName: null })).toMatch(
      /^Acme declined the request to add your team\./,
    );
  });
  it('says who asks for what', () => {
    const request = {
      id: 'r',
      organisationId: 'o',
      organisationName: 'Acme',
      teamId: 't',
      teamName: 'Ops',
      userId: 'u',
      name: null,
      createdAt: 0,
    };
    expect(requestWords({ ...request, kind: 'join_team' })).toEqual({
      who: 'Someone',
      what: 'asks to join',
      team: 'Ops',
      to: 'Acme',
    });
    expect(requestWords({ ...request, kind: 'add_team' }).what).toBe('asks to add');
  });
  it('counts what waits, nothing before the list is read', () => {
    expect(organisationInboxCount(null)).toBe(0);
    expect(
      organisationInboxCount({
        teams: [],
        invitations: [],
        organisationInbox: { requests: [], notices: [{ ...notice, kind: 'team_moved_out' }] },
      }),
    ).toBe(1);
  });
});

describe('declining in the Inbox', () => {
  it('says the person asking is told, and a refusal in words', async () => {
    const host = fakeHost();
    const read = host.myTeams;
    host.myTeams = vi.fn(async (signal?: AbortSignal) => {
      const mine = await read(signal);
      return {
        ...mine,
        organisationInbox: {
          requests: [
            {
              id: 'req1',
              organisationId: MINE.id,
              organisationName: MINE.name,
              kind: 'join_team' as const,
              teamId: 't1',
              teamName: 'Design',
              userId: 'user_cy',
              name: 'Cy',
              createdAt: Date.now(),
            },
          ],
          notices: [],
        },
      };
    });
    host.answerOrganisationRequest = vi
      .fn<NonNullable<TeamsHost['answerOrganisationRequest']>>()
      .mockResolvedValueOnce({ ok: false, error: 'member_limit_reached' })
      .mockResolvedValue({ ok: true, value: null });
    page({ kind: 'inbox' }, host);
    const section = await screen.findByRole('region', { name: 'Organisations' });
    expect(section.textContent).toContain('Cy asks to join Design in Northwind');
    fireEvent.click(
      within(section).getByRole('button', { name: 'Decline: Cy asks to join Design in Northwind' }),
    );
    expect(await screen.findByText(/A team can have up to 200 members/)).toBeTruthy();
    fireEvent.click(
      within(section).getByRole('button', { name: 'Decline: Cy asks to join Design in Northwind' }),
    );
    expect(await screen.findByText('Declined. Cy will be told.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Organisations' })).toBeNull());
  });
});
