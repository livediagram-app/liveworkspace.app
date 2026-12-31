// @vitest-environment jsdom
import { DOMSerializer, Schema, type Node as PMNode } from 'prosemirror-model';
import { EditorState, NodeSelection, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  ZONE_COPY_ATTR,
  readZoneCopy,
  tookZone,
  zoneClipboard,
  zonePlaces,
  zoneRefusalText,
  type PastedZone,
  type ZoneClipboardHost,
  type ZoneCopy,
  type ZoneRefusal,
} from './article-zone-clipboard';

// Drawings on the clipboard with the writing (each product's docs/specs/007-editor/article-pages.md).

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    text: {},
    paragraph: {
      group: 'block',
      content: 'text*',
      attrs: { id: { default: '' }, style: { default: 'body' } },
      parseDOM: [{ tag: 'p' }],
      toDOM: () => ['p', 0],
    },
    zone: {
      group: 'block',
      atom: true,
      attrs: {
        id: { default: '' },
        zone: { default: 'drawing' },
        wrap: { default: 'inline' },
        align: { default: 'center' },
        width: { default: 400 },
        height: { default: 240 },
        roomAbove: { default: false },
        at: { default: null },
      },
      parseDOM: [],
      toDOM: (n) => [
        'div',
        {
          class: 'article-zone',
          'data-block-id': String(n.attrs.id),
          'data-zone': String(n.attrs.zone),
        },
      ],
    },
  },
});
const p = (text: string) => schema.node('paragraph', { id: text }, text ? [schema.text(text)] : []);
const zone = (id: string, zoneKind = 'drawing') => schema.node('zone', { id, zone: zoneKind });
const copyOf = (more: Partial<ZoneCopy> = {}): ZoneCopy => ({
  zone: 'drawing',
  wrap: 'inline',
  align: 'center',
  roomAbove: false,
  box: { x: 10, y: 20, width: 400, height: 240 },
  ...more,
});

type El = { id: string };
type Setup = {
  contents?: Record<string, { copy: ZoneCopy; elements: El[] }>;
  refuse?: (count: number) => ZoneRefusal | null;
  most?: { elements: number; bytes: number };
  textBox?: { width: number; height: number };
};
const views: EditorView[] = [];
function setUp(doc: PMNode[], { contents = {}, refuse, most, textBox }: Setup = {}) {
  const said: string[] = [];
  const flush = vi.fn();
  const base = { handlePaste: vi.fn(() => false) };
  const host: ZoneClipboardHost<El> = {
    app: 'mine',
    contents: (id) => contents[id] ?? null,
    write: (els) => JSON.stringify(els),
    read: (text) => (text.startsWith('[') ? (JSON.parse(text) as El[]) : null),
    most: most ?? { elements: 5, bytes: 1_000 },
    refuse: (count) => refuse?.(count) ?? null,
    textBox: () => textBox ?? { width: 600, height: 900 },
    flush,
    say: (m) => said.push(m),
  };
  const zones = zoneClipboard<El>(host, DOMSerializer.fromSchema(schema), base, schema);
  const view = new EditorView(document.body.appendChild(document.createElement('div')), {
    ...zones.props,
    state: EditorState.create({ doc: schema.node('doc', null, doc) }),
  });
  views.push(view);
  const shape = () => {
    const out: string[] = [];
    view.state.doc.forEach((n) => out.push(n.type.name === 'zone' ? 'zone' : n.textContent));
    return out;
  };
  const pick = (from: number, to?: number) =>
    view.dispatch(
      view.state.tr.setSelection(
        to === undefined
          ? NodeSelection.create(view.state.doc, from)
          : TextSelection.create(view.state.doc, from, to),
      ),
    );
  const copy = () => view.serializeForClipboard(view.state.selection.content()).dom.innerHTML;
  // jsdom has no ClipboardEvent of its own.
  const paste = (html: string) => view.pasteHTML(html, new Event('paste') as ClipboardEvent);
  return { view, paste, zones, said, flush, base, shape, pick, copy, host };
}
afterEach(() => {
  for (const v of views.splice(0)) v.destroy();
  document.body.replaceChildren();
});

const drawing = { z: { copy: copyOf(), elements: [{ id: 'a' }, { id: 'b' }] } };

describe('copying and pasting a zone', () => {
  it('carries its elements, and hands them back under a new id with the caret after it', () => {
    const from = setUp([p('one'), zone('z')], { contents: drawing });
    from.pick(5);
    const html = from.copy();
    const to = setUp([p('here')]);
    to.pick(5, 5);
    expect(to.paste(html)).toBe(true);
    expect(to.flush).toHaveBeenCalledOnce();
    const got = to.zones.take(to.view) as PastedZone<El>[];
    expect(got).toEqual([
      { id: expect.stringMatching(/^b-/), copy: copyOf(), scale: 1, elements: drawing.z.elements },
    ]);
    expect(to.shape()).toEqual(['here', 'zone', '']);
    expect(to.view.state.selection.$from.parent.type.name).toBe('paragraph');
    expect(to.view.state.selection.$from.index(0)).toBe(2);
    expect(to.zones.take(to.view)).toBeNull();
  });

  it('goes after a drawing picked whole, never in its place', () => {
    const at = setUp([zone('z'), p('two')], { contents: drawing });
    at.pick(0);
    at.paste(at.copy());
    expect(at.shape()).toEqual(['zone', 'zone', 'two']);
    expect(at.zones.take(at.view)).toHaveLength(1);
    // The text already under it takes the caret: no line is added.
    expect(at.shape()).toEqual(['zone', 'zone', 'two']);
  });

  it('keeps how it sat, and fits it to a narrower or shorter page', () => {
    const wide = copyOf({
      zone: 'object',
      wrap: 'left',
      align: 'right',
      roomAbove: true,
      box: { x: 0, y: 0, width: 600, height: 300 },
    });
    const from = setUp([zone('z', 'object')], { contents: { z: { copy: wide, elements: [] } } });
    from.pick(0);
    const to = setUp([p('')], { textBox: { width: 450, height: 900 } });
    to.paste(from.copy());
    // Beside the text it takes at most two thirds of it.
    expect(to.zones.take(to.view)).toMatchObject([{ scale: 0.5, copy: wide, elements: [] }]);
    let attrs: unknown;
    to.view.state.doc.forEach((n) => {
      if (n.type.name === 'zone') attrs = n.attrs;
    });
    expect(attrs).toMatchObject({
      width: 300,
      height: 150,
      wrap: 'left',
      align: 'right',
      roomAbove: true,
    });
    const short = setUp([p('')], { textBox: { width: 900, height: 150 } });
    short.paste(from.copy());
    expect(short.zones.take(short.view)).toMatchObject([{ scale: 0.5 }]);
  });

  it('leaves a paste without one to the writing', () => {
    const { view, zones, base, flush, paste } = setUp([p('x')]);
    paste('<p>words</p>');
    expect(base.handlePaste).toHaveBeenCalledOnce();
    expect(flush).not.toHaveBeenCalled();
    expect(zones.take(view)).toBeNull();
  });

  it('leaves out what can’t go in, saying so once, and keeps the words', () => {
    const contents = { ...drawing, y: drawing.z };
    const from = setUp([p('one'), zone('z'), zone('y'), p('two')], { contents });
    from.pick(1, 10);
    const html = from.copy();
    // Room for the first drawing only: the second's elements count on top of it.
    const to = setUp([p('')], { refuse: (count) => (count > 2 ? 'full' : null) });
    to.paste(html);
    expect(to.shape()).toEqual(['one', 'zone', 'tw']);
    expect(to.said).toEqual([zoneRefusalText('full', 'drawing')]);
    // Nothing but refused drawings: whatever was picked stays.
    from.pick(5);
    const none = setUp([p('kept')], { refuse: () => 'role' });
    none.pick(1, 5);
    none.paste(from.copy());
    expect(none.shape()).toEqual(['kept']);
    expect(none.said).toEqual(['Only an editor can paste a drawing here.']);
  });

  it('keeps a copy past the limits in this window, the last one made', () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ id: `e${i}` }));
    const from = setUp([zone('z'), zone('y')], {
      contents: { z: { copy: copyOf(), elements: many }, y: drawing.z },
    });
    from.pick(0);
    const html = from.copy();
    // An element's id as the copy writes it, never two letters of the copy's own random id.
    expect(html).not.toContain('e5\\&quot;');
    expect(from.said).toEqual([
      'Copied 6 elements: too many for the clipboard, so paste in this window.',
    ]);
    const to = setUp([p('')]);
    to.paste(html);
    expect(to.zones.take(to.view)).toMatchObject([{ elements: many }]);
    // Copying another lets it go; in another window it was never there.
    from.pick(1);
    from.copy();
    const late = setUp([p('')]);
    late.paste(html);
    expect(late.said).toEqual([zoneRefusalText('other-window', 'drawing')]);
  });

  it('puts nothing on a zone the tab does not have, whose paste says it could not be read', () => {
    const from = setUp([zone('z')]);
    from.pick(0);
    expect(from.copy()).not.toContain(ZONE_COPY_ATTR);
    const to = setUp([p('')]);
    to.paste(from.copy());
    expect(to.said).toEqual([
      'We couldn’t read the drawing you pasted. Copy it again, then paste.',
    ]);
  });
});

describe('readZoneCopy', () => {
  const host = {
    app: 'mine',
    read: (t: string) => (t === 'good' ? [{ id: 'a' }] : null),
    most: { elements: 5, bytes: 1_000 },
  };
  const envelope = (more: object = {}) =>
    JSON.stringify({ v: 1, app: 'mine', copy: copyOf(), elements: 'good', ...more });

  it('reads its own, holding a zone’s sides to what the writing stores', () => {
    expect(readZoneCopy(envelope(), host)).toEqual({ copy: copyOf(), elements: [{ id: 'a' }] });
    const box = { x: 0, y: 0, width: 1, height: 1e9 };
    expect(readZoneCopy(envelope({ copy: copyOf({ box }) }), host)).toMatchObject({
      copy: { box: { width: 24, height: 2000 } },
    });
  });

  it.each([
    ['nothing', null],
    ['no JSON', '{'],
    ['no object', '[]'],
    ['no app', '{}'],
    ['a later version', envelope({ v: 2 })],
    ['no copy', envelope({ copy: null })],
    ['no box', envelope({ copy: { zone: 'drawing' } })],
    [
      'a box of no numbers',
      envelope({ copy: { ...copyOf(), box: { x: 'a', y: 0, width: 1, height: 1 } } }),
    ],
    ['no such kind of zone', envelope({ copy: { ...copyOf(), zone: 'script' } })],
    ['elements that do not read', envelope({ elements: 'bad' })],
    ['elements that are no text', envelope({ elements: [{ id: 'a' }] })],
    ['more than a copy may hold', envelope({ elements: 'x'.repeat(5_000) })],
  ])('refuses %s', (_, text) => {
    expect(readZoneCopy(text, host)).toEqual({ refused: 'unreadable' });
  });

  it('knows another app’s, and another window’s', () => {
    expect(readZoneCopy(envelope({ app: 'other' }), host)).toEqual({ refused: 'other-app' });
    for (const kept of [{ copy: 'x', zone: 'z' }, 7])
      expect(readZoneCopy(envelope({ kept }), host)).toEqual({ refused: 'other-window' });
  });

  it('turns down hostile text quickly', () => {
    const big = { ...host, most: { elements: 2_000, bytes: 4_000_000 } };
    const deep = '['.repeat(50_000) + ']'.repeat(50_000);
    const long = envelope({ elements: '"\\'.repeat(200_000) });
    expect(
      cpuLeastMsOf(() => {
        readZoneCopy(deep, big);
        readZoneCopy(long, big);
      }),
    ).toBeLessThan(cpuBudgetMs(100));
  });
});

it('names each refusal by what was pasted', () => {
  expect(zoneRefusalText('table', 'object')).toBe(
    'A table can’t hold an object. Paste it above or below the table.',
  );
  expect(zoneRefusalText('layers', 'drawing')).toContain('a drawing can’t be pasted');
  expect(zoneRefusalText('other-app', 'object')).toBe(
    'You can’t paste an object from another app here.',
  );
});

it('tells when a change took a zone', () => {
  const doc = (...n: PMNode[]) => schema.node('doc', null, n);
  expect(tookZone(doc(p('a'), zone('z')), doc(p('a')))).toBe(true);
  expect(tookZone(doc(p('a'), zone('z')), doc(zone('z')))).toBe(false);
});

it('finds where each zone stands, to the half pixel', () => {
  const root = document.createElement('div');
  root.innerHTML =
    '<div class="article-zone" data-block-id="z"></div><div class="article-zone"></div>';
  expect(zonePlaces(root, (x, y) => ({ index: 1, x: x + 1.3, y: y + 2 }))).toEqual([
    { id: 'z', index: 1, x: 1.5, y: 2 },
    { id: '', index: 1, x: 1.5, y: 2 },
  ]);
});

describe('words and a zone pasted together on a zone selected whole', () => {
  it('go after it', () => {
    const from = setUp([p('one'), zone('z')], { contents: drawing });
    const html = from.view.serializeForClipboard(from.view.state.doc.slice(0, 6)).dom.innerHTML;
    const to = setUp([zone('own'), p('last')]);
    to.pick(0);
    to.paste(html);
    expect(to.shape()).toEqual(['zone', 'one', 'zone', 'last']);
    expect(to.view.state.doc.child(0).attrs.id).toBe('own');
  });
});

describe('putting elements copied from a canvas in the writing', () => {
  const zoneOf = (more: Partial<ZoneCopy> = {}) => ({
    copy: copyOf(more),
    elements: [{ id: 'a' }],
  });
  const titled = (text: string) =>
    schema.node('paragraph', { id: text, style: 'title' }, [schema.text(text)]);

  it('goes where the caret is, the paragraph split round it, and is handed on scaled to fit', () => {
    const to = setUp([p('before after')]);
    to.pick(8, 8);
    to.zones.put(to.view, zoneOf({ box: { x: 0, y: 0, width: 1_200, height: 240 } }));
    expect(to.shape()).toEqual(['before ', 'zone', 'after']);
    expect(to.flush).toHaveBeenCalledOnce();
    expect(to.zones.take(to.view)).toMatchObject([{ scale: 0.5, elements: [{ id: 'a' }] }]);
    // Typing carries on under it.
    expect(to.view.state.selection.$from.parent.textContent).toBe('after');
  });

  it('goes before or after a paragraph at its ends, and in the place of an empty one', () => {
    const at = (pos: number, doc: PMNode[]) => {
      const to = setUp(doc);
      to.pick(pos, pos);
      to.zones.put(to.view, zoneOf());
      return to.shape();
    };
    expect(at(1, [p('one')])).toEqual(['zone', 'one']);
    expect(at(4, [p('one')])).toEqual(['one', 'zone']);
    expect(at(6, [p('one'), p(''), p('two')])).toEqual(['one', 'zone', 'two']);
  });

  it('goes under a title, never through it, and after a zone selected whole', () => {
    const to = setUp([titled('A title'), zone('z'), p('two')]);
    to.pick(3, 3);
    to.zones.put(to.view, zoneOf());
    expect(to.shape()).toEqual(['A title', 'zone', 'zone', 'two']);
    expect(to.view.state.doc.child(2).attrs.id).toBe('z');
    to.pick(10);
    to.zones.put(to.view, zoneOf());
    expect(to.shape()).toEqual(['A title', 'zone', 'zone', 'zone', 'two']);
    expect(to.view.state.doc.child(2).attrs.id).toBe('z');
  });

  it('takes the place of picked words, and leaves the writing alone when it is refused', () => {
    const to = setUp([p('one two')]);
    to.pick(1, 5);
    to.zones.put(to.view, zoneOf());
    expect(to.shape()).toEqual(['zone', 'two']);
    const no = setUp([p('one')], { refuse: () => 'table' });
    no.zones.put(no.view, zoneOf());
    expect(no.shape()).toEqual(['one']);
    expect(no.said).toEqual(['A table can’t hold a drawing. Paste it above or below the table.']);
    expect(no.flush).not.toHaveBeenCalled();
    expect(no.zones.take(no.view)).toBeNull();
  });
});
