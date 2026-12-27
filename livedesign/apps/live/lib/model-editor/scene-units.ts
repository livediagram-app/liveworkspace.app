// A built unit as three.js geometry for the model viewport (scene.ts): its triangles sorted by part, the materials a
// solid and a hole wear, and a hole's edges.
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Material,
  type Object3D,
} from 'three';
import type { BuiltUnit } from '@livedesign/model-engine/build';

const STRIPE_MM = 3;

// A hole's look: a diagonal stripe, see-through.
function stripeTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  // Slate glass with near-black stripes: the classic look of a cutter, empty space to be taken away.
  g.fillStyle = '#94a3b8';
  g.fillRect(0, 0, 32, 32);
  g.strokeStyle = '#334155';
  g.lineWidth = 7;
  for (const o of [-32, 0, 32]) {
    g.beginPath();
    g.moveTo(o, 32);
    g.lineTo(o + 32, 0);
    g.stroke();
  }
  const stripes = new CanvasTexture(c);
  stripes.wrapS = stripes.wrapT = RepeatWrapping;
  stripes.colorSpace = SRGBColorSpace;
  return stripes;
}

/** The unit's mesh, its triangles sorted by part so each part draws in its own colour; `faceParts` maps each sorted
 *  triangle back to its part id (for picking). */
export function unitGeometry(u: BuiltUnit): { geometry: BufferGeometry; order: string[] } | null {
  const m = u.mesh;
  if (!m || m.indices.length === 0) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new BufferAttribute(m.normals, 3));
  const tris = m.triPart.length;
  const byPart: number[][] = m.parts.map(() => []);
  for (let t = 0; t < tris; t++) byPart[m.triPart[t]!]!.push(t);
  const index = new Uint32Array(m.indices.length);
  let o = 0;
  const order: string[] = [];
  byPart.forEach((list, pi) => {
    if (!list.length) return;
    g.addGroup(o, list.length * 3, order.length);
    order.push(m.parts[pi]!);
    for (const t of list) {
      index[o++] = m.indices[t * 3]!;
      index[o++] = m.indices[t * 3 + 1]!;
      index[o++] = m.indices[t * 3 + 2]!;
    }
  });
  g.setIndex(new BufferAttribute(index, 1));
  if (u.hole) {
    // Stripes run across the surface whichever way it faces: u from x + y, v from z.
    const uv = new Float32Array((m.positions.length / 3) * 2);
    for (let i = 0, j = 0; i < m.positions.length; i += 3, j += 2) {
      uv[j] = (m.positions[i]! + m.positions[i + 1]!) / (STRIPE_MM * 2);
      uv[j + 1] = m.positions[i + 2]! / (STRIPE_MM * 2);
    }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
  }
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return { geometry: g, order };
}

/** One material a colour, one for every hole and one for every hole's edges, shared by the units of one viewport that
 *  wear them. Never shared between viewports: a material or texture outliving one keeps its whole WebGL context. */
export class PartMaterials {
  private readonly made = new Map<string, Material>();
  private stripes: CanvasTexture | null = null;

  solid(colour: string): Material {
    let m = this.made.get(colour);
    if (!m) {
      m = new MeshStandardMaterial({ color: new Color(colour), roughness: 0.55, metalness: 0.02 });
      this.made.set(colour, m);
    }
    return m;
  }

  hole(): Material {
    let m = this.made.get('hole');
    if (!m) {
      // Dark glass with deep stripes: it reads as empty space, a cut, never a pale solid. Near opaque, and pulled
      // toward the camera where its faces meet a solid's (a hole flush with a box's top), so the solid's colour
      // never flickers through it.
      m = new MeshStandardMaterial({
        map: (this.stripes ??= stripeTexture()),
        transparent: true,
        opacity: 0.82,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        depthWrite: false,
        side: DoubleSide,
        roughness: 1,
        metalness: 0,
      });
      this.made.set('hole', m);
    }
    return m;
  }

  edges(): Material {
    let m = this.made.get('edges');
    if (!m) {
      m = new LineBasicMaterial({ color: '#1e293b', transparent: true, opacity: 0.85 });
      this.made.set('edges', m);
    }
    return m;
  }

  dispose(): void {
    for (const m of this.made.values()) m.dispose();
    this.made.clear();
    this.stripes?.dispose();
    this.stripes = null;
  }
}

/** Runs `run` with these left out of the picture (the handles, the selection's marks), then puts each back. */
export function withHidden<T>(objects: readonly (Object3D | null)[], run: () => T): T {
  const was = objects.flatMap((o) => (o ? [[o, o.visible] as const] : []));
  for (const [o] of was) o.visible = false;
  const out = run();
  for (const [o, shown] of was) o.visible = shown;
  return out;
}

/** A hole's crisp edges (creases of 30° or more), drawn over its stripes. */
export function holeEdges(geometry: BufferGeometry, material: Material): LineSegments {
  const lines = new LineSegments(new EdgesGeometry(geometry, 30), material);
  lines.userData.holeEdges = true;
  lines.raycast = () => {};
  return lines;
}
