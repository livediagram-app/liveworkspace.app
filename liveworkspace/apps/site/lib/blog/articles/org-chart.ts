import type { BlogArticle } from '../types';

// Checked against main: the Org Chart template (cards, solid and dashed lines, open roles, a key) and the Org Chart
// element (docs in palette/org-charts: Tab, Enter, Edit Outline, Tidy Map). No import from an HR system is claimed.

const TEMPLATE = 'https://www.livediagram.app/new?template=orgchart';
const ELEMENT = 'https://www.livediagram.app/help/palette/org-charts/';
const MIND_MAPS = 'https://www.livediagram.app/help/palette/mind-maps/';
const SHARING = '/help/collaboration/sharing/';
const EXPORT = '/help/tabs/export-tabs/';
const LIVE_IMAGE = '/help/collaboration/sharing/live-image/';

export const orgChart: BlogArticle = {
  slug: 'org-chart',
  title: 'How to Make an Org Chart',
  searchTerm: 'org chart template',
  description:
    'Make an org chart people can read: who to put on it, how to show open roles and dotted lines, and how to keep it current. With a free org chart template.',
  lede: 'A good org chart answers “who do I ask?” in five seconds. Most answer “who is in charge?”',
  summary: 'Who reports to whom, what each team does, and which roles are open.',
  apps: ['livediagram'],
  topic: 'knowledge',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livediagram',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'org-chart.webp',
    alt: 'An org chart of a leadership team, with a card for each person, solid reporting lines, a dashed dotted-line report and an open role being hired.',
    tint: 'livediagram',
  },
  answer: `Put the most senior person at the top, their direct reports in a row below, and one card per person with a name and a role. Use a solid line for who reports to whom, and a dashed one for anything looser. Show open roles as cards too. Past about 25 people, draw the leadership team and give each department its own chart rather than shrinking everyone to fit.`,
  sections: [
    {
      id: 'who-is-it-for',
      title: 'Decide Who It Is For',
      blocks: [
        {
          kind: 'p',
          text: 'The same company can need three different charts. Try to serve everyone with one and you get a poster that prints on A1 and helps nobody.',
        },
        {
          kind: 'table',
          head: ['Who is reading', 'What they need', 'What to leave out'],
          rows: [
            ['A new starter', 'Who does what, and who to ask', 'Grades and job levels'],
            ['Someone planning hiring', 'Team sizes and open roles', 'Everyone’s photos'],
            [
              'A client or partner',
              'The five people they will deal with',
              'Almost everything else',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'If you only have time for one, make it for the new starter. Everyone else can already find people. They have forgotten how hard it was.',
        },
      ],
    },
    {
      id: 'what-goes-on-a-card',
      title: 'What Goes on Each Card',
      blocks: [
        {
          kind: 'list',
          items: [
            'The name they go by, not the one on their passport.',
            'A role in words an outsider understands. “Runs payroll” beats “People Operations Partner II”.',
            'The team they lead and roughly how big it is, for anyone with one.',
            'Nothing private. No salaries, no contract types, and no “on leave”.',
          ],
        },
        {
          kind: 'p',
          text: 'Then the lines. Solid means “sets my goals and does my review”. Dashed means “I also work closely with”. Use dashes sparingly: if half your chart is dotted lines, the chart is telling you something about the company, and it isn’t a drawing problem.',
        },
      ],
    },
    { id: 'template', title: 'Start From a Finished Chart', blocks: [{ kind: 'try' }] },
    {
      id: 'build-it',
      title: 'Build It in Fifteen Minutes',
      blocks: [
        {
          kind: 'p',
          text: `You can edit the template’s cards, which suits a small leadership team you want to look its best. For anything that will grow, use the Org Chart element, which lays itself out as you type ([Org charts](${ELEMENT})).`,
        },
        {
          kind: 'steps',
          steps: [
            {
              title: 'Place an Org Chart',
              minutes: 1,
              body: 'It drops a manager with three reports. Double-click the top one and type a name.',
            },
            {
              title: 'Type your way down',
              minutes: 8,
              body: 'Tab adds someone who reports to the person selected. Enter adds a colleague beside them. The chart makes room for each one.',
            },
            {
              title: 'Add the roles',
              minutes: 3,
              body: 'Select a person and click the line under their name. The initials on their card come from the name.',
            },
            {
              title: 'Move whole teams at once',
              minutes: 3,
              body: 'Drag a manager and everyone below comes along. If it gets untidy, Tidy Map straightens it.',
            },
          ],
        },
        {
          kind: 'p',
          text: `Got the names in a list already? Open Edit Outline and work on the chart as indented text, one person a line, with each report indented under their manager ([Mind maps](${MIND_MAPS})).`,
        },
      ],
    },
    {
      id: 'keep-it-current',
      title: 'Keep It Right After the Next Joiner',
      blocks: [
        {
          kind: 'p',
          text: 'An org chart is wrong the first time somebody leaves. The cure is boring and it works: give it an owner, and add “update the org chart” to the checklist you already use for joiners and leavers.',
        },
        {
          kind: 'p',
          text: `Then stop sending copies. A chart in a slide deck is frozen on the day it was pasted, and it will be found by someone in two years. Share one link people can view ([Sharing](${SHARING})), or put a live image of it on your intranet page, which shows the chart as it is now ([Live image](${LIVE_IMAGE})). Keep the PDF for when somebody really does want paper ([Export](${EXPORT})).`,
        },
        {
          kind: 'p',
          text: 'One last thing, if you are drawing a change that hasn’t been announced. Make it in a separate diagram, share it with named people only, and check who can see it twice. People should hear about their new manager from a person.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How do I show someone with two managers?',
      answer:
        'Pick the one who does their review for the solid line, and draw a dashed line to the other. If you can’t pick, neither can they, and that is worth sorting out before the chart.',
    },
    {
      question: 'How do I show open roles?',
      answer:
        'Give each one a card where the person will sit, named “Open role” with the job title underneath. The template has one. It shows the shape you are building towards, and people often know someone.',
    },
    {
      question: 'Should an org chart have photos?',
      answer:
        'They help a new starter in a company of up to about fifty. Beyond that they are a lot of work to keep current. Ask people first, and make it easy to say no.',
    },
    {
      question: 'Is an org chart the same as knowing who decides?',
      answer:
        'No. It shows who reports to whom. For who decides on a piece of work, use a RACI matrix, which often names someone well below the top of the chart.',
    },
  ],
  try: {
    title: 'Open the Org Chart',
    body: 'A leadership team with reporting lines, a dotted line and an open role. Write your own people over it.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'livediagram',
    name: 'Org Chart',
    hint: 'No sign-up needed to start.',
  },
  related: ['raci-matrix', '30-60-90-day-plan', 'virtual-all-hands'],
};
