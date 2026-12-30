// Client confinement for a workbench session (docs/specs/013-workspace/blueprints/workbench-embeds.md "The editor in a
// workbench", WB16), shared by every editor and bound to this api's allow-list.
import {
  apiRouteLabel,
  isWorkbenchSessionFormat,
  workbenchRouteVerdict,
  type WorkbenchConfinementSession,
} from '@liveplanner/api-schema';
import { createWorkbenchConfinement } from '@liveworkspace/workbench/lib/embed/workbench-confinement';

export const {
  confinementRefusal,
  getWorkbenchConfinement,
  isWorkbenchConfined,
  noteWorkbenchResponse,
  setWorkbenchConfinement,
  subscribeWorkbenchSessionRefused,
  workbenchAllows,
} = createWorkbenchConfinement<WorkbenchConfinementSession>({
  apiRouteLabel,
  isWorkbenchSessionFormat,
  workbenchRouteVerdict,
});
