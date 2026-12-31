// A free address's answers under its path (docs/specs/040-publishing/hosting.md "Serving under `/live/<name>`"): a
// build names its files and pages by root paths, right at a custom domain's root, so on a free address the host puts
// `/live/<name>` in front of each one it answers, in HTML, CSS and redirects. Builds stay the same files at every
// address. Absolute URLs (canonical, og, sitemap) are never touched: the build's origin already names them.

/** Attributes that hold one URL. `data-docs-search` and `data-docs-root` are the docs search's (connected-docs.ts),
 *  `data-ask` one of our own files' (site-file.ts). */
const URL_ATTRIBUTES = [
  'href',
  'src',
  'action',
  'formaction',
  'poster',
  'data',
  'xlink:href',
  'data-docs-search',
  'data-docs-root',
  'data-ask',
] as const;
/** Attributes that hold a list of `<url> <descriptor>` candidates. */
const SRCSET_ATTRIBUTES = ['srcset', 'imagesrcset'] as const;

/** Whether a value is a root path: `/x`, never `//host/x` (protocol-relative) or anything else. */
function isRootPath(value: string): boolean {
  return value.startsWith('/') && !value.startsWith('//');
}

/** One URL with the prefix in front, when it is a root path. */
export function prefixPath(value: string, prefix: string): string {
  return isRootPath(value) ? `${prefix}${value}` : value;
}

/** Each candidate of a `srcset` with the prefix in front (`/_media/a/480 480w, /_media/a/768 768w`). */
export function prefixSrcset(value: string, prefix: string): string {
  return value
    .split(',')
    .map((candidate) => {
      const lead = /^\s*/.exec(candidate)![0];
      return lead + prefixPath(candidate.slice(lead.length), prefix);
    })
    .join(',');
}

/** Every `url(...)` in CSS, quoted or not, with the prefix in front of a root path. */
export function prefixCss(css: string, prefix: string): string {
  return css.replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/g, (whole, quote: string, url: string) =>
    isRootPath(url) ? `url(${quote}${prefix}${url}${quote})` : whole,
  );
}

type RewrittenElement = {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): unknown;
};
type StyleText = {
  text: string;
  lastInTextNode: boolean;
  replace(content: string, options?: { html: boolean }): unknown;
  remove(): unknown;
};

function rewriteHtml(response: Response, prefix: string): Response {
  let css = '';
  return new HTMLRewriter()
    .on('*', {
      element(el: RewrittenElement) {
        for (const name of URL_ATTRIBUTES) {
          const v = el.getAttribute(name);
          if (v !== null && isRootPath(v)) el.setAttribute(name, prefixPath(v, prefix));
        }
        for (const name of SRCSET_ATTRIBUTES) {
          const v = el.getAttribute(name);
          if (v !== null) el.setAttribute(name, prefixSrcset(v, prefix));
        }
        const style = el.getAttribute('style');
        if (style !== null && style.includes('url('))
          el.setAttribute('style', prefixCss(style, prefix));
      },
    })
    .on('style', {
      // A `<style>` element's text comes in chunks; it is put back whole, so a `url(` split across two is still seen.
      text(chunk: StyleText) {
        css += chunk.text;
        if (!chunk.lastInTextNode) {
          chunk.remove();
          return;
        }
        chunk.replace(prefixCss(css, prefix), { html: true });
        css = '';
      },
    })
    .transform(response);
}

/** An answer as a free address serves it: its root paths under `prefix` (`/live/<name>`). A `304`, a `HEAD`, and any
 *  type but HTML and CSS keep their bodies as they are; a body changed here loses its `Content-Length`. */
export async function underPrefix(
  response: Response,
  prefix: string,
  method: string,
): Promise<Response> {
  const out = new Response(response.body, response);
  const location = out.headers.get('Location');
  if (location && isRootPath(location)) out.headers.set('Location', prefixPath(location, prefix));
  if (!out.body || method === 'HEAD' || out.status === 304) return out;
  const type = (out.headers.get('Content-Type') ?? '').toLowerCase();
  if (type.startsWith('text/html')) {
    out.headers.delete('Content-Length');
    return rewriteHtml(out, prefix);
  }
  if (type.startsWith('text/css')) {
    const headers = new Headers(out.headers);
    headers.delete('Content-Length');
    return new Response(prefixCss(await out.text(), prefix), {
      status: out.status,
      statusText: out.statusText,
      headers,
    });
  }
  return out;
}
