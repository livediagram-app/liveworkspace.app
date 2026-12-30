// Making the Space behind a new Meeting (liveworkspace/docs/specs/004-index/item-calls.md "The room behind a new
// Meeting", Work Tracker 2073): the room the starter chose, whole and in one step, so everyone who presses Go to Space is
// in the same one; or the empty Space when that room can't be made, so a room never stops a call.

import { CALL_ROOM_FALLBACK, ITEM_CALL_APP, type CallRoom } from '@liveworkspace/index-client';
import { callAppForJson } from './app-calls';
import { CALL_ROOM_TIMEOUT_MS, KIT_CREATE_TIMEOUT_MS } from './config';
import type { Env } from './env';

type Asked = Readonly<Record<string, unknown>> & { readonly newId?: string };

/** livehuddle's template door asked for `room` opening as a Meeting, then, when that fails, for the empty Space. */
export async function makeCallRoom(
  env: Env,
  room: CallRoom,
  asked: Asked,
): Promise<Awaited<ReturnType<typeof callAppForJson>>> {
  // Both tries name one id, so a first that was made after all (its answer lost, or late) is the Space the second finds,
  // never a second Space left behind (packages/index-app import-item.ts).
  const { screen, ...rest } = asked;
  const body = { ...rest, opensAs: 'meeting', newId: asked.newId ?? crypto.randomUUID() };
  // The empty Space has no Screen, so it is asked for with nothing but its name: the plainest ask there is.
  const make = (template: CallRoom, timeoutMs: number) =>
    callAppForJson(
      env,
      ITEM_CALL_APP,
      '/items/from-template',
      { ...body, template, ...(screen && template !== CALL_ROOM_FALLBACK ? { screen } : {}) },
      timeoutMs,
    );
  if (room === CALL_ROOM_FALLBACK) return make(room, KIT_CREATE_TIMEOUT_MS);
  const made = await make(room, CALL_ROOM_TIMEOUT_MS);
  // 409: the id is spoken for (attempts.ts makeOnce tries the next one), which another template would not change.
  if (made.ok || made.error === 'status_409') return made;
  console.warn('[index] call room not made, using the empty Space', { room, error: made.error });
  return make(CALL_ROOM_FALLBACK, KIT_CREATE_TIMEOUT_MS);
}
