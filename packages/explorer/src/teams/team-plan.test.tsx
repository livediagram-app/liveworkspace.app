// @vitest-environment jsdom
// liveworkspace/docs/specs/019-subscription/subscription.md "A team's page in the Explorer": the team's plan on its
// card, and the one action whoever is looking may take.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { TeamSubscription } from '@liveworkspace/subscription';
import {
  GARDEN,
  meResponse,
  serviceFetch,
  personal,
  setProForTests,
  team,
  type Service,
} from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro } from '@liveworkspace/subscription-ui/testing/who';
import { TeamPlan, SpaceProBadge } from './TeamPlan';
import { TeamUsage } from './page/TeamUsage';

proOnForTests();
afterEach(cleanup);

const TEAM_ID = GARDEN.slice(2);

function show(service: Service) {
  const { fetcher, calls } = serviceFetch(service);
  render(withPro(<TeamPlan teamId={TEAM_ID} />, fetcher));
  return calls;
}

const row = () => document.querySelector('[data-team-plan]');

describe('TeamPlan', () => {
  it('offers a Free team’s admin Upgrade to Pro, for this space', async () => {
    show({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }) });
    await screen.findByText('Free Plan');
    expect(
      screen.getByText('Pro makes room for more people and raises the space’s limits.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Upgrade to Pro' }));
    // The upgrade dialog opens, this space chosen.
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(row()?.getAttribute('data-team-plan')).toBe('free');
  });

  it('offers a Free team’s member Ask an Admin', async () => {
    show({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'member')] }) });
    fireEvent.click(await screen.findByRole('button', { name: 'Ask an Admin' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('names a subscribed team’s tier and seats, with Manage Billing for its admin', async () => {
    const calls = show({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin', 'pro')] }) });
    await screen.findByText('Pro · 3 seats');
    expect(
      screen.queryByText('Pro makes room for more people and raises the space’s limits.'),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Manage Billing' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/portal')).toBe(true));
    const button = screen.getByRole('button', { name: /Manage Billing/ });
    expect(button.getAttribute('aria-busy')).toBe('true');
    // Back from the portal, out of the browser's cache: the button is let go.
    const back = new Event('pageshow');
    Object.defineProperty(back, 'persisted', { value: true });
    act(() => void window.dispatchEvent(back));
    expect(button.getAttribute('aria-busy')).not.toBe('true');
  });

  it('says what the service refused when the portal will not open', async () => {
    show({
      me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin', 'pro', { seats: 1 })] }),
      refuse: { status: 500, error: 'portal_failed' },
    });
    await screen.findByText('Pro · 1 seat');
    fireEvent.click(screen.getByRole('button', { name: 'Manage Billing' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Manage Billing' })).toBeTruthy();
  });

  // subscription.md "Whose card pays".
  it.each(['row', 'card'] as const)(
    'says whose card pays, and offers Add a Card once they have left (%s)',
    async (look) => {
      const ends = Date.UTC(2027, 1, 10);
      const payer = {
        who: 'other',
        name: 'Ada Byron',
        left: false,
        manage: false,
        addCard: false,
        chargedFrom: null,
        takenOn: false,
      } as const;
      const drawn = (over: Partial<TeamSubscription>) => {
        const { fetcher, calls } = serviceFetch({
          me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin', 'pro', over)] }),
        });
        render(withPro(<TeamPlan teamId={TEAM_ID} look={look} />, fetcher));
        return calls;
      };
      drawn({ payer });
      expect(await screen.findByText('Ada Byron’s card pays for this space.')).toBeTruthy();
      expect(screen.queryByRole('button')).toBeNull();
      cleanup();
      const calls = drawn({
        state: 'cancelling',
        periodEnd: ends,
        payer: { ...payer, left: true, addCard: true, chargedFrom: ends },
      });
      fireEvent.click(await screen.findByRole('button', { name: 'Add a Card: Garden' }));
      await waitFor(() => expect(calls.some((c) => c.path === '/checkout')).toBe(true));
    },
  );

  it('gives a subscribed team’s member the plan and no button', async () => {
    show({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'member', 'pro')] }) });
    await screen.findByText('Pro · 3 seats');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('draws nothing for a team the service does not list, before it answers, or with Pro off', async () => {
    show({ me: meResponse({ teams: [] }) });
    await waitFor(() => expect(row()).toBeNull());
    cleanup();
    show({ down: true });
    expect(row()).toBeNull();
    cleanup();
    setProForTests(false);
    show({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }) });
    expect(row()).toBeNull();
  });

  it('the Usage tab lists the team’s usage against its limits, with Pro beside each on Free', async () => {
    const { fetcher } = serviceFetch({
      me: meResponse({
        teams: [
          team(GARDEN, 'Garden', 'member', 'free', { usage: { automationRuns: { used: 40 } } }),
        ],
      }),
    });
    render(withPro(<TeamUsage teamId={TEAM_ID} />, fetcher));
    const list = await waitFor(() => {
      const found = document.querySelector('[data-usage-list]');
      if (!found) throw new Error('not yet');
      return found as HTMLElement;
    });
    expect(list.getAttribute('data-usage-list')).toBe(GARDEN);
    const runs = list.querySelector('[data-usage-row="automationRunsPerMonth"]') as HTMLElement;
    expect(runs.textContent).toContain('40 of 250');
    expect(runs.textContent).toContain('a member on Pro');
    expect(screen.getByText(/counts toward these limits, shared by everyone/)).toBeTruthy();
  });

  it('puts the Pro badge after a subscribed team’s name, and nothing after a Free one’s', async () => {
    const { fetcher } = serviceFetch({
      me: meResponse({ teams: [team(GARDEN, 'Garden', 'member', 'pro')] }),
    });
    render(withPro(<SpaceProBadge teamId={TEAM_ID} />, fetcher));
    expect(await screen.findByLabelText('Pro')).toBeTruthy();
    cleanup();
    // My Work: the person's own Pro.
    const mine = serviceFetch({ me: meResponse({ personal: personal('pro') }) });
    render(withPro(<SpaceProBadge teamId={null} />, mine.fetcher));
    expect(await screen.findByLabelText('Pro')).toBeTruthy();
    cleanup();
    const free = serviceFetch({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }) });
    const { container } = render(withPro(<SpaceProBadge teamId={TEAM_ID} />, free.fetcher));
    await waitFor(() => expect(free.calls.length).toBeGreaterThan(0));
    expect(container.textContent).toBe('');
  });
});
