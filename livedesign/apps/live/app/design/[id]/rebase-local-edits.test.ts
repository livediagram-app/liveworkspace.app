import { describe, expect, it, vi } from 'vitest';
import type { Element, Tab } from '@livedesign/design';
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

  it('keeps the comments a peer added to an element changed here', () => {
    const said = (...ids: string[]) => ({
      commentThread: {
        comments: ids.map((id) => ({
          id,
          text: id,
          authorName: 'Peer',
          authorColor: '#123456',
          createdAt: 1,
        })),
        resolved: false,
      },
    });
    const baseline = tab([{ ...el('a'), ...said('old') }]);
    const screen = tab([{ ...el('a', 50), ...said('old') }]);
    const fetched = tab([{ ...el('a'), ...said('old', 'theirs') }]);
    const [out] = rebaseLocalEdits(fetched, screen, baseline).elements;
    expect(out).toEqual({ ...el('a', 50), ...said('old', 'theirs') });
    // A comment posted here in the gap joins theirs.
    const both = tab([{ ...el('a'), ...said('old', 'mine') }]);
    expect(rebaseLocalEdits(fetched, both, baseline).elements[0]).toEqual({
      ...el('a'),
      ...said('old', 'theirs', 'mine'),
    });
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

// liveworkspace/docs/specs/011-workbench/two-people-one-element.md: a photo by layer, a 3D model by part.
describe('a photo and a model two people changed', () => {
  const layer = (id: string, name: string) => ({
    id: id === 'a' ? 'ly-0000000a' : 'ly-0000000b',
    name,
    layerKind: 'pixel',
    pixels: { tiles: {} },
  });
  const photos = (a: string, b: string, more: object = {}): Tab =>
    tab([], {
      photos: { p: { width: 10, height: 10, layers: [layer('a', a), layer('b', b)], ...more } },
    } as never);
  const part = (id: string, colour: string) => ({
    id,
    shape: 'box',
    size: [20, 20, 20],
    at: [0, 0, 0],
    colour,
  });
  const models = (...parts: object[]): Tab => tab([], { models: { p: { parts } } } as never);

  it('keeps each person’s own layer, and theirs of one layer after a gap', () => {
    const was = photos('a', 'b');
    expect(rebaseLocalEdits(photos('a', 'theirs'), photos('mine', 'b'), was)).toEqual(
      photos('mine', 'theirs'),
    );
    const leave = vi.fn();
    const away = { keep: 'theirs' as const, leave };
    // A preview is drawn from the layers: no one is told of it.
    const blob = (c: string) => ({ preview: c.repeat(22) });
    const shown = photos('a', 'b', blob('t'));
    rebaseLocalEdits(shown, photos('mine', 'b', blob('m')), was, away);
    expect(leave).not.toHaveBeenCalled();
    expect(rebaseLocalEdits(photos('theirs', 'b'), photos('mine', 'mine'), was, away)).toEqual(
      photos('theirs', 'mine'),
    );
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('keeps a layer and a part taken off here beside a change to another', () => {
    const gone = tab([], {
      photos: { p: { width: 20, height: 10, layers: [layer('b', 'b')] } },
    } as never);
    const out = rebaseLocalEdits(photos('a', 'theirs'), gone, photos('a', 'b'));
    expect(out).toEqual(
      tab([], {
        photos: { p: { width: 20, height: 10, layers: [layer('b', 'theirs')] } },
      } as never),
    );
    const was = models(part('a', '#111111'), part('b', '#222222'));
    expect(
      rebaseLocalEdits(
        models(part('a', '#111111'), part('b', '#333333')),
        models(part('b', '#222222')),
        was,
      ),
    ).toEqual(models(part('b', '#333333')));
    expect(
      rebaseLocalEdits(
        models(part('a', '#111111'), part('b', '#333333')),
        models(part('a', '#444444'), part('b', '#222222')),
        was,
      ),
    ).toEqual(models(part('a', '#444444'), part('b', '#333333')));
    // The same part, after a gap: theirs, and told. A part taken off there stays off.
    const leave = vi.fn();
    const away = { keep: 'theirs' as const, leave };
    const recoloured = models(part('a', '#444444'), part('b', '#222222'));
    const theirs = models(part('a', '#555555'), part('b', '#222222'));
    expect(rebaseLocalEdits(theirs, recoloured, was, away)).toEqual(theirs);
    expect(leave).toHaveBeenCalledTimes(1);
    const off = models(part('b', '#222222'));
    expect(rebaseLocalEdits(off, recoloured, was, away)).toEqual(off);
    expect(leave).toHaveBeenCalledTimes(2);
  });
});
