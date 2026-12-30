'use client';

// A signed-in person's paired workbenches (docs/specs/013-workspace/workbench-embeds.md "Pairing"): the editors' one
// hook (@liveworkspace/workbench/hooks/persistence/useWorkbenchPairings) over this editor's api client.
import { createWorkbenchPairings } from '@liveworkspace/workbench/hooks/persistence/useWorkbenchPairings';
import { apiListWorkbenchPairings, apiUnpairWorkbench } from '@/lib/api-client';

export const useWorkbenchPairings = createWorkbenchPairings({
  apiListWorkbenchPairings,
  apiUnpairWorkbench,
});
