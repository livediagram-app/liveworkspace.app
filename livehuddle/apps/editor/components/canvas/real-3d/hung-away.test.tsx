// What goes with a wall that is cut down (docs/specs/008-canvas/3d-view.md "Walls in front of you are cut away"): the
// pieces hung on it and everything drawn for them apart from the pieces' geometry (a Clock's moved hands, a Room Sign's
// lit lamp, a press on where they were), and what follows a piece through a drag; and a roof lifted off stays off, faded
// and shaded as it stood, while its room is rebuilt.
// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createShape, type Element } from '@livehuddle/document';
import { setReal3DPicker, real3DPickAt } from '@/lib/real-3d/real-3d-pick';
import { piecesMesh } from '@/lib/real-3d/scene-pieces';
import { spaceRoofs } from '@/lib/space-3d/space-3d-roofs';
import { setMeetingLive, type SignLive } from '@/lib/office/meeting-live';
import { HungAway } from './hung-away';
import { emptySceneState, poseRoof, type SceneState } from './real3d-scene-kit';
import { litMaterial } from './scene-look';
import { installScenePicking } from './scene-picking';
import { signLampPlaces } from './sign-lamps';
import { useSceneClocks } from './useSceneClocks';
import { drawnPlaces, useSceneStatusLights } from './useSceneFocusLights';
import { useSceneWalls } from './useSceneWalls';
import type { Real3DEngine } from './useReal3DEngine';

const piece = (
  kind: Parameters<typeof createShape>[0],
  id: string,
  x: number,
  y: number,
): Element => ({ ...createShape(kind, x, y), id }) as Element;

function engine(): { current: Real3DEngine } {
  const mats = {
    solid: litMaterial(),
    glass: litMaterial({ transparent: true, opacity: 0.22 }),
    line: new THREE.LineBasicMaterial({ transparent: true, opacity: 0.3 }),
  };
  return {
    current: {
      scene: new THREE.Scene(),
      camera: new THREE.Camera(),
      mats,
    } as unknown as Real3DEngine,
  };
}
const state = (): { current: SceneState } => ({ current: emptySceneState() });

beforeEach(() => vi.useFakeTimers({ now: 30_000 }));
afterEach(() => {
  cleanup();
  setMeetingLive(new Map());
  setReal3DPicker(null);
  vi.useRealTimers();
});

describe('HungAway', () => {
  it('lifts what is wanted once, puts back what no longer is, and tells its followers each change', () => {
    const away = new HungAway();
    const back = vi.fn();
    const lift = vi.fn(() => back);
    const heard: string[][] = [];
    const stop = away.follow((ids) => heard.push([...ids]));
    away.set(new Set(['a', 'b']), lift);
    away.set(new Set(['a', 'b']), lift);
    expect(lift).toHaveBeenCalledTimes(2);
    away.set(new Set(['b']), lift);
    expect(back).toHaveBeenCalledTimes(1);
    expect(heard).toEqual([[], ['a', 'b'], ['b']]);
    stop();
    away.set(new Set(), lift);
    expect(heard).toHaveLength(3);
  });

  // A room deleted while its front wall was down: its Posters' pictures stayed hidden in the rebuilt scene.
  it('hides nothing once the pieces are built afresh, and says so', () => {
    const away = new HungAway();
    const back = vi.fn();
    away.set(new Set(['a']), () => back);
    const heard: number[] = [];
    away.follow((ids) => heard.push(ids.size));
    away.reset();
    expect(heard).toEqual([1, 0]);
    // The old geometry is gone: nothing is put back into it.
    expect(back).not.toHaveBeenCalled();
  });
});

describe('what is drawn for a piece apart from the geometry', () => {
  it("a Clock's moved hands go with its wall and come back with it", () => {
    const e = engine();
    const st = state();
    const clock = piece('world-clock', 'clock', 100, 100);
    const elements = [clock];
    renderHook(() => useSceneClocks(e, st, elements, elements, ''));
    const drawn = () => e.current.scene.children.length;
    vi.advanceTimersByTime(31_000);
    expect(drawn()).toBe(1);
    st.current.away.set(new Set(['clock']), () => () => {});
    expect(drawn()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(drawn()).toBe(0);
    st.current.away.set(new Set(), () => () => {});
    expect(drawn()).toBe(1);
  });

  it("a Room Sign's lit lamp goes with its wall, and with the sign as it is dragged", () => {
    const e = engine();
    const st = state();
    const sign = piece('room-sign', 'sign', 100, 100);
    const board = [sign];
    setMeetingLive(new Map([['sign', { status: 'in-use' } as SignLive]]));
    const { rerender } = renderHook(
      ({ elements }: { elements: readonly Element[] }) =>
        useSceneStatusLights(e, st, elements, board),
      { initialProps: { elements: board as readonly Element[] } },
    );
    const lamp = () => e.current.scene.children[0]!.children[0];
    const x = lamp()!.position.x;
    rerender({ elements: [{ ...sign, x: 160 } as Element] });
    expect(lamp()!.position.x).toBeCloseTo(x + 60);
    st.current.away.set(new Set(['sign']), () => () => {});
    expect(lamp()).toBeUndefined();
    st.current.away.set(new Set(), () => () => {});
    expect(lamp()).toBeDefined();
  });

  it('a drag of other pieces leaves every light its very same place', () => {
    const board = [piece('room-sign', 'sign', 0, 0), piece('desk', 'desk', 300, 0)];
    const base = signLampPlaces(board);
    const moved = [board[0]!, { ...board[1]!, x: 340 } as Element];
    expect(drawnPlaces(base, board, moved, signLampPlaces)).toBe(base);
  });

  it('a press goes through where a piece hung to the floor it is over', () => {
    const board = [piece('poster', 'poster', 100, 100)];
    const built = piecesMesh(board);
    const away = new HungAway();
    // Straight down on the poster: the camera looks along -z over a canvas 400 px square.
    const camera = new THREE.Camera();
    camera.projectionMatrix.makeScale(1 / 200, -1 / 200, -1 / 1000).setPosition(-1, 1, 0);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const canvas = document.createElement('canvas');
    canvas.getBoundingClientRect = () => new DOMRect(0, 0, 400, 400);
    const off = installScenePicking(camera, canvas, built, () => board, away);
    const b = built.bounds[0]!;
    const at = [b.f.cx + (b.x0 + b.x1) / 2, b.f.cy + (b.y0 + b.y1) / 2] as const;
    expect(real3DPickAt(...at)?.id).toBe('poster');
    away.set(new Set(['poster']), () => () => {});
    expect(real3DPickAt(...at)?.id).not.toBe('poster');
    off();
  });
});

describe('a roof lifted off', () => {
  const roofs = () =>
    spaceRoofs([
      { ...piece('grass', 'lawn', 0, 0), width: 1000, height: 1000 } as Element,
      {
        ...piece('room', 'room', 100, 100),
        width: 400,
        height: 300,
      } as Element,
    ]);

  it('fades through see-through copies of the scene materials, shaded as it stood, and settles back to them', () => {
    const e = engine().current;
    const base = e.mats.solid as THREE.Material;
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.BufferGeometry(), base));
    group.add(new THREE.Mesh(new THREE.BufferGeometry(), e.mats.glass));
    const materials = () => group.children.map((o) => (o as THREE.Mesh).material as THREE.Material);
    poseRoof(group, 0.5);
    const [solid, glass] = materials();
    expect(group.position.z).toBeGreaterThan(0);
    // Never the opaque material given an opacity: its program would go on drawing every pixel full.
    expect(solid).not.toBe(base);
    expect(solid!.transparent).toBe(true);
    expect(solid!.customProgramCacheKey()).toBe('own-normals');
    expect(glass!.opacity).toBeCloseTo(0.11);
    poseRoof(group, 1);
    expect(group.visible).toBe(false);
    poseRoof(group, 0);
    expect(materials()).toEqual([base, e.mats.glass]);
    expect(group.position.z).toBe(0);
  });

  it('stays off when its walls are built again, as each tick of a resize does', () => {
    const e = engine();
    const st = state();
    const canvas = { current: document.createElement('canvas') };
    const { rerender } = renderHook(
      ({ list }) => useSceneWalls(e, canvas, st, NO_WALLS, list, ''),
      { initialProps: { list: roofs() } },
    );
    const roof = () => st.current.roofs.get('room')!;
    expect(roof()).toBeDefined();
    roof().lift = 1;
    poseRoof(roof().group, 1);
    rerender({ list: roofs() });
    expect(roof().lift).toBe(1);
    expect(roof().group.visible).toBe(false);
  });
});

const NO_WALLS: Parameters<typeof useSceneWalls>[3] = [];
