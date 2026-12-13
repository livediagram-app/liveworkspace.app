// A template's title is just the title (docs/specs/008-canvas/canvas-and-palette.md "What a template shows", Work
// Tracker 1774): every template is placed as the editor places it, and none may put a note on its title, or on any
// other element, so a new board opens with no note indicator.
import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import { buildTemplate } from './build-template';
import { TEMPLATES } from './templates';

// Larger first, so a title outranks a caption under it.
const SIZE_RANK: Readonly<Record<string, number>> = { xl: 4, lg: 3, md: 2, sm: 1 };
type Text = Extract<Element, { type: 'text' }>;
const rankOf = (el: Text) => SIZE_RANK[String(el.textSize ?? '')] ?? 0;

// A board's title: its largest text, then the topmost, then the leftmost.
function titleOf(elements: readonly Element[]): Text | undefined {
  let best: Text | undefined;
  for (const el of elements) {
    if (el.type !== 'text') continue;
    const r = best ? rankOf(el) - rankOf(best) : 1;
    if (!best || r > 0 || (r === 0 && (el.y < best.y || (el.y === best.y && el.x < best.x))))
      best = el;
  }
  return best;
}

const hasNote = (el: Element) => 'note' in el && el.note !== undefined && el.note !== '';

describe('template titles carry no note', () => {
  it.each(TEMPLATES.map((t) => t.kind))('places %s with a bare title', (kind) => {
    const elements = buildTemplate(kind, 0, 0);
    const title = titleOf(elements);
    if (title) expect(hasNote(title), `${kind} title "${title.label}"`).toBe(false);
    const noted = elements.filter(hasNote).map((el) => ('label' in el ? el.label : el.type));
    expect(noted, kind).toEqual([]);
  });

  it('finds the largest, then topmost, then leftmost text as the title', () => {
    const t = (x: number, y: number, textSize?: string) =>
      ({ type: 'text', x, y, label: `${x},${y}`, textSize }) as unknown as Element;
    expect(titleOf([t(0, 0, 'sm'), t(0, 50, 'lg'), t(0, 90, 'md')])?.label).toBe('0,50');
    expect(titleOf([t(0, 50, 'lg'), t(0, 10, 'lg')])?.label).toBe('0,10');
    expect(titleOf([t(40, 10), t(10, 10)])?.label).toBe('10,10');
    expect(titleOf([])).toBeUndefined();
  });
});
