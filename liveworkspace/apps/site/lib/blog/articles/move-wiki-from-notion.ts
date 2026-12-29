import type { BlogArticle } from '../types';

// Checked against main: liveknowledge's Notion import (help: knowledgebase/import-from-notion: Markdown & CSV
// export with subpages, kept zipped; Import, A Whole Knowledgebase, Notion; what comes across; limits; imported pages
// Never Verified, owned by nobody), owners and verifying, Page Health and the Review Period. There is no live sync
// with Notion, so none is claimed.

const NOTION = 'https://www.liveknowledge.app/help/knowledgebase/import-from-notion/';
const MARKDOWN = 'https://www.liveknowledge.app/help/knowledgebase/import-a-markdown-folder/';
const OWNERS = 'https://www.liveknowledge.app/help/knowledgebase/owners-and-verifying/';
const HEALTH = 'https://www.liveknowledge.app/help/knowledgebase/page-health/';
const REVIEW = 'https://www.liveknowledge.app/help/knowledgebase/review-due-and-the-review-period/';
const TREE = 'https://www.liveknowledge.app/help/knowledgebase/the-page-tree/';
const START = 'https://www.liveknowledge.app/new?template=blank';

export const moveWiki: BlogArticle = {
  slug: 'move-wiki-from-notion',
  title: 'Moving Your Team Wiki From Notion Without Losing a Page',
  searchTerm: 'move team wiki from Notion',
  description:
    'Move a team wiki from Notion to liveknowledge: what to export, what comes across, what to leave behind, and how to give every page an owner on the way in.',
  lede: 'What to import, what to leave behind, and how to give every page an owner on the way in.',
  summary:
    'What to import, what to leave behind, and how to give every page an owner on the way in.',
  apps: ['liveknowledge'],
  topic: 'knowledge',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'liveknowledge',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'team-wiki.webp',
    alt: 'A team handbook open in liveknowledge, with its page tree, and the Page Health card showing who owns the page and whether it is verified.',
    tint: 'liveknowledge',
  },
  answer: `Export your Notion workspace as Markdown & CSV with subpages, keep the .zip as it is, and import it into liveknowledge under Import, A Whole Knowledgebase, Notion. Pages keep their nesting, links between them and their pictures. Then give every page an owner and verify it, because imported pages arrive unowned and never verified ([Import From Notion](${NOTION})).`,
  sections: [
    {
      id: 'before-you-move',
      title: 'Before You Move: Decide What Goes',
      blocks: [
        {
          kind: 'p',
          text: 'A move is the one time every page gets looked at. Use it. Most team wikis carry pages nobody has opened in a year, and copying them across only moves the clutter. Sort your top-level pages into three piles:',
        },
        {
          kind: 'list',
          items: [
            'Keep: pages people use, such as onboarding, how you ship, policies and who to ask.',
            'Merge: three pages that say the same thing in three ways. Pick the best and fold the rest into it.',
            'Leave behind: meeting notes from long ago, old drafts and project pages for work that is done. Export them once and keep the file as an archive.',
          ],
        },
        {
          kind: 'p',
          text: `Then write one owner beside each page you keep. You will set it on the way in, and it is the step that keeps the new wiki from going the way of the old one. An import takes up to 500 pages, 8 levels deep, in an archive of up to 200 MB ([Import From a Markdown Folder](${MARKDOWN})).`,
        },
      ],
    },
    {
      id: 'move-it',
      title: 'Move It in Four Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Export from Notion',
              body: `In Notion, open Settings, then Export. Choose Markdown & CSV, include subpages, and export. Notion gives you a .zip: keep it zipped ([Import From Notion](${NOTION})).`,
            },
            {
              title: 'Start a knowledgebase',
              body: `[Start a knowledgebase](${START}) in liveknowledge, or open the one you have. Your pages live in one tree down the sidebar ([The Page Tree](${TREE})).`,
            },
            {
              title: 'Import the .zip',
              body: `Press the knowledgebase’s name at the top of the sidebar and choose Import. Under A Whole Knowledgebase, choose Notion, then drop the .zip or press Choose a .zip ([Import From Notion](${NOTION})).`,
            },
            {
              title: 'Review and import',
              body: `Check what was found and choose where it lands. The button counts the pages, such as Import 320 Pages. Press it, and the tree fills in ([Import From a Markdown Folder](${MARKDOWN})).`,
            },
          ],
        },
      ],
    },
    {
      id: 'what-comes-across',
      title: 'What Comes Across',
      blocks: [
        {
          kind: 'table',
          head: ['In Notion', 'In liveknowledge'],
          rows: [
            ['Pages and their nesting', 'Pages and subpages, without Notion’s long ids'],
            ['Links between pages', 'Page links'],
            ['A database', 'A table on its page'],
            ['A callout', 'A quote'],
            ['A toggle', 'A heading with its content under it'],
            ['Pictures', 'Pictures in the writing'],
            ['Other attachments', 'Named at the foot of the page under Attachments'],
          ],
        },
        {
          kind: 'p',
          text: `Two things to check after: a link to a page you did not export stays an ordinary link, and a toggle Notion exported as a plain list item stays a list item ([Import From Notion](${NOTION})).`,
        },
      ],
    },
    { id: 'start-the-knowledgebase', title: 'Start Your Knowledgebase', blocks: [{ kind: 'try' }] },
    {
      id: 'give-every-page-an-owner',
      title: 'Give Every Page an Owner',
      blocks: [
        {
          kind: 'p',
          text: `Imported pages arrive Never Verified and owned by nobody. That is honest: nobody has checked them yet. Work down your list from before the move ([Owners and Verifying](${OWNERS})):`,
        },
        {
          kind: 'steps',
          steps: [
            {
              title: 'Set the owner',
              body: `Open a page’s Page Health card, then Page Details, and pick its Owner: the person answerable for it being right ([Page Health](${HEALTH})).`,
            },
            {
              title: 'Read it, then verify it',
              body: `The owner reads the page, fixes what is wrong and presses Verify. The page now says it was checked, and by whom ([Owners and Verifying](${OWNERS})).`,
            },
            {
              title: 'Choose how often pages are checked',
              body: `Pick the knowledgebase’s Review Period: every 30, 90 or 180 days, or every year. When a page comes due, its owner gets an email to check it again ([Review Due and the Review Period](${REVIEW})).`,
            },
          ],
        },
        {
          kind: 'p',
          text: 'Owners do not have to do it all on day one. Start with the pages people open in their first week, and let the review dates bring the rest round.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Does it keep my page hierarchy?',
      answer: `Yes. Pages and their nesting come across as pages and subpages, up to 8 levels deep ([Import From Notion](${NOTION})).`,
    },
    {
      question: 'Does it stay in sync with Notion?',
      answer:
        'No. The import is a one-time move from an export. Once you have moved, write in liveknowledge and retire the Notion pages, so there is one place to look.',
    },
    {
      question: 'Who can import?',
      answer: `Anyone who can write the knowledgebase, an Editor or a Participant ([Import From Notion](${NOTION})).`,
    },
    {
      question: 'Can I move from somewhere other than Notion?',
      answer: `Yes. The same Import takes a folder of Markdown files, or a Confluence space’s HTML export ([Import From a Markdown Folder](${MARKDOWN}), [Import From Confluence](https://www.liveknowledge.app/help/knowledgebase/import-from-confluence/)).`,
    },
  ],
  try: {
    title: 'Start Your Knowledgebase',
    body: 'A page tree, owners and review dates from the first page. Then import your Notion export into it.',
    action: 'Start a Knowledgebase',
    href: START,
    app: 'liveknowledge',
    name: 'Team Knowledgebase',
    hint: 'One tree of pages, each with an owner and a review date.',
  },
  related: [
    'connect-claude-to-project-board',
    'virtual-office-remote-teams',
    'sprint-retrospective',
  ],
};
