// Porter's Five Forces (docs/specs/008-canvas/canvas-and-palette.md "Templates"): how hard one market is to make
// money in, worked for the café the SWOT and PESTLE scan (Brightside Coffee, weighing a café in York), so the three
// strategy templates tell one story. Competitive Rivalry sits at the centre with the four outside forces around it
// in a plus, each pressing in with a thick arrow. Every force is a tinted panel with a glyph, its name, a rating chip
// on its top edge worded for the force ("Threat: Medium", "Power: High"), its guiding question and two findings on
// stickies. The caption names the market being judged; a "What it means for us" strip under the plus turns the
// ratings into moves, as the SWOT's "So what?" does.
//
// Pure: takes a centre (cx, cy) and returns a fresh Element[].

import {
  createPinnedArrow,
  createShape,
  createSticky,
  createText,
  type Anchor,
  type Element,
} from '@livediagram/document';
import { PAPER_INK } from '@liveworkspace/template-previews/template-inks';
import { TEMPLATE_CONTENT_LAYER_ID, TEMPLATE_SCAFFOLD_LAYER_ID } from './template-layers';

type Hue = { fill: string; stroke: string; header: string; sticky: { fill: string; text: string } };

const HUES = {
  violet: {
    fill: '#ede9fe',
    stroke: '#c4b5fd',
    header: '#6d28d9',
    sticky: { fill: '#ddd6fe', text: '#2e1065' },
  },
  blue: {
    fill: '#dbeafe',
    stroke: '#93c5fd',
    header: '#1d4ed8',
    sticky: { fill: '#bae6fd', text: '#082f49' },
  },
  green: {
    fill: '#dcfce7',
    stroke: '#86efac',
    header: '#15803d',
    sticky: { fill: '#bbf7d0', text: '#052e16' },
  },
  amber: {
    fill: '#fef3c7',
    stroke: '#f59e0b',
    header: '#b45309',
    sticky: { fill: '#fde68a', text: '#451a03' },
  },
  rose: {
    fill: '#ffe4e6',
    stroke: '#fda4af',
    header: '#be123c',
    sticky: { fill: '#fecdd3', text: '#4c0519' },
  },
} satisfies Record<string, Hue>;

type Rating = 'High' | 'Medium' | 'Low';

// A rating chip's solid fill: the deeper the colour, the harder the force squeezes.
const RATING_FILL: Record<Rating, string> = {
  High: '#be123c',
  Medium: '#b45309',
  Low: '#15803d',
};

type Force = {
  title: string;
  icon: string;
  hue: keyof typeof HUES;
  // Where it sits in the plus: column and row, 0..2, the centre at (1, 1).
  col: number;
  row: number;
  // What the rating measures, worded for the force ("Threat", "Power", "Intensity").
  measure: string;
  rating: Rating;
  question: string;
  findings: [string, string];
};

const FORCES: Force[] = [
  {
    title: 'Competitive Rivalry',
    icon: 'flame',
    hue: 'rose',
    col: 1,
    row: 1,
    measure: 'Intensity',
    rating: 'High',
    question: 'How many rivals, and how alike are they?',
    findings: ['41 cafés within a mile of the Minster', 'Two coffee chains on the same street'],
  },
  {
    title: 'Threat of New Entrants',
    icon: 'user-plus',
    hue: 'violet',
    col: 1,
    row: 0,
    measure: 'Threat',
    rating: 'Medium',
    question: 'How easy is it to open a rival café?',
    findings: ['A fit-out costs £90k to £150k', 'A chain can open in under three months'],
  },
  {
    title: 'Supplier Power',
    icon: 'truck',
    hue: 'blue',
    col: 0,
    row: 1,
    measure: 'Power',
    rating: 'Low',
    question: 'Can they raise their prices on us?',
    findings: ['We roast our own beans in Leeds', 'Three dairies deliver to York daily'],
  },
  {
    title: 'Buyer Power',
    icon: 'shopping-bag',
    hue: 'green',
    col: 2,
    row: 1,
    measure: 'Power',
    rating: 'High',
    question: 'How easily can customers go elsewhere?',
    findings: ['A flat white costs £3.40 within 200 m', 'Switching costs a customer nothing'],
  },
  {
    title: 'Threat of Substitutes',
    icon: 'refresh-cw',
    hue: 'amber',
    col: 1,
    row: 2,
    measure: 'Threat',
    rating: 'Medium',
    question: 'What else meets the same need?',
    findings: ['Office coffee machines are back', 'Tea rooms are a York institution'],
  },
];

// Each outside force presses on the centre from its own side: [its anchor, the centre's anchor].
const PRESS: Record<string, [Anchor, Anchor]> = {
  '1,0': ['s', 'n'],
  '0,1': ['e', 'w'],
  '2,1': ['w', 'e'],
  '1,2': ['n', 's'],
};

const MOVES: { chip: string; move: string }[] = [
  {
    chip: 'Beat rivalry',
    move: 'Compete on quality, not price: own-roast beans no chain can copy.',
  },
  {
    chip: 'Hold buyers',
    move: 'Lock in regulars from day one: the app and a free tenth cup.',
  },
  {
    chip: 'Block entrants',
    move: 'Sign for the station-quarter site before a chain does.',
  },
];

export function buildFiveForces(cx: number, cy: number): Element[] {
  const panelW = 420;
  const pad = 14;
  const headerH = 34;
  const iconSize = 28;
  const chipW = 150;
  const chipH = 28;
  const questionH = 22;
  const stickyGap = 10;
  const stickyW = (panelW - pad * 2 - stickyGap) / 2;
  const stickyH = 64;
  const panelH = pad + headerH + 2 + questionH + 8 + stickyH + pad;
  const gapX = 52;
  const gapY = 40;
  const titleH = 48;
  const captionH = 28;
  const headGap = 28;
  const stripGap = 28;
  const labelW = 214;
  const moveH = 88;
  const stripH = pad + moveH + pad;
  const totalW = 3 * panelW + 2 * gapX;
  const gridH = 3 * panelH + 2 * gapY;
  const totalH = titleH + captionH + headGap + gridH + stripGap + stripH;
  const x0 = cx - totalW / 2;
  const y0 = cy - totalH / 2;
  const gridTop = y0 + titleH + captionH + headGap;
  const colX = (c: number) => x0 + c * (panelW + gapX);
  const rowY = (r: number) => gridTop + r * (panelH + gapY);
  const muted = '#64748b';

  const scaffold = { layerId: TEMPLATE_SCAFFOLD_LAYER_ID };
  const content = { layerId: TEMPLATE_CONTENT_LAYER_ID };
  const elements: Element[] = [
    {
      ...createText(x0, y0),
      width: totalW,
      height: titleH,
      label: 'Brightside Coffee · Five Forces: York’s café market',
      textSize: 'lg',
      textBold: true,
      textAlignX: 'left',
      ...content,
    },
    {
      ...createText(x0, y0 + titleH),
      width: totalW,
      height: captionH,
      label:
        'York city centre, 41 cafés, judged for our first café outside Leeds. Rate each force by how much profit it could take from us.',
      textSize: 'sm',
      textColor: muted,
      textAlignX: 'left',
      ...scaffold,
    },
  ];

  const ratingChip = (x: number, y: number, w: number, label: string, rating: Rating): Element => ({
    ...createShape('stadium', x, y),
    width: w,
    height: chipH,
    label,
    textSize: 'sm',
    textBold: true,
    fillColor: RATING_FILL[rating],
    strokeColor: RATING_FILL[rating],
    textColor: '#ffffff',
    themeLockFill: true,
  });

  const ids = new Map<string, string>();
  for (const f of FORCES) {
    const hue = HUES[f.hue];
    const centre = f.col === 1 && f.row === 1;
    const x = colX(f.col);
    const y = rowY(f.row);
    const panel: Element = {
      ...createShape('square', x, y),
      width: panelW,
      height: panelH,
      fillColor: hue.fill,
      strokeColor: centre ? hue.header : hue.stroke,
      strokeWidth: centre ? 'thick' : 'thin',
      ...scaffold,
    };
    ids.set(`${f.col},${f.row}`, panel.id);
    const titleX = x + pad + iconSize + 10;
    elements.push(
      panel,
      {
        ...createShape('icon', x + pad, y + pad + (headerH - iconSize) / 2),
        width: iconSize,
        height: iconSize,
        iconId: f.icon,
        strokeColor: hue.header,
        ...scaffold,
      },
      {
        ...createText(titleX, y + pad),
        width: x + panelW - pad - titleX,
        height: headerH,
        label: f.title,
        textSize: 'md',
        textBold: true,
        textAlignX: 'left',
        textColor: hue.header,
        ...scaffold,
      },
      // The rating rides the panel's top edge, right of the arrow that meets it there.
      {
        ...ratingChip(
          x + panelW - pad - chipW,
          y - chipH / 2 - 2,
          chipW,
          `${f.measure}: ${f.rating}`,
          f.rating,
        ),
        ...content,
      },
      {
        ...createText(x + pad, y + pad + headerH + 2),
        width: panelW - pad * 2,
        height: questionH,
        label: f.question,
        textSize: 'sm',
        textColor: muted,
        textAlignX: 'left',
        ...scaffold,
      },
    );
    const stickyY = y + pad + headerH + 2 + questionH + 8;
    f.findings.forEach((finding, i) =>
      elements.push({
        ...createSticky(x + pad + i * (stickyW + stickyGap), stickyY),
        width: stickyW,
        height: stickyH,
        label: finding,
        textSize: 'sm',
        fillColor: hue.sticky.fill,
        textColor: hue.sticky.text,
        ...content,
      }),
    );
  }

  // The four pressures: thick arrows from each outside force into the centre.
  const centreId = ids.get('1,1')!;
  for (const [at, [fromAnchor, toAnchor]] of Object.entries(PRESS)) {
    elements.push({
      ...createPinnedArrow(ids.get(at)!, fromAnchor, centreId, toAnchor),
      strokeWidth: 4,
      strokeColor: '#475569',
      arrowheadSize: 'large',
      ...scaffold,
    });
  }

  // Under the plus: what it means for us. Neutral paper with a thick border, like the SWOT's "So what?", so it
  // reads as the board's output rather than a sixth force: its name on the left, one move a card across.
  const stripY = gridTop + gridH + stripGap;
  elements.push(
    {
      ...createShape('square', x0, stripY),
      width: totalW,
      height: stripH,
      fillColor: '#f8fafc',
      strokeColor: '#94a3b8',
      strokeWidth: 'thick',
      ...scaffold,
    },
    {
      ...createText(x0 + pad + 4, stripY + pad),
      width: labelW - 4,
      height: 56,
      label: 'What it means for us',
      textSize: 'md',
      textBold: true,
      textColor: PAPER_INK,
      textAlignX: 'left',
      textAlignY: 'top',
      ...scaffold,
    },
    {
      ...createText(x0 + pad + 4, stripY + pad + 58),
      width: labelW - 4,
      height: 40,
      label: 'One move for each strong force.',
      textSize: 'sm',
      textColor: muted,
      textAlignX: 'left',
      textAlignY: 'top',
      ...scaffold,
    },
  );
  const moveGap = 12;
  const movesX = x0 + pad + labelW + 16;
  const moveW = (x0 + totalW - pad - movesX - moveGap * (MOVES.length - 1)) / MOVES.length;
  MOVES.forEach((m, i) => {
    const x = movesX + i * (moveW + moveGap);
    const y = stripY + pad;
    elements.push(
      {
        ...createShape('square', x, y),
        width: moveW,
        height: moveH,
        fillColor: '#ffffff',
        strokeColor: '#cbd5e1',
        ...content,
      },
      {
        ...createShape('stadium', x + 12, y + 10),
        width: 150,
        height: 26,
        label: m.chip,
        textSize: 'sm',
        textBold: true,
        colorPreset: 'bold',
        ...content,
      },
      {
        ...createText(x + 12, y + 42),
        width: moveW - 24,
        height: moveH - 48,
        label: m.move,
        textSize: 'sm',
        textColor: PAPER_INK,
        textAlignX: 'left',
        textAlignY: 'top',
        ...content,
      },
    );
  });

  return elements;
}
