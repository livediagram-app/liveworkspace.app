// Replace (docs/specs/007-editor/find-and-replace.md "Replace"; blueprint "Replacing"): matches swapped for new
// words, written back where each text lives, the formatting kept. Pure: one tab in, one tab out, so a Replace All is
// a single edit (one undo step) whatever it touches. Held matches (a role or a lock) are passed over.
import {
  MAX_ARTICLE_BLOCK_TEXT,
  MAX_ARTICLE_CELL_RUNS,
  MAX_ARTICLE_CELL_TEXT,
  MAX_ARTICLE_TABLE_CHARS,
  normaliseRuns,
  normalizeRuns,
  runsPlainText,
  type ArticleBlock,
  type ArticleFlow,
  type ArticleRun,
  type Element,
  type Tab,
  type TextRun,
} from '@liveknowledge/document';
import {
  replaceInRuns,
  replaceInString,
  type TextRange,
} from '@liveworkspace/workbench/lib/find/replace-text';
import type { FindMatch } from './find-matches';
import type { FindCell, FindTarget } from './find-targets';

// The swaps themselves are shared with every editor's Replace (@liveworkspace/workbench/lib/find/replace-text).
export { replaceInRuns, replaceInString };

type Range = TextRange;

// The ranges to swap in one block: its one text's, or each table cell's (by `cellKey`).
type BlockEdit = { whole?: readonly Range[]; cells?: Map<string, readonly Range[]> };

const cellKey = (cell: FindCell) => `${cell.row}\u0000${cell.col}`;

const textLength = (runs: readonly ArticleRun[]) => runs.reduce((n, r) => n + r.text.length, 0);

// Runs with their ranges swapped, or null when the caps would cut words off their end (the text stays as it is).
function swapped(
  runs: readonly ArticleRun[],
  ranges: readonly Range[],
  by: string,
  limit?: number,
  maxRuns?: number,
): ArticleRun[] | null {
  const raw = replaceInRuns(runs, ranges, by);
  const next = normaliseRuns(raw, limit, maxRuns);
  return textLength(next) < textLength(raw) ? null : next;
}

/** A block with its matches swapped. A text that would pass the most it holds keeps its words, its matches told to
 *  `onFull`: Replace never cuts writing (docs/specs/007-editor/article-pages.md "How much an article holds"). */
function replaceInBlock(
  block: ArticleBlock,
  edit: BlockEdit,
  by: string,
  onFull: (matches: number) => void,
): ArticleBlock {
  const ranges = edit.whole;
  if (block.type === 'table') {
    const cells = edit.cells;
    if (!cells) return block;
    // Only the rows holding a match are new, each cell's words swapped in its runs, its formatting kept.
    let swaps = 0;
    const rows = block.rows.map((row) => {
      let changed = false;
      const next = row.cells.map((runs, c) => {
        const col = block.cols[c];
        const at = col && cells.get(cellKey({ row: row.id, col: col.id }));
        if (!at) return runs;
        const next = swapped(runs, at, by, MAX_ARTICLE_CELL_TEXT, MAX_ARTICLE_CELL_RUNS);
        if (!next) {
          onFull(at.length);
          return runs;
        }
        changed = true;
        swaps += at.length;
        return next;
      });
      return changed ? { ...row, cells: next } : row;
    });
    const next = { ...block, rows };
    const grown = by.length > 0 ? JSON.stringify(next).length : 0;
    if (grown <= MAX_ARTICLE_TABLE_CHARS || grown <= JSON.stringify(block).length) return next;
    onFull(swaps);
    return block;
  }
  if (!ranges) return block;
  if (block.type === 'paragraph' || block.type === 'list') {
    const runs = swapped(block.runs, ranges, by);
    if (runs) return { ...block, runs };
    onFull(ranges.length);
  } else if (block.type === 'code') {
    const text = replaceInString(block.text, ranges, by);
    if (text.length <= MAX_ARTICLE_BLOCK_TEXT || text.length <= block.text.length)
      return { ...block, text };
    onFull(ranges.length);
  }
  return block;
}

type Bag = Record<string, unknown>;

function replaceInElement(
  el: Element,
  target: FindTarget,
  ranges: readonly Range[],
  by: string,
): Element {
  const ref = target.ref;
  const bag = el as unknown as Bag;
  if (ref.kind === 'field') {
    const next: Bag = { ...bag, [ref.field]: replaceInString(target.text, ranges, by) };
    // A rich label stays its runs: the words change in them, each keeping its format, and the label is their text.
    if (ref.field === 'label' && Array.isArray(bag.richText)) {
      const runs = bag.richText as TextRun[];
      if (runsPlainText(runs) === target.text) {
        const rich = normalizeRuns(replaceInRuns(runs, ranges, by));
        next.richText = rich;
        next.label = runsPlainText(rich);
      }
    }
    return next as unknown as Element;
  }
  if (ref.kind === 'cell') {
    const cells = (bag.cells as string[][]).map((row, r) =>
      r === ref.r
        ? row.map((cell, c) => (c === ref.c ? replaceInString(cell, ranges, by) : cell))
        : row,
    );
    return { ...bag, cells } as unknown as Element;
  }
  if (ref.kind === 'item') {
    const items = (bag.checklistItems as { text: string }[]).map((item, i) =>
      i === ref.index ? { ...item, text: replaceInString(item.text, ranges, by) } : item,
    );
    return { ...bag, checklistItems: items } as unknown as Element;
  }
  return el;
}

// `full`: the matches left as they are because their text would pass the most it holds.
type ReplaceOutcome = { tab: Tab; count: number; held: number; full: number };

/** The tab with `matches` (of `targets`, found on this tab) swapped for `by`, held ones left as they are. `refit` is
 *  given every changed element (a text box that sizes to its words fits its new ones). The same tab when nothing
 *  changed. */
export function replaceInTab(
  tab: Tab,
  targets: readonly FindTarget[],
  matches: readonly FindMatch[],
  by: string,
  refit: (el: Element) => Element = (el) => el,
): ReplaceOutcome {
  // The ranges of each replaceable text, in order (matches arrive in order, never overlapping).
  const byTarget = new Map<number, [number, number][]>();
  let held = 0;
  for (const m of matches) {
    if (targets[m.target]!.held !== null) {
      held += 1;
      continue;
    }
    let list = byTarget.get(m.target);
    if (!list) byTarget.set(m.target, (list = []));
    list.push([m.start, m.end]);
  }
  if (byTarget.size === 0) return { tab, count: 0, held, full: 0 };
  let count = 0;
  let full = 0;
  const onFull = (matches: number) => (full += matches);
  const blockEdits = new Map<string, Map<string, BlockEdit>>();
  const elementEdits = new Map<string, { target: FindTarget; ranges: readonly Range[] }[]>();
  for (const [t, ranges] of byTarget) {
    const target = targets[t]!;
    count += ranges.length;
    const ref = target.ref;
    if (ref.kind === 'block') {
      let flow = blockEdits.get(ref.flow);
      if (!flow) blockEdits.set(ref.flow, (flow = new Map<string, BlockEdit>()));
      let edit = flow.get(ref.blockId);
      if (!edit) flow.set(ref.blockId, (edit = {}));
      if (ref.cell) (edit.cells ??= new Map()).set(cellKey(ref.cell), ranges);
      else edit.whole = ranges;
    } else {
      let list = elementEdits.get(ref.id);
      if (!list) elementEdits.set(ref.id, (list = []));
      list.push({ target, ranges });
    }
  }
  const elements = elementEdits.size
    ? tab.elements.map((el) => {
        const edits = elementEdits.get(el.id);
        if (!edits) return el;
        let next = el;
        for (const { target, ranges } of edits) next = replaceInElement(next, target, ranges, by);
        return refit(next);
      })
    : tab.elements;
  let articles = tab.articles;
  if (blockEdits.size && articles) {
    const nextArticles: Record<string, ArticleFlow> = { ...articles };
    for (const [flow, edits] of blockEdits) {
      const doc = nextArticles[flow];
      if (!doc) continue;
      nextArticles[flow] = {
        ...doc,
        blocks: doc.blocks.map((b) => {
          const edit = edits.get(b.id);
          return edit ? replaceInBlock(b, edit, by, onFull) : b;
        }),
      };
    }
    articles = nextArticles;
  }
  if (full === count) return { tab, count: 0, held, full };
  return {
    tab: { ...tab, elements, ...(articles ? { articles } : {}) },
    count: count - full,
    held,
    full,
  };
}
