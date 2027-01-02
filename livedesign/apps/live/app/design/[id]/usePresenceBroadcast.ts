import { MAX_SELECTION_IDS } from '@livedesign/api-schema';
import {
  usePresenceBroadcast as useSharedPresenceBroadcast,
  type PresenceBroadcastDeps,
} from '@liveworkspace/workbench/hooks/collab/usePresenceBroadcast';

// This design's selection and tab focus to its room (@liveworkspace/workbench/hooks/collab/usePresenceBroadcast).
export function usePresenceBroadcast({
  designId,
  designServerStored,
  ...deps
}: Omit<PresenceBroadcastDeps, 'itemId' | 'serverStored' | 'maxIds'> & {
  designId: string | null;
  designServerStored: boolean;
}) {
  useSharedPresenceBroadcast({
    ...deps,
    itemId: designId,
    serverStored: designServerStored,
    maxIds: MAX_SELECTION_IDS,
  });
}
