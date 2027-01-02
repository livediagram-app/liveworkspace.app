// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import { Dialog } from '@liveworkspace/ui';
import { SHEET_OPEN_ATTRIBUTE } from '@liveworkspace/ui/consent-cover';
import { preloadUpgradeDialog } from './SubscriptionProvider';
import { useBilling, useRefreshSubscription, useSubscription } from './hooks';
import { markLeaving, readLeaving, SUBSCRIBED_PARAM } from './return-marker';
import {
  GARDEN,
  ME,
  meResponse,
  personal,
  serviceFetch,
  team,
  withProvider,
} from '../test/fixture';

// subscription.md "Back from the checkout": when the modal shows, when it waits, and that an upgrade is said once.

const WAIT = 900;
const NAME = 'Garden Club Is on Pro';
const paidGarden = () => meResponse({ teams: [team(GARDEN, 'Garden Club', 'admin', 'pro')] });
const freeGarden = () => meResponse({ teams: [team(GARDEN, 'Garden Club', 'admin')] });

function Page() {
  const load = useSubscription();
  const billing = useBilling();
  const refresh = useRefreshSubscription();
  return (
    <>
      <p data-testid="load">{load.status}</p>
      <button onClick={() => void refresh()}>Refresh</button>
      <button onClick={() => void billing?.checkout(GARDEN)}>Pay Garden</button>
      <button onClick={() => void billing?.checkout('o:org_north')}>Pay North</button>
      <button onClick={() => void billing?.organisations?.organisation('org_north')}>
        Read North
      </button>
    </>
  );
}

const north = (tier: 'free' | 'pro') =>
  ({
    owner: 'o:org_north',
    organisationId: 'org_north',
    name: 'Northwind',
    tier,
    teams: [],
  }) as unknown as OrganisationBilling;

const back = () => window.history.replaceState(null, '', `/?${SUBSCRIBED_PARAM}=1`);
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const ready = () => waitFor(() => expect(screen.getByTestId('load').textContent).toBe('ready'));
const pass = (ms = WAIT) => act(() => new Promise<void>((done) => setTimeout(done, ms)));
const shown = (name = NAME) => screen.findByRole('dialog', { name }, { timeout: 5000 });
const none = () => expect(screen.queryByRole('dialog', { name: /on Pro/ })).toBeNull();

beforeAll(() => preloadUpgradeDialog(), 60_000);
beforeEach(back);
afterEach(() => {
  window.history.replaceState(null, '', '/');
  document.documentElement.removeAttribute(SHEET_OPEN_ATTRIBUTE);
  vi.restoreAllMocks();
});

describe('once an upgrade', () => {
  it('closed, it never comes back: not in the page, not on a reload', async () => {
    markLeaving({ owner: GARDEN, kind: 'checkout' });
    const first = render(withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher));
    await shown();
    press('Close');
    none();
    press('Refresh');
    await pass();
    none();
    first.unmount();
    render(withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher));
    await ready();
    await pass();
    none();
  });

  it('a reload while it stands open doesn’t bring it back', async () => {
    markLeaving({ owner: GARDEN, kind: 'checkout' });
    const first = render(withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher));
    await shown();
    first.unmount();
    back();
    render(withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher));
    await ready();
    await pass();
    none();
  });

  it('a second tab holding the same checkout says nothing', async () => {
    markLeaving({ owner: GARDEN, kind: 'checkout' });
    const copied = sessionStorage.getItem('liveworkspace:subscription:leaving')!;
    const first = render(withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher));
    await shown();
    first.unmount();
    // The duplicated tab: its own copy of the session storage, the one local storage.
    sessionStorage.setItem('liveworkspace:subscription:leaving', copied);
    back();
    render(withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher));
    await ready();
    await pass();
    none();
  });

  it('shows under Strict Mode, whose effects run twice', async () => {
    markLeaving({ owner: GARDEN, kind: 'checkout' });
    render(
      <StrictMode>{withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher)}</StrictMode>,
    );
    expect(await shown()).toBeTruthy();
  });

  it('shows after an upgrade that came back to a page with no subscription of its own (the welcome)', async () => {
    window.history.replaceState(null, '', '/');
    markLeaving({ owner: GARDEN, kind: 'checkout' });
    render(withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher));
    expect(await shown()).toBeTruthy();
  });

  it('says nothing for a card added to a space already on Pro', async () => {
    const { fetcher } = serviceFetch({ me: paidGarden() });
    const first = render(withProvider(<Page />, fetcher));
    await ready();
    press('Pay Garden');
    await waitFor(() => expect(readLeaving()).toMatchObject({ owner: GARDEN, paid: true }));
    first.unmount();
    back();
    render(withProvider(<Page />, fetcher));
    await ready();
    await pass();
    none();
  });

  it('a cancelled checkout is forgotten: nothing is said of a payment made later elsewhere', async () => {
    markLeaving({ owner: GARDEN, kind: 'checkout' });
    const first = render(withProvider(<Page />, serviceFetch({ me: freeGarden() }).fetcher));
    await ready();
    await waitFor(() => expect(readLeaving()).toBeNull());
    first.unmount();
    render(withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher));
    await ready();
    await pass();
    none();
  });

  it('a payment confirmed a moment late is said on the next read', async () => {
    markLeaving({ owner: GARDEN, kind: 'checkout' });
    const service = { me: freeGarden() };
    render(withProvider(<Page />, serviceFetch(service).fetcher));
    await ready();
    service.me = paidGarden();
    press('Refresh');
    expect(await shown()).toBeTruthy();
  });
});

describe('when it waits', () => {
  const withDialog = (open: boolean) => (
    <>
      <Page />
      <Dialog open={open} onClose={() => {}} ariaLabel="Choose a Space">
        <button>Pay</button>
      </Dialog>
    </>
  );

  it('never over another dialog: it shows once that has closed', async () => {
    markLeaving({ owner: GARDEN, kind: 'checkout' });
    const { fetcher } = serviceFetch({ me: paidGarden() });
    const { rerender } = render(withProvider(withDialog(true), fetcher));
    await ready();
    await pass();
    none();
    rerender(withProvider(withDialog(false), fetcher));
    expect(await shown()).toBeTruthy();
  });

  it('never over a start panel, and a reload meanwhile keeps it waiting', async () => {
    document.documentElement.setAttribute(SHEET_OPEN_ATTRIBUTE, '');
    markLeaving({ owner: GARDEN, kind: 'checkout' });
    const first = render(withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher));
    await ready();
    await pass();
    none();
    // Coming back to the tab rereads nothing away.
    act(() => void window.dispatchEvent(new Event('focus')));
    first.unmount();
    render(withProvider(<Page />, serviceFetch({ me: paidGarden() }).fetcher));
    await ready();
    await pass();
    none();
    act(() => document.documentElement.removeAttribute(SHEET_OPEN_ATTRIBUTE));
    expect(await shown()).toBeTruthy();
  });
});

describe('an organisation that pays for its teams', () => {
  it('back from its checkout, the same modal names it', async () => {
    const service = { organisations: { org_north: north('free') } };
    const { fetcher } = serviceFetch(service);
    const first = render(withProvider(<Page />, fetcher));
    await ready();
    press('Read North');
    press('Pay North');
    await waitFor(() => expect(readLeaving()).toMatchObject({ owner: 'o:org_north' }));
    first.unmount();
    service.organisations.org_north = north('pro');
    back();
    render(withProvider(<Page />, fetcher));
    const dialog = await shown('Northwind Is on Pro');
    expect(dialog.textContent).toContain('Your teams’ new limits are live in every app.');
  });

  it('cancelled, or a card added to one already on Pro, it says nothing', async () => {
    markLeaving({ owner: 'o:org_north', kind: 'checkout' });
    const cancelled = render(
      withProvider(<Page />, serviceFetch({ organisations: { org_north: north('free') } }).fetcher),
    );
    await ready();
    await waitFor(() => expect(readLeaving()).toBeNull());
    none();
    cancelled.unmount();

    const { fetcher } = serviceFetch({ organisations: { org_north: north('pro') } });
    const first = render(withProvider(<Page />, fetcher));
    await ready();
    press('Read North');
    await pass(50);
    press('Pay North');
    await waitFor(() => expect(readLeaving()).toMatchObject({ paid: true }));
    first.unmount();
    back();
    render(withProvider(<Page />, fetcher));
    await ready();
    await pass();
    none();
  });

  it('one whose billing can’t be read says nothing', async () => {
    markLeaving({ owner: 'o:org_north', kind: 'checkout' });
    render(withProvider(<Page />, serviceFetch().fetcher));
    await ready();
    await pass();
    none();
  });
});

describe('the person’s own space', () => {
  it('says You’re on Pro', async () => {
    markLeaving({ owner: ME, kind: 'checkout' });
    const { fetcher } = serviceFetch({ me: meResponse({ personal: personal('pro') }) });
    render(withProvider(<Page />, fetcher));
    expect(await shown('You’re on Pro')).toBeTruthy();
  });
});
