import { Group, Mesh, MeshLambertMaterial, type Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

// docs/specs/008-canvas/3d-engine.md "Characters": the pack arrives after a character has begun to be drawn.
let pack: object | null = null;
const waiting = new Set<() => void>();
vi.mock('./game-figure', () => ({
  gameLook: () => ({ pack: 'm' }),
  gameLookKey: () => 'k',
  gamePack: () => pack,
  gamePackSettled: () => false,
  onGamePack: (fn: () => void) => {
    waiting.add(fn);
    return () => waiting.delete(fn);
  },
  GameFigure: class {
    readonly object = new Group();
    readonly hand = new Group();
    constructor() {
      this.object.add(this.hand);
    }
    dispose() {}
  },
}));
vi.mock('./status-props', async (real) => ({
  ...(await real<typeof import('./status-props')>()),
  StatusProps: class {
    show() {}
  },
}));

const { CharacterRig } = await import('./character-rig');

afterEach(() => {
  pack = null;
  waiting.clear();
});

const held = (root: Object3D) => {
  const out: Mesh[] = [];
  root.traverse((o) => {
    const mesh = o instanceof Mesh ? (o as Mesh) : null;
    if (mesh && (mesh.material as MeshLambertMaterial).isMeshLambertMaterial) out.push(mesh);
  });
  return out;
};

describe('a drink in hand', () => {
  it('becomes the game character’s own once it is dressed, the stand-in’s mug freed', () => {
    const rig = new CharacterRig(new MeshLambertMaterial());
    rig.wear('k', {} as never, {});
    rig.hold('cup', 'soda');
    const mug = held(rig.root).find((m) => m.geometry.type === 'CylinderGeometry')!;
    const freed = vi.fn();
    mug.geometry.addEventListener('dispose', freed);
    pack = {};
    for (const fn of [...waiting]) fn();
    rig.hold('cup', 'soda');
    const parts = held(rig.root).filter((m) => m.geometry.type === 'CylinderGeometry');
    // The can and its lid, never the mug.
    expect(parts).toHaveLength(2);
    expect(parts).not.toContain(mug);
    expect(freed).toHaveBeenCalledOnce();
    const canFreed = vi.fn();
    parts[0]!.geometry.addEventListener('dispose', canFreed);
    rig.dispose();
    expect(canFreed).toHaveBeenCalledOnce();
  });
});
