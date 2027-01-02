// The editors' panel's Upload Files, and files dropped on the panel.
import { createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FilesHost } from '../files';
import { resetUploads } from '../files/uploads/door';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { ExplorerPanel } from './ExplorerPanel';

const add = vi.fn();
vi.mock('../files/uploads/make-queue', () => ({
  makeQueue: () => ({
    add,
    clear: () => {},
    snapshot: () => ({ rows: [], active: false }),
    subscribe: () => () => {},
  }),
}));

const host = (signedIn: boolean | undefined): FilesHost => ({
  getToken: () => 't',
  signedIn,
  signInHref: '#sign-in',
});
function panel(files?: FilesHost) {
  const index = createFakeIndex({ items: [makeItem(1)] });
  const item = index.items[0]!;
  return render(
    <ExplorerPanel
      app="livediagram"
      client={index.client}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      onOpenExplorer={vi.fn()}
      viewerId="user_me"
      current={item}
      currentId={item.id}
      files={files}
    />,
  ).container;
}
const button = () => screen.queryByRole('button', { name: 'Upload Files' });

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  add.mockClear();
  resetUploads();
});

describe('the panel’s Upload Files', () => {
  it('sends files to where New puts its own', async () => {
    panel(host(true));
    fireEvent.click(await screen.findByRole('button', { name: 'Upload Files' }));
    const file = new File(['x'], 'a.pdf');
    fireEvent.change(document.querySelector('[data-upload-input]')!, { target: { files: [file] } });
    await waitFor(() =>
      expect(add).toHaveBeenCalledWith(
        [file],
        expect.objectContaining({ teamId: null, folderId: null }),
      ),
    );
  });

  it('leads a guest to signing in, and waits until it knows who is there', () => {
    panel(host(false));
    fireEvent.click(button()!);
    expect(window.location.hash).toBe('#sign-in');
  });

  it.each([
    ['nobody knows yet who is there', host(undefined)],
    ['the app takes no files', undefined],
  ])('is not drawn while %s', (_, files) => {
    panel(files);
    expect(button()).toBeNull();
  });

  it('takes files dropped on the panel', async () => {
    const box = panel(host(true));
    const pane = await waitFor(() => box.querySelector('[data-file-drop]')!);
    const file = new File(['x'], 'a.pdf');
    const drop = createEvent.drop(pane, {
      dataTransfer: {
        types: ['Files'],
        files: [file],
        items: [{ kind: 'file', getAsFile: () => file }],
      },
    });
    fireEvent(pane, drop);
    expect(drop.defaultPrevented).toBe(true);
    await waitFor(() => expect(add).toHaveBeenCalledWith([file], expect.anything()));
  });
});
