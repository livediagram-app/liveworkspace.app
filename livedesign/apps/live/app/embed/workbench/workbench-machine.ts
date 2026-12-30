// The workbench page's states (docs/specs/013-workspace/blueprints/workbench-embeds.md "The workbench page"), shared by
// every editor and bound to this one's design scope.
import type { WorkbenchSessionResponse } from '@livedesign/api-schema';
import {
  createWorkbenchMachine,
  type WorkbenchEventOf,
  type WorkbenchPhaseOf,
} from '@liveworkspace/workbench/lib/embed/workbench-machine';

export type WorkbenchPhase = WorkbenchPhaseOf<WorkbenchSessionResponse, 'design'>;
export type WorkbenchEvent = WorkbenchEventOf<WorkbenchSessionResponse, 'design'>;

export const workbenchMachine = createWorkbenchMachine<WorkbenchSessionResponse, 'design'>(
  'design',
);
