// A moment's bits show (docs/specs/008-canvas/3d-engine.md "Moments"): each kind's own model is built as the scene
// builds it, and from where the camera opens (over the front, looking down) nothing of the piece hides them. A piece's
// model stands on its footprint, which is seldom its box's middle, and is raised by RISE, so a bit placed by either
// wrong one is lost inside or behind the piece.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createShape, type Element } from '@livehuddle/document';
import { MOMENT_KINDS, MOMENT_MS, type MomentKind } from '@/lib/piece-moments';
import { pieceFrame } from '@/lib/real-3d/piece-frame';
import { KIND_HEIGHT, RISE } from '@/lib/real-3d/models/kit';
import { piecesMesh } from '@/lib/real-3d/scene-pieces';
import { MomentFx } from './moment-fx';

vi.mock('@liveworkspace/workbench/lib/motion-preference', () => ({
  prefersReducedMotion: () => false,
}));

const TO_CAMERA = new THREE.Vector3(0, 1, 1).normalize();

function start(kind: MomentKind) {
  const el = createShape(kind, 100, 100);
  const scene = new THREE.Scene();
  const fx = new MomentFx(scene, new THREE.MeshStandardMaterial());
  // You stand at its front.
  const feet = { x: el.x + el.width / 2 + 10, y: el.y + el.height + 30 };
  fx.start(el, kind, 1, feet, () => () => {}, 0);
  const bits = scene.children.filter((o) => o.name !== 'lifted');
  const at = (t: number) => {
    fx.update(t * MOMENT_MS[kind]);
    scene.updateMatrixWorld();
  };
  return { el, bits, at, f: pieceFrame(el as Parameters<typeof pieceFrame>[0]) };
}

function modelOf(el: Element): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(piecesMesh([el]).positions, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.updateMatrixWorld();
  return mesh;
}

/** Whether any of a bit's middle, top and sides has nothing of the piece between it and the camera. */
function shows(bit: THREE.Object3D, model: THREE.Mesh): boolean {
  const box = new THREE.Box3().setFromObject(bit);
  const mid = box.getCenter(new THREE.Vector3());
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  return [
    [0, 0, 0],
    [0, half.y, half.z],
    [0, 0, half.z],
    [half.x, 0, 0],
    [-half.x, 0, 0],
  ].some(([x, y, z]) => {
    const from = mid
      .clone()
      .add(new THREE.Vector3(x, y, z))
      .addScaledVector(TO_CAMERA, 0.05);
    return new THREE.Raycaster(from, TO_CAMERA).intersectObject(model).length === 0;
  });
}

describe("a moment's bits show", () => {
  for (const kind of MOMENT_KINDS)
    it(`${kind}: none is hidden in or behind the piece`, () => {
      const { el, bits, at } = start(kind);
      const model = modelOf(el);
      const lit = bits.map(() => ({ on: 0, seen: 0 }));
      for (let t = 0.02; t < 1; t += 0.06) {
        at(t);
        bits.forEach((bit, i) => {
          if (!bit.visible) return;
          lit[i]!.on += 1;
          if (shows(bit, model)) lit[i]!.seen += 1;
        });
      }
      lit.forEach(({ on, seen }, i) =>
        expect(seen / Math.max(1, on), `${bits[i]!.name || 'bit'} ${i}`).toBeGreaterThanOrEqual(
          on ? 0.5 : 0,
        ),
      );
    });

  it("a Kettle's steam rises off the kettle where it stands on its counter", () => {
    const { bits, at } = start('kettle');
    at(0.05);
    const z = bits[0]!.position.z;
    expect(z).toBeGreaterThan((KIND_HEIGHT['kitchen-counter']! + KIND_HEIGHT.kettle!) * RISE);
    at(0.4);
    expect(bits[0]!.position.z).toBeGreaterThan(z);
  });

  it("a Fridge's cold puff spills down in front of its door, a Hand Dryer's out under it", () => {
    for (const kind of ['fridge', 'hand-dryer'] as const) {
      const { bits, at, f } = start(kind);
      at(0.05);
      const first = bits[0]!.position.clone();
      at(0.4);
      expect(bits[0]!.position.z, kind).toBeLessThan(first.z);
      expect(bits[0]!.position.z, kind).toBeGreaterThan(0);
      if (kind === 'fridge') expect(first.y).toBeGreaterThan(f.cy + f.foot.y1);
      else expect(first.z).toBeLessThan(36 * RISE);
    }
  });

  it("the Fireplace's fire shows in its firebox", () => {
    const el = createShape('fireplace', 100, 100);
    const f = pieceFrame(el as Parameters<typeof pieceFrame>[0]);
    const mouth = new THREE.Vector3(f.cx, f.cy + f.foot.y1 + 50, 12 * RISE);
    const mesh = piecesMesh([el]);
    const hit = new THREE.Raycaster(mouth, new THREE.Vector3(0, -1, 0)).intersectObject(
      modelOf(el),
    )[0]!;
    const [red, , blue] = mesh.colours.slice(hit.faceIndex! * 9, hit.faceIndex! * 9 + 3);
    // Flame, not soot.
    expect(red!).toBeGreaterThan(0.6);
    expect(red! - blue!).toBeGreaterThan(0.3);
  });
});
