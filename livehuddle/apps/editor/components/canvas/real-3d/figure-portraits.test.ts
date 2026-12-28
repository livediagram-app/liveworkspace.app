// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PORTRAIT_FAILED, portraitKey, type PortraitRequest } from '@/lib/real-3d/figure-portrait';

// docs/specs/008-canvas/3d-engine.md "Palette portraits": a picture asked for as the WebGL context is lost.
const gl = vi.hoisted(() => ({
  lost: false,
  refused: false,
  throws: false,
  made: 0,
  loseLast: () => {},
}));

vi.mock('three', async (original) => {
  const three = await original<typeof import('three')>();
  class WebGLRenderer {
    domElement = document.createElement('canvas');
    shadowMap = {};
    lost = false;
    constructor() {
      if (gl.refused) throw new Error('no context');
      gl.made += 1;
      gl.loseLast = () => {
        this.lost = true;
      };
    }
    getContext = () => ({ isContextLost: () => this.lost });
    render = () => {
      this.lost = gl.lost;
      if (gl.throws) throw new Error('lost');
    };
    compile = vi.fn();
    clear = vi.fn();
    dispose = vi.fn();
    forceContextLoss = vi.fn();
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    setClearColor = vi.fn();
    setScissorTest = vi.fn();
    setViewport = vi.fn();
    setScissor = vi.fn();
  }
  return { ...three, WebGLRenderer };
});
vi.mock('./scene-look', () => ({
  createLook: () => ({ sun: {}, catcher: {}, dispose: () => {} }),
}));
vi.mock('./status-props', () => ({ wearStatus: () => null }));
vi.mock('./figure-gestures', () => ({ gesturesOf: () => ({}), poseGestures: () => {} }));
vi.mock('./game-figure', async () => {
  const { Object3D } = await import('three');
  return {
    gamePack: () => ({}),
    loadGamePack: async () => {},
    GameFigure: class {
      object = new Object3D();
      update = () => {};
      dispose = () => {};
    },
  };
});

const req = (shirt: string): PortraitRequest => ({
  look: { gender: 'male', clothing: 'tee', hair: 'short', hairColour: 'brown', shirt },
  crop: 'full',
  move: null,
  width: 40,
  height: 60,
});

let requestPortrait: (r: PortraitRequest) => void;
beforeEach(async () => {
  vi.useFakeTimers();
  Object.assign(gl, { lost: false, refused: false, throws: false, made: 0 });
  vi.stubGlobal('createImageBitmap', async () => ({ close: () => {} }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(new Blob()));
  URL.createObjectURL = () => 'blob:picture';
  URL.revokeObjectURL = () => {};
  vi.resetModules();
  ({ requestPortrait } = await import('./figure-portraits'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('draws what was asked for with a new renderer, never keeping the blank or the sprite', async () => {
  const { portraitUrl: stored } = await import('@/lib/real-3d/figure-portrait');
  const key = portraitKey(req('#0ea5e9'), 1);
  gl.lost = true;
  requestPortrait(req('#0ea5e9'));
  await vi.advanceTimersByTimeAsync(100);
  expect(stored(key)).toBeUndefined();
  gl.lost = false;
  await vi.advanceTimersByTimeAsync(2000);
  expect(stored(key)).toBe('blob:picture');
  expect(gl.made).toBe(2);
});

it('draws again what threw, or was copied, as the context went', async () => {
  const { portraitUrl: stored } = await import('@/lib/real-3d/figure-portrait');
  Object.assign(gl, { lost: true, throws: true });
  requestPortrait(req('#0ea5e9'));
  await vi.advanceTimersByTimeAsync(100);
  Object.assign(gl, { lost: false, throws: false });
  await vi.advanceTimersByTimeAsync(2000);
  expect(stored(portraitKey(req('#0ea5e9'), 1))).toBe('blob:picture');

  // Lost between the render and its copy: the copy is blank.
  gl.loseLast();
  const copies: string[] = [];
  vi.stubGlobal('createImageBitmap', async () => {
    if (copies.push('copy') === 1) gl.loseLast();
    return { close: () => {} };
  });
  requestPortrait(req('#ef4444'));
  await vi.advanceTimersByTimeAsync(3000);
  expect(copies).toHaveLength(2);
  expect(stored(portraitKey(req('#ef4444'), 1))).toBe('blob:picture');
});

it('falls back after a few tries, and forgets that once a picture is drawn again', async () => {
  const { portraitUrl: stored } = await import('@/lib/real-3d/figure-portrait');
  const first = portraitKey(req('#0ea5e9'), 1);
  gl.lost = true;
  requestPortrait(req('#0ea5e9'));
  await vi.advanceTimersByTimeAsync(100);
  gl.refused = true;
  await vi.advanceTimersByTimeAsync(20_000);
  expect(stored(first)).toBe(PORTRAIT_FAILED);
  Object.assign(gl, { lost: false, refused: false });
  requestPortrait(req('#ef4444'));
  await vi.advanceTimersByTimeAsync(100);
  expect(stored(portraitKey(req('#ef4444'), 1))).toBe('blob:picture');
  expect(stored(first)).toBeUndefined();
});

it('falls back at once in a browser with no WebGL', async () => {
  const { portraitUrl: stored } = await import('@/lib/real-3d/figure-portrait');
  gl.refused = true;
  requestPortrait(req('#0ea5e9'));
  await vi.advanceTimersByTimeAsync(100);
  expect(stored(portraitKey(req('#0ea5e9'), 1))).toBe(PORTRAIT_FAILED);
});
