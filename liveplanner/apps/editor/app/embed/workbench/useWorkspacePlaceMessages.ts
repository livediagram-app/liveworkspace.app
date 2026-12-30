'use client';

// Where a workspace frame is, told to its workbench (docs/specs/013-workspace/workbench-embeds.md "Workbench
// messages", blueprint "Workspace messages", WB63), shared by every editor and bound to this one's place message.
import type { PlaceMessage } from '@liveplanner/api-schema';
import { createWorkspacePlaceMessages } from '@liveworkspace/workbench/hooks/embed/useWorkspacePlaceMessages';

export type PlaceFields = Omit<PlaceMessage, 'type' | 'v'>;

export const useWorkspacePlaceMessages =
  createWorkspacePlaceMessages<PlaceMessage>('liveplanner:place');

// An Explorer view's place: the folder shown and its own projects, null elsewhere.
export function explorerPlaceFields(input: {
  view: string;
  folderId: string | null;
  folderName: string | null;
  projectCount: number | null;
  role: PlaceFields['role'];
}): PlaceFields {
  return {
    ...input,
    projectId: null,
    projectName: null,
    tabId: null,
    tabName: null,
  };
}
