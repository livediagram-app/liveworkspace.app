// Files in a whole Explorer: added from the Create menu and by dropping them, their menu, and the viewer over the page.
import { act, createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FILE_DRAG_MIME } from '@liveworkspace/files';
import type { FileViewerProps } from '@liveworkspace/file-viewer';
import { IndexError, type Folder, type Item } from '@liveworkspace/index-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Explorer } from '../explorer/Explorer';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import type { FileAddress, FilesHost } from './host';
import { OPENED_AFTER_MS } from './FileViewerLayer';
import { resetUploads, type UploadEvent } from './uploads/door';

const add = vi.fn();
let tell: (e: UploadEvent) => void;
vi.mock('./uploads/make-queue', () => ({
  makeQueue: (_: FilesHost, t: (e: UploadEvent) => void) => {
    tell = t;
    const empty = { rows: [], active: false };
    return { add, clear: () => {}, snapshot: () => empty, subscribe: () => () => {} };
  },
}));
let viewer: FileViewerProps | null = null;
vi.mock('@liveworkspace/file-viewer', () => ({
  LazyFileViewer: (props: FileViewerProps) => {
    viewer = props;
    return <div data-testid="viewer">{props.files.find((f) => f.id === props.openId)?.name}</div>;
  },
}));

const SLOW = { timeout: 5000 };
const upload = (i: number, title: string, over: Partial<Item> = {}) =>
  makeItem(i, {
    app: 'liveworkspace',
    kind: 'file',
    title,
    folderId: 'f1',
    summary: { file: { size: 2_400_000, group: 'pdf' } },
    ...over,
  });
const folder = (id: string, name: string, parentId: string | null = null): Folder => ({
  id,
  name,
  parentId,
  ownerId: 'user_me',
  teamId: null,
  createdAt: 1,
  updatedAt: 1,
});
const FOLDERS = [folder('f1', 'Mill Lane'), folder('f2', 'Site Photos', 'f1')];
const IN: ExplorerView = { kind: 'folder', id: 'f1' };

const host = (over: Partial<FilesHost> = {}): FilesHost => ({
  getToken: () => 't',
  signedIn: true,
  signInHref: '#sign-in',
  ...over,
});
function page(
  items: Item[],
  { files = host(), view = IN }: { files?: FilesHost | null; view?: ExplorerView } = {},
) {
  const index = createFakeIndex({ items, folders: FOLDERS });
  const made = (f: FilesHost | null) => (
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      files={f ?? undefined}
      heroHidden
    />
  );
  const { rerender } = render(made(files));
  return { index, again: (f: FilesHost) => rerender(made(f)) };
}
const picker = () => document.querySelector<HTMLInputElement>('[data-upload-input]');
const openMenu = async (name: string) =>
  fireEvent.click((await screen.findAllByRole('button', { name: `Menu for ${name}` }, SLOW))[0]!);
const openCreate = async () => {
  fireEvent.click((await screen.findAllByRole('button', { name: /^(Create|New)/ }, SLOW))[0]!);
  return screen.findByRole('menuitem', { name: /^Upload Files/ }, SLOW);
};
const drag = (type: 'dragOver' | 'drop', el: Element, files: File[], types = ['Files']) => {
  const e = createEvent[type](el, {
    dataTransfer: {
      types,
      files,
      items: files.map((f) => ({ kind: 'file', getAsFile: () => f })),
      dropEffect: 'none',
    },
  });
  fireEvent(el, e);
  return e;
};

beforeEach(() => {
  localStorage.clear();
  add.mockClear();
  viewer = null;
  resetUploads();
  window.location.hash = '';
});

describe('adding files', () => {
  it('chooses them from the Create menu, for the folder on screen', async () => {
    page([upload(1, 'Plan.pdf')]);
    const row = await openCreate();
    expect(row.textContent).toContain('Photos, PDFs or any other file');
    const clicked = vi.spyOn(picker()!, 'click');
    fireEvent.click(row);
    expect(clicked).toHaveBeenCalledTimes(1);
    const chosen = new File(['x'], 'a.jpg');
    fireEvent.change(picker()!, { target: { files: [chosen] } });
    await waitFor(() =>
      expect(add).toHaveBeenCalledWith([chosen], {
        teamId: null,
        folderId: 'f1',
        name: 'Mill Lane',
      }),
    );
  });

  it('offers it in an empty folder too', async () => {
    page([], { view: { kind: 'folder', id: 'f2' } });
    // The header's own Create gives way to the empty folder's New once the list is in.
    await screen.findByText('This folder is empty', undefined, SLOW);
    await openCreate();
  });

  it('leads a guest to signing in, with no picker', async () => {
    page([upload(1, 'Plan.pdf')], { files: host({ signedIn: false }) });
    fireEvent.click(await openCreate());
    expect(window.location.hash).toBe('#sign-in');
    expect(picker()).toBeNull();
  });

  it('has no such row where a host takes no files', async () => {
    page([makeItem(1, { folderId: 'f1' })], { files: null });
    fireEvent.click((await screen.findAllByRole('button', { name: /^(Create|New)/ }, SLOW))[0]!);
    await screen.findAllByRole('menuitem', undefined, SLOW);
    expect(screen.queryByRole('menuitem', { name: /^Upload Files/ })).toBeNull();
  });

  it('reads the list again once a file is in, and draws its picture when it has one', async () => {
    const { index } = page([upload(1, 'Plan.pdf')]);
    await openCreate();
    fireEvent.change(picker()!, { target: { files: [new File(['x'], 'New.pdf')] } });
    await screen.findAllByText('Plan.pdf', undefined, SLOW);
    const made = upload(2, 'New.pdf');
    index.items.push(made);
    // Chosen without the menu's place, nothing is sent: a drop makes the queue instead.
    drag('drop', document.querySelector('[data-file-drop]')!, [new File(['x'], 'New.pdf')]);
    await waitFor(() => expect(add).toHaveBeenCalled());
    act(() => tell({ item: made, file: null }));
    expect((await screen.findAllByText('New.pdf', undefined, SLOW)).length).toBeGreaterThan(0);
  });
});

describe('dropping files from the computer', () => {
  const plan = new File(['x'], 'Drop.pdf');
  const card = async () =>
    (await screen.findAllByText('Site Photos', undefined, SLOW))[0]!.closest('[data-file-drop]')!;

  it('adds them to the folder under them, and says so', async () => {
    page([upload(1, 'Plan.pdf')]);
    const over = await card();
    expect(drag('dragOver', over, [plan]).defaultPrevented).toBe(true);
    expect((await screen.findAllByText(/Add to .*Site Photos/)).length).toBeGreaterThan(0);
    expect(document.querySelector('[data-pane-drop]')).toBeNull();
    drag('drop', over, [plan]);
    await waitFor(() =>
      expect(add).toHaveBeenCalledWith(
        [plan],
        expect.objectContaining({ folderId: 'f2', name: 'Site Photos' }),
      ),
    );
  });

  it('adds them to the folder on screen anywhere else in its pane', async () => {
    page([upload(1, 'Plan.pdf')]);
    const name = (await screen.findAllByText('Plan.pdf', undefined, SLOW))[0]!;
    drag('dragOver', name, [plan]);
    await waitFor(() =>
      expect(document.querySelector('[data-pane-drop]')?.textContent).toMatch(/Add to .*Mill Lane/),
    );
    drag('drop', name, [plan]);
    expect(document.querySelector('[data-pane-drop]')).toBeNull();
    await waitFor(() =>
      expect(add).toHaveBeenCalledWith([plan], expect.objectContaining({ folderId: 'f1' })),
    );
  });

  it('refuses one let go anywhere else, so the page stays', async () => {
    page([upload(1, 'Plan.pdf')]);
    await card();
    const e = drag('dragOver', document.body, [plan]);
    expect(e.defaultPrevented).toBe(true);
    expect((e as unknown as DragEvent).dataTransfer!.dropEffect).toBe('none');
    // A picture dragged off a page is no file of the computer's.
    expect(drag('dragOver', document.body, [], ['Files', 'text/html']).defaultPrevented).toBe(
      false,
    );
  });

  it('takes nothing from a guest', async () => {
    page([upload(1, 'Plan.pdf')], { files: host({ signedIn: false }) });
    await screen.findAllByText('Site Photos', undefined, SLOW);
    expect(document.querySelector('[data-file-drop]')).toBeNull();
  });
});

describe('a file’s menu', () => {
  it('has a file’s rows and none of an app’s', async () => {
    page([upload(1, 'Plan.pdf')]);
    await openMenu('Plan.pdf');
    await screen.findByRole('menuitem', { name: 'Rename' }, SLOW);
    const rows = screen.getAllByRole('menuitem').map((r) => r.textContent);
    for (const row of ['Duplicate', 'Change Folder', 'Share', 'Copy Link'])
      expect(rows.some((r) => r?.startsWith(row))).toBe(true);
    expect(rows.some((r) => r?.startsWith('History'))).toBe(false);
  });

  it('renames with the name alone chosen, and keeps the extension', async () => {
    const { index } = page([upload(1, 'Plan.pdf')]);
    await openMenu('Plan.pdf');
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }, SLOW));
    const input = await screen.findByRole<HTMLInputElement>('textbox', { name: /^Rename / }, SLOW);
    expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe('Plan');
    fireEvent.change(input, { target: { value: 'Ground' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(index.calls.find((c) => c.method === 'updateItem')?.args).toEqual([
        'item-1',
        { title: 'Ground.pdf' },
      ]),
    );
  });

  it('leaves the name of a copy to the index', async () => {
    const { index } = page([upload(1, 'Plan.pdf')]);
    await openMenu('Plan.pdf');
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Duplicate' }, SLOW));
    await waitFor(() =>
      expect(index.calls.find((c) => c.method === 'copyItem')?.args[1]).toEqual({}),
    );
  });

  it('copies its own address', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(navigator), { clipboard: { writeText } }),
    );
    page([upload(1, 'Plan.pdf')]);
    await openMenu('Plan.pdf');
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Copy Link' }, SLOW));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/file\/item-1$/)),
    );
    vi.unstubAllGlobals();
  });
});

describe('dragging a file out', () => {
  it('carries the file for an app, for a viewer too', async () => {
    page([upload(1, 'Plan.pdf', { access: 'view', ownerId: 'user_x' })]);
    const name = (await screen.findAllByText('Plan.pdf', undefined, SLOW))[0]!;
    const setData = vi.fn();
    const source = name.closest('[draggable="true"]')!;
    fireEvent.dragStart(source, { dataTransfer: { setData, effectAllowed: '' } });
    const carried = setData.mock.calls.find(([type]) => type === FILE_DRAG_MIME)!;
    expect(JSON.parse(carried[1] as string)).toMatchObject({
      id: 'item-1',
      name: 'Plan.pdf',
      group: 'pdf',
    });
    expect(document.documentElement.hasAttribute('data-file-dragging')).toBe(true);
    fireEvent.dragEnd(source);
    expect(document.documentElement.hasAttribute('data-file-dragging')).toBe(false);
  });
});

describe('opening a file', () => {
  const two = () => [upload(1, 'Plan.pdf'), upload(2, 'Roof.pdf')];
  const click = async (name: string) =>
    fireEvent.click(
      (await screen.findAllByText(name, undefined, SLOW))[0]!.closest(
        'a, [data-item-row], [data-item-card]',
      )!,
    );

  it('opens over the page, walks the list and counts as opened', async () => {
    const { index } = page(two());
    await click('Plan.pdf');
    expect((await screen.findByTestId('viewer', undefined, SLOW)).textContent).toBe('Plan.pdf');
    expect(viewer!.files.map((f) => f.name).sort()).toEqual(['Plan.pdf', 'Roof.pdf']);
    expect(viewer!.backCloses).toBe(true);
    expect(viewer!.files[0]).toMatchObject({ access: 'edit', addedBy: 'You', folder: 'Mill Lane' });
    await waitFor(() => expect(index.count('recordOpen')).toBe(1), {
      timeout: OPENED_AFTER_MS + 3000,
    });
    act(() => viewer!.onMove('item-2'));
    expect(screen.getByTestId('viewer').textContent).toBe('Roof.pdf');
    act(() => viewer!.onClose());
    expect(screen.queryByTestId('viewer')).toBeNull();
  });

  it('moves to the next one when a file is deleted, and closes after the last', async () => {
    const { index } = page(two());
    await click('Plan.pdf');
    await screen.findByTestId('viewer', undefined, SLOW);
    const gone = viewer!.openId;
    await act(async () => viewer!.actions.onDelete!(viewer!.files[0]!));
    expect(viewer!.openId).not.toBe(gone);
    await act(async () => viewer!.actions.onDelete!(viewer!.files[0]!));
    expect(screen.queryByTestId('viewer')).toBeNull();
    expect(index.count('deleteItem')).toBe(2);
  });

  it('offers a viewer of somebody else’s file no way to change it', async () => {
    page([upload(1, 'Plan.pdf', { access: 'view', ownerId: 'user_x' })]);
    await click('Plan.pdf');
    await screen.findByTestId('viewer', undefined, SLOW);
    expect(Object.keys(viewer!.actions).sort()).toEqual(['onCopyLink', 'onOpenInNewTab']);
  });

  it('renames from the viewer', async () => {
    const { index } = page(two());
    await click('Plan.pdf');
    await screen.findByTestId('viewer', undefined, SLOW);
    act(() => viewer!.actions.onRename!(viewer!.files[0]!));
    const field = await screen.findByLabelText('Name');
    fireEvent.change(field, { target: { value: 'Ground' } });
    fireEvent.submit(field);
    await waitFor(() => expect(index.count('updateItem')).toBe(1));
  });

  describe('on a page with an address', () => {
    const address = (openId: string | null): FileAddress => ({
      openId,
      open: vi.fn(),
      move: vi.fn(),
      close: vi.fn(),
    });

    it('asks the address to open, move and close', async () => {
      const shut = address(null);
      const { again } = page(two(), { files: host({ address: shut }) });
      await click('Plan.pdf');
      expect(shut.open).toHaveBeenCalledWith('item-1');
      const at = address('item-1');
      again(host({ address: at }));
      await screen.findByTestId('viewer', undefined, SLOW);
      expect(viewer!.backCloses).toBe(false);
      act(() => viewer!.onMove('item-2'));
      expect(at.move).toHaveBeenCalledWith('item-2');
      act(() => viewer!.onClose());
      expect(at.close).toHaveBeenCalled();
    });

    it('reads a file no list holds, and closes on one that is gone', async () => {
      const elsewhere = upload(9, 'Else.pdf', { folderId: null });
      const { index, again } = page([...two(), elsewhere], {
        files: host({ address: address('item-9') }),
      });
      expect((await screen.findByTestId('viewer', undefined, SLOW)).textContent).toBe('Else.pdf');
      expect(index.count('getItem')).toBe(1);
      index.fail.set('getItem', new IndexError(404, 'not_found'));
      const gone = address('item-77');
      again(host({ address: gone }));
      await waitFor(() => expect(gone.close).toHaveBeenCalled());
      expect(await screen.findByText(/could not be opened/)).toBeTruthy();
    });
  });
});
