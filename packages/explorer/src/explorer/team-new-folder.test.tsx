// A team's page makes its own folders (one-explorer.md "New Folder", Work Tracker 1659): the Files tab's New, in its
// empty state and in its header, offers New Folder beside New <Kind>, makes the folder in the team's space with its
// name ready to type, and a team the person is not in offers no New at all.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';

const TEAMS = [{ id: 'team_1', name: 'Design' }];

function renderTeam(index: ReturnType<typeof createFakeIndex>, view: ExplorerView) {
  return render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={vi.fn()}
      itemHref={(item) => `https://${item.app}.app/open/${item.id}`}
      onCreate={vi.fn()}
      teams={TEAMS}
    />,
  );
}

const FILES: ExplorerView = { kind: 'team', id: 'team_1', tab: 'files' };
const createFolderCall = (index: ReturnType<typeof createFakeIndex>) =>
  index.calls.find((c) => c.method === 'createFolder')?.args[0];

describe('New Folder on a team’s page', () => {
  beforeEach(() => localStorage.setItem('liveworkspace:explorer-view-mode', 'card'));

  it('offers it in the empty Files tab’s New, and makes the folder in the team, its name ready to type', async () => {
    const index = createFakeIndex();
    renderTeam(index, FILES);
    const empty = (await screen.findByText('No team files yet')).closest<HTMLElement>(
      '[data-empty-state]',
    )!;
    const newButton = await within(empty).findByRole('button', { name: 'New' });
    fireEvent.click(newButton);
    const menu = await screen.findByRole('menu', { name: 'New' });
    expect(within(menu).getByRole('menuitem', { name: 'New Plan' })).toBeTruthy();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'New Folder' }));
    await waitFor(() =>
      expect(createFolderCall(index)).toMatchObject({
        name: 'New Folder',
        parentId: null,
        teamId: 'team_1',
      }),
    );
    // The new folder shows in place, its name field open.
    expect(await screen.findByDisplayValue('New Folder')).toBeTruthy();
  });

  it('calls someone’s shared My Work a space, never a team, when it holds nothing', async () => {
    render(
      <Explorer
        app="liveplanner"
        client={createFakeIndex().client}
        view={{ kind: 'team', id: 'my_user_ada', tab: 'files' }}
        onNavigate={vi.fn()}
        itemHref={(item) => `https://${item.app}.app/open/${item.id}`}
        onCreate={vi.fn()}
        teams={[{ id: 'my_user_ada', name: 'Ada’s My Work' }]}
      />,
    );
    const empty = (await screen.findByText('No files yet')).closest<HTMLElement>(
      '[data-empty-state]',
    )!;
    expect(within(empty).getByText('Files here are open to everyone in the space.')).toBeTruthy();
    expect(screen.queryByText(/team files|in the team/)).toBeNull();
  });

  it('offers it in the header’s New beside the team’s files', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { teamId: 'team_1' })] });
    renderTeam(index, FILES);
    await waitFor(() => expect(document.querySelector('[data-item-card="item-1"]')).toBeTruthy());
    const pane = document.querySelector<HTMLElement>('[data-explorer-view="team"]')!;
    fireEvent.click(within(pane).getByRole('button', { name: /^New/ }));
    const menu = await screen.findByRole('menu', { name: 'Create' });
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'New Folder' }));
    await waitFor(() =>
      expect(createFolderCall(index)).toMatchObject({ parentId: null, teamId: 'team_1' }),
    );
  });

  it('offers no New for a team the person is not in', async () => {
    renderTeam(createFakeIndex(), { kind: 'team', id: 'elsewhere', tab: 'files' });
    expect(await screen.findByText('Team not found')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^New/ })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'New Folder' })).toBeNull();
  });
});
