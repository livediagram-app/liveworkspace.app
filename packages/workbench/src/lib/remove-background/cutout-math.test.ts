import { describe, expect, it } from 'vitest';
import {
  CUTOUT_MAX_EDGE,
  MODEL_SIZE,
  applyAlpha,
  cutoutSize,
  maskFromOutput,
  modelInput,
  nextCutoutSize,
  scaleAlpha,
  subjectShare,
} from './cutout-math';

// liveworkspace/docs/specs/011-workbench/remove-background.md "How the cut-out is made" and the blueprint's constants.

describe('modelInput', () => {
  it('lays out planar RGB at v / 255 - 0.5', () => {
    const plane = MODEL_SIZE * MODEL_SIZE;
    const rgba = new Uint8ClampedArray(plane * 4);
    rgba.set([255, 0, 51, 255], 0);
    const input = modelInput(rgba);
    expect(input.length).toBe(plane * 3);
    expect(input[0]).toBeCloseTo(0.5);
    expect(input[plane]).toBeCloseTo(-0.5);
    expect(input[2 * plane]).toBeCloseTo(-0.3);
  });

  it('refuses pixels of any other size', () => {
    expect(() => modelInput(new Uint8ClampedArray(16))).toThrow();
  });
});

describe('maskFromOutput', () => {
  it('scales by the lowest and highest values', () => {
    expect([...maskFromOutput([2, 4, 6])]).toEqual([0, 0.5, 1]);
  });

  it('is all zero for a flat output', () => {
    expect([...maskFromOutput([3, 3])]).toEqual([0, 0]);
  });
});

describe('scaleAlpha', () => {
  it('scales a mask up bilinearly to 0..255', () => {
    const alpha = scaleAlpha(new Float32Array([0, 1]), 2, 1, 4, 1);
    expect([...alpha]).toEqual([0, 64, 191, 255]);
  });

  it('keeps the same size as is', () => {
    expect([...scaleAlpha(new Float32Array([0.5, 1]), 2, 1, 2, 1)]).toEqual([128, 255]);
  });
});

describe('applyAlpha and subjectShare', () => {
  it("multiplies each pixel's own alpha", () => {
    const rgba = new Uint8ClampedArray([9, 9, 9, 255, 9, 9, 9, 128]);
    applyAlpha(rgba, new Uint8ClampedArray([255, 128]));
    expect(rgba[3]).toBe(255);
    expect(rgba[7]).toBe(64);
  });

  it('is the mean alpha, and nothing for nothing', () => {
    expect(subjectShare(new Uint8ClampedArray([0, 255]))).toBeCloseTo(0.5);
    expect(subjectShare(new Uint8ClampedArray(0))).toBe(0);
  });
});

describe('cutout sizes', () => {
  it("keeps a small picture's size and fits a large one under the edge, proportions kept", () => {
    expect(cutoutSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(cutoutSize(6000, 4000)).toEqual({ width: CUTOUT_MAX_EDGE, height: 1707 });
  });

  it('steps down by three quarters and stops at one pixel', () => {
    expect(nextCutoutSize({ width: 2560, height: 1707 })).toEqual({ width: 1920, height: 1280 });
    expect(nextCutoutSize({ width: 1, height: 1 })).toBeNull();
    expect(nextCutoutSize({ width: 1, height: 2 })).toEqual({ width: 1, height: 1 });
    expect(nextCutoutSize({ width: 2, height: 2 })).toEqual({ width: 1, height: 1 });
  });
});
