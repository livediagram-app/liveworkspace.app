// Reading order (docs/specs/024-agents/blueprints/document-views.md "Reading order", VW25), shared in
// `@liveworkspace/document-views`; `Placed` is bound to this product's elements.
import type { Element } from '@liveworkspace/document-model';
import type { Placed as PlacedOf } from '../reading-order';

export { readingOrder, rowsOf } from '../reading-order';
export type Placed = PlacedOf<Element>;
