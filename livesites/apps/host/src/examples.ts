// The example sites (docs/specs/040-publishing/hosting.md "Example sites"): three reserved names answered from modules
// shipped with the deploy, before any address is looked up. Each module is a file of its own in the upload, read only
// when its name is asked for, so no other site waits for it or starts with it. Nothing here is stored, counted or
// sent on: an example has no registry entry, no form and no report page.
import type { ExampleSiteName, PackedSite } from '@livesites/api-schema/publish';
import { resolvePath } from './paths';
import { noSitePage } from './pages';
import { answer } from './serve';

/** Each name's module, built by scripts/build-example-sites.ts. */
const MODULES: Readonly<Record<ExampleSiteName, () => Promise<{ default: string }>>> = {
  harbourandhearth: () => import('../generated/harbourandhearth.txt'),
  northwind: () => import('../generated/northwind.txt'),
  okaforlowe: () => import('../generated/okaforlowe.txt'),
};

const read = new Map<ExampleSiteName, Promise<PackedSite>>();

export const isExampleSite = (name: string): name is ExampleSiteName =>
  Object.hasOwn(MODULES, name);

function packOf(name: ExampleSiteName): Promise<PackedSite> {
  let pack = read.get(name);
  if (!pack) {
    pack = MODULES[name]().then((m) => JSON.parse(m.default) as PackedSite);
    // A module that failed to load is asked for again, never remembered as broken.
    pack.catch(() => read.delete(name));
    read.set(name, pack);
  }
  return pack;
}

const bytesOf = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

/** An example site's answer at its root: a page, one of its files, a picture or a font, or its own 404. Marked noindex
 *  whatever it is, so neither a page nor a picture becomes a search result. */
export async function serveExample(
  request: Request,
  name: ExampleSiteName,
  security: Headers,
): Promise<Response> {
  const headers = new Headers(security);
  headers.set('X-Robots-Tag', 'noindex');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    headers.set('Allow', 'GET, HEAD');
    return new Response(null, { status: 405, headers });
  }
  const url = new URL(request.url);
  const path = resolvePath(url.pathname);
  if (path.kind === 'bad') {
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.set('Cache-Control', 'no-store');
    return new Response(noSitePage(), { status: 400, headers });
  }
  if (path.kind === 'redirect') {
    headers.set('Location', path.to + url.search);
    return new Response(null, { status: 301, headers });
  }
  const { files, media, fonts } = await packOf(name);
  if (path.kind === 'media' && Object.hasOwn(media, path.sha))
    return answer(
      request,
      media[path.sha]!,
      {
        path: `_media/${path.sha}`,
        etag: `"${path.sha.slice(0, 16)}"`,
        size: null,
        contentType: 'image/svg+xml',
      },
      headers,
    );
  if (path.kind === 'font' && Object.hasOwn(fonts, path.sha)) {
    // Asked for with `crossorigin`, from the sandboxed page's opaque origin.
    headers.set('Access-Control-Allow-Origin', '*');
    const bytes = bytesOf(fonts[path.sha]!);
    return answer(
      request,
      bytes,
      {
        path: `_fonts/${path.sha}.woff2`,
        etag: `"${path.sha.slice(0, 16)}"`,
        size: bytes.byteLength,
      },
      headers,
    );
  }
  const found = path.kind === 'file' && Object.hasOwn(files, path.path);
  const at = found ? path.path : '404.html';
  const file = files[at]!;
  return answer(
    request,
    file.body,
    { path: at, etag: `"${file.hash}"`, size: null, contentType: file.type },
    headers,
    found ? 200 : 404,
  );
}
