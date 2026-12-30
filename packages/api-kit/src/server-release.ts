// The server release signal on every api response (each product's docs/specs/016-platform/new-version-prompt.md and
// stale-builds.md): the item format number, and the live build id when the deploy set one. An open editor reads both
// from traffic it already has, at no request.
import { parseBuildId } from '@liveworkspace/api-schema/build-id';

/** `withServerRelease(response, buildId)`, stamping the product's headers. */
export const createServerRelease =
  (f: { formatHeader: string; format: number; buildHeader: string }) =>
  (response: Response, buildId: string | null | undefined): Response => {
    // A WebSocket upgrade carries its socket; rebuilding it would drop the socket.
    if (response.status === 101) return response;
    const build = parseBuildId(buildId);
    const stamp = (headers: Headers) => {
      headers.set(f.formatHeader, String(f.format));
      if (build) headers.set(f.buildHeader, build);
    };
    try {
      stamp(response.headers);
      return response;
    } catch {
      // Immutable headers (a redirect, a proxied fetch): the same response with the headers added.
      const headers = new Headers(response.headers);
      stamp(headers);
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }
  };
