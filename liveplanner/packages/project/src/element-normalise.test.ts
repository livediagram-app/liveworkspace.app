import { describe, expect, it } from 'vitest';
import { isValidElement } from './index';
import { mergeElementUpdate, normaliseElement, normaliseElements } from './element-normalise';

// docs/specs/015-api/mcp-server.md §4.7a: the content-carrying kinds are made safe before validation.

const box = { x: 0, y: 0, width: 200, height: 100 };

describe('content kinds', () => {
  it('pads a ragged table', () => {
    const [t] = normaliseElements([
      { id: 't', type: 'table', ...box, cells: [['a', 'b', 'c'], ['d'], [1, 2]] },
    ]) as { cells: string[][] }[];
    expect(t!.cells).toEqual([
      ['a', 'b', 'c'],
      ['d', '', ''],
      ['1', '2', ''],
    ]);
  });

  it('coerces chart data and fits each series to the categories', () => {
    const [pie, line] = normaliseElements([
      {
        id: 'p',
        type: 'shape',
        shape: 'pie-chart',
        ...box,
        pieSlices: [{ label: 'A', value: '3' }, { label: 2, value: -1 }, 'junk'],
      },
      {
        id: 'l',
        type: 'shape',
        shape: 'line-chart',
        ...box,
        lineCategories: ['Q1', 'Q2', 'Q3'],
        lineSeries: [
          { name: 'Rev', values: [1, 'x'] },
          { name: 'Cost', values: [1, 2, 3, 4] },
        ],
      },
    ]);
    expect(pie).toMatchObject({
      pieSlices: [
        { label: 'A', value: 3 },
        { label: '2', value: 0 },
      ],
    });
    expect(line).toMatchObject({
      lineSeries: [
        { name: 'Rev', values: [1, 0, 0] },
        { name: 'Cost', values: [1, 2, 3] },
      ],
    });
  });

  it('keeps a column chart value below zero and floors a pie at zero (pie-chart.md "Below zero")', () => {
    const chart = (shape: string) => ({
      id: shape,
      type: 'shape',
      shape,
      ...box,
      pieSlices: [
        { label: 'Q1', value: -20 },
        { label: 'Q2', value: 'x' },
      ],
    });
    const [bar, pie] = normaliseElements([chart('bar-chart'), chart('pie-chart')]);
    expect(bar).toMatchObject({
      pieSlices: [
        { label: 'Q1', value: -20 },
        { label: 'Q2', value: 0 },
      ],
    });
    expect(pie).toMatchObject({
      pieSlices: [
        { label: 'Q1', value: 0 },
        { label: 'Q2', value: 0 },
      ],
    });
  });

  it('reads a label that is no text and no number as empty, never as [object Object]', () => {
    const [pie] = normaliseElements([
      {
        id: 'p',
        type: 'shape',
        shape: 'pie-chart',
        ...box,
        pieSlices: [
          { label: { text: 'A' }, value: 1 },
          { label: ['B'], value: 2 },
          { label: true, value: 3 },
        ],
      },
    ]);
    expect(pie).toMatchObject({
      pieSlices: [
        { label: '', value: 1 },
        { label: '', value: 2 },
        { label: 'true', value: 3 },
      ],
    });
  });

  it('gives a coloured sticky the borderless palette look', () => {
    expect(
      normaliseElement({ id: 's', type: 'sticky', ...box, fillColor: '#bae6fd' }),
    ).toMatchObject({
      strokeColor: 'transparent',
    });
    expect(normaliseElement({ id: 's', type: 'sticky', ...box })).not.toHaveProperty('strokeColor');
  });

  it("gives an element without a text size the editor's size for its kind", () => {
    const [shape, text, sticky, sized] = normaliseElements([
      { id: 'a', type: 'shape', shape: 'square', ...box },
      { id: 'b', type: 'text', ...box },
      { id: 'c', type: 'sticky', ...box },
      { id: 'd', type: 'shape', shape: 'square', ...box, textSize: 'scale' },
    ]);
    expect(shape).toMatchObject({ textSize: 'md' });
    expect(text).toMatchObject({ textSize: 'sm' });
    expect(sticky).toMatchObject({ textSize: 'md' });
    expect(sized).toMatchObject({ textSize: 'scale' });
  });

  it('leaves anything that is not an element list for validation to reject', () => {
    expect(normaliseElements('nope')).toBe('nope');
    expect(normaliseElements([null, 3])).toEqual([null, 3]);
  });
});

describe('freehand strokes (docs/specs/006-project/stroke-points.md)', () => {
  it('leaves a packed stroke exactly as it was read', () => {
    const packed = { id: 'f', type: 'freehand', ...box, closed: false, packedPoints: 'AQAAAAAA' };
    expect(normaliseElement(packed)).toEqual(packed);
  });
});

describe('mergeElementUpdate', () => {
  const packed = { id: 'f', type: 'freehand', ...box, closed: false, packedPoints: 'AQAAAAAA' };

  it('lays the model\u2019s fields over the element\u2019s', () => {
    expect(mergeElementUpdate(packed, { x: 40 })).toEqual({ ...packed, x: 40 });
    expect(mergeElementUpdate(undefined, { id: 'n' })).toEqual({ id: 'n' });
    expect(mergeElementUpdate(packed, undefined)).toEqual(packed);
  });
});

describe('settling an agent’s chips', () => {
  it('writes an agent’s numbered step’s label as text, settled and valid', () => {
    const step = {
      id: 's',
      type: 'shape',
      shape: 'step',
      x: 0,
      y: 0,
      width: 28,
      height: 28,
      label: 5,
    };
    const [out] = normaliseElements([step]) as Record<string, unknown>[];
    expect(out!.label).toBe('5');
    expect(isValidElement(out as never)).toBe(true);
  });

  it('leaves a label it cannot read for validation to refuse, rather than throwing', () => {
    const step = {
      id: 's',
      type: 'shape',
      shape: 'step',
      x: 0,
      y: 0,
      width: 28,
      height: 28,
      label: { n: 5 },
    };
    let out: unknown;
    expect(() => (out = normaliseElements([step]))).not.toThrow();
    expect(isValidElement((out as unknown[])[0] as never)).toBe(false);
  });
});
