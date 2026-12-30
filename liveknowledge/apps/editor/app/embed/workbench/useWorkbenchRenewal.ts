'use client';

// Renewal (docs/specs/013-workspace/blueprints/workbench-embeds.md "The workbench page" step 5, WB14, WB38), shared by every
// editor and bound to this one's session and messages.
import {
  WORKBENCH_RENEW_LEAD_MS,
  WORKBENCH_RENEW_RETRY_MS,
  type PageToWorkbenchMessage,
  type WorkbenchSessionResponse,
  type WorkbenchToPageMessage,
} from '@liveknowledge/api-schema';
import { createWorkbenchRenewal } from '@liveworkspace/workbench/hooks/embed/useWorkbenchRenewal';
import { apiEndWorkbenchSession, apiRedeemWorkbenchTicket } from '@/lib/api/workbench';
import { workbenchMachine } from './workbench-machine';

export const useWorkbenchRenewal = createWorkbenchRenewal<
  WorkbenchSessionResponse,
  'document',
  WorkbenchToPageMessage,
  PageToWorkbenchMessage
>({
  messagePrefix: 'liveknowledge',
  leadMs: WORKBENCH_RENEW_LEAD_MS,
  retryMs: WORKBENCH_RENEW_RETRY_MS,
  renewalFits: workbenchMachine.renewalFits,
  redeemTicket: apiRedeemWorkbenchTicket,
  endSession: apiEndWorkbenchSession,
});
