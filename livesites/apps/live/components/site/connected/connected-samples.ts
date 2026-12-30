// What a Connected kind's Section Library tile draws (docs/specs/030-site/section-library.md "Connected"): a stand-in
// source and content of the kind, so the tile shows the section's real shape in the site's theme before anything is
// connected, in the Show its card stands for (connected-content.md "Layouts"). Never saved and never published.
import type { ConnectedSectionKind, ConnectedState, SectionSource } from '@livesites/design/site';
import {
  sampleCards,
  SAMPLE_DECK,
  SAMPLE_DIAGRAM,
  SAMPLE_INFOGRAPHIC,
} from './connected-samples-more';

const DAY = 86_400_000;
const AT = Date.UTC(2026, 10, 2);

const svgUrl = (svg: string) => `data:image/svg+xml;base64,${btoa(svg)}`;

/** A design page: a header, a headline, then one of three bodies (cards, a split, a strip of pictures). */
function svgPage(fill: string, ink: string, body: 0 | 1 | 2): string {
  const head = `<rect width="640" height="400" fill="${fill}"/><rect x="40" y="28" width="72" height="12" rx="6" fill="${ink}"/><rect x="404" y="30" width="44" height="8" rx="4" fill="${ink}" opacity=".4"/><rect x="460" y="30" width="44" height="8" rx="4" fill="${ink}" opacity=".4"/><rect x="516" y="24" width="84" height="20" rx="10" fill="${ink}"/>`;
  const bodies = [
    `<rect x="40" y="88" width="320" height="26" rx="6" fill="${ink}"/><rect x="40" y="124" width="250" height="26" rx="6" fill="${ink}"/><rect x="40" y="168" width="300" height="10" rx="5" fill="${ink}" opacity=".4"/><rect x="40" y="236" width="176" height="128" rx="12" fill="${ink}" opacity=".2"/><rect x="232" y="236" width="176" height="128" rx="12" fill="${ink}" opacity=".2"/><rect x="424" y="236" width="176" height="128" rx="12" fill="${ink}" opacity=".2"/>`,
    `<rect x="40" y="104" width="230" height="26" rx="6" fill="${ink}"/><rect x="40" y="140" width="190" height="26" rx="6" fill="${ink}"/><rect x="40" y="186" width="220" height="10" rx="5" fill="${ink}" opacity=".4"/><rect x="40" y="204" width="180" height="10" rx="5" fill="${ink}" opacity=".4"/><rect x="40" y="240" width="96" height="30" rx="15" fill="${ink}"/><rect x="320" y="80" width="280" height="280" rx="16" fill="${ink}" opacity=".22"/><circle cx="460" cy="220" r="72" fill="${ink}" opacity=".35"/>`,
    `<rect x="170" y="92" width="300" height="26" rx="6" fill="${ink}"/><rect x="220" y="132" width="200" height="10" rx="5" fill="${ink}" opacity=".4"/><rect x="40" y="176" width="270" height="188" rx="12" fill="${ink}" opacity=".24"/><rect x="330" y="176" width="270" height="86" rx="12" fill="${ink}" opacity=".16"/><rect x="330" y="278" width="270" height="86" rx="12" fill="${ink}" opacity=".3"/>`,
  ];
  return svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">${head}${bodies[body]}</svg>`,
  );
}

/** An article's cover: a quiet composition in two tones, one of three shapes. */
function svgCover(fill: string, ink: string, shape: number): string {
  const shapes = [
    `<circle cx="420" cy="150" r="110" fill="${ink}" opacity=".85"/><rect y="250" width="640" height="150" fill="${ink}" opacity=".25"/>`,
    `<path d="M80 400V230a110 110 0 0 1 220 0v170zM340 400V170a110 110 0 0 1 220 0v230z" fill="${ink}" opacity=".7"/>`,
    `<path d="M0 290 160 150l120 110 110-90 250 170v60H0z" fill="${ink}" opacity=".75"/><circle cx="470" cy="100" r="44" fill="${ink}" opacity=".45"/>`,
  ];
  return svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><rect width="640" height="400" fill="${fill}"/>${shapes[shape % 3]}</svg>`,
  );
}

const TONES: readonly [string, string][] = [
  ['#e9e3d8', '#b0573c'],
  ['#dde7ea', '#2f5f6e'],
  ['#e8e4f0', '#5f4b86'],
  ['#e3eadc', '#4c6a37'],
  ['#efe5dc', '#8f5a3a'],
  ['#e1e5ee', '#3a4a6c'],
];

const POSTS: readonly [string, string, string][] = [
  ['Notes From the Week', 'What we made, what we learned and what comes next.', 'Ada Moss'],
  ['A Short Guide to Starting', 'Three things worth knowing before the first day.', 'Sam Okafor'],
  ['Behind the Scenes', 'How the work gets done, from the first sketch to the end.', 'Ada Moss'],
  ['What Spring Taught Us', 'A season of small experiments, and the few that stuck.', 'Rin Takeda'],
  [
    'Five Tools We Use Every Day',
    'The plain, dependable kit behind every project we ship.',
    'Sam Okafor',
  ],
  [
    'A Year in Small Projects',
    'Twelve months, forty jobs and what each one changed.',
    'Rin Takeda',
  ],
];

const post = (n: number) => {
  const [title, excerpt, author] = POSTS[n]!;
  const [fill, ink] = TONES[n % TONES.length]!;
  return {
    id: `sample-${n}`,
    slug: `sample-${n}`,
    title,
    excerpt,
    html: `<p>${excerpt}</p>`,
    words: 600 + n * 120,
    minutes: 3 + n,
    publishedAt: AT - n * 9 * DAY,
    updatedAt: AT - n * 9 * DAY,
    author,
    cover: { src: svgCover(fill, ink, n), alt: '' },
  };
};

// The knowledgebase's tree: a front page, then topics with pages under them.
const DOCS: readonly [string, string, string | null, string][] = [
  ['welcome', 'Welcome', null, 'Everything you need to get going, and to get the most from it.'],
  ['start', 'Getting Started', null, 'Set up your account and make your first project in minutes.'],
  ['account', 'Create an Account', 'start', 'Sign up with your email and choose a name.'],
  ['first', 'Your First Project', 'start', 'Start from a template or a blank page.'],
  ['invite', 'Invite Your Team', 'start', 'Bring in the people you work with.'],
  ['together', 'Working Together', null, 'Share, comment and decide who can change what.'],
  ['sharing', 'Sharing', 'together', 'Send a link, or share with named people.'],
  ['comments', 'Comments', 'together', 'Leave notes on anything, and resolve them.'],
  ['roles', 'Roles and Permissions', 'together', 'Editors, participants and viewers.'],
  ['billing', 'Plans and Billing', null, 'What each plan includes, and how invoices work.'],
  ['plans', 'Choosing a Plan', 'billing', 'Compare plans side by side.'],
  ['invoices', 'Invoices', 'billing', 'Download receipts and change billing details.'],
];

/** The stand-in link a tile draws, in `show` (the card's) or the kind's first. */
export function sampleSource(kind: ConnectedSectionKind, show?: string): SectionSource {
  switch (kind) {
    case 'articles':
      return {
        kind,
        app: 'livedocuments',
        itemId: 'sample',
        name: 'Journal',
        folder: true,
        show: (show as Extract<SectionSource, { kind: 'articles' }>['show']) ?? 'latest',
        // As many as the Show reads best with: a lead and three under it, a lead and three beside it.
        count: show === 'magazine' || show === 'featured' ? 4 : show === 'list' ? 3 : 6,
      };
    case 'docs':
      return {
        kind,
        app: 'liveknowledge',
        itemId: 'sample',
        name: 'Help',
        ...(show
          ? { show: show as NonNullable<Extract<SectionSource, { kind: 'docs' }>['show']> }
          : {}),
      };
    case 'form':
      return {
        kind,
        app: 'liveplanner',
        itemId: 'sample',
        name: 'Enquiries',
        tabId: 'sample',
        code: 'SampleSampleSampleSamp',
        ...(show
          ? { show: show as NonNullable<Extract<SectionSource, { kind: 'form' }>['show']> }
          : {}),
      };
    case 'design':
      return {
        kind,
        app: 'livedesign',
        itemId: 'sample',
        name: 'Work',
        tabId: 'sample',
        pages: [],
        show: (show as Extract<SectionSource, { kind: 'design' }>['show']) ?? 'gallery',
      };
    case 'diagram': {
      const s = (show as Extract<SectionSource, { kind: 'diagram' }>['show']) ?? 'full';
      const many = s === 'gallery' || s === 'tabs';
      return {
        kind,
        app: 'livediagram',
        itemId: 'sample',
        name: 'Platform',
        tabs: many ? SAMPLE_DIAGRAM.tabs.map((t) => t.id) : [SAMPLE_DIAGRAM.tabs[0]!.id],
        show: s,
      };
    }
    case 'cards':
      return {
        kind,
        app: 'liveplanner',
        itemId: 'sample',
        name: 'Spring Menu',
        sort: show === 'agenda' ? 'date' : 'board',
        // A tile shows a handful: a menu's two courses, a grid's row, a board's columns.
        count: show === 'grid' || show === undefined ? 3 : show === 'list' ? 3 : 0,
        ...(show === 'menu' || show === 'table' ? { hideDone: true as const } : {}),
        show: (show as Extract<SectionSource, { kind: 'cards' }>['show']) ?? 'grid',
      };
    case 'deck':
      return {
        kind,
        app: 'livedocuments',
        itemId: 'sample',
        name: 'Spring Launch',
        show: (show as Extract<SectionSource, { kind: 'deck' }>['show']) ?? 'slideshow',
      };
    case 'infographic':
      return {
        kind,
        app: 'livedocuments',
        itemId: 'sample',
        name: 'Year in Numbers',
        show: (show as Extract<SectionSource, { kind: 'infographic' }>['show']) ?? 'full',
      };
  }
}

let samples: Record<Exclude<ConnectedSectionKind, 'cards'>, ConnectedState> | null = null;

export function sampleContent(kind: ConnectedSectionKind, source?: SectionSource): ConnectedState {
  // Cut and ordered by its own tile's link, so never one kept for them all.
  if (kind === 'cards') return sampleCards(source);
  samples ??= {
    articles: {
      kind: 'articles',
      name: 'Journal',
      version: 'sample',
      articles: POSTS.map((_, n) => post(n)),
    },
    docs: {
      kind: 'docs',
      name: 'Help',
      version: 'sample',
      pages: DOCS.map(([id, title, parent, description]) => ({
        id,
        slug: id,
        title,
        depth: parent ? 2 : 1,
        parent,
        html: `<p>${description} This page walks through it step by step, with what to expect at each one.</p><h2>Before You Begin</h2><p>You need an account and a few minutes. Nothing here changes anything you have already made.</p>`,
        text: description,
        description,
        updatedAt: AT,
      })),
    },
    form: {
      kind: 'form',
      name: 'Enquiries',
      code: 'SampleSampleSampleSamp',
      heading: 'Get in Touch',
      description: 'Tell us what you need and we will reply within a day.',
      fields: [
        { id: 'name', type: 'short', label: 'Your Name', required: true },
        { id: 'email', type: 'email', label: 'Email', required: true },
        {
          id: 'topic',
          type: 'single',
          label: 'What Is It About',
          dropdown: true,
          options: ['A new project', 'An existing project', 'Something else'],
          required: false,
        },
        { id: 'message', type: 'paragraph', label: 'Message', required: false },
      ],
      submit: 'Send',
      confirmation: 'Thank you. We will be in touch.',
      skipped: [],
      open: true,
      version: 'sample',
    },
    design: {
      kind: 'design',
      name: 'Work',
      version: 'sample',
      pages: (
        [
          ['a', 'Home', '#eef2f7', '#475569', 0],
          ['b', 'Shop', '#f5efe6', '#92400e', 2],
          ['c', 'About', '#ecfdf5', '#047857', 1],
          ['d', 'Journal', '#f4effa', '#6d28d9', 0],
          ['e', 'Contact', '#fdf2f2', '#b42318', 1],
          ['f', 'Product', '#eff8fb', '#0e7490', 2],
        ] as const
      ).map(([id, name, fill, ink, body]) => ({
        id,
        name,
        src: svgPage(fill, ink, body),
        width: 640,
        height: 400,
      })),
    },
    diagram: SAMPLE_DIAGRAM,
    deck: SAMPLE_DECK,
    infographic: SAMPLE_INFOGRAPHIC,
  };
  return samples[kind];
}
