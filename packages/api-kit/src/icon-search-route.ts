// GET /api/icons?query=&limit=: icon search over the bundled catalogues (each product's docs/specs/015-api/blueprints/
// cli.md "Catalogue routes"). Its own module, so an api without the route never bundles the icons.

import type { IconSearchResponse } from '@liveworkspace/api-schema/catalogues';
import { ICON_QUERY_MAX, ICON_SEARCH_MAX_LIMIT, searchIcons } from '@liveworkspace/icons/search';
import { CATALOGUE_CACHE_CONTROL } from './catalogues-route';

export const ICON_SEARCH_DEFAULT_LIMIT = 20;

export const createIconSearch =
  (f: { json: (body: unknown, init?: ResponseInit) => Response; notFound: () => Response }) =>
  (ctx: { url: URL; segments: string[] }): Response => {
    if (ctx.segments.length !== 2) return f.notFound();
    const query = ctx.url.searchParams.get('query') ?? '';
    const rawLimit = ctx.url.searchParams.get('limit');
    const limit = rawLimit === null ? ICON_SEARCH_DEFAULT_LIMIT : Number(rawLimit);
    if (query.length < 1 || query.length > ICON_QUERY_MAX)
      return f.json(
        { error: 'invalid_value', message: `query is 1 to ${ICON_QUERY_MAX} characters` },
        { status: 400 },
      );
    if (!Number.isInteger(limit) || limit < 1 || limit > ICON_SEARCH_MAX_LIMIT)
      return f.json(
        { error: 'invalid_value', message: `limit is 1 to ${ICON_SEARCH_MAX_LIMIT}` },
        { status: 400 },
      );
    return f.json(searchIcons(query, limit) satisfies IconSearchResponse, {
      headers: { 'Cache-Control': CATALOGUE_CACHE_CONTROL },
    });
  };
