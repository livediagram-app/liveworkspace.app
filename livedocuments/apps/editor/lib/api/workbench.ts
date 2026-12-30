// Workbench calls (docs/specs/013-workspace/workbench-embeds.md, blueprint "Routes"), shared by every editor and
// bound to this one's api.
import type { WorkbenchPairing, WorkbenchSessionResponse } from '@livedocuments/api-schema';
import {
  createWorkbenchSessions,
  type WorkbenchRedeemOutcomeOf,
} from '@liveworkspace/workbench/lib/embed/workbench-sessions';
import { API_BASE, apiDelete, apiFetch, apiHeaders, expectOk } from './core';

export type WorkbenchRedeemOutcome = WorkbenchRedeemOutcomeOf<WorkbenchSessionResponse>;

export const {
  apiRedeemWorkbenchTicket,
  apiEndWorkbenchSession,
  apiListWorkbenchPairings,
  apiUnpairWorkbench,
} = createWorkbenchSessions<WorkbenchSessionResponse, WorkbenchPairing>({
  apiBase: API_BASE,
  apiFetch,
  apiHeaders,
  apiDelete,
  expectOk,
});
