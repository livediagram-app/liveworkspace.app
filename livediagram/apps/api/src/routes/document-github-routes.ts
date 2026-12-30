// /api/documents/<id>/github (docs/specs/027-repositories/github-diagrams.md; blueprint "Doors"): where a kept
// diagram stands, for anyone who may read it, and its three moves, for a signed-in Editor of the whole diagram. An
// API token or a workbench session never moves it: it may edit as its person while they hold it, and that is all.
import type { GithubKeepError } from '@livediagram/api-schema';
import type { Tab } from '@livediagram/document';
import { logRefusal } from '@liveworkspace/api-kit/refusal-log';
import { getParticipant } from '../liveworkspace/profiles';
import { personStore } from '../person-client';
import { badRequest, forbidden, json, methodNotAllowed, notFound } from '../responses';
import type { KeepMoved } from '../document-room/github/keep-room';
import { gateGrant, readOptionalBody, type DocumentRouteContext } from './context';
import { tabForReader } from './tab-for-reader';

const STATUS: Record<GithubKeepError, number> = {
  github_sign_in: 409,
  github_no_push: 403,
  github_unavailable: 503,
  github_refused: 502,
  github_held: 409,
  github_file_problem: 409,
  github_not_holder: 409,
  github_busy: 409,
  kept_in_github: 423,
};

export async function handleDocumentGithubRoutes(
  ctx: DocumentRouteContext,
): Promise<Response | null> {
  const { segments, request } = ctx;
  if (segments[3] !== 'github' || segments.length > 5) return null;
  const res = await answer(ctx, segments[2]!, segments[4] ?? null);
  if (!res.ok)
    await logRefusal('[github-diagrams] refused', res, {
      documentId: segments[2],
      method: request.method,
      move: segments[4] ?? null,
    });
  return res;
}

async function answer(
  ctx: DocumentRouteContext,
  id: string,
  move: string | null,
): Promise<Response> {
  const { request, env } = ctx;
  const github = env.GITHUB_KEEP;
  if (!github) return notFound();
  // A Community visitor's link is a content-only pass: it opens nothing here.
  const grant = await gateGrant(ctx, id);
  if (!grant) return notFound();
  const owner = ctx.resolveOwner();
  const account = ctx.accountUserId !== null && !ctx.token && !ctx.workbench;
  const editor = grant.role === 'edit' && grant.tabScope === null;
  const view = async () => {
    if (!github.summary()) return null;
    const login =
      account && editor ? (await personStore(env, ctx.accountUserId!).githubAccount()).login : null;
    return github.view(id, { id: owner, editor, account, login });
  };
  if (move === null) {
    if (request.method !== 'GET') return methodNotAllowed();
    return json({ github: ctx.workbench ? null : await view() });
  }
  if (move !== 'unlock' && move !== 'lock' && move !== 'release') return notFound();
  if (request.method !== 'POST') return methodNotAllowed();
  if (!editor || !account || !owner) return forbidden();
  const body = await readOptionalBody(request);
  if (body.title !== undefined && typeof body.title !== 'string')
    return badRequest('invalid title');
  const profile = await getParticipant(env, owner);
  const person = { id: owner, name: profile?.name?.trim() || 'Someone' };
  let moved: KeepMoved;
  if (move === 'unlock') moved = await github.unlock(id, person);
  else if (move === 'release') moved = await github.giveUp(id, person);
  else {
    const documentOwnerId = ctx.grant?.owner ?? '';
    moved = await github.lock(id, person, typeof body.title === 'string' ? body.title : '', (tab) =>
      tabForReader<Tab>(tab, { owner, documentOwnerId, grant }),
    );
  }
  if (!moved.ok) {
    const { ok: _ok, error, ...rest } = moved;
    return json({ error, ...rest }, { status: STATUS[error] });
  }
  return json({ github: await view() });
}
