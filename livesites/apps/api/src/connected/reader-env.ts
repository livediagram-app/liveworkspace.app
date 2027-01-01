// The connected-content reader as this api runs it (docs/specs/050-connected-content/blueprints/reads-and-publish.md
// "The reader"): the index and each source app over their service bindings, their public origins the fallback, asked
// with the person's own token, and their names through accounts. The fixed sources in a local run with
// CONNECTED_FIXTURES. Null for a caller with no token of their own (a guest, a link visitor, an API token).
import {
  connectedReader,
  fixtureReader,
  type ConnectedApp,
  type ConnectedReader,
  type ReaderDeps,
} from '@liveworkspace/connected-content';
import type { AuthorRead } from '@liveworkspace/index-client';
import { getParticipant } from '../accounts/profiles';
import { indexAppClient } from '../index-service';
import type { Env } from '../types';

const BINDING: Readonly<Record<ConnectedApp, keyof Env>> = {
  livedocuments: 'LIVEDOCUMENTS_API',
  liveknowledge: 'LIVEKNOWLEDGE_API',
  liveplanner: 'LIVEPLANNER_API',
  livedesign: 'LIVEDESIGN_API',
  livediagram: 'LIVEDIAGRAM_API',
};
const ORIGIN: Readonly<Record<ConnectedApp, keyof Env>> = {
  livedocuments: 'LIVEDOCUMENTS_API_ORIGIN',
  liveknowledge: 'LIVEKNOWLEDGE_API_ORIGIN',
  liveplanner: 'LIVEPLANNER_API_ORIGIN',
  livedesign: 'LIVEDESIGN_API_ORIGIN',
  livediagram: 'LIVEDIAGRAM_API_ORIGIN',
};

const trimmed = (origin: string | undefined) => origin?.trim().replace(/\/+$/, '') || null;

/** A fetch over a bound Worker, else the public origin, else a refusal the reader reads as "didn't answer". */
function via(binding: Fetcher | undefined, origin: string | null) {
  return async (path: string, init?: RequestInit): Promise<Response> => {
    if (binding) {
      try {
        return await binding.fetch(`https://binding${path}`, init);
      } catch {
        // A local run without the binding: the public origin.
      }
    }
    if (!origin) return new Response(null, { status: 503 });
    return fetch(`${origin}${path}`, init);
  };
}

export const connectedFixturesOn = (env: Pick<Env, 'CONNECTED_FIXTURES'>) =>
  env.CONNECTED_FIXTURES === 'true';

export function readerFor(env: Env, bearer: string | null | undefined): ConnectedReader | null {
  if (connectedFixturesOn(env)) return fixtureReader();
  if (!bearer) return null;
  const index = via(env.INDEX, trimmed(env.INDEX_ORIGIN));
  const withToken = (init?: RequestInit): RequestInit => {
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${bearer}`);
    return { ...init, headers };
  };
  return readerOver(env, (path, init) => index(path, withToken(init)));
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** The reader of a rule's author, for one run (liveworkspace/docs/specs/004-index/site-sources.md "Reading as the
 *  author"): each question the reader asks the index is one author read, which the index answers only while the author
 *  can edit the site and open the item, with a grant at View on that item alone. Only `sources`, what the site shows,
 *  and the articles in a folder it shows are ever asked for. Nothing of it outlives the run. */
export function authorReaderFor(
  env: Env,
  siteId: string,
  author: string,
  sources: readonly string[],
): ConnectedReader | null {
  if (connectedFixturesOn(env)) return fixtureReader();
  const client = indexAppClient(env);
  if (!client) return null;
  const shown = new Set(sources);
  const ask = (read: AuthorRead) => client.authorRead(siteId, author, read);
  return readerOver(env, async (path, init) => {
    const url = new URL(path, 'https://index');
    const grant = /^\/api\/index\/items\/([^/]+)\/grant$/.exec(url.pathname);
    if (grant) {
      const item = decodeURIComponent(grant[1]!);
      return shown.has(item) ? ask({ ask: 'grant', item }) : json({ error: 'not_found' }, 404);
    }
    if (url.pathname === '/api/index/items/lookup') {
      const { ids } = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as {
        ids?: string[];
      };
      return ask({ ask: 'lookup', items: (ids ?? []).filter((id) => shown.has(id)) });
    }
    const folder = url.pathname === '/api/index/items' ? url.searchParams.get('folder') : null;
    if (!folder || !shown.has(folder)) return json({ error: 'not_found' }, 404);
    const res = await ask({ ask: 'folder', folder });
    if (!res.ok) return res;
    // The articles in a folder the site shows are what it shows.
    const body = await res.json<{ items?: { id: string }[] }>();
    for (const item of body.items ?? []) shown.add(item.id);
    return json(body);
  });
}

/** Whether a person can open an item now, asked of the index as a rule's author is; `unknown` when it can't say. */
export async function personOpens(
  env: Env,
  siteId: string,
  person: string,
  item: string,
): Promise<'yes' | 'no' | 'unknown'> {
  if (connectedFixturesOn(env)) return 'yes';
  const client = indexAppClient(env);
  if (!client) return 'unknown';
  try {
    const res = await client.authorRead(siteId, person, { ask: 'grant', item });
    if (res.status >= 500) return 'unknown';
    const body = res.ok ? await res.json<{ grant?: unknown }>() : null;
    return typeof body?.grant === 'string' ? 'yes' : 'no';
  } catch {
    return 'unknown';
  }
}

/** A reader that reads each source once, so what a run compares is what it publishes. */
export function readOnce(reader: ConnectedReader): ConnectedReader {
  const reads = new Map<string, ReturnType<ConnectedReader['read']>>();
  return {
    ...reader,
    read: (source) => {
      const key = JSON.stringify(source);
      let read = reads.get(key);
      if (!read) reads.set(key, (read = reader.read(source)));
      return read;
    },
  };
}

const readerOver = (env: Env, index: ReaderDeps['index']): ConnectedReader =>
  connectedReader({
    index,
    app: (app, path, init) =>
      via(
        env[BINDING[app]] as Fetcher | undefined,
        trimmed(env[ORIGIN[app]] as string | undefined),
      )(path, init),
    names: async (ids) => {
      const out: Record<string, string> = {};
      await Promise.all(
        ids.map(async (id) => {
          const p = await getParticipant(env, id).catch(() => null);
          if (p?.name) out[id] = p.name;
        }),
      );
      return out;
    },
  });
