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

beforeEach(() => {
  resetFirstLoadForTests();
  localStorage.setItem('liveworkspace:explorer-view-mode', 'card');
});
afterEach(() => {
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
    expect(view.hasAttribute(FAN_IN_ATTR)).toBe(true);
    // The tiles' grid: folders then items, numbered by place for the beat.
    const grid = view.querySelector('.lw-fan-list')!;
    expect(grid.classList.contains('stagger-children')).toBe(true);
    expect(grid.firstElementChild?.textContent).toContain('Specs');

    // Opening a folder (or Back, or another tab) is another view: nothing is marked, now or once it draws.
    rerender(explorer({ kind: 'folder', id: 'f1' }, client));
    expect(marked()).toBe(0);
    rerender(explorer({ kind: 'all' }, client));
    await screen.findByText('Item 0');
    expect(marked()).toBe(0);
  });

  it('marks the list for the cascade only, so a layout switched later shows at once', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(explorer({ kind: 'all' }));
    await screen.findByText('Item 0');
    expect(marked()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(FAN_IN_MS);
    });
    expect(marked()).toBe(0);
    fireEvent.click(await screen.findByRole('button', { name: 'List view' }));
    expect(await screen.findByRole('button', { name: 'List view', pressed: true })).toBeTruthy();
    await screen.findByText('Item 0');
    expect(marked()).toBe(0);
  });

  it('fans Home’s dashboard in as it is first drawn, its pieces in reading order', async () => {
    const { rerender } = render(explorer({ kind: 'home' }));
    const dash = await screen.findByText(
      (_, el) => el?.hasAttribute('data-home-dashboard') ?? false,
    );
    expect(dash.hasAttribute(FAN_IN_ATTR)).toBe(true);
    expect(dash.style.getPropertyValue('--motion-cascade-step')).toBe('25ms');
    const pieces = [...dash.querySelectorAll<HTMLElement>('.lw-fan')].map((el) =>
      Number(el.style.getPropertyValue('--stagger-i')),
    );
    // The top row, the layout bar (two columns only), then the widgets.
    expect(pieces[0]).toBe(0);
    expect(pieces.length).toBeGreaterThan(2);
    expect(new Set(pieces).size).toBe(pieces.length);

    // Switching to Files after it: the list is simply there.
    rerender(explorer({ kind: 'all' }));
    await screen.findByText('Item 0');
    expect(marked()).toBe(0);
  });

  it('fans a space’s Dashboard in, its widgets row by row across the columns, on its own beat', async () => {
    render(explorer({ kind: 'team', id: 'team1' }));
    const dash = await screen.findByText(
      (_, el) => el?.getAttribute('data-space-dash') === 'team1',
    );
    expect(dash.hasAttribute(FAN_IN_ATTR)).toBe(true);
    expect(dash.style.getPropertyValue('--motion-cascade-step')).toBe('25ms');
    const widgets = [...dash.querySelectorAll<HTMLElement>('[data-space-widget]')];
    expect(widgets.length).toBeGreaterThan(0);
    for (const w of widgets) expect(w.classList.contains('lw-fan')).toBe(true);
    const at = widgets.map((w) => Number(w.style.getPropertyValue('--stagger-i')));
    expect(Math.min(...at)).toBe(2);
    expect(new Set(at).size).toBe(at.length);
  });
});
