// What a model page's views frame (docs/specs/032-model/model-pages.md "The viewport", "The first view"): the box round
// every part's mesh, and the first view's aim, the parts framed from Home's side or Home for an empty plate.
import { Vector3, type Mesh } from 'three';
import { openingBounds, viewAim } from './scene-camera';

type Bounds = { min: Vector3; max: Vector3 };
type Aim = ReturnType<typeof viewAim>;

/** The box round every mesh's geometry (the selection's for Frame Selection, every part's for Fit); null with none. */
export function meshBounds(meshes: readonly Mesh[]): Bounds | null {
  if (!meshes.length) return null;
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const mesh of meshes) {
    min.min(mesh.geometry.boundingBox!.min);
    max.max(mesh.geometry.boundingBox!.max);
  }
  return { min, max };
}

/** The first view's aim: Fit's framing of the parts' opening bounds (a small part grown into a share of the plate
 *  round it) when the page opened with parts; null for Home (an empty plate, or none decided yet). */
export function openingAim(
  onParts: boolean | null,
  bounds: Bounds | null,
  plate: { width: number; depth: number },
  camera: { fov: number; aspect: number },
): Aim | null {
  const framed = onParts ? openingBounds(bounds, plate) : null;
  return framed ? viewAim('fit', plate, framed, camera.fov, camera.aspect) : null;
}
