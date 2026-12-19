import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
import {
  DEFAULT_FIND_OPTIONS,
  type FindOptions,
} from '@liveworkspace/workbench/lib/find/find-text';
import {
  arrow,
  boundary,
  card,
  codeBlock,
  frame,
  rich,
  shape,
  sticky,
  tab,
  table,
  text,
} from './find-replace-fixture';
import { replaceMatches } from './find-replace-apply';
import { findReplaceMatches } from './find-replace-search';

// docs/specs/007-editor/find-and-replace.md "Replace": every kind replaced where its text lives, formatting kept
// (a match across runs included), held matches passed over, untouched tabs and elements kept as they were.

const any = DEFAULT_FIND_OPTIONS;

function replaceAll(tabs: Tab[], q: string, by: string, opts: FindOptions = any) {
  return replaceMatches(tabs, findReplaceMatches(tabs, q, opts).matches, by);
}
const el = (tabs: Tab[], t: number, i: number) => tabs[t]!.elements[i] as Record<string, unknown>;

describe('replaceMatches: each element kind', () => {
  it('replaces labels of shapes, text boxes, stickies, frames and boundaries', () => {
    const t = tab('t', [
      shape('s', 'Payment API'),
      text('x', 'payment'),
      sticky('n', 'Payments!'),
      frame('f', 'Payment zone'),
      boundary('b', 'payment VPC'),
    ]);
    const out = replaceAll([t], 'payment', 'Billing');
    expect(out.tabs[0]!.elements.map((e) => (e as { label?: string }).label)).toEqual([
      'Billing API',
      'Billing',
      'Billings!',
      'Billing zone',
      'Billing VPC',
    ]);
    expect(out).toMatchObject({ count: 5, tabsChanged: 1, held: 0 });
  });

  it("replaces an arrow's label, and drops the field when emptied", () => {
    const out = replaceAll(
      [tab('t', [arrow('a', 'calls'), arrow('b', 'pays calls')])],
      'calls',
      '',
    );
    expect('label' in el(out.tabs, 0, 0)).toBe(false);
    expect(el(out.tabs, 0, 1).label).toBe('pays ');
  });

  it("replaces a card's title, subtitle and body, and drops an emptied title", () => {
    const out = replaceAll([tab('t', [card('c', 'Ana', 'Ana admin', 'Ana runs it')])], 'Ana', 'Bo');
    expect(el(out.tabs, 0, 0)).toMatchObject({
      pageTitle: 'Bo',
      pageSubtitle: 'Bo admin',
      label: 'Bo runs it',
    });
    const emptied = replaceAll([tab('t', [card('c', 'Ana', 'x', 'y')])], 'Ana', '');
    expect('pageTitle' in el(emptied.tabs, 0, 0)).toBe(false);
  });

  it('replaces only the cells holding a match', () => {
    const cells = [
      ['Name', 'Owner'],
      ['API', 'Payments'],
    ];
    const out = replaceAll([tab('t', [table('tb', cells)])], 'pay', 'Bill');
    expect(el(out.tabs, 0, 0).cells).toEqual([
      ['Name', 'Owner'],
      ['API', 'Billments'],
    ]);
    // The rows with no match are the same arrays.
    expect((el(out.tabs, 0, 0).cells as string[][])[0]).toBe(cells[0]);
  });

  it("replaces a code block's code", () => {
    const out = replaceAll([tab('t', [codeBlock('k', 'pay(); pay();')])], 'pay', 'bill');
    expect(el(out.tabs, 0, 0).code).toBe('bill(); bill();');
  });

  it('replaces a note, keeping its formatting, and drops an emptied one', () => {
    const noted = shape('s', 'API', {
      note: 'Owned by payments',
      noteRich: [{ text: 'Owned by ' }, { text: 'payments', bold: true }],
    });
    const out = replaceAll([tab('t', [noted])], 'payments', 'billing');
    expect(el(out.tabs, 0, 0)).toMatchObject({
      label: 'API',
      note: 'Owned by billing',
      noteRich: [{ text: 'Owned by ' }, { text: 'billing', bold: true }],
    });
    const gone = replaceAll(
      [
        tab('t', [
          shape('s', 'API', { note: 'payments', noteRich: [{ text: 'payments', bold: true }] }),
        ]),
      ],
      'payments',
      '',
    );
    expect(el(gone.tabs, 0, 0)).not.toHaveProperty('note');
    expect(el(gone.tabs, 0, 0)).not.toHaveProperty('noteRich');
  });
});

describe('replaceMatches: rich text keeps its formatting', () => {
  it('replaces inside one formatted run, the runs around it kept', () => {
    const r = rich('r', [{ text: 'Call the ' }, { text: 'payment', bold: true }, { text: ' API' }]);
    const out = replaceAll([tab('t', [r])], 'payment', 'billing');
    expect(el(out.tabs, 0, 0)).toMatchObject({
      label: 'Call the billing API',
      richText: [{ text: 'Call the ' }, { text: 'billing', bold: true }, { text: ' API' }],
    });
  });

  it('replaces a match spanning two runs, in the first run’s format, the second keeping its own', () => {
    const r = rich('r', [
      { text: 'Pay', bold: true },
      { text: 'ment', italic: true },
      { text: 's team', italic: true, color: '#ff0000' },
    ]);
    const out = replaceAll([tab('t', [r])], 'payment', 'Billing');
    expect(el(out.tabs, 0, 0)).toMatchObject({
      label: 'Billings team',
      richText: [
        { text: 'Billing', bold: true },
        { text: 's team', italic: true, color: '#ff0000' },
      ],
    });
  });

  it('keeps the plain label equal to the runs after several replaces in one text', () => {
    const r = rich('r', [{ text: 'a ', bold: true }, { text: 'b a b a' }]);
    const out = replaceAll([tab('t', [r])], 'a', 'xyz');
    const e = el(out.tabs, 0, 0) as { label: string; richText: { text: string }[] };
    expect(e.label).toBe('xyz b xyz b xyz');
    expect(e.richText.map((x) => x.text).join('')).toBe(e.label);
  });

  it('drops runs left with no formatting, as an edit by hand does', () => {
    const r = rich('r', [{ text: 'old', bold: true }, { text: ' plain' }]);
    const out = replaceAll([tab('t', [r])], 'old', '');
    expect(el(out.tabs, 0, 0)).toMatchObject({ label: ' plain' });
    expect(el(out.tabs, 0, 0)).not.toHaveProperty('richText');
  });

  it('replaces the plain text and drops runs that do not spell it (a malformed save)', () => {
    const broken = shape('s', 'payment', { richText: [{ text: 'something else', bold: true }] });
    const out = replaceAll([tab('t', [broken])], 'payment', 'billing');
    expect(el(out.tabs, 0, 0)).toMatchObject({ label: 'billing' });
    expect(el(out.tabs, 0, 0)).not.toHaveProperty('richText');
  });
});

describe('replaceMatches: scope, held, identity', () => {
  it('replaces across tabs as one result, counting matches and tabs', () => {
    const tabs = [
      tab('a', [shape('1', 'pay pay')]),
      tab('b', [shape('2', 'nothing')]),
      tab('c', [sticky('3', 'pay')]),
    ];
    const out = replaceAll(tabs, 'pay', 'bill');
    expect(out).toMatchObject({ count: 3, tabsChanged: 2, held: 0 });
    // The tab with no match is the same object, and so is an element with none.
    expect(out.tabs[1]).toBe(tabs[1]);
  });

  it('passes over held matches and counts them', () => {
    const tabs = [
      tab('a', [shape('1', 'pay', { locked: true }), shape('2', 'pay')]),
      tab('b', [table('t', [['pay']], { chartSheetSource: { planId: 'p', tabId: 's' } })]),
    ];
    const out = replaceAll(tabs, 'pay', 'bill');
    expect(out).toMatchObject({ count: 1, tabsChanged: 1, held: 2 });
    expect(el(out.tabs, 0, 0).label).toBe('pay');
    expect(el(out.tabs, 0, 1).label).toBe('bill');
    expect(out.tabs[1]).toBe(tabs[1]);
  });

  it('hands back the same tabs when nothing is replaced', () => {
    const tabs = [tab('a', [shape('1', 'pay', { locked: true })])];
    const out = replaceAll(tabs, 'pay', 'bill');
    expect(out.tabs).toBe(tabs);
    expect(out.count).toBe(0);
  });

  it('keeps an element untouched by a match, and refits each changed one with its tab', () => {
    const tabs = [tab('a', [shape('1', 'pay'), shape('2', 'other')], { font: 'mono' })];
    const seen: string[] = [];
    const out = replaceMatches(
      tabs,
      findReplaceMatches(tabs, 'pay', any).matches,
      'bill',
      (e: Element, t) => {
        seen.push(`${e.id}:${(t as { font?: string }).font}`);
        return { ...e, width: 999 } as Element;
      },
    );
    expect(seen).toEqual(['1:mono']);
    expect(el(out.tabs, 0, 0).width).toBe(999);
    expect(out.tabs[0]!.elements[1]).toBe(tabs[0]!.elements[1]);
  });

  it('replaces only the matches handed in (Replace: the one in hand)', () => {
    const tabs = [tab('a', [shape('1', 'pay pay')])];
    const [, second] = findReplaceMatches(tabs, 'pay', any).matches;
    const out = replaceMatches(tabs, [second!], 'bill');
    expect(el(out.tabs, 0, 0).label).toBe('pay bill');
  });
});
