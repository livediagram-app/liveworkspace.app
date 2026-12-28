// What a cell's text takes and what fits in its cell (docs/specs/029-sheets/sheet.md "The grid"), estimated with no
// layout pass, so the grid, its images and fitting a column agree: a number too wide for its column shows fewer
// digits, then scientific, then ####, never a number cut short.
import { displayValue } from './number-format';
import { numberText } from './formula/values';
import { colWidth, posRangeOf } from './layout';
import { validationRuleAt } from './rules/validation';
import { cellKey, type CellFormat } from './sheet';
import type { SheetWrite } from './store';
import type { Workbook } from './engine/workbook';

export const CELL_PAD_PX = 4;
const BASE_PX = 13;
// The room a dropdown keeps beside its value: an arrow at the cell's right; a chip's insets, padding and arrow.
export const RULE_ARROW_PX = 22;
const CHIP_ROOM_PX = 52;
const FIT_MAX_PX = 2000;

export function fontPx(f: CellFormat | undefined): number {
  return f?.fs ? Math.round((f.fs * 4) / 3) : BASE_PX;
}

// A line of text's rough width: an average glyph advance of about 0.58em, digits a touch less.
export function roughWidth(text: string, px: number): number {
  let w = 0;
  for (const ch of text) w += /[0-9.,]/.test(ch) ? 0.55 : ch === ' ' ? 0.28 : 0.6;
  return w * px;
}

// A number that does not fit: fewer significant digits (Automatic), then scientific, then ####.
export function fitNumber(
  text: string,
  value: number,
  f: CellFormat | undefined,
  width: number,
  px: number,
): string {
  const room = width - CELL_PAD_PX * 2;
  if (roughWidth(text, px) <= room) return text;
  if (!f?.nf || f.nf === 'auto') {
    for (let digits = 10; digits >= 2; digits--) {
      const t = numberText(Number(value.toPrecision(digits)));
      if (roughWidth(t, px) <= room) return t;
    }
    const sci = value.toExponential(1).replace('e+', 'E+').replace('e-', 'E-');
    if (roughWidth(sci, px) <= room) return sci;
  }
  return '#'.repeat(Math.max(1, Math.floor(room / (px * 0.6))));
}

// Text broken into the lines it takes in `room` px: at its own line breaks, then between words, and inside a word
// longer than a line.
export function wrapText(text: string, room: number, px: number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (roughWidth(next, px) <= room) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const ch of word) {
        if (line && roughWidth(line + ch, px) > room) {
          lines.push(line);
          line = '';
        }
        line += ch;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Columns (or rows) fitted to the widest (or tallest) value each shows, as one write. A value merged over several is
 *  no one line's, and is left out; an empty line takes the smallest size. Null for no lines. */
export function fitAxis(
  wb: Workbook,
  sheetId: string,
  axis: 'r' | 'c',
  positions: readonly number[],
): SheetWrite | null {
  const sheet = wb.sheet(sheetId);
  if (!sheet) return null;
  const { layout } = sheet;
  const ids = axis === 'c' ? layout.cols : layout.rows;
  const ext = wb.filled(sheetId);
  const wide = (layout.merges ?? []).flatMap((m) => {
    const box = posRangeOf(layout, m);
    const spans = box && (axis === 'c' ? box.c2 > box.c1 : box.r2 > box.r1);
    return spans ? [box] : [];
  });
  const sizes = new Map<number, string[]>();
  for (const p of positions) {
    if (!ids[p]) continue;
    let best = axis === 'c' ? 24 : 18;
    const n = axis === 'c' ? ext.rows : ext.cols;
    for (let k = 0; k < n; k++) {
      const [r, c] = axis === 'c' ? [k, p] : [p, k];
      const v = wb.value(sheetId, r, c);
      if (v === null) continue;
      if (wide.some((b) => r >= b.r1 && r <= b.r2 && c >= b.c1 && c <= b.c2)) continue;
      const f = sheet.cells.get(cellKey(layout.rows[r]!, layout.cols[c]!))?.format;
      const px = fontPx(f);
      // As the grid shows it: a date, a currency or a grouped number is wider than its bare number.
      const { text } = displayValue(v, f, wb.locale);
      const rule = layout.rules?.length ? validationRuleAt(layout, r, c) : null;
      const picks = rule?.is === 'list' || rule?.is === 'range';
      const chip = picks && !rule.show;
      const beside = chip ? CHIP_ROOM_PX : picks && rule.show === 'arrow' ? RULE_ARROW_PX : 0;
      if (axis === 'c') {
        const widest = Math.max(...text.split('\n').map((line) => roughWidth(line, px)));
        best = Math.max(best, widest * (chip ? 1.1 : 1) + 14 + beside);
      } else {
        const lines =
          f?.wr === 'w'
            ? wrapText(text, colWidth(layout, layout.cols[c]!) - CELL_PAD_PX * 2 - beside, px)
            : text.split('\n');
        best = Math.max(best, lines.length * Math.round(px * 1.3) + 8);
      }
    }
    const size = Math.min(FIT_MAX_PX, Math.ceil(best));
    sizes.set(size, [...(sizes.get(size) ?? []), ids[p]!]);
  }
  if (sizes.size === 0) return null;
  return {
    kind: 'layout',
    changes: [...sizes].map(([px, of]) => ({ k: 'size' as const, axis, ids: of, px })),
  };
}
