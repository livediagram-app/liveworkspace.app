// Tests only: livemanage's api over people held in memory, answering by the rules the real one runs
// (@livemanage/person-file), so a tool is tested against what it would really be told.
import { createApiClient } from '@liveworkspace/api-client';
import type { ActionDTO } from '@livemanage/api-schema';
import { actionsOf, newDetails, readFile, type Level } from '@livemanage/people';
import { keptPerson, MemoryPerson, personRequest } from '@livemanage/person-file';
import type { OpContext } from './op';

export const HOST = 'https://www.livemanage.app';
export const TODAY = Date.UTC(2026, 11, 20, 9);
export const PRIYA = 'aaaa1111-0000-4000-8000-000000000001';
export const SAM = 'bbbb2222-0000-4000-8000-000000000002';
export const ME = 'user_me';
const EMPTY = { details: newDetails(), records: [], reviews: [], reminders: [], files: [] };

export function fakePeople({
  level = 'owner',
  reviews = 2,
}: { level?: Level; reviews?: number | null } = {}) {
  const people = new Map<string, MemoryPerson>();
  const trash = new Map<string, MemoryPerson>();
  const asked: { method: string; path: string; body: unknown }[] = [];
  let ids = 0;
  const newId = () => `cccc${String(++ids).padStart(4, '0')}-0000-4000-8000-000000000003`;
  const keep = (id: string, name: string) =>
    people.set(id, new MemoryPerson(keptPerson({ id, ownerId: ME }, { ...EMPTY, name }, TODAY)));
  keep(PRIYA, 'Priya Nair');
  keep(SAM, 'Sam Okafor');

  const summary = ({ kept: { head, records } }: MemoryPerson) => ({
    id: head.id,
    name: head.name,
    ownerId: head.ownerId,
    folderId: null,
    teamId: head.teamId,
    createdAt: head.createdAt,
    savedAt: head.savedAt,
    records: records.length,
  });
  const no = (status: number, error: string) => Response.json({ error }, { status });

  async function answer(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname
      .replace(/^\/api\//, '')
      .split('/')
      .map(decodeURIComponent);
    const text = await request.text();
    const body = (text ? JSON.parse(text) : undefined) as Record<string, unknown> | undefined;
    asked.push({ method: request.method, path: `/${path.join('/')}`, body });
    const [root, id = '', ...rest] = path;
    if (root === 'teams') return Response.json({ teams: [] });
    if (root === 'folders') return Response.json({ folders: [] });
    if (root === 'events') return new Response(null, { status: 204 });
    if (root === 'tokens') return Response.json({ accountId: ME, accountName: 'Olive' });
    if (root === 'trash') {
      const gone = trash.get(id);
      if (request.method === 'GET')
        return Response.json({
          trash: [...trash.values()].map((p) => ({ ...summary(p), trashedAt: TODAY })),
        });
      if (!gone) return no(404, 'not_found');
      people.set(id, gone);
      trash.delete(id);
      return new Response(null, { status: 204 });
    }
    if (root === 'actions') {
      const status = url.searchParams.get('status');
      const only = url.searchParams.get('person');
      const asked = [...people.values()].filter(({ kept }) => !only || kept.head.id === only);
      const actions: ActionDTO[] = asked.flatMap(({ kept }) =>
        actionsOf(kept.records)
          .filter(
            ({ action }) => status === 'all' || (status === 'done') === (action.doneOn !== null),
          )
          .map((row) => ({
            ...row,
            personId: kept.head.id,
            personName: kept.head.name,
            mine: row.action.assignee === ME,
          })),
      );
      return Response.json({ actions, partial: false });
    }
    // A share link, as the real door answers it: who it opens, and nothing from inside.
    if (root === 'share') return Response.json({ id: SAM, name: 'Sam Okafor', level });
    if (root !== 'persons') return no(404, 'not_found');
    if (!id && url.searchParams.get('shared') === '1')
      return Response.json({
        persons: [{ ...summary(people.get(SAM)!), role: 'view', ownerName: 'Olive' }],
      });
    if (!id) {
      if (request.method === 'GET')
        return Response.json({
          persons: [...people.values()]
            .map(summary)
            .filter(({ name }) =>
              name.toLowerCase().includes((url.searchParams.get('q') ?? '').toLowerCase()),
            ),
        });
      const file = readFile(String(body?.file));
      if (!file) return no(400, 'invalid');
      const made = String(body?.id);
      const store = new MemoryPerson(
        keptPerson({ id: made, ownerId: ME }, { ...file, name: String(body?.name) }, TODAY),
      );
      people.set(made, store);
      return Response.json(store.personFor({ id: ME }, level), { status: 201 });
    }
    const store = people.get(id);
    if (!store) return no(404, 'not_found');
    if (request.method === 'DELETE' && rest.length === 0) {
      trash.set(id, store);
      people.delete(id);
      return Response.json({ trashed: true });
    }
    if (rest[0] === 'archive' || rest[0] === 'unarchive')
      return Response.json({ person: summary(store) });
    const done = personRequest(
      store,
      { method: request.method, path: rest, body },
      { id: ME, name: 'Olive', agent: 'Claude', level },
      { now: TODAY, limits: { reviews, ownScale: false }, newId, keeper: 'Olive' },
    );
    return Response.json(done.body, { status: done.status });
  }

  const api = createApiClient({ baseUrl: `${HOST}/api`, headers: () => ({}), fetch: answer });
  const ctx: OpContext = { api, now: () => TODAY, newId, host: HOST };
  return { api, answer, ctx, asked, people, trash, file: (id = PRIYA) => people.get(id)!.kept };
}
