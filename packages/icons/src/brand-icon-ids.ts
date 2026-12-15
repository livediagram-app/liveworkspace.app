// The Brands catalogue's first-load surface (docs/specs/010-palette/brand-icons.md): its groups, and every mark's
// id as a small set, so the render dispatch (`isTechIconId`, which answers for both coloured catalogues), the
// fold-into-shape exclusion and the connector geometry know a Brands mark before its chunk arrives. The marks
// themselves (colours and paths) live in brand-icon-catalog.ts, a chunk of its own that an editor loads only when the
// Brands category or a Search opens, or a document holds a mark. A parity test pins this set to that catalogue.
import type { BrandGroup } from './types';

// Every Brands id starts so; Technology ids never do.
export const BRAND_ICON_PREFIX = 'brand-';

export const BRAND_GROUPS: readonly { id: BrandGroup; label: string }[] = [
  { id: 'work', label: 'Work management' },
  { id: 'docs', label: 'Docs and knowledge' },
  { id: 'chat', label: 'Chat and meetings' },
  { id: 'code', label: 'Code' },
  { id: 'design', label: 'Design' },
  { id: 'crm', label: 'CRM and support' },
  { id: 'storage', label: 'Storage' },
  { id: 'commerce', label: 'Payments and commerce' },
  { id: 'automation', label: 'Automation' },
  { id: 'monitoring', label: 'Monitoring' },
];

export const BRAND_ICON_IDS: ReadonlySet<string> = new Set([
  // ---- Work management ----
  'brand-atlassian',
  'brand-jira',
  'brand-trello',
  'brand-asana',
  'brand-linear',
  'brand-clickup',
  'brand-monday',
  'brand-basecamp',
  'brand-todoist',
  'brand-airtable',
  // ---- Docs and knowledge ----
  'brand-confluence',
  'brand-notion',
  'brand-google-workspace',
  'brand-google-docs',
  'brand-google-sheets',
  'brand-google-slides',
  'brand-google-forms',
  'brand-microsoft-365',
  'brand-word',
  'brand-excel',
  'brand-powerpoint',
  'brand-sharepoint',
  'brand-coda',
  'brand-obsidian',
  'brand-evernote',
  // ---- Chat and meetings ----
  'brand-slack',
  'brand-microsoft-teams',
  'brand-zoom',
  'brand-google-meet',
  'brand-google-chat',
  'brand-discord',
  'brand-loom',
  'brand-mattermost',
  'brand-gmail',
  'brand-outlook',
  'brand-google-calendar',
  'brand-calendly',
  'brand-whatsapp',
  'brand-telegram',
  // ---- Code ----
  'brand-github',
  'brand-gitlab',
  'brand-bitbucket',
  'brand-github-actions',
  'brand-circleci',
  'brand-postman',
  'brand-netlify',
  // ---- Design ----
  'brand-figma',
  'brand-miro',
  'brand-sketch',
  'brand-framer',
  'brand-excalidraw',
  'brand-webflow',
  // ---- CRM and support ----
  'brand-salesforce',
  'brand-hubspot',
  'brand-zendesk',
  'brand-intercom',
  'brand-help-scout',
  'brand-mailchimp',
  'brand-zoho',
  'brand-typeform',
  'brand-surveymonkey',
  // ---- Storage ----
  'brand-google-drive',
  'brand-dropbox',
  'brand-box',
  'brand-onedrive',
  // ---- Payments and commerce ----
  'brand-stripe',
  'brand-paypal',
  'brand-shopify',
  'brand-square',
  'brand-squarespace',
  'brand-wordpress',
  'brand-wix',
  // ---- Automation ----
  'brand-zapier',
  'brand-make',
  'brand-n8n',
  'brand-ifttt',
  // ---- Monitoring ----
  'brand-datadog',
  'brand-sentry',
  'brand-pagerduty',
  'brand-grafana',
  'brand-new-relic',
  'brand-splunk',
  'brand-opsgenie',
  'brand-statuspage',
  'brand-google-analytics',
  'brand-mixpanel',
  'brand-hotjar',
]);

/** True when the id names a Brands mark (answered before the Brands chunk loads). */
export function isBrandIconId(id: string | undefined): boolean {
  return !!id && BRAND_ICON_IDS.has(id);
}

// Technology marks a Brands mark now stands for (docs/specs/010-palette/brand-icons.md "One mark per product"): a
// document holding one still draws it, but the pickers, the Searches and the MCP and CLI icon search offer only the
// Brands mark, so nobody is shown two GitHubs.
export const TECH_SUPERSEDED_BY_BRAND: Readonly<Record<string, string>> = {
  github: 'brand-github',
  gitlab: 'brand-gitlab',
};
