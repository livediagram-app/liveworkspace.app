// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatPrice, LIMIT_ROWS, PRICES } from '@liveworkspace/subscription';
import {
  formatDay,
  preloadUpgradeDialog,
  SubscriptionProvider,
} from '@liveworkspace/subscription-ui';
import {
  meResponse,
  personal,
  serviceFetch,
  setProForTests,
  summary,
  team,
  tokenOf,
  type Service,
} from '@liveworkspace/subscription-ui/testing';
import type { AccountKnown } from '@liveworkspace/subscription-ui';
import sitemap from '@/app/sitemap';
import PricingRoute from '@/app/pricing/page';
import CheckoutRoute from '@/app/subscription/checkout/page';
import BillingRoute from '@/app/subscription/billing/page';
import { Footer } from '../Footer';
import { Header } from '../Header';
import { PricingComparison } from './PricingComparison';
import { PricingTiers, standingSentence } from './PricingTiers';

// The pricing page (liveworkspace/docs/specs/019-subscription/subscription.md "The pricing page", "The flag").

vi.mock('@/components/AccountControl', () => ({ AccountControl: () => null }));
// New Space's dialog, standing in for the Explorer's: Create makes the space the test names.
const madeTeam = vi.hoisted(() => ({ id: 'team_new', name: 'New Crew' }));
vi.mock('./PricingNewSpace', () => ({
  // As the real one: made, it tells the page, then closes.
  default: ({
    onMade,
    onClose,
  }: {
    onMade: (team: { id: string; name: string }) => Promise<void>;
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label="New Space">
      <button type="button" onClick={() => void onMade(madeTeam).then(onClose)}>
        Create Space
      </button>
      <button type="button" onClick={onClose}>
        Cancel New Space
      </button>
    </div>
  ),
}));
// My Work's AI key, as Settings › AI keeps it: none unless a test sets one.
const aiKey = vi.hoisted(() => ({
  answer: { ok: true, data: { myWork: { key: null } } } as unknown,
}));
vi.mock('@/lib/account-api', () => ({ accountApi: vi.fn(async () => aiKey.answer) }));

// The dialogs' chunks are in before the tests, Choose a Space's (GetPro.tsx) too: a first import can outlast a wait's
// one second on a busy machine.
beforeAll(async () => {
  await Promise.all([preloadUpgradeDialog(), import('./PricingSpaceDialog')]);
}, 60_000);
beforeEach(() => setProForTests(true));
afterEach(() => {
  cleanup();
  setProForTests(null);
});

function pricing(service: Service, account: AccountKnown) {
  const { fetcher, calls } = serviceFetch(service);
  const navigate = vi.fn();
  render(
    <SubscriptionProvider
      getToken={tokenOf(account === 'in' ? 'tok' : null)}
      fetch={fetcher}
      navigate={navigate}
      account={account}
    >
      <PricingTiers account={account} />
      <PricingComparison account={account} />
    </SubscriptionProvider>,
  );
  const card = (tier: string) =>
    document.querySelector(`section[aria-labelledby="tier-${tier}"]`) as HTMLElement;
  return { calls, navigate, card };
}

const gbp = (amount: number) => formatPrice(amount, 'GBP');

// Waits here poll a cheap lookup (a selector, a card's text), never a role query over the page: the page is about
// 1,600 nodes, a role query over it costs around 100 ms on a busy machine against the wait's 50 ms poll, and polls
// run back to back leave the render they wait for no time. The role is asserted once the wait is over.

/** The comparison table, found by selector for use inside a wait. */
const comparison = () => document.querySelector('[role="table"]') as HTMLElement;

/** The page's alert, once it is shown. */
async function shownAlert(): Promise<HTMLElement> {
  await waitFor(() => expect(document.querySelector('[role="alert"]')).not.toBeNull());
  return screen.getByRole('alert');
}

describe('with Pro off', () => {
  beforeEach(() => setProForTests(false));

  it('the pricing, checkout and billing pages are not found', () => {
    for (const Route of [PricingRoute, CheckoutRoute, BillingRoute]) {
      expect(() => Route()).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
    }
  });

  it('there is no Pricing link in the header, the footer or the sitemap', () => {
    expect(renderToStaticMarkup(<Header account={false} />)).not.toContain('Pricing');
    expect(renderToStaticMarkup(<Footer />)).not.toContain('Pricing');
    expect(sitemap().map((entry) => entry.url)).not.toContain(
      'https://www.liveworkspace.app/pricing',
    );
  });
});

describe('with Pro on', () => {
  it('the three pages are there, and Pricing is in the header, the footer and the sitemap', () => {
    for (const Route of [PricingRoute, CheckoutRoute, BillingRoute]) {
      expect(() => Route()).not.toThrow();
    }
    // In the header Pricing is a row of the Product menu (site.md "The header"; its rows: HeaderMenus.test.tsx).
    expect(renderToStaticMarkup(<Header account={false} />)).toContain(
      'data-header-menu="Product"',
    );
    expect(renderToStaticMarkup(<Footer />)).toMatch(/<a href="\/pricing"[^>]*>Pricing<\/a>/);
    expect(sitemap().map((entry) => entry.url)).toContain('https://www.liveworkspace.app/pricing');
  });
});

describe('the pricing page, signed out', () => {
  it('shows Free and Pro with the service’s price, and asks for nothing but the prices', async () => {
    const { calls, card } = pricing({}, 'out');
    await waitFor(() => expect(card('pro').textContent).toContain(gbp(PRICES.GBP)));
    expect(card('free').textContent).toContain(`${gbp(0)}always`);
    expect(card('pro').textContent).toContain(`${gbp(PRICES.GBP)}a member a month`);
    expect(document.querySelectorAll('section[aria-labelledby^="tier-"]')).toHaveLength(2);
    expect(within(card('pro')).getByRole('heading', { name: 'Pro' })).toBeTruthy();
    // Pro's card carries the Pro badge; Free's does not.
    expect(within(card('pro')).getByRole('img', { name: 'Pro' })).toBeTruthy();
    expect(within(card('free')).queryByRole('img', { name: 'Pro' })).toBeNull();
    // No minimum is a fact, not a line on the page (Thomas).
    expect(document.body.textContent).not.toMatch(/minimum|for Teams|for Individuals/i);
    expect(screen.getByRole('link', { name: 'About Organisations' }).getAttribute('href')).toBe(
      '/organisations',
    );
    expect(calls).toEqual([{ path: '/prices', method: 'GET', auth: null, body: null }]);
  });

  it('Get Pro signs in and comes back to Choose a Space; Start Free signs up and lands in My Work', () => {
    const { card } = pricing({}, 'out');
    const href = (tier: string, name: string) =>
      within(card(tier)).getByRole('link', { name }).getAttribute('href')!;
    expect(href('pro', 'Get Pro')).toContain('/sign-in?');
    expect(href('pro', 'Get Pro')).toContain(encodeURIComponent('/pricing?get-pro=1'));
    expect(href('free', 'Start Free')).toContain('/sign-up?');
    expect(href('free', 'Start Free')).toContain(encodeURIComponent('/explorer/all'));
    expect(href('free', 'Start Free')).not.toContain('pricing');
  });

  it('the comparison has every compared row and no usage column, with the way to see your own', () => {
    pricing({}, 'out');
    const table = screen.getByRole('table', { name: 'What each tier allows' });
    expect(table.querySelectorAll('[data-limit-row]')).toHaveLength(
      LIMIT_ROWS.filter((row) => row.compared !== false).length,
    );
    // Largest Image is the same on every tier, so it is not compared (owner, 2026-11-23).
    expect(table.querySelector('[data-limit-row="imageMaxBytes"]')).toBeNull();
    // Google Drive sync is Pro's on every space (Work Tracker 2069): Free, then Pro.
    const drive = table.querySelector('[data-limit-row="driveSync"]') as HTMLElement;
    expect(
      within(drive)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['Not included', 'Included']);
    expect(within(table).queryByRole('columnheader', { name: 'Your Usage Now' })).toBeNull();
    const link = screen.getByRole('link', { name: 'Compare Your Usage' });
    expect(link.getAttribute('href')).toContain(encodeURIComponent('/pricing'));
  });
});

describe('the pricing page, signed in', () => {
  const byoCell = (table: HTMLElement) =>
    within(table.querySelector('[data-limit-row="ownAiKey"]') as HTMLElement).getAllByRole(
      'cell',
    )[0]!.textContent;

  it('says whether My Work has an AI key in the Bring Your Own AI row', async () => {
    aiKey.answer = {
      ok: true,
      data: { myWork: { key: { provider: 'anthropic', model: 'm', hint: 'x', setAt: 1 } } },
    };
    pricing({}, 'in');
    const table = screen.getByRole('table', { name: 'What each tier allows' });
    await waitFor(() => expect(byoCell(table)).toBe('Configured'));
    cleanup();
    aiKey.answer = { ok: true, data: { myWork: { key: null } } };
    pricing({}, 'in');
    await waitFor(() => expect(byoCell(comparison())).toBe('Not Configured'));
    cleanup();
    // The account API could not say: the cell stays quiet rather than guess.
    aiKey.answer = { ok: false, status: 503, error: 'unavailable' };
    pricing({}, 'in');
    await waitFor(() => expect(byoCell(comparison())).toBe('Not applicable'));
    expect(screen.getByRole('table', { name: 'What each tier allows' })).toBe(comparison());
    aiKey.answer = { ok: true, data: { myWork: { key: null } } };
  });

  // Choose a Space, once open (a cheap selector to wait on; its role asserted after).
  const chooser = async () => {
    await waitFor(() => expect(document.querySelector('[data-space-choices]')).not.toBeNull());
    return screen.getByRole('dialog', { name: 'Choose a Space' });
  };
  const choice = (id: string) =>
    document.querySelector(`[data-space-choice="${id}"]`) as HTMLElement;
  const checked = (id: string) => within(choice(id)).getByRole<HTMLInputElement>('radio').checked;
  const open = async (card: (tier: string) => HTMLElement) => {
    const button = within(card('pro')).getByRole('button', { name: 'Get Pro' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.pointerEnter(button);
    fireEvent.focus(button);
    fireEvent.click(button);
    return chooser();
  };

  it('shows the person’s own space’s usage, and Free’s button opens it', async () => {
    const { card } = pricing({}, 'in');
    await waitFor(() => expect(screen.getByText('Comparing your own space’s usage')).toBeTruthy());
    const table = screen.getByRole('table', { name: 'What each tier allows' });
    expect(within(table).getByRole('columnheader', { name: 'Your Usage Now' })).toBeTruthy();
    const runs = table.querySelector('[data-limit-row="automationRunsPerMonth"]') as HTMLElement;
    await waitFor(() =>
      expect(within(runs).getAllByRole('cell')[0]!.textContent).toBe('205 of 250 this month'),
    );
    expect(
      within(card('free')).getByRole('link', { name: 'Open Your Space' }).getAttribute('href'),
    ).toBe('/explorer/all');
    // What Get Pro agrees to, under the cards, before the checkout (Work Tracker 1953).
    expect(document.querySelector('[data-terms-consent]')?.textContent).toBe(
      'By continuing you agree to the Terms of Use and Privacy Policy.',
    );
  });

  it('Get Pro opens Choose a Space: My Work and every space with its members and price, then its checkout', async () => {
    const { calls, navigate, card } = pricing(
      {
        me: meResponse({
          teams: [team('t:team_garden', 'Garden Club', 'admin', 'free', { members: 8 })],
        }),
      },
      'in',
    );
    const dialog = await open(card);
    expect(checked('mine')).toBe(true);
    // One member is charged for one, and eight for eight.
    expect(choice('mine').textContent).toContain(`Just you, ${gbp(PRICES.GBP)} a month`);
    expect(choice('team_garden').textContent).toContain(
      `8 members, ${gbp(PRICES.GBP * 8)} a month`,
    );
    expect(
      within(dialog).getByRole('button', { name: `Get Pro for ${gbp(PRICES.GBP)} a Month` }),
    ).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
    // The modal covers the page's own line, so it says the terms by its button too.
    expect(within(dialog).getByRole('link', { name: 'Terms of Use' }).getAttribute('href')).toMatch(
      /\/terms$/,
    );
    fireEvent.click(within(choice('team_garden')).getByRole('radio'));
    fireEvent.click(
      within(dialog).getByRole('button', { name: `Get Pro for ${gbp(PRICES.GBP * 8)} a Month` }),
    );
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.find((call) => call.path === '/checkout')!.body).toMatchObject({
      owner: 't:team_garden',
    });
  });

  it('back from signing in with Get Pro pressed, Choose a Space stands open, once', async () => {
    window.history.replaceState(null, '', '/pricing?get-pro=1');
    pricing({}, 'in');
    await chooser();
    await waitFor(() => expect(window.location.search).toBe(''));
    window.history.replaceState(null, '', '/');
  });

  // Where a Free Plan badge leads (Work Tracker 2104): the space in the address is the one chosen.
  describe('with a space in the address', () => {
    const at = (space: string) =>
      window.history.replaceState(null, '', `/pricing?currency=GBP&get-pro=1&space=${space}`);
    afterEach(() => window.history.replaceState(null, '', '/'));
    const me = meResponse({
      teams: [
        team('t:team_garden', 'Garden Club', 'admin'),
        team('t:team_choir', 'Choir', 'member'),
      ],
    });

    it('starts on that space for its admin, ready for its checkout, and leaves the address', async () => {
      at('team_garden');
      const { calls, navigate } = pricing({ me }, 'in');
      const dialog = await chooser();
      expect(checked('team_garden')).toBe(true);
      await waitFor(() => expect(window.location.search).toBe('?currency=GBP'));
      expect(checked('team_garden')).toBe(true);
      fireEvent.click(within(dialog).getByRole('button', { name: /^Get Pro for/ }));
      await waitFor(() => expect(navigate).toHaveBeenCalled());
      expect(calls.find((call) => call.path === '/checkout')!.body).toMatchObject({
        owner: 't:team_garden',
      });
    });

    it('brings that space into view in a long list', async () => {
      const seen: (string | null | undefined)[] = [];
      Element.prototype.scrollIntoView = function (this: Element) {
        seen.push(this.querySelector('[data-space-choice]')?.getAttribute('data-space-choice'));
      };
      try {
        at('team_choir');
        pricing({ me }, 'in');
        await chooser();
        // An effect scrolls to it, which can run after the list is on the page.
        await waitFor(() => expect(seen).toContain('team_choir'));
      } finally {
        delete (Element.prototype as Partial<Element>).scrollIntoView;
      }
    });

    it('puts a keyboard on that space, not on the first in the list', async () => {
      // jsdom lays nothing out, so no control counts as visible to the dialog's focus without this.
      const visible = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get');
      visible.mockImplementation(() => document.body);
      try {
        at('team_choir');
        pricing({ me }, 'in');
        const dialog = await chooser();
        await waitFor(() =>
          expect(document.activeElement).toBe(dialog.querySelector('input:checked')),
        );
      } finally {
        visible.mockRestore();
      }
    });

    it('starts on that space for a member, who is told why and may ask an admin', async () => {
      at('team_choir');
      pricing({ me }, 'in');
      const dialog = await chooser();
      expect(checked('team_choir')).toBe(true);
      expect(dialog.textContent).toContain('Only an admin can subscribe the space');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Ask an Admin' }));
      expect(await screen.findByRole('dialog', { name: 'Ask an Admin About Pro' })).toBeTruthy();
    });

    it('starts on My Work when asked, even where another space would come first', async () => {
      at('mine');
      pricing({ me: { ...me, personal: personal('pro') } }, 'in');
      await chooser();
      expect(checked('mine')).toBe(true);
    });

    it('starts as Get Pro does for a space they are not in, and says nothing of it', async () => {
      at('team_secret');
      pricing({ me }, 'in');
      const dialog = await chooser();
      expect(checked('mine')).toBe(true);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(dialog.textContent).not.toContain('team_secret');
    });

    it('signed out, Get Pro carries the space through signing in, on this site only', () => {
      at(encodeURIComponent('//evil.example&return=x'));
      const { card } = pricing({}, 'out');
      const href = within(card('pro')).getByRole('link', { name: 'Get Pro' }).getAttribute('href')!;
      const back = new URL(href, 'https://www.liveworkspace.app').searchParams.getAll('return');
      expect(back).toEqual(['/pricing?get-pro=1&space=%2F%2Fevil.example%26return%3Dx']);
      cleanup();
      at('team_garden');
      const again = pricing({}, 'out').card('pro');
      expect(within(again).getByRole('link', { name: 'Get Pro' }).getAttribute('href')).toContain(
        encodeURIComponent('/pricing?get-pro=1&space=team_garden'),
      );
    });
  });

  it('manages a space already on Pro, and asks an admin as a member', async () => {
    const { calls, navigate, card } = pricing(
      {
        me: meResponse({
          personal: personal('pro'),
          teams: [
            team('t:team_garden', 'Garden Club', 'member'),
            team('t:team_choir', 'Choir', 'admin', 'pro'),
          ],
        }),
      },
      'in',
    );
    let dialog = await open(card);
    expect(choice('team_choir').textContent).toContain('Already on Pro');
    expect(choice('team_garden').textContent).toContain('Only an admin can subscribe');
    fireEvent.click(within(choice('team_garden')).getByRole('radio'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ask an Admin' }));
    // Choose a Space gives way to Ask an Admin.
    await waitFor(() => expect(document.querySelector('[data-space-choices]')).toBeNull());
    expect(await screen.findByRole('dialog', { name: 'Ask an Admin About Pro' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    dialog = await open(card);
    // It opens on the space last chosen.
    expect(checked('team_garden')).toBe(true);
    fireEvent.click(within(choice('team_choir')).getByRole('radio'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Manage Billing' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.find((call) => call.path === '/portal')!.body).toMatchObject({
      owner: 't:team_choir',
    });
  });

  it('a space its organisation pays for goes to the organisation’s billing', async () => {
    const { card } = pricing(
      {
        me: meResponse({
          teams: [team('t:team_choir', 'Choir', 'admin', 'pro', { paidBy: 'org_1' })],
        }),
      },
      'in',
    );
    const dialog = await open(card);
    fireEvent.click(within(choice('team_choir')).getByRole('radio'));
    expect(dialog.querySelector('[data-space-action]')?.textContent).toBe(
      'Its organisation pays for it, with its other spaces.',
    );
    expect(dialog.querySelector('[data-terms-consent]')).toBeNull();
  });

  it('says why nothing can be pressed for a Pro space’s member, and Cancel closes it', async () => {
    const { card } = pricing(
      { me: meResponse({ teams: [team('t:team_choir', 'Choir', 'member', 'pro')] }) },
      'in',
    );
    const dialog = await open(card);
    fireEvent.click(within(choice('team_choir')).getByRole('radio'));
    expect(dialog.querySelector('[data-space-action]')?.textContent).toBe(
      'Choir is already on Pro.',
    );
    // Nothing to pay for here: no terms line in the modal.
    expect(dialog.querySelector('[data-terms-consent]')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(document.querySelector('[data-space-choices]')).toBeNull());
  });

  it('shows a checkout that would not open, in the modal, free to try again', async () => {
    const { card, navigate } = pricing(
      { refuse: { status: 409, error: 'already_subscribed' } },
      'in',
    );
    const dialog = await open(card);
    const go = () =>
      within(dialog).getByRole<HTMLButtonElement>('button', { name: /^Get Pro for/ });
    fireEvent.click(go());
    await waitFor(() => expect(dialog.querySelector('[role="alert"]')).not.toBeNull());
    expect(dialog.querySelector('[role="alert"]')!.textContent).toContain(
      'This is already subscribed.',
    );
    expect(go().disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('Create a New Space makes one, then comes back with it chosen for its checkout', async () => {
    const service: Service = { me: meResponse() };
    const { calls, navigate, card } = pricing(service, 'in');
    let dialog = await open(card);
    // Cancelled, New Space gives Choose a Space back.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create a New Space' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel New Space' }));
    dialog = await chooser();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create a New Space' }));
    // The space made: the service now lists it, and Choose a Space comes back with it chosen.
    service.me = meResponse({
      teams: [
        team('t:team_other', 'Other', 'admin', 'free', { members: 2 }),
        team('t:team_new', 'New Crew', 'admin', 'free', { members: 1 }),
      ],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Create Space' }));
    await waitFor(() => expect(choice('team_new')).not.toBeNull());
    expect(checked('team_new')).toBe(true);
    dialog = await chooser();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Get Pro for/ }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.find((call) => call.path === '/checkout')!.body).toMatchObject({
      owner: 't:team_new',
    });
  });

  it('a subscriber is told where their subscription stands, in the line under the cards', async () => {
    const day = Date.UTC(2026, 11, 20);
    const line = () => document.querySelector('[data-standing]');
    // A visitor's line, which a subscriber's replaces in place: the page does not move.
    pricing({}, 'out');
    expect(line()).toBeNull();
    expect(screen.getByText(/Monthly, with no yearly commitment/)).toBeTruthy();
    cleanup();

    expect(standingSentence(summary('p:user_ada', 'pro', { periodEnd: day }))).toBe(
      `Pro in your own space renews on ${formatDay(day)}. Cancel any time in Manage Billing.`,
    );
    expect(
      standingSentence(summary('p:user_ada', 'pro', { state: 'cancelling', periodEnd: day })),
    ).toBe(`Pro in your own space ends on ${formatDay(day)}. Keep it in Manage Billing.`);
    expect(standingSentence(summary('p:user_ada', 'pro', { periodEnd: null }))).toBeNull();
    expect(standingSentence(summary('p:user_ada', 'free'))).toBeNull();
    expect(
      standingSentence(summary('p:user_ada', 'pro', { state: 'ended', periodEnd: day })),
    ).toBeNull();

    pricing(
      {
        me: meResponse({
          personal: personal('pro', { state: 'past_due', graceEnds: day }),
        }),
      },
      'in',
    );
    await waitFor(() => expect(line()).not.toBeNull());
    expect(line()!.getAttribute('data-standing')).toBe('past_due');
    expect(line()!.textContent).toBe(
      `The payment for Pro in your own space failed. It stays on until ${formatDay(day)}: update your payment in Manage Billing.`,
    );
    expect(line()!.className).toContain('text-amber-800');
    expect(screen.queryByText(/Monthly, with no yearly commitment/)).toBeNull();
  });

  it('before the page knows who is here it is the signed-out page, with no usage column to drop again', () => {
    const { calls, card } = pricing({}, 'checking');
    expect(within(card('pro')).getByRole('link', { name: 'Get Pro' })).toBeTruthy();
    expect(within(card('free')).getByRole('link', { name: 'Start Free' })).toBeTruthy();
    expect(
      within(screen.getByRole('table')).queryByRole('columnheader', { name: 'Your Usage Now' }),
    ).toBeNull();
    expect(calls).toEqual([]);
  });

  it('a subscription that cannot be read says so, with the way to try again', async () => {
    const service: Service = { down: true };
    const { calls, card } = pricing(service, 'in');
    const alert = await shownAlert();
    expect(alert.textContent).toContain('Couldn’t load your subscription');
    expect(
      within(card('pro')).getByRole<HTMLButtonElement>('button', { name: 'Get Pro' }).disabled,
    ).toBe(true);
    service.down = false;
    fireEvent.click(within(alert).getByRole('button', { name: 'Try Again' }));
    await waitFor(() =>
      expect(
        within(card('pro')).getByRole<HTMLButtonElement>('button', { name: 'Get Pro' }).disabled,
      ).toBe(false),
    );
    expect(calls.filter((call) => call.path === '/me')).toHaveLength(2);
  });
});
