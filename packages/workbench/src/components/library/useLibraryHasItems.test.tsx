// @vitest-environment jsdom
// The palette offers the Library only once it holds something (liveworkspace/docs/specs/006-media/libraries.md "Only
// when something is saved", Work Tracker 1920): hidden while empty and while loading, there as the first save lands,
// gone with the last delete, a teammate's item picked up on coming back to the window, and an editor's own shape
// libraries counted.
import type { LibraryItemSummary, LibraryListResponse } from '@liveworkspace/media';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LibraryApi } from '../../lib/library/library-api';
import { LibraryProvider, useLibrary, type LocalLibraryItem } from './LibraryProvider';
import { REFRESH_GAP_MS, useLibraryHasItems } from './useLibraryHasItems';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const item = (over: Partial<LibraryItemSummary>): LibraryItemSummary => ({
  id: 'x',
  scope: 'personal',
  teamId: null,
  folder: '',
  title: 'Box',
  width: 10,
  height: 10,
  kinds: ['shape'],
  preview: '<svg/>',
  app: 'livediagram.app',
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

const listOf = (items: LibraryItemSummary[]): LibraryListResponse => ({
  items,
  teams: [{ id: 't1', name: 'Platform', role: 'member' }],
  hidden: 0,
  legacy: { unavailable: [], copied: [], writable: true },
});

// A server whose list is what `held` holds when asked; a save adds to it and a delete takes away.
function server(initial: LibraryItemSummary[] = []) {
  const held = { items: [...initial] };
  let release: (() => void) | null = null;
  const api: LibraryApi = {
    list: vi.fn(async () => listOf(held.items)),
    save: vi.fn(async () => {
      const saved = item({ id: `saved-${held.items.length}` });
      held.items.push(saved);
      return saved;
    }),
    place: vi.fn(async () => ({ elements: [], width: 10, height: 10 })),
    rename: vi.fn(async () => held.items[0]!),
    renameFolder: vi.fn(async () => 1),
    remove: vi.fn(async (id: string) => {
      held.items = held.items.filter((i) => i.id !== id);
    }),
  };
  return {
    api,
    held,
    // Holds the next list answer until `answer()`.
    stall: () => {
      vi.mocked(api.list).mockImplementationOnce(
        () =>
          new Promise<LibraryListResponse>((resolve) => {
            release = () => resolve(listOf(held.items));
          }),
      );
    },
    answer: () => release?.(),
  };
}

// The palette's Library entry, as each editor's palette decides it, and the Library's own delete.
function Palette() {
  const shown = useLibraryHasItems();
  const library = useLibrary();
  const first = library?.state.items[0];
  return (
    <>
      {shown ? <button type="button">Library</button> : null}
      {first ? (
        <button type="button" onClick={() => void library.remove(first)}>
          Delete {first.title}
        </button>
      ) : null}
    </>
  );
}

const show = (
  api: LibraryApi | null,
  more: { localItems?: LocalLibraryItem[]; apartKinds?: string[] } = {},
) =>
  render(
    <LibraryProvider api={api} {...more}>
      <Palette />
    </LibraryProvider>,
  );

const entry = () => screen.queryByRole('button', { name: 'Library' });
const settle = () => act(async () => {});

describe('the palette’s Library entry', () => {
  it('stays hidden while the Library is empty, asking for the list once as the palette opens', async () => {
    const { api } = server();
    show(api);
    await settle();
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(entry()).toBeNull();
  });

  it('never shows while the list is on its way, then shows when it holds something', async () => {
    const s = server([item({ id: 'mine', title: 'Mine' })]);
    s.stall();
    show(s.api);
    await settle();
    expect(entry()).toBeNull();
    await act(async () => s.answer());
    expect(await screen.findByRole('button', { name: 'Library' })).toBeTruthy();
  });

  it('appears as the first save lands, with no reload, and goes with the last delete', async () => {
    const s = server();
    // Save to Library on a selection's toolbar, which an editor shows whether or not the palette offers the Library.
    function Saver() {
      const library = useLibrary();
      return (
        <button
          type="button"
          onClick={() =>
            library?.requestSave({
              width: 10,
              height: 10,
              elements: [{ id: 'a' }],
              suggestedTitle: 'Box',
            })
          }
        >
          Save to Library
        </button>
      );
    }
    render(
      <LibraryProvider api={s.api}>
        <Palette />
        <Saver />
      </LibraryProvider>,
    );
    await settle();
    expect(entry()).toBeNull();
    // Save to Library, from the selection, is there with no entry: the first item goes in through it.
    fireEvent.click(screen.getByRole('button', { name: 'Save to Library' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Save/ }));
    expect(await screen.findByRole('button', { name: 'Library' })).toBeTruthy();
    expect(s.api.save).toHaveBeenCalledTimes(1);
    // The last delete takes it away again.
    fireEvent.click(await screen.findByRole('button', { name: /^Delete/ }));
    await settle();
    expect(s.api.remove).toHaveBeenCalledTimes(1);
    expect(entry()).toBeNull();
  });

  it('picks up a teammate’s item on coming back to the window, at most once a gap', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const s = server();
    show(s.api);
    await settle();
    expect(entry()).toBeNull();
    // A teammate saves to the team's library.
    s.held.items.push(item({ id: 'team', scope: 'team', teamId: 't1', title: 'Logo' }));
    // Too soon after the last ask: nothing asked.
    fireEvent.focus(window);
    await settle();
    expect(s.api.list).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + REFRESH_GAP_MS);
    fireEvent.focus(window);
    await settle();
    expect(s.api.list).toHaveBeenCalledTimes(2);
    expect(entry()).not.toBeNull();
    // A second focus straight after asks nothing more.
    fireEvent.focus(window);
    await settle();
    expect(s.api.list).toHaveBeenCalledTimes(2);
  });

  it('counts an editor’s own shape libraries, and not the kinds it keeps apart', async () => {
    const local: LocalLibraryItem = {
      summary: item({ id: 'local', legacy: { libraryId: 'lib-1' } } as never),
      elements: [],
    };
    const s = server();
    show(s.api, { localItems: [local] });
    await settle();
    expect(entry()).not.toBeNull();
    cleanup();
    // livedocuments' saved Page Designs are all there is: nothing this palette can place.
    const designs = server([item({ id: 'design', kinds: ['page-design'] })]);
    show(designs.api, { apartKinds: ['page-design'] });
    await settle();
    expect(entry()).toBeNull();
  });

  it('is never offered in an editor without the Library', async () => {
    show(null);
    await settle();
    expect(entry()).toBeNull();
  });
});
