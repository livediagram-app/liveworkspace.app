// The ticket a page opens its socket with: a browser can't send headers on one. Sealed with the index's key, so nobody can
// make or change one, and good for one thing only (livemanage/docs/specs/015-api/api.md "Live updates").
import { openRoomTicket, sealRoomTicket } from '@liveworkspace/index-app';
import type { GrantClaims } from '@liveworkspace/index-client';
import type { Env } from '../types';
import type { Listener } from './listeners';

/** As long as the index's own grant lasts, so whoever loses access hears nothing for longer than they could read. */
export const LISTEN_MS = 10 * 60_000;
/** From being given the ticket to opening the socket. */
const JOIN_MS = 60_000;
const KIND = 'livemanage-live';

type Sealed = { kind: typeof KIND; to: string; at: number; code: string | null };

export const sealTicket = (env: Env, to: string, code: string | null, now: number) =>
  sealRoomTicket(env, JSON.stringify({ kind: KIND, to, at: now, code } satisfies Sealed), {
    pairing: null,
    cap: 'view',
  });

/** Who the ticket lets in to listen to `to`, or null for anyone else's, a late one, or one this app didn't seal. */
export async function openTicket(
  env: Env,
  ticket: string | null,
  to: string,
  now: number,
): Promise<Listener | null> {
  let sealed: Sealed | null = null;
  const opened = await openRoomTicket(
    {
      verifyGrant: async (_env, text) => {
        try {
          sealed = JSON.parse(text ?? '') as Sealed;
        } catch {
          return null;
        }
        return {} as GrantClaims;
      },
    },
    env,
    ticket,
    to,
  );
  // Only the seal says `cap`: words sent bare open nothing, whatever they claim.
  if (opened?.cap !== 'view' || opened.workbench) return null;
  const { kind, to: what, at, code } = sealed as unknown as Sealed;
  if (kind !== KIND || what !== to || now - at > JOIN_MS) return null;
  return { until: at + LISTEN_MS, code };
}
