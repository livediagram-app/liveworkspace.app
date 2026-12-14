// Response envelopes: the `{ <noun>: payload }` wrappers the api worker puts
// around the canonical types in ./index.ts. Named once here so every consumer
// of the wire (the live editor's api client, the MCP server's tools) reads
// the same shape instead of spelling `{ design: LiveDoc }` inline at each
// call site, where a renamed key would drift silently.

import type { LiveDoc, ShareLink, TabRecord } from './index';
import type { DesignComponent } from '@livedesign/design';

// GET / PUT /api/designs/:id, POST /api/designs (+ copy).
export type DesignResponse = { design: LiveDoc };
// GET /api/designs/:id/tabs/:tabId.
export type TabResponse = { tab: TabRecord };

// The component library (docs/specs/009-elements/components.md "Sharing, collaboration and storage"): `GET
// /api/designs/:id/components`, and one main as a write stored it (`PUT` / `PATCH .../components/:componentId`).
export type ComponentsResponse = { components: DesignComponent[] };
export type ComponentResponse = { component: DesignComponent };
// POST /api/designs/:id/share (+ extend).
export type ShareLinkResponse = { link: ShareLink };
