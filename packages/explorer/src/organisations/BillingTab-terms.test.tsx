// An organisation's Billing tab says what Subscribe agrees to before the checkout, and nothing of it once subscribed
// (subscription.md "The terms before payment", Work Tracker 1953).
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import { BillingTab } from './BillingTab';

const billing = vi.hoisted(() => ({
  checkout: vi.fn(() => new Promise<void>(() => {})),
  portal: vi.fn(() => new Promise<void>(() => {})),
}));
vi.mock('@liveworkspace/subscription-ui', async (actual) => ({
  ...(await actual<typeof import('@liveworkspace/subscription-ui')>()),
  useBilling: () => billing,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const base = {
  owner: 'o:org_north',
  organisationId: 'org_north',
  name: 'Northwind',
  currency: 'gbp',
  unitAmount: 600,
  periodEnd: null,
  allTeams: true,
  teams: [],
  seats: 3,
  amount: 1800,
} as const;

function renderTab(tier: 'free' | 'team') {
  render(
    <BillingTab
      organisationId="org_north"
      billing={{ ...base, tier } as unknown as OrganisationBilling}
      onCoverage={vi.fn(async () => {})}
    />,
  );
  return document.querySelector('[data-organisation-billing]') as HTMLElement;
}

describe('the Billing tab’s terms line', () => {
  it('stands by Subscribe before the organisation subscribes, the policies linked', async () => {
    const tab = renderTab('free');
    expect(tab.querySelector('[data-terms-consent]')?.textContent).toBe(
      'By continuing you agree to the Terms of Use and Privacy Policy.',
    );
    expect(within(tab).getByRole('link', { name: 'Terms of Use' }).getAttribute('href')).toMatch(
      /\/terms$/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
    expect(billing.checkout).toHaveBeenCalledWith('o:org_north');
  });

  it('lets the button go when Back brings the page out of the browser’s cache', async () => {
    renderTab('team');
    fireEvent.click(screen.getByRole('button', { name: 'Manage Billing' }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Opening…' }).disabled).toBe(true);
    const back = new Event('pageshow');
    Object.defineProperty(back, 'persisted', { value: true });
    act(() => void window.dispatchEvent(back));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Manage Billing' }).disabled).toBe(
      false,
    );
  });

  it('is gone once subscribed: Manage Billing is no payment', () => {
    const tab = renderTab('team');
    expect(screen.getByRole('button', { name: 'Manage Billing' })).toBeTruthy();
    expect(tab.querySelector('[data-terms-consent]')).toBeNull();
  });
});
