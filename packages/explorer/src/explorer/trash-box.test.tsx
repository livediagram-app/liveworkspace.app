// @vitest-environment jsdom
// The box at the top of a space's Trash (liveworkspace/docs/specs/004-index/one-explorer.md "The Trash", Work Tracker
// 2193): its days from the space's own plan, empty or not, and Pro's offer inside it for each role on Free.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  meResponse,
  personal,
  serviceFetch,
  setProForTests,
  team,
  type Service,
} from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro } from '@liveworkspace/subscription-ui/testing/who';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';

proOnForTests();
beforeEach(() => localStorage.clear());
afterEach(cleanup);

const DAY = 86_400_000;
const binned = (stay: number, teamId: string | null = null) =>
  makeItem(1, {
    title: 'Binned',
    teamId,
    trashedAt: Date.now() - 1000,
    purgeAt: Date.now() + stay * DAY,
  });

function open(
  service: Service,
  {
    items = [],
    view = { kind: 'trash' },
    extra = {},
  }: {
    items?: ReturnType<typeof binned>[];
    view?: ExplorerView;
    extra?: Partial<React.ComponentProps<typeof Explorer>>;
  } = {},
) {
  const index = createFakeIndex({ items });
  render(
    withPro(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={view}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
        teams={[{ id: 't1', name: 'Design' }]}
        {...extra}
      />,
      serviceFetch(service).fetcher,
    ),
  );
  return index;
}

const box = (days: number) => screen.findByRole('region', { name: `Kept for ${days} Days` });
const offer = () => document.querySelector<HTMLElement>('[data-trash-offer]');
const TEAM: ExplorerView = { kind: 'trash', team: 't1' };

describe('on Free', () => {
  it('offers the person’s own space Pro inside the one box, saying what it changes', async () => {
    open({ me: meResponse() }, { items: [binned(7)] });
    const at = await box(7);
    const see = await within(at).findByRole('button', { name: 'See Pro' });
    expect(within(at).getByRole('heading', { name: '30 Days With Pro' })).toBeTruthy();
    expect(within(at).getByText('What’s in here now gets the longer stay too.')).toBeTruthy();
    // The separate advert is gone, and the space is not named in the tab.
    expect(document.querySelector('[data-pro-note]')).toBeNull();
    expect(screen.getByRole('tabpanel').textContent).not.toContain('My Work');
    fireEvent.click(see);
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('points a team’s member at an admin, and offers its admin Pro', async () => {
    open(
      { me: meResponse({ teams: [team('t:t1', 'Design', 'member')] }) },
      { items: [binned(7, 't1')], view: TEAM },
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Ask an Admin' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'See Pro' })).toBeNull();
    cleanup();
    open(
      { me: meResponse({ teams: [team('t:t1', 'Design', 'admin')] }) },
      { items: [binned(7, 't1')], view: TEAM },
    );
    expect(await screen.findByRole('button', { name: 'See Pro' })).toBeTruthy();
  });

  it('knows its days and its offer with nothing in it, from the space itself', async () => {
    open({ me: meResponse({ teams: [team('t:t1', 'Design', 'member')] }) }, { view: TEAM });
    const at = await box(7);
    expect(within(at).getByText('Three more weeks to change your mind.')).toBeTruthy();
    expect(within(at).getByRole('button', { name: 'Ask an Admin' })).toBeTruthy();
    expect(
      screen.getByText('Delete an item and it waits here for 7 days, so you can restore it.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Empty Trash' })).toBeNull();
  });

  it('keeps the offer’s room, with nothing to press, while the plan is read', async () => {
    const { fetcher } = serviceFetch({ me: meResponse() });
    let go!: () => void;
    const held = new Promise<void>((resolve) => (go = resolve));
    const slow: typeof fetcher = async (...args) => {
      await held;
      return fetcher(...args);
    };
    render(
      withPro(
        <Explorer
          app="liveplanner"
          client={createFakeIndex({ items: [binned(7)] }).client}
          view={{ kind: 'trash' }}
          onNavigate={vi.fn()}
          itemHref={(i) => `/p/${i.id}`}
          onCreate={vi.fn()}
          viewerId="user_me"
          heroHidden
        />,
        slow,
      ),
    );
    await box(7);
    expect(offer()?.getAttribute('data-trash-offer')).toBe('coming');
    expect(within(offer()!).getByRole<HTMLButtonElement>('button').disabled).toBe(true);
    go();
    await waitFor(() => expect(offer()?.getAttribute('data-trash-offer')).toBe('upgrade'));
  });
});

describe('with nothing to offer', () => {
  it('shows a Pro space its 30 days, full or empty', async () => {
    open({ me: meResponse({ personal: personal('pro') }) }, { items: [binned(30)] });
    await box(30);
    expect(await screen.findByRole('button', { name: 'Restore Binned' })).toBeTruthy();
    expect(offer()).toBeNull();
    cleanup();
    open({ me: meResponse({ personal: personal('pro') }) });
    await box(30);
    expect(screen.getByRole('heading', { name: 'Nothing in the Trash' })).toBeTruthy();
    expect(offer()).toBeNull();
  });

  it('shows a guest Free’s days and no offer before they have an account', async () => {
    open(
      { me: meResponse() },
      { extra: { viewerId: 'guest_1', signedIn: false, signInHref: '/sign-in' } },
    );
    await box(7);
    expect(offer()).toBeNull();
    expect(screen.queryByRole('button', { name: /Pro|Admin/ })).toBeNull();
  });

  it('keeps 30 days with Pro off, and names both plans when the plan can’t be read', async () => {
    open({ down: true });
    expect(
      await screen.findByRole('region', { name: 'Kept for 7 days on Free, 30 on Pro' }),
    ).toBeTruthy();
    expect(offer()).toBeNull();
    cleanup();
    setProForTests(false);
    open({ me: meResponse() });
    await box(30);
    expect(offer()).toBeNull();
  });
});
