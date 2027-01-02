// The editor's Worker: the static export, with one built page behind every `/person/<id>`, and headers on each page.
//
// A share link gets that same page, naming nobody in its head: it may be pasted anywhere
// (livemanage/docs/specs/013-workspace/privacy.md).
import { TRUSTED_TYPES_CSP } from '@livemanage/ui/trusted-types-csp';

type Env = { ASSETS: { fetch: (request: Request) => Promise<Response> } };

const PAGE = '/person/placeholder';
// Nothing may frame it: a person's file has no embed.
const HEADERS: Record<string, string> = {
  'Content-Security-Policy': `${TRUSTED_TYPES_CSP}; frame-ancestors 'none'`,
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(self)',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const person = /^\/person(\/|$)/.test(url.pathname) && url.pathname !== PAGE;
    const res = await env.ASSETS.fetch(person ? new Request(new URL(PAGE, url), request) : request);
    const headers = new Headers(res.headers);
    for (const [name, value] of Object.entries(HEADERS)) headers.set(name, value);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  },
};
