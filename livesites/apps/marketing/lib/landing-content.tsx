import type { SceneKey } from '@/components/site-scene/SiteScene';
import {
  AddressArt,
  ApiArt,
  ApprovalArt,
  ArticlesArt,
  AskAiArt,
  AssignedActionsArt,
  BreakpointsArt,
  CallHereArt,
  CommentsArt,
  ComponentsArt,
  ConnectedKindsArt,
  ContrastCheckArt,
  CustomDomainArt,
  DesignsArt,
  DnsErrorArt,
  FollowUpRuleArt,
  FridayRuleArt,
  HolidayRuleArt,
  DocsArt,
  FormsArt,
  KeptTrueArt,
  LibraryArt,
  McpArt,
  OverrideArt,
  PaletteLocksArt,
  PhotoPaletteArt,
  PresenceArt,
  PrototypeArt,
  PublishProgressArt,
  RealtimeArt,
  ReportArt,
  RoutesArt,
  SearchPaletteArt,
  SectionAddArt,
  SectionKindsArt,
  SectionThemeArt,
  SendToPlanArt,
  SeoArt,
  ShapeMotionArt,
  ShareLinksArt,
  ShuffleRemixArt,
  SnapshotsArt,
  SpeedArt,
  StartedFromArt,
  TeamsArt,
  ThemePresetsArt,
  TypePairArt,
  WalkthroughArt,
} from '@/components/FeatureArt';
import type { FeatureProps } from '@liveworkspace/marketing-site/components/Section';

/**
 * A feature category: one thing livesites does, a story beat on the landing page and a page of its own at
 * /features/<id> (docs/specs/019-marketing/marketing-site.md "Story beats").
 */
export type LandingSection = {
  id: string;
  /** The plain name of the feature, shown beside the beat's glyph (e.g. "Style"). */
  label: string;
  /** The headline: the beat's title on the landing page and the category page's h1. */
  title: string;
  description: string;
  /** The category page's meta description: 50 to 160 characters, so a search result shows it whole. */
  metaDescription: string;
  /** The label for the beat's link into its category page, short and verb-led. */
  cta: string;
  /** The scene that plays beside the beat and on the category page (components/site-scene/SiteScene.tsx). */
  scene: SceneKey;
  /** The feature titles the beat lists, each a link to its card; every one names an item below. */
  highlights: string[];
  items: FeatureProps[];
};

/**
 * The feature categories, in the order the landing page tells them: a site's pages, its look, its sections, the
 * work it is filled from, publishing it, making it together and AI. `page.tsx` renders one beat per entry and
 * alternates its background by index; `/features/<id>` renders each one's cards.
 */
export const LANDING_SECTIONS: LandingSection[] = [
  {
    id: 'pages',
    label: 'Pages',
    scene: 'pages',
    cta: 'Explore Pages and Breakpoints',
    title: 'Every page, at every breakpoint',
    description:
      'A site’s pages sit in the Pages sidebar as a site map, by route, and the canvas shows one of them at Desktop, Tablet or Phone: press 1, 2 or 3 to switch. A style set at Desktop cascades to the smaller sizes. Set one on Phone and it stays on Phone, marked with a dot, until you clear it.',
    metaDescription:
      'Lay out every page of a website at desktop, tablet and phone, one switch apart, in a site map, with overrides you can see and pages from your wireframes.',
    highlights: [
      'Pages are routes',
      'Three breakpoints, one switch',
      'Overrides you can see',
      'Start from your wireframes',
    ],
    items: [
      {
        art: <RoutesArt />,
        href: '/help/site/pages-and-routes/',
        group: 'Pages and routes',
        title: 'Pages are routes',
        description:
          'Each page is a route of the site: /, /menu, /journal/*. The Pages sidebar is the site map, a page nested under the one its address sits in, and the numbers beside them are the order of the menu: drag a page to reorder it, or Add Page and see the address it gets.',
      },
      {
        art: <BreakpointsArt />,
        href: '/help/site/breakpoints-and-overrides/',
        group: 'Pages and routes',
        title: 'Three breakpoints, one switch',
        description:
          'Every page is drawn at Desktop 1440, Tablet 834 or Phone 402, one at a time and as wide as your screen allows. Switch with a press or 1, 2 and 3: the selection comes with you, and an edit at Desktop flows down to the others.',
      },
      {
        art: <OverrideArt />,
        href: '/help/site/breakpoints-and-overrides/',
        group: 'Pages and routes',
        title: 'Overrides you can see',
        description:
          'A style set at Desktop cascades to Tablet and Phone. Set it at a smaller breakpoint and it applies there and below, with a dot beside it in the Design panel; Reset to Desktop hands it back to the cascade.',
      },
      {
        art: <StartedFromArt />,
        href: '/help/site/pages-and-routes/',
        group: 'Pages and routes',
        title: 'Start from your wireframes',
        description:
          'Start a site from a livedesign wireframe page and its boxes and words become the site’s first home page, ready for real words and a Theme. Started From keeps the link, so the team can always open the wireframe a page came from.',
      },
      {
        art: <ComponentsArt noun="Site" />,
        href: '/help/site/components/',
        group: 'Build and check',
        title: 'Build once with components',
        description:
          'Make the header, the footer or a card a component and place it on every page. Change it in one place and every use redraws, for everyone, live; override one use’s words where that page needs its own.',
      },
      {
        art: <PrototypeArt />,
        group: 'Build and check',
        title: 'Click through before you publish',
        description:
          'Linked pages click through as the published site will. Press Preview to try the nav, the buttons and the back links at any breakpoint, and send the link to whoever should try it too.',
      },
    ],
  },
  {
    id: 'theme',
    label: 'Style',
    scene: 'theme',
    cta: 'Explore Style',
    title: 'A look that is yours, not a template’s',
    description:
      'Style is one place for the whole site’s look: its type, palette, corners and motion. Start from one of twelve presets, lock the colours you love, Shuffle for a fresh take around them or Remix through six, and the contrast check keeps every word readable.',
    metaDescription:
      'Give a website its own look in Style: twelve presets, type, a palette with locks and colours from a photo, a contrast check, Shuffle and Remix.',
    highlights: [
      'Twelve presets, one press',
      'A palette with locks',
      'A contrast check that fixes',
      'Shuffle and Remix',
    ],
    items: [
      {
        art: <ThemePresetsArt />,
        href: '/help/site/style/',
        group: 'Type and colour',
        title: 'Twelve presets, one press',
        description:
          'Warm Craft, Brutal, Night, Clean SaaS and eight more, each a complete Theme of type, palette, corners and motion. One press restyles every page as one undo step, and Compare shows the site before and after.',
      },
      {
        art: <TypePairArt />,
        href: '/help/site/style/',
        group: 'Type and colour',
        title: 'Type, and the contrast between sizes',
        description:
          'Pick a heading face and a body face, each shown in itself, then set the Heading Sizes: how far each text style steps up from the body, across the whole site at once.',
      },
      {
        art: <PaletteLocksArt />,
        href: '/help/site/style/',
        group: 'Type and colour',
        title: 'A palette with locks',
        description:
          'Six roles, from Background to Accent, each with a lock. Lock the brand colour you have to keep and everything else is free to change around it.',
      },
      {
        art: <PhotoPaletteArt />,
        href: '/help/site/style/',
        group: 'Type and colour',
        title: 'Colours from a photo',
        description:
          'From a Photo proposes a palette from a picture: the shopfront, the product, the view from the studio. Keep what fits, lock it, and Shuffle the rest.',
      },
      {
        art: <ContrastCheckArt />,
        href: '/help/site/style/',
        group: 'Type and colour',
        title: 'A contrast check that fixes',
        description:
          'The contrast check lists any pair of text and background under WCAG AA with its ratio, and Fix moves the unlocked colour to the nearest one that passes, so a bold palette never costs anyone the words.',
      },
      {
        art: <ShapeMotionArt />,
        href: '/help/site/style/',
        group: 'Corners and motion',
        title: 'Corners and motion',
        description:
          'Square, Soft or Round sets every corner, from buttons to cards. None, Calm, Lively or Snappy sets how the published site moves, and it stays still for anyone who asks for less motion.',
      },
      {
        art: <ShuffleRemixArt />,
        href: '/help/site/style/',
        group: 'Corners and motion',
        title: 'Shuffle and Remix',
        description:
          'Shuffle draws a fresh Theme around your locks, keeping whatever you tell it to keep: type, colours, corners or each section’s layout. Remix shows six fresh takes on your home page to pick from. Each is one undo step.',
      },
    ],
  },
  {
    id: 'sections',
    label: 'Section Library',
    scene: 'sections',
    cta: 'Explore the Section Library',
    title: 'Build a page section by section',
    description:
      'A page is made of sections, its horizontal bands. The Section Library holds every kind, from Hero, Features and Work to Testimonials, Pricing, FAQ and Contact, each in several layouts drawn in your site’s own Theme, never a grey box. Press one to add it after the selected section, or drag it where the line shows.',
    metaDescription:
      'Add a hero, your work, a gallery, testimonials, pricing or an FAQ to a website page from a library drawn in your own theme, plus sections filled from your apps.',
    highlights: [
      'Previewed in your Theme',
      'Click or drag to add',
      'Connected sections',
      'Every kind of band',
    ],
    items: [
      {
        art: <SectionThemeArt />,
        href: '/help/site/section-library/',
        title: 'Previewed in your Theme',
        description:
          'Every layout in the library is drawn live in your site’s type, colours and corners, so what you see in the panel is what lands on the page.',
      },
      {
        art: <SectionAddArt />,
        href: '/help/site/section-library/',
        title: 'Click or drag to add',
        description:
          'A press adds a section after the one selected, or at the end of the page. Drag one instead and a line shows where it will land. Swap Layout later rebuilds it as another layout of its kind, its words kept.',
      },
      {
        art: <SectionKindsArt />,
        href: '/help/site/section-library/',
        title: 'Every kind of band',
        description:
          'Hero, Features, Work, Text, Gallery, Testimonials, Team, Pricing, FAQ, Contact, Call to Action, Logos and Stats, plus the site’s header and footer: each starts with real sentences, never lorem ipsum, and reflows from Desktop to Phone.',
      },
      {
        art: <ConnectedKindsArt />,
        href: '/help/site/connected-content/',
        title: 'Connected sections',
        description:
          'Articles, Docs, Forms and Sites are filled from your other apps. Adding one opens Connect Content first, and on the canvas the section carries a Live badge.',
      },
    ],
  },
  {
    id: 'connected',
    label: 'Connected Content',
    scene: 'connected',
    cta: 'Explore Connected Content',
    title: 'Publish what your team already makes',
    description:
      'A site is filled from the work it is about. Articles from livedocuments become a blog or news, a liveknowledge knowledgebase becomes its docs, a liveplanner form takes its orders and sign-ups, and designs, diagrams, plan cards, slide decks and infographics each sit on a page. Change the source and the next publish takes the change: there is no second copy to keep in step.',
    metaDescription:
      'Fill a website from your work: livedocuments articles as a blog, liveknowledge pages as docs, liveplanner forms and livedesign designs, kept in step.',
    highlights: [
      'A blog from your articles',
      'Docs from your knowledgebase',
      'Forms that fill a sheet',
      'Kept true, never copied',
    ],
    items: [
      {
        art: <ArticlesArt />,
        href: '/help/site/connected-content/',
        title: 'A blog from your articles',
        description:
          'Connect a livedocuments article or a folder of them as a blog: Latest 3, a grid, a list or a featured post, each with its own page under a route such as /journal, and an RSS feed.',
      },
      {
        art: <DocsArt />,
        href: '/help/site/connected-content/',
        title: 'Docs from your knowledgebase',
        description:
          'Connect a liveknowledge knowledgebase and its pages become the site’s help or docs, with its page tree as their navigation, a search box that needs no outside service, and Next and Previous.',
      },
      {
        art: <FormsArt />,
        href: '/help/site/connected-content/',
        title: 'Forms that fill a sheet',
        description:
          'Place a liveplanner form on a page. Every answer lands in the form’s sheet in liveplanner, where the team already works, never in a store of the site’s own.',
      },
      {
        art: <DesignsArt />,
        href: '/help/site/connected-content/',
        title: 'Sites on a page',
        description:
          'Place a livedesign design’s pages on a page of the site as pictures, in a gallery or a showcase, chosen from the designs you can open.',
      },
      {
        art: <KeptTrueArt />,
        href: '/help/site/connected-content/',
        title: 'Kept true, never copied',
        description:
          'A connected section reads its source as you, live in the editor. Publishing reads it again and puts the current version on the site, Changes to Publish counts a source that changed, and Edit in its app is one click from the section.',
      },
    ],
  },
  {
    id: 'publishing',
    label: 'Publishing',
    scene: 'publish',
    cta: 'Explore Publishing',
    title: 'Live at a free address, fast',
    description:
      'Publish builds the site into plain static pages and serves them from Cloudflare at its free livesites.app/live/name address. With Pro, add your own domain and HTTPS comes with it. What a visitor loads is the page and nothing else: no editor code, titles and a sitemap for search, and a speed check on every page.',
    metaDescription:
      'Publish a website at a free livesites.app address or your own domain with Pro: static, fast pages, speed checks, a sitemap and social cards.',
    highlights: [
      'A free address',
      'Your own domain with Pro',
      'Fast by default',
      'Ready for search',
    ],
    items: [
      {
        art: <PublishProgressArt />,
        href: '/help/publishing/publish-your-site/',
        group: 'Publish',
        title: 'Publish in one press',
        description:
          'The Publish panel shows it building, checking and publishing, each step ticked as it finishes. Unpublish is there too, its consequence spelt out before you choose it.',
      },
      {
        art: <AddressArt />,
        href: '/help/publishing/publish-your-site/',
        group: 'Publish',
        title: 'A free address',
        description:
          'Every published site has its own livesites.app/live/name address over HTTPS, free and always on. Publishing at a lasting address asks for a free account, so every site has an owner who can be reached.',
      },
      {
        art: <CustomDomainArt />,
        href: '/help/publishing/custom-domains/',
        group: 'Publish',
        title: 'Your own domain with Pro',
        description:
          'With Pro, add a domain you own. The panel shows the record to add, copyable, waits for your DNS, and the site goes live there with automatic HTTPS.',
      },
      {
        art: <DnsErrorArt />,
        href: '/help/publishing/custom-domains/',
        group: 'Publish',
        title: 'DNS errors in plain words',
        description:
          'If a domain’s DNS is wrong, its address says exactly what is wrong and what to change, rather than a code to look up.',
      },
      {
        art: <SpeedArt />,
        href: '/help/publishing/speed/',
        group: 'Fast and found',
        title: 'Fast by default',
        description:
          'A published page carries only what it needs, with no editor code in it. Speed checks give every page’s weight and its Core Web Vitals, and say what to fix where one is not green.',
      },
      {
        art: <SeoArt />,
        href: '/help/publishing/seo/',
        group: 'Fast and found',
        title: 'Ready for search',
        description:
          'Every page has its own title and description, the site has a sitemap, and each page has a social card, so a link shared anywhere shows what it is.',
      },
      {
        art: <ReportArt />,
        href: '/help/publishing/reporting-a-site/',
        group: 'Fast and found',
        title: 'Reports and takedown',
        description:
          'Every published site carries a Report link. Reports reach the platform’s moderation, and a site that breaks the terms can be taken down, as a Community post can.',
      },
      {
        art: <FridayRuleArt />,
        href: '/help/tools/automations/#start-from-a-template',
        group: 'Runs itself',
        title: 'The week goes live on Friday',
        description:
          'Publish Every Friday puts your changes live at five, if nothing is wrong with them. It is one of 35 ready-made rules, each set up in a few questions, that run with nobody at the keyboard.',
      },
      {
        art: <HolidayRuleArt />,
        href: '/help/tools/automations/#start-from-a-template',
        group: 'Runs itself',
        title: 'Closed for the holidays, by itself',
        description:
          'Pick two dates. A notice goes up on the first and comes down on the second, every year if you like, and the opening hours on your page can change with it.',
      },
      {
        art: <FollowUpRuleArt />,
        href: '/help/tools/automations/#start-from-a-template',
        group: 'Runs itself',
        title: 'No enquiry left waiting',
        description:
          'Each answer to your form lands in your inbox. If nobody has replied after two days, you hear about it again. Send weddings to one person and everything else to another, too.',
      },
    ],
  },
  {
    id: 'collaboration',
    label: 'Collaborate',
    scene: 'together',
    cta: 'Explore Working Together',
    title: 'Build it together, live',
    description:
      'Share a link and the whole team works on the same site at once: live cursors, comments on anything, and edits that land for everyone as they are made. Ask for sign-off before it goes live, keep snapshots to go back to, and send the follow-ups to a plan.',
    metaDescription:
      'Build a website together in real time: live cursors, comments, share links with roles, approvals before publishing, snapshots and history.',
    highlights: [
      'Live presence',
      'Comments on anything',
      'Ask for approval',
      'Snapshots and History',
    ],
    items: [
      {
        art: <PresenceArt />,
        href: '/help/collaboration/live-presence/',
        group: 'Work together live',
        title: 'Live presence',
        description:
          'See who is in the site from the avatars at the top right, each with a status, and follow one to see the page they are on as they work.',
      },
      {
        art: <RealtimeArt page="home" />,
        href: '/help/collaboration/live-presence/',
        group: 'Work together live',
        title: 'Edits land live',
        description:
          'The moment someone makes a change, everyone sees it. If two people edit the same thing at once, the most recent change is the one that sticks.',
      },
      {
        art: <CommentsArt />,
        href: '/help/collaboration/comments/',
        group: 'Work together live',
        title: 'Comments on anything',
        description:
          'Leave a thread on any element of any page. Reply, react, resolve or delete; every comment carries its author’s name and colour.',
      },
      {
        art: <AssignedActionsArt />,
        href: '/help/collaboration/assigned-actions/',
        group: 'Work together live',
        title: 'Assign actions to teammates',
        description:
          'Turn anything on a page into a piece of work and hand it to a teammate, with an optional email nudge. The Actions panel tracks everything still open.',
      },
      {
        art: <WalkthroughArt />,
        href: '/help/collaboration/walkthroughs/',
        group: 'Work together live',
        title: 'Record a walkthrough',
        description:
          'Talk someone through the site without a meeting: record your voice, and your camera if you like, as you move round the pages. They play it over the site itself.',
      },
      {
        art: <ShareLinksArt host="livesites.app" />,
        href: '/help/collaboration/sharing/',
        group: 'Share and sign off',
        title: 'Editor or view-only links',
        description:
          'Share an Editor link with the people building the site and a view-only link with those who should look, not touch. Anyone with the link joins, no account needed.',
      },
      {
        art: <ApprovalArt noun="site" />,
        href: '/help/collaboration/sharing/request-approval/',
        group: 'Share and sign off',
        title: 'Ask for approval',
        description:
          'Name the people who should sign the site off before it goes live, with a note and a due day. Each answers Approve or Request Changes, and a badge says where it stands.',
      },
      {
        art: <SnapshotsArt edit="Moved the header" />,
        href: '/help/collaboration/snapshots/',
        group: 'Share and sign off',
        title: 'Snapshots and History',
        description:
          'History shows who changed what. Take a named snapshot before a big change and revert the whole site to it in one step if the change goes wrong.',
      },
      {
        art: <TeamsArt items="sites" />,
        href: '/help/collaboration/teams/',
        group: 'Share and sign off',
        title: 'Teams with shared sites',
        description:
          'Create a team, invite people by email or a join link, and everyone gets a shared folder of sites they can open and edit.',
      },
      {
        art: <LibraryArt />,
        group: 'Your other apps',
        title: 'A Library for your best parts',
        description:
          'Save a nav bar, a card or a footer to your Personal or team Library and place it on any site with a click or a drag.',
      },
      {
        art: <SendToPlanArt />,
        group: 'Your other apps',
        title: 'Send to Plan',
        description:
          'Turn a review comment into a card in one of your liveplanner plans, its assignee and due day read from the words. A chip on the page shows where the card stands.',
      },
      {
        art: <CallHereArt />,
        href: '/help/collaboration/start-a-call/',
        group: 'Your other apps',
        title: 'Start a call here',
        description:
          'Press Call and a livehuddle call about the site opens in a new tab. Everyone with the site open sees it is on and can join.',
      },
    ],
  },
  {
    id: 'ai',
    label: 'AI',
    scene: 'ai',
    cta: 'Explore AI',
    title: 'AI that knows your site',
    description:
      'Ask AI answers questions about the site from the words on its pages and names every page it read. Connect the AI tool you already use over MCP and it can make and edit sites for you, and the command line and API reach the same sites from a script.',
    metaDescription:
      'Ask AI about a website’s pages with sources named, let your own AI tool build and edit sites over MCP, or script them from the command line.',
    highlights: [
      'Ask AI about the site',
      'Make sites with your AI tool',
      'A command line and an API',
      'Find or run anything',
    ],
    items: [
      {
        art: <AskAiArt noun="site" />,
        href: '/help/privacy-and-security/data-privacy/#ai-features',
        title: 'Ask AI about the site',
        description:
          'Signed in, open Ask AI and ask in plain words: which pages still say last year’s prices, what the order form asks for. The answer comes from the site’s own words, and each page it names is one press away.',
      },
      {
        art: <McpArt tool="livesites.create_site" />,
        href: '/help/account-and-data/connect-ai-mcp/',
        title: 'Make sites with your AI tool',
        description:
          'Connect Claude or any MCP client and let it find, read, make and edit your sites for you, on a token you can revoke or keep read-only.',
      },
      {
        art: <ApiArt host="livesites.app" items="sites" />,
        href: '/help/developers/api-overview/',
        title: 'A command line and an API',
        description:
          'Read, edit and export sites from your terminal with the liveworkspace command line, or call the REST API the editor uses with an API token.',
      },
      {
        art: <SearchPaletteArt />,
        href: '/help/search-panel/the-search-panel/command-palette/',
        title: 'Find or run anything',
        description:
          'One box finds your sites and pages, runs commands by name, jumps to a setting and opens the help for whatever you searched.',
      },
    ],
  },
];

export const LANDING_SECTION_IDS = LANDING_SECTIONS.map((section) => section.id);

/** Look up a single section by id (the `/features/<id>` page's source). */
export function getLandingSection(id: string): LandingSection | undefined {
  return LANDING_SECTIONS.find((section) => section.id === id);
}

type FeatureGroup = { title: string; items: FeatureProps[] };

/**
 * Split a section's features into ordered, captioned sub-groups for the
 * detail page. Groups appear in first-seen order; items keep their order
 * within a group. Returns `null` when the section has no `group` tags at all,
 * so the caller renders one flat grid (only the larger categories opt in to
 * grouping; see the `group` field on `FeatureProps`).
 */
export function groupSectionFeatures(section: LandingSection): FeatureGroup[] | null {
  if (!section.items.some((item) => item.group)) return null;
  const order: string[] = [];
  const byGroup = new Map<string, FeatureProps[]>();
  for (const item of section.items) {
    const key = item.group ?? 'More';
    if (!byGroup.has(key)) {
      byGroup.set(key, []);
      order.push(key);
    }
    byGroup.get(key)!.push(item);
  }
  return order.map((title) => ({ title, items: byGroup.get(title)! }));
}

/** The features a section's beat lists, in order. Throws on a title no item has (a test pins them). */
export function sectionHighlights(section: LandingSection): FeatureProps[] {
  return section.highlights.map((title) => {
    const item = section.items.find((i) => i.title === title);
    if (!item) throw new Error(`Section "${section.id}" highlights unknown feature "${title}"`);
    return item;
  });
}
