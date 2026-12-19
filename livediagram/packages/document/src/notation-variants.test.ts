import { describe, expect, it } from 'vitest';
import { createArrow, createShape } from './factories';
import { CONNECTOR_FLOWS, CONNECTOR_LOOKS, CONNECTOR_NAMES } from './connector-looks';
import { applyNotationVariant, NOTATION_VARIANTS } from './notation-variants';
import { applyShapeVariant } from './shape-variants';
import { renderElementsToSvg } from './svg-render';
import { isValidElement } from './validate';
import type { Element, Tab } from './index';
import { ARROWHEAD_SHAPES } from '@liveworkspace/element-model/arrow-style';

// docs/specs/010-palette/palette-top-level-categories.md "The Shapes gallery's groups" (Work Tracker 1965): the UML and
// ER tiles place kinds the model already has, set up as the notation draws them, and the connectors arm arrows in
// heads the canvas already draws, so each validates and exports as any element does.

const tabOf = (elements: Element[]): Tab => ({ id: 't', name: 'Tab', elements });

describe('the notation variants', () => {
  it('place each variant on its own kind, with its fields, and nothing on another kind', () => {
    for (const [variant, { kind, fields }] of Object.entries(NOTATION_VARIANTS)) {
      const placed = applyShapeVariant(createShape(kind, 0, 0), variant);
      expect(placed.shape, variant).toBe(kind);
      expect(placed, variant).toMatchObject(fields);
      expect(isValidElement(placed), variant).toBe(true);
      const other = createShape(kind === 'square' ? 'circle' : 'square', 0, 0);
      expect(applyNotationVariant(other, variant), variant).toBeNull();
    }
    expect(applyNotationVariant(createShape('square', 0, 0), undefined)).toBeNull();
    expect(applyNotationVariant(createShape('square', 0, 0), 'toString')).toBeNull();
    expect(applyNotationVariant(createShape('square', 0, 0), 'bpmn-task')).toBeNull();
  });

  it('draws the UML dots and bar as the imports do, and frees the ellipses to stretch', () => {
    const v = NOTATION_VARIANTS;
    expect(v['uml-initial']!.fields).toMatchObject({ width: 28, height: 28, colorPreset: 'solid' });
    expect(v['uml-final']!.kind).toBe('final-state');
    expect(v['uml-fork']!.fields).toMatchObject({ height: 8, colorPreset: 'solid' });
    for (const id of ['uml-use-case', 'erd-attribute', 'erd-relationship'])
      expect(v[id]!.fields.aspectLocked, id).toBe(false);
    expect(v['uml-class']!.fields.entityFields!.some((f) => f.name.endsWith('()'))).toBe(true);
  });

  it('exports every variant to SVG', () => {
    const elements = Object.entries(NOTATION_VARIANTS).map(([variant, { kind }], i) => ({
      ...applyShapeVariant(createShape(kind, i * 200, 0), variant),
      id: `n${i}`,
    }));
    const svg = renderElementsToSvg(tabOf(elements));
    expect(svg.startsWith('<svg')).toBe(true);
    // The class's title and an operation row reach the picture.
    expect(svg).toContain('Order');
    expect(svg).toContain('total()');
    expect(svg).toContain('Use case');
  });
});

describe('the connector looks', () => {
  it('use only heads the canvas draws, and name each connector for the mode banner', () => {
    expect(CONNECTOR_FLOWS).toEqual(expect.arrayContaining(['message', 'association']));
    expect(CONNECTOR_FLOWS).toHaveLength(12);
    for (const flow of CONNECTOR_FLOWS) {
      const look = CONNECTOR_LOOKS[flow];
      for (const head of [look.arrowheadShape, look.arrowheadStartShape])
        if (head) expect(ARROWHEAD_SHAPES, flow).toContain(head);
      expect(CONNECTOR_NAMES[flow], flow).toMatch(/^an? /);
    }
  });

  it('put the diamond at the whole and the cardinality at both ends', () => {
    expect(CONNECTOR_LOOKS['uml-composition']).toMatchObject({
      arrowEnds: 'from',
      arrowheadStartShape: 'diamond',
    });
    expect(CONNECTOR_LOOKS['uml-inheritance']).toMatchObject({ arrowheadShape: 'triangle-hollow' });
    expect(CONNECTOR_LOOKS['er-one-to-many']).toMatchObject({
      arrowEnds: 'both',
      arrowheadStartShape: 'one',
      arrowheadShape: 'many',
    });
  });

  it('validate and export as arrows', () => {
    const arrows = CONNECTOR_FLOWS.map((flow, i) => ({
      ...createArrow(0, i * 40, 200, i * 40),
      ...CONNECTOR_LOOKS[flow],
      id: `a${i}`,
    }));
    for (const a of arrows) expect(isValidElement(a), a.id).toBe(true);
    // Each draws its line and its heads; the dashed ones dash. A plain arrow is the baseline.
    const plain = renderElementsToSvg(tabOf([{ ...createArrow(0, 0, 200, 0), id: 'p' }]));
    for (const a of arrows) {
      const svg = renderElementsToSvg(tabOf([a]));
      expect(svg.startsWith('<svg'), a.id).toBe(true);
      if (a.arrowEnds !== 'none') expect(svg, a.id).not.toBe(plain);
      if (a.strokeStyle === 'dashed') expect(svg, a.id).toContain('stroke-dasharray');
    }
  });
});
