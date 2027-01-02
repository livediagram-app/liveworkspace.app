// A folder's Back (liveworkspace/docs/specs/004-index/one-explorer.md "The way back", Work Tracker 1634): it opens the
// level above, a folder's parent and then its space's root, whatever lies behind in the browser's history; each step
// is an ordinary navigation (a new history entry), so the browser's own Back still goes the way the person came.
import type { Folder } from '@liveworkspace/index-client';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';

const folder = (id: string, name: string, parentId: string | null, teamId: string | null) =>
  ({ id, name, parentId, teamId, ownerId: 'u', createdAt: 1, updatedAt: 1 }) satisfies Folder;

const FOLDERS = [
  folder('f1', 'Specs', null, null),
  folder('f2', 'Drafts', 'f1', null),
  folder('t1', 'Team Specs', null, 'team1'),
  folder('t2', 'Team Drafts', 't1', 'team1'),
];

function open(view: ExplorerView) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      client={createFakeIndex({ folders: FOLDERS }).client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(item) => `/plan/${item.id}`}
      onCreate={() => {}}
      teams={[{ id: 'team1', name: 'Design' }]}
      viewerId="u"
      heroHidden
    />,
  );
  return onNavigate;
}

async function back(view: ExplorerView) {
  const onNavigate = open(view);
  fireEvent.click(await screen.findByRole('button', { name: 'Back' }));
  return onNavigate;
}

// The browser with somewhere behind: the Navigation API says it can go back, and the history is long.
function withHistory() {
  const historyBack = vi.spyOn(window.history, 'back').mockImplementation(() => {});
  vi.spyOn(window.history, 'length', 'get').mockReturnValue(5);
  vi.stubGlobal('navigation', { canGoBack: true });
  return historyBack;
}

describe('a folder’s Back', () => {
  beforeEach(() => localStorage.setItem('liveworkspace:explorer-view-mode', 'details'));
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens the parent folder, not the browser’s history, when there is history behind', async () => {
    const historyBack = withHistory();
    const onNavigate = await back({ kind: 'folder', id: 'f2' });
    expect(historyBack).not.toHaveBeenCalled();
    // A push (no `replace`), so the browser's Back still returns here.
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'folder', id: 'f1' },
      '/explorer/folder?id=f1',
    );
  });

  it('opens the parent folder on a page opened fresh, with nothing behind', async () => {
    const historyBack = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    const onNavigate = await back({ kind: 'folder', id: 'f2' });
    expect(historyBack).not.toHaveBeenCalled();
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'folder', id: 'f1' },
      '/explorer/folder?id=f1',
    );
  });

  it('from a top-level folder opens My Work, again whatever lies behind', async () => {
    const historyBack = withHistory();
    const onNavigate = await back({ kind: 'folder', id: 'f1' });
    expect(historyBack).not.toHaveBeenCalled();
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'all' }, '/explorer/all');
  });

  it('in a team goes up a folder, then to the team’s page', async () => {
    const historyBack = withHistory();
    const fromNested = await back({ kind: 'team', id: 'team1', folderId: 't2' });
    expect(fromNested).toHaveBeenLastCalledWith(
      { kind: 'team', id: 'team1', folderId: 't1' },
      '/explorer/team?id=team1&folder=t1',
    );
    cleanup();
    const fromTop = await back({ kind: 'team', id: 'team1', folderId: 't1' });
    expect(fromTop).toHaveBeenLastCalledWith(
      { kind: 'team', id: 'team1', tab: 'files' },
      '/explorer/team?id=team1&tab=files',
    );
    expect(historyBack).not.toHaveBeenCalled();
  });

  it('names the level it opens', async () => {
    open({ kind: 'folder', id: 'f2' });
    const button = await screen.findByRole('button', { name: 'Back' });
    // The hover card's words, which the button is described by.
    const described = button.closest('[aria-describedby]')?.getAttribute('aria-describedby');
    expect(document.getElementById(described ?? '')?.textContent).toContain(
      'Opens Specs, the level above.',
    );
  });

  it('is not on a space’s root', async () => {
    open({ kind: 'all' });
    await screen.findByRole('tab', { name: /Files/ });
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });
});
