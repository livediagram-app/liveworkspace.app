// @vitest-environment jsdom
// Upgrade to Pro on a Free space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard",
// Work Tracker 1757): My Work on Free offers Upgrade to Pro, a Free team's admin Upgrade Team (or its organisation's
// Teams tab, when the organisation already pays), its member Ask an Admin; nothing on a paid space, with Pro off or
// while the plan loads.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import {
  GARDEN,
  ME,
  meResponse,
  serviceFetch,
  setProForTests,
  summary,
  team,
  type Service,
} from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro } from '@liveworkspace/subscription-ui/testing/who';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import type { ExplorerView } from '../../views';
import { Explorer } from '../Explorer';
import { dashProFeatures, dashProOffer } from './pro-offer';

proOnForTests();
afterEach(cleanup);

const TEAM_ID = GARDEN.slice(2);
const ORG = 'org_north';

function details(myRole: 'admin' | 'member'): TeamDetails {
  return {
    team: {
      id: TEAM_ID,
      name: 'Garden',
      organisation: 'Northwind',
      organisationId: ORG,
      myRole,
      myMemberId: 'm1',
    },
    members: [
      {
        id: 'm1',
        userId: 'user_ada',
        email: 'ada@x.test',
        name: 'Ada',
        role: myRole,
        status: 'joined',
      },
    ],
  };
}

function teamsHost(myRole: 'admin' | 'member', orgRole: 'admin' | 'member' = 'member'): TeamsHost {
  return {
    myTeams: vi.fn(async () => ({
      teams: [{ id: TEAM_ID, name: 'Garden', memberCount: 1, organisationId: ORG, role: myRole }],
      invitations: [],
      organisations: [{ id: ORG, name: 'Northwind', role: orgRole }],
    })),
    team: vi.fn(async () => details(myRole)),
  } as unknown as TeamsHost;
}

function open(
  view: ExplorerView,
  service: Service,
  host?: TeamsHost,
): { onNavigate: ReturnType<typeof vi.fn>; calls: ReturnType<typeof serviceFetch>['calls'] } {
  const { fetcher, calls } = serviceFetch(service);
  const onNavigate = vi.fn();
  render(
    withPro(
      <Explorer
        app="liveplanner"
        client={
          createFakeIndex({
            items: [makeItem(1, { teamId: view.kind === 'team' ? TEAM_ID : null })],
          }).client
        }
        view={view}
        onNavigate={onNavigate}
        itemHref={(item) => `/plan/${item.id}`}
        onCreate={() => {}}
        viewerId="user_ada"
        heroHidden
        {...(host ? { teamsHost: host, teams: [{ id: TEAM_ID, name: 'Garden' }] } : {})}
      />,
      fetcher,
    ),
  );
  return { onNavigate, calls };
}

const MY_WORK: ExplorerView = { kind: 'dashboard' };
const GARDEN_DASH: ExplorerView = { kind: 'team', id: TEAM_ID };
const card = () => document.querySelector<HTMLElement>('[data-space-dash-pro]');
// The Dashboard has drawn (its widgets: a team's has no stats row), so a card that isn't there won't come.
const dashDrawn = () =>
  waitFor(() => expect(document.querySelector('[data-space-widget="changed"]')).toBeTruthy());

function billing(tier: 'free' | 'team'): OrganisationBilling {
  return {
    owner: `o:${ORG}`,
    organisationId: ORG,
    name: 'Northwind',
    allTeams: false,
    tier,
    state: tier === 'team' ? 'active' : null,
    currency: 'GBP',
    unitAmount: 6,
    seats: 3,
    amount: 18,
    periodEnd: null,
    teams: [],
  };
}

describe('The Dashboard’s Upgrade to Pro', () => {
  it('offers My Work on Free Upgrade to Pro, with the limits Pro raises, opening the upgrade dialog', async () => {
    open(MY_WORK, { me: meResponse() });
    const section = await screen.findByRole('region', { name: 'Upgrade to Pro' });
    expect(section.getAttribute('data-space-dash-pro')).toBe('me');
    expect(within(section).getByText('You’re on the Free Plan')).toBeTruthy();
    expect(within(section).getByText('Pro raises your limits in every app.')).toBeTruthy();
    // The four biggest steps up, figures from the tiers' own table.
    expect(section.querySelector('[data-space-dash-pro-gain="storage"]')?.textContent).toContain(
      '25 GB of Storage',
    );
    expect(section.querySelector('[data-space-dash-pro-gain="history"]')?.textContent).toContain(
      'Unlimited Version History',
    );
    fireEvent.click(within(section).getByRole('button', { name: 'Upgrade to Pro' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('offers a Free team’s admin Upgrade Team, in Pro for Teams’ figures', async () => {
    open(
      GARDEN_DASH,
      { me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }) },
      teamsHost('admin'),
    );
    const section = await screen.findByRole('region', { name: 'Upgrade to Pro for Teams' });
    expect(section.getAttribute('data-space-dash-pro')).toBe('admin');
    expect(
      within(section).getByText('Pro for Teams raises the team’s limits in every app.'),
    ).toBeTruthy();
    expect(section.querySelector('[data-space-dash-pro-gain="storage"]')?.textContent).toContain(
      '25 GB of Storage Each',
    );
    fireEvent.click(within(section).getByRole('button', { name: 'Upgrade Team' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('shows a Free team’s member who isn’t its admin no advert (owner, 2026-12-12)', async () => {
    open(
      GARDEN_DASH,
      { me: meResponse({ teams: [team(GARDEN, 'Garden', 'member')] }) },
      teamsHost('member'),
    );
    await screen.findAllByRole('region');
    expect(screen.queryByRole('region', { name: 'Upgrade to Pro for Teams' })).toBeNull();
  });

  it('sends an admin who runs a paying organisation to its Billing, to include the team', async () => {
    const { onNavigate } = open(
      GARDEN_DASH,
      {
        me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }),
        organisations: { [ORG]: billing('team') },
      },
      teamsHost('admin', 'admin'),
    );
    const section = await screen.findByRole('region', { name: 'Upgrade to Pro for Teams' });
    expect(section.getAttribute('data-space-dash-pro')).toBe('organisation');
    expect(
      within(section).getByText(
        'Northwind pays for Pro for Teams. Include this team from its Teams tab.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(section).getByRole('link', { name: 'Open Teams' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'organisation', id: ORG },
      expect.any(String),
    );
  });

  it('keeps Upgrade Team for an organisation admin whose organisation doesn’t pay, or whose billing can’t be read', async () => {
    open(
      GARDEN_DASH,
      {
        me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }),
        organisations: { [ORG]: billing('free') },
      },
      teamsHost('admin', 'admin'),
    );
    const section = await screen.findByRole('region', { name: 'Upgrade to Pro for Teams' });
    expect(within(section).getByRole('button', { name: 'Upgrade Team' })).toBeTruthy();
    cleanup();
    open(
      GARDEN_DASH,
      { me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }) },
      teamsHost('admin', 'admin'),
    );
    const unread = await screen.findByRole('region', { name: 'Upgrade to Pro for Teams' });
    expect(unread.getAttribute('data-space-dash-pro')).toBe('admin');
  });

  it('shows nothing on Pro, on a team on Pro for Teams or paid by its organisation', async () => {
    open(MY_WORK, { me: meResponse({ personal: summary(ME, 'pro') }) });
    await dashDrawn();
    expect(card()).toBeNull();
    cleanup();
    open(
      GARDEN_DASH,
      { me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin', 'team')] }) },
      teamsHost('admin'),
    );
    await dashDrawn();
    expect(card()).toBeNull();
    cleanup();
    open(
      GARDEN_DASH,
      { me: meResponse({ teams: [team(GARDEN, 'Garden', 'member', 'team', { paidBy: ORG })] }) },
      teamsHost('member'),
    );
    await dashDrawn();
    expect(card()).toBeNull();
  });

  it('shows nothing with Pro off, while the plan can’t be read, or for a team the service doesn’t list', async () => {
    setProForTests(false);
    open(MY_WORK, { me: meResponse() });
    await dashDrawn();
    expect(card()).toBeNull();
    cleanup();
    setProForTests(true);
    open(MY_WORK, { down: true });
    await dashDrawn();
    expect(card()).toBeNull();
    cleanup();
    open(GARDEN_DASH, { me: meResponse({ teams: [] }) }, teamsHost('admin'));
    await dashDrawn();
    expect(card()).toBeNull();
  });

  it('has no Not Now: it stays while the space is on Free', async () => {
    open(MY_WORK, { me: meResponse() });
    const section = await screen.findByRole('region', { name: 'Upgrade to Pro' });
    expect(within(section).queryByRole('button', { name: /Not Now/ })).toBeNull();
  });
});

describe('pro-offer', () => {
  it('reads no offer before the plan is ready', () => {
    expect(dashProOffer({ status: 'off' }, null)).toBeNull();
    expect(dashProOffer({ status: 'loading' }, TEAM_ID)).toBeNull();
    expect(dashProOffer({ status: 'error' }, null)).toBeNull();
  });

  it('names the four biggest steps up from the tiers’ table', () => {
    expect(dashProFeatures('pro').map((f) => f.title)).toEqual([
      'Unlimited Version History',
      '10× the AI',
      '25 GB of Storage',
      'Publish to the Web',
    ]);
    expect(dashProFeatures('team')[2]?.title).toBe('25 GB of Storage Each');
  });
});
