// An organisation's Teams tab with Pro on (one-explorer.md "An organisation's page", Work Tracker 1540): each team's
// Pro is the house Switch (packages/ui), named for its team, and a team that pays for itself shows "Pays itself".
// Before the organisation subscribes (Work Tracker 1754) no team reads as Pro: each shows Free, with no switch.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import type { OrganisationPage } from '../data/teams';
import { TeamsTab } from './TeamsTab';

vi.mock('../explorer/context', () => ({ useExplorer: () => ({ navigate: vi.fn() }) }));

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
  tier: 'team',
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
  onCoverage = vi.fn(async () => {}),
  shown: OrganisationBilling = billing,
  onBilling = vi.fn(),
) {
  render(
    <TeamsTab
      page={page}
      billing={shown}
      onBilling={onBilling}
      onCoverage={onCoverage}
      onAsk={vi.fn(async () => {})}
      onRename={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
  return onCoverage;
}

describe('TeamsTab Pro switches', () => {
  it('draws each team’s Pro as the house switch, on for a covered team and off for one that is not', async () => {
    renderTab();
    const design = await screen.findByRole('switch', { name: 'Pro for Design' });
    expect(design.getAttribute('aria-checked')).toBe('true');
    expect(design.hasAttribute('data-switch')).toBe(true);
    const engineering = screen.getByRole('switch', { name: 'Pro for Engineering' });
    expect(engineering.getAttribute('aria-checked')).toBe('false');
  });

  it('turns one team’s Pro on or off through the coverage change', async () => {
    const onCoverage = renderTab();
    fireEvent.click(await screen.findByRole('switch', { name: 'Pro for Engineering' }));
    expect(onCoverage).toHaveBeenCalledWith({ team: 't2', on: true });
    fireEvent.click(screen.getByRole('switch', { name: 'Pro for Design' }));
    expect(onCoverage).toHaveBeenCalledWith({ team: 't1', on: false });
  });

  it('shows "Pays itself" in place of a switch for a team that pays for itself', async () => {
    renderTab();
    expect(await screen.findByText('Pays itself')).toBeTruthy();
    expect(screen.queryByRole('switch', { name: 'Pro for Marketing' })).toBeNull();
  });

  it('positions the table’s scroller, so its sr-only Actions heading stays inside it on a phone', async () => {
    renderTab();
    const table = (await screen.findByRole('switch', { name: 'Pro for Design' })).closest('table');
    expect(table?.parentElement?.className).toMatch(/\brelative\b/);
    expect(table?.parentElement?.className).toMatch(/\boverflow-x-auto\b/);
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

  it('says there is no subscription yet and links to Billing', async () => {
    const onBilling = vi.fn();
    renderTab(undefined, unsubscribed, onBilling);
    const line = (await screen.findByText(/No subscription yet/)).closest('p');
    expect(line?.textContent).toBe('No subscription yet. Choose Billing to cover your teams.');
    fireEvent.click(screen.getByRole('button', { name: 'Billing' }));
    expect(onBilling).toHaveBeenCalledTimes(1);
  });

  it('shows "Pro for" and the seat line once it subscribes', async () => {
    renderTab();
    expect(await screen.findByRole('radiogroup', { name: 'Pro for' })).toBeTruthy();
    expect(screen.getByText(/2 Pro seats across 1 team\./)).toBeTruthy();
    expect(screen.queryByText('Free')).toBeNull();
  });
});
