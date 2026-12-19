import type { Alternative, Comparisons } from '@liveworkspace/comparisons';
import { SITE_URL } from '@livesite/ui';

// livesite's comparisons, drawn by @liveworkspace/comparisons (packages/comparisons/README.md
// "livesite"). The hub, every page, their metadata and the sitemap read this list, so adding a
// competitor is a one-place change. Bump the date with any change to them.
const UPDATED = new Date('2026-12-18');

const LIST: Alternative[] = [
  {
    slug: 'figma',
    name: 'Figma',
    highlights: ['Pages at three sizes', 'Click-through prototypes', 'No account'],
    title: 'Figma alternative for website layouts · livesite',
    description:
      'A free, open-source Figma alternative for laying out websites: every page at desktop, tablet and phone sizes, real-time editing and no account needed.',
    h1: 'A free, open-source Figma alternative for website layouts',
    lede: 'Figma is the site tool most product teams already use. livesite is smaller and more focused: the pages of one website, each framed by the browser, tablet or phone it is for, edited live with your team and free for everyone.',
    rows: [
      {
        label: 'Price',
        us: 'Free, every feature (a few limits rise on paid plans)',
        them: 'A free plan, with paid plans for more files and features',
      },
      { label: 'Open source', us: 'Yes, MIT-licensed', them: 'No, proprietary' },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create files',
      },
      { label: 'Real-time multiplayer', us: 'Yes, live cursors and comments', them: 'Yes' },
      {
        label: 'Website pages',
        us: 'Browser, laptop, tablet and phone frames with ready-made site layouts, components, linked prototypes with a Flow view, and Inspect for handoff',
        them: 'Frames, components, auto layout and advanced prototyping',
      },
      {
        label: 'Export',
        us: 'PDF, PNG and SVG',
        them: 'PNG, JPG, SVG and PDF',
      },
      {
        label: 'Import',
        us: 'Its own JSON export, and SVG as editable shapes',
        them: 'Figma and Sketch files, PowerPoint decks, PNG and JPG images, and SVG as editable vectors',
      },
      {
        label: 'AI',
        us: 'Ask AI answers from the site’s words and names each source; an MCP connection lets your AI tool make and edit sites',
        them: 'Figma Make and AI tools that generate sites, prototypes and images, on monthly AI credits',
      },
      {
        label: 'Around the site',
        us: 'Plans, canvases and Spaces connected as tabs, review comments sent to a plan as cards, and calls started from the site',
        them: 'FigJam, Slides, Sites and Buzz alongside Figma Site, on the right seat',
      },
    ],
    themBest: [
      'A complete product site tool: components, variants, variables and auto layout for a site system that grows with the product.',
      'Advanced prototyping, with overlays, variables and smart animation, and Dev Mode for taking a site all the way to code.',
      'A large community of files, plugins and widgets, and most product designers already know it.',
      'A deeper vector editor, with Figma Draw adding brushes, textures and variable-width strokes for detailed illustration.',
      'Built-in AI image tools that generate pictures, erase or isolate objects and expand an image past its edges.',
    ],
    usBest: [
      'Every page of a site side by side on one canvas, each framed by the browser, laptop, tablet or phone it is for.',
      'Ready-made sites to start from, a product site, a portfolio, a blog, an online store or an event, their pages already linked, so Prototype clicks straight through them on a desktop or a phone, and Inspect hands every size, gap and colour to whoever builds them.',
      'Bring an SVG logo or icon in and it lands as shapes you can recolour and reshape with the Pen, not a flat picture.',
      'A laser pointer, a spotlight and Zen mode for walking people through a site live, and Walkthroughs to record a narrated tour of it for anyone who missed the call.',
      'Real-time editing with live cursors, comments and assigned actions, for anyone with the link, no account needed.',
      'An AI assistant connected over MCP can add and lay out pages for you, and in Claude a live view of the site opens beside the answer.',
      'A Personal or team Library: save any selection once, then drop it into every site.',
      'Turn a review comment into a card in a liveplanner plan, start a livehuddle call about the site, and keep the plan behind it one tab away.',
      'Free and MIT-licensed, with every feature on the free plan.',
    ],
    sections: [
      {
        heading: 'Focused on the pages of a site',
        paragraphs: [
          'Figma is built to carry a product from the first sketch to a full site system. livesite is built for one job: the pages of a website, laid out quickly and talked through together.',
          'A site starts from a ready-made layout in its browser, tablet or phone frame, and each page sits beside the others on the canvas. There is less to set up, and less to learn before a teammate can help.',
        ],
      },
      {
        heading: 'Free, open and no account needed',
        paragraphs: [
          'Figma has a free plan and paid plans for teams. livesite puts no feature behind a plan: open the editor and start, and a guest’s site stays in their browser until they press Share, which syncs it in one step. The whole product is MIT-licensed.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Can livesite replace Figma?',
        a: 'For laying out the pages of a website together, often yes. If you need variants, variables or advanced prototyping, Figma is the deeper product site tool. A livesite site’s pages can be linked and clicked through as a prototype, and developers can read their sizes, spacing and colours with Inspect.',
      },
      {
        q: 'Can I import Figma files?',
        a: 'There is no Figma importer, so a Figma file does not come across. A logo or icon exported from Figma as an SVG comes in as editable shapes (outline its text first, since text and masks are left out). A Figma link can also sit on the canvas as a live embed, so the two can be seen side by side.',
      },
      {
        q: 'Do my co-editors need an account?',
        a: 'No account of any kind. Share a link and anyone who opens it can view or edit in real time. Signing in (email code or Google) is optional and mainly adds cross-device sync and teams.',
      },
      {
        q: 'Is livesite free?',
        a: 'Yes. It is MIT-licensed open source with a free hosted version where every feature works, and no trial. You can even use it without creating an account at all.',
      },
    ],
  },
];

export const COMPARISONS: Comparisons = {
  app: 'livesite',
  siteUrl: SITE_URL,
  updated: UPDATED,
  hub: {
    title: 'How livesite compares · alternatives',
    description:
      'An honest, side-by-side comparison of livesite with Figma, including where each is the better pick.',
    heading: 'How livesite compares',
    lede: 'Thinking about another tool? Here is an honest, side-by-side look at how livesite compares, including where each one is the better pick.',
  },
  alternatives: LIST,
};
