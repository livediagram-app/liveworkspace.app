// How big a request may be (liveworkspace/docs/specs/003-accounts/accounts.md "How big a request may be"). Most routes
// here answer someone not signed in, and each (Better Auth's included) reads its body whole, so the Worker's entry holds
// the body to one cap before any of them.
import { withCappedBody } from '@liveworkspace/api-kit/request-body';

// The largest honest body is an organisation's import: 1,000 rows, from a file of at most 1 MB.
export const ACCOUNTS_BODY_MAX_BYTES = 2 * 1024 * 1024;

/** The request with its body read and put back, or null when it is over the cap: by its declared length before a byte
 *  is read, then by a count of the bytes that come (a body sent in pieces declares no length). */
export async function withinBodyCap(request: Request): Promise<Request | null> {
  if (Number(request.headers.get('Content-Length') ?? '0') > ACCOUNTS_BODY_MAX_BYTES) return null;
  return withCappedBody(request, ACCOUNTS_BODY_MAX_BYTES);
}
