// The scene's sky (docs/specs/008-canvas/sky-and-weather.md): a change of the tab's setting wakes a sleeping scene to
// draw it, and Reduce motion stops the rain on the next frame.
// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { eachFrameEnd } from './frame-end';
import { createLook } from './scene-look';
import { useSceneSky } from './useSceneSky';
import type { Real3DEngine } from './useReal3DEngine';

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove('reduce-motion');
  vi.unstubAllGlobals();
});

function sky() {
  const scene = new THREE.Scene();
  const renderer = { shadowMap: {}, domElement: { width: 800 } } as unknown as THREE.WebGLRenderer;
  const engine = {
    current: {
      scene,
      renderer,
      camera: new THREE.Camera(),
      look: createLook(scene, renderer),
    } as unknown as Real3DEngine,
  };
  const canvas = { current: document.createElement('canvas') };
  const board: [] = [];
  const walls: [] = [];
  const hook = renderHook(
    ({ weather }: { weather: 'rain' | 'snow' }) =>
      useSceneSky(engine, canvas, board, walls, {
        spaceId: 'space',
        weather,
        timeOfDay: 12,
        grassFloor: false,
        darkPaper: false,
      }),
    { initialProps: { weather: 'rain' as 'rain' | 'snow' } },
  );
  return { hook, showing: () => canvas.current.dataset.weather };
}

it('stops the rain on the next frame once Reduce motion is on, not at the next refresh', () => {
  const { hook, showing } = sky();
  expect(hook.result.current.current!.update(1000, { x: 0, y: 0 })).toBe(true);
  expect(showing()).toBe('rain');
  document.documentElement.classList.add('reduce-motion');
  expect(hook.result.current.current!.update(1016, { x: 0, y: 0 })).toBe(false);
  expect(showing()).toBe('clear');
});

it('wakes a sleeping scene to draw a new setting', () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('ResizeObserver', undefined);
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => frames.push(fn));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  const run = vi.fn(() => false);
  const loop = eachFrameEnd(run);
  const { hook } = sky();
  // It drew, and nothing in it moves: asleep.
  while (frames.length) frames.shift()!(0);
  run.mockClear();
  hook.rerender({ weather: 'snow' });
  while (frames.length) frames.shift()!(0);
  expect(run).toHaveBeenCalled();
  loop.stop();
});
