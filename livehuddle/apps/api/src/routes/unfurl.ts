// GET /api/unfurl?url=<encoded>: the link-card element's preview (livediagram/docs/specs/009-elements/link-cards.md):
// @liveworkspace/api-kit's route, under this product's User-Agent.

import { createUnfurlRoute } from '@liveworkspace/api-kit/unfurl-route';
import { badRequest, json, notFound, rateLimited } from '../responses';

export const handleUnfurl = createUnfurlRoute({
  userAgent: 'livehuddle-unfurl/1.0 (+https://www.livehuddle.app)',
  json,
  badRequest,
  notFound,
  rateLimited,
});
