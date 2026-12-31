// A request's path to the file it names (docs/specs/040-publishing/hosting.md "Finding a site" step 3). Pure.

import type { PictureShape } from '@livesites/api-schema/publish';

export type Resolved =
  | { kind: 'file'; path: string }
  | { kind: 'media'; sha: string; width: number | PictureShape | null }
  | { kind: 'font'; sha: string }
  | { kind: 'site-file'; code: string; still: boolean }
  | { kind: 'report' }
  | { kind: 'host-css' }
  | { kind: 'form'; code: string }
  | { kind: 'contact'; sectionId: string }
  | { kind: 'hidden' }
  | { kind: 'redirect'; to: string }
  | { kind: 'bad' };

/** `s` without the `ch` characters it ends in, by a scan rather than a pattern: a pattern like `/\/+$/` backtracks
 *  polynomially on a long run of them, and paths come from anyone. */
export function trimEndOf(s: string, ch: string): string {
  const code = ch.charCodeAt(0);
  let end = s.length;
  while (end > 0 && s.charCodeAt(end - 1) === code) end--;
  return s.slice(0, end);
}

/** A path as a redirect's target: one leading slash, so `//evil.example` (`/live/<name>//evil.example/`) can never
 *  leave as a protocol-relative address to another host. */
function oneRootPath(path: string): string {
  return `/${path.replace(/^\/+/, '')}`;
}

export function resolvePath(pathname: string): Resolved {
  // Refuse anything that could climb out of a build: encoded slashes and dots, backslashes, NULs.
  if (/%2f|%5c|%00|\\|\0/i.test(pathname)) return { kind: 'bad' };
  let path: string;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return { kind: 'bad' };
  }
  const segments = path.split('/');
  if (segments.some((s) => s === '..' || s === '.')) return { kind: 'bad' };
  if (path === '/.well-known/report') return { kind: 'report' };
  if (path === '/_host/host.css') return { kind: 'host-css' };
  // The host's own files in a build (the forms it may pass on) are never served.
  if (path.startsWith('/_host/')) return { kind: 'hidden' };
  const form = /^\/_form\/([A-Za-z0-9]{1,64})$/.exec(path);
  if (form) return { kind: 'form', code: form[1]! };
  const contact = /^\/_contact\/([A-Za-z0-9_-]{1,100})$/.exec(path);
  if (contact) return { kind: 'contact', sectionId: contact[1]! };
  const ours = /^\/_file\/([A-Za-z0-9_-]{1,128})(\/still)?$/.exec(path);
  if (ours) return { kind: 'site-file', code: ours[1]!, still: !!ours[2] };
  const media = /^\/_media\/([0-9a-f]{64})(?:\/(\d{1,4}|icon|card))?$/.exec(path);
  if (media) {
    const [, sha, of] = media;
    const width = of === 'icon' || of === 'card' ? of : of ? Number(of) : null;
    return { kind: 'media', sha: sha!, width };
  }
  const font = /^\/_fonts\/([0-9a-f]{64})\.woff2$/.exec(path);
  if (font) return { kind: 'font', sha: font[1]! };
  if (path === '/index.html') return { kind: 'redirect', to: '/' };
  if (path.endsWith('/index.html'))
    return { kind: 'redirect', to: oneRootPath(path.slice(0, -'/index.html'.length)) };
  if (path.length > 1 && path.endsWith('/'))
    return { kind: 'redirect', to: oneRootPath(trimEndOf(path, '/')) };
  if (path === '/') return { kind: 'file', path: 'index.html' };
  const last = segments[segments.length - 1]!;
  // A last segment with an extension is a file; anything else is a page.
  if (/\.[a-z0-9]{1,8}$/i.test(last)) return { kind: 'file', path: path.slice(1) };
  return { kind: 'file', path: `${path.slice(1)}/index.html` };
}
