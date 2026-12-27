// A source hit as search_pages answers it, on the MCP and the CLI alike (docs/specs/030-knowledgebase/
// search-and-ask.md "Sources"): the match marks dropped, the day it was read, and no trust.
import type { KnowledgeSourceHit } from '@liveknowledge/api-schema';

export const sourceHitOf = (h: KnowledgeSourceHit) => ({
  app: h.app,
  item: h.itemName,
  itemId: h.itemId,
  place: h.title,
  snippet: h.snippet.replaceAll('\u0002', '').replaceAll('\u0003', ''),
  asOf: new Date(h.readAt).toISOString().slice(0, 10),
});
