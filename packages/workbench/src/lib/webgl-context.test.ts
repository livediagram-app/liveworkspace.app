// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onWebGlRestored, releaseWebGl } from './webgl-context';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const rendererOn = (domElement: HTMLCanvasElement) => ({
  domElement,
  dispose: vi.fn(),
  forceContextLoss: vi.fn(),
});

describe('releaseWebGl', () => {
  it('gives the context back once its canvas has left the page', () => {
    const r = rendererOn(document.createElement('canvas'));
    releaseWebGl(r);
    expect(r.dispose).toHaveBeenCalledOnce();
    vi.runAllTimers();
    expect(r.forceContextLoss).toHaveBeenCalledOnce();
  });

  it('keeps the context of a canvas still on the page, which a new renderer draws into', () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const r = rendererOn(canvas);
    releaseWebGl(r);
    vi.runAllTimers();
    canvas.remove();
    expect(r.dispose).toHaveBeenCalledOnce();
    expect(r.forceContextLoss).not.toHaveBeenCalled();
  });
});

it('draws again when a lost context is back, until told to stop', () => {
  const canvas = document.createElement('canvas');
  const draw = vi.fn();
  const off = onWebGlRestored(canvas, draw);
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  off();
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  expect(draw).toHaveBeenCalledOnce();
});
