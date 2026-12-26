// Diagram Check's words (docs/specs/008-canvas/diagram-check.md "What it shows", "Fixes"): every lint code says its
// finding in people's words, naming elements by their labels and never a code or a ref, and offers a one-press fix only
// where the lint's own is mechanical.
import { describe, expect, it } from 'vitest';
import {
  LINT_CODES,
  LINT_SEVERITY,
  type LintCode,
  type LintFinding,
} from '@livediagram/api-schema';
import { computeRefs, type Element } from '@livediagram/document';
import { CHECK_NAME_MAX, explainFindings, type CheckFinding } from './explain';
import { arrow, box, frame } from './fixtures/build';

const elements: Element[] = [
  box('orders', 0, 0, { label: 'Orders' }),
  box('bus', 400, 0, { label: 'Event Bus' }),
  box('pay', 200, 0, { label: 'Payments' }),
  box('blank', 0, 300, { label: '' }),
  { ...frame('core', -40, -40, 700, 200), label: 'Core Services' },
  arrow('ob', 'orders', 'bus', ['e', 'w'], { label: 'order placed' }),
  arrow('pb', 'pay', 'bus'),
  arrow('lost', 'orders', 'gone'),
  {
    id: 'card1',
    type: 'shape',
    shape: 'card',
    x: 0,
    y: 500,
    width: 100,
    height: 80,
    label: 'Billing',
  },
  {
    id: 'actor1',
    type: 'shape',
    shape: 'actor',
    x: 600,
    y: 300,
    width: 60,
    height: 100,
    label: 'Customer',
  },
];
const tab = { elements };
const refs = computeRefs(elements.map((el) => el.id));
const ref = (id: string) => refs.refOf(id);

const finding = (code: LintCode, refsOf: string[], message: string, fix: string): LintFinding => ({
  code,
  severity: LINT_SEVERITY[code],
  refs: refsOf.map(ref),
  message,
  fix,
});

const one = (f: LintFinding): CheckFinding => explainFindings(tab, [f])[0]!;

// A finding of every code, as the checks word them (checks/*.ts) and fixes.ts fixes them.
const EVERY: Record<LintCode, LintFinding> = {
  'box-overlap': finding(
    'box-overlap',
    ['orders', 'pay'],
    'orders overlaps pay',
    'move pay right-of:orders',
  ),
  'arrow-dangling': finding(
    'arrow-dangling',
    ['lost'],
    'lost points at a missing element',
    'rm lost',
  ),
  'arrow-behind-box': finding(
    'arrow-behind-box',
    ['ob', 'pay'],
    'orders→bus passes behind pay',
    'set orders->bus line=angled',
  ),
  'edge-crossings': finding(
    'edge-crossings',
    ['ob', 'pb'],
    'orders→bus, pay→bus: 7 crossings among 12 arrows, limit 3',
    'layout type:shape',
  ),
  'edge-overlap': finding(
    'edge-overlap',
    ['ob', 'pb'],
    'orders→bus and pay→bus run on top of each other for 80 px',
    'move pay by=0,40',
  ),
  'label-collision': finding(
    'label-collision',
    ['ob', 'pay'],
    'orders→bus label overlaps pay',
    'set orders->bus label="<at most 9 characters>"',
  ),
  'label-overflow': finding(
    'label-overflow',
    ['orders'],
    'orders needs 4 lines, holds 2',
    'set orders text=sm',
  ),
  'node-isolated': finding(
    'node-isolated',
    ['blank'],
    'blank has no arrows',
    'connect <ref> -> blank',
  ),
  'group-escape': finding(
    'group-escape',
    ['bus', 'core'],
    'bus sticks out of core',
    'move bus inside:core',
  ),
  'group-split-edges': finding(
    'group-split-edges',
    ['core'],
    'core: 12 of 13 arrows cross its border',
    'unwrap core',
  ),
  'duplicate-label': finding(
    'duplicate-label',
    ['orders', 'pay'],
    'orders, pay share "Orders"',
    'set pay label="<text>"',
  ),
  'flow-backwards': finding(
    'flow-backwards',
    ['pb'],
    'pay→bus points up, against the flow down',
    'rewire pb from=bus to=pay',
  ),
  'aspect-extreme': finding(
    'aspect-extreme',
    [],
    'drawing: 2400×300, 8.0 times wider than tall',
    'layout type:shape direction=down',
  ),
  'colour-on-themed': finding(
    'colour-on-themed',
    ['orders'],
    'orders sets its fill and stroke on a themed tab',
    'set orders fill= stroke=',
  ),
  'text-overflow': finding(
    'text-overflow',
    ['orders', 'pay'],
    'orders prints over pay',
    'move pay below:orders',
  ),
};

describe('explainFindings: every code in plain words', () => {
  it('covers every lint code', () => {
    expect(Object.keys(EVERY).sort()).toEqual([...LINT_CODES].sort());
  });

  it.each(LINT_CODES)('%s: a sentence with names, never a code or a ref', (code) => {
    const f = EVERY[code];
    const out = one(f);
    expect(out.text).toMatch(/^["A-Z0-9].*\.$/);
    expect(out.text).not.toContain(code);
    expect(out.text).not.toContain('→');
    expect(out.text).not.toContain('->');
    // Refs that are not also a word of a label never show.
    for (const r of f.refs)
      if (!['orders', 'bus', 'pay'].includes(r)) expect(out.text).not.toContain(r);
    expect(out.severity).toBe(LINT_SEVERITY[code]);
    expect(out.key).toBe(`${code}:${f.refs.join(',')}`);
    expect(out.kind).toBe(code);
    // The name a group's row gives it starts with a capital and never shows a ref.
    expect(out.subject).toMatch(/^["A-Z]/);
  });

  it('box-overlap names both boxes and moves the second apart', () => {
    const out = one(EVERY['box-overlap']);
    expect(out.text).toBe('"Orders" overlaps "Payments".');
    expect(out.elementIds).toEqual(['orders', 'pay']);
    // Its row in a group names what the fix moves.
    expect(out.subject).toBe('"Payments"');
    expect(out.fix).toEqual({
      kind: 'edit',
      action: 'MoveApart',
      line: 'move pay right-of:orders',
      subject: '"Payments"',
      // The element the line changes, so the view can hold the fix while it is locked.
      elementId: 'pay',
    });
  });

  it('arrow-dangling deletes the broken arrow', () => {
    const out = one(EVERY['arrow-dangling']);
    expect(out.text).toBe('An arrow points at something that is no longer there.');
    expect(out.fix).toMatchObject({ kind: 'edit', action: 'Delete', line: 'rm lost' });
  });

  it('arrow-behind-box names the arrow by its ends and reroutes it', () => {
    const out = one(EVERY['arrow-behind-box']);
    expect(out.text).toBe('The arrow from "Orders" to "Event Bus" passes behind "Payments".');
    expect(out.elementIds).toEqual(['ob', 'pay']);
    expect(out.subject).toBe('The arrow from "Orders" to "Event Bus"');
    expect(out.fix).toMatchObject({
      kind: 'edit',
      action: 'Reroute',
      subject: 'the arrow from "Orders" to "Event Bus"',
      elementId: 'ob',
    });
    expect(out.advice).toBeUndefined();
  });

  it('arrow-behind-box with no clear style moves the box instead', () => {
    const out = one({ ...EVERY['arrow-behind-box'], fix: 'move pay by=0,120' });
    expect(out.fix).toMatchObject({
      kind: 'edit',
      action: 'Move',
      subject: '"Payments"',
      elementId: 'pay',
    });
  });

  it('edge-crossings counts the crossings and offers Tidy Up', () => {
    const out = one(EVERY['edge-crossings']);
    expect(out.text).toBe('Arrows cross each other 7 times, which makes this tab hard to follow.');
    expect(out.fix).toEqual({ kind: 'tidy' });
  });

  it('edge-crossings on a framed tab reroutes the arrow its fix names, else offers Tidy Up', () => {
    expect(one({ ...EVERY['edge-crossings'], fix: 'set ob line=curved' }).fix).toMatchObject({
      action: 'Reroute',
    });
    expect(
      one({ ...EVERY['edge-crossings'], fix: 'move a box so ob crosses fewer lines' }).fix,
    ).toEqual({ kind: 'tidy' });
  });

  it('edge-overlap says on top of each other, or side by side', () => {
    expect(one(EVERY['edge-overlap']).text).toBe(
      'The arrow from "Orders" to "Event Bus" and the arrow from "Payments" to "Event Bus" run on top of each other.',
    );
    expect(
      one({ ...EVERY['edge-overlap'], message: 'x and y run side by side for 90 px' }).text,
    ).toContain('run side by side, too close to tell apart');
    expect(one(EVERY['edge-overlap']).fix).toMatchObject({ action: 'Move' });
  });

  it('label-collision says what the label overlaps and how short it should be', () => {
    const out = one(EVERY['label-collision']);
    expect(out.text).toBe(
      'The label on the arrow from "Orders" to "Event Bus" overlaps "Payments".',
    );
    expect(out.advice).toBe('Shorten its label to 9 characters or fewer.');
    expect(out.fix).toBeNull();
  });

  it('label-collision: a struck label moves along its line', () => {
    const out = one(
      finding(
        'label-collision',
        ['ob', 'pb'],
        'orders→bus label struck by pay→bus',
        'set orders->bus labelOffset={"t":0.3,"offset":0}',
      ),
    );
    expect(out.text).toBe(
      'The label on the arrow from "Orders" to "Event Bus" is crossed by the arrow from "Payments" to "Event Bus".',
    );
    expect(out.fix).toMatchObject({ action: 'MoveLabel' });
  });

  it("label-collision: a label over another's label", () => {
    const out = one(
      finding(
        'label-collision',
        ['ob', 'pb'],
        "orders→bus label overlaps pay→bus's label",
        'set orders->bus label="<at most 4 characters>"',
      ),
    );
    expect(out.text).toBe(
      'The label on the arrow from "Orders" to "Event Bus" overlaps the label on the arrow from "Payments" to "Event Bus".',
    );
  });

  it("label-collision: an actor's name moves under its figure", () => {
    const out = one(
      finding(
        'label-collision',
        ['actor1'],
        `${ref('actor1')} name is written over its figure`,
        `set ${ref('actor1')} textAlignY=bottom`,
      ),
    );
    expect(out.text).toBe('The name of "Customer" is written over its figure.');
    expect(out.fix).toMatchObject({ action: 'MoveName' });
  });

  it('label-overflow: lines, a word, a heading, a card title and a card body', () => {
    expect(one(EVERY['label-overflow']).text).toBe(
      'The text in "Orders" does not fit: it needs 4 lines and has room for 2.',
    );
    expect(one(EVERY['label-overflow']).fix).toMatchObject({ action: 'SmallerText' });
    const long = one({
      ...EVERY['label-overflow'],
      fix: 'set orders label="<text>" note="<text>"',
    });
    expect(long.fix).toBeNull();
    expect(long.advice).toBe('Shorten its text; detail can go in a note.');
    const word = one(
      finding(
        'label-overflow',
        ['orders'],
        'orders word "Reconciliation" breaks: its box is narrower than the word',
        'set orders width=180',
      ),
    );
    expect(word.text).toBe(
      '"Orders" is narrower than the word "Reconciliation", which breaks mid-word.',
    );
    expect(word.fix).toMatchObject({ action: 'Widen', line: 'set orders width=180' });
    expect(
      one(
        finding(
          'label-overflow',
          ['core'],
          'core heading is wider than its box',
          'set core width=300',
        ),
      ).text,
    ).toBe('The heading of "Core Services" is wider than its box.');
    const card = ref('card1');
    expect(
      one(
        finding(
          'label-overflow',
          ['card1'],
          `${card} title and subtitle cut short`,
          `set ${card} width=220`,
        ),
      ).text,
    ).toBe('The title and subtitle on "Billing" is cut short.');
    const body = one(
      finding('label-overflow', ['card1'], `${card} body cut short`, `set ${card} height=140`),
    );
    expect(body.text).toBe('The description on "Billing" is cut off at its foot.');
    expect(body.fix).toMatchObject({ action: 'MakeTaller' });
  });

  it('node-isolated names an unlabelled box by its kind and has advice, no fix', () => {
    const out = one(EVERY['node-isolated']);
    expect(out.text).toBe('An unnamed square has no arrows to or from it.');
    expect(out.fix).toBeNull();
    expect(out.advice).toContain('Connect it');
  });

  it('group-escape moves the member inside', () => {
    const out = one(EVERY['group-escape']);
    expect(out.text).toBe('"Event Bus" sticks out of "Core Services".');
    expect(out.fix).toMatchObject({ action: 'MoveInside' });
  });

  it('group-split-edges counts the arrows', () => {
    expect(one(EVERY['group-split-edges']).text).toBe(
      '12 of the 13 arrows of "Core Services" cross its border.',
    );
    expect(one(EVERY['group-split-edges']).fix).toBeNull();
  });

  it('duplicate-label quotes the label once', () => {
    expect(one(EVERY['duplicate-label']).text).toBe('2 boxes share the label "Orders".');
  });

  it('flow-backwards has advice, no fix (a rewire changes the meaning)', () => {
    const out = one(EVERY['flow-backwards']);
    expect(out.text).toBe(
      'The arrow from "Payments" to "Event Bus" points against the flow of the diagram.',
    );
    expect(out.fix).toBeNull();
  });

  it('aspect-extreme gives the ratio and offers Tidy Up', () => {
    const out = one(EVERY['aspect-extreme']);
    expect(out.text).toBe('The drawing is 8 times wider than it is tall.');
    expect(out.fix).toEqual({ kind: 'tidy' });
    expect(
      one({ ...EVERY['aspect-extreme'], message: 'drawing: 300×1500, 5.0 times taller than wide' })
        .text,
    ).toBe('The drawing is 5 times taller than it is wide.');
  });

  it('colour-on-themed names the fields and hands colour back to the theme', () => {
    const out = one(EVERY['colour-on-themed']);
    expect(out.text).toBe(`"Orders" uses its own fill and border rather than the theme's.`);
    expect(out.fix).toMatchObject({ action: 'UseTheme', line: 'set orders fill= stroke=' });
  });

  it('text-overflow moves the second text below', () => {
    const out = one(EVERY['text-overflow']);
    expect(out.text).toBe('"Orders" is printed over "Payments".');
    expect(out.fix).toMatchObject({ action: 'MoveApart' });
    // Lines running far past the first text's box carry their own gap.
    const far = one({ ...EVERY['text-overflow'], fix: 'move pay below:orders gap:216' });
    expect(far.fix).toMatchObject({
      action: 'MoveApart',
      line: 'move pay below:orders gap:216',
      elementId: 'pay',
    });
  });
});

describe('fixes that are not mechanical get no button', () => {
  it.each([
    'connect <ref> -> orders',
    'unwrap core',
    'rewire pb from=bus to=pay',
    'set pay label="<text>"',
    'rm orders',
    'set orders width=1, or set orders height=2',
    'move orders by=1,1; rm pay',
    'set nowhere width=100',
    'set orders width=100 height=20',
    'move orders somewhere',
    'set orders label=Hi',
    'order orders front',
  ])('%s', (line) => {
    expect(one({ ...EVERY['label-overflow'], fix: line }).fix).toBeNull();
  });
});

describe('names', () => {
  it('cuts a long label with an ellipsis and collapses white space', () => {
    const long = 'A very long label that goes on and on past the limit';
    const out = explainFindings(
      { elements: [box('x', 0, 0, { label: `${long}\n  more` })] },
      [finding('node-isolated', [], 'x has no arrows', 'connect <ref> -> x')].map((f) => ({
        ...f,
        refs: [computeRefs(['x']).refOf('x')],
      })),
    )[0]!;
    // The name in its quotes.
    const name = out.text.slice(1, out.text.indexOf('" has no arrows'));
    expect(name.length).toBeLessThanOrEqual(CHECK_NAME_MAX);
    expect(name.endsWith('…')).toBe(true);
  });

  it('names an arrow with a free end by its label, else as an arrow', () => {
    const free: Element = {
      id: 'f',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 10, y: 0 },
      label: 'retry',
    };
    const els = [free];
    const r = computeRefs(['f']).refOf('f');
    const f = finding('flow-backwards', [], `${r} points up`, 'x');
    expect(explainFindings({ elements: els }, [{ ...f, refs: [r] }])[0]!.text).toMatch(
      /^The arrow labelled "retry"/,
    );
    const bare = [{ ...free, label: '' } as Element];
    expect(explainFindings({ elements: bare }, [{ ...f, refs: [r] }])[0]!.text).toMatch(
      /^An arrow/,
    );
  });

  it('names a ref the tab no longer holds plainly', () => {
    const out = one(finding('node-isolated', [], 'zz has no arrows', 'x'));
    expect(out.text).toBe('Something no longer there has no arrows to or from it.');
  });
});

describe('an unlabelled element is named by its kind', () => {
  it.each([
    ['text', 'an unnamed text box'],
    ['sticky', 'an unnamed sticky note'],
    ['table', 'an unnamed table'],
    ['image', 'an unnamed picture'],
    ['freehand', 'an unnamed element'],
  ])('%s', (type, name) => {
    const el = {
      id: 'k',
      type,
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      label: '',
    } as unknown as Element;
    const r = computeRefs(['k']).refOf('k');
    const out = explainFindings({ elements: [el] }, [
      {
        code: 'node-isolated',
        severity: 'warning',
        refs: [r],
        message: `${r} has no arrows`,
        fix: 'x',
      },
    ])[0]!;
    expect(out.text).toBe(
      `${name.charAt(0).toUpperCase()}${name.slice(1)} has no arrows to or from it.`,
    );
  });
});

describe('odd messages still read', () => {
  it('an arrow selector that joins nothing gets no fix', () => {
    expect(
      one({ ...EVERY['arrow-behind-box'], fix: 'set bus->orders line=angled' }).fix,
    ).toBeNull();
  });

  it('a colour finding that names no field says colour', () => {
    expect(one({ ...EVERY['colour-on-themed'], message: 'orders is off theme' }).text).toBe(
      `"Orders" uses its own colour rather than the theme's.`,
    );
  });

  it('a label collision naming nothing it hits still reads', () => {
    expect(one(finding('label-collision', ['ob'], 'orders→bus label overlaps', 'x')).text).toBe(
      'The label on the arrow from "Orders" to "Event Bus" collides with something.',
    );
  });

  it('reads a number followed by a full stop', () => {
    expect(
      one({ ...EVERY['aspect-extreme'], message: 'drawing: 9×1, 4. times wider than tall' }).text,
    ).toBe('The drawing is 4 times wider than it is tall.');
  });
});

describe('lists', () => {
  it('joins three names with commas and "and"', () => {
    const out = one({
      ...EVERY['arrow-behind-box'],
      refs: [ref('ob'), ref('pay'), ref('blank'), ref('card1')],
    });
    expect(out.text).toBe(
      'The arrow from "Orders" to "Event Bus" passes behind "Payments", an unnamed square and "Billing".',
    );
  });
});

it('a colour finding cut short of its ending says colour', () => {
  expect(
    explainFindings(tab, [{ ...EVERY['colour-on-themed'], message: 'orders sets its fill' }])[0]!
      .text,
  ).toBe(`"Orders" uses its own colour rather than the theme's.`);
});
