// The OpenAPI 3.1 document served at GET /api/openapi.json (docs/specs/015-api/api-documentation.md):
// @liveworkspace/api-core's assembly (openapi-document.ts) of this api's route manifest and generated schemas.

import { buildOpenApi } from '@liveworkspace/api-core/openapi-document';
import type { OpenApiDocument } from '@liveworkspace/api-kit/openapi-types';
import { ROUTE_MANIFEST } from './manifest';
import { COMPONENT_SCHEMAS } from './schemas.generated';

const TAGS = [
  { name: 'Documents', description: 'Create, read, update, and delete documents and their tabs.' },
  {
    name: 'Changesets',
    description:
      'How scripts and agents change a tab: atomic, live for everyone with it open, credited and revertable.',
  },
  {
    name: 'Knowledge',
    description:
      "Search, verification, links between pages, Ask and Describe to Set Up on the team's own Claude or OpenAI key, and what agents read and could not find.",
  },
  {
    name: 'Versions',
    description:
      "A tab's earlier versions: list and open them, name one, restore one as a changeset, or copy one to a new tab.",
  },
  { name: 'Sharing', description: 'Share links, passwords, and the documents shared with you.' },
  {
    name: 'Automations',
    description:
      'Rules a document runs on its own: when something happens, if some conditions hold, then do these steps.',
  },
  { name: 'Folders', description: 'Organise documents into a personal or team folder tree.' },
  {
    name: 'Trash',
    description:
      "Deleted documents, each restorable until its purgeAt: 7 days on Free or 30 on Pro after deletion, by the plan of the space's owner.",
  },
  { name: 'Images', description: 'Upload, list, and reference image assets.' },
  {
    name: 'Walkthroughs',
    description:
      'Recorded narrations of a document: voice, camera path, slide steps and pointer, to play back over it.',
  },
  {
    name: 'Library',
    description: 'Save shapes and components to Personal or a team, and place them in any app.',
  },
  { name: 'API tokens', description: 'Mint and revoke the credentials external callers use.' },
  {
    name: 'Workbench',
    description:
      'Open a document signed in inside a paired developer tool: pairing, tickets and workbench sessions.',
  },
  { name: 'Teams', description: 'Teams, members, invites, and shared libraries.' },
  { name: 'Participants', description: 'Display name and colour for a collaborator.' },
  { name: 'Account', description: 'Account-level data, preferences, and migration.' },
  {
    name: 'Telemetry',
    description: 'Anonymous first-party usage events, passed on to liveworkspace.',
  },
  { name: 'Meta', description: 'Capabilities, link unfurl, and this document.' },
];

/** Build the full OpenAPI 3.1 document. Deterministic; safe to memoise. */
export const buildOpenApiDocument = (): OpenApiDocument =>
  buildOpenApi({
    manifest: ROUTE_MANIFEST,
    componentSchemas: COMPONENT_SCHEMAS,
    // Telemetry must not be throttled into silence (docs/specs/017-telemetry/telemetry.md), and a 429 on the room's
    // ticket costs a member their whole realtime session (docs/specs/015-api/api.md).
    unlimitedWrites: ['post /events', 'post /documents/{id}/room-ticket'],
    tags: TAGS,
    info: {
      title: 'liveknowledge API',
      version: '1.0.0',
      description:
        'The REST API behind liveknowledge. The same surface the web editor uses, callable ' +
        'programmatically. External callers authenticate with an API token ' +
        '(`Authorization: Bearer lwt_…`); see the "API tokens" help article to create one. ' +
        'Endpoints an external token can use are marked `x-token-usable`. The realtime ' +
        'WebSocket protocol is documented in docs/specs/015-api/api.md, not here.',
      license: { name: 'MIT' },
    },
    servers: [
      { url: '/api', description: 'Same-origin API (e.g. https://www.liveknowledge.app/api).' },
    ],
  });
