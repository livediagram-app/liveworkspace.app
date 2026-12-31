// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SpaceTabs } from './SpaceTabs';
import type { SpaceTab } from './space';

// The Trash tab's drop target, its count, the Archive's and the Assets kinds need the whole Explorer; these tests are about focus
// alone.
vi.mock('../../drag/drag', async (load) => ({
  ...(await load<typeof import('../../drag/drag')>()),
  useTrashTarget: () => ({ state: 'rest', words: null, handlers: {} }),
}));
vi.mock('./hooks', async (load) => ({
  ...(await load<typeof import('./hooks')>()),
  useTrashTabCount: () => 2,
  useArchiveTabCount: () => 0,
  useAssetKinds: () => ['gallery', 'shape-libraries'],
}));
vi.mock('../context', () => ({
  useExplorer: () => ({ view: { kind: 'dashboard' }, navigate: vi.fn() }),
}));

const TABS: SpaceTab[] = ['dashboard', 'files', 'assets', 'trash'];

const tabs = (current: SpaceTab, onTab = vi.fn()) =>
  render(
    <SpaceTabs
      space={{ team: null }}
      label="My Work"
      tabs={TABS}
      current={current}
      onTab={onTab}
    />,
  );

afterEach(cleanup);

describe('SpaceTabs and the arrow keys', () => {
  it('gives focus back to the tab an arrow key moved to when its page draws a new tablist', () => {
    const onTab = vi.fn();
    const first = tabs('dashboard', onTab);
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Dashboard' }), { key: 'ArrowRight' });
    expect(onTab).toHaveBeenLastCalledWith('files');
    // Files is a view of its own: the Dashboard's page, and its tablist, go.
    first.unmount();
    tabs('files');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /Files/ }));
  });

  it('never pulls focus to a tab that was opened by a click', () => {
    const first = tabs('dashboard');
    fireEvent.click(screen.getByRole('tab', { name: /Files/ }));
    first.unmount();
    tabs('files');
    expect(document.activeElement).toBe(document.body);
  });
});
