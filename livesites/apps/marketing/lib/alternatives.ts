import type { Alternative, Comparisons } from '@liveworkspace/comparisons';
import { SITE_URL } from '@livesites/ui';

import {
  BREAKPOINTS_SECTION,
  CONNECTED_SECTION,
  FREE_FAQ,
  MOVE_FAQ,
  row,
  US,
} from './alternatives-facts';

// livesites's comparisons, drawn by @liveworkspace/comparisons (packages/comparisons/README.md
// "livesites"): the site builders people weigh it against, each compared at its own job. The hub, every
// page, their metadata and the sitemap read this list, so adding a competitor is a one-place change.
// Bump the date with any change to them.
const UPDATED = new Date('2026-12-20');

const LIST: Alternative[] = [
  {
    slug: 'webflow',
    name: 'Webflow',
    highlights: ['Built together, live', 'Connected content', 'Open source'],
    title: 'Webflow alternative for building sites together · livesites',
    description:
      'A free, open-source Webflow alternative: build a site live with your team, every page at three sizes, and publish what you already write.',
    h1: 'A free, open-source Webflow alternative for building sites together',
    lede: 'Webflow is a professional visual site builder, with a CMS, hosting and the control a web designer wants. livesites is a site builder for a team: every page at three sizes, one switch apart, edited live, filled from the articles, docs and forms the team already keeps.',
    rows: [
      row(
        'Price',
        US.price,
        'A free starter plan on a Webflow address, then paid site and workspace plans',
      ),
      row('Open source', US.open, 'No, proprietary'),
      row('Start without an account', US.account, 'An account to start'),
      row(
        'Working together',
        US.together,
        'Real-time collaboration in the Designer, roles and approvals, and branches for bigger changes',
      ),
      row(
        'Responsive design',
        US.breakpoints,
        'Breakpoints with styles that cascade, and fine control of layout, classes and interactions',
      ),
      row('Content', US.content, 'A built-in CMS with collections and fields of your own'),
      row(
        'Look',
        US.look,
        'Full control of type, classes and variables, from templates or a blank canvas',
      ),
      row(
        'Publishing',
        US.publishing,
        'Managed hosting on a global CDN, with SEO and AI search tools',
      ),
      row('Domains', US.domains, 'A Webflow address, and your own domain on a paid plan'),
      row('Commerce', US.commerce, 'Built-in e-commerce'),
      row('AI and agents', US.ai, 'An AI site builder and assistant, and an MCP server'),
    ],
    themBest: [
      'A deep visual builder for web designers: classes, variables, interactions and layout control close to writing the code by hand.',
      'A CMS with collections and fields of your own, for sites with many structured items.',
      'Built-in e-commerce, localisation, analytics and testing, all in one place.',
      'Mature hosting with years of production sites behind it, and an ecosystem of templates, apps, agencies and training.',
      'Clean code export, for a site that has to leave the platform one day.',
    ],
    usBest: [
      'Every page of the site in one site map, each at Desktop, Tablet or Phone with 1, 2 and 3 to switch, and a Desktop edit cascading to the smaller sizes.',
      'Articles from livedocuments, help from liveknowledge and forms from liveplanner, connected, so the site changes when they do.',
      'Style gives the whole site its type, palette, corners and motion in one place, with a contrast check and Shuffle for a fresh take.',
      'Live cursors, comments and Follow Me for anyone with the link, no account needed to start.',
      'A free livesites.app address to publish to, with your own domain on Pro.',
      'Free and MIT-licensed, part of one liveworkspace account with diagrams, plans, decks and articles, designs, Spaces and knowledgebases.',
    ],
    sections: [
      {
        heading: 'A team’s site builder, not a web designer’s workbench',
        paragraphs: [
          'Webflow gives a web designer close control of every class, variable and interaction, and rewards learning it well. livesites is built for the team around the site: the person who writes the news, the one who keeps the help, the one who changes the opening hours. Pages are made from sections in the Section Library, and the Theme decides how they look, so changing a page rarely means learning a box model.',
          'There is less to fine-tune in livesites. A site that needs custom interactions on every element, or a design system worked out to the last variable, is Webflow’s ground.',
        ],
      },
      CONNECTED_SECTION,
      BREAKPOINTS_SECTION,
      {
        heading: 'Free, open and part of a workspace',
        paragraphs: [
          'Webflow has a free starter plan and paid plans for sites and teams. livesites is MIT-licensed, and building and publishing at a livesites.app address are free; Pro, the platform’s subscription, adds custom domains and raises a few limits. One liveworkspace account signs a team in to livesites and every other liveworkspace app.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Can livesites replace Webflow?',
        a: 'For a team publishing a site from the work it already does (pages, news, help and a form or two), often yes. If you need a CMS of your own with custom collections, e-commerce, localisation or fine-grained interactions, Webflow is the deeper tool.',
      },
      MOVE_FAQ('Webflow'),
      {
        q: 'Does livesites have a CMS?',
        a: 'Not a separate one. A site’s blog, news and help come from livedocuments articles and a liveknowledge knowledgebase, connected, and a page per article can sit under a route such as /journal/*. You write where the words already live, and the site follows.',
      },
      FREE_FAQ,
    ],
  },
  {
    slug: 'framer',
    name: 'Framer',
    highlights: ['Three sizes, one switch', 'Style', 'Connected content'],
    title: 'Framer alternative for team websites · livesites',
    description:
      'A free, open-source Framer alternative: a site’s pages at three sizes, one switch apart, one theme for the whole site, and content from the apps you use.',
    h1: 'A free, open-source Framer alternative for team websites',
    lede: 'Framer is a design-led site builder, loved for polished pages and motion. livesites shares the canvas and the live editing, and is built around a team’s own content: the articles, docs and forms it already keeps, connected to the site.',
    rows: [
      row(
        'Price',
        US.price,
        'A free plan on a Framer address for non-commercial sites, then paid site plans',
      ),
      row('Open source', US.open, 'No, proprietary'),
      row('Start without an account', US.account, 'An account to start'),
      row(
        'Working together',
        US.together,
        'Real-time multiplayer editing, comments for viewers and branches',
      ),
      row(
        'Responsive design',
        US.breakpoints,
        'Breakpoints on one canvas, with layout that adapts between them',
      ),
      row(
        'Look',
        US.look,
        'Free-form design on the canvas, components, and a wide range of effects and animation',
      ),
      row('Content', US.content, 'A built-in CMS with collections, and localisation'),
      row(
        'Publishing',
        US.publishing,
        'Built-in hosting with no build step, SEO settings, analytics and A/B testing',
      ),
      row('Domains', US.domains, 'A Framer address, and your own domain on a paid plan'),
      row(
        'AI and agents',
        US.ai,
        'An AI design agent, a CMS agent, a code agent, and MCP connections',
      ),
    ],
    themBest: [
      'Free-form, design-first pages with rich effects, scroll animation and interactions, for a site that has to look striking.',
      'A built-in CMS with collections, and localisation for sites in several languages.',
      'Analytics and A/B testing built in, to see how pages perform and try another version.',
      'A large marketplace of templates, components and plugins from its community.',
      'AI agents that lay out pages, fill the CMS and write custom code from a description.',
    ],
    usBest: [
      'Every page laid out at Desktop, Tablet and Phone, one switch apart, with each override marked where it is set and one click to clear it.',
      'A Theme for the whole site: type and the contrast between sizes, a palette with locks and a WCAG contrast check, corners and motion, with Shuffle and Remix.',
      'A Section Library whose every kind is previewed in your own theme, never a grey placeholder.',
      'Blog posts from livedocuments, help from liveknowledge and forms from liveplanner, connected rather than copied.',
      'Start building with no account, and share a link to edit live with anyone.',
      'Free and MIT-licensed, with a free livesites.app address and your own domain on Pro.',
    ],
    sections: [
      {
        heading: 'A theme for the whole site',
        paragraphs: [
          'Framer lets a designer shape every page by hand, and its sites show it. livesites puts the look in one place: Style sets the site’s type, the contrast between its sizes, its palette, its corners (Square, Soft or Round) and its motion (None, Calm, Lively or Snappy), and every section follows. Lock the colours you want to keep and Shuffle draws a new take around them; Remix shows six fresh takes to choose from.',
          'The contrast check marks any pair of text and background under WCAG AA and offers the nearest pass, so a site can be bold and still readable.',
        ],
      },
      BREAKPOINTS_SECTION,
      CONNECTED_SECTION,
    ],
    faqs: [
      {
        q: 'Can livesites replace Framer?',
        a: 'For a team site that should look like its own and stay in step with its content, often yes. If the site lives on bespoke animation, many languages or A/B tests, Framer goes further.',
      },
      MOVE_FAQ('Framer'),
      {
        q: 'Does livesites have animation?',
        a: 'Yes, kept to the theme: None, Calm, Lively or Snappy sets how the whole published site moves, and it stays still for a visitor who asks for less motion. It is not a motion design tool, and Framer’s effects go much further.',
      },
      FREE_FAQ,
    ],
  },
  {
    slug: 'squarespace',
    name: 'Squarespace',
    highlights: ['Edit together, live', 'Free to publish', 'Connected content'],
    title: 'Squarespace alternative for team websites · livesites',
    description:
      'A free, open-source Squarespace alternative: build a site live with your team, publish free to a livesites.app address, and show content you already keep.',
    h1: 'A free, open-source Squarespace alternative for team websites',
    lede: 'Squarespace is an all-in-one website builder for small businesses, with templates, a shop, bookings and email marketing in one subscription. livesites is narrower: a site a team builds together, live, filled from the work it already does, and free to publish.',
    rows: [
      row('Price', US.price, 'A free trial, then paid plans'),
      row('Open source', US.open, 'No, proprietary'),
      row('Start without an account', US.account, 'An account to start the trial'),
      row(
        'Working together',
        US.together,
        'Contributors with permissions; changes made at the same moment can overwrite each other',
      ),
      row('Responsive design', US.breakpoints, 'A drag-and-drop editor with a mobile view'),
      row('Look', US.look, 'Designer templates, and an AI builder to set a site up'),
      row('Content', US.content, 'Blogs, member areas and paid content built in'),
      row('Commerce', US.commerce, 'Online stores, payments, scheduling and invoicing'),
      row('Publishing', US.publishing, 'Hosting with every site, SEO tools and analytics'),
      row('Domains', US.domains, 'Your own domain, bought or connected, with business email'),
    ],
    themBest: [
      'Everything a small business sells through, in one place: an online store, payments, bookings, invoicing and donations.',
      'Email and text campaigns, member areas and paid content, beside the site.',
      'Polished designer templates, with years of production sites and support behind them.',
      'Domains and business email bought in the same place as the site.',
      'Analytics for traffic and sales, and SEO tools, built in.',
    ],
    usBest: [
      'Build the site together, live: cursors, comments and Follow Me, with each person’s changes merged as they make them.',
      'Every page at Desktop, Tablet and Phone, a press of 1, 2 or 3 apart, so the phone layout is checked while the desktop one is made.',
      'A blog from livedocuments, help from liveknowledge and forms whose answers land in a liveplanner sheet, connected rather than copied.',
      'Style for a site that looks like yours: twelve presets, type, a palette from a photo, corners and motion, with a contrast check.',
      'Free to build and to publish at a livesites.app address, with no trial; your own domain on Pro.',
      'Open the editor and start with no account; MIT-licensed open source.',
    ],
    sections: [
      {
        heading: 'Built by a team, at the same time',
        paragraphs: [
          'Squarespace lets a site’s owner invite contributors, and its own help notes that people editing at the same time can overwrite each other. livesites is multiplayer from the start, as every liveworkspace app is: everyone sees each other’s cursor, edits merge element by element, comments sit on the page they are about, and Follow Me walks a teammate through a change.',
        ],
      },
      CONNECTED_SECTION,
      {
        heading: 'What livesites leaves out',
        paragraphs: [
          'livesites does not sell for you. There is no shop, no booking calendar, no invoicing, no email campaigns and no members’ area; a site can link out to a shop or a booking page kept elsewhere. If the site is how the business takes money, Squarespace’s all-in-one is the better fit.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Can livesites replace Squarespace?',
        a: 'For a site that tells people who you are, what is on and how to get in touch, kept up by a team, often yes. If you sell online, take bookings or run email campaigns from the site, Squarespace does those and livesites does not.',
      },
      MOVE_FAQ('Squarespace'),
      {
        q: 'Can I take orders or bookings on a livesites site?',
        a: 'Not built in. A liveplanner form can take an order request or a booking request, its answers landing in a sheet the team works from, and a site can link out to a shop. There are no payments, stock or calendars of livesites’s own.',
      },
      FREE_FAQ,
    ],
  },
  {
    slug: 'wix',
    name: 'Wix',
    highlights: ['Three sizes, one switch', 'Open source', 'Connected content'],
    title: 'Wix alternative for team websites · livesites',
    description:
      'A free, open-source Wix alternative: every page at three sizes, built live with your team, and published from the content your team already keeps.',
    h1: 'A free, open-source Wix alternative for team websites',
    lede: 'Wix is an all-in-one website builder with a large app market, a shop, bookings and an editor for every level of skill. livesites does less, on purpose: a site a team builds together, at three sizes, from the work it already does.',
    rows: [
      row('Price', US.price, 'A free plan with Wix branding on a Wix address, then paid plans'),
      row('Open source', US.open, 'No, proprietary'),
      row('Start without an account', US.account, 'An account to start'),
      row(
        'Working together',
        US.together,
        'Editing at the same time in the Studio Editor; one editor at a time in the classic Wix Editor',
      ),
      row(
        'Responsive design',
        US.breakpoints,
        'Desktop and mobile views, and custom breakpoints in Wix Studio',
      ),
      row('Look', US.look, 'A large template library and an AI site builder'),
      row('Content', US.content, 'A blog, a CMS and member areas built in'),
      row('Commerce', US.commerce, 'Online stores, bookings, events and payments'),
      row(
        'Extending it',
        'A head snippet and page CSS, checked and sandboxed',
        'An app market and a code layer for custom features',
      ),
      row('Domains', US.domains, 'A Wix address, and your own domain on a paid plan'),
    ],
    themBest: [
      'An app market with a wide range of apps, and a code layer for custom features and data.',
      'Online stores, bookings, events and payments built in, for a business that sells through its site.',
      'A large template library for almost any kind of business, and an AI builder that sets a site up from a few answers.',
      'A blog, a CMS and member areas in the same editor.',
      'A long record of hosting small business sites, with support and a large community of agencies.',
    ],
    usBest: [
      'Every page at Desktop, Tablet and Phone, switched with 1, 2 and 3, each override marked with a dot.',
      'Live editing for the whole team, on any site, with cursors, comments and Follow Me.',
      'Articles from livedocuments, help from liveknowledge and forms from liveplanner, connected, so the site changes when they do.',
      'Style: one theme for the whole site, with Shuffle and Remix for a fresh take and a contrast check that keeps it readable.',
      'Fast, plain published pages with no editor code in them, and a speed check for every page.',
      'Free and MIT-licensed, with a free livesites.app address and no ads on your site; your own domain on Pro.',
    ],
    sections: [
      {
        heading: 'Less to choose from, more that is yours',
        paragraphs: [
          'Wix offers an app or a template for almost anything. livesites starts from fewer, whole-site templates and leans on the Theme: change the type, palette, shape or motion in Style and the whole site follows, so two sites from the same start soon look nothing alike.',
          'If a site needs a booking calendar, a members’ area or an app from a market, Wix has them and livesites does not.',
        ],
      },
      BREAKPOINTS_SECTION,
      CONNECTED_SECTION,
    ],
    faqs: [
      {
        q: 'Can livesites replace Wix?',
        a: 'For a team’s site of pages, news, help and forms, often yes. If you sell, take bookings, run member areas or rely on apps from the Wix App Market, Wix does those and livesites does not.',
      },
      MOVE_FAQ('Wix'),
      {
        q: 'Will my livesites site show ads?',
        a: 'No. A site published at its free livesites.app address carries no ads, and a published site has a small Report link so anyone can flag abuse.',
      },
      FREE_FAQ,
    ],
  },
];

export const COMPARISONS: Comparisons = {
  app: 'livesites',
  siteUrl: SITE_URL,
  updated: UPDATED,
  hub: {
    title: 'How livesites compares · alternatives',
    description:
      'An honest, side-by-side comparison of livesites with Webflow, Framer, Squarespace and Wix, including where each is the better pick.',
    heading: 'How livesites compares',
    lede: 'Weighing up a site builder? Here is an honest, side-by-side look at how livesites compares with Webflow, Framer, Squarespace and Wix, including where each one is the better pick.',
  },
  alternatives: LIST,
};
