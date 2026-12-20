// The articles livedesign and livesite share and no other app has (liveworkspace/docs/specs/017-help/help-centre.md
// "livesite"): an article of livedesign's own that is true of a site editor lives here, at the same path. What only a
// design has (logo, photo, 3D model and wireframe pages, the Pen, Make Sizes, Bulk Create, Inspect, prototypes,
// Frames, livedesign's About, Your First Design and its CLI's own commands) stays in ../livedesign.ts.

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
    byApp: {
      livesite: {
        title: 'Team Shared Sites',
        description:
          'Every team has a shared folder tree of sites that its members can create, edit, move and delete.',
      },
    },
  },
  // ---- Sub-articles: Wireframe Pages ----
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
