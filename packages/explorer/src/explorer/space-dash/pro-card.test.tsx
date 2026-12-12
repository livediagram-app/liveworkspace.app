// @vitest-environment jsdom
// Upgrade to Pro on a Free space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard",
// Work Tracker 1757): My Work on Free offers Upgrade to Pro, a Free team's admin Upgrade Team (or its organisation's
// Billing, when the organisation already pays), its member Ask an Admin; nothing on a paid space, with Pro off or
// while the plan loads; Not Now hides it on that space for 14 days.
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
import {
  DASH_PRO_SNOOZE_DAYS,
  dashProGains,
  dashProKey,
  dashProOffer,
  dashProSnoozed,
} from './pro-offer';

proOnForTests();
afterEach(cleanup);

const TEAM_ID = GARDEN.slice(2);
const ORG = 'org_north';
const DAY = 24 * 60 * 60 * 1000;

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
// The Dashboard has drawn (its stats row), so a card that isn't there won't come.
const dashDrawn = () =>
  waitFor(() => expect(document.querySelector('[data-space-dash-stats]')).toBeTruthy());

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
    expect(within(section).getByText('Free Plan')).toBeTruthy();
    expect(within(section).getByText('Pro raises your limits in every app.')).toBeTruthy();
    // Free's figure beside Pro's, from the comparison's own table.
    const storage = section.querySelector('[data-space-dash-pro-gain="imageStorageBytes"]');
    expect(storage?.textContent).toBe('Image StorageFree: 500 MB→, Pro: 25 GB');
    expect(section.querySelector('[data-space-dash-pro-gain="trashDays"]')?.textContent).toContain(
      '30 days',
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
    expect(
      section.querySelector('[data-space-dash-pro-gain="imageStorageBytes"]')?.textContent,
    ).toContain('25 GB a member');
    fireEvent.click(within(section).getByRole('button', { name: 'Upgrade Team' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('offers a Free team’s member Ask an Admin', async () => {
    open(
      GARDEN_DASH,
      { me: meResponse({ teams: [team(GARDEN, 'Garden', 'member')] }) },
      teamsHost('member'),
    );
    const section = await screen.findByRole('region', { name: 'Upgrade to Pro for Teams' });
    expect(section.getAttribute('data-space-dash-pro')).toBe('member');
    expect(within(section).queryByRole('button', { name: 'Upgrade Team' })).toBeNull();
    fireEvent.click(within(section).getByRole('button', { name: 'Ask an Admin' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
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
        'Northwind pays for Pro for Teams. Include this team from its Billing.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(section).getByRole('link', { name: 'Open Billing' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'organisation', id: ORG, tab: 'billing' },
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

  it('Not Now hides it on this space for 14 days, and it comes back after', async () => {
    open(MY_WORK, { me: meResponse() });
    const section = await screen.findByRole('region', { name: 'Upgrade to Pro' });
    fireEvent.click(
      within(section).getByRole('button', {
        name: `Not Now: hide for ${DASH_PRO_SNOOZE_DAYS} days`,
      }),
    );
    await waitFor(() => expect(card()).toBeNull());
    const stored = localStorage.getItem(dashProKey(null));
    expect(Number(stored)).toBeGreaterThan(0);
    // Opened again: still hidden.
    cleanup();
    open(MY_WORK, { me: meResponse() });
    await dashDrawn();
    expect(card()).toBeNull();
    // Fifteen days on, it is back.
    cleanup();
    localStorage.setItem(dashProKey(null), String(Date.now() - 15 * DAY));
    open(MY_WORK, { me: meResponse() });
    expect(await screen.findByRole('region', { name: 'Upgrade to Pro' })).toBeTruthy();
  });
});

describe('pro-offer', () => {
  it('reads no offer before the plan is ready', () => {
    expect(dashProOffer({ status: 'off' }, null)).toBeNull();
    expect(dashProOffer({ status: 'loading' }, TEAM_ID)).toBeNull();
    expect(dashProOffer({ status: 'error' }, null)).toBeNull();
  });

  it('keys Not Now per space', () => {
    expect(dashProKey(null)).toBe('liveworkspace:explorer-dash-pro-hidden:personal');
    expect(dashProKey('t1')).toBe('liveworkspace:explorer-dash-pro-hidden:t1');
  });

  it('holds Not Now for 14 days, and never for a value that isn’t a time or one far ahead', () => {
    const now = Date.UTC(2026, 11, 12);
    expect(dashProSnoozed(null, now)).toBe(false);
    expect(dashProSnoozed('soon', now)).toBe(false);
    expect(dashProSnoozed('0', now)).toBe(false);
    expect(dashProSnoozed(String(now - 13 * DAY), now)).toBe(true);
    expect(dashProSnoozed(String(now - 14 * DAY), now)).toBe(false);
    expect(dashProSnoozed(String(now + DAY), now)).toBe(true);
    expect(dashProSnoozed(String(now + 30 * DAY), now)).toBe(false);
  });

  it('words the gains from the comparison’s table', () => {
    expect(dashProGains('pro').map((g) => `${g.label}: ${g.now} → ${g.then}`)).toEqual([
      'Image Storage: 500 MB → 25 GB',
      'Trash: 7 days → 30 days',
      'AI Credits: 50 a month → 500 a month',
    ]);
    expect(dashProGains('team')[2]?.then).toBe('500 a member');
  });
});
