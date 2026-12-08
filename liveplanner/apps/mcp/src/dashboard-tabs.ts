// The tabs a Dashboard can show (docs/specs/026-plan/plan-agents.md "Making a dashboard"): what a tab holds, and every
// tab of a project read for add_tab, shared with the CLI's `tab add --dashboard`.
import {
  dashboardTabKind,
  projectDashboard as sharedProjectDashboard,
  type resolveDashboardInput,
  type DashboardInput,
} from '@liveplanner/agent-verbs';
import { buildDashboardTab } from '@liveplanner/templates';
import { clientFor } from './api';
import type { Env } from '@liveworkspace/mcp-kit/env';

// What a tab holds, read as the CLI reads it (@liveplanner/agent-verbs project-dashboard.ts).
export { dashboardTabKind };

// A dashboard named as an agent names it, resolved against the project's tabs and card types.
export function projectDashboard(
  env: Env,
  token: string,
  projectId: string,
  input: DashboardInput,
): Promise<ReturnType<typeof resolveDashboardInput>> {
  return sharedProjectDashboard(clientFor(env, token), projectId, input);
}

// The answer's note when a Dashboard's rows run past its 12 (docs/specs/026-plan/plan-agents.md "Making a
// dashboard": "anything past them is left off and the answer says so"); `dropped` is buildDashboardTab's count.
export function dashboardLeftOffNote(names: readonly { name: string; dropped: number }[]): {
  note?: string;
} {
  const cut = names.filter((d) => d.dropped > 0);
  if (cut.length === 0) return {};
  const said = cut.map(
    (d) =>
      `Dashboard "${d.name}" holds 12 rows: ${d.dropped} more ${d.dropped === 1 ? 'row was' : 'rows were'} left off.`,
  );
  return { note: `${said.join(' ')} Ask for fewer metrics, charts or notes to fit them.` };
}

// How many of a resolved Dashboard's rows past its 12 are left off when it is built.
export function dashboardRowsLeftOff(spec: Parameters<typeof buildDashboardTab>[2]): number {
  return buildDashboardTab('count', 'count', spec).dropped;
}
