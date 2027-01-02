// liveworkspace.app's Worker (liveworkspace/docs/specs/010-site/markdown-for-agents.md "Where it runs"): it runs first
// only on the pages that answer Markdown (wrangler.toml's run_worker_first), answering a page's Markdown to a request
// that prefers it and its HTML otherwise, both with Vary: Accept. Every other path is served from the static assets
// without it. Exports only its default handler (a named export stops workerd).
import { filePageFor } from '../lib/explorer/file-address';
import { negotiatePage, requestFor } from '@liveworkspace/agent-markdown/negotiate';

interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

// Nobody's file is for a search engine, and its address can be the link itself, so no other site is told it.
async function fileAnswer(asset: Promise<Response>): Promise<Response> {
  const answer = await asset;
  const headers = new Headers(answer.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('Referrer-Policy', 'no-referrer');
  return new Response(answer.body, { status: answer.status, headers });
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const filePage = filePageFor(pathname);
    if (filePage) return fileAnswer(env.ASSETS.fetch(requestFor(request, filePage)));
    return negotiatePage(
      request,
      pathname,
      (path) => env.ASSETS.fetch(requestFor(request, path)),
      () => env.ASSETS.fetch(request),
    );
  },
};
