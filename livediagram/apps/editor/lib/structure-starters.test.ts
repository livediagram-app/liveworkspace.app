import { describe, expect, it } from 'vitest';
import type { ArrowElement, Element, ShapeElement, Tab } from '@livediagram/document';
import { paletteCategoriesFor } from '@/components/palette/palette-layouts';
import { PALETTE_TILES } from '@/components/palette/palette-tile-defs';
import { freshStarterIds, grownPreviewSample, structureStarter } from './structure-starters';
import { diagramPreviewSvg, placedPreviewElements, previewElements } from './diagram-previews';

// docs/specs/010-palette/palette-top-level-categories.md "A structure drops what its card shows" (Work Tracker 1958 and
// 1978): a tile that places the first node of a structure previews its starter, several connected nodes grown by the
// editor's own growth, and adding it drops exactly that starter.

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

  it('grows a mind map: a main idea with four ideas, each its child in the tree flow', () => {
    const nodes = shapes(previewElements(tile('tools:mind-node').action, {}));
    const [root, ...branches] = nodes;
    expect(root!.label).toBe('Main idea');
    expect(branches.map((b) => b.label)).toEqual(['Idea 1', 'Idea 2', 'Idea 3', 'Idea 4']);
    for (const b of branches) {
      expect(b.mindParentId).toBe(root!.id);
      expect(b.x).toBeGreaterThan(root!.x + root!.width);
    }
  });

  it('grows an org chart: a manager over three reports, each a person node below them', () => {
    const nodes = shapes(previewElements(tile('tools:org-chart').action, {}));
    const [root, ...reports] = nodes;
    expect(root).toMatchObject({
      label: 'Manager',
      pageSubtitle: 'Role',
      mindLook: 'person',
      mindFlow: 'downward',
    });
    expect(reports.map((r) => [r.label, r.pageSubtitle])).toEqual([
      ['Report 1', 'Role'],
      ['Report 2', 'Role'],
      ['Report 3', 'Role'],
    ]);
    for (const r of reports) {
      expect(r).toMatchObject({ mindLook: 'person', mindParentId: root!.id });
      expect(r.y).toBeGreaterThan(root!.y + root!.height);
    }
    const svg = diagramPreviewSvg(tile('tools:org-chart').action, {}, 'light');
    for (const name of ['Manager', 'Report 1', 'Report 2', 'Report 3']) expect(svg).toContain(name);
  });

  it('grows a flowchart: Start, a decision, and its Yes and No exits', () => {
    const els = previewElements(tile('tools:flowchart').action, {});
    expect(shapes(els).map((s) => s.label)).toEqual(['Start', 'Decision', 'Step 1', 'Step 2']);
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

  it('builds the starter from the one first node a tile places', () => {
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

// The drop (Work Tracker 1978): what lands on the canvas is the card's starter, grown from the placed first node.
describe('structureStarter on the canvas', () => {
  const TAB: Tab = { id: 't', name: '', elements: [] };
  // The first node as a tap places it, moved to a drop point.
  const placedAt = (id: string, x: number, y: number) => {
    const [first] = placedPreviewElements(tile(id).action, {});
    return { ...first!, x, y } as ShapeElement;
  };
  // Each node's place relative to the first, and every label, in order.
  const shapeOf = (els: Element[]) => {
    const [first] = shapes(els);
    return shapes(els).map((s) => [s.label, s.x - first!.x, s.y - first!.y]);
  };

  it.each(STRUCTURED)(
    '%s drops the nodes, links, labels and layout its card shows, its first node where placed',
    (id) => {
      const { action } = tile(id);
      const placed = placedAt(id, 1200, -400);
      const dropped = structureStarter(action, placed, TAB, freshStarterIds)!;
      expect(dropped[0]).toMatchObject({ id: placed.id, x: 1200, y: -400 });
      expect(shapeOf(dropped)).toEqual(shapeOf(previewElements(action, {})));
      expect(arrows(dropped).map((a) => a.label ?? null)).toEqual(
        arrows(previewElements(action, {})).map((a) => a.label ?? null),
      );
      // Every link joins two of the dropped nodes.
      const ids = new Set(dropped.map((e) => e.id));
      for (const link of arrows(dropped))
        for (const end of joins(link)) expect(ids.has(end)).toBe(true);
    },
  );

  it('mints fresh ids each drop, so two starters on one tab never share one', () => {
    const { action } = tile('tools:mind-node');
    const a = structureStarter(action, placedAt('tools:mind-node', 0, 0), TAB, freshStarterIds)!;
    const b = structureStarter(action, placedAt('tools:mind-node', 0, 0), TAB, freshStarterIds)!;
    const grown = (els: Element[]) => els.slice(1).map((e) => e.id);
    expect(new Set([...grown(a), ...grown(b)]).size).toBe(grown(a).length * 2);
  });

  it('is a real map: its nodes are children of the root, so Tab and Tidy treat it as grown by hand', () => {
    const { action } = tile('tools:org-chart');
    const placed = placedAt('tools:org-chart', 0, 0);
    const dropped = structureStarter(action, placed, TAB, freshStarterIds)!;
    for (const node of shapes(dropped).slice(1)) expect(node.mindParentId).toBe(placed.id);
  });

  it('drops nothing extra for any other tile, or a first node that is not a structure', () => {
    for (const t of DIAGRAMS.filter((d) => !STRUCTURED.includes(d.id))) {
      const [first] = placedPreviewElements(t.action, {});
      if (first) expect(structureStarter(t.action, first, TAB, freshStarterIds), t.id).toBeNull();
    }
    const square = placedPreviewElements({ type: 'shape', kind: 'square' }, {})[0]!;
    expect(
      structureStarter({ type: 'shape', kind: 'mind-node' }, square, TAB, freshStarterIds),
    ).toBeNull();
    expect(
      structureStarter({ type: 'component', kind: 'flowchart' }, square, TAB, freshStarterIds),
    ).toBeNull();
    const arrow = {
      id: 'a',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 1, y: 1 },
    };
    expect(
      structureStarter(
        { type: 'shape', kind: 'mind-node' },
        arrow as Element,
        TAB,
        freshStarterIds,
      ),
    ).toBeNull();
  });
});
