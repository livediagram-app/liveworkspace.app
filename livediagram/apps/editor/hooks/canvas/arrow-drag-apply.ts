import type { Element } from '@livediagram/document';
import {
  applyArrowDragMove as applySharedArrowDragMove,
  type ArrowDragMoveArgs as SharedArgs,
} from '@liveworkspace/workbench/hooks/canvas/arrow-drag-apply';
import { resolveArrowEndpointDrag } from './arrow-endpoint-resolve';

export type ArrowDragMoveArgs = Omit<SharedArgs<Element>, 'resolveEndpoint'>;

// One move of an arrow gesture (docs/specs/008-canvas/arrow-bending.md), shared by the editors and bound to what an
// end snaps to here.
export const applyArrowDragMove = (args: ArrowDragMoveArgs): void =>
  applySharedArrowDragMove({ ...args, resolveEndpoint: resolveArrowEndpointDrag });
