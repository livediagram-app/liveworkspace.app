// The livesite help catalogue: its categories and the articles only livesite has
// (liveworkspace/docs/specs/017-help/help-centre.md "livesite"). livesite was forked from livedesign and cut down to
// wireframe pages, so most of its help is shared: the articles every app has in ./shared/, and those only livedesign
// and livesite have in ./shared/b7-livedesign-livesite.ts. What is a site's alone is here: its About, Start a Site,
// and two feature categories of its own, Your Site and Publishing.

import type { Article, Category } from '../types';

export const categories: Category[] = [
  {
    slug: 'about',
    title: 'About livesite',
    description:
      'Get to know livesite: what it is, who it helps, and why a website can be built from the work a team already does.',
    articleCount: 4,
  },
  {
    slug: 'getting-started',
    title: 'Getting Started',
    description:
      'Start a site, give it its first pages and share it with your team, with the basics every new user needs.',
    articleCount: 7,
  },
  {
    slug: 'tips-and-tricks',
    title: 'Tips and Tricks',
    description:
      'Work faster with the shortcuts, hidden features, and small habits experienced users rely on.',
    articleCount: 7,
  },
  {
    slug: 'account-and-data',
    title: 'Account and Data',
    description:
      'Stay in control of your work: how guest access, signing in, syncing, exporting, deletion, API tokens, connecting AI tools, and email notifications work.',
    articleCount: 9,
  },
  {
    slug: 'privacy-and-security',
    title: 'Privacy and Security',
    description:
      'Know exactly how your sites are stored, what we collect, and how to keep shared links safe.',
    articleCount: 5,
  },
  {
    slug: 'developers',
    title: 'Developers',
    description:
      'Call the livesite REST API from your own scripts or the command line: authentication, the CLI and developer tools, errors and limits.',
    articleCount: 8,
  },
  {
    slug: 'troubleshooting',
    title: 'Troubleshooting',
    description:
      'Get unstuck fast with fixes for the most common editor and collaboration problems.',
    articleCount: 6,
  },
  {
    slug: 'supported-devices',
    title: 'Supported Devices',
    description:
      'How livesite works on a computer, a tablet, and a phone, and what to expect on each.',
    articleCount: 3,
  },
  {
    slug: 'policies',
    title: 'Policies',
    description:
      "How to report a vulnerability. The terms and privacy policy are liveworkspace's, on liveworkspace.app.",
    articleCount: 1,
  },
  {
    slug: 'contact',
    title: 'Contact',
    description: 'Get in touch, report a bug, or request a feature.',
    articleCount: 0,
  },
  // Feature-guide categories (kind: 'feature'). Rendered under "Feature Guides"
  // on the home page; each has a card-grid index at /help/<slug>/. articleCount
  // counts the feature landings in the category (each landing has its own
  // sub-guides). See liveworkspace/docs/specs/017-help/help-centre.md.
  // livesite's own feature categories (help-centre.md "livesite"), first among the Feature Guides: what a site is
  // made of, then putting it on the web.
  {
    slug: 'site',
    title: 'Your Site',
    description:
      'Build a site: its pages and routes, the three breakpoints and their overrides, sections, components, Theme Studio and connected content.',
    articleCount: 6,
    kind: 'feature',
    groups: ['Pages and Layout', 'Look and Content'],
  },
  {
    slug: 'publishing',
    title: 'Publishing',
    description:
      'Put a site on the web at its free address or your own domain, keep it fast and findable, and report one that breaks the rules.',
    articleCount: 5,
    kind: 'feature',
  },
  {
    slug: 'pages',
    title: 'Pages',
    description:
      'Every page of a site is a wireframe page on the canvas: frames, prototypes, Inspect, Bulk Create and exports.',
    articleCount: 6,
    kind: 'feature',
    groups: ['Basics', 'Wireframe Pages'],
  },
  {
    slug: 'user-interface',
    title: 'User Interface',
    description:
      'Get your bearings in the editor: the panels, toolbar, context menus, the Map, zoom and tab bars, and quick controls.',
    articleCount: 9,
    kind: 'feature',
  },
  {
    slug: 'explorer',
    title: 'Explorer',
    description:
      'Organise everything you build: one library, shared by every liveworkspace app, that keeps your sites, folders, teams and images easy to find and manage.',
    articleCount: 13,
    kind: 'feature',
    groups: ['Your Library', 'Activity', 'Assets and Imports'],
  },
  {
    slug: 'selection-modes',
    title: 'Selection Modes',
    description:
      'The pointer modes at the top of the palette: Select, Hand, Eraser, Format Painter, Laser and Spotlight.',
    articleCount: 6,
    kind: 'feature',
  },
  {
    slug: 'palette',
    title: 'Palette',
    description:
      'Your launchpad for everything on a page: every element, your saved Library and every palette setting explained.',
    articleCount: 22,
    kind: 'feature',
    groups: ['Everyday Elements', 'Page Blocks', 'Palette Settings'],
  },
  {
    slug: 'canvas',
    title: 'Canvas',
    description:
      'Work with what is on your pages: place, select, link, layer, rotate, animate, lock and theme elements, undo changes, and start from templates.',
    articleCount: 23,
    kind: 'feature',
    groups: ['Basics', 'Text and Notes', 'Styling Elements', 'Layers and Locking'],
  },
  {
    slug: 'tabs',
    title: 'Tabs',
    description:
      'Most sites have one tab; organise, link, and move between tabs when a site needs more.',
    articleCount: 10,
    kind: 'feature',
  },
  {
    slug: 'collaboration',
    title: 'Collaboration',
    description:
      'Work together in real time: comments, assigned actions, live presence, teams, sharing, walkthroughs and history.',
    articleCount: 9,
    kind: 'feature',
  },
  {
    slug: 'tools',
    title: 'Tools',
    description:
      'Do more with less effort using the editor helpers: automations, zen mode, light and dark mode, and cleanup.',
    articleCount: 3,
    kind: 'feature',
  },
  {
    slug: 'search-panel',
    title: 'Search Panel',
    description:
      'Find anything in seconds: jump to any site, folder, team, tab, or element, and add new elements to the canvas.',
    articleCount: 1,
    kind: 'feature',
  },
];

export const articles: Article[] = [
  // ---- About ----
  {
    slug: 'what-is-livesite',
    title: 'What is livesite?',
    description:
      'An overview of the real-time website builder that publishes from the work your team already makes.',
    keywords:
      'overview intro introduction about product website builder site sites web page pages publish hosting wireframes blog docs forms connected',
    category: 'About livesite',
    categorySlug: 'about',
    parentSlug: 'about',
    apps: ['livesite'],
  },
  {
    slug: 'why-livesite',
    title: 'Why Use livesite?',
    description:
      'Built together, connected to your other apps, unmistakably yours, and free to start. Here is why.',
    keywords: 'benefits reasons comparison alternatives webflow squarespace wix framer advantages',
    category: 'About livesite',
    categorySlug: 'about',
    parentSlug: 'about',
    apps: ['livesite'],
  },
  // ---- Getting Started ----
  {
    slug: 'start-a-site',
    title: 'Start a Site',
    description:
      'From a template, a livedesign wireframe or a blank page to a first site you can share, in a few minutes.',
    keywords:
      'start begin new create site website tutorial beginner basics quickstart onboarding template blank wireframe started from first site',
    category: 'Getting Started',
    categorySlug: 'getting-started',
    apps: ['livesite'],
  },
  // ---- Your Site ----
  {
    slug: 'pages-and-routes',
    title: 'Pages and Routes',
    description:
      'Every page of a site is a route, laid out on the canvas: add, name, reorder and connect pages.',
    keywords:
      'page pages route routes path url slug navigation nav menu order reorder new page home journal wildcard pages panel',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Pages and Layout',
    apps: ['livesite'],
  },
  {
    slug: 'breakpoints-and-overrides',
    title: 'Breakpoints and Overrides',
    description:
      'Lay a page out at Desktop, Tablet and Phone at once, and change one breakpoint without the others.',
    keywords:
      'breakpoint breakpoints responsive desktop tablet phone mobile 1280 834 390 override overrides cascade clear override dot width screen size',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Pages and Layout',
    apps: ['livesite'],
  },
  {
    slug: 'section-library',
    title: 'Sections and the Section Library',
    description:
      'Build a page from sections, each drawn in your site’s own theme: Hero, Features, Work, Gallery and more.',
    keywords:
      'section sections band bands block blocks library hero features work text gallery testimonials team pricing faq contact call to action logos stats header footer articles docs forms designs add section layout swap layout',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Pages and Layout',
    apps: ['livesite'],
  },
  {
    slug: 'components',
    title: 'Components on a Site',
    description:
      'Make a header, a footer or a card once, place it on every page, and change it in one place.',
    keywords:
      'component components header footer nav card reusable reuse symbol master instance every page edit once components panel',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Pages and Layout',
    apps: ['livesite'],
  },
  {
    slug: 'theme-studio',
    title: 'Theme Studio',
    description:
      'Give the whole site its type, colour, corners and motion, with presets, locks, Shuffle and Remix.',
    keywords:
      'theme themes theme studio look style brand fonts type pairing typography contrast between sizes scale palette colours colors lock from a photo contrast check fix accessibility wcag corners shape square soft round motion none calm lively snappy shuffle remix compare preset presets warm craft brutal night clean saas',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Look and Content',
    apps: ['livesite'],
  },
  {
    slug: 'connected-content',
    title: 'Connected Content',
    description:
      'Fill a section from your other apps: articles as a blog, knowledgebase pages as docs, forms and designs.',
    keywords:
      'connected content connect blog news articles livedocuments docs help knowledgebase liveknowledge form forms sign up liveplanner sheet answers designs livedesign images journal open in',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Look and Content',
    apps: ['livesite'],
  },
  // ---- Publishing ----
  {
    slug: 'publish-your-site',
    title: 'Publishing Your Site',
    description:
      'Publish a site to its free livesite.app address, see each step, publish changes, and unpublish.',
    keywords:
      'publish publishing go live live site website address livesite.app subdomain free address build unpublish take down online web hosting host',
    category: 'Publishing',
    categorySlug: 'publishing',
    apps: ['livesite'],
  },
  {
    slug: 'custom-domains',
    title: 'Custom Domains',
    description:
      'Serve a site at your own domain with Pro, with automatic HTTPS, and fix a DNS error step by step.',
    keywords:
      'custom domain domains own domain dns cname record txt registrar https ssl certificate www apex root pro waiting for dns dns error verify',
    category: 'Publishing',
    categorySlug: 'publishing',
    apps: ['livesite'],
  },
  {
    slug: 'speed',
    title: 'Speed Checks',
    description:
      'How fast each page of a publish is, measured and estimated, and what to fix where one is not Good.',
    keywords:
      'speed fast performance page weight core web vitals lcp cls inp lighthouse slow load time images optimise optimize green speed checks',
    category: 'Publishing',
    categorySlug: 'publishing',
    apps: ['livesite'],
  },
  {
    slug: 'seo',
    title: 'Search and Social Sharing',
    description:
      'Page titles, descriptions, a sitemap and social cards, so a published site is found and shared well.',
    keywords:
      'seo search engine google indexing indexable title description meta sitemap social card open graph og image twitter share preview ranking',
    category: 'Publishing',
    categorySlug: 'publishing',
    apps: ['livesite'],
  },
  {
    slug: 'reporting-a-site',
    title: 'Reporting a Site',
    description:
      'Report a published site that is phishing, spam or abuse, and what happens to a site that is taken down.',
    keywords:
      'report reporting abuse phishing spam scam malware takedown take down taken down moderation unsafe illegal content report link',
    category: 'Publishing',
    categorySlug: 'publishing',
    apps: ['livesite'],
  },
  {
    slug: 'livesite-commands',
    title: 'livesite CLI Commands',
    description:
      "What only livesite's CLI does: a site's pages, components and their instances, the image gallery and the page lint.",
    keywords:
      'cli page pages route wireframe desktop tablet phone browser layout component main instance detach background locked changes render one page image gallery upload lint',
    category: 'Developers',
    categorySlug: 'developers/cli',
    parentSlug: 'cli',
    apps: ['livesite'],
  },
];
