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
// livesites's address with a redirect away). The keys the fork's surfaces still carry point at the nearest article
// livesites does show: the tab style's type, colour and finish at Theme Studio, the element tours at the Section
// Library, the link picker at Pages and Routes, templates at Start a Site.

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
  // Palette behaviour
  // The embed's article is linked from the link picker, when it is restricted to a URL
  // (docs/specs/009-elements/embed-providers.md).
  embedElements: 'site/pages-and-routes',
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
  importTabs: 'account-and-data/exporting-designs',
  // The Add to Another picker (components/dialogs/TabOrganiseDialogs.tsx); a site has one tab and no tab guides.
  linkingTabs: 'site/pages-and-routes',
  // Teams
  // Canvas / themes
  changingTheBackground: 'site/style',
  changingTheme: 'site/style',
  choosingAFinish: 'site/style',
  choosingFonts: 'site/style',
  // Links / activity / comments
  links: 'site/pages-and-routes',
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
  recentDesigns: 'explorer/recent',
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
  // The round-two element tours' closing cards (docs/specs/007-editor/element-tours.md).
  stacks: 'site/section-library',
  conceptGraphics: 'site/section-library',
  palette: 'user-interface/panel-layout',
  whatWeCollect: 'privacy-and-security/what-we-collect',
  // The Automations screen's How Rules Work and its gate (docs/specs/013-workspace/automations.md "The screen").
  automations: 'tools/automations',
  // Onboarding / empty states
  templates: 'getting-started/start-a-site',
  wireframePages: 'site/pages-and-routes',
  // The Inspect panel's header (docs/specs/007-editor/wireframe-pages.md "Inspect").
  inspect: 'site/breakpoints-and-overrides',
  // The right panel's Design, for the selection (docs/specs/004-interface-design/site-editor.md "The right panel").
  editingASelection: 'site/editing-a-selection',
  // Each page kind's Show Me links its own article (docs/specs/007-editor/pages-tour.md).
  keyboardShortcuts: 'getting-started/keyboard-essentials',
  // The Contents panel's Help: Working with Pages, where Contents is told.
  workingWithPages: 'site/pages-and-routes',
  // Bulk Create's Help in Tools (docs/specs/007-editor/bulk-create.md).
  bulkCreate: 'site/pages-and-routes',
  // The Image dialog's Help (the palette's Image tool and every image picker).
  images: 'site/section-library',
  // The name prompt a guest sees before joining in.
  guestIdentity: 'account-and-data/guest-identity',
  guestVsAccount: 'getting-started/guest-vs-account',
  // Load recovery (docs/specs/007-editor/load-recovery.md).
  designNotLoading: 'troubleshooting/design-not-loading',
} as const;

export type HelpArticleKey = keyof typeof HELP_ARTICLES;

// The hover card every help link shows for an article unless a surface passes
// its own (docs/specs/018-help/contextual-help-links.md): a "Learn about …" title naming the thing the reader is
// looking at, and one line saying what the article will do for them. One
// table, so a panel, a dialog header and a settings row that all point at
// the same article say the same thing, and a `?` never falls back to a bare
// "Learn More" that tells the reader nothing about where it goes.
export const HELP_LINK_COPY: Record<HelpArticleKey, { title: string; description: string }> = {
  bulkCreate: {
    title: 'Learn about Bulk Create',
    description: 'Make a page per row of a Sheet or CSV from one template page.',
  },
  workingWithPages: {
    title: 'Learn about Pages',
    description: "Add, nest, reorder and set up the site's pages and their addresses.",
  },
  images: {
    title: 'Learn about images',
    description: 'Upload an image, pick one from your gallery, or search for one.',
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
  embedElements: {
    title: 'Learn about embeds',
    description: 'Which services can be embedded, and how they load.',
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
  inspect: {
    title: 'Learn about Inspect',
    description:
      'Read sizes, spacing, colours and type off a wireframe, and hand them to developers.',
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
  importTabs: {
    title: 'Learn about importing tabs',
    description: 'What you can import and how it replaces the tab.',
  },
  linkingTabs: {
    title: 'Learn about linking tabs',
    description: 'How linking to another tab works.',
  },
  changingTheBackground: {
    title: 'Learn about the canvas',
    description: 'Tips for the background, patterns and the canvas behind what you draw.',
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
  links: {
    title: 'Learn about links',
    description: 'Linking elements to tabs, sites, and web addresses.',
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
  recentDesigns: {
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
  stacks: {
    title: 'Learn about stacks',
    description: 'Rows, columns and grids that lay out what you drop in them.',
  },
  conceptGraphics: {
    title: 'Learn about concept graphics',
    description:
      'Stacks, pyramids, funnels, cycles, hubs, onions and chevrons, and editing their rows.',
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
  wireframePages: {
    title: 'Learn about wireframe pages',
    description: 'Device frames, ready-made screens, the Elements palette and mockup export.',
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
  designNotLoading: {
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
