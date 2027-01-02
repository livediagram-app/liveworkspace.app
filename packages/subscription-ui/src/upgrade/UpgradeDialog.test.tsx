// @vitest-environment jsdom
import { useEffect } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  formatPrice,
  formatTierLimit,
  LIMIT_GROUPS,
  LIMIT_ROWS,
  priceList,
  PRICES,
  type OwnerScope,
} from '@liveworkspace/subscription';
import { SubscriptionProvider, preloadUpgradeDialog } from '../provider/SubscriptionProvider';
import { useUpgrade } from '../provider/hooks';
import type { UpgradeTarget } from '../provider/context';
import {
  GARDEN,
  ME,
  meResponse,
  serviceFetch,
  SIDE,
  personal,
  team,
  tokenOf,
  withProvider,
  type Service,
} from '../test/fixture';
import { spacesOf } from '../spaces';
import { usageWords } from '../usage';
import { upgradeAction } from './upgrade-model';

// subscription.md "What people see", "The upgrade dialog".

beforeAll(async () => {
  await preloadUpgradeDialog();
}, 60_000);

function Open({ target }: { target?: UpgradeTarget }) {
  const { openUpgrade } = useUpgrade();
  useEffect(() => openUpgrade(target), [openUpgrade, target]);
  return null;
}

const upgradeActionOf = (paidBy: string) => {
  const me = meResponse({ teams: [team(GARDEN, 'Garden', 'admin', 'pro', { paidBy })] });
  return upgradeAction(me, false, spacesOf(me)[1]!);
};

async function openDialog(service: Service = {}, target: UpgradeTarget = {}) {
  const { fetcher, calls } = serviceFetch(service);
  const navigate = vi.fn();
  render(withProvider(<Open target={target} />, fetcher, navigate));
  const dialog = await screen.findByRole('dialog', { name: 'One Upgrade, Every App' });
  await waitFor(() => expect(calls.some((call) => call.path === '/me')).toBe(true));
  return { dialog, calls, navigate };
}

const picker = (dialog: HTMLElement) =>
  within(dialog).getByRole('combobox', { name: 'Space' }) as HTMLSelectElement;

/** Waits for the Space picker, drawn once `/me` has answered. Upgrade to Pro is no sign of that: it shows, disabled,
 *  while the answer is on its way. */
const pickerShown = (dialog: HTMLElement) =>
  waitFor(() => expect(dialog.querySelector('select')).not.toBeNull());

// The rows the comparison draws: every row the tiers differ on (Largest Image is the same on every tier).
const COMPARED = LIMIT_ROWS.filter((row) => row.compared !== false);

describe('UpgradeDialog', () => {
  it('draws the comparison from LIMIT_ROWS: every compared row, grouped, with each tier’s figure', async () => {
    const { dialog } = await openDialog();
    const table = within(dialog).getByRole('table', { name: 'What each tier allows' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent)
        .filter((text) => !LIMIT_GROUPS.some((group) => group === text)),
    ).toEqual(['What You Get', 'Your Usage Now', 'Free', 'Pro']);
    // The groups, in the contract's order, each heading its own rows.
    const groups = within(table)
      .getAllByRole('rowgroup')
      .slice(1)
      .map((group) => ({
        heading: within(group).getAllByRole('columnheader')[0]!.textContent,
        rows: [...group.querySelectorAll('[data-limit-row]')].map((row) =>
          row.getAttribute('data-limit-row'),
        ),
      }));
    expect(groups).toEqual(
      LIMIT_GROUPS.map((group) => ({
        heading: group,
        rows: COMPARED.filter((row) => row.group === group).map((row) => row.key),
      })),
    );
    for (const row of COMPARED) {
      const line = table.querySelector(`[data-limit-row="${row.key}"]`) as HTMLElement;
      expect(within(line).getByRole('rowheader').textContent).toContain(row.label);
      const cells = within(line).getAllByRole('cell');
      expect(cells.slice(1).map((cell) => cell.textContent)).toEqual([
        formatTierLimit(row, 'free'),
        formatTierLimit(row, 'pro'),
      ]);
      // Each row carries its app's logo and its explanation behind an info button.
      expect(line.querySelector('svg')).not.toBeNull();
      expect(within(line).getByRole('button', { name: `What ${row.label} Means` })).toBeTruthy();
    }
  });

  it('shows your usage now, and a quiet cell (read out as not applicable) where a row has none', async () => {
    const { dialog } = await openDialog();
    const table = within(dialog).getByRole('table');
    const runs = LIMIT_ROWS.find((row) => row.key === 'automationRunsPerMonth')!;
    await waitFor(() =>
      expect(
        within(
          table.querySelector('[data-limit-row="automationRunsPerMonth"]') as HTMLElement,
        ).getAllByRole('cell')[0]!.textContent,
      ).toBe(usageWords(runs, 205, 250)),
    );
    const cell = (key: string) =>
      within(table.querySelector(`[data-limit-row="${key}"]`) as HTMLElement).getAllByRole(
        'cell',
      )[0]!.textContent;
    expect(cell('publicRoadmaps')).toBe('Not applicable');
    expect(cell('walkthroughMaxMs')).toBe('Not applicable');
    // The same on every tier, so not compared (owner, 2026-11-23).
    expect(table.querySelector('[data-limit-row="imageMaxBytes"]')).toBeNull();
    // Free's 100 a month, none taken yet: counted all the same.
    expect(cell('formResponsesPerMonth')).toBe('0 of 100 this month');
    expect(table.querySelector('[data-limit-row="webhookDeliveriesPerMonth"]')).toBeNull();
    // Said to a screen reader only: the eye gets a quiet cell, as the design draws it.
    expect(
      table.querySelector('[data-limit-row="walkthroughMaxMs"] [role="cell"] .sr-only'),
    ).not.toBeNull();
  });

  it('a row’s info button shows its explanation on a tap, and Escape closes it without closing the dialog', async () => {
    const { dialog } = await openDialog();
    const row = LIMIT_ROWS[0]!;
    const info = within(dialog).getByRole('button', { name: `What ${row.label} Means` });
    expect(info.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(info);
    expect(info.getAttribute('aria-expanded')).toBe('true');
    // The card names the limit and lists what it counts, one bullet to a point.
    const card = screen.getByRole('tooltip');
    expect(card.textContent).toContain(row.label);
    expect([...card.querySelectorAll('li')].map((point) => point.textContent)).toEqual([
      ...row.info,
    ]);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'One Upgrade, Every App' })).toBeTruthy();
  });

  it('formats the price from the service for the locale, and says what the space chosen would pay', async () => {
    const { dialog } = await openDialog({
      me: meResponse({ teams: [team(GARDEN, 'Garden Club', 'admin')] }),
    });
    const price = () => dialog.querySelector('[data-upgrade-price]') as HTMLElement;
    await waitFor(() =>
      expect(price().textContent).toBe(`${formatPrice(PRICES.GBP, 'GBP')}a member a month`),
    );
    // My Work, alone in it: one member, one month, no minimum.
    expect(dialog.textContent).toContain(`Just you, ${formatPrice(PRICES.GBP, 'GBP')} a month.`);
    fireEvent.change(picker(dialog), { target: { value: GARDEN } });
    expect(dialog.textContent).toContain(
      `6 members, ${formatPrice(PRICES.GBP * 6, 'GBP')} a month.`,
    );
    expect(dialog.textContent).not.toContain('or more');
  });

  it('wears the hero header, title and sentence first on a phone, with the price beside the button that buys it', async () => {
    const { dialog } = await openDialog();
    const header = dialog.querySelector('[data-dialog-hero="upgrade"]') as HTMLElement;
    await waitFor(() =>
      expect(dialog.querySelector('[data-upgrade-price-phone]')!.textContent).toBe(
        `${formatPrice(PRICES.GBP, 'GBP')}a member a month`,
      ),
    );
    // Its note moves into the footer's sentence, so the price stays on one line beside the buttons.
    expect(dialog.querySelector('[data-upgrade-cancel]')!.textContent).toContain(
      'Cancel any time.',
    );
    // The hero's title, then its sentence, the dialog's name; its price among the actions only from `sm`.
    const title = header.querySelector('h2') as HTMLElement;
    expect(title.textContent).toBe('One Upgrade, Every App');
    expect(title.nextElementSibling!.tagName).toBe('P');
    expect(dialog.getAttribute('aria-labelledby')).toBe(title.id);
    expect(header.querySelector('[data-upgrade-price]')!.className).toContain('max-sm:hidden');
    // On a phone the price is in the footer, ahead of Not Now and the primary button.
    const phone = dialog.querySelector('[data-upgrade-price-phone]') as HTMLElement;
    expect(phone.closest('footer')).toBeTruthy();
    expect(phone.className).toContain('sm:hidden');
    expect(phone.nextElementSibling!.textContent).toBe('Not Now');
  });

  it('prices follow the service’s currency', async () => {
    const { dialog } = await openDialog({
      me: meResponse({ prices: priceList('USD') }),
    });
    await waitFor(() =>
      expect(dialog.querySelector('[data-upgrade-price]')!.textContent).toContain(
        formatPrice(PRICES.USD, 'USD'),
      ),
    );
  });

  it('My Work: Upgrade to Pro starts its checkout and sends the browser to it', async () => {
    const { dialog, calls, navigate } = await openDialog({
      checkoutUrl: 'https://pay.example/c/1',
    });
    const upgrade = await within(dialog).findByRole('button', { name: 'Upgrade to Pro' });
    await waitFor(() => expect(upgrade.hasAttribute('disabled')).toBe(false));
    // What the button agrees to, by it, before the checkout (Work Tracker 1953).
    expect(dialog.querySelector('[data-terms-consent]')?.textContent).toBe(
      'By continuing you agree to the Terms of Use and Privacy Policy. Any admin of the space can see what it costs, cancel it or pay instead, but never sees your card.',
    );
    expect(within(dialog).getByRole('link', { name: 'Terms of Use' }).getAttribute('href')).toMatch(
      /\/terms$/,
    );
    expect(
      within(dialog).getByRole('link', { name: 'Privacy Policy' }).getAttribute('href'),
    ).toMatch(/\/privacy$/);
    fireEvent.click(upgrade);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('https://pay.example/c/1'));
    const sent = calls.find((call) => call.path === '/checkout')!;
    expect(sent.method).toBe('POST');
    expect((sent.body as { owner: OwnerScope }).owner).toBe(ME);
    // Still busy while the page leaves, so a second press starts nothing.
    expect(
      within(dialog)
        .getByRole('button', { name: /Opening Checkout/ })
        .getAttribute('aria-busy'),
    ).toBe('true');
  });

  it('another space: the usage is its own, and so is the checkout', async () => {
    const { dialog, calls, navigate } = await openDialog({
      me: meResponse({
        teams: [
          team(GARDEN, 'Garden Club', 'admin', 'free', { usage: { formResponses: { used: 9 } } }),
        ],
      }),
    });
    await pickerShown(dialog);
    expect(within(dialog).getByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
    // It opens on My Work, first in the list.
    expect([...picker(dialog).options].map((option) => option.textContent)).toEqual([
      'My Work',
      'Garden Club',
    ]);
    expect(picker(dialog).value).toBe(ME);
    fireEvent.change(picker(dialog), { target: { value: GARDEN } });
    const table = within(dialog).getByRole('table');
    expect(
      within(
        table.querySelector('[data-limit-row="formResponsesPerMonth"]') as HTMLElement,
      ).getAllByRole('cell')[0]!.textContent,
    ).toBe('9 of 100 this month');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Upgrade to Pro' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(
      (calls.find((call) => call.path === '/checkout')!.body as { owner: OwnerScope }).owner,
    ).toBe(GARDEN);
  });

  it('only My Work: named, with no picker', async () => {
    const { dialog } = await openDialog();
    await waitFor(() => expect(dialog.textContent).toContain('My Work'));
    expect(within(dialog).queryByRole('combobox')).toBeNull();
  });

  it('a space they are only a member of, someone else’s My Work among them, shows Ask an Admin', async () => {
    const shared = 'p:user_bob' as OwnerScope;
    const { dialog, calls } = await openDialog({
      me: meResponse({
        teams: [
          team(SIDE, 'Side Projects', 'member'),
          { ...team(shared, 'Bob’s My Work', 'member'), teamId: 'my_user_bob' },
        ],
      }),
    });
    await pickerShown(dialog);
    expect(within(dialog).getByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
    expect([...picker(dialog).options].map((option) => option.textContent)).toEqual([
      'My Work',
      'Side Projects (member)',
      'Bob’s My Work (member)',
    ]);
    fireEvent.change(picker(dialog), { target: { value: shared } });
    // What it would cost is its admins' to see.
    expect(dialog.textContent).not.toContain('6 members');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ask an Admin' }));
    const ask = await screen.findByRole('dialog', { name: 'Ask an Admin About Pro' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Send Request' }));
    await waitFor(() =>
      expect(calls.find((call) => call.path === '/team-request')?.body).toMatchObject({
        owner: shared,
      }),
    );
    expect(calls.some((call) => call.path === '/checkout')).toBe(false);
  });

  it('a space its organisation pays for sends its admin to the organisation’s billing', async () => {
    const { dialog } = await openDialog(
      { me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin', 'pro', { paidBy: 'org_1' })] }) },
      { owner: GARDEN },
    );
    expect(await within(dialog).findByRole('button', { name: 'Manage Billing' })).toBeTruthy();
    expect(upgradeActionOf('org_1')).toMatchObject({
      kind: 'organisation',
      organisationId: 'org_1',
    });
  });

  it('opens on the space whose limit was met, and points at that limit', async () => {
    const { dialog } = await openDialog(
      {
        me: meResponse({
          teams: [team(GARDEN, 'Garden Club', 'admin'), team(SIDE, 'Side Projects', 'admin')],
        }),
      },
      { owner: SIDE, limit: 'automationRunsPerMonth' },
    );
    await waitFor(() => expect(picker(dialog).value).toBe(SIDE));
    const used = within(
      dialog.querySelector('[data-limit-row="automationRunsPerMonth"]') as HTMLElement,
    ).getAllByRole('cell')[0]!;
    expect(used.querySelector('.text-amber-800')).not.toBeNull();
  });

  it('already on Pro: Manage Billing opens the portal', async () => {
    const { dialog, calls, navigate } = await openDialog({
      me: meResponse({ personal: personal('pro') }),
    });
    const manage = await within(dialog).findByRole('button', { name: 'Manage Billing' });
    // The portal is no payment: no terms line.
    expect(dialog.querySelector('[data-terms-consent]')).toBeNull();
    fireEvent.click(manage);
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.some((call) => call.path === '/portal')).toBe(true);
    expect(calls.some((call) => call.path === '/checkout')).toBe(false);
  });

  it('a refused checkout says why and lets the person try again', async () => {
    const { dialog, navigate } = await openDialog({
      refuse: { status: 403, error: 'not_team_admin' },
    });
    const upgrade = await within(dialog).findByRole('button', { name: 'Upgrade to Pro' });
    await waitFor(() => expect(upgrade.hasAttribute('disabled')).toBe(false));
    fireEvent.click(upgrade);
    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('Only an admin of this space can subscribe it');
    expect(navigate).not.toHaveBeenCalled();
    expect(
      within(dialog).getByRole('button', { name: 'Upgrade to Pro' }).getAttribute('aria-busy'),
    ).toBeNull();
  });

  it('says plainly when billing is not set up, or cannot be changed as it stands', async () => {
    for (const [error, status, words] of [
      [
        'billing_unavailable',
        503,
        'Subscriptions can’t be bought or changed here yet. Nothing was charged.',
      ],
      ['accounts_unavailable', 503, 'Couldn’t confirm you’re an admin of this space just now.'],
      ['invalid_state', 409, 'That can’t be done to this subscription as it is now.'],
    ] as const) {
      const { dialog } = await openDialog({ refuse: { status, error } });
      const upgrade = await within(dialog).findByRole('button', { name: 'Upgrade to Pro' });
      await waitFor(() => expect(upgrade.hasAttribute('disabled')).toBe(false));
      fireEvent.click(upgrade);
      const alert = await within(dialog).findByRole('alert');
      expect(alert.textContent, error).toContain(words);
      expect(alert.textContent).not.toContain('Check your connection');
      cleanup();
    }
    // Three dialogs opened in turn: a busy runner takes longer than one test's default.
  }, 15_000);

  it('back from the checkout by the browser’s back: the button is let go, not left spinning', async () => {
    const { dialog } = await openDialog({ checkoutUrl: 'https://pay.example/c/1' });
    const upgrade = await within(dialog).findByRole('button', { name: 'Upgrade to Pro' });
    await waitFor(() => expect(upgrade.hasAttribute('disabled')).toBe(false));
    fireEvent.click(upgrade);
    // On its way: busy, as it should be while the page leaves.
    await within(dialog).findByRole('button', { name: /Opening Checkout/ });
    // The back cache shows the page again exactly as it was left, and runs none of its code but `pageshow`.
    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));
    const again = await within(dialog).findByRole('button', { name: 'Upgrade to Pro' });
    expect(again.getAttribute('aria-busy')).toBeNull();
    expect(within(dialog).queryByRole('button', { name: /Opening Checkout/ })).toBeNull();
  });

  it('signed out: the comparison without a usage column, and Sign In to Upgrade back to this page', async () => {
    const { fetcher } = serviceFetch();
    render(
      <SubscriptionProvider
        getToken={tokenOf(null)}
        fetch={fetcher}
        account="out"
        signInHref={(returnTo) => `/sign-in?return=${encodeURIComponent(returnTo)}`}
      >
        <Open />
      </SubscriptionProvider>,
    );
    const dialog = await screen.findByRole('dialog', { name: 'One Upgrade, Every App' });
    expect(within(dialog).queryByRole('columnheader', { name: 'Your Usage Now' })).toBeNull();
    const link = within(dialog).getByRole('link', { name: 'Sign In to Upgrade' });
    // Signing in is no payment, and signing up says the terms itself.
    expect(dialog.querySelector('[data-terms-consent]')).toBeNull();
    expect(link.getAttribute('href')).toBe(
      `/sign-in?return=${encodeURIComponent(window.location.href)}`,
    );
    await waitFor(() =>
      expect(dialog.querySelector('[data-upgrade-price]')!.textContent).toContain(
        formatPrice(PRICES.GBP, 'GBP'),
      ),
    );
  });

  it('a subscription that cannot be read: the comparison still, and Try Again reads it', async () => {
    const service: Service = { down: true };
    const { fetcher, calls } = serviceFetch(service);
    render(withProvider(<Open />, fetcher));
    const dialog = await screen.findByRole('dialog', { name: 'One Upgrade, Every App' });
    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('Couldn’t load your subscription.');
    expect(dialog.querySelectorAll('[data-limit-row]')).toHaveLength(COMPARED.length);
    expect(
      within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Upgrade to Pro' }).disabled,
    ).toBe(true);
    service.down = false;
    fireEvent.click(within(alert).getByRole('button', { name: 'Try Again' }));
    await waitFor(() =>
      expect(
        within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Upgrade to Pro' }).disabled,
      ).toBe(false),
    );
    expect(calls.filter((call) => call.path === '/me')).toHaveLength(2);
  });

  it('Not Now closes it', async () => {
    const { dialog } = await openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Not Now' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
