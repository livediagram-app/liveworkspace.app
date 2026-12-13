// Compare layouts, part four (docs/specs/007-editor/pages-mode.md "Layouts"): SWOT. Same contract as page-layouts.ts: the page's content box in, uncoloured
// elements out, in proportions of the box so each fits every size and orientation; a wide page
// sets things side by side where a stack would be squashed.
import { LABEL_FONT_PX, LABEL_LINE_HEIGHT, type Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';

const CENTRED = { textAlignX: 'center' } as const;

// ── SWOT ────────────────────────────────────────────────────────────────

const SWOT = [
  [
    'S',
    'Strengths',
    'award',
    ['Loyal, growing customers', 'Fastest delivery in town', 'A well-loved local brand'],
  ],
  [
    'W',
    'Weaknesses',
    'alert-triangle',
    ['A small marketing budget', 'App rated under 4 stars', 'Relies on two key people'],
  ],
  [
    'O',
    'Opportunities',
    'trending-up',
    ['Two new districts opening', 'Partner with local cafés', 'Demand for green delivery'],
  ],
  [
    'T',
    'Threats',
    'shield',
    ['A national rival arrives', 'Fuel costs keep rising', 'New rules for couriers'],
  ],
] as const;

function swot(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  // A wide page sets the four in a row; a very long one (a story) stacks them; anything else is
  // the classic two by two.
  const across = k.wide;
  const stacked = !across && H > W * 1.6;
  const cols = across ? 4 : stacked ? 1 : 2;
  const rows = 4 / cols;
  const head =
    H > W * 1.2
      ? heading(k, 'SWOT analysis', 'Where our delivery app stands this year.')
      : heading(k, 'SWOT analysis');
  const colHeadH = stacked ? 0 : u * 7;
  const footH = across ? 0 : u * 6;
  const gap = u * 4;
  const gridTop = head.top + (colHeadH ? colHeadH + u * 2 : 0);
  const gridBottom = H - (footH ? footH + u * 3 : 0);
  const cardW = (W - gap * (cols - 1)) / cols;
  const cardH = (gridBottom - gridTop - gap * (rows - 1)) / rows;
  const pad = u * 4;
  const innerW = cardW - pad * 2;
  const els: Element[] = [...head.els];
  // What the columns hold: the helpful and the harmful over a two by two, inside and outside
  // the business over a row.
  const colHead = (x: number, w: number, label: string) =>
    k.text(x, head.top, w, colHeadH, label, { textBold: true, textAlignY: 'middle', ...CENTRED });
  if (across) {
    els.push(
      colHead(0, cardW * 2 + gap, 'INSIDE THE BUSINESS'),
      colHead((cardW + gap) * 2, cardW * 2 + gap, 'OUTSIDE IT'),
    );
  } else if (!stacked) {
    els.push(colHead(0, cardW, 'HELPFUL'), colHead(cardW + gap, cardW, 'HARMFUL'));
  }
  const headH = Math.min(u * 12, cardH * 0.24);
  const letterW = headH * 0.8;
  const longest = SWOT.reduce((a, [, n]) => (n.length > a.length ? n : a), '');
  // A card sets its name beside its letter where the longest name still reads at page type
  // there; otherwise (a narrow card in a row of four) under it.
  const besideScale = k.title(0, 0, innerW - letterW - u * 2, headH * 0.62, longest).textScale!;
  const under = besideScale < 0.9;
  const nameH = under ? u * 8 : headH;
  const nameW = under ? innerW : innerW - letterW - u * 2;
  // Every name set at one size: the size the longest fits its box at.
  const { textScale } = k.title(0, 0, nameW, nameH * (under ? 0.9 : 0.62), longest);
  // An icon in the card's corner where the card is wide enough to spare the room.
  const icon = cardW >= u * 60 || under ? Math.min(u * 8, headH * 0.7) : 0;
  SWOT.forEach(([letter, name, iconId, points], i) => {
    const x = (i % cols) * (cardW + gap);
    const y = gridTop + Math.floor(i / cols) * (cardH + gap);
    const nameX = under ? x + pad : x + pad + letterW + u * 2;
    const nameY = under ? y + pad + headH + u : y + pad;
    els.push(
      k.shape('square', x, y, cardW, cardH, { label: '', borderRadius: 'lg', strokeWidth: 'none' }),
      // The quadrant's letter set large, its name beside or under it.
      k.title(x + pad, y + pad, letterW, headH, letter),
      {
        ...k.title(nameX, nameY, under ? nameW : nameW - (icon ? icon + u * 2 : 0), nameH, name),
        textScale,
      },
    );
    if (icon) {
      els.push(
        k.shape('icon', x + cardW - pad - icon, y + pad + (headH - icon) / 2, icon, icon, {
          iconId,
        }),
      );
    }
    // The points share the card under the heading, a dot beside each.
    const listTop = nameY + nameH + u * 3;
    const rowH = (y + cardH - pad - listTop) / points.length;
    const dot = u * 1.8;
    // Every point at one size, the card's page type (large on a card wide enough to keep a point to one line). A
    // point may wrap to two lines, so its box is at least two lines tall, centred on its row: a box's words are cut
    // at its edge, and a row alone was shorter than two lines, which cut a wrapped point's descenders ("budaet").
    const pointSize = cardW > u * 60 ? 'lg' : 'md';
    const pointH = Math.max(rowH, LABEL_FONT_PX[pointSize] * LABEL_LINE_HEIGHT * 2);
    points.forEach((p, r) => {
      const ry = listTop + r * rowH;
      els.push(
        k.shape('circle', x + pad, ry + rowH / 2 - dot / 2, dot, dot, {
          label: '',
          strokeWidth: 'thick',
        }),
        k.text(x + pad + dot + u * 3, ry + rowH / 2 - pointH / 2, innerW - dot - u * 3, pointH, p, {
          textSize: pointSize,
          textAlignY: 'middle',
        }),
      );
    });
  });
  if (footH) {
    els.push(
      k.text(
        0,
        H - footH,
        W,
        footH,
        stacked
          ? 'Strengths and weaknesses are inside the business; opportunities and threats outside it.'
          : 'Top row: inside the business. Bottom row: outside it.',
        { textAlignY: 'middle' },
      ),
    );
  }
  return els;
}

export const buildSwot = (b: LayoutBox) => swot(kit(b));
