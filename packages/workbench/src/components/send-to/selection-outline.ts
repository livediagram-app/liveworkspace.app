// What Send to Slide Deck and Send to Infographic send to the AI (liveworkspace/docs/specs/004-index/send-to.md "What is
// sent to the AI"): the selection's words and their shape as a Markdown outline. A heading, the source's title; a
// bullet for each item with words (its note after a dash), a frame's items its sub-bullets; then the arrows between
// selected items under "Connections". Cut at a line to DOCUMENT_SEND_WORDS_MAX. Built by joining lines, never by a
// pattern over the words, so its cost is the words' length.
import {
  DOCUMENT_SEND_WORDS_MAX,
  type KnowledgeSendItem,
  type KnowledgeSendSelection,
} from '@liveworkspace/index-client';
import type { SendToElement } from './send-to-entry';

export type SelectionOutline = {
  markdown: string;
  // Items and arrows said, for the step's count; `points`, the top-level bullets, the main points AI makes pages of.
  items: number;
  points: number;
  links: number;
  // Lines left out to keep to the cap.
  cut: boolean;
};

// One line of words: every run of whitespace (a newline in a label) read as one space.
const oneLine = (s: string): string => s.split(/\s+/).filter(Boolean).join(' ');

const words = (v: unknown): string => (typeof v === 'string' ? oneLine(v) : '');

/**
 * A selection as the apps without a capture of their own read it: each element with words, in reading order (top to
 * bottom, then left to right), its type its kind.
 */
export function elementsSelection(elements: readonly SendToElement[]): KnowledgeSendSelection {
  const items = elements
    .map((el, at) => ({ el, at }))
    .filter(({ el }) => words(el.label) !== '' || words(el.note) !== '')
    .sort((a, b) => (a.el.y ?? 0) - (b.el.y ?? 0) || (a.el.x ?? 0) - (b.el.x ?? 0) || a.at - b.at)
    .map(({ el }): KnowledgeSendItem => {
      const note = words(el.note);
      return { id: el.id, kind: el.type, label: words(el.label), ...(note ? { note } : {}) };
    });
  return { items, links: [] };
}

/** An item's line: its label, its note after a dash; its kind when it has neither. */
const itemLine = (item: KnowledgeSendItem): string => {
  const label = oneLine(item.label);
  const note = item.note ? oneLine(item.note) : '';
  if (label && note) return `${label} — ${note}`;
  return label || note;
};

/** The selection as an outline for Describe a Document, at most `max` characters. */
export function selectionOutline(
  selection: KnowledgeSendSelection,
  title: string,
  max = DOCUMENT_SEND_WORDS_MAX,
): SelectionOutline {
  const byId = new Map(selection.items.map((i) => [i.id, i]));
  const children = new Map<string, KnowledgeSendItem[]>();
  const top: KnowledgeSendItem[] = [];
  for (const item of selection.items) {
    const parent = item.in && item.in !== item.id && byId.has(item.in) ? item.in : null;
    if (parent) children.set(parent, [...(children.get(parent) ?? []), item]);
    else top.push(item);
  }

  const lines: string[] = [`# ${oneLine(title) || 'Untitled'}`, ''];
  let items = 0;
  let points = 0;
  const seen = new Set<string>();
  // Depth-first, a frame's items under it; `seen` says each item once, however its frames hold it.
  const walk = (item: KnowledgeSendItem, depth: number) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    const line = itemLine(item);
    const kids = children.get(item.id) ?? [];
    if (line) {
      lines.push(`${'  '.repeat(depth)}- ${line}`);
      items += 1;
      if (depth === 0) points += 1;
    }
    for (const kid of kids) walk(kid, line ? depth + 1 : depth);
  };
  for (const item of top) walk(item, 0);
  // Frames that hold each other (a in b, b in a) reach no top: each is said at the top rather than left out.
  for (const item of selection.items) walk(item, 0);

  const name = (id: string | null) => {
    const item = id ? byId.get(id) : undefined;
    return item ? itemLine(item) || item.kind : null;
  };
  const connections: string[] = [];
  for (const link of selection.links) {
    const from = name(link.from);
    const to = name(link.to);
    if (!from || !to) continue;
    const label = link.label ? oneLine(link.label) : '';
    connections.push(`- ${from} → ${to}${label ? `: ${label}` : ''}`);
  }
  if (connections.length > 0) lines.push('', 'Connections:', ...connections);

  // Cut at a line: whole lines only, the heading always kept.
  let length = 0;
  let kept = 0;
  for (const line of lines) {
    const next = length + line.length + (kept > 0 ? 1 : 0);
    if (next > max) break;
    length = next;
    kept += 1;
  }
  const cut = kept < lines.length || selection.cut === true;
  const markdown = lines.slice(0, Math.max(kept, 1)).join('\n').slice(0, max).trimEnd();
  return { markdown, items, points, links: connections.length, cut };
}

/** Whether there is anything for AI to draft from: a line beyond the heading. */
export const outlineHasWords = (outline: SelectionOutline): boolean =>
  outline.items > 0 || outline.links > 0;
