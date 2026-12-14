// The Files tab's count on a space's page opened straight on another tab (liveworkspace/docs/specs/004-index/
// one-explorer.md "A space's tabs"): /explorer/trash, /explorer/images and /explorer/usage drew Files with no count, so
// the tabs read differently from the same page reached through Files. The space's root is read once to count it.
import type { Folder } from '@liveworkspace/index-client';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';

afterEach(cleanup);

const folder = (id: string, parentId: string | null, teamId: string | null) =>
  ({ id, name: id, parentId, teamId, ownerId: 'u', createdAt: 1, updatedAt: 1 }) satisfies Folder;

// My Work's root: two items and one folder (an item inside it does not count); the team's: one item, two folders.
const index = () =>
  createFakeIndex({
    items: [
      makeItem(1),
      makeItem(2),
      makeItem(3, { folderId: 'f1' }),
      makeItem(4, { teamId: 'team1' }),
    ],
    folders: [
      folder('f1', null, null),
      folder('f2', 'f1', null),
      folder('t1', null, 'team1'),
      folder('t2', null, 'team1'),
    ],
  });

function open(view: ExplorerView, fake = index()) {
  render(
    <Explorer
      app="liveplanner"
      client={fake.client}
      view={view}
      onNavigate={vi.fn()}
      itemHref={(item) => `/plan/${item.id}`}
      onCreate={() => {}}
      teams={[{ id: 'team1', name: 'Design' }]}
      viewerId="u"
      heroHidden
    />,
  );
  return fake;
}

const filesTab = async (count: string) =>
  waitFor(() =>
    expect(screen.getByRole('tab', { name: /^Files/ }).textContent).toBe(`Files${count}`),
  );

describe('the Files tab’s count', () => {
  it('shows on My Work’s Trash opened from its address', async () => {
    open({ kind: 'trash' });
    expect((await screen.findByRole('tab', { name: /Trash/ })).getAttribute('aria-selected')).toBe(
      'true',
    );
    await filesTab('3');
  });

  it('shows on a team’s Trash opened from its address', async () => {
    open({ kind: 'trash', team: 'team1' });
    await filesTab('3');
  });

  it('on Files is the list’s own: no second read', async () => {
    const fake = open({ kind: 'all' });
    await filesTab('3');
    expect(fake.count('listItems')).toBe(1);
  });
});
