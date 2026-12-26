import { ApiError } from './api-error';
import { isSignInLapsedError } from './sign-in-lapsed';
import { lastTokenAnswer } from './token-answer-note';

// The status a failed autosave shows (docs/specs/006-document/per-tab-storage.md). A 403 is a refusal
// the autosave stops on; a caller the server could not tell is a sign-in
// problem, retried because the session can come back (a guest's, who has no
// sign-in to go back to, is a plain failure); a 413
// is a tab over the row cap, saved again only by an edit; the rest (network,
// 5xx, anything thrown) is a failure worth retrying. Each a status the editor header's SaveStatus names.
export function saveFailureStatus(
  err: unknown,
): 'forbidden' | 'unauthenticated' | 'error' | 'tooLarge' {
  if (err instanceof ApiError && err.status === 403) return 'forbidden';
  if (err instanceof ApiError && err.status === 413) return 'tooLarge';
  if (isSignInLapsedError(err)) {
    const guest =
      err instanceof ApiError && err.code === 'auth_required' && lastTokenAnswer() === null;
    return guest ? 'error' : 'unauthenticated';
  }
  return 'error';
}
