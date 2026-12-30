'use client';

// How a workspace frame moves (docs/specs/013-workspace/blueprints/workbench-embeds.md "The workspace frame", WB57, WB58,
// WB59), shared by every editor and bound to this one's places and its new document in place.
import { createWorkspaceNavigation } from '@liveworkspace/workbench/hooks/embed/useWorkspaceNavigation';
import { workspacePlaces } from '@/lib/workbench/workspace-place';
import { createDocumentInPlace, createInPlaceOf } from './create-in-place';

export const useWorkspaceNavigation = createWorkspaceNavigation({
  places: workspacePlaces,
  createInPlaceOf,
  createItemInPlace: createDocumentInPlace,
});
