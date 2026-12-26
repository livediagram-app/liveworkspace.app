// @vitest-environment jsdom
// Gestures on the model viewport (docs/specs/032-model/model-pages.md "The viewport"): the scene over a stand-in
// renderer, its pointer events the canvas's own.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Vector3, type PerspectiveCamera } from 'three';
import type { Model, Part } from '@livedesign/model-engine';
import type { ModelBuilder } from '@livedesign/model-engine/build';
import { ModelScene } from './scene';
import { toScreen } from './scene-camera';
import type { SceneHost } from './scene-host';

vi.mock('three', async (original) => {
  const three = await original<typeof import('three')>();
  class WebGLRenderer {
    domElement: HTMLCanvasElement;
    shadowMap = {};
    capabilities = { getMaxAnisotropy: () => 1 };
    constructor(o: { canvas: HTMLCanvasElement }) {
      this.domElement = o.canvas;
    }
    setClearColor() {}
    setPixelRatio() {}
    setSize() {}
    render(scene: { updateMatrixWorld(): void }, camera: { updateMatrixWorld(): void }) {
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
    }
    dispose() {}
  }
  return { ...three, WebGLRenderer };
});

// A flat 20 mm square at a height, as a built unit: enough to be seen from above and pressed.
const unit = (id: string, x: number) => ({
  key: id,
  group: false,
  hole: false,
  mesh: {
    positions: new Float32Array([x - 10, -10, 5, x + 10, -10, 5, x + 10, 10, 5, x - 10, 10, 5]),
    normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    triPart: new Uint32Array([0, 0]),
    parts: [id],
  },
});
const part = (id: string, x: number, more: Partial<Part> = {}): Part => ({
  id,
  shape: 'box',
  size: [20, 20, 5],
  at: [x, 0, 0],
  colour: '#3b82f6',
  ...more,
});

let host: { [K in keyof SceneHost]: ReturnType<typeof vi.fn> };
let input: HTMLDivElement;

function sceneOf(parts: Part[], selected: string[]) {
  const scene = new ModelScene(
    document.createElement('canvas'),
    input,
    host as unknown as SceneHost,
  );
  scene.setSize(800, 600, 1);
  const units = parts.map((p) => unit(p.id, p.at[0]));
  scene.setModel({ parts } as Model, { build: () => ({ units }) } as unknown as ModelBuilder);
  scene.view('top', false);
  scene.setSelection(selected);
  scene.snapshot();
  return scene;
}

// Where a point of the model is seen, window px.
function seenAt(scene: ModelScene, x: number, y = 0): [number, number] {
  const { camera } = scene as unknown as { camera: PerspectiveCamera };
  return toScreen(new Vector3(x, y, 5), camera, 800, 600)!;
}

const send = (type: string, x: number, y: number, pointerId = 1) =>
  input.dispatchEvent(
    Object.assign(new MouseEvent(type, { clientX: x, clientY: y, button: 0, buttons: 1 }), {
      pointerId,
      pointerType: 'touch',
    }),
  );

const meshX = (scene: ModelScene, id: string): number =>
  (scene as unknown as { units: Map<string, { mesh: { position: { x: number } } }> }).units.get(id)!
    .mesh.position.x;

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('');
  input = document.createElement('div');
  Object.assign(input, { setPointerCapture: () => {}, releasePointerCapture: () => {} });
  input.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
  document.body.append(input);
  host = {
    canEdit: vi.fn(() => true),
    snap: vi.fn(() => 1),
    pick: vi.fn(),
    moved: vi.fn(),
    turned: vi.fn(),
    sized: vi.fn(),
  } as unknown as typeof host;
});

describe('a gesture on the model viewport', () => {
  it('puts a handle drag back when the browser cancels it, and the next press starts afresh', () => {
    const scene = sceneOf([part('a', 0)], ['a']);
    const gizmo = (scene as unknown as { gizmo: { dragging: boolean; axis: string | null } }).gizmo;
    // The free ball in the middle of the part.
    const [x, y] = seenAt(scene, 0);
    send('pointerdown', x, y);
    expect(gizmo.dragging).toBe(true);
    send('pointermove', x + 60, y);
    send('pointercancel', x + 60, y);
    expect(gizmo.dragging).toBe(false);
    send('pointerdown', 20, 20);
    send('pointerup', 20, 20);
    expect(host.moved).not.toHaveBeenCalled();
    scene.dispose();
  });

  it('keeps a part’s drag under the finger that took it when another lands', () => {
    const scene = sceneOf([part('a', 60)], []);
    host.pick.mockImplementation((ids: string[] | null) => scene.setSelection(ids ?? []));
    const [x, y] = seenAt(scene, 60);
    send('pointerdown', x, y);
    send('pointermove', x + 60, y);
    expect(meshX(scene, 'a')).toBeGreaterThan(0);
    send('pointerdown', 20, 20, 2);
    send('pointerup', 20, 20, 2);
    send('pointerup', x + 60, y);
    expect(host.pick.mock.calls).toEqual([[['a'], false]]);
    expect(host.moved).toHaveBeenCalledTimes(1);
    scene.dispose();
  });

  it('leaves a locked part of the selection where it is while the rest is dragged', () => {
    const scene = sceneOf([part('a', 60), part('b', -60, { locked: true })], ['a', 'b']);
    const [x, y] = seenAt(scene, 60);
    send('pointerdown', x, y);
    send('pointermove', x + 60, y);
    expect(meshX(scene, 'a')).toBeGreaterThan(0);
    expect(meshX(scene, 'b')).toBe(0);
    scene.dispose();
  });
});
