import { describe, expect, it } from 'vitest';
import { createShape, createSticky, createTable, PADDING_PX, type BoxedElement } from './index';
import { drawsStandardLabel, labelRoom, selfLabelled } from './svg-render-describe';
import {
  estimatedLabelMeasure,
  LABEL_ESTIMATE_CHAR_EM,
  labelMaxWidth,
  labelMeasure,
} from '@liveworkspace/element-model/svg-render-primitives';
import { pageBodyTop } from '@liveworkspace/element-model/svg-render-page';
import { describeBoxedExport } from './svg-render-describe';
import { svgBoxed } from './svg-render-boxed';
import { canvasBorderPx, isSvgRenderedShape } from './canvas-border';
import { defaultPadding } from './colors';
import { labelBodyInset } from '@liveworkspace/element-model/label-body';

// The headless label measure and the label's room (docs/specs/024-agents/blueprints/diagram-lint.md LN4, LN5):
// what the lint and every headless render wrap with.

describe('estimatedLabelMeasure', () => {
  it('measures a share of the font size a character', () => {
    expect(estimatedLabelMeasure(20)('abcd')).toBe(4 * 20 * LABEL_ESTIMATE_CHAR_EM);
  });

  it('is what labelMeasure falls back to without a canvas', () => {
    expect(labelMeasure(16, false, false)('Orders service')).toBe(
      estimatedLabelMeasure(16)('Orders service'),
    );
  });
});

describe('drawsStandardLabel', () => {
  const shape = (kind: Parameters<typeof createShape>[0]) =>
    createShape(kind, 0, 0) as BoxedElement;

  it('is true for ordinary shapes and stickies', () => {
    expect(drawsStandardLabel(shape('square'))).toBe(true);
    expect(drawsStandardLabel(createSticky(0, 0))).toBe(true);
  });

  it('is false for elements that draw their own text', () => {
    expect(drawsStandardLabel(createTable(0, 0))).toBe(false);
    expect(drawsStandardLabel(shape('code-block'))).toBe(false);
    expect(drawsStandardLabel(shape('legend'))).toBe(false);
    expect(drawsStandardLabel(shape('checklist'))).toBe(false);
    expect(drawsStandardLabel(shape('pie-chart'))).toBe(false);
    expect(selfLabelled(shape('pie-chart'))).toBe(true);
    expect(selfLabelled(shape('legend'))).toBe(false);
    expect(selfLabelled(createSticky(0, 0))).toBe(false);
  });

  it('is false for a stroke or a path', () => {
    const stroke = { id: 's', type: 'freehand', x: 0, y: 0, width: 10, height: 10, points: [] };
    const path = { id: 'p', type: 'path', x: 0, y: 0, width: 10, height: 10, nodes: [] };
    expect(drawsStandardLabel(stroke as unknown as BoxedElement)).toBe(false);
    expect(drawsStandardLabel(path as unknown as BoxedElement)).toBe(false);
  });
});

describe('labelRoom', () => {
  it('is the box inside its padding', () => {
    const el = {
      ...createShape('square', 10, 20),
      width: 200,
      height: 100,
      padding: 'md',
    } as BoxedElement;
    expect(labelRoom(el)).toEqual({
      width: labelMaxWidth(el, PADDING_PX.md),
      height: 100 - 2 * PADDING_PX.md,
    });
  });

  // docs/specs/008-canvas/canvas-and-palette.md "Shape primitives": on the body, under the lid.
  it("keeps a cylinder's room to its body, under the lid and over the base", () => {
    const cyl = { ...createShape('cylinder', 0, 0), width: 100, height: 200 } as BoxedElement;
    const pad = PADDING_PX[cyl.padding ?? defaultPadding(cyl)];
    const body = labelBodyInset(cyl);
    expect(labelRoom(cyl).height).toBeCloseTo(200 - body.top - body.bottom - 2 * pad, 9);
  });

  it("starts a page's room under its masthead", () => {
    const page = { ...createShape('page', 0, 0), width: 300, height: 400 } as BoxedElement;
    const pad = PADDING_PX[page.padding ?? 'lg'];
    expect(labelRoom(page).height).toBe(400 - pad - (pageBodyTop(page as never, pad) + pad));
  });
});

describe('describeBoxedExport label on a cylinder', () => {
  const cyl = {
    ...createShape('cylinder', 10, 20),
    width: 100,
    height: 200,
    label: 'Orders',
  } as BoxedElement;
  const body = labelBodyInset(cyl);
  const pad = PADDING_PX[cyl.padding ?? defaultPadding(cyl)];

  it('centres the label on the body, not the box', () => {
    const { label } = describeBoxedExport({ ...cyl, textAlignY: 'middle' });
    expect(label!.y).toBeCloseTo(20 + (body.top + 200 - body.bottom) / 2, 9);
  });

  it('tops the label under the lid and bottoms it over the base', () => {
    const top = describeBoxedExport({ ...cyl, textAlignY: 'top' }).label!;
    const bottom = describeBoxedExport({ ...cyl, textAlignY: 'bottom' }).label!;
    expect(top.y).toBeCloseTo(20 + body.top + pad + top.size / 2, 9);
    expect(bottom.y).toBeCloseTo(20 + 200 - body.bottom - pad - bottom.size / 2, 9);
  });
});

// docs/specs/020-import-export/export-fidelity.md "A label wraps in the room the canvas gives it": the Flowchart
// template's process box (184 x 72, Medium border) wrapped "Back-order item" on the canvas but not in a PNG.
describe('describeBoxedExport label inside the CSS border', () => {
  const box = {
    ...createShape('square', 10, 20),
    width: 184,
    height: 72,
    padding: 'md',
    label: 'Back-order item',
  } as BoxedElement;

  it('wraps in the width less the padding and the border each side', () => {
    expect(describeBoxedExport(box).label!.maxWidth).toBe(184 - 2 * (PADDING_PX.md + 2));
    expect(describeBoxedExport(box, { tabFinish: 'sketch' }).label!.maxWidth).toBe(
      184 - 2 * PADDING_PX.md,
    );
  });

  it('sets a side or an end label in from the border', () => {
    const left = describeBoxedExport({ ...box, textAlignX: 'left', textAlignY: 'top' }).label!;
    const right = describeBoxedExport({ ...box, textAlignX: 'right', textAlignY: 'bottom' }).label!;
    expect(left.x).toBe(10 + PADDING_PX.md + 2);
    expect(left.y).toBe(20 + 2 + PADDING_PX.md + left.size / 2);
    expect(right.x).toBe(10 + 184 - PADDING_PX.md - 2);
    expect(right.y).toBe(20 + 72 - 2 - PADDING_PX.md - right.size / 2);
  });
});

// The CSS border the canvas draws, which the export takes out of a label's room.
describe('canvasBorderPx', () => {
  const sq = { ...createShape('square', 0, 0), width: 200, height: 100 } as BoxedElement;
  it('is the stroke preset in the finish on a CSS box', () => {
    expect(canvasBorderPx(sq, 'flexible')).toBe(2);
    expect(canvasBorderPx({ ...sq, strokeWidth: 'thick' } as BoxedElement, 'flexible')).toBe(4);
    // Professional thins an unset border to 1px; Sketch and Marker draw the outline by hand.
    expect(canvasBorderPx(sq, 'professional')).toBe(1);
    expect(canvasBorderPx(sq, 'sketch')).toBe(0);
    expect(canvasBorderPx(sq, 'marker')).toBe(0);
  });

  it('is nothing where an SVG draws the outline', () => {
    expect(canvasBorderPx({ ...sq, strokeStyle: 'dash-dot' } as BoxedElement, 'flexible')).toBe(0);
    expect(canvasBorderPx({ ...sq, strokeStyle: 'dashed' } as BoxedElement, 'flexible')).toBe(2);
    expect(canvasBorderPx(createShape('diamond', 0, 0) as BoxedElement, 'flexible')).toBe(0);
    expect(canvasBorderPx(createShape('pie-chart', 0, 0) as BoxedElement, 'flexible')).toBe(0);
    expect(canvasBorderPx(createTable(0, 0), 'flexible')).toBe(0);
  });

  it('is 1px on a sticky given a border colour, else none', () => {
    const sticky = createSticky(0, 0);
    expect(canvasBorderPx(sticky, 'flexible')).toBe(0);
    expect(canvasBorderPx({ ...sticky, strokeColor: '#000' }, 'marker')).toBe(1);
    expect(canvasBorderPx({ ...sticky, strokeColor: '#000' }, 'sketch')).toBe(0);
  });

  it('takes an unknown kind as a plain box', () => {
    expect(isSvgRenderedShape('rectangle' as never)).toBe(false);
    expect(isSvgRenderedShape('square')).toBe(false);
    expect(isSvgRenderedShape('diamond')).toBe(true);
  });
});

// export-fidelity.md: a box's one-line label is the canvas's medium weight, a sticky's writing the regular one.
describe('describeBoxedExport label weight', () => {
  it('sets a box label in the medium weight and leaves a sticky regular', () => {
    const box = { ...createShape('square', 0, 0), label: 'Charge card' } as BoxedElement;
    expect(describeBoxedExport(box).label!.weight).toBe(500);
    const sticky = { ...createSticky(0, 0), label: 'A note' } as BoxedElement;
    expect(describeBoxedExport(sticky).label!.weight).toBeUndefined();
  });

  it('paints the medium weight in the SVG unless the label is bold', () => {
    const box = { ...createShape('square', 0, 0), label: 'Charge card' } as BoxedElement;
    expect(svgBoxed(box)).toContain('font-weight="500"');
    expect(svgBoxed({ ...box, textBold: true })).toContain('font-weight="600"');
  });
});
