import type { BlogArticle } from '../types';

// Checked against main: the Confluence import (an HTML space export, app only), run in the app with a made-up space, its
// table of what comes across, the shared limits, and that imported pages are Never Verified and owned by nobody. Data
// Center's end of life is Atlassian's own date, linked. No claim is made about Confluence's prices.

const CONFLUENCE = 'https://www.liveknowledge.app/help/knowledgebase/import-from-confluence/';
const FOLDER = 'https://www.liveknowledge.app/help/knowledgebase/import-a-markdown-folder/';
const VERIFYING = 'https://www.liveknowledge.app/help/knowledgebase/owners-and-verifying/';
const HEALTH = 'https://www.liveknowledge.app/help/knowledgebase/page-health/';
const TREE = 'https://www.liveknowledge.app/help/knowledgebase/the-page-tree/';
const END_OF_LIFE = 'https://www.atlassian.com/licensing/data-center-end-of-life';
const NEW_KNOWLEDGEBASE = 'https://www.liveknowledge.app/new?template=blank';

export const moveFromConfluence: BlogArticle = {
  slug: 'move-from-confluence',
  title: 'Moving From Confluence: What Comes Across and What Doesn’t',
  searchTerm: 'confluence migration',
  description:
    'Export a Confluence space as HTML and import it with its page tree, links, code and pictures. See exactly what changes, what is lost and how to plan it.',
  lede: 'The page tree, links, code and pictures come with you. Here is what doesn’t, before you find out the hard way.',
  summary: 'What survives the move, what doesn’t, and how to bring a space across in an afternoon.',
  apps: ['liveknowledge'],
  topic: 'knowledge',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'liveknowledge',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'confluence-import.webp',
    alt: 'liveknowledge’s import preview for a Confluence space: 15 pages found, shown as a tree, with one attachment named as left out.',
    tint: 'liveknowledge',
  },
  answer: `Export the space from Confluence as HTML, then import the .zip into liveknowledge. Pages keep their nesting and order, and links between pages, code blocks, info panels and pictures come across. Other attachments are named on the page but not stored, macros become their plain text, and page history and permissions stay behind ([Import From Confluence](${CONFLUENCE})).`,
  sections: [
    {
      id: 'what-comes-across',
      title: 'What Comes Across',
      blocks: [
        {
          kind: 'p',
          text: 'Most migrations disappoint because nobody says what will be lost until it has been. So here is the full list, good and bad.',
        },
        {
          kind: 'table',
          head: ['In Confluence', 'After the Move'],
          rows: [
            ['Pages and their nesting', 'Pages and subpages, in the same order'],
            ['Links between pages', 'Page links that still work'],
            ['Info, note and warning panels', 'Quotes that open with a bold word, such as Note'],
            ['Code blocks', 'Code blocks'],
            ['Pictures', 'Pictures, in place'],
            ['Mentions', 'The person’s name, as words'],
            ['PDFs, spreadsheets and other files', 'Named at the foot of the page, not stored'],
            ['Any other macro', 'Its text, without what made it work'],
          ],
        },
        {
          kind: 'p',
          text: `That last row is the one to check. A page that is mostly a Jira list, a chart or a table of contents will arrive looking thin, because what made it useful was the macro and not the writing ([Import From Confluence](${CONFLUENCE})).`,
        },
        {
          kind: 'p',
          text: 'The export is a copy of the pages as they are today. It doesn’t carry earlier versions, or who was allowed to see what. If you need the history for an audit, keep an archive of Confluence as well as moving.',
        },
      ],
    },
    {
      id: 'decide-what-moves',
      title: 'Decide What Deserves to Move',
      blocks: [
        {
          kind: 'p',
          text: 'A wiki that has been running for six years holds perhaps one page in five that anybody would miss. Moving the rest is how a new wiki starts its life already distrusted. Sort the space into three piles:',
        },
        {
          kind: 'list',
          items: [
            'Move: people opened it this quarter, or would be in trouble without it. Policies, runbooks, how to get set up.',
            'Archive: it matters as a record, but nobody works from it. Old decisions and finished projects. Keep the export.',
            'Leave: meeting notes from 2022, drafts, and the four pages called “Test”.',
          ],
        },
        {
          kind: 'p',
          text: 'Don’t do this alone or by committee. Give each part of the tree to one person who knows it and an hour to sort it. When in doubt, archive.',
        },
      ],
    },
    {
      id: 'move-a-space',
      title: 'Move a Space in Four Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Export it as HTML',
              body: 'In Confluence, open Space Settings, then Export Space, and choose HTML. You may need a space admin for this. Keep the .zip zipped.',
            },
            {
              title: 'Open the import',
              body: 'In liveknowledge, press the Knowledgebase’s name at the top of the sidebar and choose Import. Under A Whole Knowledgebase, choose Confluence and drop in the .zip.',
            },
            {
              title: 'Read the review',
              body: 'It shows how many pages it found, the start of the tree, and what it will leave out or change. The file is read on your device, and nothing is imported yet.',
            },
            {
              title: 'Choose where it lands',
              body: 'Pick A New Knowledgebase for a first try, so you can delete it and go again if you change your mind. An import can’t be undone in one step.',
            },
          ],
        },
        {
          kind: 'p',
          text: `A Knowledgebase holds up to 500 pages, and an import file up to 200 MB. If your space is bigger, that is another reason to sort first, or to split it into one Knowledgebase per team ([Limits](${FOLDER})).`,
        },
      ],
    },
    { id: 'start-one', title: 'Start an Empty Knowledgebase', blocks: [{ kind: 'try' }] },
    {
      id: 'make-it-trusted',
      title: 'Make the New Home One People Trust',
      blocks: [
        {
          kind: 'p',
          text: `Every imported page arrives as Never Verified, with no owner. That is deliberate. It has moved, but nobody has said it is still right. Give the twenty most used pages an owner each, and ask them to read their page and press Verify. From then on it shows who vouched for it and when it is due another look ([Owners and Verifying a Page](${VERIFYING})).`,
        },
        {
          kind: 'p',
          text: `Page Health shows what each page is still missing, so you can work down the list instead of guessing ([Page Health](${HEALTH})). Tidy the tree while it is small, too: drag pages to where a new starter would look for them, not to where your old departments were ([The Page Tree](${TREE})).`,
        },
        {
          kind: 'p',
          text: 'Then close the old door. Set the Confluence space to read-only on a date you have told people about, with a note at the top saying where everything went. Two live wikis are worse than either one.',
        },
      ],
    },
    {
      id: 'how-long',
      title: 'How Long You Have, and How Long It Takes',
      blocks: [
        {
          kind: 'p',
          text: `If you run Confluence on your own servers there is a deadline: Atlassian says its Data Center products reach end of life on 28 March 2029 ([Atlassian](${END_OF_LIFE})). On Confluence Cloud there isn’t one, so move when it suits you.`,
        },
        {
          kind: 'p',
          text: 'The import is the quick part. For a team of twenty, plan a week for sorting, an afternoon for moving, and a fortnight for owners to verify the pages that matter.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Can I import several Confluence spaces?',
      answer:
        'Yes, one export at a time. Give each its own Knowledgebase, or bring one in under a page of a Knowledgebase you already have, as long as the total stays within 500 pages.',
    },
    {
      question: 'What happens to our attachments?',
      answer:
        'Pictures come across. Other files, such as PDFs and spreadsheets, are listed by name at the foot of their page but not stored, so keep them in your file storage and link to them.',
    },
    {
      question: 'Can I import just one page?',
      answer:
        'Yes. Confluence’s space export has a custom option that lets you pick the pages. Choose one, export it as HTML, and import it under a page of the Knowledgebase you already have.',
    },
    {
      question: 'Do I need an account to try it?',
      answer:
        'No. A new Knowledgebase opens without signing in and is kept in your browser, so you can test the import on a real space first. A free account saves it and lets you share it with a team.',
    },
  ],
  try: {
    title: 'Start an Empty Knowledgebase',
    body: 'Bring your export and see what arrives. No sign-up needed to start.',
    action: 'Start a Knowledgebase',
    href: NEW_KNOWLEDGEBASE,
    app: 'liveknowledge',
    name: 'Blank Knowledgebase',
    hint: 'Press its name in the sidebar, then Import, then Confluence.',
  },
  related: ['ai-knowledge-base', 'move-wiki-from-notion', 'leave-jira'],
};
