// The workbench page's states (docs/specs/013-workspace/blueprints/workbench-embeds.md "The workbench page"), shared by
// every editor and bound to this one's project scope.
import type { WorkbenchSessionResponse } from '@liveplanner/api-schema';
import {
  createWorkbenchMachine,
  type WorkbenchEventOf,
  type WorkbenchPhaseOf,
} from '@liveworkspace/workbench/lib/embed/workbench-machine';

export type WorkbenchPhase = WorkbenchPhaseOf<WorkbenchSessionResponse, 'project'>;
export type WorkbenchEvent = WorkbenchEventOf<WorkbenchSessionResponse, 'project'>;

export const workbenchMachine = createWorkbenchMachine<WorkbenchSessionResponse, 'project'>(
  'project',
);
