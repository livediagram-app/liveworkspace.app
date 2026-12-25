// The media service's answer as an app's Worker reads it (liveworkspace/docs/specs/006-media/media.md "The API", "An
// answer that is not the service's"): a JSON answer is the service's own, a success or a refusal the app may pass on.
// One that does not read as JSON (an HTML error page from whatever answered the URL, an empty body) is not the
// service's refusal of anything the caller sent: it becomes a 502 `media_unreadable` (a 5xx keeps its own status), naming the status it came with,
// its type and its first characters, which every app logs and answers as the service failing (503
// images_unavailable). It used to be `invalid_body` at the status it came with, which an app passed on as a refusal
// of a valid picture (Work Tracker 1632).

export type MediaAnswer<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; body: { error: string } & Record<string, unknown> };

export const MEDIA_UNREADABLE = 'media_unreadable';
// No answer came at all (./client.ts): a 503, the service failing.
export const MEDIA_UNREACHED = 'media_unreached';

// How much of an unreadable answer the log keeps: enough to tell an HTML error page's title from an empty body.
export const MEDIA_UNREADABLE_SAMPLE_CHARS = 200;

export async function readMediaAnswer<T>(res: Response): Promise<MediaAnswer<T>> {
  const text = await res.text().catch(() => '');
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = undefined;
  }
  if (res.ok && body !== undefined) return { ok: true, value: body as T };
  // A refusal is the service's own only when it names its error, as every one of its refusals does.
  const error = (body as { error?: unknown } | null | undefined)?.error;
  if (!res.ok && typeof error === 'string') {
    return { ok: false, status: res.status, body: body as { error: string } };
  }
  // A 5xx keeps its status, already a service failure; anything else (a 4xx page, a success that isn't JSON) is a 502.
  return {
    ok: false,
    status: res.status >= 500 ? res.status : 502,
    body: {
      error: MEDIA_UNREADABLE,
      status: res.status,
      contentType: res.headers.get('Content-Type') ?? '',
      sample: text.slice(0, MEDIA_UNREADABLE_SAMPLE_CHARS),
    },
  };
}
