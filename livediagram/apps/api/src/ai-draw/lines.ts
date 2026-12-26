// The Changes box's lines (docs/specs/024-agents/ai-drawing.md "The tool"; blueprint ai-drawing.md "The lines"): one
// a touched element, in the person's words ("Added Square “Retry”", "Changed Arrow “yes”: label, reconnected",
// "Removed Square “Old step”"), cut to AI_DRAW_LINES_MAX. Pure.
import { aiDrawElementName, aiDrawLinesCut } from '@livediagram/api-schema';
import { cutText, elementKindLabel, type Element, type ElementOp } from '@livediagram/document';

// What a changed field reads as: geometry and ends say what happened, everything else is its look.
const FIELD_WORD: Readonly<Record<string, string>> = {
  label: 'label',
  text: 'label',
  note: 'note',
  x: 'moved',
  y: 'moved',
  width: 'resized',
  height: 'resized',
  from: 'reconnected',
  to: 'reconnected',
  shape: 'shape',
};
const WORD_ORDER = ['label', 'note', 'shape', 'moved', 'resized', 'reconnected', 'style'];

const labelOf = (el: Element): string | null => {
  const label = (el as { label?: unknown }).label;
  return typeof label === 'string' && label.trim() ? cutText(label.trim(), 60) : null;
};

const nameOf = (el: Element) => aiDrawElementName(elementKindLabel(el), labelOf(el));

/** What changed on an element, in words, in a fixed order. */
export function changedWords(before: Element, after: Element): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const words = new Set<string>();
  for (const key of keys) {
    const a = (before as Record<string, unknown>)[key];
    const b = (after as Record<string, unknown>)[key];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    words.add(FIELD_WORD[key] ?? 'style');
  }
  return WORD_ORDER.filter((w) => words.has(w));
}

/** The lines for a result's element ops against the tab before it. */
export function changeLines(before: readonly Element[], ops: readonly ElementOp[]): string[] {
  const was = new Map(before.map((el) => [el.id, el]));
  const lines: string[] = [];
  for (const op of ops) {
    if (op.kind === 'add') lines.push(`Added ${nameOf(op.element)}`);
    else if (op.kind === 'update') {
      const prior = was.get(op.element.id);
      const words = prior ? changedWords(prior, op.element) : [];
      lines.push(`Changed ${nameOf(op.element)}${words.length ? `: ${words.join(', ')}` : ''}`);
    } else if (op.kind === 'remove') {
      const prior = was.get(op.id);
      lines.push(`Removed ${prior ? nameOf(prior) : 'an element'}`);
    }
  }
  return aiDrawLinesCut(lines);
}
