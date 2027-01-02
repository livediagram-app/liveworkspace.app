import { MAX_SELECTION_IDS } from '@liveplanner/api-schema';
import {
  usePresenceBroadcast as useSharedPresenceBroadcast,
  type PresenceBroadcastDeps,
} from '@liveworkspace/workbench/hooks/collab/usePresenceBroadcast';

// This project's selection and tab focus to its room (@liveworkspace/workbench/hooks/collab/usePresenceBroadcast).
export function usePresenceBroadcast({
  projectId,
  projectServerStored,
  ...deps
}: Omit<PresenceBroadcastDeps, 'itemId' | 'serverStored' | 'maxIds'> & {
  projectId: string | null;
  projectServerStored: boolean;
}) {
  useSharedPresenceBroadcast({
    ...deps,
    itemId: projectId,
    serverStored: projectServerStored,
    maxIds: MAX_SELECTION_IDS,
  });
}
