// Data-linked shapes (docs/specs/009-elements/data-links.md "The link", blueprint "Evaluation"): the link's guard,
// every rule op, first match wins, rows, keys and cards, the look a match writes, the preset, and the strip.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  DATA_RULES_MAX,
  baseOf,
  dataRuleSentence,
  evaluateDataLink,
  indexRecords,
  isLookColour,
  isShapeDataLink,
  leadingNumber,
  lookFields,
  ruleMatches,
  softTint,
  statusColourRules,
  withMatchedLook,
  withoutDataLinks,
  type DataRule,
  type ShapeDataLink,
} from './data-link';
import { elementValidationIssue } from './validate';
import { contrastRatio } from './colors';

const READ = {
  fields: ['Service', 'Status', 'Latency', 'Owner'],
  records: [
    { id: 'r2', n: '2', values: ['Payments', 'Down', '940 ms', 'Ada K.'] },
    { id: 'r3', n: '3', values: ['Search', 'Up', '120 ms', ''] },
    { id: 'r4', n: '4', values: ['Auth', 'Degraded', 'n/a', 'Bo'] },
  ],
};
const RULES = statusColourRules('Status');
const link = (extra: Partial<ShapeDataLink> = {}): ShapeDataLink => ({
  plan: 'P1',
  source: { kind: 'row', sheetId: 's1', row: 'r2' },
  rules: RULES,
  label: 'Owner',
  badge: 'Status',
  base: { fillColor: '#ffffff', strokeWidth: 'thin' },
  ...extra,
});

describe('the link guard', () => {
  it('takes every source kind', () => {
    expect(isShapeDataLink(link())).toBe(true);
    expect(
      isShapeDataLink(
        link({ source: { kind: 'key', sheetId: 's1', column: 'Service', value: 'X' } }),
      ),
    ).toBe(true);
    expect(
      isShapeDataLink(link({ source: { kind: 'card', boardId: 't1', card: 'c1' }, shown: 2 })),
    ).toBe(true);
  });

  it.each([
    ['no plan', { plan: '' }],
    ['a long id', { plan: 'x'.repeat(65) }],
    ['an unknown source', { source: { kind: 'cell', sheetId: 's1' } }],
    ['a key without a column', { source: { kind: 'key', sheetId: 's1', column: '', value: '' } }],
    ['too many rules', { rules: Array(DATA_RULES_MAX + 1).fill(RULES[0]) }],
    ['an unknown op', { rules: [{ field: 'Status', op: 'like', look: {} }] }],
    ['a bad colour', { rules: [{ field: 'Status', op: 'is', look: { fill: 'url(x)' } }] }],
    ['a thick false', { rules: [{ field: 'Status', op: 'is', look: { thick: false } }] }],
    ['a bad base width', { base: { strokeWidth: 'huge' } }],
    ['shown past the rules', { shown: 3 }],
    ['an empty label', { label: '' }],
  ])('refuses %s', (_name, extra) => {
    expect(isShapeDataLink({ ...link(), ...extra })).toBe(false);
  });

  it('is checked on a shape by the tab save', () => {
    const shape = { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 80, height: 40 };
    expect(elementValidationIssue({ ...shape, dataLink: link() })).toBeNull();
    expect(elementValidationIssue({ ...shape, dataLink: { plan: 'P1' } })).toMatchObject({
      field: 'dataLink',
    });
  });

  it('reads a colour by its characters', () => {
    expect(isLookColour('#e11d48')).toBe(true);
    expect(isLookColour('rose-500')).toBe(true);
    expect(isLookColour('red;')).toBe(false);
    expect(isLookColour('')).toBe(false);
  });
});

describe('leadingNumber', () => {
  it.each([
    ['940 ms', 940],
    ['  -1,250.5%', -1250.5],
    ['+3', 3],
    ['.5', 0.5],
    ['12abc', 12],
    ['n/a', null],
    ['', null],
    ['-', null],
  ])('%j reads %j', (text, want) => {
    expect(leadingNumber(text)).toBe(want);
  });

  it('scans a long value in linear time', () => {
    const long = `${'9'.repeat(25_000)}${',,,,'.repeat(6_250)}`;
    const ms = cpuMsOf(() => {
      for (let i = 0; i < 20; i++) leadingNumber(long);
      for (let i = 0; i < 20; i++) leadingNumber(`-${' '.repeat(50_000)}`);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(200));
  });
});

describe('rules', () => {
  const rule = (op: DataRule['op'], value?: string): DataRule => ({
    field: 'Status',
    op,
    ...(value === undefined ? {} : { value }),
    look: {},
  });

  it.each([
    ['is', 'down', ' Down ', true],
    ['is', 'Up', 'Down', false],
    ['isNot', 'Up', 'Down', true],
    ['contains', 'own', 'Down', true],
    ['contains', '', 'Down', false],
    ['above', '500', '940 ms', true],
    ['above', '500', 'n/a', false],
    ['below', '500', '120', true],
    ['below', 'x', '120', false],
    ['empty', undefined, '  ', true],
    ['filled', undefined, 'x', true],
    ['filled', undefined, '', false],
  ] as const)('%s %j against %j is %j', (op, value, against, want) => {
    expect(ruleMatches(rule(op, value), against)).toBe(want);
  });

  it('says a rule as a sentence', () => {
    expect(dataRuleSentence(rule('is', 'Down'))).toBe('Status is Down');
    expect(dataRuleSentence(rule('empty'))).toBe('Status is empty');
    expect(dataRuleSentence(rule('above', '5'))).toBe('Status is above 5');
  });
});

describe('evaluation', () => {
  const index = indexRecords(READ);

  it('finds a row, takes the first rule that matches, and reads label and badge', () => {
    const rules = [
      { field: 'Latency', op: 'above', value: '500', look: { stroke: '#f59e0b' } },
      ...RULES,
    ] as DataRule[];
    const out = evaluateDataLink(link({ rules }), index);
    expect(out.record?.id).toBe('r2');
    expect(out.matched).toBe(0);
    expect(out.look).toEqual({ stroke: '#f59e0b' });
    expect(out.label).toBe('Ada K.');
    expect(out.badge).toBe('Down');
  });

  it('finds a row by key, case and spaces aside, and a card by id', () => {
    const byKey = link({
      source: { kind: 'key', sheetId: 's1', column: 'Service', value: ' auth ' },
    });
    expect(evaluateDataLink(byKey, index)).toMatchObject({ matched: 1, badge: 'Degraded' });
    const card = link({ source: { kind: 'card', boardId: 't1', card: 'r3' } });
    expect(evaluateDataLink(card, index).matched).toBe(0);
  });

  it('answers no record, no match, and a field the read lacks', () => {
    expect(
      evaluateDataLink(link({ source: { kind: 'row', sheetId: 's1', row: 'zz' } }), index),
    ).toEqual({ record: null, matched: -1, look: null, label: null, badge: null });
    const key = link({ source: { kind: 'key', sheetId: 's1', column: 'Nope', value: 'Auth' } });
    expect(evaluateDataLink(key, index).record).toBeNull();
    const none = link({ rules: [{ field: 'Gone', op: 'filled', look: {} }], label: 'Gone' });
    expect(evaluateDataLink(none, index)).toMatchObject({ matched: -1, look: null, label: null });
  });
});

describe('the look a match writes', () => {
  it('lays the rule over base, and -1 is base', () => {
    const l = link();
    expect(lookFields(l, 2)).toEqual({
      fillColor: '#fff1f2',
      strokeColor: '#e11d48',
      strokeWidth: 'thick',
      textColor: '#0f172a',
    });
    expect(lookFields(l, 0)).toEqual({
      fillColor: '#ecfdf5',
      strokeColor: '#10b981',
      strokeWidth: 'thin',
      textColor: '#0f172a',
    });
    expect(lookFields(l, -1)).toEqual({ fillColor: '#ffffff', strokeWidth: 'thin' });
  });

  // The dark appearance draws a shape's unset text in light ink: a matched fill carries the ink that reads on it, so
  // the pale Status Colours keep dark text on the canvas and in a dark export, and a strong fill takes white.
  it('gives a matched fill the ink that reads on it, and puts the base ink back', () => {
    const l = { ...link(), base: { fillColor: '#ffffff', textColor: '#334155' } };
    for (const [i, rule] of l.rules.entries()) {
      const look = lookFields(l, i);
      expect(contrastRatio(look.textColor!, rule.look.fill!)).toBeGreaterThanOrEqual(4.5);
    }
    const strong = {
      ...l,
      rules: [{ field: 'Status', op: 'is' as const, value: 'Down', look: { fill: '#be123c' } }],
    };
    expect(lookFields(strong, 0).textColor).toBe('#ffffff');
    expect(lookFields(l, -1).textColor).toBe('#334155');
    const el = { id: 'a', fillColor: '#ffffff', textColor: '#334155', dataLink: l };
    expect(withMatchedLook(withMatchedLook(el, 2), -1)).toMatchObject({ textColor: '#334155' });
    expect(baseOf(el)).toMatchObject({ textColor: '#334155' });
  });

  it('writes the shape only when the matched rule changes, and records which', () => {
    const el = { id: 'a', fillColor: '#ffffff', strokeWidth: 'thin' as const, dataLink: link() };
    const down = withMatchedLook(el, 2);
    expect(down).toMatchObject({
      fillColor: '#fff1f2',
      strokeColor: '#e11d48',
      strokeWidth: 'thick',
    });
    expect(down.dataLink?.shown).toBe(2);
    expect(withMatchedLook(down, 2)).toBe(down);
    const back = withMatchedLook(down, -1);
    expect(back).toEqual({ id: 'a', fillColor: '#ffffff', strokeWidth: 'thin', dataLink: link() });
    expect(withMatchedLook(back, -1)).toBe(back);
  });

  it("takes a shape's own colours as its base", () => {
    expect(baseOf({ fillColor: 'x', strokeWidth: 'thick' })).toEqual({
      fillColor: 'x',
      strokeWidth: 'thick',
    });
    expect(baseOf({})).toEqual({});
  });
});

describe('Status Colours', () => {
  it("uses each coloured choice's colour, or the usual three", () => {
    expect(
      statusColourRules('Status', [
        { v: 'Live', c: '#10b981' },
        { v: 'Plain' },
        { v: 'Off', c: '#e11d48' },
      ]),
    ).toEqual([
      {
        field: 'Status',
        op: 'is',
        value: 'Live',
        look: { fill: softTint('#10b981'), stroke: '#10b981' },
      },
      {
        field: 'Status',
        op: 'is',
        value: 'Off',
        look: { fill: softTint('#e11d48'), stroke: '#e11d48' },
      },
    ]);
    expect(statusColourRules('Status').map((r) => r.value)).toEqual(['Up', 'Degraded', 'Down']);
  });

  it('tints a colour toward white', () => {
    expect(softTint('#000000')).toBe('#e6e6e6');
    expect(softTint('rose')).toBe('rose');
  });
});

describe('withoutDataLinks', () => {
  it('drops every link and keeps the colours, and hands back the same list when none is linked', () => {
    const plain = [{ id: 'b', fillColor: 'x' }];
    expect(withoutDataLinks(plain)).toBe(plain);
    expect(
      withoutDataLinks([{ id: 'a', fillColor: '#fff1f2', dataLink: link() }, plain[0]!]),
    ).toEqual([{ id: 'a', fillColor: '#fff1f2' }, plain[0]]);
  });
});
