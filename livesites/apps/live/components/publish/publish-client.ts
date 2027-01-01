// The Publish panel's calls (docs/specs/040-publishing/blueprints/publish-api.md "Doors"), and the reader of a
// publish's NDJSON progress. A refusal comes back as a PublishRequestError carrying the server's body, so the panel
// says the server's own sentence.
import {
  PUBLISH_ERRORS,
  PUBLISH_EVENTS_TYPE,
  type PublishError,
  type PublishEvent,
  type PublishProblem,
  type PublishRefusal,
  type PublishStatus,
} from '@livesites/api-schema/publish';
import { API_BASE, apiFetch, apiHeaders } from '@/lib/api/core';

/** Who is asking: the session's participant id, and the share code a link visitor came by. */
export type PublishWho = { ownerId: string; shareCode: string | null };

export class PublishRequestError extends Error {
  readonly refusal: PublishRefusal;
  readonly status: number;
  constructor(status: number, refusal: PublishRefusal) {
    super(refusal.message);
    this.name = 'PublishRequestError';
    this.status = status;
    this.refusal = refusal;
  }
}

const isPublishError = (v: unknown): v is PublishError =>
  typeof v === 'string' && (PUBLISH_ERRORS as readonly string[]).includes(v);

/** A refusal read from any body: a server's own, or one made up for a body that says nothing useful. */
export function refusalOf(status: number, body: unknown): PublishRefusal {
  const b = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const error: PublishError = isPublishError(b.error)
    ? b.error
    : status === 401
      ? 'sign_in_required'
      : status === 403
        ? 'forbidden'
        : status === 404
          ? 'not_found'
          : status === 429
            ? 'publish_limited'
            : 'publish_failed';
  return {
    error,
    message: typeof b.message === 'string' && b.message ? b.message : '',
    ...(typeof b.reason === 'string' ? { reason: b.reason } : {}),
    ...(Array.isArray(b.problems) ? { problems: b.problems as PublishRefusal['problems'] } : {}),
    ...(typeof b.retryAfter === 'number' ? { retryAfter: b.retryAfter } : {}),
  };
}

export const publishBase = (siteId: string) =>
  `${API_BASE}/sites/${encodeURIComponent(siteId)}/publish`;

export async function publishCall<T>(
  who: PublishWho,
  url: string,
  init: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const res = await apiFetch(url, {
    method: init.method ?? 'GET',
    ...(init.signal ? { signal: init.signal } : {}),
    headers: await apiHeaders(who.ownerId, {
      share: who.shareCode,
      ...(init.body === undefined ? {} : { body: true }),
    }),
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new PublishRequestError(res.status, refusalOf(res.status, body));
  return body as T;
}

export const loadPublishStatus = (who: PublishWho, siteId: string) =>
  publishCall<PublishStatus>(who, publishBase(siteId));

/** The Contact forms whose plan its chooser can no longer edit, by section id (section-library.md "Who chose the
 *  plan"). */
export const loadContactReach = (who: PublishWho, siteId: string, signal?: AbortSignal) =>
  publishCall<{ unreachable: string[] }>(who, `${publishBase(siteId)}/contact-reach`, { signal });

export const rollBackTo = (who: PublishWho, siteId: string, buildId: string) =>
  publishCall<PublishStatus>(who, `${publishBase(siteId)}/rollback`, {
    method: 'POST',
    body: { buildId },
  });

export const unpublishSite = (who: PublishWho, siteId: string) =>
  publishCall<PublishStatus>(who, `${publishBase(siteId)}/unpublish`, { method: 'POST', body: {} });

export type NameCheck = { name: string; ok: boolean; reason?: string; message?: string };

export const checkAddress = (who: PublishWho, siteId: string, name: string) =>
  publishCall<NameCheck>(who, `${publishBase(siteId)}/address?name=${encodeURIComponent(name)}`);

export const changeAddress = (who: PublishWho, siteId: string, name: string) =>
  publishCall<PublishStatus>(who, `${publishBase(siteId)}/address`, {
    method: 'PUT',
    body: { name },
  });

export const setBadgeShown = (who: PublishWho, siteId: string, show: boolean) =>
  publishCall<PublishStatus>(who, `${publishBase(siteId)}/badge`, {
    method: 'PUT',
    body: { show },
  });

export const addDomain = (who: PublishWho, siteId: string, hostname: string) =>
  publishCall<PublishStatus>(who, `${publishBase(siteId)}/domain`, {
    method: 'POST',
    body: { hostname },
  });

export const checkDomain = (who: PublishWho, siteId: string) =>
  publishCall<PublishStatus>(who, `${publishBase(siteId)}/domain/check`, {
    method: 'POST',
    body: {},
  });

export const removeDomain = (who: PublishWho, siteId: string) =>
  publishCall<PublishStatus>(who, `${publishBase(siteId)}/domain`, { method: 'DELETE' });

/** Reads NDJSON lines from a stream, handing each parsed event on as it arrives. A line that does not parse is
 *  skipped. Answers the last event (a `done` or `failed`), or null when the stream ended without one. */
export async function readPublishEvents(
  stream: ReadableStream<Uint8Array>,
  onEvent: (event: PublishEvent) => void,
): Promise<PublishEvent | null> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffered = '';
  let last: PublishEvent | null = null;
  const take = (line: string) => {
    const text = line.trim();
    if (!text) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return;
    }
    if (typeof parsed !== 'object' || parsed === null || !('type' in parsed)) return;
    const event = parsed as PublishEvent;
    if (event.type === 'done' || event.type === 'failed') last = event;
    onEvent(event);
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffered += decoder.decode(value, { stream: true });
    let at = buffered.indexOf('\n');
    while (at !== -1) {
      take(buffered.slice(0, at));
      buffered = buffered.slice(at + 1);
      at = buffered.indexOf('\n');
    }
  }
  take(buffered + decoder.decode());
  return last;
}

/** Publishes, streaming each step to `onEvent`. Answers the final event; a refusal before the stream starts comes
 *  back as a `failed` event too, so the panel handles one shape. */
export async function publishSite(
  who: PublishWho,
  siteId: string,
  name: string | undefined,
  onEvent: (event: PublishEvent) => void,
  /** The covered parts whose own words show from now on (timed-changes.md "These Words Are Covered"). */
  mine: readonly string[] = [],
): Promise<PublishEvent> {
  const headers = new Headers(await apiHeaders(who.ownerId, { share: who.shareCode, body: true }));
  headers.set('Accept', PUBLISH_EVENTS_TYPE);
  let res: Response;
  try {
    res = await apiFetch(publishBase(siteId), {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...(name ? { name } : {}), ...(mine.length ? { mine } : {}) }),
    });
  } catch {
    const failed: PublishEvent = { type: 'failed', error: 'publish_failed', message: '' };
    onEvent(failed);
    return failed;
  }
  const type = res.headers.get('content-type') ?? '';
  if (res.ok && type.includes(PUBLISH_EVENTS_TYPE) && res.body) {
    const last = await readPublishEvents(res.body, onEvent).catch(() => null);
    if (last) return last;
    const failed: PublishEvent = { type: 'failed', error: 'publish_failed', message: '' };
    onEvent(failed);
    return failed;
  }
  const body: unknown = await res.json().catch(() => null);
  if (res.ok && body && typeof body === 'object' && 'status' in body) {
    const answer = body as { status: PublishStatus; warnings?: PublishProblem[] };
    const done: PublishEvent = {
      type: 'done',
      status: answer.status,
      warnings: answer.warnings ?? [],
    };
    onEvent(done);
    return done;
  }
  const refusal = refusalOf(res.status, body);
  const failed: PublishEvent = {
    type: 'failed',
    error: refusal.error,
    message: refusal.message,
    ...(refusal.problems ? { problems: refusal.problems } : {}),
    ...(refusal.retryAfter ? { retryAfter: refusal.retryAfter } : {}),
  };
  onEvent(failed);
  return failed;
}
