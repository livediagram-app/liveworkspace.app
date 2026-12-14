// A label's runs as AI text and back (docs/specs/007-editor/ai-text-actions.md "Formatting survives"; blueprint
// "Behaviour and state", "Label"): one block a line, a line's "• " or "N. " marker read as its list kind, bold,
// italic, underline, strikethrough and links as marks and links, everything else a run carries (colour, size,
// highlight, gradient, muted, an explicit "not bold") kept aside, and a line's heading kept on its block. Written back
// with the markers renumbered.
import type { AiTextList, AiTextMark } from '@livedocuments/api-schema';
import { normalizeRuns, runsPlainText, type TextRun } from '@liveworkspace/model-core/rich-text';
import type { Kept, KeptBlock, KeptSpan } from './ai-text-keep';

const BULLET = '• ';
const MARK_OF_RUN = {
  bold: 'bold',
  italic: 'italic',
  underline: 'underline',
  strikethrough: 'strike',
} as const satisfies Partial<Record<keyof TextRun, AiTextMark>>;
type MarkKey = keyof typeof MARK_OF_RUN;
const MARK_KEYS = Object.keys(MARK_OF_RUN) as MarkKey[];

/** A line's list marker and its length, read left to right; null when it has none. */
export function labelLinePrefix(line: string): { list: AiTextList; length: number } | null {
  if (line.startsWith(BULLET)) return { list: 'bullet', length: BULLET.length };
  let i = 0;
  while (i < 6 && line[i]! >= '0' && line[i]! <= '9') i += 1;
  if (i > 0 && line[i] === '.' && line[i + 1] === ' ') return { list: 'numbered', length: i + 2 };
  return null;
}

/** One run as a span: its marks, its link, and the rest kept aside (a line's heading is its block's). */
function spanOf(run: TextRun, text: string): KeptSpan {
  const span: KeptSpan = { text };
  const marks: AiTextMark[] = [];
  const keep: Record<string, unknown> = {};
  for (const key of MARK_KEYS) {
    if (run[key] === true) marks.push(MARK_OF_RUN[key]);
    else if (run[key] === false) keep[key] = false;
  }
  if (marks.length) span.marks = marks;
  if (run.link) span.link = run.link;
  for (const key of ['size', 'color', 'muted', 'highlight', 'gradient'] as const)
    if (run[key] !== undefined) keep[key] = run[key];
  if (Object.keys(keep).length) span.keep = keep;
  return span;
}

/** The runs as AI text, a block a line. */
export function runsToAiBlocks(runs: TextRun[]): KeptBlock[] {
  type Piece = { run: TextRun; text: string };
  const lines: Piece[][] = [[]];
  for (const run of runs) {
    const parts = run.text.split('\n');
    parts.forEach((text, i) => {
      if (i > 0) lines.push([]);
      if (text) lines[lines.length - 1]!.push({ run, text });
    });
  }
  return lines.map((pieces) => {
    const plain = pieces.map((p) => p.text).join('');
    const prefix = labelLinePrefix(plain);
    let skip = prefix?.length ?? 0;
    const spans: KeptSpan[] = [];
    for (const piece of pieces) {
      const cut = Math.min(skip, piece.text.length);
      skip -= cut;
      const text = piece.text.slice(cut);
      if (text) spans.push(spanOf(piece.run, text));
    }
    const heading = pieces.find((p) => p.run.heading !== undefined)?.run.heading;
    const block: KeptBlock = { spans };
    if (prefix) block.list = prefix.list;
    if (heading !== undefined) block.keep = { heading };
    return block;
  });
}

/** One span as a run: its marks and link as run attributes, and what was kept aside. */
function runOf(span: KeptSpan, line: Kept | undefined): TextRun {
  const run: TextRun = { text: span.text };
  for (const key of MARK_KEYS) if (span.marks?.includes(MARK_OF_RUN[key])) run[key] = true;
  if (span.link) run.link = span.link;
  const keep = span.keep ?? {};
  for (const key of MARK_KEYS) if (keep[key] === false && run[key] !== true) run[key] = false;
  for (const key of ['size', 'color', 'muted', 'highlight', 'gradient'] as const)
    if (keep[key] !== undefined) (run as Record<string, unknown>)[key] = keep[key];
  if (line?.heading !== undefined) run.heading = line.heading as TextRun['heading'];
  return run;
}

/**
 * The blocks as runs, a line a block, markers renumbered. `midLine`: the selection started inside a line, so the
 * first block takes no marker (it carries on a line that already has one, or none).
 */
export function aiBlocksToRuns(blocks: readonly KeptBlock[], midLine = false): TextRun[] {
  const runs: TextRun[] = [];
  let number = 0;
  blocks.forEach((block, i) => {
    if (i > 0) runs.push({ text: '\n' });
    const list = i === 0 && midLine ? undefined : block.list;
    number = list === 'numbered' ? number + 1 : 0;
    const heading = block.keep?.heading as TextRun['heading'] | undefined;
    if (list) {
      const marker: TextRun = { text: list === 'numbered' ? `${number}. ` : BULLET };
      if (heading !== undefined) marker.heading = heading;
      runs.push(marker);
    }
    for (const span of block.spans) runs.push(runOf(span, block.keep));
  });
  return normalizeRuns(runs);
}

/** Whether `offset` is at the start of a line of `runs`' text. */
export function atLineStart(runs: TextRun[], offset: number): boolean {
  return offset === 0 || runsPlainText(runs)[offset - 1] === '\n';
}
