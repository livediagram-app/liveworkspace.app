// Who is asking (liveworkspace/docs/specs/005-drive/drive.md "Who and what", "The service"):
//   - a person, by an accounts access token, checked offline against accounts' keys exactly as the index checks it
//     (issuer `${ACCOUNTS_URL}/api/auth`, any app API audience). A guest token is refused: a guest has no lasting
//     identity to attach a Google account to. So is anything else, an API token included;
//   - the index and accounts, each by its own key (DRIVE_KEY_INDEX, DRIVE_KEY_ACCOUNTS), compared in constant time.

import { matchesServiceKey, serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { createPersonVerifier } from '@liveworkspace/auth-client';
import { accountsUrl, audiences, type Env } from './env';

type Verify = ReturnType<typeof createPersonVerifier>;

// One verifier per issuer and audience list for the life of the isolate: it caches accounts' key set.
const verifiers = new Map<string, Verify>();

function verifierFor(env: Env): Verify | null {
  const list = audiences(env);
  if (list.length === 0) return null;
  const issuer = `${accountsUrl(env)}/api/auth`;
  const key = `${issuer} ${list.join(',')}`;
  let verify = verifiers.get(key);
  if (!verify) {
    verify = createPersonVerifier({ issuer, audience: list, keysFrom: env.ACCOUNTS });
    verifiers.set(key, verify);
  }
  return verify;
}

const bearerOf = (request: Request): string | null =>
  request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;

/** A space a person is in, as their token has it: `own`, the one that is their own (own-space.md), which a token from
 *  before they had one doesn't name. */
export type CallerSpace = { id: string; admin: boolean; own?: true };

/** Who a request's access token names, with the spaces it says they are in, or null: no token, a guest's, or one that
 *  doesn't check out. The spaces can be as old as the token: enough to know which to ask about, never who may act. */
export type Caller = { id: string; spaces: CallerSpace[] };

export async function callerOf(request: Request, env: Env): Promise<Caller | null> {
  const token = bearerOf(request);
  if (!token) return null;
  const verify = verifierFor(env);
  if (!verify) return null;
  const claims = await verify(token);
  if (claims?.kind !== 'account') return null;
  const spaces = (claims.teams ?? []).map((t) => ({
    id: t.id,
    admin: t.role === 'admin',
    ...(t.own ? { own: true as const } : {}),
  }));
  return { id: claims.userId, spaces };
}

/** Whether a request carries the key `name`, or its `_NEXT` while a rotation runs (none set: nobody does). */
export async function carriesKey(
  request: Request,
  env: Env,
  name: ServiceKeyName,
): Promise<boolean> {
  return matchesServiceKey(bearerOf(request), serviceKeys(env, name));
}

/** The keys the mirror receives. */
export type ServiceKeyName = 'DRIVE_KEY_INDEX' | 'DRIVE_KEY_ACCOUNTS';
