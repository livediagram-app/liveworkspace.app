// An organisation's Billing tab says what Subscribe agrees to before the checkout, and nothing of it once subscribed
// (subscription.md "The terms before payment", Work Tracker 1953).
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrganisationBilling, SpacePayer } from '@liveworkspace/subscription';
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

function renderTab(tier: 'free' | 'pro', over: Partial<OrganisationBilling> = {}) {
  render(
    <BillingTab
      organisationId="org_north"
      billing={{ ...base, tier, ...over } as unknown as OrganisationBilling}
      onCoverage={vi.fn(async () => {})}
    />,
  );
  return document.querySelector('[data-organisation-billing]') as HTMLElement;
}

describe('the Billing tab’s terms line', () => {
  it('stands by Subscribe before the organisation subscribes, the policies linked', async () => {
    const tab = renderTab('free');
    expect(tab.querySelector('[data-terms-consent]')?.textContent).toBe(
      'By continuing you agree to the Terms of Use and Privacy Policy. Any admin of the organisation can see what it costs, cancel it or pay instead, but never sees your card.',
    );
    expect(within(tab).getByRole('link', { name: 'Terms of Use' }).getAttribute('href')).toMatch(
      /\/terms$/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
    expect(billing.checkout).toHaveBeenCalledWith('o:org_north');
  });

  it('gives an admin whose card doesn’t pay our own page, never the payer’s', async () => {
    renderTab('pro', {
      state: 'active',
      payer: {
        who: 'other',
        name: 'Ada Byron',
        left: false,
        manage: false,
        addCard: true,
        cancel: true,
        chargedFrom: 1,
        takenOn: false,
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Manage Billing' }));
    expect(billing.portal).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Opening…' })).toBeNull();
  });

  it('lets the button go when Back brings the page out of the browser’s cache', async () => {
    renderTab('pro');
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
    const tab = renderTab('pro');
    expect(screen.getByRole('button', { name: 'Manage Billing' })).toBeTruthy();
    expect(tab.querySelector('[data-terms-consent]')).toBeNull();
  });
});

// subscription.md "Whose card pays".
describe('an organisation whose card is another admin’s', () => {
  const payer: SpacePayer = {
    who: 'other',
    name: 'Ada Byron',
    left: false,
    manage: false,
    addCard: false,
    chargedFrom: null,
    takenOn: false,
  };

  it('names them, with no billing page to open', () => {
    const tab = renderTab('pro', { state: 'active', payer });
    expect(tab.textContent).toContain('Ada Byron’s card pays for this organisation.');
    expect(screen.queryByRole('button', { name: 'Manage Billing' })).toBeNull();
  });

  it('offers Add a Card, with the terms, once they have left', () => {
    const ends = Date.UTC(2027, 1, 10);
    const tab = renderTab('pro', {
      state: 'cancelling',
      periodEnd: ends,
      payer: { ...payer, left: true, addCard: true, chargedFrom: ends },
    });
    expect(tab.querySelector('[data-terms-consent]')).not.toBeNull();
    // They may still be in its teams: only their part in running it is over.
    expect(tab.textContent).toContain('Ada Byron paid for it and is no longer one of its admins');
    expect(tab.textContent).not.toContain('has left');
    fireEvent.click(screen.getByRole('button', { name: 'Add a Card: Northwind' }));
    expect(billing.checkout).toHaveBeenCalledWith('o:org_north');
  });
});
