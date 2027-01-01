import { MAX_SELECTION_IDS } from '@liveknowledge/api-schema';
import {
  usePresenceBroadcast as useSharedPresenceBroadcast,
  type PresenceBroadcastDeps,
} from '@liveworkspace/workbench/hooks/collab/usePresenceBroadcast';

// This document's selection and tab focus to its room (@liveworkspace/workbench/hooks/collab/usePresenceBroadcast).
export function usePresenceBroadcast({
  documentId,
  documentServerStored,
  ...deps
}: Omit<PresenceBroadcastDeps, 'itemId' | 'serverStored' | 'maxIds'> & {
  documentId: string | null;
  documentServerStored: boolean;
}) {
  useSharedPresenceBroadcast({
    ...deps,
    itemId: documentId,
    serverStored: documentServerStored,
    maxIds: MAX_SELECTION_IDS,
  });
}
