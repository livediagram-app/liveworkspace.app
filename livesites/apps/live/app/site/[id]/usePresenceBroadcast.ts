import { MAX_SELECTION_IDS } from '@livesites/api-schema';
import {
  usePresenceBroadcast as useSharedPresenceBroadcast,
  type PresenceBroadcastDeps,
} from '@liveworkspace/workbench/hooks/collab/usePresenceBroadcast';

// This site's selection and tab focus to its room (@liveworkspace/workbench/hooks/collab/usePresenceBroadcast).
export function usePresenceBroadcast({
  siteId,
  siteServerStored,
  ...deps
}: Omit<PresenceBroadcastDeps, 'itemId' | 'serverStored' | 'maxIds'> & {
  siteId: string | null;
  siteServerStored: boolean;
}) {
  useSharedPresenceBroadcast({
    ...deps,
    itemId: siteId,
    serverStored: siteServerStored,
    maxIds: MAX_SELECTION_IDS,
  });
}
