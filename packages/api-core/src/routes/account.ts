// /api/account: deleting an account, and the code emailed to confirm it. Each api's `routes/account.ts` binds this
// once.

import { bearerTokenOf } from '@liveworkspace/api-kit/request-auth';
import { confirmDeletionCode, requestDeletionCode } from '@liveworkspace/auth-client';
import { purgeOwnItems } from '@liveworkspace/index-app';
import type { App, IndexClient } from '@liveworkspace/index-client';
import type { ItemRouteContext } from './access';

type Credentials = Parameters<typeof requestDeletionCode>[0];

/** What deleting a person's data here answers: what went, or the refusal when some is left. */
export type WipedData = { deleted: object } | { remaining: object };

export type AccountRouteBindings<C extends ItemRouteContext<unknown>> = {
  json: (body: unknown, init?: ResponseInit) => Response;
  missingAuth: () => Response;
  notFound: () => Response;
  credentialsOf: (env: C['env']) => Credentials;
  /** Deletes what this app holds of the person. `ownSpace` is whether theirs is a space others may be in, whose items
   *  the index deletes itself. Idempotent: a second run finds nothing to remove. */
  wipe: (ctx: C, personId: string, ownSpace: boolean) => Promise<WipedData>;
  /** A parting confirmation, best-effort, after the rows are gone; null where this app sends no email. */
  farewell: (env: C['env'], email: string) => Promise<unknown> | null;
  /** The cookies that sign the browser out: the refresh token died with the account. */
  signedOutCookies: () => readonly string[];
};

export function createAccountRoutes<C extends ItemRouteContext<unknown>>(
  b: AccountRouteBindings<C>,
) {
  const { json, missingAuth, notFound } = b;
  const NO_STORE = { 'Cache-Control': 'no-store' };

  // Deleting the person's account: their data here, then their liveworkspace account, which closes it in every
  // liveworkspace app (docs/specs/014-identity/auth-and-guest-access.md "Deleting an account"). Signed-in only, because
  // the whole point is to wipe what belongs to a verified account.
  //
  // The data goes first. Were the account closed first and the data delete then to fail, nobody could sign in to
  // finish it; this way round a failure leaves a signed-in person who can try again.
  return async function handleAccount(ctx: C): Promise<Response> {
    const { request, env, segments, accountUserId, accountEmail } = ctx;
    if (segments[1] !== 'account') return notFound();
    const accessToken = bearerTokenOf(request.headers.get('Authorization'));
    // Being signed in is not enough to delete the account: the code emailed to it is. This asks for one.
    if (segments.length === 3 && segments[2] === 'deletion-code' && request.method === 'POST') {
      if (!accountUserId) return missingAuth();
      const sent = await requestDeletionCode(b.credentialsOf(env), accessToken);
      return json(sent.body, { status: sent.status, headers: NO_STORE });
    }
    if (segments.length !== 2 || request.method !== 'DELETE') return notFound();
    if (!accountUserId) return missingAuth();
    // The code is checked before anything is deleted, and the close below sends it again, where the accounts Worker
    // checks it once more and spends it.
    const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
    const confirmed = await confirmDeletionCode(b.credentialsOf(env), accessToken, body?.code);
    if (!confirmed.ok) {
      return json(confirmed.answer.body, { status: confirmed.answer.status, headers: NO_STORE });
    }
    const wiped = await b.wipe(ctx, accountUserId, confirmed.ownSpace);
    if ('remaining' in wiped) return json(wiped.remaining, { status: 409 });
    const { deleted } = wiped;
    try {
      await confirmed.closeAccount();
    } catch (err) {
      console.warn('[account] close_failed', err instanceof Error ? err.message : 'unknown');
      return json({ error: 'account_not_closed', deleted }, { status: 502 });
    }
    // docs/specs/014-identity/transactional-email.md.
    const told = accountEmail && ctx.waitUntil ? b.farewell(env, accountEmail) : null;
    if (told) ctx.waitUntil?.(told);
    const headers = new Headers(NO_STORE);
    for (const cookie of b.signedOutCookies()) headers.append('Set-Cookie', cookie);
    return json({ deleted }, { headers });
  };
}

/** The wipe of a product that keeps a person's items: their own, gone for good through the index (which has each
 *  item's Durable Object drop its content), ROOM_PURGE_CONCURRENCY at a time and at most 1,000 a run
 *  (@liveworkspace/index-app `purgeOwnItems`), then what else the app holds of them. Team items stay with the team. */
export const wipeOwnItems =
  <C extends ItemRouteContext<unknown>>(b: {
    app: App;
    /** The name the answer counts them under (`designs`). */
    collection: string;
    indexFor: (
      env: C['env'],
      caller: { kind: 'bearer'; token: string | null },
    ) => IndexClient | null;
    deleteAccount: (env: C['env'], personId: string) => Promise<unknown>;
  }) =>
  async (ctx: C, personId: string, ownSpace: boolean): Promise<WipedData> => {
    const client = b.indexFor(ctx.env, { kind: 'bearer', token: ctx.bearer ?? null });
    // Theirs is a space others may be in: the index deletes what goes, as accounts tells it.
    const purged =
      !client || ownSpace
        ? { count: 0, more: false }
        : await purgeOwnItems(client, b.app, ctx.accountUserId, ctx.teams);
    const { count, more } = purged;
    if (more) {
      const error = `${b.collection}_remaining`;
      return { remaining: { error, deleted: { [b.collection]: count, more } } };
    }
    await b.deleteAccount(ctx.env, personId);
    return { deleted: { [b.collection]: count } };
  };
