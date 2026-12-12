// `/api/account/organisations/…` on both doors (liveworkspace/docs/specs/003-accounts/organisations.md "The API"): the
// session's on liveworkspace.app and an app's bearer, as the team routes are.

import type { Env } from '../env.ts';
import type { Actor } from '../teams.ts';
import { answer, error, json, readBody } from '../account-api/http.ts';
import { readOrganisation } from './reads.ts';
import { isOrganisationId } from './shared.ts';
import {
  addOrganisationAdmin,
  addTeamToOrganisation,
  answerOrganisationRequest,
  deleteOrganisation,
  joinEnteredTeam,
  mergeOrganisations,
  removeOrganisationAdmin,
  renameOrganisation,
  requestForOrganisation,
} from './writes.ts';

export async function organisationRoutes(
  request: Request,
  env: Env,
  actor: Actor,
  parts: string[],
): Promise<Response | null> {
  const { method } = request;
  const db = env.AUTH_DB;
  const [, id, sub, subId, action] = parts;
  if (!isOrganisationId(id)) return error(404, 'not_found');

  if (!sub) {
    if (method === 'GET') {
      const page = await readOrganisation(db, id, actor.id);
      return page ? json(page) : error(404, 'not_found');
    }
    if (method === 'PATCH') {
      return answer(await renameOrganisation(db, actor, id, (await readBody(request)).name));
    }
    if (method === 'DELETE') return answer(await deleteOrganisation(db, actor, id));
    return null;
  }
  if (sub === 'admins') {
    if (!subId && method === 'POST') {
      return answer(await addOrganisationAdmin(db, actor, id, (await readBody(request)).userId));
    }
    if (subId && !action && method === 'DELETE') {
      return answer(await removeOrganisationAdmin(db, actor, id, subId));
    }
    return null;
  }
  if (sub === 'teams') {
    if (!subId && method === 'POST') {
      return answer(await addTeamToOrganisation(db, actor, id, (await readBody(request)).teamId));
    }
    if (subId && action === 'join' && method === 'POST') {
      return answer(await joinEnteredTeam(db, actor, id, subId));
    }
    return null;
  }
  if (sub === 'requests') {
    if (!subId && method === 'POST') {
      const body = await readBody(request);
      return answer(await requestForOrganisation(db, actor, id, body.kind, body.teamId), 201);
    }
    if (subId && (action === 'accept' || action === 'refuse') && method === 'POST') {
      return answer(await answerOrganisationRequest(db, actor, id, subId, action === 'accept'));
    }
    return null;
  }
  if (sub === 'merge' && !subId && method === 'POST') {
    return answer(await mergeOrganisations(db, actor, id, (await readBody(request)).from));
  }
  return null;
}
