import type { BlogArticle } from '../types';

// Checked against main: the Visio import (docs in tabs/import-tabs, "Importing from Visio or Lucidchart") and many
// files at once (docs in explorer/drawio-import). Lucidchart's own rules are Lucid's help article on exporting: the
// Visio export needs a paid account, so the guide says so before anyone starts and gives a way round it.

const IMPORT = '/help/tabs/import-tabs/';
const MANY = 'https://www.livediagram.app/help/explorer/drawio-import/';
const TEAMS = '/help/collaboration/teams/';
const EXPORT = '/help/tabs/export-tabs/';
const CHECK = 'https://www.livediagram.app/help/canvas/diagram-check/';
const LUCID_EXPORT =
  'https://help.lucid.co/hc/en-us/articles/16324571257492-Export-or-print-a-Lucid-document';
const NEW_DIAGRAM = 'https://www.livediagram.app/new?template=blank';

export const moveFromLucidchart: BlogArticle = {
  slug: 'move-from-lucidchart',
  title: 'Move Your Lucidchart Diagrams Without Redrawing Them',
  searchTerm: 'export lucidchart to visio',
  description:
    'Export a Lucidchart diagram as a Visio file and open it as shapes you can edit, with its text, colours and connectors kept. What to check, and what is lost.',
  lede: 'One export, one import, and the arrows still know which boxes they belong to.',
  summary: 'Export as Visio, import the file, and keep your shapes, text and connectors.',
  apps: ['livediagram'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livediagram',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'lucidchart-import.webp',
    alt: 'An order returns flowchart imported from a Visio file into livediagram, its decisions, steps and labelled arrows all still separate shapes.',
    tint: 'livediagram',
  },
  answer: `In Lucidchart, choose File, Export, Visio (VSDX). In livediagram, open Import, choose Visio and pick the file. Common shapes, their text and colours come across as real shapes, connectors stay attached, and each page becomes a tab ([Import](${IMPORT})). The catch: Lucid offers the Visio export on [paid accounts only](${LUCID_EXPORT}), so export before you cancel.`,
  sections: [
    {
      id: 'before-you-cancel',
      title: 'Export Before You Cancel Anything',
      blocks: [
        {
          kind: 'p',
          text: `Lucidchart has no file of its own that other tools can read. Its Visio export is the way out, and Lucid’s help says it needs an [Individual, Team or Enterprise account](${LUCID_EXPORT}). If you are about to stop paying, do the exports first. It is an easy order to get wrong, and an annoying one to undo.`,
        },
        {
          kind: 'p',
          text: 'Exports are done one document at a time, so start with a list rather than the first folder you see:',
        },
        {
          kind: 'list',
          items: [
            'Diagrams people opened this quarter. These move.',
            'Diagrams that explain something still running, such as a network or a payment flow. These move too.',
            'Diagrams from a finished project. Export a PDF for the record and leave it there.',
            'Diagrams nobody can explain. You have your answer.',
          ],
        },
        {
          kind: 'p',
          text: 'Most teams find that a wall of documents comes down to a couple of dozen. That is an afternoon, not a project.',
        },
      ],
    },
    {
      id: 'move-a-diagram',
      title: 'Move a Diagram in Four Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Export it as Visio',
              body: 'Open the document in Lucidchart and choose File, Export, Visio (VSDX). A PNG or PDF is only a picture of your diagram; the VSDX holds the shapes.',
            },
            {
              title: 'Open Import in livediagram',
              body: `Start with a blank diagram, open the tab’s menu and choose Import, then Visio. Drop the file on the panel or press Choose a File ([Import](${IMPORT})).`,
            },
            {
              title: 'Read the summary',
              body: 'If anything changed on the way in, a summary says what, including how many shapes came in as text boxes. Read it now, while the original is still open in the next window.',
            },
            {
              title: 'Compare the two side by side',
              body: 'Follow one path from start to finish in both. If the arrows and labels match on the busiest route, the rest nearly always does.',
            },
          ],
        },
        {
          kind: 'p',
          text: `Got a folder of them? The Explorer’s import takes many VSDX files at once and makes each one its own diagram, named after its file, with a tab for every page ([Import many files](${MANY})). Name the files well in Lucidchart and you will not have to rename anything here.`,
        },
      ],
    },
    { id: 'start', title: 'Open a Blank Diagram', blocks: [{ kind: 'try' }] },
    {
      id: 'what-comes-across',
      title: 'What Comes Across, and What Doesn’t',
      blocks: [
        {
          kind: 'table',
          head: ['In the Visio file', 'In livediagram'],
          rows: [
            [
              'Common shapes',
              'The matching shape: steps, decisions, databases, documents and more',
            ],
            ['Text', 'Kept, with its size, colour, bold, italic and alignment'],
            ['Connectors', 'Stay attached, with their bends, arrowheads and labels'],
            ['Pages', 'The first fills the tab you are on; each of the others gets a new tab'],
            ['Pictures', 'Come across. A format that can’t be read leaves a placeholder'],
            ['Specialist shapes', 'A text box with the words kept, ready to swap for an icon'],
            ['Layers, shape data, links, comments', 'Not carried over'],
            ['Gradients and shadows', 'Not carried over'],
          ],
        },
        {
          kind: 'p',
          text: 'The last three rows are the ones to plan for. Cloud icons and other specialist shapes are the most common thing to tidy, because their words arrive but their picture may not. And if a comment thread holds a decision, copy that decision into the diagram before you export. It should have been there anyway.',
        },
      ],
    },
    {
      id: 'tidy-up',
      title: 'Ten Minutes of Tidying',
      blocks: [
        {
          kind: 'p',
          text: `An imported diagram should look like your diagram. These make it a better one. Swap any text boxes that used to be icons for real ones from the palette. Run a check for things such as arrows that lead nowhere ([Diagram Check](${CHECK})). Then put it in your team’s shared library, so it belongs to the team rather than to whoever did the moving ([Teams](${TEAMS})).`,
        },
        {
          kind: 'p',
          text: 'Last, close the loop. Rename the old document “Moved” and paste the new link at the top. The worst result of any move is two diagrams of the same system that disagree, and nobody sure which is right.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Can I export to Visio on Lucidchart’s free plan?',
      answer: `Not according to [Lucid’s help](${LUCID_EXPORT}), which lists the Visio export under its Individual, Team and Enterprise accounts. On the free plan you can still export a picture or a PDF and redraw from that. With only a few documents to move, a colleague with a paid account may be able to export them for you.`,
    },
    {
      question: 'Do I need Microsoft Visio?',
      answer:
        'No. VSDX is just the format the two tools share. Nothing is opened in Visio at any point, and you don’t need a Microsoft account.',
    },
    {
      question: 'Will changes in Lucidchart follow me across?',
      answer:
        'No. An import is a copy made on the day. Import when you are ready to switch, not weeks before, and stop editing the original once you have.',
    },
    {
      question: 'Can I get my diagrams out of livediagram again?',
      answer: `Yes. Export a tab as PNG, SVG, PDF, Mermaid, Markdown, Excalidraw or a JSON file you can import back ([Export](${EXPORT})). There is no Visio export, so keep your VSDX files if someone else will need one.`,
    },
  ],
  try: {
    title: 'Import Your First Diagram',
    body: 'Open a blank diagram, choose Import from the tab’s menu and pick your VSDX file.',
    action: 'Start a Diagram',
    href: NEW_DIAGRAM,
    app: 'livediagram',
    name: 'Blank diagram',
    hint: 'No sign-up needed to start.',
  },
  related: ['open-visio-file', 'mermaid-diagram-editor', 'claude-architecture-diagram'],
};
