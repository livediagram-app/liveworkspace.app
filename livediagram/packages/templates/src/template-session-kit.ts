// What every template carries on top of its drawing (docs/specs/008-canvas/canvas-and-palette.md "What a template
// shows"): its note on its title, and for a Workshop template whose board lacks them, the session kit: a Timer and
// (where the board ends in a choice) a Vote session button, each beside the line saying when to press it, under a
// "Run the session" heading. The kit stands where it costs the board's opening view least
// (docs/specs/008-canvas/template-quality.md "Supporting panels"): a column to the right of the board, top-aligned with
// it, or a row under it, left-aligned with it, whichever lets the whole board open larger on a desktop screen. The note
// and the kit's lines are data (template-notes.ts).
//
// Pure: takes a template's built elements and returns them with the note set and the kit appended.

import { createText, type Element } from '@livediagram/document';
import { BUTTON_H, kitRow, sessionButton } from './template-session-parts';
import { TEMPLATE_CONTENT_LAYER_ID, templateLayers } from './template-layers';
import { templateNote, type TemplateKit } from './template-notes';
import type { TemplateKind } from './templates';

// The kit's place: this far from the board, each row this wide, its rows this far apart (down a column, across a
// row).
export const KIT_GAP = 56;
const KIT_W = 400;
const KIT_HEAD_H = 36;
const KIT_ROW_GAP = 16;
const KIT_ACROSS_GAP = 32;
// The room a template opens in on a 1440 by 900 desktop, less the fit's margins, the toolbars and the example tray
// (docs/specs/008-canvas/minimap.md "The opening fit leaves the example tray clear"): beside the Map in the
// bottom-left corner, or above it, whichever the fit picks ("Fit leaves the Map clear"). The kit takes whichever
// place opens the board larger.
const OPENING_VIEWS = [
  { width: 1010, height: 664 },
  { width: 1290, height: 432 },
] as const;

// Larger first, so a title outranks a caption under it.
const SIZE_RANK: Readonly<Record<string, number>> = { xl: 4, lg: 3, md: 2, sm: 1 };
type Text = Extract<Element, { type: 'text' }>;
const rankOf = (el: Text) => SIZE_RANK[el.textSize ?? ''] ?? 0;

/** The element a template's note goes on: its largest, then topmost, then leftmost text; else its first element. */
export function templateTitleIndex(elements: readonly Element[]): number {
  let best = -1;
  elements.forEach((el, i) => {
    if (el.type !== 'text') return;
    if (best < 0) {
      best = i;
      return;
    }
    const b = elements[best] as Text;
    const r = rankOf(el) - rankOf(b);
    if (r > 0 || (r === 0 && (el.y < b.y || (el.y === b.y && el.x < b.x)))) best = i;
  });
  return best < 0 ? (elements.length > 0 ? 0 : -1) : best;
}

type Box = { x: number; y: number; width: number; height: number };
const isBox = (el: Element): el is Element & Box =>
  'width' in el && typeof el.width === 'number' && typeof el.height === 'number';

// The tools a board already has, so the kit only adds what is missing.
function toolsOf(elements: readonly Element[]): Set<string> {
  const tools = new Set<string>();
  for (const el of elements) {
    if (el.type === 'shape' && el.shape === 'session-button')
      tools.add(el.session?.tool ?? 'timer');
  }
  return tools;
}

type Board = { left: number; top: number; right: number; bottom: number };
type KitTool = { button: ReturnType<typeof sessionButton>; text: string };

/** The session kit for a board (its box): only the tools it does not have, beside it or under it, whichever opens the
 *  board and its kit larger in the opening view. */
export function sessionKit(kit: TemplateKit, board: Board, has: ReadonlySet<string>): Element[] {
  const tools: KitTool[] = [];
  if (!has.has('timer'))
    tools.push({ button: sessionButton({ tool: 'timer', minutes: kit.minutes }), text: kit.timer });
  if (kit.dots && kit.vote && !has.has('vote'))
    tools.push({ button: sessionButton({ tool: 'vote', dots: kit.dots }), text: kit.vote });
  if (tools.length === 0) return [];
  return kitPlace(board, tools.length) === 'right'
    ? kitColumn(tools, board.right + KIT_GAP, board.top)
    : kitRowUnder(tools, board.left, board.bottom + KIT_GAP);
}

/** Where the kit opens the board larger: beside it (a column) or under it (a row). Ties go to the column. */
export function kitPlace(board: Board, rows: number): 'right' | 'below' {
  const w = board.right - board.left;
  const h = board.bottom - board.top;
  const column = { width: w + KIT_GAP + KIT_W, height: Math.max(h, columnHeight(rows)) };
  const row = {
    width: Math.max(w, rows * KIT_W + (rows - 1) * KIT_ACROSS_GAP),
    height: h + KIT_GAP + KIT_HEAD_H + 12 + BUTTON_H,
  };
  return fitZoom(row) > fitZoom(column) ? 'below' : 'right';
}

const columnHeight = (rows: number) => KIT_HEAD_H + 12 + rows * BUTTON_H + (rows - 1) * KIT_ROW_GAP;
const fitZoom = (size: { width: number; height: number }) =>
  Math.max(...OPENING_VIEWS.map((v) => Math.min(v.width / size.width, v.height / size.height)));

const kitHeading = (x: number, y: number): Element => ({
  ...createText(x, y),
  width: KIT_W,
  height: KIT_HEAD_H,
  label: 'Run the session',
  textSize: 'md',
  textBold: true,
  textAlignX: 'left',
});

// Down a column: the heading, then one tool a row.
function kitColumn(tools: readonly KitTool[], x: number, top: number): Element[] {
  const out: Element[] = [kitHeading(x, top)];
  tools.forEach((t, i) => {
    out.push(
      ...kitRow(x, top + KIT_HEAD_H + 12 + i * (BUTTON_H + KIT_ROW_GAP), KIT_W, t.button, t.text),
    );
  });
  return out;
}

// Across a row: the heading, then the tools side by side under it.
function kitRowUnder(tools: readonly KitTool[], left: number, y: number): Element[] {
  const out: Element[] = [kitHeading(left, y)];
  tools.forEach((t, i) => {
    out.push(
      ...kitRow(left + i * (KIT_W + KIT_ACROSS_GAP), y + KIT_HEAD_H + 12, KIT_W, t.button, t.text),
    );
  });
  return out;
}

/** A template's elements with its note on its title and its session kit beside or under the board. */
export function withTemplateNote(kind: TemplateKind, elements: Element[]): Element[] {
  const said = templateNote(kind);
  if (!said || elements.length === 0) return elements;
  const out = [...elements];
  const at = templateTitleIndex(out);
  const host = out[at];
  if (host && host.type !== 'arrow' && !host.note)
    out[at] = { ...host, note: said.note } as Element;
  if (!said.kit) return out;
  const boxes = out.filter(isBox);
  const board = {
    left: Math.min(...boxes.map((b) => b.x)),
    top: Math.min(...boxes.map((b) => b.y)),
    right: Math.max(...boxes.map((b) => b.x + b.width)),
    bottom: Math.max(...boxes.map((b) => b.y + b.height)),
  };
  const kit = sessionKit(said.kit, board, toolsOf(out));
  const layered = templateLayers(kind) ? { layerId: TEMPLATE_CONTENT_LAYER_ID } : {};
  return [...out, ...kit.map((el) => ({ ...el, ...layered }))];
}
