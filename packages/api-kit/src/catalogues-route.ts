// The public catalogues (each product's docs/specs/015-api/blueprints/cli.md "Catalogue routes", CLI72): the template
// library and one template as an outline, icon search, and the element format. Pure functions over bundled data; no
// identity, GET only, cached five minutes; each answer logs `[catalogues] <segment> <status>`.

import type { TemplateCatalogueResponse } from '@liveworkspace/api-schema/catalogues';

export const CATALOGUE_CACHE_CONTROL = 'public, max-age=300';

const cached = { 'Cache-Control': CATALOGUE_CACHE_CONTROL };

type CatalogueContext = { request: Request; url: URL; segments: string[] };

type CataloguesBinding<Kind extends string, Tab> = {
  // The product's templates, and a template's tab as an outline.
  templateCatalogue: () => TemplateCatalogueResponse;
  templateKindOf: (segment: string) => Kind | null | undefined;
  buildTemplateTab: (tabId: string, name: string, kind: Kind) => Tab;
  renderOutline: (tab: Tab) => { ok: true; text: string; json: unknown } | { ok: false };
  // The product's element format, and the kinds an unknown one is answered with.
  elementKindsText: () => string;
  elementFormatText: (kind: string) => string | null;
  elementKinds: () => readonly string[];
  /** `createIconSearch`'s, where the product has the route. */
  icons?: (ctx: CatalogueContext) => Response;
  json: (body: unknown, init?: ResponseInit) => Response;
  textPlain: (body: string, init?: ResponseInit) => Response;
  notFound: () => Response;
  methodNotAllowed: () => Response;
};

// A path segment as sent, percent-escapes undone; null for a malformed escape (`%E0%A4%A`, a lone `%`), which
// names no template or kind, so it is the same 404 as an unknown one rather than a URIError's 500.
function decodedSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function answered(segment: string, res: Response): Response {
  console.info(`[catalogues] ${segment} ${res.status}`);
  return res;
}

export function createCataloguesRoute<Kind extends string, Tab>(f: CataloguesBinding<Kind, Tab>) {
  function templates(ctx: CatalogueContext): Response {
    const kind = ctx.segments[2];
    if (kind === undefined) return f.json(f.templateCatalogue(), { headers: cached });
    if (ctx.segments.length > 3) return f.notFound();
    const segment = decodedSegment(kind);
    const decoded = segment === null ? null : f.templateKindOf(segment);
    if (!decoded)
      return f.json(
        { error: 'unknown_template', kinds: f.templateCatalogue().templates.map((t) => t.kind) },
        { status: 404 },
      );
    const title = f.templateCatalogue().templates.find((t) => t.kind === decoded)?.title ?? decoded;
    const view = f.renderOutline(f.buildTemplateTab(decoded, title, decoded));
    if (!view.ok) return f.json({ error: 'view_failed' }, { status: 500 });
    return ctx.url.searchParams.get('json') === '1'
      ? f.json(view.json, { headers: cached })
      : f.textPlain(view.text, { headers: cached });
  }

  function schema(ctx: CatalogueContext): Response {
    const kind = ctx.segments[2];
    if (kind === undefined) return f.textPlain(f.elementKindsText(), { headers: cached });
    if (ctx.segments.length > 3) return f.notFound();
    const segment = decodedSegment(kind);
    const text = segment === null ? null : f.elementFormatText(segment);
    if (text === null)
      return f.json({ error: 'unknown_kind', kinds: f.elementKinds() }, { status: 404 });
    return f.textPlain(text, { headers: cached });
  }

  return function handleCatalogues(ctx: CatalogueContext): Response {
    const segment = ctx.segments[1]!;
    if (ctx.request.method !== 'GET') return answered(segment, f.methodNotAllowed());
    const route =
      segment === 'templates' ? templates : segment === 'icons' && f.icons ? f.icons : schema;
    return answered(segment, route(ctx));
  };
}
