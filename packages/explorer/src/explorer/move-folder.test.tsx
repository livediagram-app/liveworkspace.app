// Move Folder to another space (one-explorer.md "Move Folder", Work Tracker 2071): the places offered, the second step
// that says what goes and who gains and loses access, each way it can be refused, the move, its Undo, and the page
// following the folder.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError, type Folder } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { movedWords, peopleWords } from '../dialogs/FolderMoveReview';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';
import { EXPANDED_KEY } from './sidebar/expansion';

const folder = (id: string, name: string, over: Partial<Folder> = {}): Folder => ({
  id,
  name,
  parentId: null,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

const TEAMS = [
  { id: 't1', name: 'Design' },
  { id: 't2', name: 'Sales' },
];

function page(index: ReturnType<typeof createFakeIndex>, view: ExplorerView = { kind: 'all' }) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      teams={TEAMS}
      client={index.client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(item) => `/plan/${item.id}`}
      onCreate={() => {}}
      viewerId="user_me"
      heroHidden
    />,
  );
  return onNavigate;
}

const nav = () => screen.getByRole('navigation', { name: 'Sections' });
async function openMove(name: string) {
  fireEvent.contextMenu(await within(nav()).findByRole('treeitem', { name }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Move Folder' }));
  return screen.findByRole('dialog', { name: 'Move to folder' });
}
const press = (dialog: HTMLElement, name: string | RegExp) =>
  fireEvent.click(within(dialog).getByRole('button', { name }));

function launch() {
  const index = createFakeIndex({
    folders: [
      folder('f1', 'Launch'),
      folder('sub', 'Drafts', { parentId: 'f1' }),
      folder('s1', 'Q3', { teamId: 't2' }),
    ],
    items: [makeItem(1, { folderId: 'f1' }), makeItem(2, { folderId: 'sub' })],
  });
  Object.assign(index.folderPlan, {
    files: 412,
    folders: 18,
    gains: { count: 12, names: ['Dan', 'Mia', 'Kai', 'Lou'] },
    loses: { count: 0, names: [] },
  });
  return index;
}
/** The dialog on its second step, for Sales' Q3. */
async function toSales(index: ReturnType<typeof createFakeIndex>, view?: ExplorerView) {
  const onNavigate = page(index, view);
  const dialog = await openMove('Launch');
  press(dialog, /Choose a Space/);
  press(dialog, /^Sales/);
  press(dialog, /^Q3/);
  press(dialog, 'Continue');
  return { dialog, onNavigate };
}
const updates = (index: ReturnType<typeof createFakeIndex>) =>
  index.calls.filter((c) => c.method === 'updateFolder').map((c) => c.args);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(EXPANDED_KEY, JSON.stringify(['my-work']));
});

describe('the places a folder can go', () => {
  it('are My Work and each space, then the folders of the one chosen, never itself or one in it', async () => {
    page(launch());
    const dialog = await openMove('Launch');
    expect(within(dialog).queryByRole('button', { name: /^Launch/ })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: /^Drafts/ })).toBeNull();
    press(dialog, /Choose a Space/);
    for (const name of [/^My Work/, /^Design/, /^Sales/])
      expect(within(dialog).getByRole('button', { name })).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: /^Archived/ })).toBeNull();
    press(dialog, /^Sales/);
    expect(within(dialog).getByRole('button', { name: /^Q3/ })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Continue' })).toBeTruthy();
  });
});

describe('what a move to another space says first', () => {
  it('names where it goes, how much, and who gains and loses access, and moves nothing yet', async () => {
    const index = launch();
    Object.assign(index.folderPlan, { linked: 2, posts: 1, trashed: 3 });
    index.hold.add('planFolderMove');
    const { dialog } = await toSales(index);
    expect(within(dialog).getByText('Checking what will move…')).toBeTruthy();
    expect(
      within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Move Folder' }).disabled,
    ).toBe(true);
    act(() => index.release());
    expect(await within(dialog).findByText('412 files and 18 subfolders go with it')).toBeTruthy();
    const words = dialog.textContent.replace(/[\u2068\u2069]/g, '');
    expect(words).toContain('FromMy Work');
    expect(words).toContain('ToSales, Q3');
    expect(words).toContain('Gains access12 peopleDan, Mia, Kai and 9 more');
    expect(words).toContain('Loses accessNobody');
    expect(words).toContain('2 files have share links. Anyone with one keeps their access.');
    expect(words).toContain('1 Community post will stop showing');
    expect(words).toContain('3 files in the Trash stay in My Work’s Trash.');
    expect(updates(index)).toEqual([]);
  });

  it('says how many people go, and what everyone in the team will read', async () => {
    const index = launch();
    Object.assign(index.folderPlan, { people: 3 });
    const { dialog } = await toSales(index);
    const said = await within(dialog).findByText(/^3 people go with it\./);
    expect(said.textContent.replace(/[\u2068\u2069]/g, '')).toContain(
      'Everyone in Sales, now and in future, will see everything about each of them',
    );
  });

  it('goes back to the places', async () => {
    const { dialog } = await toSales(launch());
    await within(dialog).findByText(/412 files/);
    press(dialog, /Choose a Place/);
    expect(within(dialog).getByRole('button', { name: 'Continue' })).toBeTruthy();
  });

  it('still offers the move when nobody can say who gains or loses access', async () => {
    const index = launch();
    Object.assign(index.folderPlan, { gains: null, loses: null });
    const { dialog } = await toSales(index);
    expect(
      await within(dialog).findByText(/Couldn’t check who gains or loses access/),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Move Folder' }).disabled,
    ).toBe(false);
  });

  it('lists the files that can’t move and why, with no way to move the rest', async () => {
    const index = launch();
    Object.assign(index.folderPlan, {
      blocked: [
        { id: 'x', app: 'livediagram', title: 'Map', reason: 'other_app' },
        { id: 'y', app: 'liveplanner', title: '', reason: 'no_access' },
      ],
      blockedCount: 9,
    });
    const { dialog } = await toSales(index);
    expect(await within(dialog).findByText('9 files can’t be moved')).toBeTruthy();
    const list = within(dialog).getByRole('list', { name: 'Files that can’t be moved' });
    expect(list.textContent).toContain('MapCan only be moved from the Explorer');
    expect(list.textContent).toContain('UntitledYou don’t have access to move it');
    expect(list.textContent).toContain('And 7 more');
    expect(within(dialog).queryByRole('button', { name: 'Move Folder' })).toBeNull();
    press(dialog, 'Cancel');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(updates(index)).toEqual([]);
  });

  it('says when it is more than one move holds', async () => {
    const index = launch();
    Object.assign(index.folderPlan, { files: 5000, tooLarge: true });
    const { dialog } = await toSales(index);
    expect(await within(dialog).findByText(/Move its subfolders one at a time/)).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: 'Move Folder' })).toBeNull();
  });

  it('says why when they are no longer in one of the spaces', async () => {
    const index = launch();
    index.fail.set('planFolderMove', new IndexError(403, 'not_team_member'));
    const { dialog } = await toSales(index);
    expect((await within(dialog).findByRole('alert')).textContent).toContain(
      'You need to be in both',
    );
    expect(within(dialog).queryByRole('button', { name: 'Try Again' })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Move Folder' })).toBeNull();
  });

  it('reads again after a failure', async () => {
    const index = launch();
    index.fail.set('planFolderMove', new IndexError(500, 'internal_error'));
    const { dialog } = await toSales(index);
    const again = await within(dialog).findByRole('button', { name: 'Try Again' });
    index.fail.clear();
    fireEvent.click(again);
    expect(await within(dialog).findByText(/412 files/)).toBeTruthy();
  });
});

describe('the move', () => {
  it('says how many are moving and stays open until it is over, then says where it went', async () => {
    const index = launch();
    const { dialog } = await toSales(index);
    await within(dialog).findByText(/412 files/);
    index.hold.add('updateFolder');
    press(dialog, 'Move Folder');
    expect(await within(dialog).findByText('Moving 412 files…')).toBeTruthy();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Move to folder' })).toBeTruthy();
    act(() => index.release());
    expect(await screen.findByText(/Moved “⁨Launch⁩” to ⁨Q3⁩\./)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(updates(index)).toEqual([['f1', { teamId: 't2', parentId: 's1', expect: 'v1' }]]);
    await waitFor(() =>
      expect(within(nav()).queryByRole('treeitem', { name: 'Launch' })).toBeNull(),
    );
  });

  it('undoes it, folder and files, by the move’s own id', async () => {
    const index = launch();
    const { dialog } = await toSales(index);
    await within(dialog).findByText(/412 files/);
    press(dialog, 'Move Folder');
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(updates(index).at(-1)).toEqual([
        'f1',
        { teamId: null, parentId: null, undo: 'move-1' },
      ]),
    );
    expect(await within(nav()).findByRole('treeitem', { name: 'Launch' })).toBeTruthy();
  });

  it('says why an Undo is refused once somebody has added a file', async () => {
    const index = launch();
    const { dialog } = await toSales(index);
    await within(dialog).findByText(/412 files/);
    press(dialog, 'Move Folder');
    const undo = await screen.findByRole('button', { name: 'Undo' });
    index.fail.set('updateFolder', new IndexError(409, 'folder_changed'));
    fireEvent.click(undo);
    expect(await screen.findByText(/Couldn’t undo: something in/)).toBeTruthy();
  });

  it('reads it again, and asks again, when the folder changed meanwhile', async () => {
    const index = launch();
    const { dialog } = await toSales(index);
    await within(dialog).findByText(/412 files/);
    index.fail.set('updateFolder', new IndexError(409, 'folder_changed'));
    Object.assign(index.folderPlan, { files: 413, version: 'v2' });
    press(dialog, 'Move Folder');
    expect(await within(dialog).findByText(/413 files/)).toBeTruthy();
    expect(within(dialog).getByRole('alert').textContent).toContain('nothing has moved');
    index.fail.clear();
    press(dialog, 'Move Folder');
    await waitFor(() => expect(updates(index).at(-1)![1]).toMatchObject({ expect: 'v2' }));
  });

  it('says nothing moved after a failure, and tries again', async () => {
    const index = launch();
    const { dialog } = await toSales(index);
    await within(dialog).findByText(/412 files/);
    index.fail.set('updateFolder', new IndexError(500, 'internal_error'));
    press(dialog, 'Move Folder');
    expect((await within(dialog).findByRole('alert')).textContent).toContain('Nothing has moved');
    index.fail.clear();
    press(dialog, 'Try Again');
    expect(await screen.findByText(/Moved “⁨Launch⁩” to ⁨Q3⁩\./)).toBeTruthy();
  });

  it('finds out where the folder is when the answer was lost on the way', async () => {
    const index = launch();
    const { dialog } = await toSales(index);
    await within(dialog).findByText(/412 files/);
    const send = index.client.updateFolder;
    index.client.updateFolder = async (...args: Parameters<typeof send>) => {
      await send(...args);
      throw new TypeError('Failed to fetch');
    };
    press(dialog, 'Move Folder');
    expect(await screen.findByText(/Moved “⁨Launch⁩” to ⁨Q3⁩\./)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('takes a page open on a folder in it along', async () => {
    const { dialog, onNavigate } = await toSales(launch(), { kind: 'folder', id: 'sub' });
    await within(dialog).findByText(/412 files/);
    press(dialog, 'Move Folder');
    await waitFor(() =>
      expect(onNavigate.mock.calls.at(-1)?.[0]).toEqual({
        kind: 'team',
        id: 't2',
        folderId: 'sub',
      }),
    );
  });
});

describe('its words', () => {
  it('count what goes', () => {
    expect(movedWords({ files: 0, folders: 0 })).toBe('No files');
    expect(movedWords({ files: 1, folders: 0 })).toBe('1 file');
    expect(movedWords({ files: 0, folders: 1 })).toBe('1 subfolder');
    expect(movedWords({ files: 1200, folders: 2 })).toBe(
      `${(1200).toLocaleString()} files and 2 subfolders`,
    );
  });
  it('name people', () => {
    const plain = (n: number, names: string[]) =>
      peopleWords({ count: n, names }).replace(/[\u2068\u2069]/g, '');
    expect(plain(0, [])).toBe('Nobody');
    expect(plain(1, ['Dan'])).toBe('Dan');
    expect(plain(2, ['Dan', 'Mia'])).toBe('Dan and Mia');
    expect(plain(3, ['Dan', 'Mia', 'Kai'])).toBe('Dan, Mia and Kai');
    expect(plain(4, [])).toBe('4 people');
  });
});
