// Rename from every place an item's menu offers it: Details rows, Home's cards, and the panel's current card
// (whose new title the host's editor follows).
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NAME_MAX_LENGTH } from '@liveworkspace/model-core/names';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { ExplorerPanel } from '../panel/ExplorerPanel';
import { panelLayoutKey } from '../panel/usePanelLayout';
import { Explorer } from './Explorer';
import type { ExplorerView } from '../views';

function page(index: ReturnType<typeof createFakeIndex>, view: ExplorerView) {
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      heroHidden
    />,
  );
}

// The cards render after the fake index loads; a loaded CI runner can take longer than findBy's 1s default.
const SLOW = { timeout: 5000 };

async function renameThrough(menuName: string, next: string) {
  fireEvent.click((await screen.findAllByRole('button', { name: menuName }, SLOW))[0]!);
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }, SLOW));
  const input = await screen.findByRole('textbox', { name: /^Rename / }, SLOW);
  fireEvent.change(input, { target: { value: next } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

const renamedTo = (index: ReturnType<typeof createFakeIndex>) =>
  index.calls.find((c) => c.method === 'updateItem')?.args;

describe('rename', () => {
  // Home's panels are lazy chunks, fetched and (under coverage) instrumented when Home first mounts: on a busy runner
  // that took longer than the one second a find waits, so no card was there to open the menu of. Fetched here once, a
  // panel only resolves.
  beforeAll(async () => {
    await Promise.all([
      import('./home/ContinuePanel'),
      import('./home/PinnedPanel'),
      import('./home/RecentWidget'),
      import('./home/InboxWidget'),
      import('./home/LiveNowWidget'),
      import('./home/MostUsedWidget'),
    ]);
  }, 60_000);
  beforeEach(() => localStorage.clear());

  it('works on a Details row', async () => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'details');
    const index = createFakeIndex({ items: [makeItem(1)] });
    page(index, { kind: 'all' });
    await renameThrough('Menu for Item 1', 'Roadmap');
    await waitFor(() => expect(renamedTo(index)).toEqual(['item-1', { title: 'Roadmap' }]));
    expect(await screen.findByText('Roadmap')).toBeTruthy();
  });

  it('names a copy of a long title within the name cap, its (copy) kept', async () => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'details');
    const index = createFakeIndex({
      items: [
        makeItem(1, { title: 'Quarterly planning for the whole product group in 2027 and 2028' }),
      ],
    });
    page(index, { kind: 'all' });
    fireEvent.click(
      (await screen.findAllByRole('button', { name: /^Menu for Quarterly/ }, SLOW))[0]!,
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Duplicate' }, SLOW));
    await waitFor(() => expect(index.count('copyItem')).toBe(1));
    const sent = index.calls.find((c) => c.method === 'copyItem')!.args[1] as { title: string };
    expect(sent.title).toMatch(/ \(copy\)$/);
    // Cut here so the index has nothing to cut: it would drop the end, "(copy)".
    expect([...sent.title].length).toBeLessThanOrEqual(NAME_MAX_LENGTH);
  });

  it.each(['Enter', 'Escape'])('leaves the keyboard on the row after %s', async (key) => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'details');
    const index = createFakeIndex({ items: [makeItem(1), makeItem(2)] });
    page(index, { kind: 'all' });
    fireEvent.click((await screen.findAllByRole('button', { name: 'Menu for Item 2' }, SLOW))[0]!);
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }, SLOW));
    const input = await screen.findByRole('textbox', { name: /^Rename / }, SLOW);
    const row = input.closest('[data-item-row]')!;
    fireEvent.keyDown(input, { key });
    await waitFor(() => expect(row.contains(document.activeElement)).toBe(true));
  });

  it("works on Home's cards", async () => {
    const index = createFakeIndex({ items: [makeItem(1, { lastOpenedAt: 5_000_000 })] });
    page(index, { kind: 'home' });
    await renameThrough('Menu for Item 1', 'Roadmap');
    await waitFor(() => expect(renamedTo(index)).toEqual(['item-1', { title: 'Roadmap' }]));
  });

  it("renames the panel's current item from its menu, and the host's title follows", async () => {
    const item = makeItem(1);
    const index = createFakeIndex({ items: [item] });
    const onRenameCurrent = vi.fn();
    render(
      <ExplorerPanel
        app="liveplanner"
        client={index.client}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        current={item}
        currentId={item.id}
        onRenameCurrent={onRenameCurrent}
      />,
    );
    await renameThrough('Plan menu', 'Roadmap');
    await waitFor(() => expect(onRenameCurrent).toHaveBeenCalledWith('Roadmap'));
    expect(renamedTo(index)).toEqual(['item-1', { title: 'Roadmap' }]);
    // Its pencil does the same.
    fireEvent.click(screen.getByRole('button', { name: 'Rename Roadmap' }));
    const input = screen.getByRole('textbox', { name: 'Rename Roadmap' });
    fireEvent.change(input, { target: { value: 'Launch' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(onRenameCurrent).toHaveBeenLastCalledWith('Launch'));
  });

  it('does not tell the host when another item is renamed', async () => {
    const items = [1, 2].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i }));
    const index = createFakeIndex({ items });
    const onRenameCurrent = vi.fn();
    // Item 2 on the panel's Recent widget.
    localStorage.setItem(panelLayoutKey(null), JSON.stringify({ main: ['recent'], side: [] }));
    render(
      <ExplorerPanel
        app="liveplanner"
        client={index.client}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        current={items[0]}
        currentId={items[0]!.id}
        onRenameCurrent={onRenameCurrent}
      />,
    );
    await renameThrough('Menu for Item 2', 'Other');
    await waitFor(() => expect(renamedTo(index)).toEqual(['item-2', { title: 'Other' }]));
    expect(onRenameCurrent).not.toHaveBeenCalled();
  });
});
