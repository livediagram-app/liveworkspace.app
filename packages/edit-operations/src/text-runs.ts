// An element's words and their per-range formatting kept saying the same thing after an operation writes one of the
// two. The canvas draws `richText` over `label` (and `noteRich` over `note`), so a label written beside runs that
// still held the old words was reported as changed and never seen.

import {
  hasRichFormatting,
  runsPlainText,
  sliceRuns,
  spliceRuns,
  type TextRun,
} from '@liveworkspace/model-core/rich-text';

type Raw = Record<string, unknown>;

const PAIRS = [
  ['label', 'richText'],
  ['note', 'noteRich'],
] as const;

const isHighSurrogate = (c: number) => c >= 0xd800 && c <= 0xdbff;

/**
 * `runs` saying `text`: what both share at the start and the end keeps its formatting, and the words between take
 * that of the words they replace (or, replacing none, of the ones before them). Linear in the text.
 */
export function runsSaying(runs: TextRun[], text: string): TextRun[] {
  const was = runsPlainText(runs);
  const most = Math.min(was.length, text.length);
  let start = 0;
  while (start < most && was[start] === text[start]) start += 1;
  let end = 0;
  while (end < most - start && was[was.length - 1 - end] === text[text.length - 1 - end]) end += 1;
  // Never inside an emoji: half of one shared with another is not shared text.
  if (start > 0 && isHighSurrogate(was.charCodeAt(start - 1))) start -= 1;
  if (end > 0 && isHighSurrogate(text.charCodeAt(text.length - end - 1))) end -= 1;
  const to = was.length - end;
  const at = to > start ? start : Math.max(0, start - 1);
  const [like] = sliceRuns(runs, at, at + 1);
  return spliceRuns(runs, start, to, [{ ...like, text: text.slice(start, text.length - end) }]);
}

/** `next`, written over `prev`, with each text and its runs in step. The same object when they already are. */
export function settleTextRuns(prev: object, next: Raw): Raw {
  let out = next;
  for (const [plain, rich] of PAIRS) {
    const runs = next[rich] as TextRun[] | undefined;
    if (!hasRichFormatting(runs)) continue;
    const said = runsPlainText(runs!);
    const text = typeof next[plain] === 'string' ? next[plain] : '';
    if (said === text) continue;
    // Runs an operation wrote speak for the element, unless it wrote the words too.
    if (runs !== Reflect.get(prev, rich) && text === (Reflect.get(prev, plain) ?? '')) {
      out = { ...out, [plain]: said };
      continue;
    }
    const { [rich]: _stale, ...rest } = out;
    const kept = runsSaying(runs!, text);
    out = hasRichFormatting(kept) ? { ...rest, [rich]: kept } : rest;
  }
  return out;
}
