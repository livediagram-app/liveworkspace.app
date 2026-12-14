import { describe, expect, it } from 'vitest';
import type { Element } from '@livedocuments/document';
import { buildTemplate } from './build-template';
import { templateCanvasOverrides } from './template-canvas-overrides';
import { TEMPLATES } from './templates';

// docs/specs/008-canvas/template-quality.md "Keeping it there": what Work Tracker 1723's screenshots showed, pinned so a
// later edit to one template cannot quietly bring it back.

// The blanks are empty on purpose and not scored.
const KINDS = TEMPLATES.map((t) => t.kind).filter((kind) => !kind.startsWith('blank'));

// Designs drawn at a page's edges, or a soft wash, never behind the words (template-quality.md "Designs behind words").
const QUIET_DESIGNS = new Set(['side-rail', 'edge-bands', 'radial-glow', 'waves', 'soft-mesh']);

describe('template quality', () => {
  it('draws every picture from shapes: no template ships an empty image frame', () => {
    const empty = KINDS.filter((kind) =>
      buildTemplate(kind, 0, 0).some(
        (el: Element) => el.type === 'image' && !(el as { imageId?: string | null }).imageId,
      ),
    );
    expect(empty).toEqual([]);
  });

  it('names a document in words in its header and footer, never with {name}', () => {
    const named: string[] = [];
    for (const kind of KINDS) {
      for (const doc of Object.values(templateCanvasOverrides(kind).articles ?? {})) {
        const slots = { ...doc.style?.header, ...doc.style?.footer };
        if (JSON.stringify(doc.style ?? {}).includes('{name}'))
          named.push(`${kind} ${JSON.stringify(slots)}`);
      }
    }
    expect(named).toEqual([]);
  });

  it('dresses every written document and flashcard stack in a design kept clear of its words', () => {
    const busy: string[] = [];
    for (const kind of KINDS) {
      const out = templateCanvasOverrides(kind);
      const written = Object.keys(out.articles ?? {}).length > 0;
      const design = out.pageDesign?.id;
      if (written && design && !QUIET_DESIGNS.has(design)) busy.push(`${kind}: ${design}`);
    }
    expect(busy).toEqual([]);
  });

  it("sets a template's flashcards at the Large size, read at arm's length", () => {
    for (const kind of KINDS) {
      const out = templateCanvasOverrides(kind);
      const cards = (out.pages ?? []).filter((p) => p.size === 'card' && p.flow);
      for (const page of cards)
        expect(out.articles![page.flow!]!.style?.textSize, kind).toBe('large');
    }
  });

  it('shows no legend on a bar chart, whose bars carry their own names', () => {
    const legends = KINDS.filter((kind) =>
      buildTemplate(kind, 0, 0).some(
        (el) =>
          el.type === 'shape' &&
          el.shape === 'bar-chart' &&
          (el as { chartLegend?: boolean }).chartLegend === true,
      ),
    );
    expect(legends).toEqual([]);
  });
});
