// The shared shape vocabulary, and the kinds of the shared geometry table this product holds.
import { DRAWN_GEOMETRY_KINDS } from '@liveworkspace/element-model/shape-geometry';
import type { ShapeKind } from '@liveworkspace/design-model/shape-kind';

export * from '@liveworkspace/design-model/shape-kind';

// The kinds the shared geometry table draws that this product holds: all but actor, final-state, which are other
// products' (the table is every product's, @liveworkspace/element-model/shape-geometry).
const NOT_HELD: ReadonlySet<string> = new Set(['actor', 'final-state']);
export const SHAPE_GEOMETRY_KINDS = DRAWN_GEOMETRY_KINDS.filter(
  (kind) => !NOT_HELD.has(kind),
) as readonly ShapeKind[];
