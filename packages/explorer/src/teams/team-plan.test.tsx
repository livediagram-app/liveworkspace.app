// @vitest-environment jsdom
// liveworkspace/docs/specs/019-subscription/subscription.md "A team's page in the Explorer": the team's plan on its
// card, and the one action whoever is looking may take.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { TeamMember } from '../data/teams';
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
  render(withPro(<TeamPlan teamId={TEAM_ID} members={members} />, fetcher));
  return calls;
}

const person = (id: string, name: string, status: TeamMember['status'] = 'joined'): TeamMember => ({
  id,
  userId: status === 'joined' ? `user_${id}` : null,
  email: `${id}@x.test`,
  name: status === 'joined' ? name : null,
  role: 'member',
  status,
});
const members = [
  person('ada', 'Ada Byron'),
  person('ben', 'Ben Hart'),
  person('cat', 'Cat Ash', 'invited'),
];

const row = () => document.querySelector('[data-team-plan]');

describe('TeamPlan', () => {
  it('offers a Free team’s admin Upgrade to Pro, for this space', async () => {
    show({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }) });
    // Who is in it and who is asked both take a place, in words and in the picture.
    await screen.findByText('Free · 3 of 5 places');
    const marks = [...document.querySelectorAll('[data-place]')];
    expect(marks.map((m) => m.getAttribute('data-place'))).toEqual(['invited', 'empty', 'empty']);
    expect(document.querySelector('[data-picture="quiet"]')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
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
    await screen.findByText('3 seats');
    expect(screen.getByText('PRO')).toBeTruthy();
    expect(document.querySelector('[data-picture="calm"]')).toBeTruthy();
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
    await screen.findByText('1 seat');
    fireEvent.click(screen.getByRole('button', { name: 'Manage Billing' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Manage Billing' })).toBeTruthy();
  });

  // subscription.md "Whose card pays": our own billing page, when somebody else's card pays.
  it('opens its billing page for an admin whose card does not pay, and not for a member', async () => {
    const payer = {
      who: 'other',
      name: 'Ada Byron',
      left: false,
      manage: false,
      addCard: true,
      cancel: true,
      chargedFrom: null,
      takenOn: false,
    } as const;
    const calls = show({
      me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin', 'pro', { payer })] }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Manage Billing' }));
    expect(await screen.findByRole('dialog', { name: 'Billing for Garden' })).toBeTruthy();
    expect(calls.some((c) => c.path === '/portal')).toBe(false);
    cleanup();
    show({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'member', 'pro', { payer })] }) });
    await screen.findByText('3 seats');
    expect(screen.queryByRole('button', { name: 'Manage Billing' })).toBeNull();
  });

  // subscription.md "Whose card pays".
  it('says whose card pays, and offers Add a Card once they have left', async () => {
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
      render(withPro(<TeamPlan teamId={TEAM_ID} members={members} />, fetcher));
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
  });

  it('gives a subscribed team’s member the plan and no button', async () => {
    show({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'member', 'pro')] }) });
    await screen.findByText('3 seats');
    expect(screen.getByText('PRO')).toBeTruthy();
    expect(document.querySelector('[data-picture="calm"]')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('draws nothing for a team the service does not list, when it can’t answer, or with Pro off', async () => {
    show({ me: meResponse({ teams: [] }) });
    await waitFor(() => expect(row()).toBeNull());
    cleanup();
    show({ down: true });
    await waitFor(() => expect(row()).toBeNull());
    cleanup();
    setProForTests(false);
    show({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }) });
    expect(row()).toBeNull();
  });

  it('holds its place, with nothing to press, while the service answers', async () => {
    show({ me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }) });
    expect(row()?.getAttribute('data-team-plan')).toBe('loading');
    expect(screen.queryByRole('button')).toBeNull();
    await screen.findByText('Free · 3 of 5 places');
  });

  it('warns on its picture’s ground when a payment failed, in words too', async () => {
    show({
      me: meResponse({
        teams: [
          team(GARDEN, 'Garden', 'admin', 'pro', {
            state: 'past_due',
            graceEnds: Date.UTC(2027, 1, 10),
            payer: {
              who: 'other',
              name: 'Ada Byron',
              left: false,
              manage: false,
              addCard: false,
              chargedFrom: null,
              takenOn: false,
            },
          }),
        ],
      }),
    });
    expect(await screen.findByText(/Payment Didn’t Go Through/)).toBeTruthy();
    expect(document.querySelector('[data-picture="warn"]')).toBeTruthy();
  });

  it('draws the first faces and a number for the rest of a big space', async () => {
    const { fetcher } = serviceFetch({
      me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin', 'pro')] }),
    });
    const many = Array.from({ length: 9 }, (_, i) => person(`p${i}`, `Person ${i}`));
    render(withPro(<TeamPlan teamId={TEAM_ID} members={many} />, fetcher));
    expect(await screen.findByText('+3')).toBeTruthy();
    expect(document.querySelector('[data-place]')).toBeNull();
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
