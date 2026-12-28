// A sheet's top-left window as plain data (blueprint sheet-element.md "Static render"): what images, thumbnails,
// PDFs and api or MCP renders draw, with no DOM. Only the cells inside the window are worked out.
import { columnLetters } from '../address';
import { colWidth, layoutIndex, posRangeOf, rowHeight } from '../layout';
import { displayValue } from '../number-format';
import { cellKey, type Border, type CellFormat, type Sheet } from '../sheet';
import { Workbook } from './workbook';
import type { CardSource } from '../cards';
import { sheetFromJson, type SheetJson } from '../sheet-json';
import { checkboxValue, optionFor, validationRuleAt } from '../rules/validation';
import { formatRuleStyle } from '../rules/format-rules';
import { isArray, isError, scalarOf } from '../formula/values';
import { filteredRowsOf } from '../filter';
import { CELL_PAD_PX, RULE_ARROW_PX, fitNumber, fontPx, wrapText } from '../fit-text';

type RenderCell = {
  r: number; // index into the model's rows
  c: number; // index into the model's columns
  text: string;
  // The lines the text is drawn in, when more than one: its own line breaks, and its words wrapped.
  lines?: string[];
  // How many columns its text runs over, when more than its own: empty neighbours to its right.
  runs?: number;
  align: 'l' | 'c' | 'r';
  valign: 't' | 'm' | 'b';
  error?: true;
  bold?: true;
  italic?: true;
  underline?: true;
  strike?: true;
  color?: string;
  fill?: string;
  // A font id, resolved by the renderer.
  font?: string;
  size?: number;
  wrap?: 'o' | 'w' | 'c';
  rowSpan?: number;
  colSpan?: number;
  borders?: { t?: Border; r?: Border; b?: Border; l?: Border };
  // A dropdown drawn as a chip (data-validation.md "Drawing"): its value on a pill in its option's colour, if any.
  chip?: { color?: string };
  // A dropdown drawn with an arrow at its right instead.
  arrow?: true;
  // A HYPERLINK's allowed target (Workbook.hyperlinkOf): drawn as a link, underlined in the sheet's accent.
  link?: string;
};

export type SheetRenderModel = {
  title: string;
  colWidths: number[];
  rowHeights: number[];
  colLabels: string[];
  rowLabels: string[];
  frozenRows: number;
  frozenCols: number;
  cells: RenderCell[];
  // The sheet's look (Sheet Settings): gridlines and headers left out.
  hideGrid?: true;
  hideHeaders?: true;
};

// The visible positions, frozen first, filling `extent` pixels (at least one).
function visible(
  ids: readonly string[],
  hidden: ReadonlySet<string>,
  size: (id: string) => number,
  extent: number,
): number[] {
  const out: number[] = [];
  let used = 0;
  for (let i = 0; i < ids.length && (used < extent || out.length === 0); i++) {
    if (hidden.has(ids[i]!)) continue;
    out.push(i);
    used += size(ids[i]!);
  }
  return out;
}

export function renderWindow(
  wb: Workbook,
  sheetId: string,
  window: { width: number; height: number },
  locale: string,
): SheetRenderModel | undefined {
  const sheet = wb.sheet(sheetId);
  if (!sheet) return undefined;
  const { layout } = sheet;
  const ix = layoutIndex(layout);
  // Rows hidden by someone and rows the filter leaves out: the grid draws neither.
  const hiddenRows = layout.filter
    ? new Set([...ix.hiddenRows, ...filteredRowsOf(wb, sheetId)])
    : ix.hiddenRows;
  const rows = visible(layout.rows, hiddenRows, (id) => rowHeight(layout, id), window.height);
  const cols = visible(layout.cols, ix.hiddenCols, (id) => colWidth(layout, id), window.width);
  // Each merge over the lines it shows, drawn at the first of them: its own first may be hidden.
  type Merge = { r: number; c: number; rowSpan: number; colSpan: number };
  const covered = new Map<string, Merge>();
  for (const m of layout.merges ?? []) {
    const p = posRangeOf(layout, m);
    if (!p) continue;
    const rs = rows.filter((r) => r >= p.r1 && r <= p.r2);
    const cs = cols.filter((c) => c >= p.c1 && c <= p.c2);
    const merge = { r: p.r1, c: p.c1, rowSpan: rs.length, colSpan: cs.length };
    for (const r of rs) for (const c of cs) covered.set(`${r},${c}`, merge);
  }
  const drawn = new Set<Merge>();
  const cells: RenderCell[] = [];
  for (const [i, row] of rows.entries())
    for (const [j, col] of cols.entries()) {
      const span = covered.get(`${row},${col}`);
      if (span) {
        if (drawn.has(span)) continue;
        drawn.add(span);
      }
      const r = span?.r ?? row;
      const c = span?.c ?? col;
      const cell = sheet.cells.get(cellKey(layout.rows[r]!, layout.cols[c]!));
      const value = wb.value(sheetId, r, c);
      const own: CellFormat = cell?.format ?? {};
      let shown = displayValue(value, own, locale);
      // A met format rule's style draws over the cell's own (conditional-formatting.md).
      const style = layout.formatRules?.length
        ? formatRuleStyle(wb, sheetId, r, c, value, shown.text)
        : null;
      const f: CellFormat = style ? { ...own, ...style } : own;
      // A checkbox draws as a box, a chip on its option's colour (data-validation.md "Drawing").
      const rule = layout.rules?.length ? validationRuleAt(layout, r, c) : null;
      const scalar = isArray(value) ? scalarOf(value) : value;
      let chip: { color?: string } | undefined;
      if (rule?.is === 'check') {
        const box = checkboxValue(scalar);
        if (box !== undefined) shown = { text: box ? '☑' : '☐', align: 'c', kind: 'text' };
      } else if (
        (rule?.is === 'list' || rule?.is === 'range') &&
        !rule.show &&
        scalar !== null &&
        scalar !== '' &&
        !isError(scalar)
      ) {
        const color = rule.is === 'list' ? optionFor(rule, scalar, locale)?.c : undefined;
        chip = color ? { color } : {};
      }
      const arrow = (rule?.is === 'list' || rule?.is === 'range') && rule.show === 'arrow';
      const px = fontPx(f);
      let width = 0;
      for (let k = j; k < j + (span?.colSpan ?? 1); k++)
        width += colWidth(layout, layout.cols[cols[k]!]!);
      if (shown.kind === 'number' && typeof value === 'number')
        shown = {
          ...shown,
          text: fitNumber(shown.text, value, f, width - (arrow ? RULE_ARROW_PX : 0), px),
        };
      if (!shown.text && !arrow && !f.bg && !f.bt && !f.br && !f.bb && !f.bl) continue;
      const out: RenderCell = {
        r: i,
        c: j,
        text: shown.text,
        align: f.ha ?? shown.align,
        valign: f.va ?? 'm',
      };
      if (shown.kind === 'error') out.error = true;
      if (f.b) out.bold = true;
      if (f.i) out.italic = true;
      if (f.u) out.underline = true;
      // A HYPERLINK draws as a link, wherever its sheet is drawn (formulas.md "Text").
      const link = shown.text ? wb.hyperlinkOf(sheetId, r, c) : null;
      if (link) {
        out.link = link;
        out.underline = true;
      }
      if (f.st) out.strike = true;
      if (f.fc) out.color = f.fc;
      if (f.bg) out.fill = f.bg;
      if (chip) out.chip = chip;
      if (arrow) out.arrow = true;
      if (f.ff) out.font = f.ff;
      if (f.fs) out.size = f.fs;
      if (f.wr) out.wrap = f.wr;
      if (shown.kind !== 'number' && !chip) {
        const lines =
          f.wr === 'w'
            ? wrapText(shown.text, width - CELL_PAD_PX * 2 - (arrow ? RULE_ARROW_PX : 0), px)
            : shown.text.split('\n');
        if (lines.length > 1) out.lines = lines;
      }
      // As the grid draws it: left-aligned text runs over the empty cells to its right, and stops at a filled one.
      if (shown.kind === 'text' && out.align === 'l' && (f.wr ?? 'o') === 'o' && !span && !chip) {
        let runs = 1;
        while (
          j + runs < cols.length &&
          !covered.has(`${row},${cols[j + runs]!}`) &&
          wb.value(sheetId, r, cols[j + runs]!) === null
        )
          runs++;
        if (runs > 1) out.runs = runs;
      }
      if (span) {
        out.rowSpan = span.rowSpan;
        out.colSpan = span.colSpan;
      }
      if (f.bt || f.br || f.bb || f.bl)
        out.borders = {
          ...(f.bt ? { t: f.bt } : {}),
          ...(f.br ? { r: f.br } : {}),
          ...(f.bb ? { b: f.bb } : {}),
          ...(f.bl ? { l: f.bl } : {}),
        };
      cells.push(out);
    }
  return {
    title: sheet.title,
    colWidths: cols.map((c) => colWidth(layout, layout.cols[c]!)),
    rowHeights: rows.map((r) => rowHeight(layout, layout.rows[r]!)),
    colLabels: cols.map((c) => columnLetters(c)),
    rowLabels: rows.map((r) => String(r + 1)),
    // The frozen lines it shows, hidden ones left out.
    frozenRows: rows.filter((r) => r < (layout.frozenRows ?? 0)).length,
    frozenCols: cols.filter((c) => c < (layout.frozenCols ?? 0)).length,
    cells,
    ...(layout.showGrid === false ? { hideGrid: true as const } : {}),
    ...(layout.showHeaders === false ? { hideHeaders: true as const } : {}),
  };
}

// The grid a sheet's cells fill, in px (docs/specs/029-sheets/sheet.md "Exports and images"): its visible rows and
// columns through the last that holds an input, a fill, a border or a merge, and one more of each so the grid reads
// as going on; null for a sheet with nothing in it. `filled` (Workbook.filled) takes in its
// spilled cells too, and `leftOut` (filteredRowsOf) leaves out the rows a filter hides. A Sheet tab's image grows its Sheet to this, as the tab shows it.
export function sheetContentSize(
  sheet: Sheet,
  filled?: { rows: number; cols: number },
  leftOut?: ReadonlySet<string>,
): { width: number; height: number } | null {
  const { layout } = sheet;
  const ix = layoutIndex(layout);
  let lastRow = -1;
  let lastCol = -1;
  for (const [key, cell] of sheet.cells) {
    const f = cell.format;
    if (!cell.input && !f?.bg && !f?.bt && !f?.br && !f?.bb && !f?.bl) continue;
    const [r, c] = key.split(':');
    lastRow = Math.max(lastRow, ix.rowPos.get(r!) ?? -1);
    lastCol = Math.max(lastCol, ix.colPos.get(c!) ?? -1);
  }
  if (filled) {
    lastRow = Math.max(lastRow, filled.rows - 1);
    lastCol = Math.max(lastCol, filled.cols - 1);
  }
  for (const m of layout.merges ?? []) {
    const p = posRangeOf(layout, m);
    if (!p) continue;
    lastRow = Math.max(lastRow, p.r2);
    lastCol = Math.max(lastCol, p.c2);
  }
  if (lastRow < 0) return null;
  const span = (
    ids: readonly string[],
    hidden: ReadonlySet<string>,
    last: number,
    size: (id: string) => number,
  ) => {
    let px = 0;
    for (let i = 0; i <= Math.min(last + 1, ids.length - 1); i++)
      if (!hidden.has(ids[i]!)) px += size(ids[i]!);
    return px;
  };
  return {
    width: span(layout.cols, ix.hiddenCols, lastCol, (id) => colWidth(layout, id)),
    height: span(
      layout.rows,
      leftOut?.size ? new Set([...ix.hiddenRows, ...leftOut]) : ix.hiddenRows,
      lastRow,
      (id) => rowHeight(layout, id),
    ),
  };
}

// The chrome around the grid a static render draws (packages/project svg-render-plan-sheet.ts).
const STATIC_HEADER_H = 40 + 22;
const STATIC_ROW_HEAD_W = 46;

type SheetFrame = { sheetId: string; width: number; height: number };

// Every Sheet element's window on a tab, for an image, a thumbnail or an api or MCP render: one workbook over the
// tab's sheets, each element's window the size of its grid area.
export function renderModelsForTab(
  sheets: readonly SheetJson[],
  frames: readonly SheetFrame[],
  opts: { locale?: string; cards?: CardSource | null; now?: () => number } = {},
): Map<string, SheetRenderModel> {
  const out = new Map<string, SheetRenderModel>();
  if (frames.length === 0 || sheets.length === 0) return out;
  const wb = new Workbook({
    sheets: sheets.map(sheetFromJson),
    locale: opts.locale ?? 'en-GB',
    cards: opts.cards ?? null,
    ...(opts.now ? { now: opts.now } : {}),
  });
  for (const f of frames) {
    if (out.has(f.sheetId)) continue;
    const model = renderFrameWindow(wb, f);
    if (model) out.set(f.sheetId, model);
  }
  return out;
}

// One Sheet element's window, from a workbook already holding its sheet (the editor's sheet store, for its images:
// docs/specs/026-plan/plan-tabs.md "Export"): the cells that fit its grid area, inside the static render's chrome.
export function renderFrameWindow(wb: Workbook, frame: SheetFrame): SheetRenderModel | undefined {
  return renderWindow(
    wb,
    frame.sheetId,
    {
      width: Math.max(1, frame.width - STATIC_ROW_HEAD_W),
      height: Math.max(1, frame.height - STATIC_HEADER_H),
    },
    wb.locale,
  );
}

// The Sheet elements of a tab, as frames (structural: any element list).
export function sheetFramesOf(
  elements: readonly {
    type?: string;
    shape?: string;
    width?: number;
    height?: number;
    planSheet?: { sheetId?: string };
  }[],
): SheetFrame[] {
  const out: SheetFrame[] = [];
  for (const el of elements)
    if (el.shape === 'plan-sheet' && el.planSheet?.sheetId)
      out.push({ sheetId: el.planSheet.sheetId, width: el.width ?? 960, height: el.height ?? 560 });
  return out;
}
