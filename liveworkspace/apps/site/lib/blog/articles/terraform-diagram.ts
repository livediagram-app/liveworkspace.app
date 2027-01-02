import type { BlogArticle } from '../types';

// Checked against main: the Infrastructure import (docs in tabs/import-tabs, "Drawing your infrastructure"), its
// Update From Files, and the command line's `link from-code`. What is not drawn (variables, outputs, providers, data
// sources) and what files cannot show are both said plainly.

const IMPORT = '/help/tabs/import-tabs/';
const CLI = 'https://www.livediagram.app/help/developers/repositories/';
const LIVE_IMAGE = '/help/collaboration/sharing/live-image/';
const COMMENTS = '/help/collaboration/comments/';
const NEW_DIAGRAM = 'https://www.livediagram.app/new?template=blank';

export const terraformDiagram: BlogArticle = {
  slug: 'terraform-diagram',
  title: 'Turn Terraform or Docker Compose Into an Architecture Diagram',
  searchTerm: 'terraform diagram',
  description:
    'Drop your .tf or docker-compose files in and get an architecture diagram with icons and arrows, then update it from new versions without losing your layout.',
  lede: 'Your infrastructure is already written down. Let the files do the drawing.',
  summary:
    'Drop your files in, get a diagram with icons and arrows, and update it when they change.',
  apps: ['livediagram'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2027-01-02',
  owner: 'livediagram',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'terraform-diagram.webp',
    alt: 'An architecture diagram drawn from a Docker Compose file, with a box and an icon for each service and arrows showing what depends on what.',
    tint: 'livediagram',
  },
  answer: `In livediagram, open Import, choose Infrastructure and drop in your .tf, Docker Compose, Kubernetes or wrangler.toml files, several at once if you like. You get one laid-out diagram: a box for each resource or service with its technology’s icon, and an arrow wherever one refers to another ([Import](${IMPORT})). When the files change, Update From Files redraws it and keeps your layout.`,
  sections: [
    {
      id: 'why-from-files',
      title: 'Why Draw It From the Files?',
      blocks: [
        {
          kind: 'p',
          text: 'An architecture diagram drawn by hand is right on the day it is drawn. Then someone adds a queue, nobody opens the diagram, and six months later a new starter learns a system that no longer exists.',
        },
        {
          kind: 'p',
          text: 'Your Terraform and Compose files don’t have that problem, because if they are wrong, things break. Starting from them gets you two things: a first draft in seconds rather than an afternoon, and a way to bring the picture up to date that isn’t “redraw it”.',
        },
      ],
    },
    {
      id: 'draw-it',
      title: 'Draw It in Four Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Pick the files that tell one story',
              body: 'One service, or one environment. A whole estate in a single picture is accurate and unreadable. Each file can be up to 1 MB.',
            },
            {
              title: 'Drop them on the Infrastructure card',
              body: `Open the tab’s menu, choose Import, then Infrastructure. Drop several files at once and mix formats freely: they are told apart by name or by what is in them ([Import](${IMPORT})).`,
            },
            {
              title: 'Move things where people expect them',
              body: 'The layout is worked out for you, but only you know that the customer belongs on the left and the database at the bottom. Drag boxes about: the arrows follow.',
            },
            {
              title: 'Add what the files can’t know',
              body: 'Who calls this? What happens when it fails? Which box pages someone at night? Three notes in the right places do more for a reader than thirty more resources.',
            },
          ],
        },
      ],
    },
    { id: 'try-it', title: 'Try It With One of Your Files', blocks: [{ kind: 'try' }] },
    {
      id: 'what-is-drawn',
      title: 'What Gets Drawn From Each File',
      blocks: [
        {
          kind: 'table',
          head: ['In the file', 'On the diagram'],
          rows: [
            ['A Terraform resource or module', 'A box with an icon for its type'],
            ['One resource naming another, or depends_on', 'An arrow between them'],
            [
              'A policy attachment, or another joining resource',
              'A dashed line between the two it joins',
            ],
            ['Terraform variables, outputs, providers, data sources', 'Not drawn'],
            ['A Compose service', 'A box with its image’s icon, its image and ports in a note'],
            ['Compose depends_on and links', 'Arrows'],
            ['Compose named volumes', 'Cylinders'],
            ['Compose networks', 'A frame round the services on them'],
          ],
        },
        {
          kind: 'p',
          text: `Kubernetes manifests and Cloudflare’s wrangler.toml work the same way ([Import](${IMPORT})). Remember that a diagram from files shows what you declared, not what is running. If someone made a bucket by hand in the console, it isn’t in the file, so it won’t be in the picture. That gap is worth knowing about for its own sake.`,
        },
      ],
    },
    {
      id: 'keep-it-current',
      title: 'Keep It Current Without Redrawing',
      blocks: [
        {
          kind: 'p',
          text: `The tab remembers which files drew it. Open Import on it again and press Update From Files with the new versions: new resources appear, removed ones go, and the boxes you placed stay where you put them ([Import](${IMPORT})). Only Editors can update it.`,
        },
        {
          kind: 'p',
          text: `If your team lives in a terminal, the command line does the same job. Run it in your repository and it reads the Terraform, Compose and wrangler files it finds into one tab, then prints the command that updates that tab the next time ([Diagrams in your repository](${CLI})):`,
        },
        {
          kind: 'list',
          items: [
            'Draw it once: livediagram link from-code',
            'After a change, run the update command it printed. It keeps the boxes you moved and the notes you added.',
          ],
        },
        {
          kind: 'p',
          text: `Then put the diagram where people already look. A live image in your README shows the current version, so nobody has to export it again ([Live image](${LIVE_IMAGE})). And make “does the diagram need updating?” a line in your pull request checklist. You can also [keep the diagram in the repository](/blog/diagram-version-control), so a pull request that changes it shows it before and after.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Can’t I just use terraform graph?',
      answer:
        'You can, and it is good for debugging the order Terraform does things in. It prints a dependency graph as text for another tool to draw, which suits an engineer more than a design review. A diagram you can rearrange and annotate is for showing people.',
    },
    {
      question: 'Do my files hold secrets? Who can see them?',
      answer: `Check before you import, as you would before sharing the file anywhere. The tab keeps its files so it can be updated, and only Editors can read what is in them; anyone else sees just their names ([Import](${IMPORT})). Secrets belong in a secret store, not in a .tf file.`,
    },
    {
      question: 'How big a system can it draw?',
      answer:
        'Past 40 boxes, services whose names start the same way are framed together. Past 150, the rest fold into one last box that lists them. If you are near either number, two diagrams of two services will usually serve your readers better.',
    },
    {
      question: 'Can the team discuss it on the diagram?',
      answer: `Yes. Share it and people can comment on the exact box they mean ([Comments](${COMMENTS})). It beats “the third one down on the left” in chat.`,
    },
  ],
  try: {
    title: 'Draw Your Own Files',
    body: 'Open a blank diagram, choose Import from the tab’s menu, then Infrastructure.',
    action: 'Start a Diagram',
    href: NEW_DIAGRAM,
    app: 'livediagram',
    name: 'Blank diagram',
    hint: 'A docker-compose.yml is a good first one.',
  },
  related: ['claude-architecture-diagram', 'er-diagram', 'mermaid-diagram-editor'],
};
