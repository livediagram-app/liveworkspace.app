// The first load fans in, through the whole Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "The first load
// fans in", Work Tracker 1830): the view it opens on is marked as its content first draws (Home's dashboard as it
// mounts, a list's tiles when they arrive), and nothing after it is: another view, a folder, Back, a layout switched.
import type { Folder, Item } from '@liveworkspace/index-client';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { FAN_IN_ATTR, FAN_IN_MS, resetFirstLoadForTests } from '../ui/first-load';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';

const folder = (id: string, name: string, parentId: string | null) =>
  ({
    id,
    name,
    parentId,
    teamId: null,
    ownerId: 'user_me',
    createdAt: 1,
    updatedAt: 1,
  }) satisfies Folder;

const FOLDERS = [folder('f1', 'Specs', null)];
// More than the cap: every tile still sits in the one list the fan numbers by place.
const ITEMS: Item[] = Array.from({ length: 120 }, (_, i) => makeItem(i));

function explorer(
  view: ExplorerView,
  client = createFakeIndex({ folders: FOLDERS, items: ITEMS }).client,
) {
  return (
    <Explorer
      app="liveplanner"
      client={client}
      view={view}
      onNavigate={() => {}}
      itemHref={(item) => `/plan/${item.id}`}
      onCreate={() => {}}
      viewerId="user_me"
      teams={[{ id: 'team1', name: 'Design' }]}
      heroHidden
    />
  );
}

const marked = () => document.querySelectorAll(`[${FAN_IN_ATTR}]`).length;

// Every time a view is marked, and whether its tiles were drawn then. The mark comes off FAN_IN_MS after it goes on,
// in real time, so a busy runner can be past it by the time a findBy resolves: the record keeps what happened.
type Mark = { el: Element; tilesDrawn: boolean };
let marks: Mark[] = [];
let watcher: MutationObserver | null = null;
const markedEver = (el: Element) => marks.some((m) => m.el === el);

beforeEach(() => {
  resetFirstLoadForTests();
  marks = [];
  watcher = new MutationObserver((records) => {
    for (const r of records) {
      const el = r.target as Element;
      if (el.hasAttribute(FAN_IN_ATTR))
        marks.push({ el, tilesDrawn: el.textContent?.includes('Item 0') ?? false });
    }
  });
  watcher.observe(document.body, {
    attributes: true,
    subtree: true,
    attributeFilter: [FAN_IN_ATTR],
  });
  localStorage.setItem('liveworkspace:explorer-view-mode', 'card');
});
afterEach(() => {
  watcher?.disconnect();
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

describe('the first load fans in', () => {
  it('fans the Files view’s tiles in when the list first arrives, then never again', async () => {
    const client = createFakeIndex({ folders: FOLDERS, items: ITEMS }).client;
    const { rerender } = render(explorer({ kind: 'all' }, client));
    await screen.findByText('Item 0');
    const view = document.querySelector('[data-explorer-view="all"]')!;
    // Marked once, as the tiles drew (never over the loading rows).
    expect(marks.filter((m) => m.el === view)).toEqual([{ el: view, tilesDrawn: true }]);
    // The tiles' grid: folders then items, numbered by place for the beat.
    const grid = view.querySelector('.lw-fan-list')!;
    expect(grid.classList.contains('stagger-children')).toBe(true);
    expect(grid.firstElementChild?.textContent).toContain('Specs');

    // Opening a folder (or Back, or another tab) is another view: nothing is marked, now or once it draws.
    const before = marks.length;
    rerender(explorer({ kind: 'folder', id: 'f1' }, client));
    expect(marked()).toBe(0);
    rerender(explorer({ kind: 'all' }, client));
    await screen.findByText('Item 0');
    expect(marked()).toBe(0);
    expect(marks.length).toBe(before);
  });

  it('marks the list for the cascade only, so a layout switched later shows at once', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(explorer({ kind: 'all' }));
    await screen.findByText('Item 0');
    expect(marks.length).toBe(1);
    act(() => {
      vi.advanceTimersByTime(FAN_IN_MS);
    });
    expect(marked()).toBe(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Details view' }));
    expect(await screen.findByRole('button', { name: 'Details view', pressed: true })).toBeTruthy();
    await screen.findByText('Item 0');
    expect(marked()).toBe(0);
    expect(marks.length).toBe(1);
  });

  it('drops the mark when the layout is switched within the cascade’s window, so the new layout shows at once', async () => {
    render(explorer({ kind: 'all' }));
    await screen.findByText('Item 0');
    const view = document.querySelector('[data-explorer-view="all"]')!;
    expect(markedEver(view)).toBe(true);
    fireEvent.click(await screen.findByRole('button', { name: 'Details view' }));
    expect(await screen.findByRole('button', { name: 'Details view', pressed: true })).toBeTruthy();
    expect(view.hasAttribute(FAN_IN_ATTR)).toBe(false);
    expect(marks.length).toBe(1);
  });

  it('fans Home’s dashboard in as it is first drawn, its pieces in reading order', async () => {
    const { rerender } = render(explorer({ kind: 'home' }));
    const dash = await screen.findByText(
      (_, el) => el?.hasAttribute('data-home-dashboard') ?? false,
    );
    expect(markedEver(dash)).toBe(true);
    expect(dash.style.getPropertyValue('--motion-cascade-step')).toBe('25ms');
    const pieces = [...dash.querySelectorAll<HTMLElement>('.lw-fan')].map((el) =>
      Number(el.style.getPropertyValue('--stagger-i')),
    );
    // The top row, the layout bar (two columns only), then the widgets.
    expect(pieces[0]).toBe(0);
    expect(pieces.length).toBeGreaterThan(2);
    expect(new Set(pieces).size).toBe(pieces.length);

    // Switching to Files after it: the list is simply there.
    const before = marks.length;
    rerender(explorer({ kind: 'all' }));
    await screen.findByText('Item 0');
    expect(marked()).toBe(0);
    expect(marks.length).toBe(before);
  });

  it('fans a space’s Dashboard in, its widgets row by row across the columns, on its own beat', async () => {
    render(explorer({ kind: 'team', id: 'team1' }));
    const dash = await screen.findByText(
      (_, el) => el?.getAttribute('data-space-dash') === 'team1',
    );
    expect(markedEver(dash)).toBe(true);
    expect(dash.style.getPropertyValue('--motion-cascade-step')).toBe('25ms');
    const widgets = [...dash.querySelectorAll<HTMLElement>('[data-space-widget]')];
    expect(widgets.length).toBeGreaterThan(0);
    for (const w of widgets) expect(w.classList.contains('lw-fan')).toBe(true);
    const at = widgets.map((w) => Number(w.style.getPropertyValue('--stagger-i')));
    expect(Math.min(...at)).toBe(2);
    expect(new Set(at).size).toBe(at.length);
  });
});
