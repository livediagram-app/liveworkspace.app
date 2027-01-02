// How a failure is counted: by its route's words and its kind, never an id or a message.
import { createApiRouteLabel } from '@liveworkspace/telemetry/error-tokens';

export {
  errorNameToken,
  errorPageToken,
  errorTypeToken,
  pascalToken,
} from '@liveworkspace/telemetry/error-tokens';

/** The API's first path segments. */
export const API_ROUTE_RESOURCES: ReadonlySet<string> = new Set([
  'account',
  'actions',
  'capabilities',
  'events',
  'folders',
  'openapi.json',
  'participants',
  'persons',
  'preferences',
  'share',
  'teams',
  'templates',
  'tokens',
  'trash',
]);

const WORDS: ReadonlySet<string> = new Set([
  'actions',
  'automations',
  'copy',
  'export',
  'files',
  'import',
  'members',
  'records',
  'reminders',
  'restore',
  'reviews',
  'share',
  'summary',
]);

export const apiRouteLabel = createApiRouteLabel(API_ROUTE_RESOURCES, WORDS);
