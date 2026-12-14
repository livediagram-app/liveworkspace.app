import { BoxGeometry, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { meshBounds, openingAim } from './scene-opening';

// docs/specs/032-model/model-pages.md "The first view".
const box = (x: number) => {
  const geometry = new BoxGeometry(10, 10, 10).translate(x, 0, 5);
  geometry.computeBoundingBox();
  return new Mesh(geometry);
};
const plate = { width: 256, depth: 256 };
const camera = { fov: 40, aspect: 1.6 };

describe('the opening view', () => {
  it('bounds every mesh, and none for no meshes', () => {
    const b = meshBounds([box(0), box(40)])!;
    expect(b.min.toArray()).toEqual([-5, -5, 0]);
    expect(b.max.toArray()).toEqual([45, 5, 10]);
    expect(meshBounds([])).toBeNull();
  });

  it('aims at the parts when the page opened with them, else leaves it to Home', () => {
    const bounds = meshBounds([box(0)]);
    const target = openingAim(true, bounds, plate, camera)!.target;
    expect(target.distanceTo(new Vector3(0, 0, 5))).toBeLessThan(1e-9);
    expect(openingAim(false, bounds, plate, camera)).toBeNull();
    expect(openingAim(null, bounds, plate, camera)).toBeNull();
    expect(openingAim(true, null, plate, camera)).toBeNull();
  });
});
