import type { Element, Layer, Tab } from '@livediagram/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { arrow, box, image, pullFileOf, tab } from '../testing/review-fixtures';
import { REVIEW_ORDER_MAX } from './constants';
import { undrawnChanges, type DetailsInput } from './review-details';
import { reviewDocuments } from './review-diff';

// What the pictures don't show, in words (docs/specs/027-repositories/blueprints/link-review.md "Details").

const details = (before: Tab, after: Tab, over: Partial<DetailsInput> = {}) => {
  const file = (t: Tab) => ({ path: 'p', file: pullFileOf('d', 'D', [t]) });
  const review = reviewDocuments([file(before)], [file(after)]).documents[0]!.tabs[0]!;
  const tabNames = { before: new Map([['t2', 'Old']]), after: new Map([['t2', 'Orders']]) };
  return undrawnChanges(review, { same: false, images: new Set(), tabNames, ...over });
};
const flow = (elements: Element[], extra: object = {}) => tab('t', 'Flow', elements, extra);
// One box changed from `was` to `now`, its pictures told apart or not.
const ofBox = (was: object, now: object, over: Partial<DetailsInput> = {}) =>
  details(flow([box('a', 'Cart', 0, was)]), flow([box('a', 'Cart', 0, now)]), over);

describe('an element’s fields', () => {
  it.each([true, false])('names a note with its old and new words (same pictures: %s)', (same) => {
    expect(
      ofBox({ note: 'photo storage limit' }, { note: 'file storage limit' }, { same }),
    ).toEqual(['**Cart**, note: photo storage limit, now file storage limit']);
  });

  it.each([
    ['a note added', {}, { note: 'Ask first' }, 'note added: Ask first'],
    ['a note removed', { note: 'Ask first' }, {}, 'note removed: Ask first'],
    [
      'a note and its formatting, once',
      { note: 'a', noteRich: [{ text: 'a', bold: true }] },
      { note: 'b', noteRich: [{ text: 'b' }] },
      'note: a, now b',
    ],
    [
      'a note’s formatting alone',
      { note: 'a', noteRich: [{ text: 'a' }] },
      { note: 'a', noteRich: [{ text: 'a', bold: true }] },
      'note changed',
    ],
    [
      'an address',
      {},
      { link: { kind: 'url', url: 'https://x.example' } },
      'link added: https:&#8203;//x.example',
    ],
    [
      'a link to a tab, then a document',
      { link: { kind: 'tab', tabId: 't2' } },
      { link: { kind: 'document', documentId: 'd2', name: 'Plan' } },
      'link: tab Old, now Plan',
    ],
    [
      'another of the Explorer’s files',
      { linkedFile: { id: 'f1', name: 'Old.pdf', group: 'pdf' } },
      { linkedFile: { id: 'f2', name: 'New.pdf', group: 'pdf' } },
      'file: Old.pdf, now New.pdf',
    ],
    ['a link to a tab nobody has', {}, { link: { kind: 'tab', tabId: 'gone' } }, 'link added'],
    [
      'an action and whose it is',
      { action: { name: 'Check', assignee: { name: 'Ana' } } },
      { action: { name: 'Check', assignee: { name: null } } },
      'assigned action: Check (Ana), now Check',
    ],
    [
      'several actions',
      { actions: [{ name: 'One' }, { nothing: 1 }] },
      { actions: [{ name: 'One' }, { name: 'Two' }] },
      'assigned actions: One, now One, Two',
    ],
    ['actions that are no list', {}, { actions: 'x' }, 'assigned actions added'],
    ['an action that is none', {}, { action: 'x' }, 'assigned action added'],
    ['comments', {}, { commentThread: { comments: [], resolved: false } }, 'comments added'],
    ['a switch on', {}, { locked: true }, 'lock turned on'],
    ['a switch off', { locked: true }, {}, 'lock turned off'],
    ['a switch set off', { locked: true }, { locked: false }, 'lock turned off'],
    ['a switch no longer set', { locked: false }, {}, 'lock changed'],
    ['a choice', { animation: 'pulse' }, { animation: 'bounce' }, 'animation: pulse, now bounce'],
    ['a list', {}, { pickerDrawn: ['A', 'B'] }, 'already drawn added: A, B'],
    [
      'a value of no known shape',
      { statusUrl: 'a' },
      { statusUrl: { b: 1 } },
      'status link removed: a',
    ],
    ['a field with no plain name', {}, { qaRev: 2, collabRound: 'r' }, 'other details changed'],
    ['a field nobody knows', {}, { 'x](y) @z': 1 }, 'other details changed'],
  ])('says %s', (_what, was, now, text) => {
    expect(ofBox(was, now)).toEqual([`**Cart**, ${text}`]);
  });

  it('leaves out what the pictures show, and lists the rest', () => {
    expect(
      details(
        flow([box('a', 'Cart', 0, { note: 'old' }), box('b', 'Pay', 200)]),
        flow([
          box('a', 'Basket', 40, { note: 'new', fillColor: '#ff0000' }),
          box('b', 'Pay now', 200),
        ]),
      ),
    ).toEqual(['**Basket**, note: old, now new']);
  });

  it('knows a label’s formatted runs are its label', () => {
    expect(
      ofBox({ richText: [{ text: 'Cart' }] }, { richText: [{ text: 'Cart', bold: true }] }),
    ).toEqual([]);
  });

  it('lists everything when the pictures are the same, a position without its numbers', () => {
    expect(details(flow([box('a', 'A', 0)]), flow([box('a', 'B', 1)]), { same: true })).toEqual([
      '**B**, text: A, now B',
      '**B**, position changed',
    ]);
  });

  it('takes a new kind of element whole', () => {
    const sticky = { ...box('a', 'Cart', 0), type: 'sticky' } as Element;
    const before = flow([box('a', 'Cart', 0)]);
    expect(details(before, flow([sticky]))).toEqual([]);
    expect(details(before, flow([sticky]), { same: true })).toEqual([
      '**Cart**, kind: shape, now sticky',
    ]);
  });

  it('tells an image swapped for another from two drawn as the same placeholder', () => {
    const [was, now] = [flow([image('i', 'one')]), flow([image('i', 'two')])];
    expect(details(was, now)).toEqual(['**Image**, image changed']);
    expect(details(was, now, { images: new Set(['two']) })).toEqual([]);
  });
});

describe('names', () => {
  const note = (el: Element) => ({ ...el, note: 'n' }) as Element;
  const named = (el: Element, others: Element[] = []) =>
    details(flow([...others, el]), flow([...others, note(el)]))[0];

  it('uses the kind of a shape with no words, and the start of very long ones', () => {
    expect(named(box('a', ' ', 0))).toBe('**Square**, note added: n');
    expect(named(box('a', 'w'.repeat(90), 0))).toBe(`**${'w'.repeat(60)}…**, note added: n`);
  });

  it('names an arrow by what it joins', () => {
    const ends = [box('a', 'Cart', 0), box('b', '', 200)];
    const link = { kind: 'url', url: 'x' };
    const linked = (el: Element) =>
      details(flow([...ends, el]), flow([...ends, { ...el, link } as Element]))[0];
    expect(linked(arrow('x', 'a', 'b'))).toBe('**Arrow from Cart to Square**, link added: x');
    expect(linked(arrow('x', 'a', 'gone'))).toBe('**Arrow**, link added: x');
    const free = { ...arrow('x', 'a', 'b'), to: { kind: 'free', x: 9, y: 9 } } as Element;
    expect(linked(free)).toBe('**Arrow**, link added: x');
  });

  it('draws an arrow with the arrows its ends sit on', () => {
    const ends = [box('a', 'A', 0), box('b', 'B', 300), arrow('x', 'a', 'b')];
    const on = (t: number, extra: object = {}) =>
      ({
        id: 'y',
        type: 'arrow',
        from: { kind: 'free', x: 100, y: 300 },
        to: { kind: 'on-arrow', arrowId: 'x', t },
        ...extra,
      }) as Element;
    expect(details(flow([...ends, on(0.2)]), flow([...ends, on(0.8, { locked: true })]))).toEqual([
      '**Arrow**, lock turned on',
    ]);
  });

  it('makes a shape’s words safe', () => {
    expect(
      details(
        flow([box('a', '**[x](https://evil.example)**\n\n# @octocat', 0)]),
        flow([box('a', '**[x](https://evil.example)**\n\n# @octocat', 0, { note: '| #1 |\n- a' })]),
      ),
    ).toEqual([
      '**\\*\\*\\[x\\](https:&#8203;//evil.example)\\*\\* \\# @&#8203;octocat**, note added: \\| \\#&#8203;1 \\| - a',
    ]);
  });
});

describe('layers', () => {
  const layers: Layer[] = [
    { id: 'l1', name: 'Base' },
    { id: 'l2', name: 'Notes' },
    { id: 'l3', name: 'Ideas', visible: false },
  ];
  const on = (layerId: string, id = 'a', extra: object = {}) =>
    box(id, id.toUpperCase(), 0, { layerId, ...extra });

  it('names a layer moved to, and nothing when it has no such layer', () => {
    expect(details(flow([on('l1')], { layers }), flow([on('l2')], { layers }))).toEqual([
      '**A**, layer: Base, now Notes',
    ]);
    expect(details(flow([on('l1')]), flow([on('l2')]))).toEqual(['**A**, layer changed']);
  });

  it('lists what happened on a hidden layer', () => {
    expect(
      details(
        flow([on('l1'), on('l3', 'b'), on('l3', 'c'), on('l1', 'e')], { layers }),
        flow([on('l1'), on('l3', 'b', { label: 'Bee' }), on('l3', 'd'), on('l1', 'f')], { layers }),
      ),
    ).toEqual([
      '**Bee**, text: B, now Bee',
      '**D** added on a hidden layer',
      '**C** removed on a hidden layer',
    ]);
  });

  it('says a shape was added when even the pictures cannot tell', () => {
    expect(details(flow([]), flow([box('a', 'A', 0)]), { same: true })).toEqual(['**A** added']);
  });
});

describe('ids a field holds', () => {
  it('names the shape they point at', () => {
    const others = [box('p', 'Plan', 300), box('q', 'Query', 600)];
    const at = (mindParentId?: string) =>
      flow([...others, box('a', 'A', 0, mindParentId ? { mindParentId } : {})]);
    expect(details(at('p'), at('q'))).toEqual(['**A**, parent in the mind map: Plan, now Query']);
    expect(details(at(), at('gone'))).toEqual(['**A**, parent in the mind map added']);
    const odd = flow([box('a', 'A', 0, { mindParentId: 4 })]);
    expect(details(flow([box('a', 'A', 0)]), odd)).toEqual(['**A**, parent in the mind map added']);
  });
});

describe('the tab itself', () => {
  const one = [box('a', 'A', 0)];
  it('lists its settings the pictures don’t show, first', () => {
    expect(
      details(flow(one, { backgroundPattern: 'grid', backgroundColor: '#ffffff', orderIndex: 0 }), {
        ...flow([box('a', 'A', 0, { note: 'n' })], {
          backgroundPattern: 'dots',
          backgroundColor: '#eeeeee',
          orderIndex: 2,
          locked: true,
          templateChosen: true,
          layers: [{ id: 'l', name: 'Base' }, { id: 'm' }],
        }),
        name: 'Flow 2',
      }),
    ).toEqual([
      'Tab name: Flow, now Flow 2',
      'Tab background pattern: grid, now dots',
      'Tab place among the tabs: 1, now 3',
      'Tab lock turned on',
      'Tab other details changed',
      'Tab layers added: Base',
      '**A**, note added: n',
    ]);
    expect(details(flow(one), flow(one, { orderIndex: 'x' }))).toEqual([
      'Tab place among the tabs added',
    ]);
  });

  it('says nothing of a tab only one commit has', () => {
    const file = { path: 'p', file: pullFileOf('d', 'D', [flow(one)]) };
    const input = {
      same: false,
      images: new Set<string>(),
      tabNames: { before: new Map(), after: new Map() },
    };
    const [added] = reviewDocuments([], [file]).documents[0]!.tabs;
    const [removed] = reviewDocuments([file], []).documents[0]!.tabs;
    expect([undrawnChanges(added!, input), undrawnChanges(removed!, input)]).toEqual([[], []]);
  });

  it('never leaves the same pictures without a word', () => {
    const twice = flow([box('a', 'A', 0), box('a', 'A', 0)]);
    expect(details(flow(one), twice, { same: true })).toEqual(['Other details changed']);
  });
});

describe('the stacking order', () => {
  const ORDER = ['Stacking order changed'];
  const [a, b, c] = [box('a', 'A', 0), box('b', 'B', 300), box('c', 'C', 340)];
  it('is listed when no two that swapped overlap, and left to the pictures when they do', () => {
    expect(details(flow([a, b, c]), flow([b, a, c]))).toEqual(ORDER);
    expect(details(flow([a, b, c]), flow([a, c, b]))).toEqual([]);
    expect(details(flow([a, b, c]), flow([a, c, b]), { same: true })).toEqual(ORDER);
  });

  it('never shows between two layers, or on a hidden one', () => {
    const layers = [
      { id: 'l1', name: 'Base' },
      { id: 'l2', name: 'Off', visible: false },
    ];
    const on = (el: Element, layerId: string) => ({ ...el, layerId }) as Element;
    const swap = (x: Element, y: Element) =>
      details(flow([x, y], { layers }), flow([y, x], { layers }));
    expect(swap(on(b, 'l2'), on(c, 'l2'))).toEqual(ORDER);
    const shown = [
      { id: 'l1', name: 'Base' },
      { id: 'l2', name: 'On' },
    ];
    expect(
      details(
        flow([on(b, 'l1'), on(c, 'l2')], { layers: shown }),
        flow([on(c, 'l2'), on(b, 'l1')], { layers: shown }),
      ),
    ).toEqual(ORDER);
  });

  it('is not about shapes added or removed, and is said when too many moved to tell', () => {
    expect(details(flow([a, b]), flow([c, a, b]))).toEqual([]);
    const pile = Array.from({ length: REVIEW_ORDER_MAX + 1 }, (_, i) => box(`n${i}`, 'N', 0));
    expect(details(flow(pile), flow(pile.toReversed()))).toEqual(ORDER);
  });
});

it('reads a very long note, and many changed shapes, in little time', () => {
  const long = (word: string) => ({ note: `${'a `*[@# '.repeat(50_000)}${word}` });
  expect(cpuMsOf(() => ofBox(long('old'), long('new')))).toBeLessThan(cpuBudgetMs(600));
  const many = (note: string) =>
    flow(Array.from({ length: 500 }, (_, i) => box(`n${i}`, 'N', i * 200, { note })));
  let found: string[] = [];
  expect(cpuMsOf(() => void (found = details(many('a'), many('b'))))).toBeLessThan(
    cpuBudgetMs(1500),
  );
  expect(found).toHaveLength(500);
});
