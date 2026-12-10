// A create's title (docs/specs/024-agents/ai-drawing.md "Naming"; blueprint ai-drawing.md "The plan", AD9): the short
// name that names a still-default canvas and tab once the drawing is written. It comes from the same answer as the
// drawing, so naming never asks again: the answer's own title, else the graph's, else the label of the largest box the
// drawing adds. Pure.
import { AI_DRAW_TITLE_MAX, headlineCase } from '@livediagram/api-schema';
import { isBoxed, type ElementOp } from '@livediagram/document';

// Whitespace collapsed, cut at the cap on a word where one leaves something to read.
function shortName(raw: string): string {
  const words = raw.replace(/\s+/gu, ' ').trim();
  const chars = [...words];
  if (chars.length <= AI_DRAW_TITLE_MAX) return words;
  const cut = chars.slice(0, AI_DRAW_TITLE_MAX).join('');
  const space = cut.lastIndexOf(' ');
  return (space > AI_DRAW_TITLE_MAX / 2 ? cut.slice(0, space) : cut).trim();
}

const labelOf = (el: object): string => {
  const label = (el as { label?: unknown }).label;
  return typeof label === 'string' ? label.trim() : '';
};

/** The label of the largest box the operations add that has words (the first of equal ones), or ''. */
export function prominentLabel(elementOps: readonly ElementOp[]): string {
  let best = '';
  let bestArea = -1;
  for (const op of elementOps) {
    if (op.kind !== 'add' || !isBoxed(op.element)) continue;
    const label = labelOf(op.element);
    if (!label) continue;
    const area = Math.max(0, op.element.width) * Math.max(0, op.element.height);
    if (area > bestArea) {
      best = label;
      bestArea = area;
    }
  }
  return best;
}

// A summary names the whole drawing as a commit title does ("Draw sign-in flow"): its leading verb, and an article
// after it, are no part of the name.
const LEADING_DRAW = /^draw\s+(?:(?:a|an|the)\s+)?/iu;

/** The summary as a name: "Draw sign-in flow" reads "sign-in flow"; '' when nothing is left. */
export function summaryName(summary: string | undefined): string {
  const words = (summary ?? '').trim();
  return /^draw$/iu.test(words) ? '' : words.replace(LEADING_DRAW, '').trim();
}

// Headline case, with each hyphenated part raised too ("Sign-In Flow").
const nameCase = (words: string): string =>
  headlineCase(words).replace(/-(\p{Ll})/gu, (_, c: string) => `-${c.toUpperCase()}`);

/** The create's title, Title Case and within AI_DRAW_TITLE_MAX; undefined when nothing it drew has words. The answer's
 *  title, else the graph's, else the summary without its "Draw", else the largest added box's label (one step, so
 *  the last resort). */
export function drawingTitle(
  answer: { title?: string; summary?: string; graph: { title?: string } },
  elementOps: readonly ElementOp[],
): string | undefined {
  const raw =
    answer.title?.trim() ||
    answer.graph.title?.trim() ||
    summaryName(answer.summary) ||
    prominentLabel(elementOps);
  const title = shortName(nameCase(raw.replace(/\s+/gu, ' ').trim()));
  return title || undefined;
}
