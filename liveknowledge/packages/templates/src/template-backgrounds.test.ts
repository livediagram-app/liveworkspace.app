// The guard on docs/specs/008-canvas/canvas-and-palette.md "Templates on pages": every page
// background a template ships is the theme's own, so a theme change moves it.
import { describe, expect, it } from 'vitest';
import { isThemeOwnFill, pagesOf } from '@liveknowledge/document';
import { TEMPLATE_THEME } from './template-backgrounds';
import { templateCanvasOverrides } from './template-canvas-overrides';
import { TEMPLATES } from './templates';

describe('template backgrounds', () => {
  it('ships no page background of its own: every fill is the theme’s', () => {
    const own: string[] = [];
    let fills = 0;
    for (const t of TEMPLATES) {
      for (const p of pagesOf(templateCanvasOverrides(t.kind))) {
        const fill = p.background?.fill;
        if (!fill) continue;
        fills++;
        if (!isThemeOwnFill(fill, TEMPLATE_THEME)) own.push(`${t.kind} / ${p.name}`);
      }
    }
    expect(own).toEqual([]);
    // liveknowledge's templates are writing only, whose pages are on the paper
    // (docs/specs/002-project-scope/not-in-liveknowledge.md).
    expect(fills).toBe(0);
  });
});
