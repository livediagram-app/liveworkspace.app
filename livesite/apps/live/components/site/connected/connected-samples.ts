// What a Connected kind's Section Library tile draws (docs/specs/030-site/section-library.md "Connected"): a stand-in
// source and content of the kind, so the tile shows the section's real shape in the site's theme before anything is
// connected. Never saved and never published.
import type { ConnectedSectionKind, ConnectedState, SectionSource } from '@livesite/design/site';

const DAY = 86_400_000;
const AT = Date.UTC(2026, 10, 2);

function svgPage(fill: string, accent: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><rect width="640" height="400" fill="${fill}"/><rect x="48" y="56" width="300" height="28" rx="6" fill="${accent}"/><rect x="48" y="104" width="420" height="14" rx="7" fill="${accent}" opacity=".45"/><rect x="48" y="128" width="360" height="14" rx="7" fill="${accent}" opacity=".45"/><rect x="48" y="196" width="168" height="148" rx="12" fill="${accent}" opacity=".25"/><rect x="236" y="196" width="168" height="148" rx="12" fill="${accent}" opacity=".25"/><rect x="424" y="196" width="168" height="148" rx="12" fill="${accent}" opacity=".25"/></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

const post = (n: number, title: string, excerpt: string) => ({
  id: `sample-${n}`,
  slug: `sample-${n}`,
  title,
  excerpt,
  html: `<p>${excerpt}</p>`,
  words: 600,
  minutes: 3,
  publishedAt: AT - n * 9 * DAY,
  updatedAt: AT - n * 9 * DAY,
  author: 'Your Name',
  cover: null,
});

export const SAMPLE_SOURCES: Record<ConnectedSectionKind, SectionSource> = {
  articles: {
    kind: 'articles',
    app: 'livedocuments',
    itemId: 'sample',
    name: 'Journal',
    folder: true,
    show: 'latest',
    count: 3,
  },
  docs: { kind: 'docs', app: 'liveknowledge', itemId: 'sample', name: 'Help' },
  form: {
    kind: 'form',
    app: 'liveplanner',
    itemId: 'sample',
    name: 'Enquiries',
    tabId: 'sample',
    code: 'SampleSampleSampleSamp',
  },
  design: {
    kind: 'design',
    app: 'livedesign',
    itemId: 'sample',
    name: 'Work',
    tabId: 'sample',
    pages: [],
    show: 'gallery',
  },
};

let samples: Record<ConnectedSectionKind, ConnectedState> | null = null;

export function sampleContent(kind: ConnectedSectionKind): ConnectedState {
  samples ??= {
    articles: {
      kind: 'articles',
      name: 'Journal',
      version: 'sample',
      articles: [
        post(0, 'Notes From the Week', 'What we made, what we learned and what comes next.'),
        post(1, 'A Short Guide to Starting', 'Three things worth knowing before the first day.'),
        post(2, 'Behind the Scenes', 'How the work gets done, from the first sketch to the end.'),
      ],
    },
    docs: {
      kind: 'docs',
      name: 'Help',
      version: 'sample',
      pages: [
        ['welcome', 'Welcome', 1, null],
        ['start', 'Getting Started', 1, null],
        ['account', 'Your Account', 2, 'start'],
        ['questions', 'Questions', 1, null],
      ].map(([id, title, depth, parent]) => ({
        id: id as string,
        slug: id as string,
        title: title as string,
        depth: depth as number,
        parent: parent as string | null,
        html: `<p>Everything you need to know about ${(title as string).toLowerCase()}, in one place.</p>`,
        text: '',
        description: '',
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
      pages: [
        { id: 'a', name: 'Home', src: svgPage('#eef2f7', '#475569'), width: 640, height: 400 },
        { id: 'b', name: 'Shop', src: svgPage('#f5efe6', '#92400e'), width: 640, height: 400 },
        { id: 'c', name: 'About', src: svgPage('#ecfdf5', '#047857'), width: 640, height: 400 },
      ],
    },
  };
  return samples[kind];
}
