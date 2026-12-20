// The articles livedesign and livesite share and no other app has (liveworkspace/docs/specs/017-help/help-centre.md
// "livesite"): livesite was forked from livedesign and cut down to wireframe pages, so every article of livedesign's own
// that is true of a site moved here, at the same path, when livesite became a help scope. What only a design has
// (logo, photo and 3D model pages, the Pen, Make Sizes, livedesign's About, Your First Design and its CLI's own
// commands) stays in ../livedesign.ts.

import type { Article } from '../../types';

export const articles: Article[] = [
  {
    slug: 'sharing-your-design',
    title: 'Sharing Your Design',
    description: 'Hand a link to anyone and edit together in real time.',
    keywords: 'share link collaborate invite send url realtime together diagram',
    category: 'Getting Started',
    categorySlug: 'getting-started',
    apps: ['livedesign', 'livesite'],
    byApp: {
      livesite: {
        title: 'Sharing Your Site',
        description: 'Hand a link to anyone and build the site together in real time.',
      },
    },
  },
  {
    slug: 'exporting-designs',
    title: 'Exporting Designs',
    description:
      'Export pages as a PDF, PNG or SVG, a logo kit or photo files, keep a tab as JSON, or embed a live view.',
    keywords:
      'export download png svg pdf logo kit image save picture screenshot json embed backup',
    category: 'Account and Data',
    categorySlug: 'account-and-data',
    apps: ['livedesign', 'livesite'],
    byApp: {
      livesite: {
        title: 'Exporting Pages and Tabs',
        description: 'Export pages as a PDF, PNG or SVG, keep a tab as JSON, or embed a live view.',
      },
    },
  },
  {
    slug: 'working-with-designs',
    title: 'Working with Designs',
    description: 'Worked examples: list, read, create, and update designs, tabs, and folders.',
    keywords:
      'examples curl crud create update list read api requests designs outline view text agent share link folders trash',
    category: 'Developers',
    categorySlug: 'developers',
    apps: ['livedesign', 'livesite'],
    byApp: {
      livesite: {
        title: 'Working with Sites',
        description: 'Worked examples: list, read, create, and update sites, tabs, and folders.',
      },
    },
  },
  {
    slug: 'edit-operations',
    title: 'Edit Operations Reference',
    description: 'Every changeset operation, selector, placement, flag and lint finding.',
    keywords:
      'changeset edit operations ops line form json selector placement flags lint findings label overflow text overflow vocabulary cli mcp agent detach component instance',
    category: 'Developers',
    categorySlug: 'developers/working-with-designs',
    parentSlug: 'working-with-designs',
    apps: ['livedesign', 'livesite'],
  },
  {
    slug: 'images-and-pages',
    title: 'Images, Pages and More',
    description: 'API examples for images, pages, components, renders and copies.',
    keywords:
      'images upload pages page logo wireframe photo render svg picture copy duplicate components component main instance api',
    category: 'Developers',
    categorySlug: 'developers/working-with-designs',
    parentSlug: 'working-with-designs',
    apps: ['livedesign', 'livesite'],
  },
  // ---- Troubleshooting ----
  {
    slug: 'design-not-loading',
    title: 'A Design Will Not Load',
    description: 'What to check when a design is blank or stuck loading.',
    keywords:
      'blank stuck loading error broken empty spinner wont open 404 diagram opening taking longer than usual colleague works for others',
    category: 'Troubleshooting',
    categorySlug: 'troubleshooting',
    apps: ['livedesign', 'livesite'],
    byApp: {
      livesite: {
        title: 'A Site Will Not Load',
        description: 'What to check when a site is blank or stuck loading.',
      },
    },
  },
  {
    slug: 'frames',
    title: 'Frames',
    description: 'A labelled section that draws behind its contents and moves them as one.',
    keywords:
      'frame section container backdrop labelled box region area cluster move together carries contents behind resize outline f key figjam section export framing nest nested centre quick connect plus fill background',
    category: 'Palette',
    categorySlug: 'palette',
    group: 'Everyday Elements',
    apps: ['livedesign', 'livesite'],
  },
  {
    slug: 'bulk-create',
    title: 'Bulk Create',
    description: 'Make one page per row of a Sheet or a CSV from one template page.',
    keywords:
      'bulk create mail merge merge data merge batch make many pages generate pages from data spreadsheet sheet csv rows columns template name badges badge certificates certificate product cards cards place cards labels tickets automate tools fields connect column chip preview overflow pictures image urls export pdf png zip',
    category: 'Pages',
    categorySlug: 'pages',
    group: 'Basics',
    apps: ['livedesign', 'livesite'],
  },
  {
    slug: 'wireframe-pages',
    title: 'Wireframe Pages',
    description:
      'Wireframe a screen inside a phone, tablet, laptop, desktop, browser or watch frame, from ready-made screens.',
    keywords:
      'wireframe wireframes mockup mock up mockups prototype ui ux screen screens app design device frame phone iphone android mobile tablet ipad laptop desktop monitor browser website web page watch smartwatch status bar dynamic island notch home indicator landscape portrait safe area sign in login onboarding dashboard settings profile checkout pricing chat feed landing page button text field input search switch toggle placeholder inspect measure spacing handoff developer css',
    category: 'Pages',
    categorySlug: 'pages',
    group: 'Kinds of Page',
    apps: ['livedesign', 'livesite'],
    byApp: { livesite: { group: 'Wireframe Pages' } },
  },
  {
    slug: 'add-to-design',
    title: 'Add a Tab to Another Design',
    description: 'Add the active tab to another design you own; both share the same live tab.',
    keywords: 'reuse share tab sync across designs diagrams move copy live',
    category: 'Tabs',
    categorySlug: 'tabs',
    apps: ['livedesign', 'livesite'],
    byApp: {
      livesite: {
        title: 'Add a Tab to Another Site',
        description: 'Add the active tab to another site you own; both share the same live tab.',
      },
    },
  },
  {
    slug: 'history',
    title: 'History',
    description: 'Who changed the design and when, with its snapshots on the same timeline.',
    keywords:
      'history timeline activity log who changed what when edits audit events at a glance snapshots versions changes recent activity tools',
    category: 'Collaboration',
    categorySlug: 'collaboration',
    apps: ['livedesign', 'livesite'],
    byApp: {
      livesite: {
        description: 'Who changed the site and when, with its snapshots on the same timeline.',
      },
    },
  },
  {
    slug: 'team-shared-designs',
    title: 'Team Shared Designs',
    description: 'A per-team folder tree every member can manage.',
    keywords: 'shared library folder team files workspace common diagrams',
    category: 'Collaboration',
    categorySlug: 'collaboration/teams',
    parentSlug: 'teams',
    apps: ['livedesign', 'livesite'],
    byApp: { livesite: { title: 'Team Shared Sites' } },
  },
  // ---- Sub-articles: Wireframe Pages ----
  {
    slug: 'inspect',
    title: 'Inspect',
    description:
      'Read any element’s size, spacing, colours and type off a wireframe, copy it as CSS, and export it.',
    keywords:
      'inspect inspector measure measurement measurements redline redlines spacing gap gaps distance padding margin size width height position developer developers dev handoff hand off hand-off build spec specs specification css copy css copy values points pt px colour color hex fill border radius corner font typography line height export element png svg 1x 2x 3x link viewer',
    category: 'Pages',
    categorySlug: 'pages/wireframe-pages',
    parentSlug: 'wireframe-pages',
    apps: ['livedesign', 'livesite'],
  },
  {
    slug: 'prototypes',
    title: 'Clickable Prototypes',
    description:
      'Link screens together, click through them in Prototype mode, share a prototype link, and see every link in the Flow view.',
    keywords:
      'prototype prototypes clickable click through walk through walkthrough link links linking hotspot hotspots screen screens flow flows flow view arrows map user journey navigation transition transitions slide dissolve instant back button broken link handle play preview demo test usability share link phone mobile figma invision marvel',
    category: 'Pages',
    categorySlug: 'pages/wireframe-pages',
    parentSlug: 'wireframe-pages',
    apps: ['livedesign', 'livesite'],
  },
  {
    slug: 'search-designs',
    title: 'Finding Designs and Folders',
    description: 'Find your designs from the editor, and your items and folders from the Explorer.',
    keywords: 'find lookup locate files library open diagrams',
    category: 'Search Panel',
    categorySlug: 'search-panel/the-search-panel',
    parentSlug: 'the-search-panel',
    apps: ['livedesign', 'livesite'],
    byApp: {
      livesite: {
        title: 'Finding Sites and Folders',
        description:
          'Find your sites from the editor, and your items and folders from the Explorer.',
      },
    },
  },
];
