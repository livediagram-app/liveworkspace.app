import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
import { strandsAttachedArrow } from './stranded-arrow';

const box = (id: string) => ({ id, type: 'sticky', x: 0, y: 0, width: 1, height: 1 }) as Element;
const free = { kind: 'free', x: 0, y: 0 };
const pin = (elementId: string) => ({ kind: 'pinned', elementId, anchor: 'n' });
const on = (arrowId: string) => ({ kind: 'on-arrow', arrowId, t: 0.5 });
const arrow = (id: string, from: unknown, to: unknown) =>
  ({ id, type: 'arrow', from, to }) as unknown as Element;
const tab = (...elements: Element[]): Tab => ({ id: 't', name: 'T', elements });

describe('strandsAttachedArrow', () => {
  it('is true when an arrow that stays was attached to what goes, at either end or on an arrow', () => {
    const line = arrow('line', pin('a'), free);
    expect(strandsAttachedArrow([tab(box('a'), line)], [tab(line)])).toBe(true);
    const back = arrow('back', free, pin('a'));
    expect(strandsAttachedArrow([tab(box('a'), back)], [tab(back)])).toBe(true);
    const branch = arrow('branch', free, on('line'));
    expect(strandsAttachedArrow([tab(line, branch)], [tab(branch)])).toBe(true);
  });

  it('is false when the arrow goes too, holds something else, or nothing goes', () => {
    const line = arrow('line', pin('a'), pin('b'));
    const other = arrow('other', pin('b'), free);
    expect(strandsAttachedArrow([tab(box('a'), box('b'), line)], [tab(box('b'))])).toBe(false);
    expect(strandsAttachedArrow([tab(box('a'), box('b'), other)], [tab(box('b'), other)])).toBe(
      false,
    );
    expect(strandsAttachedArrow([tab(box('a'), line)], [tab(box('a'), line, box('b'))])).toBe(
      false,
    );
  });

  it('is false for a tab left as it was, or no longer there', () => {
    const same = tab(box('a'), arrow('line', pin('gone'), free));
    expect(strandsAttachedArrow([same], [same])).toBe(false);
    expect(strandsAttachedArrow([same], [])).toBe(false);
  });
});
