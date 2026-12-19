// Add Widget's categorised gallery (one-explorer.md "Widgets you add"): the categories each place offers, the search
// across them, and the Added, at-limit and needs-a-choice states on the tiles.

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HomeLayout } from '@liveworkspace/index-client';
import { AddWidgetDialog, addOffers, gallerySections, type ExtraOffer } from './AddWidgetDialog';
import { WIDGET_GROUPS, WIDGET_LOOK, WidgetIcon, WidgetScene } from './widget-gallery';

afterEach(cleanup);
// jsdom draws no layout, so it has no scrolling: the search scrolls the gallery back to its top.
beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

const EMPTY: HomeLayout = { main: ['recent'], side: ['inbox', 'live', 'used'] };
const HOME_CAN = { cards: true, knowledge: true, spaces: true };

const tilesOf = (sections: ReturnType<typeof gallerySections>) =>
  Object.fromEntries(sections.map((s) => [s.name, s.tiles.map((t) => t.key)]));

describe('the gallery on Home', () => {
  it('sorts every widget Home offers into its named categories, in order', () => {
    const sections = gallerySections(addOffers(EMPTY, HOME_CAN), [], 'Home');
    // This Item's widgets are the editors' panel's alone.
    expect(sections.map((s) => s.name)).toEqual(
      WIDGET_GROUPS.filter((g) => g.id !== 'item').map((g) => g.name),
    );
    expect(tilesOf(sections)).toEqual({
      'Your Work': ['cards', 'waiting', 'due', 'forms', 'automations'],
      'Files and Knowledge': ['folder', 'knowledge', 'changed'],
      'People and Activity': ['activity', 'calls'],
      'Sharing and Storage': ['links', 'trash'],
    });
    // Every tile has its picture, icon, name and line.
    for (const t of sections.flatMap((s) => s.tiles)) {
      expect(t.name).toBeTruthy();
      expect(t.line).toBeTruthy();
      expect(t.icon).toBeTruthy();
      expect(t.scene).toBeTruthy();
    }
  });

  it("puts the editors' panel's This Item widgets first, marked New, and its Recent and Live Now in their places", () => {
    const extra = [
      { id: 'comments-here', name: 'Comments Here', line: 'Open threads.' },
      { id: 'here-now', name: 'Here Now', line: 'Who is here.' },
      { id: 'recent', name: 'Recent', line: 'What you opened last.' },
      { id: 'live', name: 'Live Now', line: 'Being worked on.', added: true },
    ];
    const sections = gallerySections(addOffers(EMPTY, HOME_CAN), extra, 'the panel');
    expect(sections[0]).toMatchObject({ name: 'This Item', badge: 'New' });
    expect(sections.slice(1).every((s) => s.badge === undefined)).toBe(true);
    const tiles = tilesOf(sections);
    expect(tiles['This Item']).toEqual(['comments-here', 'here-now']);
    expect(tiles['Files and Knowledge']).toContain('recent');
    expect(tiles['People and Activity']).toContain('live');
    for (const t of sections.flatMap((s) => s.tiles)) expect(t.scene).toBeTruthy();
  });

  it('leaves out what the page cannot show (no My Cards for a guest, no Ask Knowledge off liveknowledge)', () => {
    const keys = gallerySections(
      addOffers(EMPTY, { cards: false, knowledge: false, spaces: true }),
      [],
      'Home',
    )
      .flatMap((s) => s.tiles)
      .map((t) => t.key);
    expect(keys).not.toContain('cards');
    expect(keys).not.toContain('knowledge');
    expect(keys).toContain('folder');
  });

  it('marks Added, at its limit, how many are in, and the choice a widget asks for', () => {
    const layout: HomeLayout = {
      main: ['recent'],
      side: [
        'cards',
        'trash',
        'folder:a',
        'folder:b',
        'folder:c',
        'folder:d',
        'knowledge:k1',
        'inbox',
      ],
    };
    const tiles = Object.fromEntries(
      gallerySections(addOffers(layout, HOME_CAN), [], 'Home')
        .flatMap((s) => s.tiles)
        .map((t) => [t.key, t]),
    );
    expect(tiles.cards).toMatchObject({
      disabled: true,
      states: [{ tone: 'added', label: 'Added' }],
    });
    expect(tiles.trash).toMatchObject({ disabled: true, states: [{ tone: 'added' }] });
    expect(tiles.folder).toMatchObject({
      disabled: true,
      states: [{ tone: 'limit', label: '4 of 4 added' }],
    });
    expect(tiles.knowledge).toMatchObject({
      states: [
        { tone: 'count', label: '1 of 4 on Home' },
        { tone: 'next', label: 'Pick a Knowledgebase' },
      ],
    });
    expect(tiles.knowledge!.disabled).toBeUndefined();
    expect(tiles.due).toMatchObject({ states: [] });
  });
});

describe("the gallery on a space's Dashboard", () => {
  const extra = (ids: string[], added: string[] = []): ExtraOffer[] =>
    ids.map((id) => ({ id, name: id, line: `${id} line`, added: added.includes(id) }));
  const SPACE = ['changed', 'links', 'images', 'storage', 'trash', 'activity', 'live', 'pinned'];

  it("offers My Work's cards, Folder and Ask Knowledge, the cards on it marked Added", () => {
    const sections = gallerySections(
      addOffers({ main: [], side: ['changed'] }, { cards: false, knowledge: true }),
      extra(SPACE, ['changed']),
      'this Dashboard',
    );
    const keys = sections.flatMap((s) => s.tiles).map((t) => t.key);
    expect(keys).not.toContain('people');
    expect(keys).not.toContain('cards');
    expect(keys).toEqual(expect.arrayContaining(['folder', 'knowledge', 'images', 'storage']));
    const changed = sections.flatMap((s) => s.tiles).find((t) => t.key === 'changed')!;
    expect(changed).toMatchObject({ disabled: true, states: [{ tone: 'added', label: 'Added' }] });
    // Each card lands in its category.
    for (const s of sections)
      for (const t of s.tiles)
        expect(WIDGET_GROUPS.find((g) => g.name === s.name)!.id).toBe(
          WIDGET_LOOK[t.key as keyof typeof WIDGET_LOOK].group,
        );
  });

  it("offers People on a team's Dashboard", () => {
    const sections = gallerySections(
      addOffers({ main: [], side: [] }, { cards: false, knowledge: true }),
      extra([...SPACE, 'people']),
      'this Dashboard',
    );
    expect(tilesOf(sections)['People and Activity']).toEqual(['live', 'activity', 'people']);
  });
});

describe('the Add Widget dialog', () => {
  const open = (layout: HomeLayout = EMPTY) => {
    const update = vi.fn();
    const onAdded = vi.fn();
    render(
      <AddWidgetDialog
        start="choose"
        layout={layout}
        can={HOME_CAN}
        replace={null}
        toMain={false}
        update={update}
        name={(id) => String(id)}
        onAdded={onAdded}
        onClose={() => {}}
      />,
    );
    return { update, onAdded };
  };

  it('is the gallery picker: categories as headings, a rail to them, and a tile per widget', async () => {
    open();
    const dialog = await screen.findByRole('dialog', { name: 'Add Widget' });
    for (const g of WIDGET_GROUPS.filter((w) => w.id !== 'item'))
      expect(within(dialog).getByRole('heading', { name: g.name })).toBeTruthy();
    expect(within(dialog).queryByRole('heading', { name: /This Item/ })).toBeNull();
    expect(within(dialog).getByRole('navigation', { name: 'Widget groups' })).toBeTruthy();
    expect(dialog.querySelectorAll('[data-picker-tile]').length).toBe(12);
    expect(dialog.querySelector('[data-picker-tile="due"] [data-widget-scene="due"]')).toBeTruthy();
  });

  it('narrows every category with the search, and says when nothing matches', async () => {
    open();
    const dialog = await screen.findByRole('dialog', { name: 'Add Widget' });
    const search = within(dialog).getByRole('textbox', { name: 'Find a widget' });
    fireEvent.change(search, { target: { value: 'trash' } });
    await waitFor(() =>
      expect(
        [...dialog.querySelectorAll('[data-picker-tile]')].map((t) =>
          t.getAttribute('data-picker-tile'),
        ),
      ).toEqual(['trash']),
    );
    expect(
      within(dialog)
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toContain('Sharing and Storage');
    // By the line too: "assigned" is in My Cards' line alone.
    fireEvent.change(search, { target: { value: 'assigned' } });
    await waitFor(() => expect(dialog.querySelector('[data-picker-tile="cards"]')).toBeTruthy());
    fireEvent.change(search, { target: { value: 'zebra' } });
    expect(await within(dialog).findByText('No widgets match')).toBeTruthy();
  });

  it('adds a widget from its tile, and Enter in the search adds the first one that can be', async () => {
    const { update, onAdded } = open({ main: ['recent'], side: ['cards', 'inbox'] });
    const dialog = await screen.findByRole('dialog', { name: 'Add Widget' });
    fireEvent.click(dialog.querySelector<HTMLButtonElement>('[data-picker-tile="due"]')!);
    expect(update).toHaveBeenCalledTimes(1);
    expect(onAdded).toHaveBeenCalledWith('due', 'due added to the top of the side column.');
    cleanup();
    const again = open({ main: ['recent'], side: ['cards', 'inbox'] });
    const box = await screen.findByRole('textbox', { name: 'Find a widget' });
    // My Cards is Added, so the first that can be added is Waiting on Me.
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(again.onAdded).toHaveBeenCalledWith('waiting', expect.any(String));
  });

  it('walks the tiles with the arrow keys, past one already added', async () => {
    open({ main: ['recent'], side: ['cards', 'inbox'] });
    const box = await screen.findByRole('textbox', { name: 'Find a widget' });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    // The first tile (My Cards) is Added and disabled: focus lands on the first that may be added.
    const first = document.activeElement as HTMLElement;
    expect(first.getAttribute('data-picker-tile')).toBe('waiting');
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect((document.activeElement as HTMLElement).getAttribute('data-picker-tile')).toBe('due');
    // Left from Waiting on Me walks past the Added tile, back to the search.
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(box);
  });
});

describe('the widget pictures', () => {
  it('draws each widget its own picture and icon, hidden from screen readers', () => {
    const ids = Object.keys(WIDGET_LOOK) as (keyof typeof WIDGET_LOOK)[];
    const drawn = new Set<string>();
    for (const id of ids) {
      const { container } = render(
        <>
          <WidgetIcon id={id} />
          <WidgetScene id={id} />
        </>,
      );
      const stage = container.querySelector(`[data-widget-scene="${id}"]`)!;
      expect(stage).toBeTruthy();
      expect(stage.closest('[aria-hidden]')).toBeTruthy();
      expect(container.firstElementChild!.getAttribute('aria-hidden')).not.toBeNull();
      drawn.add(stage.innerHTML);
      cleanup();
    }
    // No two widgets share a picture.
    expect(drawn.size).toBe(ids.length);
  });
});
