// An organisation's Teams tab with Pro on (one-explorer.md "An organisation's page", Work Tracker 1540): each team's
// Pro is the house Switch (packages/ui), named for its team, and a team that pays for itself shows "Pays itself".
// Before the organisation subscribes (Work Tracker 1754) no team reads as Pro: each shows Free, with no switch.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import type { OrganisationPage, TeamsHost } from '../data/teams';
import { TeamsProvider } from '../teams/context';
import { TeamsTab, teamTier } from './TeamsTab';

import { setProForTests as forcePro } from '@liveworkspace/subscription-ui/testing';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('../explorer/context', async () => {
  const { explorerPath } = await import('../views');
  const value = { navigate, viewHref: explorerPath };
  return { useExplorer: () => value, useOptionalExplorer: () => value };
});

const page: OrganisationPage = {
  organisation: { id: 'org_north', name: 'Northwind', myRole: 'admin', people: 4 },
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
    {
      id: 't3',
      name: 'Marketing',
      memberCount: 1,
      admins: ['Lena Ortiz'],
      myRole: null,
      requested: false,
    },
  ],
  people: [],
  requests: [],
} as unknown as OrganisationPage;

const billing = {
  owner: 'o:org_north',
  organisationId: 'org_north',
  name: 'Northwind',
  allTeams: false,
  tier: 'pro',
  state: 'active',
  currency: 'usd',
  unitAmount: 800,
  seats: 2,
  amount: 1600,
  periodEnd: null,
  teams: [
    {
      teamId: 't1',
      name: 'Design',
      members: 2,
      seats: 2,
      chosen: true,
      covered: true,
      paysItself: false,
    },
    {
      teamId: 't2',
      name: 'Engineering',
      members: 3,
      seats: 0,
      chosen: false,
      covered: false,
      paysItself: false,
    },
    {
      teamId: 't3',
      name: 'Marketing',
      members: 1,
      seats: 0,
      chosen: false,
      covered: false,
      paysItself: true,
    },
  ],
} as unknown as OrganisationBilling;

// A new organisation: All teams is its choice, but it has no subscription, so nothing is covered.
const unsubscribed = {
  ...billing,
  allTeams: true,
  tier: 'free',
  state: null,
  teams: billing.teams.map((t) => ({ ...t, chosen: true, covered: false })),
} as unknown as OrganisationBilling;

function renderTab(
  _unused: unknown = undefined,
  shown: OrganisationBilling = billing,
  onBilling = vi.fn(),
) {
  render(
    <TeamsTab
      page={page}
      billing={shown}
      onBilling={onBilling}
      onAsk={vi.fn(async () => {})}
      onRename={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
}

// The one Pro badge (owner, 2026-12-12), drawn only with Pro on.
async function proBadge() {
  return waitFor(() => {
    const badge = document.querySelector('[data-pro-badge]');
    expect(badge).toBeTruthy();
    return badge!;
  });
}
beforeAll(() => forcePro(true));
afterAll(() => forcePro(null));

describe('TeamsTab Pro Tier (read only: Billing turns it on or off)', () => {
  it('shows each team’s tier as a pill, Pro for a covered team and Free for one that is not, with no switch', async () => {
    renderTab();
    const design = (await proBadge()).closest('li');
    expect(design?.getAttribute('data-organisation-team')).toBe('t1');
    expect(screen.getByText('Free').closest('li')?.getAttribute('data-organisation-team')).toBe(
      't2',
    );
    expect(screen.queryAllByRole('switch')).toHaveLength(0);
  });

  it('shows "Pays itself" in place of a switch for a team that pays for itself', async () => {
    renderTab();
    expect(await screen.findByText('Pays itself')).toBeTruthy();
    expect(screen.queryByRole('switch', { name: 'Pro for Marketing' })).toBeNull();
  });

  it('lists the teams as rows in one card, counted in its header', async () => {
    renderTab();
    const row = (
      await waitFor(() => {
        const badge = document.querySelector('[data-pro-badge]');
        expect(badge).toBeTruthy();
        return badge!;
      })
    ).closest('li');
    expect(row?.getAttribute('data-organisation-team')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Teams' }).textContent).toMatch(
      /\d+ teams? · \d+ on Pro/,
    );
  });
});

describe('TeamsTab before the organisation subscribes (Work Tracker 1754)', () => {
  it('shows every team Free, or "Pays itself", with no switch and nothing on', async () => {
    renderTab(undefined, unsubscribed);
    expect(await screen.findAllByText('Free')).toHaveLength(2);
    expect(screen.getByText('Pays itself')).toBeTruthy();
    expect(screen.queryAllByRole('switch')).toHaveLength(0);
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByText(/Pro seats? across/)).toBeNull();
  });

  it('advertises Pro with no subscription yet, See Plans opening Billing', async () => {
    const onBilling = vi.fn();
    renderTab(undefined, unsubscribed, onBilling);
    expect(await screen.findByRole('heading', { name: 'Give Your Teams Pro' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'See Plans' }));
    expect(onBilling).toHaveBeenCalledTimes(1);
  });

  it('shows the seat line once it subscribes, and no "Pro for" (Billing’s)', async () => {
    renderTab();
    expect(await screen.findByText(/2 Pro seats across 1 team\./)).toBeTruthy();
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });
});

// Work Tracker 2104: a Free pill leads to where that team can be upgraded, never to the team its row opens.
describe('TeamsTab’s Free pill (Work Tracker 2104)', () => {
  const free = (name: string) =>
    screen.findByRole('link', { name: new RegExp(`^Free: Upgrade ${name} to Pro`) });

  it('goes to the pricing page with the team chosen, for a team the reader is an admin of', async () => {
    renderTab(undefined, unsubscribed);
    expect((await free('Design')).getAttribute('href')).toMatch(
      /^https?:.*\/pricing\?get-pro=1&space=t1$/,
    );
  });

  it('goes to the organisation’s Billing for a team they are not in', async () => {
    navigate.mockReset();
    const onBilling = vi.fn();
    renderTab(undefined, unsubscribed, onBilling);
    const link = await free('Engineering');
    expect(link.getAttribute('href')).toContain('/organisation?id=org_north&tab=billing');
    fireEvent.click(link);
    expect(onBilling).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('goes to Billing for every Free team once the organisation has Pro', async () => {
    renderTab(undefined, {
      ...billing,
      teams: billing.teams.map((t) => ({ ...t, covered: false, paysItself: false })),
    });
    expect((await free('Design')).getAttribute('href')).toContain('tab=billing');
  });
});

// Work Tracker 1773: the advert only while a team reads Free in the Pro column, by the same tier the column draws.
describe('TeamsTab’s Give Your Teams Pro advert (Work Tracker 1773)', () => {
  const advert = () => screen.queryByRole('heading', { name: 'Give Your Teams Pro' });
  const each = (over: { covered: boolean; paysItself: boolean }): OrganisationBilling => ({
    ...unsubscribed,
    teams: unsubscribed.teams.map((t) => ({ ...t, ...over })),
  });

  it('is left out when every team is Pro (each paying for itself)', async () => {
    renderTab(undefined, each({ covered: false, paysItself: true }));
    expect(await screen.findAllByText('Pays itself')).toHaveLength(3);
    expect(screen.queryByText('Free')).toBeNull();
    expect(advert()).toBeNull();
  });

  it('shows while some teams are Pro and some Free', async () => {
    renderTab(undefined, unsubscribed);
    expect(await screen.findAllByText('Free')).toHaveLength(2);
    expect(screen.getByText('Pays itself')).toBeTruthy();
    expect(advert()).toBeTruthy();
  });

  it('shows when every team is Free', async () => {
    renderTab(undefined, each({ covered: false, paysItself: false }));
    expect(await screen.findAllByText('Free')).toHaveLength(3);
    expect(advert()).toBeTruthy();
  });

  it('reads each team’s tier as the Pro column draws it', () => {
    const row = (over: { covered: boolean; paysItself: boolean }) => ({
      ...billing.teams[0]!,
      ...over,
    });
    expect(teamTier(row({ covered: false, paysItself: true }), false)).toBe('pays-itself');
    expect(teamTier(row({ covered: false, paysItself: true }), true)).toBe('pays-itself');
    expect(teamTier(row({ covered: true, paysItself: true }), true)).toBe('pro');
    expect(teamTier(row({ covered: true, paysItself: false }), true)).toBe('pro');
    // Covered on paper but the organisation hasn't subscribed: Free (Work Tracker 1754).
    expect(teamTier(row({ covered: true, paysItself: false }), false)).toBe('free');
    expect(teamTier(row({ covered: false, paysItself: false }), true)).toBe('free');
    expect(teamTier(undefined, true)).toBe('free');
  });
});

// A team's logo on its row (accounts.md "The team's logo"): its own square logo, else its brand kit logo, else its
// initials, from the Explorer's one logo read.
describe('the teams’ logos', () => {
  const OWN = `data:image/webp;base64,${'C'.repeat(40)}`;
  const KIT = `data:image/png;base64,${'A'.repeat(40)}`;

  it('draws each team’s own logo, else its kit’s, else its initials, in one read', async () => {
    const teamLogos = vi.fn(async () => ({
      teams: {
        t1: { light: KIT, dark: null, own: OWN },
        t2: { light: KIT, dark: null, own: null },
      },
      organisations: {},
    }));
    const host = { teamLogos } as unknown as TeamsHost;
    render(
      <TeamsProvider host={host} signedIn eager={false}>
        <TeamsTab
          page={page}
          billing={null}
          onBilling={vi.fn()}
          onAsk={vi.fn(async () => {})}
          onRename={vi.fn()}
          onDelete={vi.fn()}
        />
      </TeamsProvider>,
    );
    const row = (id: string) => document.querySelector(`[data-organisation-team="${id}"]`)!;
    await waitFor(() => expect(row('t1').querySelector('img')?.getAttribute('src')).toBe(OWN));
    expect(row('t1').querySelector('img')!.className).toContain('size-10');
    expect(row('t2').querySelector('img')!.getAttribute('src')).toBe(KIT);
    expect(row('t2').querySelector('img')!.className).toContain('size-10 rounded-xl');
    expect(row('t3').querySelector('img')).toBeNull();
    expect(row('t3').textContent).toContain('M');
    expect(teamLogos).toHaveBeenCalledTimes(1);
  });
});
