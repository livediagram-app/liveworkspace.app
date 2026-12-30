// A refused api call as both doors answer it: the api's own words when it has them, with the change it stopped at.
import { ApiError } from '@liveworkspace/api-client';
import { apiRefusalOf } from '../api-refusal';

export type SiteRefused = { ok: false; code: string; message: string; change?: number };

/** The refusal an error is; one that is no refusal (a server fault) is thrown on. */
export function refusedBy(err: unknown): SiteRefused {
  if (err instanceof ApiError && err.status < 500) {
    let body: { message?: unknown; change?: unknown } = {};
    try {
      body = JSON.parse(err.body) as typeof body;
    } catch {
      /* not JSON: the generic words */
    }
    if (err.code && typeof body.message === 'string')
      return {
        ok: false,
        code: err.code,
        message: body.message,
        ...(typeof body.change === 'number' ? { change: body.change } : {}),
      };
  }
  const known = apiRefusalOf(err);
  if (!known) throw err;
  return { ok: false, ...known };
}
