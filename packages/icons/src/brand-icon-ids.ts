// The Brands catalogue's first-load surface (docs/specs/010-palette/brand-icons.md): its groups, and every mark's
// id as a small set, so the render dispatch (`isTechIconId`, which answers for both coloured catalogues), the
// fold-into-shape exclusion and the connector geometry know a Brands mark before its chunk arrives. The marks
// themselves (colours and paths) live in brand-icon-catalog.ts, a chunk of its own that an editor loads only when the
// Brands category or a Search opens, or a document holds a mark. A parity test pins this set to that catalogue.
import type { BrandGroup } from './types';

// Every Brands id starts so; Technology ids never do.
export const BRAND_ICON_PREFIX = 'brand-';

// Each group's name is one short word, so it fits one line on a browse tile, the Toolbar strip and the rail (Work
// Tracker 1979, Thomas 2026-12-19: "shorter brand category names, they wrap"). `keywords` are the words the group is
// searched by: its name and the longer one it once had, so "knowledge", "meetings", "support" or "commerce" still
// find its marks, and no other word, so no other search's ranking moves. Ids never change: saved recents and links
// keep working.
/** The longest a group's name may be, in characters, to fit one line where it is narrowest: the rail's 188px row less
 *  its glyph and count leaves about 110px of 12.5px text, and 10 of the widest letters (0.65em) take 81px. "Monitoring"
 *  and "Automation" are 10; "Payments and commerce" (21) took two lines. */
export const BRAND_GROUP_LABEL_MAX = 10;

export const BRAND_GROUPS: readonly { id: BrandGroup; label: string; keywords: string }[] = [
  { id: 'work', label: 'Work', keywords: 'work management' },
  { id: 'docs', label: 'Docs', keywords: 'docs knowledge' },
  { id: 'chat', label: 'Chat', keywords: 'chat meetings' },
  { id: 'code', label: 'Code', keywords: 'code' },
  { id: 'design', label: 'Design', keywords: 'design' },
  { id: 'crm', label: 'CRM', keywords: 'crm support' },
  { id: 'storage', label: 'Storage', keywords: 'storage' },
  { id: 'commerce', label: 'Payments', keywords: 'payments commerce' },
  { id: 'automation', label: 'Automation', keywords: 'automation' },
  { id: 'monitoring', label: 'Monitoring', keywords: 'monitoring' },
];

/** What a Brands group is found by in a search: its name and the words it was once named by. */
export function brandGroupWords(group: BrandGroup): string {
  return BRAND_GROUPS.find((g) => g.id === group)?.keywords ?? '';
}

export const BRAND_ICON_IDS: ReadonlySet<string> = new Set([
  // ---- Work ----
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
  // ---- Docs ----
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
  // ---- Chat ----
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
  // ---- CRM ----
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
  // ---- Payments ----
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
