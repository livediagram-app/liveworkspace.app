import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import {
  arrow,
  boundary,
  card,
  codeBlock,
  frame,
  image,
  rich,
  shape,
  sticky,
  tab,
  table,
  text,
} from './find-replace-fixture';
import { targetsOfTab, type FindReplaceTarget } from './find-replace-targets';

// docs/specs/007-editor/find-and-replace.md "What it searches": each kind's fields, named as the list names them,
// never comments, names, alt text or image text; held when locked or filled from a Sheet.

const summary = (ts: FindReplaceTarget[]) => ts.map((t) => [t.elementId, t.field, t.kind, t.text]);

describe('targetsOfTab: each element kind', () => {
  it("reads a shape's label, named by its kind", () => {
    expect(summary(targetsOfTab(tab('t', [shape('s', 'Payment Service')])))).toEqual([
      ['s', 'label', 'Square', 'Payment Service'],
    ]);
  });

  it("reads a formatted label's plain text", () => {
    const el = rich('r', [{ text: 'Pay', bold: true }, { text: 'ment' }]);
    expect(summary(targetsOfTab(tab('t', [el])))).toEqual([['r', 'label', 'Square', 'Payment']]);
  });

  it("reads an arrow's label as an arrow label", () => {
    expect(summary(targetsOfTab(tab('t', [arrow('a', 'calls')])))).toEqual([
      ['a', 'label', 'Arrow label', 'calls'],
    ]);
  });

  it('reads text boxes and sticky notes', () => {
    expect(summary(targetsOfTab(tab('t', [text('x', 'Hello'), sticky('n', 'Idea')])))).toEqual([
      ['x', 'label', 'Text', 'Hello'],
      ['n', 'label', 'Sticky', 'Idea'],
    ]);
  });

  it('reads frame and boundary headings', () => {
    expect(summary(targetsOfTab(tab('t', [frame('f', 'Checkout'), boundary('b', 'AWS')])))).toEqual(
      [
        ['f', 'label', 'Frame', 'Checkout'],
        ['b', 'label', 'Boundary', 'AWS'],
      ],
    );
  });

  it("reads a card's title, subtitle and body, in that order", () => {
    expect(summary(targetsOfTab(tab('t', [card('c', 'Ana', 'Admin', 'Runs payments')])))).toEqual([
      ['c', 'pageTitle', 'Card title', 'Ana'],
      ['c', 'pageSubtitle', 'Card subtitle', 'Admin'],
      ['c', 'label', 'Card', 'Runs payments'],
    ]);
  });

  it('reads every table cell, row by row, header included, skipping empty ones', () => {
    const targets = targetsOfTab(
      tab('t', [
        table('tb', [
          ['Name', 'Owner'],
          ['', 'Payments'],
        ]),
      ]),
    );
    expect(targets.map((t) => [t.cell, t.text, t.kind])).toEqual([
      [{ r: 0, c: 0 }, 'Name', 'Table cell'],
      [{ r: 0, c: 1 }, 'Owner', 'Table cell'],
      [{ r: 1, c: 1 }, 'Payments', 'Table cell'],
    ]);
  });

  it("reads a code block's code", () => {
    expect(summary(targetsOfTab(tab('t', [codeBlock('k', 'const pay = 1;')])))).toEqual([
      ['k', 'code', 'Code Block', 'const pay = 1;'],
    ]);
  });

  it("reads any element's note after its own texts", () => {
    expect(
      summary(targetsOfTab(tab('t', [shape('s', 'API', { note: 'Owned by payments' })]))),
    ).toEqual([
      ['s', 'label', 'Square', 'API'],
      ['s', 'note', 'Note', 'Owned by payments'],
    ]);
  });

  it('numbers the texts in order', () => {
    const ts = targetsOfTab(tab('t', [card('c', 'A', 'B', 'C'), shape('s', 'D')]));
    expect(ts.map((t) => t.order)).toEqual([0, 1, 2, 3]);
  });
});

describe('targetsOfTab: never searched', () => {
  it("never reads an image's alt text or the label that mirrors it", () => {
    expect(targetsOfTab(tab('t', [image('i', 'A photo of payments')]))).toEqual([]);
  });

  it("never reads comments, people's names or a card's tags", () => {
    const el = shape('s', '', {
      commentThread: {
        comments: [{ id: 'c1', text: 'payments are slow', author: 'Payments Pat' }],
      },
      responses: { p1: { name: 'Payments Pat' } },
      tags: ['payments'],
    });
    expect(targetsOfTab(tab('t', [el]))).toEqual([]);
  });

  it('never reads a link card or a self-drawing chart', () => {
    const link = {
      id: 'l',
      type: 'link-card',
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      label: 'payments.example',
    } as unknown as Element;
    const chart = shape('ch', 'payments', { shape: 'progress-bar' });
    expect(targetsOfTab(tab('t', [link, chart]))).toEqual([]);
  });

  it('skips fields that are not text', () => {
    const odd = shape('o', 42 as unknown as string, { note: 7, pageTitle: null, code: undefined });
    const badTable = table('bt', [null as unknown as string[], ['ok', 3 as unknown as string]]);
    expect(summary(targetsOfTab(tab('t', [odd, badTable])))).toEqual([
      ['bt', 'cell', 'Table cell', 'ok'],
    ]);
  });

  it('reads nothing on a table whose cells are not a grid', () => {
    expect(targetsOfTab(tab('t', [table('bt', 'nope' as unknown as string[][])]))).toEqual([]);
  });
});

describe('targetsOfTab: held', () => {
  it('holds a locked element and one on a locked layer, not the rest', () => {
    const ts = targetsOfTab(
      tab(
        't',
        [
          shape('a', 'one', { locked: true }),
          shape('b', 'two', { layerId: 'L' }),
          shape('c', 'three'),
        ],
        {
          layers: [
            { id: 'base', name: 'Base' },
            { id: 'L', name: 'Locked', locked: true },
          ],
        },
      ),
    );
    expect(ts.map((t) => [t.elementId, t.held])).toEqual([
      ['a', 'locked'],
      ['b', 'locked'],
      ['c', null],
    ]);
  });

  it('holds everything on a locked tab', () => {
    const ts = targetsOfTab(tab('t', [shape('a', 'one'), sticky('b', 'two')], { locked: true }));
    expect(ts.every((t) => t.held === 'locked')).toBe(true);
  });

  it('holds a table filled from a Sheet', () => {
    const ts = targetsOfTab(
      tab('t', [table('tb', [['x']], { chartSheetSource: { planId: 'p', tabId: 's' } })]),
    );
    expect(ts[0]!.held).toBe('linked');
  });
});

describe('targetsOfTab: kept per tab', () => {
  it('reads an unchanged tab once and a changed one again', () => {
    const t = tab('t', [shape('s', 'one')]);
    const first = targetsOfTab(t);
    expect(targetsOfTab(t)).toBe(first);
    const edited = { ...t, elements: [shape('s', 'two')] };
    expect(targetsOfTab(edited)[0]!.text).toBe('two');
  });
});
