// The workbench page's states (docs/specs/013-workspace/blueprints/workbench-embeds.md "The workbench page"), shared by
// every editor and bound to this one's site scope.
import type { WorkbenchSessionResponse } from '@livesites/api-schema';
import {
  createWorkbenchMachine,
  type WorkbenchEventOf,
  type WorkbenchPhaseOf,
} from '@liveworkspace/workbench/lib/embed/workbench-machine';

export type WorkbenchPhase = WorkbenchPhaseOf<WorkbenchSessionResponse, 'site'>;
export type WorkbenchEvent = WorkbenchEventOf<WorkbenchSessionResponse, 'site'>;

export const workbenchMachine = createWorkbenchMachine<WorkbenchSessionResponse, 'site'>('site');
