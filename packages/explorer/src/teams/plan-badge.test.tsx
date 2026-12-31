// @vitest-environment jsdom
// The Free Plan badge leads to upgrading its space (liveworkspace/docs/specs/019-subscription/subscription.md "The Free
// Plan badge leads to upgrading", Work Tracker 2104), by role, by place and inside something else pressed.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GARDEN,
  meResponse,
  personal,
  serviceFetch,
  setProForTests,
  team,
  tokenOf,
  type Service,
} from '@liveworkspace/subscription-ui/testing';
import { proOnForTests } from '@liveworkspace/subscription-ui/testing/who';
import { SubscriptionProvider } from '@liveworkspace/subscription-ui/provider';
import { FreePlanBadge, SpacePlanBadge } from './plan-badge';

const onWorkspace = vi.hoisted(() => vi.fn());
vi.mock('../explorer/context', () => ({ useOptionalExplorer: () => ({ onWorkspace }) }));

proOnForTests();
afterEach(() => {
  cleanup();
  onWorkspace.mockReset();
});

const TEAM_ID = GARDEN.slice(2);
const SITE = 'https://www.liveworkspace.app';

function show(
  teamId: string | null,
  service: Service,
  origin = '',
  wrap = (b: React.ReactNode) => b,
) {
  const { fetcher, calls } = serviceFetch(service);
  render(
    <SubscriptionProvider getToken={tokenOf('tok')} fetch={fetcher} origin={origin}>
      {wrap(<SpacePlanBadge teamId={teamId} />)}
    </SubscriptionProvider>,
  );
  return calls;
}
const garden = (role: 'admin' | 'member', tier: 'free' | 'pro' = 'free'): Service => ({
  me: meResponse({ teams: [team(GARDEN, 'Garden', role, tier)] }),
});

describe('the Free Plan badge', () => {
  it('leads a team’s admin to upgrading that team', async () => {
    show(TEAM_ID, garden('admin'));
    const link = await screen.findByRole('link', { name: 'Free Plan: Upgrade Garden to Pro' });
    expect(link.getAttribute('href')).toBe(`/pricing?get-pro=1&space=${TEAM_ID}`);
    expect(link.getAttribute('href')).not.toContain('Garden');
    expect(link.textContent).toBe('Free Plan');
  });

  it('leads a member to the same page, and says an admin is asked', async () => {
    show(TEAM_ID, garden('member'));
    const link = await screen.findByRole('link', {
      name: 'Free Plan: Ask an Admin to Upgrade Garden to Pro',
    });
    expect(link.getAttribute('href')).toBe(`/pricing?get-pro=1&space=${TEAM_ID}`);
  });

  it('leads My Work’s owner to upgrading My Work', async () => {
    show(null, { me: meResponse() });
    const link = await screen.findByRole('link', { name: 'Free Plan: Upgrade My Work to Pro' });
    expect(link.getAttribute('href')).toBe('/pricing?get-pro=1&space=mine');
  });

  it('opens in this tab on liveworkspace.app, and in a new one from an app’s address', async () => {
    show(null, { me: meResponse() });
    const here = await screen.findByRole('link', { name: /^Free Plan/ });
    expect(here.hasAttribute('target')).toBe(false);
    cleanup();
    show(null, { me: meResponse() }, SITE);
    const away = await screen.findByRole('link', {
      name: 'Free Plan: Upgrade My Work to Pro (opens in a new tab)',
    });
    expect(away.getAttribute('href')).toBe(`${SITE}/pricing?get-pro=1&space=mine`);
    expect(away.getAttribute('target')).toBe('_blank');
    expect(away.getAttribute('rel')).toContain('noopener');
  });

  it('inside something else pressed, a press or a key reaches the link alone', async () => {
    const opened = vi.fn();
    show(null, { me: meResponse() }, '', (badge) => (
      <div onClick={opened} onKeyDown={opened}>
        {badge}
      </div>
    ));
    const link = await screen.findByRole('link', { name: /^Free Plan/ });
    // fireEvent answers false when the default (following the link) was prevented.
    link.addEventListener('click', (e) => expect(e.defaultPrevented).toBe(false));
    fireEvent.click(link);
    fireEvent.keyDown(link, { key: 'Enter' });
    expect(opened).not.toHaveBeenCalled();
    expect(onWorkspace.mock.calls).toEqual([['Pro.Badge']]);
  });

  it('is focusable, with a focus ring, hover, pressed and touch styles on the pill itself', async () => {
    show(null, { me: meResponse() });
    const link = await screen.findByRole('link', { name: /^Free Plan/ });
    link.focus();
    expect(document.activeElement).toBe(link);
    for (const part of [
      'touch-target-y',
      'hover:',
      'focus-visible:outline-2',
      'active:',
      'dark:hover:',
    ])
      expect(link.className).toContain(part);
  });

  it('is the Pro badge, and no link, on a paid space; nothing with Pro off', async () => {
    show(TEAM_ID, garden('admin', 'pro'));
    expect(await screen.findByLabelText('Pro')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    cleanup();
    show(null, { me: meResponse({ personal: personal('pro') }) });
    expect(await screen.findByLabelText('Pro')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    cleanup();
    setProForTests(false);
    show(TEAM_ID, garden('admin'));
    await waitFor(() => expect(document.body.textContent).toBe(''));
  });

  it('goes to the view it is given instead, where the space is upgraded there', () => {
    const open = vi.fn();
    render(
      <FreePlanBadge
        teamId={TEAM_ID}
        name="Garden"
        canUpgrade
        look="row"
        inExplorer={{ href: '/explorer/organisation?id=o&tab=billing', open }}
      />,
    );
    const link = screen.getByRole('link', { name: 'Free: Upgrade Garden to Pro' });
    expect(link.getAttribute('href')).toBe('/explorer/organisation?id=o&tab=billing');
    fireEvent.click(link, { metaKey: true });
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(link);
    expect(open).toHaveBeenCalledTimes(1);
  });
});
