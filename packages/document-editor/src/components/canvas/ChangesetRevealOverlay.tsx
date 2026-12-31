'use client';

import { elementBounds, type Element } from '@liveworkspace/document-model';
import { ChangesetRevealOverlay as SharedRevealOverlay } from '@liveworkspace/workbench/components/canvas/ChangesetRevealOverlay';
import { useCanvasSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';

// The marks an agent's changeset and a person's edit draw where they landed: the workbench's one overlay
// (liveworkspace/docs/specs/011-workbench/peer-activity.md), bound to this editor's element bounds and canvas surface.
export {
  ChangesetRevealContext,
  RevealShowContext,
} from '@liveworkspace/workbench/components/canvas/ChangesetRevealOverlay';

export function ChangesetRevealOverlay({
  elements,
  tabId,
}: {
  elements: Element[];
  tabId: string;
}) {
  const dark = useCanvasSurface() === 'dark';
  return (
    <SharedRevealOverlay elements={elements} tabId={tabId} boundsOf={elementBounds} dark={dark} />
  );
}
