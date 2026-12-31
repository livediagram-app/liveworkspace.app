// The help articles this editor links to, by name (docs/specs/017-help): each path is one of the catalogue's.
import { helpPathTelemetryId } from '@livepeople/help-registry/telemetry';

export const HELP_ARTICLES = {
  explorerPanel: 'explorer/explorer-panel',
  assignedActions: 'catchups/person-actions',
  sharing: 'collaboration/before-you-share-a-person',
  roles: 'collaboration/person-roles',
  automations: 'tools/people-automations',
  offline: 'privacy-and-security/offline-mode',
  records: 'privacy-and-security/records-about-people',
  firstPerson: 'getting-started/add-your-first-person',
  summaryEmail: 'catchups/summary-email',
  exportImport: 'people/export-and-import-a-person',
} as const;
export type HelpArticleKey = keyof typeof HELP_ARTICLES;

export const helpArticleHref = (key: HelpArticleKey): string => `/help/${HELP_ARTICLES[key]}/`;
export const helpArticleTelemetryId = (key: HelpArticleKey): string =>
  helpPathTelemetryId(HELP_ARTICLES[key]);
