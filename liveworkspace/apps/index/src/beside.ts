// A file made beside an item (liveworkspace/docs/specs/004-index/connected-tabs.md "A file made beside it" and "The
// Connect File wizard", its blueprint "Making beside it", Work Tracker 1281 and 1814): `POST /items/:id/beside` makes a
// new item of the person's own, from a template's offer or one of the wizard's kinds, through its app's template door,
// as a kit's part is made; puts it where the host is when the person may make files there; then connects it in the
// host's tab as Connect File does. Only on the person's own press: nothing here runs by itself.

import {
  BESIDE_KINDS,
  BESIDE_OFFERS,
  besideName,
  besideTitle,
  isBesideKindInput,
  readBesideInput,
  type App,
  type BesideInput,
} from '@liveworkspace/index-client';
import { accessTo } from './access';
import { callAppForJson } from './app-calls';
import { makeOnce } from './attempts';
import { scopeOf, type Person } from './auth';
import { isId } from './codec';
import { KIT_CREATE_TIMEOUT_MS } from './config';
import { connectTo, hostForConnect, isDelegate } from './connections';
import type { RouteContext } from './context';
import { askNewOrganisation, movedCourseStatements } from './courses';
import { touchItem } from './drive';
import type { Env } from './env';
import { eventStatements } from './events';
import { FOLDER_IN, getFolderRow } from './folders';
import { badRequest, forbidden, json, notFound, readObject, unauthorized } from './http';
import { overRunLimit } from './kits';
import { isInOwnSpace } from './my-work';
import { tellPictures } from './picture-moves';
import { drainTombstonesSoon, purgeRows } from './purge';
import { getItemRow, type ItemRow } from './rows';

// What the template door is asked to make: its app, template and name.
type Ask = { app: App; template: string; name: string };

function askOf(input: BesideInput, hostTitle: string): Ask {
  if (!isBesideKindInput(input)) {
    const offer = BESIDE_OFFERS[input.offer];
    return { app: offer.app, template: offer.template, name: besideTitle(hostTitle, offer) };
  }
  const kind = BESIDE_KINDS[input.kind];
  return {
    app: kind.app,
    template: input.template ?? kind.templates[0]!.id,
    name: input.name ?? besideName(hostTitle, kind.noun),
  };
}

// Where the new file lands: the host's team and folder when the person may make files there (they own the host, or
// are a joined member of its team, never only a link's visitor); else the top of their own My Work.
export async function besidePlace(
  env: Env,
  person: Person,
  host: ItemRow,
): Promise<{ teamId: string | null; folderId: string | null }> {
  const own = await accessTo(env, host, { person, share: null });
  if (own instanceof Response || own.via === 'link') return { teamId: null, folderId: null };
  if (isInOwnSpace(host, person)) return { teamId: null, folderId: host.folder_id };
  // Somebody else's still in the old form takes only what is its owner's.
  if (host.team_id === null) return { teamId: null, folderId: null };
  return { teamId: host.team_id, folderId: host.folder_id };
}

// The made item moved into the host's team and folder, as a move does: its scope, a `moved` event in the team's
// audit log, and the owner's Drive mirror told it left their own space.
async function placeInTeam(
  ctx: RouteContext,
  made: ItemRow,
  teamId: string,
  folderId: string | null,
): Promise<void> {
  const { env } = ctx;
  const db = env.INDEX_DB;
  const folderName = folderId ? ((await getFolderRow(env, folderId))?.name ?? null) : null;
  const now = Date.now();
  await db.batch([
    db
      .prepare(`UPDATE items SET team_id = ?, scope = ?, folder_id = ${FOLDER_IN} WHERE id = ?`)
      .bind(
        teamId,
        scopeOf(made.owner_id, teamId),
        folderId,
        scopeOf(made.owner_id, teamId),
        made.id,
      ),
    ...eventStatements(db, {
      itemId: made.id,
      type: 'moved',
      actorId: made.owner_id,
      detail: { folderName, teamId, fromTeamId: made.team_id },
      at: now,
      auditTeams: [made.team_id, teamId],
    }),
    // What its app pushed while it was the person's own asked no team: its courses are asked of this one.
    ...movedCourseStatements(db, [made.id], teamId),
  ]);
  ctx.waitUntil(
    askNewOrganisation(env, [made.id], teamId).catch((err: unknown) =>
      console.warn('[index] moved courses not asked', { error: String(err) }),
    ),
  );
  // A template's own pictures come with it.
  ctx.waitUntil(tellPictures(env));
  touchItem(ctx.drive, made, made.id);
}

// A starter made a moment ago, gone for good: nothing is left behind when what follows it fails.
async function takeAway(ctx: RouteContext, made: ItemRow, actorId: string): Promise<void> {
  await purgeRows(ctx.env, [{ id: made.id, app: made.app }], Date.now(), { actorId });
  ctx.waitUntil(drainTombstonesSoon(ctx.env, [made.id]));
}

export async function makeBeside(ctx: RouteContext, hostId: string): Promise<Response> {
  const { request, env, caller } = ctx;
  if (request.method !== 'POST') return notFound();
  const person = caller.person;
  if (!person) return unauthorized();
  // Agents make items through their own apps; a guest cannot keep the file it would make.
  if (isDelegate(person)) return forbidden();
  if (person.kind === 'guest') return forbidden('sign_in_required');
  const limited = await overRunLimit(env, `beside:${person.id}`);
  if (limited) return limited;
  const input = readBesideInput(await readObject(request));
  if (!input) return badRequest();

  const host = await hostForConnect(ctx, person, hostId);
  if (host instanceof Response) return host;
  const ask = askOf(input, host.title);
  const place = await besidePlace(env, person, host);
  // The door makes the person's own item: in the host's folder when that is in their own space, else at the top.
  // The new tab's id names the attempt: the browser keeps it while the person tries again.
  const { answer: res, resumed } = await makeOnce(
    env,
    person,
    ask.app,
    ['beside', hostId, ask.template, isBesideKindInput(input) ? (input.name ?? null) : input.offer],
    input.tabId,
    (named) =>
      callAppForJson(
        env,
        ask.app,
        '/items/from-template',
        {
          owner: person.id,
          folderId: place.teamId === null ? place.folderId : null,
          name: ask.name,
          template: ask.template,
          ...named,
        },
        KIT_CREATE_TIMEOUT_MS,
      ),
  );
  const id = res.ok ? res.body.id : undefined;
  const made = isId(id) ? await getItemRow(env, id) : null;
  if (
    !made ||
    made.owner_id !== person.id ||
    made.app !== ask.app ||
    made.trashed_at !== null ||
    made.archived_at !== null
  ) {
    console.warn('[beside] file not made', {
      app: ask.app,
      error: res.ok ? 'invalid_item' : res.error,
    });
    return json({ error: 'unavailable' }, { status: 503 });
  }

  let target = made;
  // Somebody with no space of their own has it in their default one (new-file-place.ts). An earlier try may have placed it.
  const elsewhere = isInOwnSpace(made, person) || (!resumed && made.team_id !== place.teamId);
  if (place.teamId !== null && elsewhere) {
    try {
      await placeInTeam(ctx, made, place.teamId, place.folderId);
    } catch (error) {
      console.warn('[beside] not placed', { error: String(error) });
      if (!resumed) await takeAway(ctx, made, person.id);
      return json({ error: 'unavailable' }, { status: 503 });
    }
    target = {
      ...made,
      team_id: place.teamId,
      scope: scopeOf(made.owner_id, place.teamId),
      folder_id: place.folderId,
    };
  }

  const answer = await connectTo(ctx, person, host, target, input);
  // Refused (the host's or the file's limits): the starter made a moment ago goes for good, so a refusal leaves nothing
  // behind. One an earlier try made stays: the person may have opened it since.
  if (answer.status !== 201 && !resumed) await takeAway(ctx, made, person.id);
  console.info('[beside] made', {
    what: isBesideKindInput(input) ? input.kind : input.offer,
    team: place.teamId !== null,
    status: answer.status,
  });
  return answer;
}
