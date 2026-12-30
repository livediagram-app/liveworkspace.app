// The workbench page's states (docs/specs/013-workspace/blueprints/workbench-embeds.md "The workbench page"), shared by
// every editor and bound to this one's document scope.
import type { WorkbenchSessionResponse } from '@liveknowledge/api-schema';
import {
  createWorkbenchMachine,
  type WorkbenchEventOf,
  type WorkbenchPhaseOf,
} from '@liveworkspace/workbench/lib/embed/workbench-machine';

export type WorkbenchPhase = WorkbenchPhaseOf<WorkbenchSessionResponse, 'document'>;
export type WorkbenchEvent = WorkbenchEventOf<WorkbenchSessionResponse, 'document'>;

export const workbenchMachine = createWorkbenchMachine<WorkbenchSessionResponse, 'document'>(
  'document',
);
