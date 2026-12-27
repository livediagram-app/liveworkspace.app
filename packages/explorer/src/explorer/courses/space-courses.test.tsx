// A space's Courses tab (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Courses tab"): shown on a team's
// page while its knowledgebases have a course, its badge counting the reader's courses still to do; the list grouped
// To Do, Passed and Not Assigned to You; the open course with its link into the knowledgebase; an admin's progress and
// Results; who a people course is for; and a read that failed, with Try Again. An organisation's page lists its own.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { IndexError, type SpaceCourse } from '@liveworkspace/index-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrganisationPage, TeamDetails, TeamsHost } from '../../data/teams';
import { comeBackToPage, leaveReturnClock } from '../../data/return-to-tab-testing';
import { createFakeIndex, type FakeIndex } from '../../test/fakeClient';
import type { LinkProps, WorkspaceTelemetry } from '../../types';
import type { ExplorerView } from '../../views';
import { Explorer } from '../Explorer';

const DAY = 86_400_000;
const KB = { id: 'kb1', title: 'Handbook', app: 'liveknowledge' } as const;

const course = (patch: Partial<SpaceCourse> & { course: string; title: string }): SpaceCourse => ({
  item: KB,
  steps: 4,
  audience: 'everyone',
  ...patch,
});

// To Do: Onboarding (not started) and Security (a people course, 2 of 5 done). Passed: Expenses. Not Assigned to You:
// Leading, an admin's view of a people course that names three others.
const COURSES: SpaceCourse[] = [
  course({
    course: 'c1',
    title: 'Onboarding',
    description: 'Your first week, page by page.',
    mine: { done: 0, total: 4 },
    counts: { assigned: 4, passed: 2, inProgress: 1, overdue: 0, notStarted: 1 },
  }),
  course({
    course: 'c2',
    title: 'Security',
    steps: 5,
    audience: 'people',
    dueAt: Date.now() + 3 * DAY,
    mine: { done: 2, total: 5, startedAt: Date.now() - DAY },
  }),
  course({
    course: 'c3',
    title: 'Expenses',
    mine: { done: 4, total: 4, startedAt: Date.now() - 2 * DAY, passedAt: Date.now() - DAY },
  }),
  course({
    course: 'c4',
    title: 'Leading',
    audience: 'people',
    people: 3,
    counts: { assigned: 3, passed: 0, inProgress: 0, overdue: 0, notStarted: 3 },
  }),
];

const details: TeamDetails = {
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
  ],
  inviteLink: null,
};

function fakeHost(over: Partial<TeamsHost> = {}): TeamsHost {
  return {
    myTeams: vi.fn(async () => ({
      teams: [{ id: 't1', name: 'Design', memberCount: 1 }],
      invitations: [],
    })),
    team: vi.fn(async () => details),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    invite: vi.fn(),
    resendInvite: vi.fn(),
    setRole: vi.fn(),
    removeMember: vi.fn(),
    resetInviteLink: vi.fn(),
    clearInviteLink: vi.fn(),
    answer: vi.fn(),
    onTeamsChanged: vi.fn(),
    ...over,
  };
}

// The host's link, kept from navigating jsdom.
function Link({ href, className, children, onClick }: LinkProps) {
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        onClick?.(e);
        e.preventDefault();
      }}
    >
      {children}
    </a>
  );
}

function page(
  view: ExplorerView,
  options: { courses?: SpaceCourse[]; index?: FakeIndex; host?: TeamsHost } = {},
) {
  const index = options.index ?? createFakeIndex({ courses: options.courses ?? COURSES });
  const onWorkspace = vi.fn<WorkspaceTelemetry>();
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/p/${i.id}`}
      Link={Link}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[{ id: 't1', name: 'Design' }]}
      teamsHost={options.host ?? fakeHost()}
      onWorkspace={onWorkspace}
    />,
  );
  return { index, onWorkspace, onNavigate };
}

const tabIds = () => screen.getAllByRole('tab').map((t) => t.getAttribute('data-space-tab'));
const spaceCourseCalls = (index: FakeIndex) =>
  index.calls.filter((c) => c.method === 'spaceCourses');
const list = () => screen.getByRole('navigation', { name: 'Courses' });
const group = (name: string) =>
  within(list())
    .getByRole('heading', { name: new RegExp(`^${name}`) })
    .closest('section') as HTMLElement;
const pane = () => screen.getByRole('article');
const fact = (name: string) => within(pane()).getByText(name).nextElementSibling?.textContent;

// jsdom draws no layout: the tab's pane watches its width all the same.
class FakeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', FakeObserver);
});
afterEach(() => vi.unstubAllGlobals());

describe('a team’s Courses tab', () => {
  it('is hidden while the team has no course', async () => {
    const { index } = page({ kind: 'team', id: 't1' }, { courses: [] });
    await screen.findByRole('region', { name: 'Recently Changed' });
    await waitFor(() => expect(spaceCourseCalls(index)).toHaveLength(1));
    expect(spaceCourseCalls(index)[0]!.args).toEqual([{ team: 't1' }]);
    await waitFor(() => expect(screen.getAllByRole('tab').length).toBeGreaterThan(0));
    expect(tabIds()).not.toContain('courses');
  });

  it('shows after Files with a badge counting the reader’s courses still to do', async () => {
    page({ kind: 'team', id: 't1' });
    const tab = await screen.findByRole('tab', { name: /Courses/ });
    expect(tabIds().slice(0, 3)).toEqual(['files', 'dashboard', 'courses']);
    // Onboarding and Security; Expenses is passed and Leading is not theirs.
    expect(tab.textContent).toBe('Courses2');
  });

  it('wears no badge when nothing is left to do', async () => {
    page({ kind: 'team', id: 't1' }, { courses: [COURSES[2]!, COURSES[3]!] });
    const tab = await screen.findByRole('tab', { name: /Courses/ });
    expect(tab.textContent).toBe('Courses');
  });

  it('opens at its address and moves there from its tab', async () => {
    const { onNavigate } = page({ kind: 'team', id: 't1' });
    fireEvent.click(await screen.findByRole('tab', { name: /Courses/ }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'courses' },
      '/explorer/team?id=t1&tab=courses',
    );
  });

  it('groups the list into To Do, Passed and Not Assigned to You', async () => {
    page({ kind: 'team', id: 't1', tab: 'courses' });
    await screen.findByRole('navigation', { name: 'Courses' });
    const titles = (name: string) =>
      within(group(name))
        .getAllByRole('button')
        .map((b) => b.querySelector('span.font-semibold')?.textContent);
    expect(titles('To Do')).toEqual(['Onboarding', 'Security']);
    expect(titles('Passed')).toEqual(['Expenses']);
    expect(titles('Not Assigned to You')).toEqual(['Leading']);
    expect(screen.getByRole('tab', { name: /Courses/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('opens the first course beside the list, its Start link into the knowledgebase', async () => {
    const { onWorkspace } = page({ kind: 'team', id: 't1', tab: 'courses' });
    await screen.findByRole('navigation', { name: 'Courses' });
    expect(within(pane()).getByRole('heading', { name: 'Onboarding' })).toBeTruthy();
    expect(within(pane()).getByText('Your first week, page by page.')).toBeTruthy();
    expect(fact('Knowledgebase')).toBe('Handbook');
    expect(fact('Pages')).toBe('4');
    expect(fact('Due')).toBe('No due date');
    expect(fact('For')).toBe('Everyone in the Team');
    const start = within(pane()).getByRole('link', { name: /Start/ });
    expect(start.getAttribute('href')).toBe('/p/kb1?view=courses&course=c1');
    fireEvent.click(start);
    expect(onWorkspace).toHaveBeenCalledWith('Courses.Opened');
  });

  it('opens a picked course: Continue once a page is done, Look Back once passed', async () => {
    page({ kind: 'team', id: 't1', tab: 'courses' });
    await screen.findByRole('navigation', { name: 'Courses' });
    fireEvent.click(within(group('To Do')).getByRole('button', { name: /Security/ }));
    expect(within(pane()).getByRole('heading', { name: 'Security' })).toBeTruthy();
    expect(
      within(pane())
        .getByRole('link', { name: /Continue/ })
        .getAttribute('href'),
    ).toBe('/p/kb1?view=courses&course=c2');
    expect(within(pane()).getByRole('list', { name: '2 of 5 pages done' })).toBeTruthy();
    expect(within(pane()).getByText('In Progress · 2 of 5')).toBeTruthy();
    fireEvent.click(within(group('Passed')).getByRole('button', { name: /Expenses/ }));
    expect(
      within(pane())
        .getByRole('link', { name: /Look Back/ })
        .getAttribute('href'),
    ).toBe('/p/kb1?view=courses&course=c3');
  });

  it('goes back to the list when the picked course closes, never to another in its place', async () => {
    const courses = [...COURSES];
    page({ kind: 'team', id: 't1', tab: 'courses' }, { index: createFakeIndex({ courses }) });
    await screen.findByRole('navigation', { name: 'Courses' });
    fireEvent.click(within(group('To Do')).getByRole('button', { name: /Security/ }));
    // A narrow pane shows the picked course alone, its list hidden.
    expect(list().className).toContain('max-sm:hidden');
    courses.splice(1, 1);
    act(() => comeBackToPage());
    await waitFor(() => expect(screen.queryByRole('button', { name: /Security/ })).toBeNull());
    expect(list().className).not.toContain('max-sm:hidden');
    leaveReturnClock();
  });

  it('shows an admin the team’s progress with a Results link', async () => {
    const { onWorkspace } = page({ kind: 'team', id: 't1', tab: 'courses' });
    await screen.findByRole('navigation', { name: 'Courses' });
    const progress = within(pane()).getByRole('region', { name: 'This Team’s progress' });
    expect(within(progress).getByRole('img').getAttribute('aria-label')).toBe(
      '50% passed: 2 passed, 1 in progress, 0 overdue, 1 not started, of 4',
    );
    const results = within(progress).getByRole('link', { name: /Results/ });
    expect(results.getAttribute('href')).toBe('/p/kb1?view=courses&course=c1&panel=results');
    fireEvent.click(results);
    expect(onWorkspace).toHaveBeenCalledWith('Courses.Results');
    // A course not theirs: Open, how many it names, and its progress.
    fireEvent.click(within(group('Not Assigned to You')).getByRole('button', { name: /Leading/ }));
    expect(within(pane()).getByRole('link', { name: /Open/ })).toBeTruthy();
    expect(fact('For')).toBe('3 people');
    expect(within(pane()).getByRole('region', { name: 'This Team’s progress' })).toBeTruthy();
  });

  it('tells a member a people course is for chosen people, with no progress of the team', async () => {
    page({ kind: 'team', id: 't1', tab: 'courses' }, { courses: [COURSES[1]!] });
    await screen.findByRole('navigation', { name: 'Courses' });
    expect(fact('For')).toBe('Chosen People');
    expect(within(pane()).queryByRole('region', { name: /progress/ })).toBeNull();
    expect(within(pane()).queryByRole('link', { name: /Results/ })).toBeNull();
  });

  it('says the courses did not load, and reads again on Try Again', async () => {
    const index = createFakeIndex({ courses: COURSES });
    index.fail.set('spaceCourses', new IndexError(500, 'unknown'));
    const { onWorkspace } = page({ kind: 'team', id: 't1', tab: 'courses' }, { index });
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByRole('heading', { name: 'Courses Didn’t Load' })).toBeTruthy();
    expect(onWorkspace).toHaveBeenCalledWith('Courses.Unread');
    const before = spaceCourseCalls(index).length;
    index.fail.delete('spaceCourses');
    fireEvent.click(within(alert).getByRole('button', { name: 'Try Again' }));
    expect(onWorkspace).toHaveBeenCalledWith('Courses.Retry');
    expect(await screen.findByRole('navigation', { name: 'Courses' })).toBeTruthy();
    expect(spaceCourseCalls(index).length).toBe(before + 1);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('an organisation’s Courses tab', () => {
  const ORG = 'org_north';
  const orgPage: OrganisationPage = {
    organisation: { id: ORG, name: 'Northwind', myRole: 'admin', people: 4 },
    teams: [
      {
        id: 't1',
        name: 'Design',
        memberCount: 2,
        admins: ['Sam Doe'],
        myRole: 'admin',
        requested: false,
      },
    ],
    people: [],
    requests: [],
  };
  const host = () =>
    fakeHost({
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
        organisations: [{ id: ORG, name: 'Northwind', role: 'admin' as const }],
      })),
      organisation: vi.fn(async () => orgPage),
      setOrganisationAdmin: vi.fn(),
      requestForOrganisation: vi.fn(),
      answerOrganisationRequest: vi.fn(),
      joinEnteredTeam: vi.fn(),
    });
  const ORG_COURSE = course({
    course: 'o1',
    title: 'Code of Conduct',
    audience: 'organisation',
    mine: { done: 0, total: 4 },
    counts: { assigned: 4, passed: 1, inProgress: 0, overdue: 0, notStarted: 3 },
    teams: [
      {
        id: 't1',
        name: 'Design',
        assigned: 2,
        passed: 1,
        inProgress: 0,
        overdue: 0,
        notStarted: 1,
      },
      { id: 't2', name: 'Sales', assigned: 2, passed: 0, inProgress: 0, overdue: 0, notStarted: 2 },
    ],
  });

  it('reads the organisation’s courses and shows each team’s progress, with no Start', async () => {
    const { index } = page(
      { kind: 'organisation', id: ORG, tab: 'courses' },
      {
        courses: [ORG_COURSE],
        host: host(),
      },
    );
    await screen.findByRole('navigation', { name: 'Courses' });
    expect(spaceCourseCalls(index)[0]!.args).toEqual([{ organisation: ORG }]);
    expect(group('Asked of the Organisation')).toBeTruthy();
    expect(fact('For')).toBe('The Whole Organisation');
    expect(within(pane()).queryByRole('link', { name: /Start/ })).toBeNull();
    expect(
      within(pane()).getByRole('region', { name: 'The Organisation’s progress' }),
    ).toBeTruthy();
    const byTeam = within(pane()).getByRole('region', { name: 'By team' });
    // The team furthest behind first.
    expect(
      within(byTeam)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([expect.stringContaining('Sales'), expect.stringContaining('Design')]);
    expect(screen.getByRole('tab', { name: /Courses/ }).textContent).toBe('Courses1');
  });

  it('has no Courses tab while none is asked of the organisation', async () => {
    const { index } = page({ kind: 'organisation', id: ORG }, { courses: [], host: host() });
    await waitFor(() => expect(spaceCourseCalls(index)).toHaveLength(1));
    await screen.findByRole('tab', { name: /Teams/ });
    expect(screen.queryByRole('tab', { name: /Courses/ })).toBeNull();
  });
});
