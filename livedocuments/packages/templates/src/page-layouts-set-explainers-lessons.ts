// The Explainers lesson layouts (docs/specs/007-editor/pages-mode.md "Layouts"): Formula Explained (a rule set large, each term led to
// its meaning, and a worked example). Same contract as page-layouts.ts: the page's content box in,
// uncoloured elements out, laid out in proportions of the box.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import { explainerHeading, leader, sizeToFit } from './page-layouts-set-explainers-parts';

// The formula's pieces, left to right: a term (with the definition it is led to), or an operator.
// A raised piece is set smaller and higher, as an exponent.
type Piece = { label: string; span: number; term?: [string, string]; raised?: boolean };
const FORMULA: readonly Piece[] = [
  { label: 'A', span: 1, term: ['Amount', 'What you end up with.'] },
  { label: '=', span: 0.6 },
  { label: 'P', span: 1, term: ['Principal', 'What you put in at the start.'] },
  { label: '×', span: 0.6 },
  { label: '(1 + r)', span: 2.6, term: ['Rate', 'The yearly rate as a decimal: 5% is 0.05.'] },
  { label: 'n', span: 0.8, term: ['Years', 'How many years it grows for.'], raised: true },
];
const BALANCE = [1000, 1103, 1216, 1340, 1477, 1629];

function formula(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = explainerHeading(
    k,
    'How compound interest grows',
    'Interest that earns interest, in one rule.',
  );
  const top = head.top;
  // The formula set large across a band, each term on a tile; the band never wider than reads well.
  const bandH = Math.min(u * 20, H * 0.18);
  const totalSpan = FORMULA.reduce((a, p) => a + p.span, 0);
  const unit = Math.min((W * 0.92) / totalSpan, bandH * 1.3);
  let fx = (W - unit * totalSpan) / 2;
  const tiles: { id: string; term: [string, string]; symbol: string }[] = [];
  // A piece's type: a headline fitted to the middle of its tile, with room all round.
  const glyph = (x: number, y: number, w: number, h: number, label: string) => ({
    ...k.title(x, y + h * 0.2, w, h * 0.6, label),
    textAlignX: 'center' as const,
  });
  const els: Element[] = [...head.els];
  for (const p of FORMULA) {
    const w = unit * p.span;
    const h = p.raised ? bandH * 0.55 : bandH;
    const y = top;
    if (p.term) {
      const tile = k.shape('square', fx + u, y, w - u * 2, h, { label: '', borderRadius: 'lg' });
      els.push(tile, glyph(fx + u * 3, y, w - u * 6, h, p.label));
      tiles.push({ id: tile.id, term: p.term, symbol: p.label });
    } else {
      els.push(glyph(fx, y, w, h, p.label));
    }
    fx += w;
  }
  // The definitions: a symbol disc, the term's name and its meaning.
  const defs = (x: number, y: number, w: number, h: number, cols: number, lead: boolean) => {
    const gapX = u * 5;
    const cellW = (w - gapX * (cols - 1)) / cols;
    const rows = tiles.length / cols;
    const cellH = h / rows;
    const d = Math.min(u * 9, cellH * 0.4);
    const names = tiles.map(({ term: [n] }) => n);
    return tiles.flatMap(({ id, term: [name, meaning], symbol }, i) => {
      const cx = x + (i % cols) * (cellW + gapX);
      const cy = y + Math.floor(i / cols) * cellH;
      const disc = k.shape('circle', cx, cy, d, d, {
        label: symbol === '(1 + r)' ? 'r' : symbol,
        textBold: true,
        textSize: 'lg',
      });
      // The name beside its disc where the cell has room, else under it.
      const beside = sizeToFit(cellW - d - u * 3, names) === 'lg';
      const tx = beside ? cx + d + u * 3 : cx;
      const ny = beside ? cy : cy + d + u * 2;
      const nameH = beside ? d : u * 7;
      const my = ny + nameH + u * 2;
      return [
        disc,
        k.text(tx, ny, cx + cellW - tx, nameH, name, {
          textSize: beside ? 'lg' : sizeToFit(cellW, names),
          textBold: true,
          textAlignY: 'middle',
        }),
        k.text(cx, my, cellW, cy + cellH - u * 2 - my, meaning),
        ...(lead ? [leader(id, 's', disc.id, 'n')] : []),
      ];
    });
  };
  const chart = (x: number, y: number, w: number, h: number) => [
    k.text(x, y, w, u * 7, '£1,000 at 5%, year by year', { textBold: true }),
    k.shape('bar-chart', x, y + u * 7, w, h - u * 7, {
      pieSlices: BALANCE.map((value, i) => ({ label: `Yr ${i * 2}`, value })),
      chartLegend: false,
      // Values name each column under its baseline, which the legend would otherwise do.
      chartValues: true,
    }),
  ];
  const example = (x: number, y: number, w: number, h: number) =>
    k.callout(x, y, w, h, {
      pageTitle: 'Worked example',
      label: '£1,000 at 5% for 10 years: A = 1,000 × 1.05¹⁰ = £1,629.',
      textSize: 'md',
    });
  const defsY = top + bandH + u * 8;
  // A wide page, or one not much taller than wide: the four meanings in a row under their terms,
  // led to from them, the worked example beside the chart under that.
  if (k.wide || H < W * 1.3) {
    const defsH = u * 28;
    const lowY = defsY + defsH + u * 4;
    const lowH = H - lowY;
    const exW = W * 0.4;
    return [
      ...els,
      ...defs(0, defsY, W, defsH, 4, true),
      example(0, lowY, exW, lowH),
      ...chart(exW + u * 6, lowY, W - exW - u * 6, lowH),
    ];
  }
  // Tall: the meanings two by two, the chart, then the worked example at the foot.
  const defsH = u * 44;
  const lowY = defsY + defsH + u * 4;
  const exH = u * 20;
  return [
    ...els,
    ...defs(0, defsY, W, defsH, 2, false),
    ...chart(0, lowY, W, H - exH - u * 5 - lowY),
    example(0, H - exH, W, exH),
  ];
}

export const buildFormula = (b: LayoutBox) => formula(kit(b));
