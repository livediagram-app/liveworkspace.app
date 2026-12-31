// /api/projects/:id/tabs/:tabId/form-rounds (docs/specs/030-forms/forms.md "Survey rounds"): POST starts a round, PUT
// renames one. An Editor's of the whole plan: a link to one tab does not reach where the responses are, so it neither
// reads the Summary nor starts a round. Which rounds there are is on the form itself, for anyone who may read the tab.
import type { FormRoundRename, FormRoundStart } from '@liveplanner/api-schema';
import { getProject } from '../db';
import { renameFormRound, startFormRound } from '../forms/form-rounds';
import { forbidden, json, methodNotAllowed } from '../responses';
import {
  deniedOnTab,
  gateEdit,
  gateRead,
  grantOn,
  missingProject,
  readBody,
  requireOwner,
  type PlanRouteContext,
} from './context';
import { writer } from './item-route-kit';

const isRound = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1;
const bad = (error: string) => json({ error }, { status: 400 });

export async function handleFormRoundRoutes(ctx: PlanRouteContext): Promise<Response | null> {
  const { request, env, segments } = ctx;
  if (!(segments.length === 6 && segments[3] === 'tabs' && segments[5] === 'form-rounds'))
    return null;
  const projectId = segments[2]!;
  const tabId = segments[4]!;
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const doc = await getProject(env, projectId);
  if (!doc) return missingProject(ctx, projectId);
  if (!(await gateRead(ctx, projectId, doc.ownerId, doc.teamId, tabId)))
    return deniedOnTab(ctx, doc);
  if (!(await gateEdit(ctx, projectId, doc.ownerId, doc.teamId, tabId))) return forbidden();
  if (grantOn(ctx, projectId)?.tabScope) return forbidden();
  if (request.method !== 'POST' && request.method !== 'PUT') return methodNotAllowed();
  const read = await readBody(ctx);
  if (read instanceof Response) return read;
  const where = { projectId, tabId };
  let result;
  if (request.method === 'POST') {
    const { after, name } = read as Partial<FormRoundStart>;
    if (!isRound(after)) return bad('invalid_round');
    if (name !== undefined && typeof name !== 'string') return bad('invalid_name');
    result = await startFormRound(ctx, where, { after, name, by: await writer(ctx, owner) });
  } else {
    const { round, name } = read as Partial<FormRoundRename>;
    if (!isRound(round)) return bad('invalid_round');
    if (typeof name !== 'string') return bad('invalid_name');
    result = await renameFormRound(env, where, { round, name });
  }
  if (result.ok) return json(result.body, { status: request.method === 'POST' ? 201 : 200 });
  const { ok: _ok, status, ...body } = result;
  return json(body, { status });
}
