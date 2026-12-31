// `/api/account/organisations/…` on both doors (liveworkspace/docs/specs/003-accounts/organisations.md "The API"): the
// session's on liveworkspace.app and an app's bearer, as the team routes are.

import { leavingSteps, stopBeforeLeaving } from '../teams/leaving.ts';
import { setDomains } from './domains.ts';
import { sendTeamInviteEmail } from '../email.ts';
import { signupAppOf } from '../lifecycle.ts';
import { takeInviteEmails } from '../teams/invite-day.ts';
import { importPeople, readImportOptions, type ImportedInvitation } from './import.ts';
import { setOrganisationAiOff } from '../ai-keys/no-ai-scopes.ts';
import { nudgeCommunity, setOrganisationCommunityOff } from '../community-publishing.ts';
import type { Env } from '../env.ts';
import { newSpaceLimitOf, spaceLimitOf, type Actor } from '../teams.ts';
import { answer, error, json, readBody } from '../account-api/http.ts';
import { askToAddTeam } from './moves.ts';
import { searchOrganisations } from './names.ts';
import { dismissNotice } from './notices.ts';
import { readMergeChoices, readOrganisation } from './reads.ts';
import { readLogoBody, setOrganisationLogo } from '../space-logos.ts';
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
  // Told of each team that moved into this organisation from another place.
  onMoved: (teamId: string) => void = () => {},
): Promise<Response | null> {
  const { method } = request;
  const db = env.AUTH_DB;
  const [, id, sub, subId, action] = parts;
  // Search by name (organisations.md "Changing a team's organisation"): names and ids only, per person limited.
  if (id === 'search' && !sub && method === 'GET') {
    if (env.ORGANISATION_SEARCH_LIMITER) {
      const { success } = await env.ORGANISATION_SEARCH_LIMITER.limit({
        key: `search:${actor.id}`,
      });
      if (!success) return error(429, 'rate_limited');
    }
    return json(await searchOrganisations(db, new URL(request.url).searchParams.get('q') ?? ''));
  }
  // The person's own notices (organisations.md "Telling people").
  if (id === 'notices' && sub && subId === 'dismiss' && !action && method === 'POST') {
    return (await dismissNotice(db, actor.id, sub)) ? json({ ok: true }) : error(404, 'not_found');
  }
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
  // Restrict Members: the whole list of domains, its admins only (organisations.md).
  if (sub === 'domains' && !subId && method === 'PUT') {
    return answer(await setDomains(db, actor, id, (await readBody(request)).domains));
  }
  // Import From CSV: many people at once, checked first (organisations.md "Importing people from a CSV"), admins only.
  if (sub === 'import' && !subId && method === 'POST') {
    const body = await readBody(request);
    const options = readImportOptions(body);
    const result = await importPeople(
      db,
      actor,
      id,
      body.rows,
      options,
      (count) => takeInviteEmails(env, actor.id, count),
      Date.now(),
      { of: spaceLimitOf(env), ofNew: newSpaceLimitOf(env) },
    );
    if (!result.ok || !('invitations' in result.value)) return answer(result);
    const { invitations, ...done } = result.value;
    const emailsFailed = options.sendEmails ? await sendImportEmails(env, actor, invitations) : 0;
    return json({ ...done, emailsSent: options.sendEmails, emailsFailed });
  }
  // AI in Teams: AI off in every one of its teams' work, its admins only (organisations.md "AI in Teams").
  if (sub === 'ai-off' && !subId && method === 'PUT') {
    return answer(await setOrganisationAiOff(db, actor, id, (await readBody(request)).off));
  }
  // Community Publishing: off in every one of its teams, its admins only (organisations.md "Community publishing").
  if (sub === 'community' && !subId && method === 'PUT') {
    const set = await setOrganisationCommunityOff(db, actor, id, (await readBody(request)).off);
    if (set.ok) await nudgeCommunity(env, id);
    return answer(set);
  }
  // The organisation's square logo, its admins only (organisations.md "The organisation's logo").
  if (sub === 'logo' && !subId && (method === 'PUT' || method === 'DELETE')) {
    // A PUT always carries a logo: its `null` is no logo, never a removal.
    const logo = method === 'DELETE' ? null : ((await readLogoBody(request)) ?? undefined);
    return answer(await setOrganisationLogo(db, actor, id, logo));
  }
  if (sub === 'admins') {
    if (!subId && method === 'POST') {
      return answer(await addOrganisationAdmin(db, actor, id, (await readBody(request)).userId));
    }
    if (subId && !action && method === 'DELETE') {
      return answer(
        await removeOrganisationAdmin(
          db,
          actor,
          id,
          subId,
          Date.now(),
          stopBeforeLeaving(leavingSteps(env)),
        ),
      );
    }
    return null;
  }
  if (sub === 'teams') {
    if (!subId && method === 'POST') {
      const added = await addTeamToOrganisation(db, actor, id, (await readBody(request)).teamId);
      if (added.ok) onMoved(added.value.teamId);
      return answer(added);
    }
    if (subId && action === 'join' && method === 'POST') {
      return answer(await joinEnteredTeam(db, actor, id, subId, Date.now(), spaceLimitOf(env)));
    }
    return null;
  }
  if (sub === 'requests') {
    if (!subId && method === 'POST') {
      const body = await readBody(request);
      // A team asking in: its admins need not be in the organisation (Change Organisation's request).
      if (body.kind === 'add_team') {
        const asked = await askToAddTeam(db, actor, id, body.teamId);
        if (asked.ok && asked.value.moved) onMoved(String(body.teamId));
        return answer(
          asked.ok
            ? { ok: true, value: { id: asked.value.requestId, added: asked.value.moved } }
            : asked,
          201,
        );
      }
      return answer(await requestForOrganisation(db, actor, id, body.kind, body.teamId), 201);
    }
    if (subId && (action === 'accept' || action === 'refuse') && method === 'POST') {
      const answered = await answerOrganisationRequest(
        db,
        actor,
        id,
        subId,
        action === 'accept',
        Date.now(),
        spaceLimitOf(env),
      );
      if (answered.ok && action === 'accept') {
        const team = await db
          .prepare(`SELECT teamId FROM organisation_request WHERE id = ? AND kind = 'add_team'`)
          .bind(subId)
          .first<string>('teamId');
        if (team) onMoved(team);
      }
      return answer(answered);
    }
    return null;
  }
  // Merge Organisations' choices, with their counts: the other organisations the reader runs (admins of this one).
  if (sub === 'merge' && !subId && method === 'GET') {
    const choices = await readMergeChoices(db, id, actor.id);
    if (choices === 'admin_only') return error(403, 'admin_only');
    return choices ? json({ choices }) : error(404, 'not_found');
  }
  if (sub === 'merge' && !subId && method === 'POST') {
    return answer(await mergeOrganisations(db, actor, id, (await readBody(request)).from));
  }
  return null;
}

/** Emails sent at once by an import: a handful in flight, never a thousand, within the email service's limits. */
export const IMPORT_EMAIL_GROUP = 10;

/** Each imported invitation's email, IMPORT_EMAIL_GROUP at a time, as Invite People sends one. Answers how many failed:
 *  the invitation stands either way, seen when the person signs in. */
export async function sendImportEmails(
  env: Env,
  actor: Actor,
  invitations: readonly ImportedInvitation[],
): Promise<number> {
  const app = await signupAppOf(env.AUTH_DB, actor.id);
  let failed = 0;
  for (let at = 0; at < invitations.length; at += IMPORT_EMAIL_GROUP) {
    const sent = await Promise.allSettled(
      invitations.slice(at, at + IMPORT_EMAIL_GROUP).map((invite) =>
        sendTeamInviteEmail(env, {
          to: invite.email,
          teamName: invite.teamName,
          inviterName: actor.name ?? '',
          declineToken: invite.declineToken,
          app,
        }),
      ),
    );
    for (const s of sent) {
      if (s.status === 'rejected') {
        failed++;
        console.error('[organisations] import email failed', s.reason);
      }
    }
  }
  return failed;
}
