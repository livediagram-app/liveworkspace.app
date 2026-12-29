// The template quality checks a test can make (docs/specs/008-canvas/template-quality.md "Keeping it there"): what
// the screenshots of Work Tracker 1724 caught, kept caught for every template on pages.
import { describe, expect, it } from 'vitest';
import { layOutPages, type Element } from '@livesites/design';
import { buildTemplate } from './build-template';
import { templateCanvasOverrides } from './template-canvas-overrides';
import { TEMPLATE_PAPER } from './template-page-kit';
import { TEMPLATES, type TemplateKind } from './templates';
import { isWireframeFlowKind } from './wireframe-flow-data';
import { chipWidth } from './wireframe-layout-kit';

type Boxed = Element & { x: number; y: number; width: number; height: number; label?: string };
const boxed = (kind: TemplateKind) =>
  buildTemplate(kind, 0, 0).filter((e): e is Boxed => e.type !== 'arrow' && 'width' in e);
const paged = TEMPLATES.filter((t) => (templateCanvasOverrides(t.kind).pages?.length ?? 0) > 0);

describe('template quality', () => {
  it('has templates on pages to check', () => {
    expect(paged.length).toBeGreaterThanOrEqual(10);
  });

  it.each(paged.map((t) => t.kind))('%s: every element lies inside a page', (kind) => {
    const pages = layOutPages(templateCanvasOverrides(kind).pages!);
    const outside = boxed(kind).filter(
      (e) =>
        !pages.some(
          ({ rect: r }) =>
            e.x >= r.x - 1 &&
            e.y >= r.y - 1 &&
            e.x + e.width <= r.x + r.width + 1 &&
            e.y + e.height <= r.y + r.height + 1,
        ),
    );
    expect(outside.map((e) => `${e.type} ${e.label ?? ''}`)).toEqual([]);
  });

  it.each(TEMPLATES.map((t) => t.kind))('%s: no text is empty', (kind) => {
    // An empty text shows the editor's "Text" hint on the page.
    const empty = boxed(kind).filter((e) => e.type === 'text' && !(e.label ?? '').trim());
    expect(empty).toEqual([]);
  });

  it('draws every site template page on white paper, in either appearance', () => {
    const kinds = TEMPLATES.map((t) => t.kind).filter(isWireframeFlowKind);
    expect(kinds.length).toBe(7);
    for (const kind of kinds)
      for (const page of templateCanvasOverrides(kind).pages!)
        expect(page.background?.fill, `${kind} ${page.name}`).toBeDefined();
    const white = kinds
      .flatMap((k) => templateCanvasOverrides(k).pages!)
      .filter((p) => JSON.stringify(p.background?.fill) === JSON.stringify(TEMPLATE_PAPER.fill));
    expect(white.length).toBe(kinds.flatMap((k) => templateCanvasOverrides(k).pages!).length);
  });

  it.each(TEMPLATES.map((t) => t.kind).filter(isWireframeFlowKind))(
    '%s: the chips of a row are sized alike for their words',
    (kind) => {
      const chips = boxed(kind).filter(
        (e) => e.type === 'shape' && e.shape === 'square' && e.borderRadius === 'full' && !!e.label,
      );
      const rows = new Map<number, Boxed[]>();
      for (const c of chips) rows.set(c.y, [...(rows.get(c.y) ?? []), c]);
      for (const row of rows.values()) {
        const scales = row.map((c) => c.width / chipWidth(c.label!));
        expect(
          Math.max(...scales) - Math.min(...scales),
          row.map((c) => c.label).join(', '),
        ).toBeLessThan(0.06);
      }
    },
  );
});
