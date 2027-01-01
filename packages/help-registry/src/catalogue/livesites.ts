// The livesites help catalogue: its categories and the articles only livesites has
// (liveworkspace/docs/specs/017-help/help-centre.md "livesites"). livesites was forked from livedesign, but its editor is
// a site editor, so its help lists a shared article only where it is true of a site: the platform's guides in
// ./shared/, and the few only livedesign and livesites have in ./shared/b7-livedesign-livesites.ts. What is a site's
// alone is here: its About, Start a Site, and two feature categories of its own, Your Site and Publishing. The palette,
// the pointer modes and the wireframe page kinds are livedesign's: those articles do not list livesites.

import type { Article, Category } from '../types';

export const categories: Category[] = [
  {
    slug: 'about',
    title: 'About livesites',
    description:
      'Get to know livesites: what it is, who it helps, and why a website can be built from the work a team already does.',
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
      'Call the livesites REST API from your own scripts or the command line: authentication, the CLI and developer tools, errors and limits.',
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
      'How livesites works on a computer, a tablet, and a phone, and what to expect on each.',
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
  // livesites's own feature categories (help-centre.md "livesites"), first among the Feature Guides: what a site is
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
    slug: 'user-interface',
    title: 'User Interface',
    description:
      'Get your bearings in the editor: the Pages sidebar, the site toolbar, the right panel, menus, zoom, Style and quick controls.',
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
    slug: 'canvas',
    title: 'Canvas',
    description:
      'Move around a site with others and take back a change: follow a teammate, undo and redo.',
    articleCount: 3,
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
    slug: 'what-is-livesites',
    title: 'What is livesites?',
    description:
      'An overview of the real-time website builder that publishes from the work your team already makes.',
    keywords:
      'overview intro introduction about product website builder site sites web page pages publish hosting wireframes blog docs forms connected',
    category: 'About livesites',
    categorySlug: 'about',
    parentSlug: 'about',
    apps: ['livesites'],
  },
  {
    slug: 'why-livesites',
    title: 'Why Use livesites?',
    description:
      'Built together, connected to your other apps, unmistakably yours, and free to start. Here is why.',
    keywords: 'benefits reasons comparison alternatives webflow squarespace wix framer advantages',
    category: 'About livesites',
    categorySlug: 'about',
    parentSlug: 'about',
    apps: ['livesites'],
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
    apps: ['livesites'],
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
    apps: ['livesites'],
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
    apps: ['livesites'],
  },
  {
    slug: 'editing-a-selection',
    title: 'Editing a Selection',
    description: 'Change the words, link, picture, layout and colours of what you select.',
    keywords:
      'design panel right panel inspector properties settings edit selection text words style align button look link goes to page website email image picture photo replace remove upload gallery built in alt text fit fill shape aspect width layout direction stack grid columns gap padding spacing corners reverse equal heights colour color background swatch visibility hide show',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Pages and Layout',
    apps: ['livesites'],
  },
  {
    slug: 'section-library',
    title: 'Sections and the Section Library',
    description:
      'Build a page from sections, each drawn in your site’s own theme, added from the bar along the top.',
    keywords:
      'section sections band bands block blocks library bar category categories more categories quotes action saved preview drag drop hero features work text gallery testimonials team pricing faq contact call to action logos stats header footer articles docs forms designs add section layout swap layout',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Pages and Layout',
    apps: ['livesites'],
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
    apps: ['livesites'],
  },
  {
    slug: 'style',
    title: 'Style',
    description:
      'Give the whole site its type, colour, corners and motion, with presets, locks, Shuffle and Remix.',
    keywords:
      'theme themes theme studio look style brand fonts type pairing typography contrast between sizes scale palette colours colors lock from a photo contrast check fix accessibility wcag corners shape square soft round motion none calm lively snappy dark mode for visitors preview dark follow system always dark palette prefers-color-scheme shuffle remix compare preset presets warm craft brutal night clean saas',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Look and Content',
    apps: ['livesites'],
  },
  {
    slug: 'connected-content',
    title: 'Connected Content',
    description:
      "Fill a section from your other apps: articles, help pages, forms, designs, and a menu, team or events from a plan's cards or a sheet.",
    keywords:
      'connected content connect blog news articles livedocuments docs help knowledgebase liveknowledge form forms sign up liveplanner sheet spreadsheet rows columns cards board plan map fields mapping menu price list team page events agenda missing field answers designs livedesign images journal open in',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Look and Content',
    apps: ['livesites'],
  },
  {
    slug: 'videos-and-embeds',
    title: 'Videos and Embeds',
    description:
      'Put a video visitors can play on a page, another website such as a booking page, or a live file from your apps.',
    keywords:
      'video videos film youtube vimeo mp4 webm play player captions subtitles still poster chapters playlist embed embeds iframe website booking form widget live file diagram plan document design knowledgebase media section cookies refused to connect new tab free address stop sharing',
    category: 'Your Site',
    categorySlug: 'site',
    group: 'Look and Content',
    apps: ['livesites'],
  },
  // ---- Publishing ----
  {
    slug: 'publish-your-site',
    title: 'Publishing Your Site',
    description:
      'Publish a site to its free livesites.app address, see each step, publish changes, and unpublish.',
    keywords:
      'publish publishing go live live site website address livesites.app subdomain free address build unpublish take down online web hosting host favicon tab icon site icon browser tab bookmark',
    category: 'Publishing',
    categorySlug: 'publishing',
    apps: ['livesites'],
  },
  {
    slug: 'enquiries',
    title: 'Contact Forms and Enquiries',
    description:
      'Choose where a Contact form’s answers go, read every one in Enquiries, and send on any that were not sent.',
    keywords:
      'contact form forms answers enquiry enquiries inquiry inquiries message messages lead leads email plan card slack teams reply replied not sent waiting lost spam csv download export delete kept days automation runs cost where answers go send on',
    category: 'Publishing',
    categorySlug: 'publishing',
    apps: ['livesites'],
  },
  {
    slug: 'timed-changes',
    title: 'Timed Changes',
    description:
      'Put up a closure notice, an offer or new words for set dates, and have them come down by themselves.',
    keywords:
      'timed change changes closed for the holidays christmas closure notice banner bar announcement sale offer schedule scheduled dates every year yearly temporary opening hours sold out put back take down automatically preview date approve words',
    category: 'Publishing',
    categorySlug: 'publishing',
    apps: ['livesites'],
  },
  {
    slug: 'site-dashboard',
    title: 'Site Dashboard',
    description:
      'See whether your site is live, what needs fixing, how many visits it had and which websites they came from.',
    keywords:
      'dashboard visits visitors views traffic analytics statistics stats counter referrer referring websites came from popular pages most visited broken links problems new answers privacy cookies bots',
    category: 'Publishing',
    categorySlug: 'publishing',
    apps: ['livesites'],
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
    apps: ['livesites'],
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
    apps: ['livesites'],
  },
  {
    slug: 'seo',
    title: 'Search and Social Sharing',
    description:
      'Page titles, descriptions, a sitemap and social cards, so a published site is found and shared well.',
    keywords:
      'seo search engine google indexing indexable title description meta sitemap social card social picture open graph og image twitter share preview link preview thumbnail ranking',
    category: 'Publishing',
    categorySlug: 'publishing',
    apps: ['livesites'],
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
    apps: ['livesites'],
  },
  {
    slug: 'livesites-commands',
    title: 'livesites CLI Commands',
    description:
      "What only livesites's CLI does: a site's pages, sections, theme, connected content and publishing.",
    keywords:
      'cli site outline change start publish unpublish pages sections theme preset route address header footer template describe changes json connect render image gallery upload',
    category: 'Developers',
    categorySlug: 'developers/cli',
    parentSlug: 'cli',
    apps: ['livesites'],
  },
];
