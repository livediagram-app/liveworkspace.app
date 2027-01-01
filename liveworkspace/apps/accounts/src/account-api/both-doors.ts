// The account API's routes both doors answer, the session's and the bearer's (account-api.ts).

import { returnTeamsWork } from '../deleted-team-work.ts';
import type { Env } from '../env.ts';
import { sendTeamInviteEmail } from '../email.ts';
import { signupAppOf } from '../lifecycle.ts';
import { readOwnProfile, checkProfilePatch, writeProfile } from '../profiles.ts';
import { readSettings, isSettingsApp, writeSettings } from '../settings.ts';
import {
  type Actor,
  createTeam,
  updateTeam,
  deleteTeam,
  makeInviteLink,
  clearInviteLink,
  inviteMember,
  setMemberRole,
  removeMember,
  resendInvitation,
  answerInvitation,
  listMyTeams,
  listMyInvitations,
  getTeamAuthority,
  listMembers,
  currentInviteLink,
  myWorkOf,
  shareMyWork,
  spaceLimitOf,
} from '../teams.ts';
import { callOwnSpace } from '../own-spaces/services.ts';
import { tellOwnSpace, tellOwnSpaceSoon, tellUntoldOf } from '../own-spaces/tell.ts';
import { readDefaultSpace, setDefaultSpace } from '../teams/default-space.ts';
import { countFilesAt } from '../teams/ending.ts';
import { readOwnSpace, seeOwnSpaceName } from '../teams/own-space.ts';
import { inviteDaySpent, takeInviteEmails } from '../teams/invite-day.ts';
import { leavingSteps, stopBeforeLeaving } from '../teams/leaving.ts';
import { nudgeAboutPeople, pokeBilling } from '../billing-poke.ts';
import { apiTokenSource } from '@liveworkspace/api-schema/api-tokens';
import { tellTokenCreated } from '../token-created.ts';
import { listApiTokens, mintApiToken, cleanTokenName, revokeApiToken } from '../tokens.ts';
import { parseTimeZone } from '../send-window.ts';
import { reportServerEvent } from '../telemetry.ts';
import { endTokenWorkbench } from '../workbench/revoke.ts';
import { tellAssistantRevoked } from '../assistant-revoked.ts';
import { answer, error, json, readBody, type WaitUntil } from './http.ts';
import { type Reader, tellAdmins } from './shared.ts';
import { listMyOrganisations } from '../organisations/reads.ts';
import { askToAddTeam, moveTeamToNewOrganisation, pendingMoveOf } from '../organisations/moves.ts';
import { removeTeamFromOrganisation } from '../organisations/writes.ts';
import { readOrganisationInbox } from '../organisations/notices.ts';
import { organisationRoutes } from '../organisations/routes.ts';
import { readLogoBody, readTeamLogo, setTeamLogo } from '../space-logos.ts';

// Team·Removed's type for who went (removeMember), as the apps have always named it. Kept beside its one emit
// site: the telemetry scan (liveworkspace/apps/site emitter-scan.ts) reads a lookup table only from the same file.
const REMOVED_TYPES = { self: 'Self', invite: 'Invite', member: 'Member' } as const;

// --- API tokens, on both doors: the session's on liveworkspace.app, the bearer's in an app's Settings
// (liveworkspace/docs/specs/003-accounts/accounts.md "Every account setting in every app") ---

// GET lists the live ones, POST `{ name?, readOnly? }` makes one (the secret once), DELETE `/:id` revokes one and ends
// its workbench pairings. Counted under the app the owner signed up through. Null for a route that isn't one of these.
export async function tokenRoutes(
  request: Request,
  env: Env,
  owner: string,
  parts: string[],
  waitUntil: WaitUntil,
): Promise<Response | null> {
  const [section, id, sub] = parts;
  if (section !== 'tokens') return null;
  const { method } = request;
  const db = env.AUTH_DB;
  const home = () => signupAppOf(db, owner);
  if (!id && method === 'GET') return json({ tokens: await listApiTokens(db, owner) });
  if (!id && method === 'POST') {
    const body = await readBody(request);
    const token = await mintApiToken(db, owner, {
      name: cleanTokenName(body.name, 'API token'),
      readOnly: body.readOnly === true,
      // The consent and device pages say an MCP connection or a CLI's sign-in made it; Settings, by hand.
      source: apiTokenSource(body.source),
    });
    if (!token) return error(409, 'token_limit_reached');
    reportServerEvent(env, 'Token', 'Created', 'Manual', home);
    tellTokenCreated(env, owner, token, waitUntil);
    return json(token, 201);
  }
  if (id && !sub && method === 'DELETE') {
    if (!(await revokeApiToken(db, owner, id))) return error(404, 'not_found');
    // Its workbench pairings go with it (workbench/revoke.ts).
    await endTokenWorkbench(env, owner, id, waitUntil);
    // Its AI tool leaves the apps' plans, after the answer (assistant-revoked.ts).
    tellAssistantRevoked(env, owner, id, waitUntil);
    reportServerEvent(env, 'Token', 'Removed', null, home);
    return json({ id });
  }
  return null;
}

// --- The profile, on both doors: the session's on liveworkspace.app, the bearer's on an app's address and in the
// editors (liveworkspace/docs/specs/003-accounts/accounts.md "Profiles") ---

// GET answers the person's own profile, PATCH `{ name?, color?, showPicture?, timeZone? }` sets any of them (null
// clears a name or colour, and puts the time zone back to Automatic). Both answer it with their own picture, its
// switch and their time zone (OwnProfile). `?timeZone=`, the browser's zone the Settings panel sends, is noted for
// the send window as a session sighting is (never over a zone picked by hand; an unknown one is ignored), so an
// account seen only in an editor's Settings is timed by its own zone too. Null for a method that isn't one of these.
export async function profileRoute(
  request: Request,
  db: Env['AUTH_DB'],
  owner: string,
): Promise<Response | null> {
  const noted = parseTimeZone(new URL(request.url).searchParams.get('timeZone'));
  if (request.method === 'GET') {
    return json({ profile: await readOwnProfile(db, owner, noted) });
  }
  if (request.method === 'PATCH') {
    const checked = checkProfilePatch(await readBody(request), { timeZone: true });
    if (!checked.ok) return error(400, checked.error);
    const result = await writeProfile(db, owner, checked.patch, Date.now(), noted);
    return result.ok ? json({ profile: result.value }) : answer(result);
  }
  return null;
}

// --- Running teams, on both doors: the session's on liveworkspace.app, the bearer's on an app's address ---

// Making, running and leaving teams and answering invitations (liveworkspace/docs/specs/004-index/one-explorer.md "Teams are run in
// the Explorer"). The Explorer runs a team wherever it shows, so these answer the session on liveworkspace.app and
// the app's bearer alike. Null for a route that isn't one of these.
export async function teamRoutes(
  request: Request,
  env: Env,
  actor: Actor & { name: string },
  parts: string[],
  waitUntil: WaitUntil,
): Promise<Response | null> {
  const { method } = request;
  const db = env.AUTH_DB;
  const [section, id, sub, subId, action] = parts;
  // Team events are counted under the app the actor signed up through, found when the batch goes (telemetry.ts).
  const home = () => signupAppOf(db, actor.id);

  // They have seen what their space is called now (own-space.md "Its name").
  if (section === 'own-space' && id === 'name-seen' && !sub && method === 'POST') {
    await seeOwnSpaceName(db, actor.id);
    return json({ ok: true });
  }

  // Settings' Default Space, and the answer to being asked for one (ending-a-space.md "The default space").
  if (section === 'default-space' && !id && method === 'PUT')
    return answer(await setDefaultSpace(db, actor.id, (await readBody(request)).spaceId));

  // Sharing their own My Work, once they have accepted that whoever they add sees everything in it.
  if (section === 'my-work' && id === 'share' && !sub && method === 'POST') {
    const shared = await shareMyWork(db, actor, (await readBody(request)).accepted);
    if (shared.ok) reportServerEvent(env, 'Team', 'Shared', 'MyWork', home);
    return answer(shared);
  }

  if (section === 'teams') {
    if (!id) {
      if (method === 'GET') return myTeams(db, actor);
      if (method === 'POST') {
        const body = await readBody(request);
        const result = await createTeam(
          db,
          actor,
          body.name,
          Date.now(),
          body.organisation,
          body.organisationId,
          body.joinOrganisationId,
          body.onItsOwn,
        );
        if (result.ok) reportServerEvent(env, 'Team', 'Created', null, home);
        return answer(result, 201);
      }
    } else if (!sub) {
      if (method === 'PATCH') {
        const body = await readBody(request);
        const result = await updateTeam(db, actor, id, {
          name: body.name,
          organisation: body.organisation,
        });
        if (result.ok) reportServerEvent(env, 'Team', 'Changed', null, home);
        return answer(result);
      }
      if (method === 'DELETE') {
        const result = await deleteTeam(db, actor, id, Date.now(), {
          asked: await readBody(request),
          countFiles: countFilesAt(env),
          settleOwn: (person) => tellOwnSpace(db, callOwnSpace(env), person),
        });
        if (result.ok) {
          reportServerEvent(env, 'Team', 'Deleted', null, home);
          returnTeamsWork(env, [id], waitUntil);
          pokeBilling(env, waitUntil, { teams: [id] });
          tellUntoldOf(env, waitUntil, id);
        }
        return answer(result);
      }
    } else if (sub === 'organisation' && !subId && method === 'DELETE') {
      // Remove From Organisation: the team stands on its own; an organisation left with no team closes.
      const result = await removeTeamFromOrganisation(db, actor, id);
      // Whoever paid for it as that organisation's admin may be no part of it now. So for every move below.
      if (result.ok) pokeBilling(env, waitUntil, { teams: [id] });
      return answer(result);
    } else if (sub === 'organisation' && !subId && method === 'POST') {
      // Change Organisation (organisations.md "Changing a team's organisation"): a new one by name, or a request to one.
      const body = await readBody(request);
      if (body.organisationId !== undefined && body.organisationId !== null) {
        const asked = await askToAddTeam(db, actor, body.organisationId, id);
        // The organisation it left closes if it was its last team.
        if (asked.ok && asked.value.moved) pokeBilling(env, waitUntil, { teams: [id] });
        return answer(asked);
      }
      const moved = await moveTeamToNewOrganisation(db, actor, id, body.name);
      if (moved.ok) pokeBilling(env, waitUntil, { teams: [id] });
      return answer(moved, 201);
    } else if (sub === 'logo' && !subId && (method === 'PUT' || method === 'DELETE')) {
      // The team's square logo, its admins (and its organisation's) only (accounts.md "The team's logo").
      const logo = method === 'DELETE' ? null : ((await readLogoBody(request)) ?? undefined);
      return answer(await setTeamLogo(db, actor, id, logo));
    } else if (sub === 'invite-link' && !subId) {
      // The team's join link: on (or a new one, ending the old), and off. Admins only.
      if (method === 'POST') {
        const result = await makeInviteLink(db, actor, id, env.BETTER_AUTH_SECRET, env.BASE_URL);
        if (result.ok) reportServerEvent(env, 'Team', 'Shared', 'Link', home);
        return answer(result);
      }
      if (method === 'DELETE') {
        const result = await clearInviteLink(db, actor, id);
        if (result.ok) reportServerEvent(env, 'Team', 'Removed', 'Link', home);
        return answer(result);
      }
    } else if (sub === 'members' && subId && action === 'resend' && method === 'POST') {
      // An open invitation's email again, its 28 days started over (admins; not within 10 minutes of the last).
      if (!(await takeInviteEmails(env, actor.id))) return answer(inviteDaySpent());
      const result = await resendInvitation(db, actor, id, subId);
      if (!result.ok) return answer(result);
      reportServerEvent(env, 'Team', 'Changed', 'Invite', home);
      await sendTeamInviteEmail(env, {
        to: result.value.email,
        teamName: result.value.teamName,
        inviterName: actor.name,
        declineToken: result.value.declineToken,
        app: await signupAppOf(db, actor.id),
      }).catch((cause: unknown) => console.error('[teams] resent invite email failed', cause));
      return json(result.value.member);
    } else if (sub === 'members' && !action) {
      if (!subId) {
        if (method === 'GET') return teamMembers(db, env, actor, id);
        if (method === 'POST') {
          const body = await readBody(request);
          if (!(await takeInviteEmails(env, actor.id))) return answer(inviteDaySpent());
          const result = await inviteMember(
            db,
            actor,
            id,
            body.email,
            body.role,
            Date.now(),
            spaceLimitOf(env),
          );
          if (result.ok) {
            reportServerEvent(env, 'Team', 'Added', 'Member', home);
            await sendTeamInviteEmail(env, {
              to: result.value.member.email,
              teamName: result.value.teamName,
              inviterName: actor.name,
              declineToken: result.value.declineToken,
              app: await signupAppOf(db, actor.id),
            }).catch((cause: unknown) => console.error('[teams] invite email failed', cause));
            return json(result.value.member, 201);
          }
          return answer(result);
        }
      } else {
        if (method === 'PATCH') {
          const result = await setMemberRole(db, actor, id, subId, (await readBody(request)).role);
          if (result.ok) reportServerEvent(env, 'Team', 'Changed', 'Role', home);
          // Someone no longer an admin may have a checkout open for the space (billing-poke.ts).
          if (result.ok && result.value.role === 'member')
            waitUntil(
              db
                .prepare('SELECT userId FROM team_member WHERE id = ?')
                .bind(subId)
                .first<string>('userId')
                .then((userId) => (userId ? nudgeAboutPeople(env, [userId]) : undefined)),
            );
          return answer(result);
        }
        if (method === 'DELETE') {
          const result = await removeMember(
            db,
            actor,
            id,
            subId,
            Date.now(),
            stopBeforeLeaving(leavingSteps(env)),
            (await readBody(request)).defaultSpaceId,
          );
          if (result.ok && result.value.teamDeleted) returnTeamsWork(env, [id], waitUntil);
          if (!result.ok) return answer(result);
          const { ownSpaceOf, ...value } = result.value;
          reportServerEvent(env, 'Team', 'Removed', REMOVED_TYPES[value.removed], home);
          if (value.teamDeleted) pokeBilling(env, waitUntil, { teams: [id] });
          // Out of their own space, another id is theirs: the services hear at once.
          if (ownSpaceOf) tellOwnSpaceSoon(env, waitUntil, ownSpaceOf);
          return json(value);
        }
      }
    }
  }

  // Organisations (organisations.md "The API").
  if (section === 'organisations') {
    const moved: string[] = [];
    const answered = await organisationRoutes(request, env, actor, parts, (team) =>
      moved.push(team),
    );
    // Deleting one, or moving its last team into another, closes it.
    if (answered?.ok && method !== 'GET') pokeBilling(env, waitUntil, { teams: moved });
    // An admin removed may be the one whose card pays for it.
    if (answered?.ok && method === 'DELETE' && sub === 'admins' && subId)
      waitUntil(nudgeAboutPeople(env, [subId]));
    return answered;
  }

  if (
    section === 'invitations' &&
    id &&
    (sub === 'accept' || sub === 'decline') &&
    method === 'POST'
  ) {
    const result = await answerInvitation(
      db,
      actor,
      id,
      sub === 'accept',
      Date.now(),
      spaceLimitOf(env),
    );
    // Counted and told once, for an answer this request gave.
    if (result.ok && result.value.answered) {
      if (result.value.status === 'joined') reportServerEvent(env, 'Team', 'Joined', null, home);
      else reportServerEvent(env, 'Team', 'Declined', 'Invite', home);
      await tellAdmins(
        env,
        result.value.teamId,
        {
          teamName: result.value.teamName,
          responder: actor.email ?? actor.name,
          accepted: result.value.status === 'joined',
          app: result.value.inviterApp,
        },
        actor.id,
      );
    }
    if (result.ok) {
      const { answered: _answered, ...value } = result.value;
      return answer({ ok: true, value });
    }
    return answer(result);
  }
  return null;
}

// --- The reads both doors answer: the session's on liveworkspace.app, the bearer's on an app's address ---

async function myTeams(db: Env['AUTH_DB'], actor: Reader): Promise<Response> {
  const [teams, own, held, defaultSpace, myWork, invitations, organisations, organisationInbox] =
    await Promise.all([
      listMyTeams(db, actor.id),
      // Their own space (teams/own-space.ts), apart from the rest: a page that lists `teams` shows nothing twice.
      listMyTeams(db, actor.id, { own: true }),
      readOwnSpace(db, actor.id),
      readDefaultSpace(db, actor.id),
      // The same for a page from before own spaces, once other people are in it (accounts.md "Sharing My Work").
      myWorkOf(db, actor.id),
      listMyInvitations(db, actor.email),
      listMyOrganisations(db, actor.id),
      // What waits on them from organisations: requests to answer, and notices (organisations.md "Telling people").
      readOrganisationInbox(db, actor.id),
    ]);
  return json({
    teams,
    own: own[0]
      ? { ...own[0], renamed: held?.renamed_at != null && held.name_seen_at === null }
      : null,
    // They deleted or left their own and have not needed one since (ending-a-space.md): `own` null alone says not converted.
    noOwn: held !== null && !own[0],
    defaultSpace: { id: defaultSpace.id, ask: defaultSpace.ask },
    myWork,
    invitations,
    organisations,
    organisationInbox,
  });
}

async function teamMembers(
  db: Env['AUTH_DB'],
  env: Env,
  actor: Reader,
  id: string,
): Promise<Response> {
  // A team's member, or an admin of its organisation who entered it (organisations.md).
  const me = await getTeamAuthority(db, id, actor.id);
  if (!me) return error(404, 'not_found');
  const [members, inviteLink, pendingOrganisation, logo] = await Promise.all([
    listMembers(db, id),
    me.role === 'admin' ? currentInviteLink(db, id, env.BETTER_AUTH_SECRET, env.BASE_URL) : null,
    // The team's request to join an organisation, while it waits: shown on the team's page.
    pendingMoveOf(db, id),
    // Its square logo, drawn at the top of its page (accounts.md "The team's logo").
    readTeamLogo(db, id),
  ]);
  return json({
    team: {
      id,
      name: me.teamName,
      organisation: me.organisation,
      organisationId: me.organisationId,
      myRole: me.role,
      myMemberId: me.memberId,
      // Made for a person (own-space.md "The mark"): in no organisation, and not to be deleted yet.
      ...(me.madeForPerson ? { madeForPerson: true } : {}),
      // `organisation` when the reader is not in it and runs it as its organisation's admin.
      via: me.via,
      pendingOrganisation,
      logo,
    },
    members,
    // The join link admits anyone signed in, so only the admins see it.
    inviteLink,
  });
}

export async function sharedSettings(db: Env['AUTH_DB'], actor: Reader): Promise<Response> {
  const { all, updatedAt } = await readSettings(db, actor.id, null);
  return json({ all, updatedAt });
}

export async function appSettings(
  request: Request,
  db: Env['AUTH_DB'],
  actor: Reader,
  id: string,
): Promise<Response | null> {
  if (!isSettingsApp(id)) return error(404, 'not_found');
  if (request.method === 'GET') return json(await readSettings(db, actor.id, id));
  if (request.method === 'PATCH') {
    const result = await writeSettings(db, actor.id, id, { app: (await readBody(request)).app });
    return result.ok ? json(result.value) : answer(result);
  }
  return null;
}
