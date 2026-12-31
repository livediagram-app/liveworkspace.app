import { describe, expect, it } from 'vitest';
import { contrastRatio } from '@liveworkspace/design-model/colors';
import { createText } from '@liveworkspace/design-model/factories';
import type { Element } from './index';
import { layOutPages, pagesOf, type Page } from './page';
import { pageBackgroundSet } from './pages-edits';

// docs/specs/007-editor/pages-mode.md "Re-inking": nothing on a page becomes hard to read
// when its fill changes, and only what falls under its floor moves (@liveworkspace/design-model/page-ink).

const PAGE = { id: 'p', orientation: 'portrait' } as const;
const rect = layOutPages([PAGE])[0]!.rect;
const at = (dx: number, dy: number) => ({ x: rect.x + dx, y: rect.y + dy });
const tabOf = (elements: Element[]) => ({ elements, pages: [{ ...PAGE }] as Page[] });
const byId = (els: Element[], id: string) =>
  els.find((e) => e.id === id) as unknown as { textColor: string };
const text = (id: string, dx: number, dy: number, textColor: string): Element => ({
  ...createText(at(dx, dy).x, at(dx, dy).y),
  id,
  width: 120,
  height: 30,
  label: 'Hello',
  textColor,
});
const DARK = { kind: 'solid', color: '#0f172a' } as const;

describe('re-inking as part of the fill edit', () => {
  it('is one edit: the new fill and the re-inked content in one tab, with its memory', () => {
    const tab = tabOf([text('t', 20, 20, '#1e293b')]);
    const out = pageBackgroundSet(tab, 'p', { fill: DARK });
    if (!('tab' in out)) throw new Error('refused');
    expect(pagesOf(out.tab)[0]!.background?.fill).toEqual(DARK);
    expect(contrastRatio(byId(out.tab.elements, 't').textColor, '#0f172a')).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(out.memory!.size).toBe(1);
    const back = pageBackgroundSet(out.tab, 'p', { fill: undefined }, out.memory);
    if (!('tab' in back)) throw new Error('refused');
    expect(byId(back.tab.elements, 't').textColor).toBe('#1e293b');
  });

  it('a pattern alone re-inks nothing', () => {
    const tab = tabOf([text('t', 20, 20, '#f8fafc')]);
    const out = pageBackgroundSet(tab, 'p', { pattern: 'dots' });
    if (!('tab' in out)) throw new Error('refused');
    expect(out.tab.elements).toBe(tab.elements);
    expect(out.memory).toBeUndefined();
  });
});
