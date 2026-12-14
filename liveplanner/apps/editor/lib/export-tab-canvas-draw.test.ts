// @vitest-environment jsdom
// The PNG export's boxed element painter (docs/specs/020-import-export): a rich-text label keeps the element's opacity.

import { describe, expect, it } from 'vitest';
import {
  createShape,
  createSticky,
  createText,
  svgBoxed,
  type BoxedElement,
} from '@liveplanner/project';
import { drawBoxed } from './export-tab-canvas-draw';

function recordingContext() {
  const alphas: number[] = [];
  const ctx = new Proxy<Record<string, unknown>>(
    { globalAlpha: 1 },
    {
      get(target, key) {
        if (key === 'fillText') return () => alphas.push(target.globalAlpha as number);
        if (key === 'measureText') return (s: string) => ({ width: s.length * 7 });
        if (key in target) return target[key as string];
        return () => undefined;
      },
      set(target, key, value) {
        target[key as string] = value;
        return true;
      },
    },
  );
  return { ctx: ctx as unknown as CanvasRenderingContext2D, alphas };
}

describe('drawBoxed', () => {
  it('draws a rich-text label at the element’s opacity, times its layer’s', () => {
    const el = {
      ...createShape('square', 0, 0),
      label: 'Hi there',
      richText: [{ text: 'Hi', bold: true }, { text: ' there' }],
      opacity: 0.4,
    } as unknown as BoxedElement;
    const { ctx, alphas } = recordingContext();
    drawBoxed(ctx, el, undefined, 0.5);
    expect(alphas.length).toBeGreaterThan(0);
    for (const a of alphas) expect(a).toBeCloseTo(0.2, 6);
  });

  // docs/specs/020-import-export/export-fidelity.md "Borders are the element's own": the PNG drew every plain shape
  // with a 1.5px solid line at a 6px radius, whatever its border said.
  it('strokes a shape with its own border width, dash and corner radius, inset like the SVG', () => {
    const record = (el: BoxedElement) => {
      const seen = { lineWidth: 0, dash: [] as number[], radius: -1, moveTo: [] as number[] };
      const ctx = new Proxy<Record<string, unknown>>(
        {},
        {
          get(target, key) {
            if (key === 'stroke') return () => (seen.lineWidth = target.lineWidth as number);
            if (key === 'setLineDash')
              return (d: number[]) => {
                if (d.length) seen.dash = d;
              };
            if (key === 'arcTo')
              return (...a: number[]) => {
                if (seen.radius < 0) seen.radius = a[4]!;
              };
            if (key === 'moveTo')
              return (...a: number[]) => {
                if (!seen.moveTo.length) seen.moveTo = a;
              };
            if (key === 'measureText') return (s: string) => ({ width: s.length * 7 });
            if (key in target) return target[key as string];
            return () => undefined;
          },
          set(target, key, value) {
            target[key as string] = value;
            return true;
          },
        },
      ) as unknown as CanvasRenderingContext2D;
      drawBoxed(ctx, el, undefined, 1);
      return seen;
    };
    const square = {
      ...createShape('square', 0, 0),
      width: 200,
      height: 100,
      strokeWidth: 'thick',
      strokeStyle: 'dashed',
      borderRadius: 'lg',
    } as unknown as BoxedElement;
    const seen = record(square);
    // thick is 4px, inset by 2; lg is 24px, less the inset; dashed is 6 5.
    expect(seen.lineWidth).toBe(4);
    expect(seen.dash).toEqual([6, 5]);
    expect(seen.radius).toBe(22);
    expect(seen.moveTo[1]).toBe(2);
  });

  // docs/specs/009-elements/lane.md "A title wraps in its gutter" (Work Tracker 824): the PNG holds a lane title to
  // three whole-word lines in its gutter, as the SVG does.
  describe('a lane title across its gutter', () => {
    const texts = (el: BoxedElement) => {
      const drawn: string[] = [];
      const ctx = new Proxy<Record<string, unknown>>(
        {},
        {
          get(target, key) {
            if (key === 'fillText') return (s: string) => drawn.push(s);
            if (key === 'measureText') return (s: string) => ({ width: s.length * 7 });
            if (key in target) return target[key as string];
            return () => undefined;
          },
          set(target, key, value) {
            target[key as string] = value;
            return true;
          },
        },
      ) as unknown as CanvasRenderingContext2D;
      drawBoxed(ctx, el, undefined, 1);
      return drawn;
    };
    const long = 'Quarterly marketing programme review and sign off with every regional lead';
    const lane = (o: Record<string, unknown>) =>
      ({
        ...createShape('lane', 0, 0),
        width: 400,
        height: 200,
        textAlignX: 'left',
        label: long,
        ...o,
      }) as unknown as BoxedElement;

    it('wraps a plain title onto three whole-word lines, the last ending in an ellipsis', () => {
      const lines = texts(lane({}));
      expect(lines).toHaveLength(3);
      expect(lines[2]).toMatch(/…$/);
      for (const line of lines.slice(0, 2)) expect(long).toContain(line);
    });

    it('clamps a formatted title to three lines the same way', () => {
      const rich = lane({
        richText: [{ text: 'Quarterly', bold: true }, { text: long.slice('Quarterly'.length) }],
      });
      const drawn = texts(rich);
      expect(drawn[0]).toBe('Quarterly');
      expect(drawn.at(-1)).toMatch(/…$/);
    });
  });
  // docs/specs/020-import-export/export-fidelity.md "The rule": the PNG underlines and strikes a label as the canvas does.
  it('draws the label’s underline and strikethrough under and through its words', () => {
    const rects: { y: number; w: number }[] = [];
    const ctx = new Proxy<Record<string, unknown>>(
      {},
      {
        get(target, key) {
          if (key === 'fillRect') return (_x: number, y: number, w: number) => rects.push({ y, w });
          if (key === 'measureText') return (s: string) => ({ width: s.length * 7 });
          if (key in target) return target[key as string];
          return () => undefined;
        },
        set(target, key, value) {
          target[key as string] = value;
          return true;
        },
      },
    ) as unknown as CanvasRenderingContext2D;
    const plain = { ...createShape('square', 0, 0), label: 'Hi' } as unknown as BoxedElement;
    drawBoxed(ctx, plain);
    expect(rects).toEqual([]);
    drawBoxed(ctx, { ...plain, textUnderline: true, textStrikethrough: true });
    expect(rects.map((r) => r.w)).toEqual([14, 14]);
    // The underline sits below the strike line.
    expect(rects[0]!.y).toBeGreaterThan(rects[1]!.y);
    rects.length = 0;
    const rich = {
      ...plain,
      label: 'Hi there',
      richText: [{ text: 'Hi', bold: true }, { text: ' there' }],
      textUnderline: true,
    } as unknown as BoxedElement;
    drawBoxed(ctx, rich);
    expect(rects.map((r) => r.w)).toEqual([14, 42]);
    // A run set to not underlined stays plain; a run struck through alone is struck through (on top of the label's).
    rects.length = 0;
    drawBoxed(ctx, {
      ...rich,
      richText: [
        { text: 'Hi', underline: false },
        { text: ' there', strikethrough: true },
      ],
    } as unknown as BoxedElement);
    expect(rects.map((r) => r.w)).toEqual([42, 42]);
  });
  // docs/specs/020-import-export/export-fidelity.md "The rule": the PNG rounds a box's corners as the canvas and the
  // SVG export do.
  it('rounds a sticky and a mind node as the SVG export and the canvas do', () => {
    const corner = (el: BoxedElement) => {
      let png = -1;
      const ctx = new Proxy<Record<string, unknown>>(
        {},
        {
          get(target, key) {
            if (key === 'arcTo')
              return (...a: number[]) => {
                if (png < 0) png = a[4]!;
              };
            if (key === 'measureText') return (s: string) => ({ width: s.length * 7 });
            if (key in target) return target[key as string];
            return () => undefined;
          },
          set(target, key, value) {
            target[key as string] = value;
            return true;
          },
        },
      ) as unknown as CanvasRenderingContext2D;
      drawBoxed(ctx, el);
      return { png, svg: Number(/<rect[^>]* rx="([\d.]+)"/.exec(svgBoxed(el))?.[1]) };
    };
    // A sticky is die-cut paper: square corners.
    expect(corner({ ...createSticky(0, 0), width: 200, height: 100 })).toEqual({
      png: 0,
      svg: 0,
    });
    // A mind node's default corner is rounder than a box's (MIND_NODE_RADIUS_PX), inset by half its border.
    expect(corner({ ...createShape('mind-node', 0, 0), width: 200, height: 100 })).toEqual({
      png: 11,
      svg: 11,
    });
  });
  // docs/specs/020-import-export/export-fidelity.md "The rule": the PNG sets a box's one-line label in the canvas's
  // medium weight, as the SVG export does, and a sticky's writing at the regular one.
  it('paints a label at the weight the canvas sets it in', () => {
    const fontOf = (el: BoxedElement) => {
      let font = '';
      const ctx = new Proxy<Record<string, unknown>>(
        {},
        {
          get(target, key) {
            if (key === 'fillText') return () => (font = target.font as string);
            if (key === 'measureText') return (s: string) => ({ width: s.length * 7 });
            if (key in target) return target[key as string];
            return () => undefined;
          },
          set(target, key, value) {
            target[key as string] = value;
            return true;
          },
        },
      ) as unknown as CanvasRenderingContext2D;
      drawBoxed(ctx, el);
      return font.split(' ')[0];
    };
    expect(fontOf({ ...createSticky(0, 0), label: 'Note' })).toBe('400');
    expect(fontOf({ ...createText(0, 0), label: 'Box' })).toBe('500');
  });
});
