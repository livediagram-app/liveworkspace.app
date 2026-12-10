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

/** The create's title, Title Case and within AI_DRAW_TITLE_MAX; undefined when nothing it drew has words. */
export function drawingTitle(
  answer: { title?: string; graph: { title?: string } },
  elementOps: readonly ElementOp[],
): string | undefined {
  const raw = answer.title?.trim() || answer.graph.title?.trim() || prominentLabel(elementOps);
  const title = shortName(headlineCase(raw.replace(/\s+/gu, ' ').trim()));
  return title || undefined;
}
