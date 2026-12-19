import { describe, expect, it } from 'vitest';
import type { ArrowElement, Element, ShapeElement } from '@livediagram/document';
import { paletteCategoriesFor } from '@/components/palette/palette-layouts';
import { PALETTE_TILES } from '@/components/palette/palette-tile-defs';
import { grownPreviewSample } from './diagram-preview-samples';
import { diagramPreviewSvg, placedPreviewElements, previewElements } from './diagram-previews';

// docs/specs/010-palette/palette-top-level-categories.md "A structure shows itself grown" (Work Tracker 1958): a tile
// that places the first node of a structure previews several connected nodes, grown by the editor's own growth.

const DIAGRAMS = paletteCategoriesFor('diagram').find((c) => c.id === 'concepts')!.tiles!;
const tile = (id: string) => PALETTE_TILES.find((t) => t.id === id)!;
const STRUCTURED = ['tools:mind-node', 'tools:org-chart', 'tools:flowchart'];

const shapes = (els: Element[]) => els.filter((e): e is ShapeElement => e.type === 'shape');
const arrows = (els: Element[]) => els.filter((e): e is ArrowElement => e.type === 'arrow');
// Ids are minted fresh on every build; the rest is the element.
const withoutId = ({ id: _id, ...rest }: Element) => rest;
const joins = (a: ArrowElement) =>
  a.from.kind === 'pinned' && a.to.kind === 'pinned' ? [a.from.elementId, a.to.elementId] : [];

describe('the grown samples', () => {
  it.each(STRUCTURED)('%s previews several nodes with a connector into each one grown', (id) => {
    const els = previewElements(tile(id).action, {});
    const nodes = shapes(els);
    const links = arrows(els);
    expect(nodes.length).toBeGreaterThanOrEqual(4);
    expect(links).toHaveLength(nodes.length - 1);
    const ids = new Set(nodes.map((n) => n.id));
    for (const link of links) {
      const ends = joins(link);
      expect(ends).toHaveLength(2);
      for (const end of ends) expect(ids.has(end), `${id} ${link.id}`).toBe(true);
    }
    // Every node but the first is reached by a connector.
    const reached = new Set(links.map((l) => joins(l)[1]));
    expect(nodes.filter((n) => !reached.has(n.id))).toHaveLength(1);
    // Laid out by the planner: no two nodes overlap.
    for (const a of nodes)
      for (const b of nodes)
        if (a !== b)
          expect(
            a.x + a.width <= b.x ||
              b.x + b.width <= a.x ||
              a.y + a.height <= b.y ||
              b.y + b.height <= a.y,
            `${id}: ${a.id} overlaps ${b.id}`,
          ).toBe(true);
  });

  it('grows a mind map: a named centre with four branches, each its child in the tree flow', () => {
    const nodes = shapes(previewElements(tile('tools:mind-node').action, {}));
    const [root, ...branches] = nodes;
    expect(root!.label).toBe('Launch plan');
    expect(branches.map((b) => b.label)).toEqual(['Goals', 'Team', 'Budget', 'Risks']);
    for (const b of branches) {
      expect(b.mindParentId).toBe(root!.id);
      expect(b.x).toBeGreaterThan(root!.x + root!.width);
    }
  });

  it('grows an org chart: Ana Kim over three people, each a person node below her', () => {
    const nodes = shapes(previewElements(tile('tools:org-chart').action, {}));
    const [root, ...reports] = nodes;
    expect(root).toMatchObject({ label: 'Ana Kim', mindLook: 'person', mindFlow: 'downward' });
    expect(reports.map((r) => [r.label, r.pageSubtitle])).toEqual([
      ['Sam Lee', 'Design Lead'],
      ['Priya Shah', 'Platform Lead'],
      ['Tom Reed', 'Product Lead'],
    ]);
    for (const r of reports) {
      expect(r).toMatchObject({ mindLook: 'person', mindParentId: root!.id });
      expect(r.y).toBeGreaterThan(root!.y + root!.height);
    }
    const svg = diagramPreviewSvg(tile('tools:org-chart').action, {}, 'light');
    for (const name of ['Ana Kim', 'Sam Lee', 'Priya Shah', 'Tom Reed'])
      expect(svg).toContain(name);
  });

  it('grows a flowchart: Start, a decision, and its Yes and No exits', () => {
    const els = previewElements(tile('tools:flowchart').action, {});
    expect(shapes(els).map((s) => s.label)).toEqual(['Start', 'In stock?', 'Ship it', 'Reorder']);
    expect(shapes(els)[1]!.shape).toBe('diamond');
    expect(arrows(els).map((a) => a.label ?? null)).toEqual([null, 'Yes', 'No']);
    const chart = shapes(els)[0]!.flowchartId;
    for (const s of shapes(els)) expect(s.flowchartId).toBe(chart);
  });

  it('follows the tab: the grown nodes take its theme as the placed one does', () => {
    const plain = shapes(previewElements(tile('tools:mind-node').action, {}));
    const themed = shapes(previewElements(tile('tools:mind-node').action, { theme: 'forest' }));
    expect(themed[1]!.strokeColor).toBe(themed[0]!.strokeColor);
    expect(themed[1]!.strokeColor).not.toBe(plain[1]!.strokeColor);
  });

  it('leaves what a tap places alone: still the one first node', () => {
    for (const id of STRUCTURED)
      expect(placedPreviewElements(tile(id).action, {}), id).toHaveLength(1);
  });

  it('grows nothing for a tile that already places the whole graphic', () => {
    for (const t of DIAGRAMS.filter((d) => !STRUCTURED.includes(d.id)))
      expect(previewElements(t.action, {}).map(withoutId), t.id).toEqual(
        placedPreviewElements(t.action, {}).map(withoutId),
      );
    expect(
      grownPreviewSample(tile('tools:mind-node').action, [], { id: 't', name: '', elements: [] }),
    ).toBeNull();
  });

  it('draws no two Diagrams cards alike', () => {
    const pictures = DIAGRAMS.map((t) => diagramPreviewSvg(t.action, {}, 'light'));
    expect(new Set(pictures).size).toBe(DIAGRAMS.length);
  });
});
