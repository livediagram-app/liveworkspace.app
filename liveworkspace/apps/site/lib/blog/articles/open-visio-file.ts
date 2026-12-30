import type { BlogArticle } from '../types';

// Checked against main: the Visio import (docs in tabs/import-tabs, "Importing from Visio or Lucidchart"). Visio for
// the web's rules are Microsoft's own FAQ: a file can be viewed without a Visio plan, editing needs one, and most
// Microsoft 365 business plans now include it. We export no Visio file, so the guide says who should stay with Visio.

const IMPORT = '/help/tabs/import-tabs/';
const MANY = 'https://www.livediagram.app/help/explorer/drawio-import/';
const EXPORT = '/help/tabs/export-tabs/';
const PASSES = '/help/collaboration/sharing/';
const LIVE = '/help/collaboration/live-presence/';
const MS_FAQ = 'https://support.microsoft.com/en-us/visio/visio-for-the-web-faq';
const NEW_DIAGRAM = 'https://www.livediagram.app/new?template=blank';

export const openVisioFile: BlogArticle = {
  slug: 'open-visio-file',
  title: 'How to Open and Edit a Visio File Without Visio',
  searchTerm: 'open vsdx file online',
  description:
    'Someone sent you a .vsdx and you don’t have Visio. Three ways to open it, which one lets you edit it, and what to check once it is open in your browser.',
  lede: 'Someone sent you a .vsdx. Here is how to read it, change it and send something back.',
  summary: 'Three ways to open a .vsdx, and which to use when you need to change it.',
  apps: ['livediagram'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livediagram',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'visio-import.webp',
    alt: 'The Import dialog in livediagram with Visio chosen, saying it reads .vsdx drawings and giving a place to drop the file.',
    tint: 'livediagram',
  },
  answer: `To read a .vsdx, put it in OneDrive and open it with Visio for the web, which [Microsoft says](${MS_FAQ}) can be viewed without a Visio licence. To change it without one, import it into livediagram: open a blank diagram, choose Import, then Visio, and pick the file. Its shapes, text and connectors come in as things you can edit ([Import](${IMPORT})).`,
  sections: [
    {
      id: 'which-way',
      title: 'Which Way Suits You?',
      blocks: [
        {
          kind: 'p',
          text: 'It depends on what happens after you open it. Reading, editing and sending back are three different jobs.',
        },
        {
          kind: 'table',
          head: ['You need to', 'Use', 'Good to know'],
          rows: [
            [
              'Only read it',
              'Visio for the web, or ask for a PDF',
              'The PDF is often the quickest answer of all',
            ],
            [
              'Change it and keep it',
              'livediagram’s Visio import',
              'You get real shapes. The original file is untouched',
            ],
            [
              'Change it and return a .vsdx',
              'Visio itself',
              'Check your Microsoft 365 plan first: many business plans include Visio for the web',
            ],
          ],
        },
        {
          kind: 'p',
          text: `That last row is worth a minute of your time. Plenty of people hunt for a workaround when their work account already covers it ([Microsoft’s FAQ](${MS_FAQ})). Try opening the file from OneDrive and see whether an edit button appears.`,
        },
      ],
    },
    {
      id: 'open-and-edit',
      title: 'Open and Edit It in Your Browser',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Check the ending of the file’s name',
              body: 'You want .vsdx, which Visio has saved since 2013. An older .vsd or .vdx is turned away: ask the sender to open it in Visio and save it as .vsdx.',
            },
            {
              title: 'Import it',
              body: `Open a blank diagram, then choose Import from the tab’s menu and pick Visio. Drop the file in. It can be up to 50 MB ([Import](${IMPORT})).`,
            },
            {
              title: 'Look for more tabs',
              body: 'A Visio file can hold several pages. The first fills the tab you are on and each other page gets its own, so check along the row of tabs before you decide something is missing.',
            },
            {
              title: 'Make your changes',
              body: 'Double-click a shape to change its words. Drag it, and its connectors follow. One undo takes the whole import back if you picked the wrong file.',
            },
          ],
        },
      ],
    },
    { id: 'start', title: 'Open Yours Now', blocks: [{ kind: 'try' }] },
    {
      id: 'what-to-check',
      title: 'What to Check Once It Is Open',
      blocks: [
        {
          kind: 'p',
          text: `Most flowcharts, org charts and process maps come through looking like themselves. Position, size, colour, line style, text and arrowheads are all kept ([Import](${IMPORT})). Four things deserve a look:`,
        },
        {
          kind: 'list',
          items: [
            'Specialist shapes. Network kit and other unusual stencils arrive as a text box with their words, or their name if they had none.',
            'Hidden information. Visio can store data behind a shape, such as an asset number. That doesn’t come across, so ask whether there is any.',
            'Layers. If the original used them to show “now” and “later”, everything arrives together.',
            'Links and comments. Neither is brought over. Ask the sender for any that matter.',
          ],
        },
        {
          kind: 'p',
          text: 'If the diagram decides something important, such as where to cut a cable or which valve to close, compare it with the original before you act on it. That is good advice for any converted file, from any tool.',
        },
      ],
    },
    {
      id: 'send-it-back',
      title: 'Send Something Back',
      blocks: [
        {
          kind: 'p',
          text: `livediagram doesn’t save Visio files, so agree what the other person needs. For a sign-off, a PDF is usually enough. For a slide, use PNG or SVG ([Export](${EXPORT})). If you are both still changing it, share a link instead: they open it in a browser, and you work on it together rather than sending version 7 to someone holding version 5 ([Live presence](${LIVE})).`,
        },
        {
          kind: 'p',
          text: `You choose what the link allows, from looking only to full editing ([Sharing](${PASSES})). For most reviews, viewing is the right place to start.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Is it free?',
      answer:
        'Yes, you can import and edit a Visio file on the free plan, and you don’t need to sign up to try it. Paid plans raise a few limits.',
    },
    {
      question: 'Is my file uploaded somewhere?',
      answer:
        'Without signing in, the diagram you make is kept in your own browser. Once you sign in and save it online, it is stored with your account so you can open it elsewhere and share it.',
    },
    {
      question: 'Can I open a whole folder of Visio files?',
      answer: `Yes. The Explorer’s import takes many at once and makes each file its own diagram ([Import many files](${MANY})).`,
    },
    {
      question: 'What about .vssx or .vstx files?',
      answer:
        'Those are Visio’s stencils and templates rather than drawings. Ask for the drawing itself, saved as .vsdx.',
    },
  ],
  try: {
    title: 'Import a .vsdx File',
    body: 'Open a blank diagram, choose Import from the tab’s menu, then Visio.',
    action: 'Start a Diagram',
    href: NEW_DIAGRAM,
    app: 'livediagram',
    name: 'Blank diagram',
    hint: 'No sign-up, and nothing to install.',
  },
  related: ['move-from-lucidchart', 'process-map', 'mermaid-diagram-editor'],
};
