// A character's legs run into its shoes (docs/specs/008-canvas/3d-engine.md "Characters"): every outfit, built by the
// real figure builder from the shipped model files, draws something at each height from the ground to the hip. The
// women's ripped jeans and shorts stop at the calf, so with low shoes on their feet stood apart from their legs.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { AVATAR_CLOTHING, AVATAR_GENDERS } from '@livehuddle/avatar/config';
import { gameLook, gamePackOf, type GamePack } from '@/lib/real-3d/game-look';
import { GameFigure } from './game-figure';

const BANDS = 60;
const packs = new Map<GamePack, ConstructorParameters<typeof GameFigure>[0]>();

beforeAll(async () => {
  for (const pack of ['men', 'women'] as const) {
    const buf = readFileSync(new URL(`./characters/${pack}.glb`, import.meta.url));
    const gltf = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(new Uint8Array(buf).buffer, '');
    packs.set(pack, {
      scene: gltf.scene,
      clips: new Map(gltf.animations.map((c) => [c.name, c])),
      scale: 1,
    });
  }
}, 60_000);

/** The heights of the left leg's side (as bands of the figure's own height) no triangle of the figure crosses. */
function gaps(fig: GameFigure): number[] {
  fig.object.updateMatrixWorld(true);
  const all = new THREE.Box3().setFromObject(fig.object, true);
  const tall = all.max.z - all.min.z;
  const crossed = new Set<number>();
  const v = new THREE.Vector3();
  fig.object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible || m.name.startsWith('garment:')) return;
    const at = m.geometry.getAttribute('position');
    const index = m.geometry.index;
    const n = index ? index.count : at.count;
    for (let i = 0; i < n; i += 3) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let j = 0; j < 3; j++) {
        m.getVertexPosition(index ? index.getX(i + j) : i + j, v).applyMatrix4(m.matrixWorld);
        const z = ((v.z - all.min.z) / tall) * BANDS;
        lo = Math.min(lo, z);
        hi = Math.max(hi, z);
      }
      for (let b = Math.floor(lo); b <= hi; b++) crossed.add(b);
    }
  });
  return Array.from({ length: BANDS / 2 }, (_, b) => b).filter((b) => !crossed.has(b));
}

/** A legs part's own cloth: the material, skin aside, that the most of it is drawn in. */
function cloth(pack: GamePack, part: string): string {
  const root = packs
    .get(pack)!
    .scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(part))!;
  const counts: [number, string][] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const { name } = m.material as THREE.Material;
    if (name !== 'Skin') counts.push([m.geometry.getAttribute('position').count, name]);
  });
  return counts.sort((x, y) => y[0] - x[0])[0]![1];
}

describe('every outfit has whole legs', () => {
  for (const { id: gender } of AVATAR_GENDERS)
    it.each(AVATAR_CLOTHING.map((c) => c.id))(`${gender}: %s`, (clothing) => {
      const look = gameLook({ gender, clothing, shirt: '#22c55e' } as never);
      expect(gaps(new GameFigure(packs.get(gamePackOf(gender))!, look))).toEqual([]);
    });

  // The women's tan and sand shorts stayed olive: only the pouches on their hips took the colour.
  it.each(AVATAR_GENDERS.map((g) => g.id))(
    '%s: legs in a colour of their own are that colour',
    (gender) => {
      const pack = gamePackOf(gender);
      for (const { id: clothing } of AVATAR_CLOTHING) {
        const look = gameLook({ gender, clothing, shirt: '#22c55e' } as never);
        const legs = look.tints.filter((t) => t.part === look.parts[2]).map((t) => t.material);
        if (legs.length > 0) expect(legs, clothing).toContain(cloth(pack, look.parts[2]));
      }
    },
  );
});
