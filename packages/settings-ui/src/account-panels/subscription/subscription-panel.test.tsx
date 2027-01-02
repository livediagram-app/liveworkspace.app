// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  formatPrice,
  formatTierLimit,
  LIMIT_GROUPS,
  LIMIT_ROWS,
  priceList,
  PRICES,
  type MeResponse,
  type OwnerScope,
  type SpacePayer,
  type TeamSubscription,
} from '@liveworkspace/subscription';
import {
  formatDay,
  formatShortDay,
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
import { accountCategories } from '../../account-model';
import { SettingsCategoryTile } from '../../glyphs';
import { SettingsCategoryList } from '../../SettingsCategoryList';
import type { SettingsRow } from '../../model';
import { accountPanels } from '../lazy';
import { bearerSettingsRequest } from '../../request';
import { preloadSubscriptionPanel, subscriptionRows } from './rows';
import { SubscriptionScope } from './SubscriptionScope';
import { SubscriptionTierHint } from './TierHint';

// Settings › Subscription (liveworkspace/docs/specs/019-subscription/subscription.md "What people see"): your spaces
// and your usage, with the banners for a failed renewal and a cancel still running out.

const ME: OwnerScope = 'p:user_ada';
const NORTH: OwnerScope = 't:team_north';
const GARDEN: OwnerScope = 't:team_garden';
const SIDE: OwnerScope = 't:team_side';
const RENEWS = Date.UTC(2026, 11, 20);
const GRACE_ENDS = Date.UTC(2026, 10, 27);

const request = bearerSettingsRequest({ baseUrl: '/api/account', token: async () => 'tok' });

beforeAll(async () => {
  await Promise.all([preloadSubscriptionPanel(), preloadUpgradeDialog()]);
}, 60_000);

beforeEach(() => {
  setProForTests(true);
  localStorage.clear();
});
afterEach(() => {
  setProForTests(null);
  vi.unstubAllGlobals();
});

const renderRow = (row: SettingsRow): ReactNode => (row.kind === 'custom' ? row.render() : null);

/** The category's two cells, as the panel draws them, over the service the test stands in. */
async function panel(service: Service = {}, token: string | null = 'tok') {
  const { fetcher, calls } = serviceFetch(service);
  const navigate = vi.fn();
  render(
    <SubscriptionProvider getToken={tokenOf(token)} fetch={fetcher} navigate={navigate}>
      {subscriptionRows().map((row) => (
        <div key={row.key}>{renderRow(row)}</div>
      ))}
    </SubscriptionProvider>,
  );
  const cell = (name: string) =>
    document.querySelector(`[data-settings-cell="subscription-${name}"]`) as HTMLElement;
  // The cells' own chunk has landed.
  await waitFor(() => expect(cell('spaces').querySelector('[aria-busy].rounded-lg')).toBeNull());
  return { calls, navigate, tier: cell('spaces'), teams: cell('spaces'), usage: cell('usage') };
}

const ready = (tier: HTMLElement) =>
  waitFor(() => expect(tier.querySelector('[data-subscription-tier]')).not.toBeNull());

describe('the Subscription category', () => {
  it('is listed after Profile, with a tile of its own, only with Pro on and a way to the service', () => {
    const base = { all: {}, set: () => {}, identity: { name: 'Ada', email: null, colour: null } };
    const access = { getToken: tokenOf('tok') };
    const ids = (section: Parameters<typeof accountCategories>[0]) =>
      accountCategories(section).map((category) => category.id);
    expect(ids({ ...base, subscription: access }).slice(0, 3)).toEqual([
      'account',
      'subscription',
      'notifications',
    ]);
    expect(ids(base)).not.toContain('subscription');
    const category = accountCategories({ ...base, subscription: access }).find(
      (c) => c.id === 'subscription',
    )!;
    expect(category.label).toBe('Subscription');
    expect(category.rows.map((row) => [row.key, row.section])).toEqual([
      ['subscriptionSpaces', 'Your Spaces'],
      ['subscriptionUsage', 'Your Usage'],
    ]);
    const { container } = render(<SettingsCategoryTile id="subscription" />);
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.firstElementChild!.classList).toContain('bg-slate-900');

    setProForTests(false);
    expect(ids({ ...base, subscription: access })).not.toContain('subscription');
  });

  it('names the tier at the right of its row in the rail, once the service has answered', async () => {
    const base = { all: {}, set: () => {}, identity: { name: 'Ada', email: null, colour: null } };
    const categories = accountCategories({ ...base, subscription: { getToken: tokenOf('tok') } });
    const rail = (service: Service) => {
      const { fetcher } = serviceFetch(service);
      return render(
        <SubscriptionProvider getToken={tokenOf('tok')} fetch={fetcher}>
          <SettingsCategoryList
            categories={[...categories]}
            selected={null}
            onSelect={() => {}}
            variant="sidebar"
          />
        </SubscriptionProvider>,
      );
    };
    const hint = () =>
      screen.getByRole('button', { name: /^Subscription/ }).querySelector('[data-settings-hint]');
    const free = rail({});
    // Nothing is drawn, and no room is kept, until there is a tier to name.
    expect(hint()!.textContent).toBe('');
    await waitFor(() => expect(hint()!.textContent).toBe('Free'));
    free.unmount();
    rail({ me: meResponse({ personal: personal('pro') }) });
    await waitFor(() => expect(hint()!.textContent).toBe('Pro'));
    // No other category carries a hint.
    expect(document.querySelectorAll('[data-settings-hint]')).toHaveLength(1);
  });

  it('with Pro off the hint draws nothing and asks nothing', () => {
    setProForTests(false);
    const { fetcher, calls } = serviceFetch();
    const { container } = render(
      <SubscriptionProvider getToken={tokenOf('tok')} fetch={fetcher}>
        <SubscriptionTierHint />
      </SubscriptionProvider>,
    );
    expect(container.textContent).toBe('');
    expect(calls).toEqual([]);
  });

  it('reaches every host through accountPanels, where the host hands the service in', () => {
    const access = { getToken: tokenOf('tok'), origin: () => 'https://www.liveworkspace.app' };
    expect(accountPanels({ request, subscription: access }).subscription).toBe(access);
    expect('subscription' in accountPanels({ request })).toBe(false);
  });

  it('with Pro off the panel asks the service nothing', async () => {
    setProForTests(false);
    const { fetcher, calls } = serviceFetch();
    vi.stubGlobal('fetch', fetcher);
    const { container } = render(
      <SubscriptionScope access={{ getToken: tokenOf('tok') }}>
        <p>Settings</p>
      </SubscriptionScope>,
    );
    await Promise.resolve();
    expect(container.textContent).toBe('Settings');
    expect(calls).toEqual([]);
  });

  it('mounts its own read where the page has none: one for both cells', async () => {
    const { fetcher, calls } = serviceFetch();
    const seen: string[] = [];
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(input instanceof Request ? input.url : String(input));
      return fetcher(input, init);
    });
    render(
      <SubscriptionScope
        access={{ getToken: tokenOf('tok'), origin: () => 'https://www.liveworkspace.app' }}
      >
        {subscriptionRows().map((row) => (
          <div key={row.key}>{renderRow(row)}</div>
        ))}
      </SubscriptionScope>,
    );
    await waitFor(() => expect(document.querySelector('[data-subscription-tier]')).not.toBeNull());
    expect(calls).toEqual([{ path: '/me', method: 'GET', auth: 'Bearer tok', body: null }]);
    // At the origin the host named, read when the panel was drawn.
    expect(seen).toEqual(['https://www.liveworkspace.app/api/subscription/me']);
  });

  it('uses the page’s own read where it has one, and asks nothing again', async () => {
    const outer = serviceFetch();
    render(
      <SubscriptionProvider getToken={tokenOf('tok')} fetch={outer.fetcher}>
        <SubscriptionScope access={{ getToken: tokenOf('other') }}>
          {subscriptionRows().map((row) => (
            <div key={row.key}>{renderRow(row)}</div>
          ))}
        </SubscriptionScope>
      </SubscriptionProvider>,
    );
    await waitFor(() => expect(document.querySelector('[data-subscription-tier]')).not.toBeNull());
    expect(outer.calls).toEqual([{ path: '/me', method: 'GET', auth: 'Bearer tok', body: null }]);
  });
});

describe('Settings › Subscription, My Work', () => {
  it('Free: what Pro adds, Upgrade to Pro and its price a month', async () => {
    const { tier } = await panel();
    await ready(tier);
    expect(
      tier.querySelector('[data-subscription-tier]')!.getAttribute('data-subscription-tier'),
    ).toBe('free');
    expect(
      within(tier).getByText(`Just you · Free · Pro is ${formatPrice(PRICES.GBP, 'GBP')} a month`),
    ).toBeTruthy();
    expect(within(tier).queryByRole('img')).toBeNull();
    fireEvent.click(within(tier).getByRole('button', { name: 'Upgrade to Pro: My Work' }));
    // The dialog's code is in (beforeAll), so the press itself draws it: nothing to wait for.
    expect(screen.getByRole('dialog', { name: 'One Upgrade, Every App' })).toBeTruthy();
  });

  it('Pro: the badge, the price in the subscription’s own currency, the renewal day and Manage Billing', async () => {
    const me = meResponse({
      personal: personal('pro', { currency: 'USD', amount: 10, periodEnd: RENEWS }),
      // The visitor's own prices are another currency: the subscription's wins.
      prices: priceList('GBP'),
    });
    const { tier, calls, navigate } = await panel({ me });
    await ready(tier);
    expect(within(tier).getByRole('img', { name: 'My Work Is on Pro' })).toBeTruthy();
    expect(
      within(tier).getByText(
        `1 seat · ${formatPrice(10, 'USD')} a month · Renews ${formatDay(RENEWS)}`,
      ),
    ).toBeTruthy();
    expect(within(tier).queryByRole('button', { name: /Upgrade/ })).toBeNull();
    expect(within(tier).queryByRole('status')).toBeNull();
    fireEvent.click(within(tier).getByRole('button', { name: 'Manage Billing: My Work' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.find((call) => call.path === '/portal')!.body).toMatchObject({ owner: ME });
  });

  it('Back from the portal out of the browser’s cache lets Manage Billing go', async () => {
    const me = meResponse({ personal: personal('pro', { periodEnd: RENEWS }) });
    const { tier, navigate } = await panel({ me });
    await ready(tier);
    const button = within(tier).getByRole('button', { name: 'Manage Billing: My Work' });
    fireEvent.click(button);
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    // Left for the portal: busy until the page goes (busy-buttons.md).
    expect(button.getAttribute('aria-busy')).toBe('true');
    // The browser's Back brings the page out of its cache as it was left.
    const shown = new Event('pageshow') as PageTransitionEvent;
    Object.defineProperty(shown, 'persisted', { value: true });
    window.dispatchEvent(shown);
    await waitFor(() => expect(button.getAttribute('aria-busy')).not.toBe('true'));
  });

  it('past due: the banner with the day grace ends, and Update Payment opens the portal', async () => {
    const me = meResponse({
      personal: personal('pro', { state: 'past_due', graceEnds: GRACE_ENDS, periodEnd: RENEWS }),
    });
    const { tier, calls, navigate } = await panel({ me });
    await ready(tier);
    const banner = within(tier).getByRole('status');
    expect(banner.getAttribute('data-callout')).toBe('warning');
    expect(banner.textContent).toContain(': This Month’s Payment Didn’t Go Through');
    // The day the service names: the later of the paid period's end and grace's, never "7 days" by rote.
    expect(banner.textContent).toContain(
      `Pro stays on until ${formatDay(GRACE_ENDS)} while you sort it out.`,
    );
    expect(banner.textContent).not.toContain('7 days');
    fireEvent.click(within(banner).getByRole('button', { name: 'Update Payment: My Work' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.some((call) => call.path === '/portal')).toBe(true);
    // Still Pro while in grace.
    expect(within(tier).getByRole('img', { name: 'My Work Is on Pro' })).toBeTruthy();
  });

  it('cancelling: the banner with the day Pro ends, and Keep Pro opens the portal', async () => {
    const me = meResponse({
      personal: personal('pro', { state: 'cancelling', periodEnd: RENEWS }),
    });
    const { tier, calls, navigate } = await panel({ me });
    await ready(tier);
    const banner = within(tier).getByRole('status');
    expect(banner.getAttribute('data-callout')).toBe('info');
    expect(banner.textContent).toContain(`: Pro Ends on ${formatDay(RENEWS)}`);
    expect(banner.textContent).toContain('you won’t be charged again');
    expect(within(tier).getByText(new RegExp(`Ends ${formatDay(RENEWS)}$`))).toBeTruthy();
    fireEvent.click(within(banner).getByRole('button', { name: 'Keep Pro: My Work' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.some((call) => call.path === '/portal')).toBe(true);
  });

  const ENDED = Date.UTC(2026, 10, 18);
  const ended = (over: Parameters<typeof summary>[2] = {}) =>
    meResponse({ personal: personal('free', { endedAt: ENDED, ...over }) });

  it('back on Free, as the service says: what changed, nothing deleted, and the way back', async () => {
    const { tier } = await panel({
      me: ended({ usage: { imageStorageBytes: { used: 2_100_000_000 } } }),
    });
    await ready(tier);
    const card = tier.querySelector('[data-back-on-free]') as HTMLElement;
    expect(card.getAttribute('data-back-on-free')).toBe('mine');
    expect(within(card).getByRole('heading', { name: 'You’re Back on Free' })).toBeTruthy();
    expect(card.textContent).toContain('My Work’s Pro has ended. Nothing was deleted.');
    const change = (key: string) =>
      card.querySelector(`[data-lapsed-change="${key}"]`)!.textContent;
    expect(change('runs')).toBe(
      'Automation Runs250 a month across all My Work’s items again, down from 2,000 a member. Rules that send to Slack, Teams or a webhook stay on.Lower Limit',
    );
    expect(change('members')).toContain('Up to 5 again.');
    // Over Free's storage: every image stays, and uploads wait.
    expect(change('images')).toBe(
      'File Storage2.1 GB of 500 MB. Every file stays; uploads pause until My Work is under.Uploads Paused',
    );
    expect(change('history')).toContain('kept for 7 days.');
    expect(
      within(tier)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Go Pro Again', 'Dismiss', 'Upgrade to Pro']);
    fireEvent.click(within(card).getByRole('button', { name: 'Go Pro Again: My Work' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('back on Free: under the storage limit it is only smaller, and Dismiss tells the service', async () => {
    const { tier, calls } = await panel({ me: ended() });
    await ready(tier);
    const card = tier.querySelector('[data-back-on-free]') as HTMLElement;
    expect(card.querySelector('[data-lapsed-change="images"]')!.textContent).toBe(
      'File Storage500 MB again, down from 5 GB a member. Every file stays.Lower Limit',
    );
    fireEvent.click(within(card).getByRole('button', { name: 'Dismiss: My Work' }));
    expect(tier.querySelector('[data-back-on-free]')).toBeNull();
    // The service keeps the word, so another browser says nothing either.
    await waitFor(() =>
      expect(calls.find((call) => call.path === '/ended/dismiss')).toMatchObject({
        method: 'POST',
        body: { owner: ME },
      }),
    );
    // Nothing is kept in this browser.
    expect(localStorage.length).toBe(0);
  });

  it('Free with no word of an ending from the service says nothing of going back', async () => {
    const free = await panel();
    await ready(free.tier);
    expect(free.tier.querySelector('[data-back-on-free]')).toBeNull();
    // Whatever an older build left in this browser is not read.
    localStorage.setItem(`liveworkspace:subscription:paid:${ME}`, 'pro');
    const again = await panel();
    await ready(again.tier);
    expect(again.tier.querySelector('[data-back-on-free]')).toBeNull();
  });

  // Work Tracker 1973: a team's ending is its admins' to read, on the team's row, and one Dismiss is the team's.
  const endedTeam = (role: 'admin' | 'member') =>
    meResponse({
      teams: [
        team(GARDEN, 'Garden', role, 'free', {
          endedAt: ENDED,
          usage: { imageStorageBytes: { used: 900_000_000 } },
        }),
      ],
    });

  it("back on Free for a team: its admin sees what changed, the team's Drive sync paused among it", async () => {
    const { tier, teams } = await panel({ me: endedTeam('admin') });
    await ready(tier);
    // The person's own tier never ended: one card, the space's.
    expect(tier.querySelectorAll('[data-back-on-free]')).toHaveLength(1);
    const row = await waitFor(
      () => teams.querySelector(`[data-subscription-space="team_garden"]`) as HTMLElement,
    );
    const card = row.querySelector('[data-back-on-free]') as HTMLElement;
    expect(card.getAttribute('data-back-on-free')).toBe('team_garden');
    expect(within(card).getByRole('heading', { name: 'Garden Is Back on Free' })).toBeTruthy();
    expect(card.textContent).toContain('Garden’s Pro has ended. Nothing was deleted.');
    const change = (key: string) =>
      card.querySelector(`[data-lapsed-change="${key}"]`)?.textContent;
    expect(change('runs')).toContain(
      'across all the space’s items again, down from 2,000 a member.',
    );
    expect(change('images')).toContain('uploads pause until the space is under.');
    expect(change('drive')).toBe(
      'Google Drive SyncNothing more is copied to the space’s Google Drive folder until Pro is back. The connection, the folder and every file in it stay.Paused',
    );
    expect(change('reader-insights')).toBe(
      'Reader InsightsShared documents show readers from the last 7 days. Readers recorded on Pro are kept for 180 days and show again when Pro is back.Lower Limit',
    );
    fireEvent.click(within(card).getByRole('button', { name: 'Go Pro Again: Garden' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it("back on Free for a team: one admin's Dismiss is the team's, told to the service", async () => {
    const { tier, teams, calls } = await panel({ me: endedTeam('admin') });
    await ready(tier);
    const card = await waitFor(() => teams.querySelector('[data-back-on-free]') as HTMLElement);
    fireEvent.click(within(card).getByRole('button', { name: 'Dismiss: Garden' }));
    expect(teams.querySelector('[data-back-on-free]')).toBeNull();
    await waitFor(() =>
      expect(calls.find((call) => call.path === '/ended/dismiss')).toMatchObject({
        method: 'POST',
        body: { owner: GARDEN },
      }),
    );
    expect(localStorage.length).toBe(0);
  });

  it('back on Free for a team: never shown to a member, who is told only that it is Free', async () => {
    const { tier, teams } = await panel({ me: endedTeam('member') });
    await ready(tier);
    await waitFor(() =>
      expect(teams.querySelector('[data-subscription-space="team_garden"]')).not.toBeNull(),
    );
    expect(teams.querySelector('[data-back-on-free]')).toBeNull();
  });

  it('a refused portal says why, in place', async () => {
    const me = meResponse({ personal: personal('pro') });
    const { tier, navigate } = await panel({
      me,
      refuse: { status: 409, error: 'not_subscribed' },
    });
    await ready(tier);
    fireEvent.click(within(tier).getByRole('button', { name: 'Manage Billing: My Work' }));
    expect((await within(tier).findByRole('alert')).textContent).toContain(
      'My Work: There is no subscription here to manage yet.',
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it('while the service answers, each cell holds its shape', async () => {
    let answer: (me: MeResponse) => void = () => {};
    const pending = new Promise<MeResponse>((resolve) => (answer = resolve));
    const fetcher = (async () =>
      new Response(JSON.stringify(await pending), { status: 200 })) as typeof fetch;
    render(
      <SubscriptionProvider getToken={tokenOf('tok')} fetch={fetcher}>
        {subscriptionRows().map((row) => (
          <div key={row.key}>{renderRow(row)}</div>
        ))}
      </SubscriptionProvider>,
    );
    await waitFor(() =>
      expect(screen.getAllByLabelText('Loading your subscription')).toHaveLength(2),
    );
    answer(meResponse());
    await waitFor(() => expect(document.querySelector('[data-subscription-tier]')).not.toBeNull());
    expect(screen.queryByLabelText('Loading your subscription')).toBeNull();
  });

  it('signed out: says so, and asks nothing', async () => {
    const { tier, usage, calls } = await panel({}, null);
    await waitFor(() => expect(tier.textContent).toContain('Sign in to see your subscription.'));
    expect(usage.textContent).toBe('Shown once you are signed in.');
    expect(calls).toEqual([]);
  });

  it('an unreachable service: one error with Try Again, which reads again', async () => {
    const service: Service = { down: true };
    const { tier, usage, calls } = await panel(service);
    const alert = await within(tier).findByRole('alert');
    expect(alert.textContent).toContain('Couldn’t load your subscription.');
    expect(usage.textContent).toBe('Not loaded.');
    service.down = false;
    fireEvent.click(within(alert).getByRole('button', { name: 'Try Again' }));
    await ready(tier);
    expect(calls.filter((call) => call.path === '/me')).toHaveLength(2);
  });
});

describe('Settings › Subscription, every other space', () => {
  const me = meResponse({
    teams: [
      team(NORTH, 'Northwind Studio', 'admin', 'pro', {
        members: 12,
        seats: 12,
        amount: 72,
        periodEnd: RENEWS,
      }),
      team(GARDEN, 'Garden Club', 'admin'),
      team(SIDE, 'Side Projects', 'member', 'free', { members: 4 }),
    ],
  });
  const row = (teams: HTMLElement, id: string) =>
    teams.querySelector(`[data-subscription-space="${id}"]`) as HTMLElement;

  it('an admin of a subscribed team: its tier, cost and renewal, and Manage Billing', async () => {
    const { tier, teams, calls, navigate } = await panel({ me });
    await ready(tier);
    const north = row(teams, 'team_north');
    expect(within(north).getByRole('img', { name: 'Northwind Studio Is on Pro' })).toBeTruthy();
    expect(north.textContent).toContain(
      `You’re an admin · 12 seats · ${formatPrice(72, 'GBP')} a month · Renews ${formatDay(RENEWS)}`,
    );
    fireEvent.click(
      within(north).getByRole('button', { name: 'Manage Billing: Northwind Studio' }),
    );
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.find((call) => call.path === '/portal')!.body).toMatchObject({ owner: NORTH });
  });

  it('an admin of a team on Free: Upgrade to Pro opens the dialog on it', async () => {
    const { tier, teams } = await panel({ me });
    await ready(tier);
    const garden = row(teams, 'team_garden');
    expect(garden.textContent).toContain(
      `You’re an admin · 6 members · Free · Pro is ${formatPrice(36, 'GBP')} a month`,
    );
    expect(within(garden).queryByRole('img')).toBeNull();
    fireEvent.click(within(garden).getByRole('button', { name: 'Upgrade to Pro: Garden Club' }));
    const dialog = screen.getByRole('dialog', { name: 'One Upgrade, Every App' });
    await waitFor(() =>
      expect(within(dialog).getByRole<HTMLSelectElement>('combobox', { name: 'Space' }).value).toBe(
        GARDEN,
      ),
    );
  });

  // subscription.md "Whose card pays".
  const ENDS = Date.UTC(2027, 1, 10);
  const ada: SpacePayer = {
    who: 'other',
    name: 'Ada Byron',
    left: false,
    manage: false,
    addCard: false,
    chargedFrom: null,
    takenOn: false,
  };
  const paidBy = async (
    payer: SpacePayer,
    role: 'admin' | 'member' = 'admin',
    over: Partial<TeamSubscription> = {},
  ) => {
    const shown = await panel({
      me: meResponse({ teams: [team(GARDEN, 'Garden', role, 'pro', { payer, ...over })] }),
    });
    await screen.findAllByText('Garden');
    const row = document.querySelector(`[data-subscription-space="team_garden"]`) as HTMLElement;
    return { ...shown, row };
  };

  it('names whose card pays to its other admins, who have no billing page to open', async () => {
    const { row } = await paidBy(ada);
    expect(row.textContent).toContain('Ada Byron’s card pays for this space');
    expect(within(row).queryByRole('button')).toBeNull();
    expect(within(row).queryByRole('status')).toBeNull();
  });

  it('gives the payer Manage Billing, and says how to stop to one who is no longer an admin', async () => {
    const you = { ...ada, who: 'you', name: null, manage: true } as const;
    const { row, calls } = await paidBy(you, 'member');
    expect(row.textContent).toContain(
      'Your card pays for this space. Cancel in Manage Billing to stop paying',
    );
    expect(row.textContent).toContain('£18 a month');
    fireEvent.click(within(row).getByRole('button', { name: 'Manage Billing: Garden' }));
    await waitFor(() => expect(calls.some((call) => call.path === '/portal')).toBe(true));
  });

  it('tells one who stayed, no longer its admin, how to stop only where they are no admin at all', async () => {
    const you = { ...ada, who: 'you', name: null, manage: true } as const;
    // The space's organisation is theirs to run, so they are its admin still, and are offered what an admin is.
    const { row } = await paidBy(you, 'admin');
    expect(row.textContent).toContain('Your card pays for this space');
    expect(row.textContent).not.toContain('to stop paying');
    expect(within(row).getByRole('button', { name: 'Manage Billing: Garden' })).toBeTruthy();
  });

  it('after the payer leaves: the day Pro ends, and Add a Card opens a checkout, with the terms', async () => {
    const { row, calls } = await paidBy(
      { ...ada, left: true, addCard: true, chargedFrom: ENDS },
      'admin',
      { state: 'cancelling', periodEnd: ENDS, members: 2 },
    );
    const notice = within(row).getByRole('status');
    expect(notice.textContent).toContain(`Garden: Pro Ends on ${formatDay(ENDS)}`);
    // Under its own row's words, so it isn't read as the row above's.
    expect(row.textContent.indexOf('You’re an admin')).toBeLessThan(
      row.textContent.indexOf('Pro Ends on'),
    );
    expect(notice.textContent).toContain(
      `Ada Byron’s card paid for it and won’t be charged again. Add a card to keep Pro: nothing is charged today, and the first payment is on ${formatDay(ENDS)}.`,
    );
    expect(notice.querySelector('[data-terms-consent]')).not.toBeNull();
    // Its seats stay as they were paid for, so they are not said to be catching up.
    expect(row.textContent).not.toContain('seats update');
    fireEvent.click(within(row).getByRole('button', { name: 'Add a Card: Garden' }));
    await waitFor(() =>
      expect(calls.find((call) => call.path === '/checkout')?.body).toMatchObject({
        owner: GARDEN,
      }),
    );
  });

  it('a payment that failed is the payer’s to put right: another admin is told whom to ask', async () => {
    const { row } = await paidBy(ada, 'admin', { state: 'past_due', graceEnds: GRACE_ENDS });
    expect(within(row).getByRole('status').textContent).toContain(
      'Garden: This Month’s Payment Didn’t Go Through',
    );
    expect(within(row).getByRole('status').textContent).toContain(
      'Ask Ada Byron to update their card in Manage Billing.',
    );
    expect(within(row).queryByRole('button')).toBeNull();
  });

  it('another admin may cancel it, or pay instead, from our own page', async () => {
    const { row, calls } = await paidBy(
      { ...ada, cancel: true, addCard: true, chargedFrom: ENDS },
      'admin',
      { state: 'active' },
    );
    fireEvent.click(within(row).getByRole('button', { name: 'Manage Billing: Garden' }));
    const dialog = await screen.findByRole('dialog', { name: 'Billing for Garden' });
    expect(calls.some((call) => call.path === '/portal')).toBe(false);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel Pro' }));
    const sure = await screen.findByRole('dialog', { name: 'Cancel Pro in Garden?' });
    fireEvent.click(within(sure).getByRole('button', { name: 'Cancel Pro' }));
    await waitFor(() =>
      expect(calls.find((call) => call.path === '/cancel')?.body).toEqual({ owner: GARDEN }),
    );
  });

  it('a member: Ask an Admin, and never the team’s billing', async () => {
    const { tier, teams } = await panel({ me });
    await ready(tier);
    const side = row(teams, 'team_side');
    expect(side.textContent).toContain('You’re a member · 4 members · Free');
    expect(within(side).queryByRole('button', { name: /Upgrade|Manage/ })).toBeNull();
    fireEvent.click(within(side).getByRole('button', { name: 'Ask an Admin: Side Projects' }));
    expect(screen.getByRole('dialog', { name: 'Ask an Admin About Pro' })).toBeTruthy();
  });

  it('an admin of a team on Free is told who asked for Pro, why, when and their note', async () => {
    const asked = Date.UTC(2026, 10, 21, 9);
    const { tier, teams } = await panel({
      me: meResponse({
        teams: [
          team(GARDEN, 'Garden Club', 'admin', 'free', {
            requests: {
              count: 7,
              latest: [
                {
                  name: 'Bea Lee',
                  limit: 'automationRunsPerMonth',
                  note: 'We need more runs.',
                  at: asked,
                },
                { name: null, limit: null, note: null, at: asked - 86_400_000 },
              ],
            },
          }),
          team(NORTH, 'Northwind Studio', 'admin', 'free', {
            requests: {
              count: 1,
              latest: [{ name: 'Cy', limit: null, note: null, at: asked }],
            },
          }),
        ],
      }),
    });
    await ready(tier);
    const garden = row(teams, 'team_garden').querySelector('[data-space-requests]') as HTMLElement;
    expect(garden.tagName).toBe('DETAILS');
    expect((garden as HTMLDetailsElement).open).toBe(false);
    expect(garden.querySelector('summary')!.textContent).toBe('7 members have asked for Pro›');
    // The days are in the reader's locale, so the test words them as this machine's does.
    expect(garden.textContent).toContain(`Bea Lee · Automation Runs · ${formatShortDay(asked)}`);
    expect(garden.textContent).toContain('“We need more runs.”');
    expect(garden.textContent).toContain(`A member · ${formatShortDay(asked - 86_400_000)}`);
    expect(garden.textContent).toContain('and 5 more');
    expect(
      row(teams, 'team_north').querySelector('[data-space-requests] summary')!.textContent,
    ).toBe('Cy asked for Pro›');
  });

  it('a member who asked today is told so beside the team', async () => {
    const askedAt = Date.UTC(2026, 10, 21, 9);
    const { tier, teams } = await panel({
      me: meResponse({
        teams: [team(SIDE, 'Side Projects', 'member', 'free', { askedAt })],
      }),
    });
    await ready(tier);
    const side = row(teams, 'team_side');
    expect(side.querySelector('[data-space-asked]')!.textContent).toBe(
      `You asked on ${formatShortDay(askedAt)}`,
    );
    expect(side.querySelector('[data-space-requests]')).toBeNull();
  });

  it('a member of a subscribed team sees its tier, not its price, and has nothing to press', async () => {
    const { tier, teams } = await panel({
      me: meResponse({
        teams: [team(NORTH, 'Northwind Studio', 'member', 'pro', { amount: 72 })],
      }),
    });
    await ready(tier);
    const north = row(teams, 'team_north');
    expect(north.textContent).toContain('You’re a member · 3 seats · Pro');
    expect(north.textContent).not.toContain(formatPrice(72, 'GBP'));
    expect(north.querySelector('button')).toBeNull();
  });

  it('a subscribed team whose members changed says its seats update within the hour', async () => {
    const { tier, teams } = await panel({
      me: meResponse({
        teams: [
          team(NORTH, 'Northwind Studio', 'member', 'pro', { members: 5, seats: 3 }),
          team('t:team_south', 'South', 'member', 'pro', { members: 3, seats: 3 }),
        ],
      }),
    });
    await ready(tier);
    expect(row(teams, 'team_north').textContent).toContain(
      'You’re a member · 3 seats · Pro · 5 members now, seats update within the hour',
    );
    expect(row(teams, 'team_south').textContent).not.toContain('seats update');
  });

  it('a member is sent a team’s tier and counts alone, and the panel draws that without its billing', async () => {
    // What the service sends someone who is not an admin: no currency, amount, renewal or grace day, on a paid tier.
    const stripped = team(NORTH, 'Northwind Studio', 'member', 'pro', {
      state: 'past_due',
      currency: null,
      amount: null,
      periodEnd: null,
      graceEnds: null,
      usage: { automationRuns: { used: 40 } },
    });
    const { tier, teams } = await panel({ me: meResponse({ teams: [stripped] }) });
    await ready(tier);
    const north = row(teams, 'team_north');
    expect(north.textContent).toContain('You’re a member · 3 seats · Pro');
    expect(north.textContent).not.toMatch(/null|undefined|NaN|Invalid Date/);
    expect(north.textContent).not.toMatch(/Renews|Payment failed|a month/);
    expect(north.querySelector('button')).toBeNull();
  });

  it('a space its organisation pays for names no price, and its billing is the organisation’s page', async () => {
    const { tier, teams, calls } = await panel({
      me: meResponse({ teams: [team(NORTH, 'Northwind', 'admin', 'pro', { paidBy: 'org_1' })] }),
    });
    await ready(tier);
    const north = row(teams, 'team_north');
    expect(north.textContent).toContain('Pro · Paid for by its organisation');
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    fireEvent.click(within(north).getByRole('button', { name: 'Manage Billing: Northwind' }));
    expect(assign).toHaveBeenCalledWith(
      expect.stringContaining('/explorer/organisation?id=org_1&tab=billing'),
    );
    expect(calls.some((call) => call.path === '/portal')).toBe(false);
  });

  it('in no other space: My Work alone', async () => {
    const { tier } = await panel();
    await ready(tier);
    expect(tier.querySelectorAll('li[data-subscription-space]')).toHaveLength(1);
  });
});

describe('Settings › Subscription, your usage', () => {
  it('lists every row from LIMIT_ROWS, grouped, each with its app’s logo', async () => {
    const { tier, usage } = await panel();
    await ready(tier);
    expect(
      [...usage.querySelectorAll('section')].map((section) => ({
        group: section.getAttribute('aria-label'),
        rows: [...section.querySelectorAll('[data-usage-row]')].map((row) =>
          row.getAttribute('data-usage-row'),
        ),
      })),
    ).toEqual(
      LIMIT_GROUPS.map((group) => ({
        group,
        rows: LIMIT_ROWS.filter((row) => row.group === group).map((row) => row.key),
      })),
    );
    for (const row of LIMIT_ROWS) {
      const line = usage.querySelector(`[data-usage-row="${row.key}"]`) as HTMLElement;
      expect(line.textContent).toContain(row.label);
      expect(line.querySelector('svg')).not.toBeNull();
    }
  });

  it('a meter where there is usage, and the limit as words where there is not', async () => {
    const { tier, usage } = await panel();
    await ready(tier);
    const line = (key: string) => usage.querySelector(`[data-usage-row="${key}"]`) as HTMLElement;
    const runs = within(line('automationRunsPerMonth')).getByRole('meter', {
      name: 'Automation Runs',
    });
    expect(runs.getAttribute('aria-valuetext')).toBe('205 of 250 this month');
    // Counted across every item, none named, with the limit on Pro beside it, which needs no key above the list.
    expect(usage.textContent).not.toContain('The grey figure');
    expect(line('automationRunsPerMonth').textContent).toContain('Every app');
    expect(line('automationRunsPerMonth').textContent).not.toContain('per item');
    expect(line('automationRunsPerMonth').textContent).toContain('2,000 a member on Pro');
    // Not counted: the limit in words.
    const history = LIMIT_ROWS.find((row) => row.key === 'historyDays')!;
    expect(within(line('historyDays')).queryByRole('meter')).toBeNull();
    expect(line('historyDays').textContent).toContain(formatTierLimit(history, 'free'));
    // The same on every tier: the figure alone, and nothing about Pro. A picture's own ceiling is never listed.
    expect(line('imageStorageBytes').textContent).toContain('File Storage');
    expect(line('fileMaxBytes').querySelector('[data-usage-value]')?.textContent).toBe('50 MB');
    expect(line('fileMaxBytes').textContent).not.toContain('on Pro');
    expect(line('imageMaxBytes')).toBeNull();
    // Free's 100 a month, none taken yet: a meter like the rest.
    expect(
      within(line('formResponsesPerMonth')).getByRole('meter', { name: 'Form Responses' }),
    ).toBeTruthy();
    expect(usage.querySelector('[data-usage-row="webhookDeliveriesPerMonth"]')).toBeNull();
  });

  it('on Pro: Pro’s limits and no grey figures', async () => {
    const { tier, usage } = await panel({
      me: meResponse({
        personal: personal('pro', {
          usage: { automationRuns: { used: 40 }, emailToBoard: { used: 40 } },
        }),
      }),
    });
    await ready(tier);
    expect(usage.textContent).not.toContain('on Pro');
    expect(usage.textContent).not.toContain('The grey figure');
    const runs = usage.querySelector('[data-usage-row="automationRunsPerMonth"]') as HTMLElement;
    expect(within(runs).getByRole('meter').getAttribute('aria-valuetext')).toBe(
      '40 of 2,000 this month',
    );
    expect(within(runs).queryByRole('button')).toBeNull();
    // Unlimited on Pro: the count alone, no meter to fill.
    const hooks = usage.querySelector('[data-usage-row="emailToBoardPerMonth"]') as HTMLElement;
    expect(within(hooks).queryByRole('meter')).toBeNull();
    expect(hooks.textContent).toContain('40 this month');
  });
});

describe('Settings › Subscription, Show Usage For (Work Tracker 1553)', () => {
  const runs = (usage: HTMLElement) =>
    within(usage.querySelector('[data-usage-row="automationRunsPerMonth"]') as HTMLElement)
      .getByRole('meter')
      .getAttribute('aria-valuetext');

  it('opens on My Work and switches to each space’s usage, and back', async () => {
    const { tier, usage } = await panel({
      me: meResponse({
        teams: [
          team(NORTH, 'North', 'member', 'free', {
            usage: { automationRuns: { used: 12 } },
          }),
          team(GARDEN, 'Garden', 'admin', 'pro', {
            seats: 6,
            usage: { automationRuns: { used: 900 } },
          }),
        ],
      }),
    });
    await ready(tier);
    const select = within(usage).getByLabelText<HTMLSelectElement>('Show Usage For');
    expect([...select.options].map((option) => option.textContent)).toEqual([
      'My Work',
      'North',
      'Garden',
    ]);
    expect(select.value).toBe(ME);
    expect(usage.querySelector('[data-usage-list]')?.getAttribute('data-usage-list')).toBe(ME);
    expect(usage.textContent).toContain(
      'Everything in My Work’s library counts toward these limits.',
    );
    expect(runs(usage)).toBe('205 of 250 this month');

    // A team the person is only a member of: its usage all the same.
    fireEvent.change(select, { target: { value: NORTH } });
    await waitFor(() =>
      expect(usage.querySelector('[data-usage-list]')?.getAttribute('data-usage-list')).toBe(NORTH),
    );
    expect(usage.querySelector('[data-usage-for]')?.getAttribute('data-usage-for')).toBe(
      'team_north',
    );
    expect(usage.textContent).toContain(
      'Everything in North’s library counts toward these limits, shared by everyone in it.',
    );
    expect(runs(usage)).toBe('12 of 250 this month');
    // On Free, what Pro allows beside each row.
    expect(usage.textContent).toContain('on Pro');

    fireEvent.change(select, { target: { value: GARDEN } });
    await waitFor(() =>
      expect(usage.textContent).toContain(
        'Everything in Garden’s library counts toward these limits: each member’s share, pooled across 6 members.',
      ),
    );
    expect(runs(usage)).toMatch(/^900 of /);

    fireEvent.change(select, { target: { value: ME } });
    await waitFor(() =>
      expect(usage.querySelector('[data-usage-list]')?.getAttribute('data-usage-list')).toBe(ME),
    );
  });

  it('shows no selector to someone in no other space', async () => {
    const { tier, usage } = await panel();
    await ready(tier);
    expect(within(usage).queryByLabelText('Show Usage For')).toBeNull();
    expect(usage.querySelector('[data-usage-for]')).toBeNull();
  });
});
