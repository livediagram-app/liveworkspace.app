// Brands catalogue DATA (docs/specs/010-palette/brand-icons.md): the everyday SaaS tools teams draw in process maps,
// tool landscapes, integration diagrams, slides and plans. A chunk of its own: the editor loads it only when the
// Brands category or a Search opens, or a document holds a mark (@liveworkspace/workbench/lib/icon-registry.ts), and
// nothing on an editor's first-load path may import it statically (only that dynamic import, the Workers' ./resolve
// and ./search, and tests). Pure data, exempt from the file-size budget as tech-icon-catalog.ts is.
//
// Each mark is the brand's own, from Simple Icons (CC0, pinned and vendored into simple-icons.generated.ts), drawn
// on a tile in the brand colour Simple Icons records, so it reads as one set with the Technology marks and keeps its
// colours on any canvas. A brand Simple Icons does not carry (its owner asked for it to be removed) gets a drawn
// stand-in: a generic glyph in the brand colour, labelled with the brand's name, never an imitation of its mark.
//
// Adding a mark: its slug in simple-icons-manifest.json (then `vendor:simple-icons`), its entry here, and its id in
// BRAND_ICON_IDS (brand-icon-ids.ts); a parity test pins the three together.
import { SIMPLE_ICON_MARKS } from './simple-icons.generated';
import type { BrandGroup, BrandIconDef } from './types';

// The mark fills this much of the 24-unit box, centred: about the area a Technology tile's glyph covers, so a
// filled mark and a stroked glyph read the same size side by side.
const MARK_UNITS = 13;
const MARK_SCALE = MARK_UNITS / 24;
const MARK_OFFSET = (24 - MARK_UNITS) / 2;

// The ink a mark is filled in: white on a dark or mid brand colour, near-black on a light one, whichever keeps the
// mark at 3:1 or more against its tile (WCAG 1.4.11 for graphics). White holds 3:1 up to a luminance of 0.30.
const LIGHT_TILE_LUMINANCE = 0.3;
export const DARK_INK = '#18181b';
export const WHITE_INK = '#ffffff';

// A tile too close to a canvas colour to show its own edge gets a hairline ring: a light one on a near-black tile (on
// a dark canvas it would vanish), a dark one on a near-white tile (on a light canvas).
const NEAR_BLACK_LUMINANCE = 0.03;
const NEAR_WHITE_LUMINANCE = 0.7;

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** The WCAG relative luminance of a #RRGGBB colour. */
export function luminance(hex: string): number {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
}

/** The ink for a mark on a tile of this colour. */
export function inkOn(hex: string): string {
  return luminance(hex) > LIGHT_TILE_LUMINANCE ? DARK_INK : WHITE_INK;
}

/** The hairline ring a tile of this colour needs to keep its edge on a canvas, or '' for none. */
export function tileRing(hex: string): string {
  const l = luminance(hex);
  const ring = l < NEAR_BLACK_LUMINANCE ? '#fff' : l > NEAR_WHITE_LUMINANCE ? '#000' : null;
  return ring
    ? `<rect x="1.875" y="1.875" width="20.25" height="20.25" rx="4.125" fill="none" stroke="${ring}" stroke-opacity=".3" stroke-width=".75"/>`
    : '';
}

type Base = {
  id: string;
  label?: string;
  short?: string;
  group: BrandGroup;
  aliases?: string;
  keywords: string;
};

function si(slug: string, base: Base): BrandIconDef {
  const mark = SIMPLE_ICON_MARKS[slug];
  if (!mark) throw new Error(`brand-icon-catalog: ${slug} is not vendored`);
  const color = `#${mark.hex}`;
  return {
    id: base.id,
    label: base.label ?? mark.title,
    ...(base.short ? { short: base.short } : null),
    group: base.group,
    aliases: base.aliases ?? '',
    keywords: base.keywords,
    color,
    glyph:
      tileRing(color) +
      `<path fill="${inkOn(color)}" stroke="none" transform="translate(${MARK_OFFSET} ${MARK_OFFSET}) scale(${MARK_SCALE.toFixed(4)})" d="${mark.path}"/>`,
    source: 'simple-icons',
  };
}

// A drawn stand-in: our own line-art glyph (stroked white by the renderer, as a Technology glyph is) on the brand
// colour.
function drawn(base: Base & { label: string; color: string; glyph: string }): BrandIconDef {
  return {
    id: base.id,
    label: base.label,
    ...(base.short ? { short: base.short } : null),
    group: base.group,
    aliases: base.aliases ?? '',
    keywords: base.keywords,
    color: base.color,
    glyph: tileRing(base.color) + base.glyph,
    source: 'drawn',
  };
}

export const BRAND_ICON_CATALOG: BrandIconDef[] = [
  // ---- Work management ----
  si('atlassian', { id: 'brand-atlassian', group: 'work', keywords: 'software suite' }),
  si('jira', {
    id: 'brand-jira',
    group: 'work',
    aliases: 'jira software jira cloud atlassian',
    keywords: 'issues tickets tracker bugs sprint backlog',
  }),
  si('trello', {
    id: 'brand-trello',
    group: 'work',
    aliases: 'atlassian',
    keywords: 'kanban board cards',
  }),
  si('asana', { id: 'brand-asana', group: 'work', keywords: 'tasks projects work management' }),
  si('linear', {
    id: 'brand-linear',
    group: 'work',
    aliases: 'linear app',
    keywords: 'issues tracker sprint',
  }),
  si('clickup', {
    id: 'brand-clickup',
    group: 'work',
    aliases: 'click up',
    keywords: 'tasks projects',
  }),
  drawn({
    id: 'brand-monday',
    label: 'Monday.com',
    short: 'Monday',
    group: 'work',
    aliases: 'monday work os',
    keywords: 'boards projects work management',
    color: '#6161FF',
    glyph:
      '<rect x="6" y="6.5" width="3" height="11" rx="1"/><rect x="10.5" y="6.5" width="3" height="7.5" rx="1"/><rect x="15" y="6.5" width="3" height="9.5" rx="1"/>',
  }),
  si('basecamp', { id: 'brand-basecamp', group: 'work', keywords: 'projects teams' }),
  si('todoist', { id: 'brand-todoist', group: 'work', keywords: 'tasks to do list' }),
  si('airtable', { id: 'brand-airtable', group: 'work', keywords: 'database spreadsheet base' }),
  // ---- Docs and knowledge ----
  si('confluence', {
    id: 'brand-confluence',
    group: 'docs',
    aliases: 'atlassian wiki',
    keywords: 'wiki pages knowledge base docs',
  }),
  si('notion', { id: 'brand-notion', group: 'docs', keywords: 'docs wiki notes knowledge' }),
  si('google', {
    id: 'brand-google-workspace',
    label: 'Google Workspace',
    short: 'Workspace',
    group: 'docs',
    aliases: 'g suite gsuite google apps google',
    keywords: 'office suite docs mail',
  }),
  si('googledocs', {
    id: 'brand-google-docs',
    short: 'Docs',
    group: 'docs',
    aliases: 'gdocs',
    keywords: 'document word processor',
  }),
  si('googlesheets', {
    id: 'brand-google-sheets',
    short: 'Sheets',
    group: 'docs',
    aliases: 'gsheets',
    keywords: 'spreadsheet',
  }),
  si('googleslides', {
    id: 'brand-google-slides',
    short: 'Slides',
    group: 'docs',
    aliases: 'gslides',
    keywords: 'presentation deck',
  }),
  si('googleforms', {
    id: 'brand-google-forms',
    short: 'Forms',
    group: 'docs',
    keywords: 'survey form',
  }),
  drawn({
    id: 'brand-microsoft-365',
    label: 'Microsoft 365',
    short: 'M365',
    group: 'docs',
    aliases: 'office 365 o365 ms office microsoft office',
    keywords: 'office suite',
    color: '#D83B01',
    glyph:
      '<circle cx="8" cy="8" r=".9"/><circle cx="12" cy="8" r=".9"/><circle cx="16" cy="8" r=".9"/><circle cx="8" cy="12" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="16" cy="12" r=".9"/><circle cx="8" cy="16" r=".9"/><circle cx="12" cy="16" r=".9"/><circle cx="16" cy="16" r=".9"/>',
  }),
  drawn({
    id: 'brand-word',
    label: 'Microsoft Word',
    short: 'Word',
    group: 'docs',
    aliases: 'ms word microsoft 365 office',
    keywords: 'document word processor',
    color: '#2B579A',
    glyph: '<path d="M7.5 5.5h6l3 3v10h-9Z"/><path d="M13.5 5.5v3h3M10 12h4M10 14.5h4M10 17h2.5"/>',
  }),
  drawn({
    id: 'brand-excel',
    label: 'Microsoft Excel',
    short: 'Excel',
    group: 'docs',
    aliases: 'ms excel microsoft 365 office',
    keywords: 'spreadsheet',
    color: '#217346',
    glyph:
      '<rect x="6" y="6.5" width="12" height="11" rx="1.5"/><path d="M6 10.2h12M6 13.8h12M10 6.5v11M14 6.5v11"/>',
  }),
  drawn({
    id: 'brand-powerpoint',
    label: 'Microsoft PowerPoint',
    short: 'PowerPoint',
    group: 'docs',
    aliases: 'ms powerpoint ppt microsoft 365 office',
    keywords: 'presentation slides deck',
    color: '#B7472A',
    glyph:
      '<rect x="5.5" y="6" width="13" height="9" rx="1"/><path d="M12 15v3M9.5 18h5M9.5 12.5v-2M12 12.5v-3.5M14.5 12.5v-1.5"/>',
  }),
  drawn({
    id: 'brand-sharepoint',
    label: 'Microsoft SharePoint',
    short: 'SharePoint',
    group: 'docs',
    aliases: 'ms sharepoint microsoft 365 office',
    keywords: 'intranet sites documents',
    color: '#038387',
    glyph:
      '<circle cx="8" cy="12" r="2"/><circle cx="16" cy="7.5" r="2"/><circle cx="16" cy="16.5" r="2"/><path d="m9.8 11 4.4-2.5M9.8 13l4.4 2.5"/>',
  }),
  si('coda', { id: 'brand-coda', group: 'docs', keywords: 'docs tables' }),
  si('obsidian', { id: 'brand-obsidian', group: 'docs', keywords: 'notes markdown knowledge' }),
  si('evernote', { id: 'brand-evernote', group: 'docs', keywords: 'notes' }),
  // ---- Chat and meetings ----
  drawn({
    id: 'brand-slack',
    label: 'Slack',
    group: 'chat',
    keywords: 'chat messaging channels',
    color: '#4A154B',
    glyph: '<path d="M10.5 6 9.5 18M14.5 6l-1 12M6.5 10h11M6.5 14h11"/>',
  }),
  drawn({
    id: 'brand-microsoft-teams',
    label: 'Microsoft Teams',
    short: 'Teams',
    group: 'chat',
    aliases: 'ms teams microsoft 365',
    keywords: 'chat meetings video calls',
    color: '#6264A7',
    glyph:
      '<circle cx="10" cy="9" r="2.5"/><path d="M5.5 17.5a4.5 4.5 0 0 1 9 0"/><circle cx="16" cy="9.5" r="1.8"/><path d="M15.5 13.2a3.5 3.5 0 0 1 3 4.3"/>',
  }),
  si('zoom', { id: 'brand-zoom', group: 'chat', keywords: 'video meetings calls' }),
  si('googlemeet', {
    id: 'brand-google-meet',
    short: 'Meet',
    group: 'chat',
    keywords: 'video meetings calls',
  }),
  si('googlechat', {
    id: 'brand-google-chat',
    short: 'Chat',
    group: 'chat',
    aliases: 'hangouts',
    keywords: 'messaging',
  }),
  si('discord', { id: 'brand-discord', group: 'chat', keywords: 'chat community voice' }),
  si('loom', { id: 'brand-loom', group: 'chat', keywords: 'video recording async' }),
  si('mattermost', { id: 'brand-mattermost', group: 'chat', keywords: 'chat messaging' }),
  si('gmail', {
    id: 'brand-gmail',
    group: 'chat',
    aliases: 'google mail',
    keywords: 'email inbox',
  }),
  drawn({
    id: 'brand-outlook',
    label: 'Microsoft Outlook',
    short: 'Outlook',
    group: 'chat',
    aliases: 'ms outlook microsoft 365 office',
    keywords: 'email calendar inbox',
    color: '#0078D4',
    glyph: '<rect x="5.5" y="7" width="13" height="10" rx="1.5"/><path d="m6 8 6 4.5L18 8"/>',
  }),
  si('googlecalendar', {
    id: 'brand-google-calendar',
    short: 'Calendar',
    group: 'chat',
    aliases: 'gcal',
    keywords: 'calendar schedule',
  }),
  si('calendly', { id: 'brand-calendly', group: 'chat', keywords: 'scheduling booking calendar' }),
  si('whatsapp', { id: 'brand-whatsapp', group: 'chat', keywords: 'chat messaging' }),
  si('telegram', { id: 'brand-telegram', group: 'chat', keywords: 'chat messaging' }),
  // ---- Code ----
  si('github', {
    id: 'brand-github',
    group: 'code',
    aliases: 'git hub',
    keywords: 'git repository source code',
  }),
  si('gitlab', {
    id: 'brand-gitlab',
    group: 'code',
    aliases: 'git lab',
    keywords: 'git repository ci',
  }),
  si('bitbucket', {
    id: 'brand-bitbucket',
    group: 'code',
    aliases: 'atlassian',
    keywords: 'git repository',
  }),
  si('githubactions', {
    id: 'brand-github-actions',
    short: 'Actions',
    group: 'code',
    aliases: 'gh actions',
    keywords: 'ci cd pipeline workflow',
  }),
  si('circleci', {
    id: 'brand-circleci',
    group: 'code',
    aliases: 'circle ci',
    keywords: 'ci cd pipeline',
  }),
  si('postman', { id: 'brand-postman', group: 'code', keywords: 'api testing' }),
  si('netlify', { id: 'brand-netlify', group: 'code', keywords: 'hosting deploy' }),
  // ---- Design ----
  si('figma', { id: 'brand-figma', group: 'design', keywords: 'design prototype ui' }),
  si('miro', { id: 'brand-miro', group: 'design', keywords: 'whiteboard board workshop' }),
  si('sketch', { id: 'brand-sketch', group: 'design', keywords: 'design ui' }),
  si('framer', { id: 'brand-framer', group: 'design', keywords: 'design prototype website' }),
  si('excalidraw', { id: 'brand-excalidraw', group: 'design', keywords: 'whiteboard sketch' }),
  si('webflow', { id: 'brand-webflow', group: 'design', keywords: 'website builder' }),
  // ---- CRM and support ----
  drawn({
    id: 'brand-salesforce',
    label: 'Salesforce',
    group: 'crm',
    aliases: 'sfdc',
    keywords: 'crm sales customers',
    color: '#00A1E0',
    glyph:
      '<path d="M7.5 16.45h9a2.8 2.8 0 0 0 .2-5.6 4 4 0 0 0-7.6-.9A3 3 0 0 0 7.5 16.45Z"/><path d="m10 14.25 1.5-1.3 1.3.9 1.7-1.7"/>',
  }),
  si('hubspot', {
    id: 'brand-hubspot',
    group: 'crm',
    aliases: 'hub spot',
    keywords: 'crm marketing sales',
  }),
  si('zendesk', { id: 'brand-zendesk', group: 'crm', keywords: 'support helpdesk tickets' }),
  si('intercom', { id: 'brand-intercom', group: 'crm', keywords: 'support chat customers' }),
  si('helpscout', {
    id: 'brand-help-scout',
    group: 'crm',
    aliases: 'helpscout',
    keywords: 'support helpdesk',
  }),
  si('mailchimp', {
    id: 'brand-mailchimp',
    label: 'Mailchimp',
    group: 'crm',
    keywords: 'email marketing newsletter',
  }),
  si('zoho', { id: 'brand-zoho', group: 'crm', keywords: 'crm suite' }),
  si('typeform', { id: 'brand-typeform', group: 'crm', keywords: 'forms survey' }),
  si('surveymonkey', {
    id: 'brand-surveymonkey',
    group: 'crm',
    aliases: 'survey monkey',
    keywords: 'survey forms',
  }),
  // ---- Storage ----
  si('googledrive', {
    id: 'brand-google-drive',
    short: 'Drive',
    group: 'storage',
    aliases: 'gdrive',
    keywords: 'files cloud storage',
  }),
  si('dropbox', { id: 'brand-dropbox', group: 'storage', keywords: 'files cloud storage' }),
  si('box', { id: 'brand-box', group: 'storage', keywords: 'files cloud storage' }),
  drawn({
    id: 'brand-onedrive',
    label: 'Microsoft OneDrive',
    short: 'OneDrive',
    group: 'storage',
    aliases: 'ms onedrive one drive microsoft 365',
    keywords: 'files cloud storage',
    color: '#0078D4',
    glyph: '<path d="M7 17h10a3 3 0 0 0 .3-6 4.5 4.5 0 0 0-8.6-1.3A3.5 3.5 0 0 0 7 17Z"/>',
  }),
  // ---- Payments and commerce ----
  si('stripe', { id: 'brand-stripe', group: 'commerce', keywords: 'payments billing' }),
  si('paypal', { id: 'brand-paypal', group: 'commerce', aliases: 'pay pal', keywords: 'payments' }),
  si('shopify', { id: 'brand-shopify', group: 'commerce', keywords: 'shop store ecommerce' }),
  si('square', { id: 'brand-square', group: 'commerce', keywords: 'payments point of sale' }),
  si('squarespace', {
    id: 'brand-squarespace',
    group: 'commerce',
    keywords: 'website builder store',
  }),
  si('wordpress', {
    id: 'brand-wordpress',
    group: 'commerce',
    aliases: 'wp',
    keywords: 'website blog cms',
  }),
  si('wix', { id: 'brand-wix', group: 'commerce', keywords: 'website builder' }),
  // ---- Automation ----
  si('zapier', {
    id: 'brand-zapier',
    group: 'automation',
    keywords: 'automation integration workflow',
  }),
  si('make', {
    id: 'brand-make',
    group: 'automation',
    aliases: 'integromat',
    keywords: 'automation integration workflow',
  }),
  si('n8n', { id: 'brand-n8n', group: 'automation', keywords: 'automation workflow' }),
  si('ifttt', { id: 'brand-ifttt', group: 'automation', keywords: 'automation applets' }),
  // ---- Monitoring ----
  si('datadog', {
    id: 'brand-datadog',
    group: 'monitoring',
    keywords: 'monitoring observability metrics',
  }),
  si('sentry', { id: 'brand-sentry', group: 'monitoring', keywords: 'errors monitoring' }),
  si('pagerduty', {
    id: 'brand-pagerduty',
    group: 'monitoring',
    aliases: 'pager duty',
    keywords: 'on call incidents alerts',
  }),
  si('grafana', { id: 'brand-grafana', group: 'monitoring', keywords: 'dashboards metrics' }),
  si('newrelic', {
    id: 'brand-new-relic',
    group: 'monitoring',
    aliases: 'newrelic',
    keywords: 'monitoring observability',
  }),
  si('splunk', { id: 'brand-splunk', group: 'monitoring', keywords: 'logs siem' }),
  si('opsgenie', {
    id: 'brand-opsgenie',
    group: 'monitoring',
    aliases: 'atlassian',
    keywords: 'on call alerts',
  }),
  si('statuspage', {
    id: 'brand-statuspage',
    group: 'monitoring',
    aliases: 'atlassian',
    keywords: 'status incidents',
  }),
  si('googleanalytics', {
    id: 'brand-google-analytics',
    short: 'Analytics',
    group: 'monitoring',
    aliases: 'ga ga4',
    keywords: 'web analytics',
  }),
  si('mixpanel', { id: 'brand-mixpanel', group: 'monitoring', keywords: 'product analytics' }),
  si('hotjar', { id: 'brand-hotjar', group: 'monitoring', keywords: 'heatmaps analytics' }),
];
