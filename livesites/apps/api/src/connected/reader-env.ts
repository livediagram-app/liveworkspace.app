// The connected-content reader as this api runs it (docs/specs/050-connected-content/blueprints/reads-and-publish.md
// "The reader"): the index and each source app over their service bindings, their public origins the fallback, asked
// with the person's own token, and their names through accounts. The fixed sources in a local run with
// CONNECTED_FIXTURES. Null for a caller with no token of their own (a guest, a link visitor, an API token).
import {
  connectedReader,
  fixtureReader,
  type ConnectedApp,
  type ConnectedReader,
} from '@liveworkspace/connected-content';
import { getParticipant } from '../accounts/profiles';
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
  return connectedReader({
    index: (path, init) => index(path, withToken(init)),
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
}
