import { describe, expect, it, vi } from 'vitest';
import type { Element, Tab } from '@livesites/design';
import { defaultSiteTheme } from '@livesites/design/site';
import { rebaseLocalEdits } from './rebase-local-edits';

// docs/specs/012-collaboration/resync-without-reload.md "Fault 2": a resync keeps what was not saved yet.
const el = (id: string, x = 0): Element => ({
  id,
  type: 'text',
  x,
  y: 0,
  width: 10,
  height: 10,
  label: id,
});
const tab = (els: Element[], extra: Partial<Tab> = {}): Tab => ({
  id: 't',
  name: 'T',
  elements: els,
  ...extra,
});

describe('rebaseLocalEdits', () => {
  it("puts this editor's unsaved edits on top of the server's copy, keeping the peer's", () => {
    const baseline = tab([el('mine'), el('gone'), el('theirs')]);
    // Offline here: moved one, deleted one, added one.
    const screen = tab([el('mine', 50), el('theirs'), el('new')]);
    // Meanwhile a peer moved theirs and added another.
    const fetched = tab([el('mine'), el('gone'), el('theirs', 9), el('peer')]);
    const out = rebaseLocalEdits(fetched, screen, baseline);
    expect(out.elements.map((e) => [e.id, (e as { x: number }).x])).toEqual([
      ['mine', 50],
      ['theirs', 9],
      ['peer', 0],
      ['new', 0],
    ]);
  });

  it('counts a peer op that made new but equal objects as no edit, and keeps tab fields changed here', () => {
    const baseline = tab([el('a')], { theme: 'ocean' });
    const screen = tab([{ ...el('a') }], { theme: 'forest' });
    const fetched = tab([el('a', 7)], { theme: 'ocean' });
    const out = rebaseLocalEdits(fetched, screen, baseline);
    expect((out.elements[0] as { x: number }).x).toBe(7);
    expect(out.theme).toBe('forest');
  });

  it('is the fetched copy when nothing here is unsaved', () => {
    const baseline = tab([el('a')]);
    const fetched = tab([el('a', 3)]);
    expect(rebaseLocalEdits(fetched, tab([el('a')]), baseline)).toBe(fetched);
  });

  it('keeps a tab field cleared here cleared, rather than taking the server’s back', () => {
    // A look without a font deletes the tab's font; the server still has it, unsaved.
    const baseline = tab([el('a')], { font: 'serif' });
    const screen = tab([el('a')]);
    const fetched = tab([el('a', 4)], { font: 'serif' });
    const out = rebaseLocalEdits(fetched, screen, baseline);
    expect('font' in out).toBe(false);
    expect((out.elements[0] as { x: number }).x).toBe(4);
  });

  it('keeps a page each person added', () => {
    const pages = (...ids: string[]) =>
      ({
        pages: ids.map((id) => ({ id, name: id, orientation: 'portrait' })),
      }) as never;
    const ids = (t: Tab) => (t as unknown as { pages: { id: string }[] }).pages.map((p) => p.id);
    const was = tab([], pages('one'));
    const out = rebaseLocalEdits(
      tab([], pages('one', 'theirs')),
      tab([], pages('one', 'mine')),
      was,
    );
    expect(ids(out).sort()).toEqual(['mine', 'one', 'theirs']);
  });
});

// liveworkspace/docs/specs/011-workbench/two-people-one-element.md: a site's words merge node by node.
describe('a site two people changed', () => {
  const site = (a: string, b: string): Tab =>
    tab([], {
      site: {
        v: 1,
        settings: { name: 'Bakery' },
        theme: defaultSiteTheme(),
        pages: [{ id: 'home', route: '/', title: 'Home' }],
        sections: [
          {
            id: 's',
            pageId: 'home',
            kind: 'text',
            root: {
              id: 's-root',
              type: 'section',
              props: {},
              children: [
                { id: 'a', type: 'text', props: { text: a } },
                { id: 'b', type: 'text', props: { text: b } },
              ],
            },
          },
        ],
      },
    });

  it('keeps both, mine where both changed the same words, theirs after a gap', () => {
    const was = site('a', 'b');
    expect(rebaseLocalEdits(site('a', 'theirs'), site('mine', 'b'), was)).toEqual(
      site('mine', 'theirs'),
    );
    expect(rebaseLocalEdits(site('theirs', 'b'), site('mine', 'b'), was)).toEqual(
      site('mine', 'b'),
    );
    const leave = vi.fn();
    const away = { keep: 'theirs' as const, leave };
    expect(rebaseLocalEdits(site('theirs', 'b'), site('mine', 'mine'), was, away)).toEqual(
      site('theirs', 'mine'),
    );
    expect(leave).toHaveBeenCalled();
  });

  it('keeps a site made here where the stored tab has none', () => {
    const mine = site('mine', 'b');
    expect(rebaseLocalEdits(tab([]), mine, tab([]))).toEqual(mine);
  });
});
