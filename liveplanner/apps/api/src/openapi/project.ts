// The OpenAPI 3.1 document served at GET /api/openapi.json (docs/specs/015-api/api-documentation.md):
// @liveworkspace/api-core's assembly (openapi-document.ts) of this api's route manifest and generated schemas.

import { buildOpenApi } from '@liveworkspace/api-core/openapi-document';
import type { OpenApiDocument } from '@liveworkspace/api-kit/openapi-types';
import { ROUTE_MANIFEST } from './manifest';
import { COMPONENT_SCHEMAS } from './schemas.generated';

const TAGS = [
  { name: 'Plans', description: 'Create, read, update, and delete plans and their tabs.' },
  {
    name: 'Changesets',
    description:
      'How scripts and agents change a tab: atomic, live for everyone with it open, credited and revertable.',
  },
  {
    name: 'Items',
    description:
      'The work Plan boards frame: typed items with an open bag of fields, live for everyone with the plan open.',
  },
  {
    name: 'Sheets',
    description:
      'Spreadsheet tabs on the canvas: cells, formulas and formatting by row and column id, live for everyone with the plan open.',
  },
  {
    name: 'Automations',
    description:
      "A plan's rules: a trigger, conditions and actions that run on its cards, and the Audit Trail of what they did.",
  },
  {
    name: 'GitHub',
    description:
      "A plan's GitHub connection: liveplanner's GitHub App, the repositories it connects, and the deliveries GitHub sends.",
  },
  {
    name: 'Calendar',
    description: "Calendar feeds: a plan's card dates as a private iCalendar link.",
  },
  {
    name: 'Roadmaps',
    description:
      'Public roadmaps: a board published as a live public page of chosen columns, card types and allowlisted fields, with upvotes, ideas suggested on the page and Your Ideas.',
  },
  { name: 'Sharing', description: 'Share links, passwords, and the plans shared with you.' },
  { name: 'Folders', description: 'Organise plans into a personal or team folder tree.' },
  {
    name: 'Trash',
    description:
      "Deleted plans, each restorable until its purgeAt: 7 days on Free or 30 on Pro after deletion, by the plan of the space's owner.",
  },
  { name: 'API tokens', description: 'Mint and revoke the credentials external callers use.' },
  {
    name: 'Workbench',
    description:
      'Open a plan signed in inside a paired developer tool: pairing, tickets and workbench sessions.',
  },
  { name: 'Teams', description: 'Teams, members, invites, and shared libraries.' },
  { name: 'Participants', description: 'Display name and colour for a collaborator.' },
  {
    name: 'Images',
    description: 'Pictures for Image fields on cards: upload, and read with access.',
  },
  {
    name: 'Walkthroughs',
    description:
      'Recorded narrations of a plan: voice, camera path, tab steps and pointer, to play back over it.',
  },
  { name: 'Account', description: 'Account-level data, preferences, and migration.' },
  { name: 'Meta', description: 'Capabilities and this project.' },
  {
    name: 'Telemetry',
    description: 'Anonymous first-party usage events, passed on to liveworkspace.',
  },
];

/** Build the full OpenAPI 3.1 document. Deterministic; safe to memoise. */
export const buildOpenApiProject = (): OpenApiDocument =>
  buildOpenApi({
    manifest: ROUTE_MANIFEST,
    componentSchemas: COMPONENT_SCHEMAS,
    // Telemetry must not be throttled into silence (docs/specs/017-telemetry/telemetry.md), and a 429 on the room's
    // ticket costs a member their whole realtime session (docs/specs/015-api/api.md).
    unlimitedWrites: ['post /events', 'post /projects/{id}/room-ticket'],
    tags: TAGS,
    info: {
      title: 'liveplanner API',
      version: '1.0.0',
      description:
        'The REST API behind liveplanner. The same surface the web editor uses, callable ' +
        'programmatically. External callers authenticate with an API token ' +
        '(`Authorization: Bearer lwt_…`); see the "API tokens" help article to create one. ' +
        'Endpoints an external token can use are marked `x-token-usable`. The realtime ' +
        'WebSocket protocol is internal and not covered here.',
    },
    servers: [
      { url: '/api', description: 'Same-origin API (e.g. https://www.liveplanner.app/api).' },
    ],
  });
