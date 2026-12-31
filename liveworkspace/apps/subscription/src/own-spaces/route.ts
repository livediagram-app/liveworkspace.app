// `POST /internal/own-space` (003-accounts/blueprints/own-space.md "The one call"): accounts converts someone's My Work to
// an ordinary space here, puts it back, counts it, or says which space is their own now.

import { isGuestSpace } from '@liveworkspace/api-schema/own-space';
import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { isOwnerScope, teamScope } from '@liveworkspace/subscription';
import type { Env } from '../env';
import { badRequest, json } from '../http';
import { convertOwnSpace, countOwnSpace, pointOwnSpace } from './convert';
import { putBackOwnSpace } from './put-back';
import { nameAtStripe } from './stripe-name';

const isSpaceId = (value: unknown): value is string =>
  typeof value === 'string' && isOwnerScope(teamScope(value));

export async function handleOwnSpace(
  env: Env,
  body: Record<string, unknown> | null,
  now: number,
): Promise<Response> {
  const { personId, ownSpaceId, op } = body ?? {};
  // A guest has no plan and no meter, so nothing of theirs is here to move.
  if (!isSpaceId(personId) || !isSpaceId(ownSpaceId) || isGuestSpace(myWorkId(personId)))
    return badRequest();
  // Nobody's own space is the one made for somebody else.
  const madeFor = myWorkOwner(ownSpaceId);
  if (madeFor !== null && madeFor !== personId) return badRequest();
  const db = env.SUBSCRIPTION_DB;
  switch (op) {
    case 'convert': {
      const counts = await convertOwnSpace(db, personId, ownSpaceId, now);
      return json({ ok: true, counts, stripe: await nameAtStripe(env, personId, now) });
    }
    case 'put_back': {
      const counts = await putBackOwnSpace(db, personId, now);
      return json({ ok: true, counts, stripe: await nameAtStripe(env, personId, now) });
    }
    case 'count':
      return json({ counts: await countOwnSpace(db, personId, now) });
    case 'point':
      await pointOwnSpace(db, personId, ownSpaceId, now);
      return json({ ok: true, counts: await countOwnSpace(db, personId, now) });
    default:
      return badRequest();
  }
}
