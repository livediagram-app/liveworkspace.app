import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IndexError } from '@liveworkspace/index-client';
import { createFakeIndex } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';

// A folder link that no longer leads anywhere (deleted, moved out of reach, a stale bookmark) says so, with the way
// back, rather than "Couldn't load this list. Try again", which no retry ever fixed.
function renderFolder(
  index: ReturnType<typeof createFakeIndex>,
  view: ExplorerView = { kind: 'folder', id: 'gone' },
  trashedOnArrival: { id: string; title: string | null } | null = null,
) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      teams={[{ id: 't1', name: 'Design' }]}
      trashedOnArrival={trashedOnArrival}
      onNavigate={onNavigate}
      itemHref={(item) => `/open/${item.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
    />,
  );
  return { onNavigate };
}

describe('a folder that is gone', () => {
  it('shows Folder not found, an h2 under the pane’s own h1, and no Try Again', async () => {
    const index = createFakeIndex();
    index.fail.set('listItems', new IndexError(404, 'folder_not_found'));
    renderFolder(index);
    expect(await screen.findByRole('heading', { level: 2, name: 'Folder not found' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.queryByText(/Couldn’t load this list/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Back to your files' })).toBeTruthy();
  });

  it('still offers Try Again when the read failed for another reason', async () => {
    const index = createFakeIndex();
    index.fail.set('listItems', new IndexError(500, 'unknown'));
    renderFolder(index);
    expect(await screen.findByText(/Couldn’t load this list/)).toBeTruthy();
    expect(screen.queryByText('Folder not found')).toBeNull();
  });
});

// An editor's delete lands on the folder the item was in (undo-not-confirm.md "Where the open item's delete lands", Work
// Tracker 1896): one gone meanwhile gives way to its space's Files root, the Undo still offered.
describe('a folder an editor’s delete landed on', () => {
  const trashed = { id: 'item-1', title: 'Roadmap' };

  it('gives way to My Work’s Files when the folder is gone, in place of the address, the Undo still offered', async () => {
    const index = createFakeIndex();
    index.fail.set('listItems', new IndexError(404, 'folder_not_found'));
    const { onNavigate } = renderFolder(index, { kind: 'folder', id: 'gone' }, trashed);
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all', { replace: true }),
    );
    expect(await screen.findByText(/Roadmap/)).toBeTruthy();
  });

  it('gives way to the team’s Files when its team folder is gone', async () => {
    const index = createFakeIndex();
    index.fail.set('listItems', new IndexError(404, 'folder_not_found'));
    const { onNavigate } = renderFolder(
      index,
      { kind: 'team', id: 't1', folderId: 'gone' },
      trashed,
    );
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith(
        { kind: 'team', id: 't1', tab: 'files' },
        '/explorer/team?id=t1&tab=files',
        { replace: true },
      ),
    );
  });

  it('stays on a folder that is there', async () => {
    const index = createFakeIndex();
    const { onNavigate } = renderFolder(index, { kind: 'folder', id: 'here' }, trashed);
    expect(await screen.findByText(/Roadmap/)).toBeTruthy();
    await waitFor(() => expect(index.count('listItems')).toBeGreaterThan(0));
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('says Folder not found for a team folder reached any other way', async () => {
    const index = createFakeIndex();
    index.fail.set('listItems', new IndexError(404, 'folder_not_found'));
    const { onNavigate } = renderFolder(index, { kind: 'team', id: 't1', folderId: 'gone' });
    expect(await screen.findByRole('heading', { level: 2, name: 'Folder not found' })).toBeTruthy();
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
