// `/api/persons` and `/api/actions` (livemanage/docs/specs/015-api/api.md). The index says who may open whom and is asked on
// every request; the person's own object decides what that lets them do.
import {
  actionsOf,
  isBoard,
  isDay,
  readDetails,
  readFile,
  readName,
  type Level,
  type StoredRecord,
} from '@livemanage/people';
import {
  AGENT_HEADER,
  CLIENT_HEADER,
  type ActionDTO,
  type PersonDTO,
  type PersonSummary,
} from '@livemanage/api-schema';
import { teamsWithGrant, withSpaceTold } from '@liveworkspace/api-kit/redact-item';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { ownSpaceIdOf } from '@liveworkspace/api-schema/own-space';
import { purgeAtHeaders } from '@liveworkspace/api-schema/trash';
import {
  applyShareSignIn,
  archiveDoorOf,
  createItemGrant,
  dropRefusedCreate,
  forgetPutAwayGrant,
  itemAgentOf,
  listAskedOf,
  listAllFolders,
  listItemsAsked,
  listSharedAsked,
  moveDoorOf,
  putAwayGate,
  resolveItemGrant,
  sharedRowsOf,
  shareAccessOf,
  shareLinkAskedOf,
  shareSignInAskedOf,
  standingOfGrant,
  throughArchiveDoor,
  throughMoveDoor,
  type MoveDoor,
} from '@liveworkspace/index-app';
import { linkLevelOffered, type Item } from '@liveworkspace/index-client';
import { namesOf, profileOf, teamPeople } from '../accounts';
import { listenToPerson } from '../live/routes';
import { mayUsePhoto } from '../media';
import { INDEX_APP, indexService, type ItemGrant } from '../index-service';
import {
  badRequest,
  forbidden,
  json,
  noContent,
  notFound,
  PUT_AWAY_ANSWERS,
  signInRequired,
} from '../responses';
import type { Caller } from '@livemanage/person-file';
import { clientFor, grantCallerOf, roomOf, withIndex, type RouteContext } from './context';
import { draftFor } from './drafts';

const ID = /^[\w-]{1,200}$/;
const respond = (body: { error: string }, status: number) => json(body, { status });
type Fields = Record<string, unknown>;
const fieldsOf = async (request: Request) =>
  ((await request.json().catch(() => null)) ?? {}) as Fields;

export const summaryOf = (item: Item): PersonSummary => ({
  id: item.id,
  name: item.title,
  ownerId: item.ownerId,
  folderId: item.folderId,
  teamId: item.teamId,
  createdAt: item.createdAt,
  savedAt: item.updatedAt,
  records: typeof item.summary?.records === 'number' ? item.summary.records : 0,
});

/** Who is asking, as the person's object is told. A link narrowed to one tab opens nothing: a person has none. */
async function callerOf(ctx: RouteContext, personId: string, grant: ItemGrant): Promise<Caller> {
  const agent = itemAgentOf(ctx.request, ctx.token, { client: CLIENT_HEADER, agent: AGENT_HEADER });
  const level: Level | null =
    grant.tab !== null ? null : grant.owner === personId ? 'owner' : grant.level;
  // Asked for a write alone, which it is kept with: a read has no use for it.
  const name = ctx.request.method === 'GET' ? '' : (await profileOf(ctx.env, personId)).name;
  return {
    id: personId,
    name: name ?? 'Someone',
    agent: agent?.name ?? null,
    ...(agent ? { via: agent.via } : {}),
    level,
    team: withSpaceTold(
      { ownerId: grant.owner ?? '', teamId: grant.team },
      personId,
      teamsWithGrant(ctx.teams, grant),
    ).teamId,
  };
}

/** One request to a person's object, with `grant` for whoever is asking. */
async function askRoom(
  ctx: RouteContext,
  personId: string,
  id: string,
  grant: ItemGrant,
  request = ctx.request,
): Promise<Response> {
  const room = roomOf(ctx.env, id);
  const away = putAwayGate(await room.takeGrantStanding(standingOfGrant(grant)), PUT_AWAY_ANSWERS);
  if (away) {
    forgetPutAwayGrant(indexService, ctx.request, grantCallerOf(ctx), id, away);
    return away;
  }
  const name = await nameFor(ctx, id);
  if (name instanceof Response) return name;
  return room.route(id, request, {
    caller: await callerOf(ctx, personId, grant),
    belongs: { owner: grant.owner ?? '', team: grant.team },
    name,
  });
}

/** What the index calls someone, asked only for a file nobody has opened yet. A grant outlives a deleted person by up to
 *  a minute, so the index's own no is the answer: none is ever started again for someone it no longer lists. */
async function nameFor(ctx: RouteContext, id: string): Promise<string | Response> {
  if (await roomOf(ctx.env, id).started()) return '';
  let name = 'Untitled';
  const read = await withIndex(ctx, async (client) => {
    const { item } = await client.getItem(id, shareAccessOf(ctx.request));
    name = readName(item.title) ?? name;
    return noContent();
  });
  return read.ok ? name : read;
}

/** Only a human marks a part to share, so a file a token brings in comes with none marked. */
const unshared = (stored: StoredRecord): StoredRecord =>
  stored.record.kind === 'catchup'
    ? {
        ...stored,
        record: {
          ...stored.record,
          parts: stored.record.parts.map((part) => ({ ...part, shared: false })),
        },
      }
    : stored;

const titleOf = (name: string) => capStoredName(name, null, 'person') || name;

const isOwn = (teamId: unknown) => teamId === undefined || teamId === null || teamId === 'personal';

const isCallersOwn = ({ personId, teams }: RouteContext, teamId: string | null) =>
  teamId === null || teamId === ownSpaceIdOf(personId!, teams);

/** Whether a request's place is in the caller's own space: a folder alone may be any space's, so it is looked for. */
async function inOwnSpace(ctx: RouteContext, { teamId, folderId }: Fields): Promise<boolean> {
  if (!isOwn(teamId)) return false;
  if (typeof folderId !== 'string') return true;
  const client = clientFor(ctx);
  if (client instanceof Response) return false;
  return (await listAllFolders(client, 'personal')).some((folder) => folder.id === folderId);
}

/** What a token is told that would put someone where anyone else would read them, in the caller's own space too once
 *  others are in it. Null to go on. Someone out of the space named as theirs gets a new one, with nobody in it. */
async function readByOthers(ctx: RouteContext, place: Fields): Promise<Response | null> {
  if (!ctx.token) return null;
  if (!(await inOwnSpace(ctx, place))) return forbidden('needs_a_person');
  const me = ctx.personId!;
  const people = await teamPeople(ctx.env, ownSpaceIdOf(me, ctx.teams));
  if (!people) return json({ error: 'accounts_unavailable' }, { status: 503 });
  const inIt = people.flatMap((p) => (p.status === 'joined' && p.userId ? [p.userId] : []));
  return inIt.includes(me) && inIt.length > 1 ? forbidden('needs_a_person') : null;
}

/** To another folder, for the one MCP and scripts. Another space's people would read everything, so only a person, who is
 *  shown that first, moves someone there. */
function moveRoute(ctx: RouteContext, id: string, door: MoveDoor): Promise<Response> {
  const { request, url, personId, teams } = ctx;
  return withIndex(ctx, async (client) => {
    const team = url.searchParams.get('team');
    const body = door === 'move' ? await fieldsOf(request) : {};
    const asked = { client, itemId: id, personId: personId!, teams };
    const peopleOf = (spaceId: string) => teamPeople(ctx.env, spaceId);
    if (ctx.token) {
      const to = door === 'move' ? body.teamId : (team ?? undefined);
      const plan =
        to === undefined
          ? null
          : await throughMoveDoor({
              ...asked,
              door: 'plan',
              team: typeof to === 'string' ? to : 'personal',
              body: {},
              peopleOf,
            });
      if (plan && 'error' in plan) {
        const { status, ...refused } = plan;
        return json(refused, { status });
      }
      if (plan && 'move' in plan && plan.move.changesSpace) return forbidden('needs_a_person');
    }
    const done = await throughMoveDoor({ ...asked, door, team, body, peopleOf });
    if ('error' in done) {
      const { status, ...refused } = done;
      return json(refused, { status });
    }
    return json('move' in done ? done : { person: summaryOf(done.item) });
  });
}

async function createPerson(ctx: RouteContext, personId: string): Promise<Response> {
  const { env, request } = ctx;
  const body = await fieldsOf(request);
  const file = typeof body.file === 'string' ? readFile(body.file) : null;
  if (body.file !== undefined && !file) return badRequest('file');
  if (file && ctx.token) {
    file.records = file.records.map(unshared);
    if (isBoard(file.details.actionsTo)) file.details.actionsTo = null;
  }
  const refused = await readByOthers(ctx, body);
  if (refused) return refused;
  const name = readName(body.name) ?? (body.name === undefined ? (file?.name ?? null) : null);
  if (!name) return badRequest('name');
  const details = readDetails(body.details ?? {});
  if (!details.ok) return badRequest(details.why);
  // The scale is a plan's to allow, so it is set on the person once they exist.
  const { scale: _scale, ...given } = details.details;
  if (ctx.token && isBoard(given.actionsTo)) return forbidden('needs_a_person');
  const intoTeam = typeof body.teamId === 'string' && !isOwn(body.teamId) ? body.teamId : null;
  const space = { level: 'edit' as const, team: intoTeam };
  if (given.photo && !(await mayUsePhoto(ctx, personId, given.photo, space)))
    return badRequest('photo');
  // A file could name anyone's picture, so one the caller can't see is left behind.
  const brought = file?.details.photo;
  if (brought && !(await mayUsePhoto(ctx, personId, brought, space))) file.details.photo = null;
  const id = body.id ?? crypto.randomUUID();
  if (typeof id !== 'string' || !ID.test(id)) return badRequest('id');
  const caller = grantCallerOf(ctx);
  const title = titleOf(name);
  const made = await createItemGrant(
    indexService,
    env,
    request,
    caller,
    id,
    {
      title,
      ...(typeof body.folderId === 'string' ? { folderId: body.folderId } : {}),
      ...(intoTeam ? { teamId: intoTeam } : {}),
      agent:
        itemAgentOf(request, ctx.token, { client: CLIENT_HEADER, agent: AGENT_HEADER }) ??
        undefined,
    },
    respond,
  );
  if (made instanceof Response) return made;
  // An id that is taken is refused, whoever has it.
  if (!made?.item) return json({ error: 'exists' }, { status: 409 });
  const { ownerId, teamId } = made.item;
  const started = await roomOf(env, id).create(
    id,
    { name: title, owner: ownerId, team: teamId, details: file ? {} : given },
    file ?? undefined,
  );
  if (!started) {
    await dropRefusedCreate(indexService, env, caller, id, 409);
    return json({ error: 'exists' }, { status: 409 });
  }
  const read = await askRoom(
    ctx,
    personId,
    id,
    made.grant,
    new Request(new URL(`/api/persons/${id}`, ctx.url)),
  );
  return read.ok ? json(await read.json(), { status: 201 }) : read;
}

/** Delete, copy, a move and the share link are the index's own. */
function indexRoute(ctx: RouteContext, id: string): Promise<Response> | null {
  const { request, segments, url } = ctx;
  const { method } = request;
  if (segments.length === 3 && method === 'DELETE')
    return withIndex(ctx, async (client) => {
      const permanent = ['1', 'true'].includes(url.searchParams.get('permanent') ?? '');
      return noContent(
        purgeAtHeaders(await client.deleteItem(id, { permanent, fromLive: !permanent })),
      );
    });
  const moving = moveDoorOf(segments, method);
  if (moving) return moveRoute(ctx, id, moving);
  if (segments.length !== 4 || method !== 'POST') return null;
  const door = archiveDoorOf(segments, method);
  if (door)
    return withIndex(ctx, async (client) => {
      const body = await fieldsOf(request);
      // Naming no place, or one in the space they are in, puts them in front of nobody new.
      const named = typeof body.teamId === 'string' || typeof body.folderId === 'string';
      const stays =
        !named ||
        !ctx.token ||
        (isCallersOwn(ctx, (await client.getItem(id)).item.teamId) &&
          (await inOwnSpace(ctx, body)));
      const refused = stays ? null : await readByOthers(ctx, body);
      if (refused) return refused;
      const item = await throughArchiveDoor(client, door, id, body);
      return 'error' in item ? json(item, { status: 400 }) : json({ person: summaryOf(item) });
    });
  if (segments[3] === 'copy')
    return withIndex(ctx, async (client) => {
      const title = readName((await fieldsOf(request)).name);
      if (ctx.token) {
        const { item: from } = await client.getItem(id, shareAccessOf(request));
        // A link's copy goes to the caller's own space. Any other stays where it is.
        const refused = from.sharedVia === null ? null : await readByOthers(ctx, {});
        if (refused) return refused;
      }
      const { item } = await client.copyItem(id, title ? { title } : {}, shareAccessOf(request));
      return json(summaryOf(item), { status: 201 });
    });
  if (segments[3] === 'share' && ctx.token) return Promise.resolve(forbidden('needs_a_person'));
  if (segments[3] === 'share')
    return withIndex(ctx, async (client) => {
      const body = await fieldsOf(request);
      const asked = shareLinkAskedOf(body);
      if ('error' in asked) return json(asked, { status: 400 });
      const { level } = asked.link;
      if (level && !linkLevelOffered(INDEX_APP, level))
        return json({ error: 'level_not_offered' }, { status: 400 });
      const rule = shareSignInAskedOf(body);
      if ('error' in rule) return json(rule, { status: 400 });
      const signIn = await applyShareSignIn(client, id, rule.rule);
      const { link } = await client.createShareLink(id, asked.link);
      return json({ link, ...(signIn ? { signIn } : {}) }, { status: 201 });
    });
  return null;
}

export async function handlePersons(ctx: RouteContext): Promise<Response> {
  const { request, segments, personId } = ctx;
  if (!personId) return signInRequired();
  const [, , id] = segments;
  if (id === undefined || id === '') {
    if (request.method === 'POST') return createPerson(ctx, personId);
    if (request.method !== 'GET') return notFound();
    const asked = listAskedOf(ctx.url.searchParams);
    if ('error' in asked) return json(asked, { status: 400 });
    return withIndex(ctx, async (client) => {
      if (!asked.shared)
        return json({
          persons: (await listItemsAsked(client, INDEX_APP, asked)).map(summaryOf),
        });
      // Who others shared with the caller: who they are, whose file it is and what the caller may do (privacy.md).
      const shared = await listSharedAsked(client, INDEX_APP, asked);
      const names = (ids: readonly string[]) => namesOf(ctx.env, ids);
      return json({ persons: await sharedRowsOf(shared, summaryOf, names) });
    });
  }
  if (!ID.test(id)) return notFound();
  const filed = indexRoute(ctx, id);
  if (filed) return filed;
  const grant = await grantFor(ctx, id);
  if (grant instanceof Response) return grant;
  if (request.method === 'POST' && segments[3] === 'live' && segments.length === 4)
    return listenToPerson(ctx, id, grant);
  let renames = false;
  if (request.method === 'PATCH' && segments.length === 3) {
    const { details, name } = await fieldsOf(request.clone());
    renames = name !== undefined;
    const photo = (details as { photo?: unknown } | undefined)?.photo;
    if (typeof photo === 'string' && !(await mayUsePhoto(ctx, personId, photo, grant)))
      return json({ error: 'invalid', field: 'photo' }, { status: 400 });
  }
  if (request.method === 'POST' && segments[3] === 'drafts' && segments.length === 4)
    return draftFor(ctx, personId, id, grant, () =>
      askRoom(ctx, personId, id, grant, new Request(new URL(`/api/persons/${id}`, ctx.url))),
    );
  const response = await askRoom(ctx, personId, id, grant);
  if (renames && response.ok) {
    // The Explorer's name is the index's own copy.
    const { name } = await response.clone().json<{ name: string }>();
    const client = indexService.clientFor(ctx.env, grantCallerOf(ctx));
    ctx.waitUntil(
      Promise.resolve(client?.updateItem(id, { title: titleOf(name) })).catch((error: unknown) =>
        console.warn('[persons] name not told to the index', { error: String(error) }),
      ),
    );
  }
  return response;
}

export async function grantFor(ctx: RouteContext, id: string): Promise<ItemGrant | Response> {
  const grant = await resolveItemGrant(
    indexService,
    ctx.env,
    ctx.request,
    grantCallerOf(ctx),
    id,
    respond,
  );
  if (grant instanceof Response) return grant;
  // A grant signed for someone else opens nothing for whoever sent it.
  if (grant?.sub !== ctx.personId) return notFound();
  // Its owner and team still hold a grant on someone in the Trash, which says so.
  return grant.trashed ? PUT_AWAY_ANSWERS.trashed() : grant;
}

/** `/api/share/<code>`: whose link it is, for someone signed in. What is in the file is asked for as theirs. */
export async function handleShare(ctx: RouteContext): Promise<Response> {
  const { request, segments, personId } = ctx;
  const code = segments[2];
  if (!code || segments.length !== 3 || request.method !== 'GET') return notFound();
  if (!personId) return signInRequired();
  return withIndex(ctx, async (client) => {
    const { item, level, tabId } = await client.resolveShare(
      code,
      request.headers.get('X-Share-Password'),
    );
    return tabId === null ? json({ id: item.id, name: item.title, level }) : notFound();
  });
}

const PEOPLE_AT_ONCE = 6;
const PEOPLE_MOST = 100;

/** One list of every action agreed with everyone the caller can open. Each file is opened as them, so what one won't
 *  show them isn't in it. `partial` says some were not read. */
export async function handleActions(ctx: RouteContext): Promise<Response> {
  const { request, segments, personId, url } = ctx;
  if (segments.length !== 2 || request.method !== 'GET') return notFound();
  if (!personId) return signInRequired();
  const only = url.searchParams.get('person');
  const status = url.searchParams.get('status') ?? 'open';
  const today = url.searchParams.get('today') ?? new Date().toISOString().slice(0, 10);
  if (!['open', 'done', 'all'].includes(status) || !isDay(today))
    return badRequest('status or today');
  const asked = listAskedOf(new URLSearchParams());
  if ('error' in asked) return json(asked, { status: 400 });
  return withIndex(ctx, async (client) => {
    // The index hears of a file's first record a moment after it is saved, so one it says is empty is read too, last.
    const everyone = (await listItemsAsked(client, INDEX_APP, asked))
      .filter((item) => only === null || item.id === only)
      .toSorted((a, b) => Number(summaryOf(b).records > 0) - Number(summaryOf(a).records > 0));
    const read = everyone.slice(0, PEOPLE_MOST);
    const actions: ActionDTO[] = [];
    let unread = everyone.length - read.length;
    const readOne = async (id: string) => {
      const grant = await grantFor(ctx, id);
      const response =
        grant instanceof Response
          ? grant
          : await askRoom(
              ctx,
              personId,
              id,
              grant,
              new Request(new URL(`/api/persons/${id}`, url)),
            );
      if (!response.ok) {
        unread += 1;
        return;
      }
      const { name, records } = await response.json<PersonDTO>();
      for (const row of actionsOf(records))
        if (status === 'all' || (status === 'done') === (row.action.doneOn !== null))
          actions.push({
            ...row,
            personId: id,
            personName: name,
            mine: row.action.assignee === personId,
          });
    };
    for (let at = 0; at < read.length; at += PEOPLE_AT_ONCE)
      await Promise.all(read.slice(at, at + PEOPLE_AT_ONCE).map((item) => readOne(item.id)));
    const due = (row: ActionDTO) => row.action.due ?? '~';
    actions.sort((a, b) => (due(a) < due(b) ? -1 : due(a) > due(b) ? 1 : 0));
    return json({ actions, partial: unread > 0 });
  });
}
