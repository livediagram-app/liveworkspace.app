// The public catalogues (docs/specs/015-api/blueprints/cli.md "Catalogue routes", CLI72): the template library and one
// template as an outline, icon search, and the element format. Pure functions over bundled data; no identity, GET
// only, cached five minutes; each answer logs `[catalogues] <segment> <status>`.

import type { IconSearchResponse, TemplateCatalogueResponse } from '@livesites/api-schema';
import { siteView } from '@livesites/design-views';
import { addableKinds, elementFormatText, elementKindsText } from '@livesites/edit-operations';
import { ICON_QUERY_MAX, ICON_SEARCH_MAX_LIMIT, searchIcons } from '@liveworkspace/icons/search';
import {
  BLANK_SITE_ID,
  siteOfStart,
  siteStartName,
  siteStartOf,
  siteTemplateCatalogue,
} from '@livesites/templates/site';
import { json, methodNotAllowed, notFound, textPlain } from '../responses';
import type { RouteContext } from './context';

export const CATALOGUE_CACHE_CONTROL = 'public, max-age=300';
export const ICON_SEARCH_DEFAULT_LIMIT = 20;

const cached = { 'Cache-Control': CATALOGUE_CACHE_CONTROL };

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

// One template read whole: a site view as long as its longest site.
const TEMPLATE_VIEW_BUDGET = 20_000;

// The site templates (docs/specs/015-api/mcp-server.md §4.5): the list, or one as the site view of the site it builds.
// A template id is a site template's, the Blank Site's, or one of the fork's kinds as its alias (siteStartOf).
function templates(ctx: RouteContext): Response {
  const kind = ctx.segments[2];
  if (kind === undefined)
    return json(siteTemplateCatalogue() satisfies TemplateCatalogueResponse, { headers: cached });
  if (ctx.segments.length > 3) return notFound();
  const segment = decodedSegment(kind);
  const start = segment === null ? null : siteStartOf(segment);
  if (!start)
    return json(
      { error: 'unknown_template', kinds: siteTemplateCatalogue().templates.map((t) => t.kind) },
      { status: 404 },
    );
  // An alias answers as the template it makes.
  const id = 'template' in start ? start.template.id : BLANK_SITE_ID;
  const title = siteStartName(
    start,
    siteTemplateCatalogue().templates.find((t) => t.kind === id)?.title ?? 'Blank Site',
  );
  const site = siteOfStart(start, title);
  if (ctx.url.searchParams.get('json') === '1')
    return json({ kind: id, title, site }, { headers: cached });
  const view = siteView(site, { budget: TEMPLATE_VIEW_BUDGET });
  if ('unknownRef' in view) return json({ error: 'view_failed' }, { status: 500 });
  return textPlain(view.text, { headers: cached });
}

function icons(ctx: RouteContext): Response {
  if (ctx.segments.length !== 2) return notFound();
  const query = ctx.url.searchParams.get('query') ?? '';
  const rawLimit = ctx.url.searchParams.get('limit');
  const limit = rawLimit === null ? ICON_SEARCH_DEFAULT_LIMIT : Number(rawLimit);
  if (query.length < 1 || query.length > ICON_QUERY_MAX)
    return json(
      { error: 'invalid_value', message: `query is 1 to ${ICON_QUERY_MAX} characters` },
      { status: 400 },
    );
  if (!Number.isInteger(limit) || limit < 1 || limit > ICON_SEARCH_MAX_LIMIT)
    return json(
      { error: 'invalid_value', message: `limit is 1 to ${ICON_SEARCH_MAX_LIMIT}` },
      { status: 400 },
    );
  return json(searchIcons(query, limit) satisfies IconSearchResponse, { headers: cached });
}

function schema(ctx: RouteContext): Response {
  const kind = ctx.segments[2];
  if (kind === undefined) return textPlain(elementKindsText(), { headers: cached });
  if (ctx.segments.length > 3) return notFound();
  const segment = decodedSegment(kind);
  const text = segment === null ? null : elementFormatText(segment);
  if (text === null)
    return json({ error: 'unknown_kind', kinds: [...addableKinds(), 'arrow'] }, { status: 404 });
  return textPlain(text, { headers: cached });
}

export function handleCatalogues(ctx: RouteContext): Response {
  const segment = ctx.segments[1]!;
  if (ctx.request.method !== 'GET') return answered(segment, methodNotAllowed());
  const route = segment === 'templates' ? templates : segment === 'icons' ? icons : schema;
  return answered(segment, route(ctx));
}
