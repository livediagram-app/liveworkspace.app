'use client';

// The workbench page's handshake (docs/specs/013-workspace/blueprints/workbench-embeds.md "The workbench page", steps 1 to 3),
// shared by every editor and bound to this one's session, address and messages.
import { WORKBENCH_HANDSHAKE_MS } from '@liveknowledge/api-schema';
import { createWorkbenchHandshake } from '@liveworkspace/workbench/hooks/embed/useWorkbenchHandshake';
import { apiEndWorkbenchSession, apiRedeemWorkbenchTicket } from '@/lib/api/workbench';
import { createWorkbenchPort } from '@/lib/workbench/workbench-port';
import { takeTicketFromAddress } from './workbench-fragment';
import { workbenchMachine } from './workbench-machine';

export const { runWorkbenchHandshake, useWorkbenchHandshake } = createWorkbenchHandshake({
  messagePrefix: 'liveknowledge',
  handshakeMs: WORKBENCH_HANDSHAKE_MS,
  machine: workbenchMachine,
  takeTicketFromAddress,
  createWorkbenchPort,
  redeemTicket: apiRedeemWorkbenchTicket,
  endSession: apiEndWorkbenchSession,
});
