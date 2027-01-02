// GET /api/projects/:id/card-targets (docs/specs/015-api/api.md): the card types the plan's boards show, each with the
// columns its cards can be seen in, for another app that makes cards here (a livesites Contact form's Where Answers Go,
// Plan). An Editor of the whole plan's; anyone else is refused, as the plan's own write doors refuse them.
import { intakeBoardsOf, intakeTypesOf } from '../email-intake/intake-boards';
import { json, methodNotAllowed } from '../responses';
import { planTypesOf } from '../roadmap/roadmap-boards';
import { grantOn, missingProject, type PlanRouteContext } from './context';
import { getProject } from '../db';

export async function handleCardTargets(ctx: PlanRouteContext): Promise<Response | null> {
  const { segments, request } = ctx;
  if (segments[3] !== 'card-targets' || segments.length !== 4) return null;
  if (request.method !== 'GET') return methodNotAllowed();
  const projectId = segments[2]!;
  if (!(await getProject(ctx.env, projectId))) return missingProject(ctx, projectId);
  const grant = grantOn(ctx, projectId);
  if (!grant || grant.role !== 'edit' || grant.tabScope !== null || grant.community)
    return json({ error: 'needs_editor' }, { status: 403 });
  const types = await planTypesOf(ctx.env, projectId);
  const boards = await intakeBoardsOf(ctx.env, projectId, types);
  return json(
    { types: intakeTypesOf(boards, types) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
