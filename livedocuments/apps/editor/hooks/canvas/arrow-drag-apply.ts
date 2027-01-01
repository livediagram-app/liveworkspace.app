import type { Element, LaidOutPage } from '@livedocuments/document';
import {
  applyArrowDragMove as applySharedArrowDragMove,
  type ArrowDragMoveArgs as SharedArgs,
} from '@liveworkspace/workbench/hooks/canvas/arrow-drag-apply';
import { resolveArrowEndpointDrag } from './arrow-endpoint-resolve';

export type ArrowDragMoveArgs = Omit<SharedArgs<Element>, 'resolveEndpoint'> & {
  // Pages mode's pages: an endpoint joins nothing on another page (resolveArrowEndpointDrag).
  pages?: readonly LaidOutPage[] | null;
};

// One move of an arrow gesture (docs/specs/008-canvas/arrow-bending.md), shared by the editors and bound to what an
// end snaps to here.
export const applyArrowDragMove = ({ pages, ...args }: ArrowDragMoveArgs): void =>
  applySharedArrowDragMove({
    ...args,
    resolveEndpoint: (frame) => resolveArrowEndpointDrag({ ...frame, pages }),
  });
