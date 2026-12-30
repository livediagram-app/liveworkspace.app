// GET /api/unfurl?url=<encoded>: the link-card element's preview (docs/specs/009-elements/link-cards.md):
// @liveworkspace/api-kit's route, under this product's User-Agent.

import { createUnfurlRoute } from '@liveworkspace/api-kit/unfurl-route';
import { badRequest, json, notFound, rateLimited } from '../responses';

export const handleUnfurl = createUnfurlRoute({
  userAgent: 'liveknowledge-unfurl/1.0 (+https://www.liveknowledge.app)',
  json,
  badRequest,
  notFound,
  rateLimited,
});
