// @vitest-environment jsdom
// A space with no files still has its Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"):
// a new team and an empty My Work keep their Dashboard tab after Files (Work Tracker 1895), and their Dashboard's
// address opens it, its cards in their zero states, nothing sending it on to Files.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem, type FakeIndex } from '../../test/fakeClient';
import type { ExplorerView } from '../../views';
import { Explorer } from '../Explorer';
import { teamChanges } from '../../data/teamChanges';

const TEAM = { id: 't1', name: 'Design' };

function page(view: ExplorerView, index: FakeIndex) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      onNavigate={onNavigate}
      itemHref={(i: { id: string }) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[TEAM]}
      view={view}
    />,
  );
  return { onNavigate };
}

const dashboardTab = () => document.querySelector<HTMLElement>('[data-space-tab="dashboard"]');
const toFiles = (onNavigate: ReturnType<typeof vi.fn>) =>
  onNavigate.mock.calls.some(
    ([v]) => (v as ExplorerView).kind === 'all' || (v as { tab?: string }).tab === 'files',
  );

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  teamChanges.reset();
});

describe('a space with no files', () => {
  it('opens an empty My Work’s Dashboard at its address, the second tab after Files', async () => {
    const index = createFakeIndex({});
    const { onNavigate } = page({ kind: 'dashboard' }, index);
    const recent = await screen.findByRole('region', { name: 'Recently Changed' });
    expect(await screen.findByText('Nothing here yet')).toBeTruthy();
    expect(recent.querySelector('[data-empty-state]')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Dashboard', selected: true })).toBeTruthy();
    expect(screen.getAllByRole('tab').map((t) => t.getAttribute('data-space-tab'))).toEqual([
      'files',
      'dashboard',
    ]);
    expect(document.body.textContent).not.toMatch(/NaN|Infinity/);
    await waitFor(() => expect(index.count('listItems')).toBe(1));
    expect(toFiles(onNavigate)).toBe(false);
  });

  it('opens a new team on its Dashboard, a link straight to it included', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    const { onNavigate } = page({ kind: 'team', id: 't1' }, index);
    expect(await screen.findByRole('region', { name: 'Recently Changed' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Dashboard', selected: true })).toBeTruthy();
    await waitFor(() => expect(index.count('listItems')).toBe(1));
    expect(toFiles(onNavigate)).toBe(false);
  });

  it('keeps the Dashboard tab on an empty Files', async () => {
    const index = createFakeIndex({});
    page({ kind: 'all' }, index);
    await waitFor(() => expect(document.querySelector('[data-empty-state]')).not.toBeNull());
    expect(dashboardTab()?.hidden).toBe(false);
    expect(screen.getByRole('tab', { name: 'Dashboard' })).toBeTruthy();
  });

  it('lands an emptied Trash on Files, the first tab', async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { title: 'Binned 1', trashedAt: Date.now() - 1000 })],
    });
    const { onNavigate } = page({ kind: 'trash' }, index);
    fireEvent.click(await screen.findByRole('button', { name: 'Restore Binned 1' }));
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all', {
        replace: true,
      }),
    );
  });

  it('counts nothing in the Trash as a file, and still opens a team on its Dashboard', async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { teamId: 't1', trashedAt: Date.now() - 1000 })],
    });
    const { onNavigate } = page({ kind: 'team', id: 't1' }, index);
    expect(await screen.findByRole('region', { name: 'Recently Changed' })).toBeTruthy();
    expect(toFiles(onNavigate)).toBe(false);
  });
});
