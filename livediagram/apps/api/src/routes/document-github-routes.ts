// /api/documents/<id>/github (docs/specs/027-repositories/github-diagrams.md; blueprint "Doors"): where a kept
// diagram stands, for anyone who may read it, what an editor had not saved when it locked, and its three moves, for a signed-in Editor of the whole diagram. An
// API token or a workbench session never moves it: it may edit as its person while they hold it, and that is all.
import type { GithubKeepError } from '@livediagram/api-schema';
import type { Tab } from '@livediagram/document';
import { logRefusal } from '@liveworkspace/api-kit/refusal-log';
import { keepIncluded } from '../github/keep-tier';
import { getParticipant } from '../liveworkspace/profiles';
import { personStore } from '../person-client';
import { badRequest, forbidden, json, methodNotAllowed, notFound } from '../responses';
import { readLateEdits } from '../document-room/github/keep-late';
import type { KeepMoved } from '../document-room/github/keep-room';
import { gateGrant, readBody, readOptionalBody, type DocumentRouteContext } from './context';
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
  github_needs_pro: 403,
  github_late: 409,
  kept_in_github: 423,
};

const LOCK_NEEDS_PRO =
  'This space is on Free now, so no pull request was opened. The diagram unlocks in a moment, and your edits stay here.';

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
  const wholeEdit = grant.role === 'edit' && grant.tabScope === null;
  // Signed out, an Editor by link can neither unlock nor be known, so they are told what a Viewer is.
  const editor = wholeEdit && ctx.accountUserId !== null;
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
  if (move === 'late') return late(ctx, id, { editor: wholeEdit, owner });
  if (move !== 'unlock' && move !== 'lock' && move !== 'release') return notFound();
  if (request.method !== 'POST') return methodNotAllowed();
  if (!editor || !account || !owner) return forbidden();
  const body = await readOptionalBody(request);
  if (body.title !== undefined && typeof body.title !== 'string')
    return badRequest('invalid title');
  // Its space went back to Free while somebody held it: no pull request is made, and it unlocks with their edits in it. An
  // unlock finds the same out for itself, from the sync it starts with.
  if (move === 'lock' && github.summary() && ctx.grant) {
    const included = await keepIncluded(env).of({ owner: ctx.grant.owner, team: ctx.grant.team });
    if (included?.yes === false) {
      github.lookAgain(id);
      return json({ error: 'github_needs_pro', message: LOCK_NEEDS_PRO }, { status: 403 });
    }
  }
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

// What an editor had not saved when the diagram shut under it, for History alone. Asked of the grant as it is now: a
// signed-out Editor by link had edits to lose as well, while a Participant, a Viewer, a token and a workbench session
// never open a version of the whole diagram.
const LATE_REFUSED: Record<'late' | 'full' | 'invalid' | 'too_large', string> = {
  late: 'The diagram locked too long ago to put these in History.',
  full: 'History already holds as many unsaved versions from this lock as it takes.',
  invalid: "These changes can't be read.",
  too_large: 'These changes are too large to keep in History.',
};

async function late(
  ctx: DocumentRouteContext,
  id: string,
  who: { editor: boolean; owner: string | null },
): Promise<Response> {
  if (ctx.request.method !== 'POST') return methodNotAllowed();
  if (!who.editor || !who.owner || ctx.token || ctx.workbench) return forbidden();
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const sent = readLateEdits(body);
  if (!sent) return badRequest('invalid edits');
  const profile = await getParticipant(ctx.env, who.owner);
  const kept = await ctx.env.GITHUB_KEEP!.late(
    id,
    { id: who.owner, name: profile?.name?.trim() || 'Someone', color: profile?.color ?? '' },
    sent,
  );
  if (kept === 'history' || kept === 'same' || kept === 'open') return json({ kept });
  return json(
    { error: 'github_late', message: LATE_REFUSED[kept] },
    { status: kept === 'too_large' ? 413 : STATUS.github_late },
  );
}
