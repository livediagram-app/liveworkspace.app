// `POST /api/media/internal/own-space { personId, ownSpaceId, op }` (liveworkspace/docs/specs/003-accounts/blueprints/
// own-space.md "The one call"): accounts' word about a person's own space, which the index passes on with the key the two
// share.

import { isGuestSpace } from '@liveworkspace/api-schema/own-space';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { INDEX_ID_MAX } from '@liveworkspace/index-client';
import type { Env } from '../env';
import { badRequest, json, notFound, unauthorized } from '../http';
import { isIndexCaller } from '../picture-moves/run';
import {
  convertOwnSpace,
  countOwnSpace,
  openGallery,
  pointOwnSpace,
  putBackOwnSpace,
} from './convert';
import { endOwnSpace } from './end';

export const OWN_SPACE_PATH = '/internal/own-space';

const OPS = ['convert', 'put_back', 'count', 'point', 'end', 'open'] as const;
type Op = (typeof OPS)[number];
const isOp = (value: unknown): value is Op => (OPS as readonly unknown[]).includes(value);

const ID = new RegExp(`^[A-Za-z0-9_-]{1,${INDEX_ID_MAX}}$`);
const isId = (value: unknown): value is string => typeof value === 'string' && ID.test(value);
const PERSON = /^(user|guest)_/;

export async function handleOwnSpace(
  request: Request,
  env: Env,
  readJson: (request: Request) => Promise<unknown>,
): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isIndexCaller(request, env))) return unauthorized();
  const { personId, ownSpaceId, op, to } = ((await readJson(request)) ?? {}) as Record<
    string,
    unknown
  >;
  // `to`: the space the ended one's pictures go to with its person's files, null when they were deleted for good.
  const next = to ?? null;
  if (
    !isId(personId) ||
    !PERSON.test(personId) ||
    !isId(ownSpaceId) ||
    !isOp(op) ||
    (next !== null && !isId(next))
  )
    return badRequest('invalid_body');
  // A guest's pictures stay in each app's gallery for that guest, under a hash: there is nothing of theirs to convert,
  // and their id, which is what lets them in, is never kept here.
  const guest = isGuestSpace(myWorkId(personId));
  const answer: { ok: true; left?: number } = { ok: true };
  if (op === 'put_back') answer.left = guest ? 0 : await putBackOwnSpace(env, personId);
  else if (op === 'convert' && !guest) await convertOwnSpace(env, personId, ownSpaceId);
  else if (op === 'point' && !guest) await pointOwnSpace(env, personId, ownSpaceId);
  else if (op === 'open' && !guest) await openGallery(env, personId, ownSpaceId);
  else if (op === 'end' && !guest) await endOwnSpace(env, personId, ownSpaceId, next);
  const counts = await countOwnSpace(env, personId);
  if (op !== 'count') console.info('[media] own space', { op, ...counts, left: answer.left });
  return json(op === 'count' ? { counts } : { ...answer, counts });
}
