import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadKernel, meshManifold, ModelBuilder, shapeSolid, type Kernel } from './index';
import { PART_SHAPES, type Model, type Part } from '../model';
import { outlineFromPaths } from '../outline';

let k: Kernel;
let builder: ModelBuilder;
beforeAll(async () => {
  k = await loadKernel();
  builder = new ModelBuilder(k);
});
afterAll(() => builder.dispose());

const part = (over: Partial<Part>): Part => ({
  id: 'a',
  shape: 'box',
  size: [20, 20, 20],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...over,
});
const square = outlineFromPaths([{ d: 'M0 0 H10 V10 H0 Z' }])!.outline;

describe('shapeSolid', () => {
  it('builds every shape as a closed solid filling its size', () => {
    for (const shape of PART_SHAPES) {
      const p = part({
        shape,
        size: [20, 30, 10],
        ...(shape === 'text' || shape === 'outline' ? { outline: square } : {}),
      });
      const s = shapeSolid(k, p);
      expect(s.status(), shape).toBe('NoError');
      expect(s.volume(), shape).toBeGreaterThan(0);
      const b = s.boundingBox();
      expect(b.max[0] - b.min[0], `${shape} x`).toBeCloseTo(20, 0);
      expect(b.max[1] - b.min[1], `${shape} y`).toBeCloseTo(30, 0);
      expect(b.max[2] - b.min[2], `${shape} z`).toBeCloseTo(10, 0);
      s.delete();
    }
  });

  it('rounds a box with a corner radius', () => {
    const plain = shapeSolid(k, part({}));
    const round = shapeSolid(k, part({ radius: 4 }));
    expect(round.volume()).toBeLessThan(plain.volume());
    plain.delete();
    round.delete();
  });
});

describe('ModelBuilder', () => {
  it("cuts a group's holes out of its solids, keeping each part's triangles", () => {
    const model: Model = {
      parts: [
        part({ id: 'body', group: 'g' }),
        part({
          id: 'hole',
          shape: 'cylinder',
          size: [8, 8, 30],
          at: [0, 0, -5],
          hole: true,
          group: 'g',
        }),
      ],
    };
    const built = builder.build(model);
    expect(built.units).toHaveLength(1);
    const u = built.units[0]!;
    expect(u.group).toBe(true);
    expect(u.hole).toBe(false);
    expect(u.mesh!.parts).toEqual(['body', 'hole']);
    // The bore's walls are the body's (its colour, its filament), never the hole's.
    expect([...u.mesh!.triPart].every((i) => i === 0)).toBe(true);
    expect(u.mesh!.triPart.length).toBeGreaterThan(12);
    expect(built.bounds.body!.min[2]).toBeCloseTo(0);
    expect(built.bounds.body!.max[2]).toBeCloseTo(20);
  });

  it("gives a hole's walls to the solid it cuts, of two side by side", () => {
    const model: Model = {
      parts: [
        part({ id: 'left', size: [20, 20, 10], at: [-10, 0, 0], group: 'g' }),
        part({ id: 'right', size: [20, 20, 10], at: [10, 0, 0], group: 'g' }),
        part({
          id: 'hole',
          shape: 'cylinder',
          size: [6, 6, 20],
          at: [12, 0, -5],
          hole: true,
          group: 'g',
        }),
      ],
    };
    const mesh = builder.build(model).units[0]!.mesh!;
    expect(mesh.parts).toEqual(['left', 'right', 'hole']);
    const used = new Set(mesh.triPart);
    expect(used.has(2)).toBe(false);
    expect(used.has(1)).toBe(true);
  });

  it("gives every vertex a unit normal, a box's top facing up", () => {
    const m = builder.build({ parts: [part({ id: 'b' })] }).units[0]!.mesh!;
    let up = 0;
    for (let i = 0; i < m.normals.length; i += 3) {
      const [x, y, z] = [m.normals[i]!, m.normals[i + 1]!, m.normals[i + 2]!];
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 3);
      if (z > 0.99 && m.positions[i + 2]! > 19.9) up++;
    }
    expect(up).toBeGreaterThanOrEqual(3);
  });

  it('builds nothing for text still waiting for its outline', () => {
    const built = builder.build({ parts: [part({ id: 't', shape: 'text', text: 'Hi' })] });
    expect(built.units).toEqual([]);
  });

  it('keeps a lone hole see-through and reuses an unchanged unit', () => {
    const model: Model = {
      parts: [part({ id: 'h', hole: true }), part({ id: 's', at: [40, 0, 0] })],
    };
    const first = builder.build(model);
    expect(first.units.map((u) => u.hole)).toEqual([true, false]);
    const again = builder.build({
      parts: [model.parts[0]!, { ...model.parts[1]!, at: [50, 0, 0] }],
    });
    expect(again.units[0]).toBe(first.units[0]);
    expect(again.units[1]).not.toBe(first.units[1]);
  });

  it('keeps a group of holes only as each hole, overlapping ones too', () => {
    const built = builder.build({
      parts: [
        part({ id: 'h1', hole: true, group: 'g' }),
        part({ id: 'h2', hole: true, group: 'g', at: [10, 0, 0] }),
      ],
    });
    const u = built.units[0]!;
    expect(u.hole).toBe(true);
    const m = u.mesh!;
    expect(m.parts).toEqual(['h1', 'h2']);
    // Two whole boxes, 12 triangles each, laid together, never united into one (Manifold 4 has no compose).
    expect(m.triPart.length).toBe(24);
    expect(m.triPart.filter((i) => i === 0)).toHaveLength(12);
    expect(m.triPart.filter((i) => i === 1)).toHaveLength(12);
    expect(Math.max(...m.indices)).toBe(m.positions.length / 3 - 1);
  });

  it('builds a mirrored imported model as its mirror image, the right way out', () => {
    // A ramp, higher at the front (-Y): its middle of mass is off centre.
    const positions = new Float32Array(
      [
        [-1, -1, -1],
        [1, -1, -1],
        [1, 1, -1],
        [-1, 1, -1],
        [-1, -1, 1],
        [1, -1, 1],
      ].flatMap((p) => p.map((v) => v / 2)),
    );
    const triangles = new Uint32Array(
      [
        [0, 2, 1],
        [0, 3, 2],
        [0, 1, 5],
        [0, 5, 4],
        [4, 5, 2],
        [4, 2, 3],
        [0, 4, 3],
        [1, 2, 5],
      ].flat(),
    );
    const at = (flip?: true) =>
      shapeSolid(
        k,
        { id: 'm', shape: 'mesh', size: [10, 10, 10], at: [0, 0, 0], colour: '#3b82f6', flip },
        { positions, triangles },
      );
    const [one, two] = [at(), at(true)];
    expect(one.volume()).toBeCloseTo(500);
    expect(two.volume()).toBeCloseTo(500);
    // The slab under the top edge stands at the front, then at the back.
    const topY = (m: typeof one) => m.splitByPlane([0, 0, 1], 4)[0].boundingBox();
    expect(topY(one).min[1]).toBeCloseTo(-5);
    expect(topY(two).max[1]).toBeCloseTo(5);
  });

  it("drops an imported mesh's sliver triangles", () => {
    // A unit cube with one edge split at its middle by a zero-area triangle: still closed, one face a sliver.
    const cube = k.Manifold.cube([1, 1, 1], true);
    const raw = cube.getMesh();
    cube.delete();
    const pos = [...raw.vertProperties];
    const tris = [...raw.triVerts];
    const [a, b, c] = [tris[0]!, tris[1]!, tris[2]!];
    const mid = pos.length / 3;
    for (let j = 0; j < 3; j++) pos.push((pos[a * 3 + j]! + pos[b * 3 + j]!) / 2);
    tris.splice(0, 3, a, mid, c, mid, b, c, mid, a, b);
    const solid = meshManifold(k, {
      positions: new Float32Array(pos),
      triangles: new Uint32Array(tris),
    });
    const out = solid.getMesh();
    for (let t = 0; t < out.triVerts.length; t += 3) {
      const p = [0, 1, 2].map((i) =>
        [0, 1, 2].map((j) => out.vertProperties[out.triVerts[t + i]! * out.numProp + j]!),
      );
      const u = [0, 1, 2].map((j) => p[1]![j]! - p[0]![j]!);
      const v = [0, 1, 2].map((j) => p[2]![j]! - p[0]![j]!);
      const area = Math.hypot(
        u[1]! * v[2]! - u[2]! * v[1]!,
        u[2]! * v[0]! - u[0]! * v[2]!,
        u[0]! * v[1]! - u[1]! * v[0]!,
      );
      expect(area).toBeGreaterThan(1e-6);
    }
    expect(solid.volume()).toBeCloseTo(1, 5);
    solid.delete();
  });

  it('builds 50 parts within budget', () => {
    const parts: Part[] = [];
    for (let i = 0; i < 50; i++)
      parts.push(
        part({
          id: `p${i}`,
          shape: i % 2 ? 'cylinder' : 'box',
          at: [i * 5, 0, 0],
          group: 'g',
          ...(i % 5 === 0 ? { hole: true as const } : {}),
        }),
      );
    const b = new ModelBuilder(k);
    const ms = cpuMsOf(() => void b.build({ parts }));
    b.dispose();
    expect(ms).toBeLessThan(cpuBudgetMs(2000));
    console.info('[model-engine] 50-part group build', Math.round(ms), 'ms');
  });
});
