// Which database a request about a kept diagram runs on (docs/specs/027-repositories/github-diagrams.md "Read only, on
// the server"). A diagram that is not kept takes the first line and nothing here changes. For a kept one a write is
// content unless it is on the short list below, so a route added later is refused until someone says otherwise, and
// the guard under every statement (keep-guard.ts) holds whatever this list gets wrong.
import { json } from '../../responses';
import type { DocumentEnv } from '../../types';
import type { RouteIdentity } from '../document-route';
import type { DocumentRoom } from '../document-room';
import { holderEnvOf, keepEnvOf } from './keep-env';
import { isKeptInGithub } from './keep-guard';
import { KEPT_MESSAGE } from './keep-room';

type Kind = 'read' | 'comment' | 'filing' | 'content';

// Writes that are not content: a rule's own settings, the Community post, this feature's own moves.
const FILING = new Set(['automations', 'community', 'github']);

/** What a request does to a diagram, by its method and path (`/api/documents/<id>/…`). */
export async function kindOfRequest(request: Request): Promise<Kind> {
  if (request.method === 'GET' || request.method === 'HEAD') return 'read';
  // '', 'api', 'documents', the id, then what is asked for.
  const [door, second, verb, last] = new URL(request.url).pathname.split('/').slice(4);
  if (door === 'comments' || (door === 'tabs' && second && verb === 'comments')) return 'comment';
  if (door === undefined || door === '')
    // The diagram itself: its name is filing, and everything else a save may carry is content.
    return request.method === 'PUT' && (await renamesOnly(request)) ? 'filing' : 'content';
  if (FILING.has(door)) return 'filing';
  // Taking, naming and deleting a snapshot; never its restore.
  if (door === 'snapshots') return verb === undefined ? 'filing' : 'content';
  // An agent saying where it is, and a description written by AI, which stores nothing.
  if (door === 'tabs' && last === undefined && (verb === 'presence' || verb === 'ai-alt-text'))
    return 'filing';
  return 'content';
}

const CONTENT_FIELDS = ['tabs', 'tabIds', 'presentation', 'appendSlides'];

async function renamesOnly(request: Request): Promise<boolean> {
  try {
    const body: unknown = await request.clone().json();
    return (
      typeof body === 'object' &&
      body !== null &&
      !CONTENT_FIELDS.some((f) => (body as Record<string, unknown>)[f] !== undefined)
    );
  } catch {
    return false;
  }
}

export const keptInGithub = (): Response =>
  json({ error: 'kept_in_github', message: KEPT_MESSAGE }, { status: 423 });

/** The request answered by `answer` on the database it may write, or refused. */
export async function answerKept(
  room: DocumentRoom,
  request: Request,
  identity: RouteIdentity,
  answer: (env: DocumentEnv) => Promise<Response>,
): Promise<Response> {
  const env = room.requireEnv();
  if (!room.keep.get()) return guarded(room, () => answer(env));
  const kind = await kindOfRequest(request);
  if (kind === 'comment') return answer(keepEnvOf(room));
  if (kind !== 'content') return guarded(room, () => answer(env));
  if (!room.github.mayWrite(identity.owner)) return refuse(room);
  room.github.active();
  return guarded(room, () => answer(holderEnvOf(room, identity.owner!)));
}

function refuse(room: DocumentRoom): Response {
  console.info('[github-diagrams] refused', { documentId: room.documentId, why: 'kept' });
  return keptInGithub();
}

// A diagram locked while a write was in flight, or a write the list above took for something else.
async function guarded(room: DocumentRoom, answer: () => Promise<Response>): Promise<Response> {
  try {
    return await answer();
  } catch (err) {
    if (isKeptInGithub(err)) return refuse(room);
    throw err;
  }
}
