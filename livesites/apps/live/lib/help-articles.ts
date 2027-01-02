// Single source for help-centre deep links used by the editor (docs/specs/018-help/contextual-help-links.md).
//
// This map is the live app's one source for help article slugs: surfaces
// reference a symbolic key, never a hand-written `/help/...` URL, so a slug
// change is a one-line edit here. (Search is different: the SearchPanel's
// Help group derives from the full @livesites/help-registry catalogue in
// help-search.ts; this map exists for the surfaces that link ONE article.)
//
// Each value is the NESTED slug (the path under /help): usually an
// article's categorySlug/slug (matching its page.mdx path in apps/help),
// but it may also be a category LANDING path (e.g. `palette` points at the
// palette overview page.tsx) when the editor links to a whole section
// rather than one article. A key pointing at a path that resolves to no
// help page is a bug, the same way an unregistered help article is - keep
// these in sync with @livesites/help-registry.
//
// livesites's help shows a site's own articles, not the fork's canvas, palette and wireframe ones (they answer
// livesites's address with a redirect away). The keys the shared editor code still names (@liveworkspace/workbench: the
// tab style, the tool panels, the Map) point at the nearest article livesites does show.

import { COMMUNITY_HELP } from '@livesites/help-registry/community';
import { helpPathTelemetryId } from '@livesites/help-registry/telemetry';

export const HELP_ARTICLES = {
  // Sharing
  sharing: 'collaboration/sharing',
  shareLinkExpiry: 'collaboration/sharing/share-link-expiry',
  sharePasswords: 'collaboration/sharing/share-passwords',
  requestApproval: 'collaboration/sharing/request-approval',
  // The Community's own help map holds the path (the public sites link it too).
  community: COMMUNITY_HELP.sharing.path,
  alignmentGuides: 'user-interface/settings',
  panelOpacity: 'user-interface/settings',
  // One key per tool panel, so every mode's panel can point at the article
  // that explains it (docs/specs/018-help/contextual-help-links.md). Each of these resolves to a real page: a key
  // pointing at nothing is a bug, the same way an unregistered article is.
  laser: 'canvas/follow-along',
  spotlight: 'canvas/follow-along',
  eraser: 'user-interface/panel-layout',
  formatPainter: 'site/style',
  // AI
  connectAiTool: 'account-and-data/connect-ai-mcp',
  // Tabs / import-export
  exportingDiagrams: 'account-and-data/exporting-designs',
  apiTokens: 'account-and-data/api-tokens',
  trash: 'account-and-data/trash',
  // Canvas / themes
  changingTheBackground: 'site/style',
  changingTheme: 'site/style',
  videosAndEmbeds: 'site/videos-and-embeds',
  choosingAFinish: 'site/style',
  choosingFonts: 'site/style',
  // Comments and presence
  comments: 'collaboration/comments',
  livePresence: 'collaboration/live-presence',
  assignedActions: 'collaboration/assigned-actions',
  // Explorer / data
  // Standing panels.
  explorerPanel: 'explorer/explorer-panel',
  layers: 'site/section-library',
  minimap: 'user-interface/zoom-controls',
  home: 'explorer/home',
  // The Inbox's article keeps the slug it had as Activity, so links already out there keep working.
  inbox: 'explorer/activity',
  recentSites: 'explorer/recent',
  sharedWithYou: 'explorer/shared-with-you',
  folders: 'explorer/folders',
  defaultFolders: 'explorer/folders/default-folders',
  explorerFilters: 'explorer/filters',
  // The shared Explorer's other views, each its page header's Help (lib/explorer-host.ts explorerHelpHref).
  myWork: 'explorer/personal-space',
  teamSpaces: 'explorer/team-spaces',
  explorerPage: 'explorer/explorer-page',
  dataElements: 'site/connected-content',
  sankeyDiagram: 'site/section-library',
  palette: 'user-interface/panel-layout',
  whatWeCollect: 'privacy-and-security/what-we-collect',
  // The Automations screen's How Rules Work and its gate (docs/specs/013-workspace/automations.md "The screen").
  automations: 'tools/automations',
  // Onboarding / empty states
  templates: 'getting-started/start-a-site',
  // The right panel's Design, for the selection (docs/specs/004-interface-design/site-editor.md "The right panel").
  editingASelection: 'site/editing-a-selection',
  keyboardShortcuts: 'getting-started/keyboard-essentials',
  // The Contents panel's Help: Working with Pages, where Contents is told.
  workingWithPages: 'site/pages-and-routes',
  // The Image dialog's Help (the palette's Image tool and every image picker).
  images: 'site/section-library',
  // The Publish panel's Site Pictures: the favicon's and the social picture's windows.
  // The Dashboard's foot: what a visit is and how it is counted.
  siteDashboard: 'publishing/site-dashboard',
  // Enquiries' window, Send On and the Contact form's settings (docs/specs/040-publishing/enquiries.md).
  enquiries: 'publishing/enquiries',
  // The timed changes' window (docs/specs/040-publishing/timed-changes.md).
  timedChanges: 'publishing/timed-changes',
  favicon: 'publishing/publish-your-site',
  socialPicture: 'publishing/seo',
  // The name prompt a guest sees before joining in.
  guestIdentity: 'account-and-data/guest-identity',
  guestVsAccount: 'getting-started/guest-vs-account',
  // Load recovery (docs/specs/007-editor/load-recovery.md).
  siteNotLoading: 'troubleshooting/design-not-loading',
} as const;

export type HelpArticleKey = keyof typeof HELP_ARTICLES;

// The hover card every help link shows for an article unless a surface passes
// its own (docs/specs/018-help/contextual-help-links.md): a "Learn about …" title naming the thing the reader is
// looking at, and one line saying what the article will do for them. One
// table, so a panel, a dialog header and a settings row that all point at
// the same article say the same thing, and a `?` never falls back to a bare
// "Learn More" that tells the reader nothing about where it goes.
export const HELP_LINK_COPY: Record<HelpArticleKey, { title: string; description: string }> = {
  workingWithPages: {
    title: 'Learn about Pages',
    description: "Add, nest, reorder and set up the site's pages and their addresses.",
  },
  images: {
    title: 'Learn about images',
    description: 'Upload an image, pick one from your gallery, or search for one.',
  },
  timedChanges: {
    title: 'Learn about Timed Changes',
    description: 'Notices and changes that go up and come down by themselves.',
  },
  enquiries: {
    title: 'Learn about Enquiries',
    description: 'Where a form’s answers go, how long they are kept, and what each one costs.',
  },
  siteDashboard: {
    title: 'Learn about the Dashboard',
    description: 'What a visit is, how it is counted, and what is never kept.',
  },
  favicon: {
    title: 'Learn about the favicon',
    description: 'What browser tabs show, the size it needs, and when it goes live.',
  },
  socialPicture: {
    title: 'Learn about shared links',
    description: 'The picture, title and description a shared link shows.',
  },
  guestIdentity: {
    title: 'Learn about guest identity',
    description: 'How the app knows your name and your work before you sign in.',
  },
  automations: {
    title: 'Learn about Automations',
    description: 'Rules a site runs on its own: triggers, steps, templates and the Audit Trail.',
  },
  sharing: {
    title: 'Learn about sharing',
    description: 'Roles, live collaboration, and how share links work.',
  },
  shareLinkExpiry: {
    title: 'Learn about link expiry',
    description: 'How long a share link lasts and where expired links go.',
  },
  sharePasswords: {
    title: 'Learn about share passwords',
    description: 'How the optional password gate protects every link.',
  },
  requestApproval: {
    title: 'Learn about requesting approval',
    description: 'Who can approve, what they see and how answers come back.',
  },
  community: {
    title: 'Learn about the Community',
    description: 'Sharing a site publicly, and how people find and copy it.',
  },
  alignmentGuides: {
    title: 'Learn about alignment guides',
    description: 'How snap lines help you line elements up.',
  },
  panelOpacity: {
    title: 'Learn about panel opacity',
    description: 'Make the panels translucent so the canvas shows through.',
  },
  laser: {
    title: 'Learn about the Laser',
    description: 'Tips for pointing things out to the room without touching the site.',
  },
  spotlight: {
    title: 'Learn about the Spotlight',
    description: 'Tips for dimming everything but the part you are talking about.',
  },
  eraser: {
    title: 'Learn about the Eraser',
    description: 'Tips for rubbing out sketches and elements without selecting them first.',
  },
  formatPainter: {
    title: 'Learn about the Format Painter',
    description: "Tips for copying one element's look onto others.",
  },
  editingASelection: {
    title: 'Learn about Editing a Selection',
    description: 'Change the words, look and layout of what you selected, per breakpoint.',
  },
  connectAiTool: {
    title: 'Learn about connecting AI tools',
    description: 'Drive your sites from Claude, Cursor, and other AI tools over MCP.',
  },
  exportingDiagrams: {
    title: 'Learn about exporting',
    description: 'What each export format is for and how to use it.',
  },
  apiTokens: {
    title: 'Learn about API tokens',
    description: 'Create tokens to call the livesites API from your own scripts.',
  },
  trash: {
    title: 'Learn about the Trash',
    description: 'How long deleted sites wait, and how to restore one.',
  },
  changingTheBackground: {
    title: 'Learn about the canvas',
    description: 'Tips for the background, patterns and the canvas behind what you draw.',
  },
  videosAndEmbeds: {
    title: 'Learn about videos and embeds',
    description: 'Which links work, and what visitors see.',
  },
  changingTheme: {
    title: 'Learn about Style',
    description: "Presets, Shuffle, Remix and the fine tuning of the whole site's look.",
  },
  choosingAFinish: {
    title: 'Learn about finishes',
    description: 'Drawing a tab crisp and print-ready, sketched by hand, or in bold marker.',
  },
  choosingFonts: {
    title: 'Learn about fonts',
    description: 'Tips for choosing a typeface and text size for a tab.',
  },
  comments: {
    title: 'Learn about comments',
    description: 'Tips and tricks for discussing a site right on the canvas.',
  },
  assignedActions: {
    title: 'Learn about assigned actions',
    description: 'Assign work on an element to yourself or a teammate and track it until done.',
  },
  explorerPanel: {
    title: 'Learn about the Explorer',
    description: 'Tips and tricks to help you get the most out of the Explorer.',
  },
  layers: {
    title: 'Learn about layers',
    description: 'Tips and tricks for stacking, hiding and locking parts of a tab.',
  },
  minimap: {
    title: 'Learn about the Map',
    description: 'Tips for finding your way around a big canvas.',
  },
  home: {
    title: 'Learn about Home',
    description: 'Most Used, Recent and what was shared with you recently.',
  },
  inbox: {
    title: 'Learn about the Inbox',
    description: 'Open actions assigned to you or by you, and comment threads you are in.',
  },
  recentSites: {
    title: 'Learn about Recent',
    description: 'Your most recently opened sites, personal and team, in one list.',
  },
  sharedWithYou: {
    title: 'Learn about Shared With Me',
    description: 'Sites other people have shared with you, collected here.',
  },
  folders: {
    title: 'Learn about folders',
    description: 'Tips for organising sites into a nestable tree of folders.',
  },
  myWork: {
    title: 'Learn about My Work',
    description: 'Every site you made, in folders or none.',
  },
  teamSpaces: {
    title: 'Learn about team spaces',
    description: 'The sites and folders a team shares.',
  },
  explorerPage: {
    title: 'Learn about the Explorer',
    description: 'Find, open and organise every site.',
  },
  defaultFolders: {
    title: 'Learn about default folders',
    description: 'Where new sites land when you pick no place.',
  },
  explorerFilters: {
    title: 'Learn about search and filters',
    description: 'Narrow any list with words, chips or typed filters like made-by:ai.',
  },
  dataElements: {
    title: 'Learn about Connected Content',
    description: 'Fill sections from a plan, a sheet or a knowledgebase, and keep them in step.',
  },
  sankeyDiagram: {
    title: 'Learn about Sankey diagrams',
    description: 'Writing flows, reading the bands, and styling nodes and labels.',
  },
  palette: {
    title: 'Learn about the Palette',
    description: 'Tips and tricks to help you get the most out of the Palette.',
  },
  whatWeCollect: {
    title: 'Learn about what we collect',
    description: "Exactly which anonymous events are sent, and what isn't.",
  },
  templates: {
    title: 'Learn about templates',
    description: 'How templates give you a themed starting point.',
  },

  livePresence: {
    title: 'Learn about live presence',
    description: 'Who is in the site, where they are, and following them.',
  },
  keyboardShortcuts: {
    title: 'Learn about keyboard shortcuts',
    description: 'The full shortcut reference and tips for faster editing.',
  },
  guestVsAccount: {
    title: 'Learn about guest vs account',
    description: 'What changes when you sign in, and what stays the same.',
  },
  siteNotLoading: {
    title: 'Learn about loading problems',
    description: 'Steps to try when a site will not open.',
  },
};

/** Absolute in-app path to a help article, opened in a new tab. */
export function helpArticleHref(key: HelpArticleKey): string {
  return `/help/${HELP_ARTICLES[key]}/`;
}

/**
 * The article's telemetry id, used as the `type` on a help-link click
 * (`UI·Opened`). The full nested slug contains slashes, which
 * TELEMETRY_TYPE_PATTERN rejects; the registry's per-article id (docs/specs/017-telemetry/telemetry.md) is
 * a bounded token that, unlike the bare leaf segment, is unique per article
 * and matches what the help centre itself reports for the same page.
 */
export function helpArticleTelemetryId(key: HelpArticleKey): string {
  return helpPathTelemetryId(HELP_ARTICLES[key]);
}
