// The Family tree template (docs/specs/008-canvas/canvas-and-palette.md "Templates"): three generations of the
// Okafor and Lindqvist families, meeting in the middle generation.
//
// Each generation is a tinted band named in a left rail. Every person is a card (docs/specs/009-elements/card.md)
// with an Initial monogram in their family line's hue, their name, their years and where they were born; someone who
// has died is a muted card with a dashed edge. A couple are joined through a small union dot between them, captioned
// with how and when (a dashed line for partners who did not marry); their children hang from that dot on the shared
// tree rake, an adopted child's line dashed. A key runs along the title's line, and two family stories sit in the
// grandparents' row, each pinned to the person it is about by a short line.
//
// Layers: "Generations" holds the bands, rail and legend; "People" the cards, lines, unions and notes.
//
// Pure: takes a centre (cx, cy), returns a fresh Element[].

import {
  createArrow,
  createPinnedArrow,
  createShape,
  createSticky,
  createText,
  type Element,
  type ShapeElement,
} from '@livediagram/document';
import { rake } from './template-rake';
import { techHeader, TECH_HEADER_H } from './template-builders-technical-kit';
import { CONTENT, INK, MUTED, PAPER, SCAFFOLD } from './template-report-kit';

const TITLE = 'The Okafor–Lindqvist family tree';
const CAPTION =
  'Three generations, two families meeting in the middle. Couples join through the dot between them; children hang from it.';

const RAIL_W = 210;
const CARD_W = 220;
const CARD_H = 100;
const BAND_H = 128;
const BAND_GAP = 56;
const UNION = 14;
// The tree's width: the right-most card's left edge, and its width.
const TREE_W = 1476 + CARD_W;
const STORY_W = 236;

// Family lines, by surname: the monogram's hue.
const LINE_HUE = {
  okafor: '#ea580c',
  lindqvist: '#0284c7',
  reyes: '#7c3aed',
  berg: '#0d9488',
} as const;
type Line = keyof typeof LINE_HUE;

type Person = {
  id: string;
  name: string;
  years: string;
  born: string;
  line: Line;
  gen: 0 | 1 | 2;
  // Left edge, in px from the tree's left.
  x: number;
  died?: true;
};

const PEOPLE: readonly Person[] = [
  {
    id: 'chidi',
    name: 'Chidi Okafor',
    years: '1946 – 2018',
    born: 'Enugu, Nigeria',
    line: 'okafor',
    gen: 0,
    x: 290,
    died: true,
  },
  {
    id: 'ngozi',
    name: 'Ngozi Okafor',
    years: 'b. 1950 · née Eze',
    born: 'Onitsha, Nigeria',
    line: 'okafor',
    gen: 0,
    x: 606,
  },
  {
    id: 'lars',
    name: 'Lars Lindqvist',
    years: 'b. 1948',
    born: 'Uppsala, Sweden',
    line: 'lindqvist',
    gen: 0,
    x: 870,
  },
  {
    id: 'margit',
    name: 'Margit Lindqvist',
    years: '1951 – 2021',
    born: 'Gothenburg, Sweden',
    line: 'lindqvist',
    gen: 0,
    x: 1186,
    died: true,
  },
  {
    id: 'tom',
    name: 'Tom Reyes',
    years: 'b. 1977',
    born: 'Manila, Philippines',
    line: 'reyes',
    gen: 1,
    x: 0,
  },
  {
    id: 'adaeze',
    name: 'Adaeze Okafor',
    years: 'b. 1978',
    born: 'Leeds, England',
    line: 'okafor',
    gen: 1,
    x: 316,
  },
  {
    id: 'emeka',
    name: 'Emeka Okafor',
    years: 'b. 1974',
    born: 'Lagos, Nigeria',
    line: 'okafor',
    gen: 1,
    x: 580,
  },
  {
    id: 'sofia',
    name: 'Sofia Lindqvist',
    years: 'b. 1976',
    born: 'Uppsala, Sweden',
    line: 'lindqvist',
    gen: 1,
    x: 896,
  },
  {
    id: 'erik',
    name: 'Erik Lindqvist',
    years: 'b. 1979',
    born: 'Uppsala, Sweden',
    line: 'lindqvist',
    gen: 1,
    x: 1160,
  },
  {
    id: 'jonas',
    name: 'Jonas Berg',
    years: 'b. 1980',
    born: 'Bergen, Norway',
    line: 'berg',
    gen: 1,
    x: 1476,
  },
  {
    id: 'maya',
    name: 'Maya Reyes',
    years: 'b. 2010',
    born: 'Leeds, England',
    line: 'reyes',
    gen: 2,
    x: 158,
  },
  {
    id: 'kemi',
    name: 'Kemi Okafor',
    years: 'b. 2004',
    born: 'Leeds, England',
    line: 'okafor',
    gen: 2,
    x: 606,
  },
  {
    id: 'leo',
    name: 'Leo Okafor',
    years: 'b. 2007',
    born: 'Leeds, England',
    line: 'okafor',
    gen: 2,
    x: 870,
  },
  {
    id: 'astrid',
    name: 'Astrid Berg',
    years: 'b. 2015 · adopted',
    born: 'Tallinn, Estonia',
    line: 'berg',
    gen: 2,
    x: 1318,
  },
];

// The couples, left partner first: how they are joined, and their children (adopted ones marked).
const UNIONS: readonly {
  a: string;
  b: string;
  caption: string;
  married: boolean;
  children: readonly (readonly [string, boolean?])[];
}[] = [
  { a: 'chidi', b: 'ngozi', caption: 'm. 1972', married: true, children: [['adaeze'], ['emeka']] },
  { a: 'lars', b: 'margit', caption: 'm. 1974', married: true, children: [['sofia'], ['erik']] },
  { a: 'tom', b: 'adaeze', caption: 'since 2006', married: false, children: [['maya']] },
  { a: 'emeka', b: 'sofia', caption: 'm. 2002', married: true, children: [['kemi'], ['leo']] },
  { a: 'erik', b: 'jonas', caption: 'm. 2014', married: true, children: [['astrid', true]] },
];

const GENERATIONS = [
  { name: 'Grandparents', tint: '#fff7ed' },
  { name: 'Parents', tint: '#f0f9ff' },
  { name: 'Children', tint: '#f0fdf4' },
];

// Two stories in the grandparents' row, one beside each end of it, each pinned to its person.
const STORIES: readonly { about: string; text: string; fill: string; side: 'left' | 'right' }[] = [
  {
    about: 'chidi',
    text: 'Chidi moved the family from Lagos to Leeds in 1977, one suitcase each.',
    fill: '#fed7aa',
    side: 'left',
  },
  {
    about: 'margit',
    text: 'Margit taught the whole family to swim in the lake at Sigtuna.',
    fill: '#bae6fd',
    side: 'right',
  },
];

export function buildFamilyTree(cx: number, cy: number): Element[] {
  const width = RAIL_W + TREE_W + 20;
  const bandsH = 3 * BAND_H + 2 * BAND_GAP;
  const height = TECH_HEADER_H + 24 + bandsH;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const treeX = x0 + RAIL_W;
  const bandY = (g: number) => y0 + TECH_HEADER_H + 24 + g * (BAND_H + BAND_GAP);

  const out: Element[] = [
    ...techHeader(x0, y0, width, TITLE, CAPTION, {
      title: CONTENT.layerId,
      caption: SCAFFOLD.layerId,
    }),
    ...key(x0 + width, y0 + 12),
    ...GENERATIONS.flatMap((g, i): Element[] => [
      {
        ...createShape('square', x0, bandY(i)),
        width,
        height: BAND_H,
        label: '',
        fillColor: g.tint,
        strokeColor: g.tint,
        borderRadius: 'md',
        themeLockFill: true,
        ...SCAFFOLD,
      },
      {
        ...createText(x0 + 20, bandY(i) + BAND_H / 2 - 16),
        width: RAIL_W - 30,
        height: 32,
        label: g.name,
        textSize: 'md',
        textBold: true,
        textColor: INK,
        textAlignX: 'left',
        ...SCAFFOLD,
      },
    ]),
  ];
  const cards = new Map<string, ShapeElement>();
  for (const p of PEOPLE) {
    const card = person(p, treeX + p.x, bandY(p.gen) + (BAND_H - CARD_H) / 2);
    cards.set(p.id, card);
    out.push(card);
  }
  for (const u of UNIONS) out.push(...union(u, cards));
  out.push(...stories(treeX, cards));
  return out;
}

function person(p: Person, x: number, y: number): ShapeElement {
  return {
    ...createShape('card', x, y),
    width: CARD_W,
    height: CARD_H,
    cardMedia: 'initial',
    pageTitle: p.name,
    pageSubtitle: p.years,
    label: p.born,
    textSize: 'sm',
    textColor: p.died ? '#475569' : INK,
    fillColor: p.died ? '#f1f5f9' : PAPER,
    strokeColor: LINE_HUE[p.line],
    strokeWidth: 'medium',
    ...(p.died ? { strokeStyle: 'dashed' as const } : {}),
    themeLockFill: true,
    ...CONTENT,
  };
}

const LINK = { arrowEnds: 'none', strokeColor: '#64748b', strokeWidth: 2 } as const;

// A couple: a union dot between them, a line from each, its caption under it, and a line to each child.
function union(u: (typeof UNIONS)[number], cards: Map<string, ShapeElement>): Element[] {
  const a = cards.get(u.a)!;
  const b = cards.get(u.b)!;
  const dotX = (a.x + a.width + b.x) / 2;
  const dotY = a.y + a.height / 2;
  const dot: ShapeElement = {
    ...createShape('circle', Math.round(dotX - UNION / 2), Math.round(dotY - UNION / 2)),
    width: UNION,
    height: UNION,
    label: '',
    fillColor: '#64748b',
    strokeColor: '#64748b',
    themeLockFill: true,
    ...CONTENT,
  };
  const style = u.married ? {} : { strokeStyle: 'dashed' as const };
  const out: Element[] = [
    dot,
    {
      ...createPinnedArrow(a.id, 'e', dot.id, 'w'),
      ...LINK,
      strokeWidth: 3,
      ...style,
      exactStart: true,
      exactEnd: true,
      ...CONTENT,
    },
    {
      ...createPinnedArrow(b.id, 'w', dot.id, 'e'),
      ...LINK,
      strokeWidth: 3,
      ...style,
      exactStart: true,
      exactEnd: true,
      ...CONTENT,
    },
    {
      ...createText(Math.round(dotX - 50), Math.round(dotY - 36)),
      width: 100,
      height: 22,
      label: u.caption,
      textSize: 'sm',
      textColor: MUTED,
      ...CONTENT,
    },
  ];
  for (const [id, adopted] of u.children) {
    const c = cards.get(id)!;
    out.push({
      ...createPinnedArrow(dot.id, 's', c.id, 'n'),
      ...LINK,
      arrowStyle: 'angled',
      ...(adopted ? { strokeStyle: 'dashed' as const } : {}),
      curvePoints: rake({ x: dotX, y: dotY + UNION / 2 }, { x: c.x + c.width / 2, y: c.y }),
      exactStart: true,
      ...CONTENT,
    });
  }
  return out;
}

// The key, right-aligned on the title's line: each line style (and the muted card) beside the word for it.
function key(right: number, y: number): Element[] {
  const rows: { label: string; w: number; dashed?: true; thick?: true; died?: true }[] = [
    { label: 'Married', w: 72, thick: true },
    { label: 'Partners', w: 80, thick: true, dashed: true },
    { label: 'Child', w: 50 },
    { label: 'Adopted', w: 76, dashed: true },
    { label: 'Has died', w: 76, died: true },
  ];
  const swatch = 44;
  const total = rows.reduce((sum, r) => sum + swatch + 8 + r.w, 0) + (rows.length - 1) * 24;
  let x = right - total;
  const out: Element[] = [];
  for (const r of rows) {
    out.push(
      r.died
        ? {
            ...createShape('square', x, y + 2),
            width: swatch,
            height: 24,
            label: '',
            fillColor: '#f1f5f9',
            strokeColor: '#94a3b8',
            strokeStyle: 'dashed',
            borderRadius: 'md',
            themeLockFill: true,
            ...SCAFFOLD,
          }
        : {
            ...createArrow(x, y + 14, x + swatch, y + 14),
            ...LINK,
            strokeWidth: r.thick ? 3 : 2,
            ...(r.dashed ? { strokeStyle: 'dashed' as const } : {}),
            ...SCAFFOLD,
          },
      {
        ...createText(x + swatch + 8, y + 2),
        width: r.w,
        height: 24,
        label: r.label,
        textSize: 'sm',
        textAlignX: 'left',
        ...SCAFFOLD,
      },
    );
    x += swatch + 8 + r.w + 24;
  }
  return out;
}

// The stories: a note level with its person in the grandparents' row, joined by a short dotted line.
function stories(treeX: number, cards: Map<string, ShapeElement>): Element[] {
  return STORIES.flatMap((s): Element[] => {
    const card = cards.get(s.about)!;
    const x = s.side === 'left' ? treeX : treeX + TREE_W - STORY_W;
    const note = {
      ...createSticky(x, card.y),
      width: STORY_W,
      height: CARD_H,
      label: s.text,
      textSize: 'sm' as const,
      fillColor: s.fill,
      textColor: INK,
      ...CONTENT,
    };
    return [
      note,
      {
        ...(s.side === 'left'
          ? createPinnedArrow(note.id, 'e', card.id, 'w')
          : createPinnedArrow(note.id, 'w', card.id, 'e')),
        strokeColor: '#94a3b8',
        strokeWidth: 1.5,
        strokeStyle: 'dotted',
        arrowheadShape: 'circle',
        ...CONTENT,
      },
    ];
  });
}
