// Real 3D's materials under the Space's own projection (docs/specs/008-canvas/3d-engine.md "The camera and the pixel
// look", lib/real-3d/projection.ts): it mirrors the scene (y runs down the canvas), so a face turned to the camera winds
// clockwise on the screen and three takes it for a back face. A one-sided material drew only the far, inner faces, and
// three's own double-sided shading lit a face as if from behind.
// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createFocusLights } from './focus-lights';
import {
  BALL_GEO,
  BOX_GEO,
  glowMaterial,
  litMaterial,
  RING_GEO,
  ringMaterial,
  solidMaterial,
} from './moment-fx-kit';

// The stage tilted back 45 degrees over a canvas 1000 px square, as clipMatrix lays it (x right, y down, z up).
const c = Math.SQRT1_2;
const CLIP = new THREE.Matrix4()
  .makeScale(2 / 1000, -2 / 1000, -1 / 2500)
  .multiply(new THREE.Matrix4().set(1, 0, 0, 0, 0, c, -c, 0, 0, c, c, 0, 0, 0, 0, 1));
/** Toward the camera, in the scene. */
const TO_EYE = new THREE.Vector3(0, c, c);

/** The share of a mesh's faces turned to the camera (by their own normals) that three draws, and of those turned away. */
function drawn(geometry: THREE.BufferGeometry, material: THREE.Material) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const near = { all: 0, drawn: 0 };
  const far = { all: 0, drawn: 0 };
  for (let i = 0; i < p.count; i += 3) {
    const normal = new THREE.Vector3();
    const on = [0, 1, 2].map((k) => {
      normal.add(new THREE.Vector3().fromBufferAttribute(n, i + k));
      return new THREE.Vector3().fromBufferAttribute(p, i + k).applyMatrix4(CLIP);
    });
    const area =
      (on[1]!.x - on[0]!.x) * (on[2]!.y - on[0]!.y) - (on[2]!.x - on[0]!.x) * (on[1]!.y - on[0]!.y);
    if (Math.abs(area) < 1e-12) continue;
    const front = area > 0;
    const shows =
      material.side === THREE.DoubleSide || (material.side === THREE.FrontSide ? front : !front);
    const d = normal.normalize().dot(TO_EYE);
    if (Math.abs(d) < 0.15) continue;
    const side = d > 0 ? near : far;
    side.all += 1;
    if (shows) side.drawn += 1;
  }
  return {
    near: near.drawn / near.all,
    far: far.all ? far.drawn / far.all : 0,
  };
}

const fragmentOf = (m: THREE.Material) => {
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as unknown as Parameters<
    THREE.Material['onBeforeCompile']
  >[0];
  m.onBeforeCompile(shader, null as unknown as THREE.WebGLRenderer);
  return shader.fragmentShader;
};

describe('what the camera sees is drawn', () => {
  it("a Focus Light's lit dome shows its outside", () => {
    const mesh = createFocusLights().object as THREE.InstancedMesh;
    expect(drawn(mesh.geometry, mesh.material as THREE.Material).near).toBe(1);
  });

  it("a moment's ball and box show their outsides, a glow's only those, so it is never twice as thick", () => {
    for (const geo of [BALL_GEO, BOX_GEO]) {
      expect(drawn(geo, solidMaterial(0xff0000)).near).toBe(1);
      expect(drawn(geo, glowMaterial(0xff0000))).toEqual({ near: 1, far: 0 });
    }
  });

  it("a moment's ring lying on a floor, a table or water shows from above", () => {
    expect(drawn(RING_GEO, ringMaterial(0xffffff)).near).toBe(1);
  });

  it("a moment's lit parts are lit on the side the camera sees", () => {
    for (const m of [litMaterial(0xff0000), solidMaterial(0xff0000)])
      expect(fragmentOf(m)).not.toContain('gl_FrontFacing');
  });
});

describe('every material in the scene', () => {
  // The source of each material made here: one whose sides or normals are left to three draws wrong in the Space.
  const dir = __dirname;
  const made = readdirSync(dir)
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))
    .flatMap((f) => {
      const src = readFileSync(join(dir, f), 'utf8');
      return [...src.matchAll(/new THREE\.Mesh(Basic|Lambert)Material\(/g)].map((m) => ({
        at: `${f}:${src.slice(0, m.index).split('\n').length}`,
        kind: m[1]!,
        before: src.slice(Math.max(0, m.index - 40), m.index),
        after: src.slice(m.index, m.index + 900),
      }));
    });
  /** Drawn right though the line itself does not say so: the pack's are marked below it, the blades light themselves. */
  const KNOWN = ['game-figure.ts', 'grass-field.ts'];

  it('is lit on the side the camera sees', () => {
    const wrong = made
      .filter((m) => m.kind === 'Lambert' && !KNOWN.some((k) => m.at.startsWith(k)))
      .filter((m) => !/(ownNormals|markFigure|solidBothSides)\(\s*$/.test(m.before));
    expect(wrong.map((m) => m.at)).toEqual([]);
  });

  it('says which of its sides are drawn', () => {
    const wrong = made
      .filter((m) => m.kind === 'Basic' && !/solidBothSides\(\s*$/.test(m.before))
      .filter((m) => !m.after.slice(0, m.after.indexOf('})')).includes('side: THREE.'));
    expect(wrong.map((m) => m.at)).toEqual([]);
  });
});
