// An organisation's Billing tab (subscription.md "Organisations", Work Tracker 1754): before it subscribes, "Pro for"
// reads as the choice its subscription will take, the table is the teams it would pay for, and under Chosen teams
// every team has a switch to include it; once subscribed, the table is the teams it pays for.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import { BillingTab } from './BillingTab';

const team = (
  teamId: string,
  name: string,
  chosen: boolean,
  covered: boolean,
  paysItself = false,
) => ({ teamId, name, members: 2, seats: chosen ? 2 : 0, chosen, covered, paysItself });

const base = {
  owner: 'o:org_north',
  organisationId: 'org_north',
  name: 'Northwind',
  currency: 'gbp',
  unitAmount: 600,
  periodEnd: null,
} as const;

function renderTab(billing: Partial<OrganisationBilling>, onCoverage = vi.fn(async () => {})) {
  render(
    <BillingTab
      organisationId="org_north"
      billing={{ ...base, ...billing } as OrganisationBilling}
      onCoverage={onCoverage}
    />,
  );
  return onCoverage;
}

const rows = () =>
  Array.from(document.querySelectorAll('[data-organisation-billing-team]')).map((r) =>
    r.getAttribute('data-organisation-billing-team'),
  );

describe('BillingTab', () => {
  it('before subscribing under All teams: "Pro for, once you subscribe" and the teams it would cover', async () => {
    renderTab({
      allTeams: true,
      tier: 'free',
      state: null,
      seats: 4,
      amount: 2400,
      teams: [team('t1', 'Design', true, false), team('t2', 'Engineering', true, false)],
    });
    expect(
      await screen.findByRole('radiogroup', { name: 'Pro for, once you subscribe' }),
    ).toBeTruthy();
    expect(rows()).toEqual(['t1', 't2']);
    expect(screen.queryAllByRole('switch')).toHaveLength(0);
  });

  it('before subscribing under Chosen teams: every team, each with a switch to include it', async () => {
    const onCoverage = renderTab({
      allTeams: false,
      tier: 'free',
      state: null,
      seats: 3,
      amount: 1800,
      teams: [team('t1', 'Design', true, false), team('t2', 'Engineering', false, false)],
    });
    const design = await screen.findByRole('switch', { name: 'Include Design' });
    expect(design.getAttribute('aria-checked')).toBe('true');
    const engineering = screen.getByRole('switch', { name: 'Include Engineering' });
    expect(engineering.getAttribute('aria-checked')).toBe('false');
    expect(rows()).toEqual(['t1', 't2']);
    fireEvent.click(engineering);
    expect(onCoverage).toHaveBeenCalledWith({ team: 't2', on: true });
  });

  // Billing is the one place a team moves to or from Pro (owner, 2026-12-12): its switches stay once subscribed.
  it('once subscribed: "Pro for", the teams it pays for in the table, and every team’s switch under Chosen Teams', async () => {
    const onCoverage = renderTab({
      allTeams: false,
      tier: 'team',
      state: 'active',
      seats: 3,
      amount: 1800,
      teams: [team('t1', 'Design', true, true), team('t2', 'Engineering', false, false)],
    });
    expect(await screen.findByRole('radiogroup', { name: 'Pro for' })).toBeTruthy();
    expect(rows()).toEqual(['t1', 't2']);
    expect(document.querySelector('[data-organisation-billing-team="t2"]')!.textContent).toContain(
      'Not included',
    );
    expect(
      screen.getByRole('switch', { name: 'Include Design' }).getAttribute('aria-checked'),
    ).toBe('true');
    const engineering = screen.getByRole('switch', { name: 'Include Engineering' });
    expect(engineering.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(engineering);
    expect(onCoverage).toHaveBeenCalledWith({ team: 't2', on: true });
  });
});
