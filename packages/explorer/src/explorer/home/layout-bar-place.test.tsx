// Where Edit Layout stands on Home (liveworkspace/docs/specs/004-index/one-explorer.md "Edit layout", Work Tracker
// 2197): above Continue and Pinned and every other widget, arranging or not, in its own row under the hero and on the
// heading's line with the hero hidden; and arranging from there, with the saved layout left as it was.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HomeLayout, Item } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import { Explorer } from '../Explorer';
import { homeLayoutSlot, registerHomeLayoutSlot, useHomeLayoutSlot } from './home-layout-slot';

const NOW = Date.now();
const FIRST_OPEN = { timeout: 5000 };
const opened = (count = 6): Item[] =>
  Array.from({ length: count }, (_, k) =>
    makeItem(k + 1, { title: `Plan ${k + 1}`, lastOpenedAt: NOW - (k + 1) * 60_000 }),
  );

let width = 1366;
beforeEach(() => {
  width = 1366;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, 0, width, 900),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

type Seed = NonNullable<Parameters<typeof createFakeIndex>[0]>;
async function home(seed: Seed = {}, heroHidden = false) {
  const index = createFakeIndex({ items: opened(), ...seed });
  const page = (hidden: boolean) => (
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'home' }}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden={hidden}
    />
  );
  const view = render(page(heroHidden));
  await waitFor(
    () =>
      expect(
        document.querySelector('[data-home-section="recent"]')?.getAttribute('aria-busy'),
      ).toBe('false'),
    FIRST_OPEN,
  );
  return { index, setHidden: (hidden: boolean) => view.rerender(page(hidden)) };
}
const bar = () => document.querySelector<HTMLElement>('[data-home-layout-bar]')!;
const dashboard = () => document.querySelector<HTMLElement>('[data-home-dashboard]')!;
const widgets = () => [...document.querySelectorAll<HTMLElement>('[data-widget]')];
const aboveAll = () =>
  widgets().length > 0 &&
  widgets().every((w) =>
    Boolean(bar().compareDocumentPosition(w) & Node.DOCUMENT_POSITION_FOLLOWING),
  );
const edit = async () =>
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Layout' }));
const LAYOUT = (main: string[], side: string[], off: string[] = []) =>
  ({ main, side, off }) as HomeLayout;
const NEITHER = LAYOUT(['recent'], ['inbox', 'live', 'used'], ['continue', 'pinned']);

describe('under the hero', () => {
  it.each<[string, Seed]>([
    ['both there', {}],
    ['nothing to continue', { items: opened(1), pins: ['item-1'] }],
    ['nothing pinned', { pins: [] }],
    ['Continue removed', { layout: LAYOUT(['recent'], ['pinned', 'inbox'], ['continue']) }],
    ['Pinned removed', { layout: LAYOUT(['continue', 'recent'], ['inbox'], ['pinned']) }],
    ['both removed', { layout: NEITHER }],
  ])('is the first thing of the layout, in the one row: %s', async (_, seed) => {
    await home(seed);
    await screen.findByRole('button', { name: 'Edit Layout' });
    expect(aboveAll()).toBe(true);
    // The layout's own area starts with it, and what follows is a row of widgets, never an empty one.
    const grid = bar().parentElement!;
    expect(dashboard().contains(grid)).toBe(true);
    expect(grid.firstElementChild).toBe(bar());
    for (const row of [...grid.children].slice(1))
      expect(row.querySelector('[data-widget]')).toBeTruthy();
    expect(bar().className).toContain('justify-end');
  });

  it('fans in first, before Continue and Pinned', async () => {
    await home();
    await screen.findByRole('button', { name: 'Edit Layout' });
    const at = (el: HTMLElement) => Number(el.style.getPropertyValue('--stagger-i'));
    expect(at(bar())).toBe(0);
    expect(at(document.querySelector<HTMLElement>('[data-home-top]')!)).toBe(1);
  });

  it('keeps its place as arranging starts and ends, and takes Continue and Pinned off from there', async () => {
    const { index } = await home({ pins: ['item-3'] });
    await edit();
    await screen.findByRole('button', { name: 'Remove Continue' });
    expect(aboveAll()).toBe(true);
    expect(bar().parentElement!.firstElementChild).toBe(bar());
    for (const name of ['Continue', 'Pinned'])
      fireEvent.click(await screen.findByRole('button', { name: `Remove ${name}` }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(index.home.layout?.off).toEqual(['continue', 'pinned']));
    await screen.findByRole('button', { name: 'Edit Layout' });
    expect(widgets().map((w) => w.dataset.widget)).toEqual(['recent', 'inbox', 'live', 'used']);
    expect(aboveAll()).toBe(true);
  });

  it('saves nothing by being there, opened or cancelled', async () => {
    const layout = LAYOUT(['used', 'continue'], ['recent', 'inbox', 'live', 'pinned']);
    const { index } = await home({ layout });
    const order = () => widgets().map((w) => w.dataset.widget);
    const before = order();
    expect(before).toEqual(['used', 'continue', 'recent', 'inbox', 'live', 'pinned']);
    await edit();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await screen.findByRole('button', { name: 'Edit Layout' });
    expect(order()).toEqual(before);
    expect(index.count('saveHomeLayout') + index.count('resetHomeLayout')).toBe(0);
  });

  it('is left out of one column, as before', async () => {
    width = 820;
    await home();
    expect(bar()).toBeNull();
  });
});

describe('with the hero hidden', () => {
  const line = () =>
    screen.getByRole('heading', { level: 1, name: 'Home' }).parentElement!.parentElement!;

  it('stands on the heading’s line, before Create, and takes no row', async () => {
    await home({ layout: NEITHER }, true);
    const button = await screen.findByRole('button', { name: 'Edit Layout' });
    expect(line().contains(button)).toBe(true);
    expect(dashboard().contains(button)).toBe(false);
    const create = screen.getByRole('button', { name: 'Create' });
    expect(button.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(aboveAll()).toBe(true);
  });

  it('arranges from there, the focus with it, and gives the line back after', async () => {
    const { index } = await home({}, true);
    await edit();
    const done = await screen.findByRole('button', { name: 'Done' });
    expect(line().contains(done)).toBe(true);
    await waitFor(() => expect(bar().contains(document.activeElement)).toBe(true));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Continue' }));
    done.focus();
    fireEvent.click(done);
    await waitFor(() => expect(index.home.layout?.off).toEqual(['continue']));
    expect(document.activeElement).toBe(await screen.findByRole('button', { name: 'Edit Layout' }));
  });

  it('follows the hero as it is hidden and shown again', async () => {
    const { setHidden } = await home();
    expect(dashboard().contains(bar())).toBe(true);
    setHidden(true);
    await waitFor(() => expect(line().contains(bar())).toBe(true));
    setHidden(false);
    await waitFor(() => expect(dashboard().contains(bar())).toBe(true));
    expect(homeLayoutSlot()).toBeNull();
  });

  it('tells nobody of the same slot twice', async () => {
    await home({}, true);
    const slot = homeLayoutSlot();
    expect(slot).toBeTruthy();
    act(() => registerHomeLayoutSlot(slot));
    expect(line().contains(bar())).toBe(true);
  });

  it('is found by a bar drawn in the same commit as the heading, and let go with it', () => {
    const seen: (string | undefined)[] = [];
    const Bar = () => {
      seen.push(useHomeLayoutSlot()?.id);
      return null;
    };
    const view = render(
      <>
        <span id="line" ref={registerHomeLayoutSlot} />
        <Bar />
      </>,
    );
    expect(seen).toEqual([undefined, 'line']);
    view.unmount();
    expect(homeLayoutSlot()).toBeNull();
  });
});
