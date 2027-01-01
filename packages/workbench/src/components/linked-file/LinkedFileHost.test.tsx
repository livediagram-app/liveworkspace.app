// @vitest-environment jsdom
// Choosing a file, opening one, and what a selected one's toolbar says (linked-files.md "Selected", "Placing one").
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '@liveworkspace/index-client';
import type { LinkedFile } from '@liveworkspace/element-model/linked-file';
import { LinkedFileActions } from './LinkedFileActions';
import { LinkedFileHost } from './LinkedFileHost';
import { LinkedFileMenuTiles } from './LinkedFileMenuTiles';
import { chooseLinkedFile, linkedFileDesk, openLinkedFile } from './linked-file-desk';
import { linkedFileWords as words } from './linked-file-words';
import { linkedFileHref } from './LinkedFileViewer';

const h = vi.hoisted(() => ({
  list: vi.fn<(query: { view?: string; q?: string; apps?: string[] }) => Promise<unknown>>(),
  lookup: vi.fn(),
  viewer: null as null | Record<string, unknown>,
}));
vi.mock('../../lib/index-client', () => ({
  indexClient: { listItems: h.list, lookupItems: h.lookup },
}));
vi.mock('./linked-file-pictures', () => ({
  takeLinkedThumb: () => ({ url: Promise.resolve(null), release: () => {} }),
}));
vi.mock('@liveworkspace/file-viewer', () => ({
  LazyFileViewer: (props: Record<string, unknown>) => {
    h.viewer = props;
    return <div data-testid="viewer" />;
  },
}));

const item = (id: string, title: string, more: object = {}): Item =>
  ({
    id,
    app: 'liveworkspace',
    kind: 'file',
    title,
    updatedAt: 1,
    createdAt: 7,
    lastOpenedAt: null,
    trashedAt: null,
    archivedAt: null,
    access: 'view',
    summary: { file: { size: 10, group: 'pdf', pages: 2 } },
    ...more,
  }) as unknown as Item;

const files = [item('a', 'Contract.pdf'), item('b', 'Plan.pdf')];
const linked = (id: string, name: string): LinkedFile => ({ id, name, group: 'pdf' });
const on = (...of: LinkedFile[]) =>
  of.map((linkedFile, i) => ({ id: `el${i}`, type: 'image', linkedFile }));

const host = (more: object = {}) => {
  const props = {
    elements: on(linked('a', 'Contract.pdf'), linked('b', 'Plan.pdf'), linked('hidden', 'Pay.pdf')),
    canPlace: true,
    canReplace: () => true,
    onPlace: vi.fn(),
    onReplace: vi.fn(),
    ...more,
  };
  render(<LinkedFileHost {...props} />);
  return props;
};

beforeEach(() => {
  h.viewer = null;
  h.list.mockReset().mockImplementation(async ({ view, q }) => ({
    items:
      view === 'recent'
        ? [files[1]]
        : view === 'search'
          ? files.filter((f) => f.title.toLowerCase().includes(q!))
          : [...files, item('old', 'Old.pdf', { archivedAt: 3 })],
  }));
  h.lookup.mockReset().mockImplementation(async (ids: readonly string[]) => ({
    items: files.filter((f) => ids.includes(f.id)),
  }));
});
afterEach(() => act(() => linkedFileDesk.close()));

const names = () =>
  [...document.querySelectorAll('[data-linked-file-row]')].map((el) =>
    el.getAttribute('data-linked-file-row'),
  );

describe('the chooser', () => {
  it('draws nothing until asked, then places the file pressed, once', async () => {
    const { onPlace, onReplace } = host();
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => chooseLinkedFile(null));
    expect(await screen.findByText(words.chooserTitle)).toBeTruthy();
    // Those opened first, then the rest, with nothing archived and nothing twice.
    await screen.findByText('Contract.pdf');
    expect(names()).toEqual(['b', 'a']);
    fireEvent.click(screen.getByText('Contract.pdf'));
    expect(onPlace).toHaveBeenCalledTimes(1);
    expect(onPlace).toHaveBeenCalledWith({
      id: 'a',
      name: 'Contract.pdf',
      group: 'pdf',
      pages: 2,
      size: 10,
    });
    expect(onReplace).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('asks for files alone, and replaces an element’s', async () => {
    const { onPlace, onReplace } = host();
    act(() => chooseLinkedFile('el0'));
    expect(await screen.findByText(words.replaceTitle)).toBeTruthy();
    fireEvent.click(await screen.findByText('Plan.pdf'));
    expect(onReplace).toHaveBeenCalledWith('el0', expect.objectContaining({ id: 'b' }));
    expect(onPlace).not.toHaveBeenCalled();
    for (const [query] of h.list.mock.calls) expect(query.apps).toEqual(['liveworkspace']);
  });

  it('finds by name, and says when nothing matches', async () => {
    host();
    act(() => chooseLinkedFile(null));
    const field = await screen.findByLabelText(words.find);
    await screen.findByText('Plan.pdf');
    fireEvent.change(field, { target: { value: 'contract' } });
    await waitFor(() => expect(names()).toEqual(['a']));
    fireEvent.change(field, { target: { value: 'zebra' } });
    expect(await screen.findByText('No file matches “zebra”')).toBeTruthy();
  });

  it('says when the files did not load, and tries again', async () => {
    h.list.mockRejectedValue(new Error('offline'));
    host();
    act(() => chooseLinkedFile(null));
    const again = await screen.findByText('Try Again');
    h.list.mockResolvedValue({ items: files });
    fireEvent.click(again);
    expect(await screen.findByText('Contract.pdf')).toBeTruthy();
  });

  it('is not shown to whoever may not change the element, or place one', () => {
    host({ canPlace: false, canReplace: () => false });
    act(() => chooseLinkedFile(null));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => chooseLinkedFile('el0'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('the viewer', () => {
  it('moves between the files of the tab this reader can open, and changes none', async () => {
    host({ canPlace: false, canReplace: () => false });
    act(() => openLinkedFile('a'));
    expect(await screen.findByTestId('viewer')).toBeTruthy();
    const {
      files: shown,
      openId,
      actions,
      backCloses,
      onMove,
    } = h.viewer as never as {
      files: { id: string; addedAt: number }[];
      openId: string;
      actions: object;
      backCloses: boolean;
      onMove: (id: string) => void;
    };
    expect(shown.map((f) => f.id)).toEqual(['a', 'b']);
    expect(shown[0]!.addedAt).toBe(7);
    expect(openId).toBe('a');
    expect(Object.keys(actions).sort()).toEqual(['onCopyLink', 'onOpenInNewTab']);
    expect(backCloses).toBe(true);
    act(() => onMove('b'));
    expect(h.viewer?.openId).toBe('b');
  });

  it('opens nothing for a file this reader cannot open', async () => {
    host();
    act(() => openLinkedFile('hidden'));
    await waitFor(() => expect(h.lookup).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByTestId('viewer')).toBeNull();
  });

  it('names the file’s address on the site the page belongs to, never one it was given', () => {
    expect(linkedFileHref('a', 'liveworkspace.app')).toMatch(
      /^https:\/\/www\.liveworkspace\.app\//,
    );
    expect(linkedFileHref('a/../b', 'liveworkspace.app')).not.toContain('a/../b');
  });
});

describe('a selected file', () => {
  const asked = () => linkedFileDesk.get();

  it('is opened by whoever can open it, and replaced by whoever may', async () => {
    const onDelete = vi.fn();
    render(
      <LinkedFileActions
        elementId="el0"
        file={linked('a', 'Contract.pdf')}
        canReplace
        onDelete={onDelete}
      />,
    );
    fireEvent.click(await screen.findByText(words.open));
    expect(asked()).toEqual({ kind: 'open', fileId: 'a' });
    fireEvent.click(screen.getByText(words.replace));
    expect(asked()).toEqual({ kind: 'choose', elementId: 'el0' });
    fireEvent.click(screen.getByLabelText('Delete'));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('offers another file when it is gone, and nothing to a Viewer', async () => {
    const file = linked('hidden', 'Pay.pdf');
    const { rerender } = render(<LinkedFileActions elementId="el0" file={file} canReplace />);
    expect(await screen.findByText(words.chooseAnother)).toBeTruthy();
    expect(screen.queryByText(words.open)).toBeNull();
    rerender(<LinkedFileActions elementId="el0" file={file} canReplace={false} />);
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('has the same two in its menu, each closing it', async () => {
    const onClose = vi.fn();
    render(
      <LinkedFileMenuTiles
        elementId="el0"
        file={linked('a', 'Contract.pdf')}
        onClose={onClose}
        extra={<span>Crop</span>}
      />,
    );
    fireEvent.click(await screen.findByText(words.open));
    expect(asked()).toEqual({ kind: 'open', fileId: 'a' });
    fireEvent.click(screen.getByText(words.replace));
    expect(asked()).toEqual({ kind: 'choose', elementId: 'el0' });
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Crop')).toBeTruthy();
  });
});
