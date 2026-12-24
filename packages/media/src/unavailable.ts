// The media service failing a read an app's api makes on a request's path (liveworkspace/docs/specs/006-media/media.md
// "A read the service fails"): a picture's record or bytes. Its own subpath, so the request guard
// (@liveworkspace/api-kit/request-failure), which every storage-owning Worker loads, reads it without the client.
//
// The service failed on its own side (a 5xx, an answer that is not its own) or refused this api's key (401), or could
// not be reached at all. Every app's guard answers it `503 images_unavailable`, never a crash: before it did,
// liveplanner counted 16 `Internal.Get.Images` crashes in one day for the service's failure (Work Tracker 2010).
export class MediaUnavailableError extends Error {
  // The service's status, or null when no answer came.
  readonly status: number | null;

  constructor(what: string, status: number | null, options?: { cause?: unknown }) {
    super(
      status === null ? `media: ${what} unreached` : `media: ${what} answered ${status}`,
      options,
    );
    this.name = 'MediaUnavailableError';
    this.status = status;
  }
}

export const isMediaUnavailable = (err: unknown): err is MediaUnavailableError =>
  err instanceof MediaUnavailableError;

/** Whether the service's status on a read is its own failure (or its refusal of this api's key), not a bug in the
 *  read: what `MediaUnavailableError` is thrown for, where any other answer throws a plain error. */
export const isMediaServiceFailure = (status: number): boolean => status === 401 || status >= 500;

/** The error a read throws for the service's `status`: unavailable for its own failure, a plain error otherwise. */
export function mediaReadError(what: string, status: number): Error {
  return isMediaServiceFailure(status)
    ? new MediaUnavailableError(what, status)
    : new Error(`media: ${what} answered ${status}`);
}
