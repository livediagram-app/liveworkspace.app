// My Work's Usage tab (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs", Work Tracker 1633): after
// Trash at its own address, the person's own usage against their limits in the list Settings shows, and absent where
// usage can't be shown (Pro off, signed out, the service unreachable), its address then giving way to Files.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GARDEN,
  ME,
  meResponse,
  serviceFetch,
  setProForTests,
  personal,
  team,
} from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro, type Who } from '@liveworkspace/subscription-ui/testing/who';
import { createFakeIndex } from '../test/fakeClient';
import { explorerPath, viewFromLocation, type ExplorerView } from '../views';
import { Explorer } from './Explorer';
import { isMyWork, spaceTabOfView } from './space-tabs/space';

proOnForTests();
afterEach(cleanup);

const service = () =>
  serviceFetch({
    me: meResponse({
      personal: personal('free', { usage: { automationRuns: { used: 40 } } }),
      teams: [team(GARDEN, 'Garden', 'admin', 'pro')],
    }),
  });

function open(view: ExplorerView, fetcher = service().fetcher, who: Who = 'owner') {
  const onNavigate = vi.fn();
  render(
    withPro(
      <Explorer
        app="liveplanner"
        client={createFakeIndex().client}
        view={view}
        onNavigate={onNavigate}
        itemHref={(item) => `/plan/${item.id}`}
        onCreate={() => {}}
        viewerId="user_ada"
        heroHidden
      />,
      fetcher,
      who,
    ),
  );
  return onNavigate;
}

const tabNames = () =>
  within(screen.getByRole('tablist', { name: 'My Work' }))
    .getAllByRole('tab')
    .map((tab) => tab.getAttribute('data-space-tab'));

describe('My Work’s Usage tab', () => {
  it('stands in the Admin folder, after Trash’s, and opens its own address', async () => {
    const onNavigate = open({ kind: 'all' });
    const usage = await screen.findByRole('tab', { name: 'Usage' });
    // After the Trash, which shows only while it holds something (Work Tracker 1716): here it holds nothing.
    expect(tabNames().slice(-3)).toEqual(['dashboard', 'admin', 'usage']);
    fireEvent.click(screen.getByRole('tab', { name: 'Admin' }));
    expect(usage.closest('[inert]')).toBeNull();
    fireEvent.click(usage);
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'usage' }, '/explorer/usage');
  });

  it('shows the person’s own usage against their limits, as Settings lists it', async () => {
    open({ kind: 'usage' });
    const tab = await screen.findByRole('tab', { name: 'Usage' });
    expect(tab.getAttribute('aria-selected')).toBe('true');
    const card = await waitFor(() => {
      const found = document.querySelector('[data-space-usage="personal"]');
      expect(found).toBeTruthy();
      return found as HTMLElement;
    });
    // The personal library's line, never a team's, over the shared list of the person's own summary.
    expect(
      within(card).getByText('Everything in My Work’s library counts toward these limits.'),
    ).toBeTruthy();
    expect(card.querySelector('[data-usage-list]')?.getAttribute('data-usage-list')).toBe(ME);
    const runs = card.querySelector('[data-usage-row="automationRunsPerMonth"]') as HTMLElement;
    expect(within(runs).getByText(/40/)).toBeTruthy();
    // Free: what Pro allows beside the row.
    expect(within(runs).getByText(/on Pro$/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'My Work' })).toBeTruthy();
  });

  it('is not there with Pro off, and its address lands on Files', async () => {
    setProForTests(false);
    const { fetcher, calls } = service();
    const onNavigate = open({ kind: 'all' }, fetcher);
    await screen.findByRole('tab', { name: /Files/ });
    expect(screen.queryByRole('tab', { name: 'Usage' })).toBeNull();
    expect(calls).toEqual([]);
    cleanup();
    const fromLink = open({ kind: 'usage' }, fetcher);
    await waitFor(() =>
      expect(fromLink).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all', { replace: true }),
    );
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('is not there signed out, nor when the service can’t be reached', async () => {
    open({ kind: 'all' }, service().fetcher, 'guest');
    await screen.findByRole('tab', { name: /Files/ });
    expect(screen.queryByRole('tab', { name: 'Usage' })).toBeNull();
    cleanup();
    const down = open({ kind: 'usage' }, serviceFetch({ down: true }).fetcher);
    await waitFor(() =>
      expect(down).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all', { replace: true }),
    );
  });

  it('keeps its tab while the service has yet to answer', async () => {
    // A service that never answers: the tab is open, a skeleton under it.
    const pending: typeof fetch = () => new Promise(() => {});
    const onNavigate = open({ kind: 'usage' }, pending);
    const tab = await screen.findByRole('tab', { name: 'Usage' });
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(onNavigate).not.toHaveBeenCalled();
  });
});

describe('My Work’s Usage address', () => {
  it('is /explorer/usage both ways, a tab of My Work', () => {
    expect(explorerPath({ kind: 'usage' })).toBe('/explorer/usage');
    expect(viewFromLocation('/explorer/usage')).toEqual({ kind: 'usage' });
    expect(spaceTabOfView({ kind: 'usage' })).toEqual({ space: { team: null }, tab: 'usage' });
  });

  it('belongs to My Work alone: neither a team nor Offline has it', () => {
    expect(isMyWork({ team: null })).toBe(true);
    expect(isMyWork({ team: 'team_1' })).toBe(false);
    expect(isMyWork({ offline: true })).toBe(false);
  });
});
