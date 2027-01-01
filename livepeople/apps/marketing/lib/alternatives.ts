import type { Alternative, Comparisons } from '@liveworkspace/comparisons';
import { SITE_URL } from '@livepeople/ui/site';
import { FREE_FAQ, MOVE_FAQ, PERSON_FAQ, PRIVATE_SECTION, row, US } from './alternatives-facts';

// livepeople's comparisons (packages/comparisons/README.md "livepeople"): where people keep these notes today, and the
// tools made for one to ones. What is said of each is what it is widely known for, with no price, plan or number. The
// hub, the pages and the sitemap all read this list. Change the date with any change to it.
const UPDATED = new Date('2027-01-01');

const LIST: Alternative[] = [
  {
    slug: 'google-sheets',
    name: 'Google Sheets',
    highlights: ['One file a person', 'Reminders that return', 'Reviews from records'],
    title: 'Google Sheets alternative for one to one notes · livepeople',
    description:
      'Tracking one to ones in a Google Sheet? livepeople gives each person a private file with a timeline, reminders, actions and optional reviews.',
    h1: 'A private file for each person, in place of the one to one spreadsheet',
    lede: 'A sheet with a row for each catchup is where many people start, and for a small team it can be enough. livepeople is for when the rows stop telling you anything: every person has a file, and the last conversation is in view when the next one starts.',
    rows: [
      row('Price', US.price, 'Free with a Google account, and part of paid Google Workspace plans'),
      row('Open source', US.open, 'No, proprietary'),
      row('How notes are kept', US.timeline, 'Rows and columns you design yourself'),
      row('In the conversation', US.catchup, 'Whatever you put in the row'),
      row('Actions', US.actions, 'A column you keep up to date, with filters and formulas'),
      row('Reviews', US.reviews, 'Nothing built for them; you can build a tab of your own'),
      row('Who can see it', US.privacy, 'You, and anyone you share the whole spreadsheet with'),
      row('AI and agents', US.ai, 'Google’s own AI on some plans, and an API'),
    ],
    themBest: [
      'You want your own columns, formulas and charts. livepeople has none of those.',
      'Your team already keeps everything in Google Drive and wants one place for it.',
      'You need several people typing into one shared table at once.',
      'You want to be able to print, sort or total everything in a familiar grid.',
    ],
    usBest: [
      'The last catchup’s notes, themes and open actions stay beside the one you are writing.',
      'A reminder comes back in the next catchup until you tick it or move it on.',
      'Good and bad moments have a place of their own, dated, and a review pulls in all of them.',
      'Each person’s file is shared on its own, so showing one never shows the rest.',
      'One nudge when it has been longer than usual since you last spoke.',
    ],
    sections: [
      {
        heading: 'A row can hold a note, but not a conversation',
        paragraphs: [
          'A spreadsheet is good at things that are the same shape every time. Catchups are not. Some are three lines and some are a page, and the cell they live in was made for a number.',
          'In livepeople a catchup has its own headings, themes and actions, and how it felt is one press. Over a year those presses become a line across the top of the person’s file.',
        ],
      },
      PRIVATE_SECTION,
    ],
    faqs: [
      FREE_FAQ,
      MOVE_FAQ(
        'Google Sheets',
        'You can copy a row’s notes into a catchup and give it the date it happened.',
      ),
      {
        q: 'Can I keep a spreadsheet as well?',
        a: 'Yes. liveworkspace’s own sheets are in liveplanner, and one can be connected to a person, so it opens from their Files for anyone who can open both.',
      },
      PERSON_FAQ,
    ],
  },
  {
    slug: 'google-docs',
    name: 'Google Docs',
    highlights: ['Last time in view', 'Actions in one list', 'A year at a glance'],
    title: 'Google Docs alternative for one to one notes · livepeople',
    description:
      'Keeping one long Google Doc for each person? livepeople gives them a private timeline, with open actions, reminders and optional reviews.',
    h1: 'When the running document gets too long to be useful',
    lede: 'One document for each person, newest notes at the top, is a good habit and an easy one to start. livepeople keeps the habit and adds what a page can’t do: actions you can see across everyone, reminders that return, and a year you can take in at once.',
    rows: [
      row('Price', US.price, 'Free with a Google account, and part of paid Google Workspace plans'),
      row('Open source', US.open, 'No, proprietary'),
      row('How notes are kept', US.timeline, 'One page of free text that grows'),
      row('In the conversation', US.catchup, 'You scroll to last time’s notes on the same page'),
      row('Actions', US.actions, 'Checklists inside each document'),
      row('Reviews', US.reviews, 'You read back through the page and write one'),
      row('The other person', US.other, 'Can be given the same document, and write in it with you'),
      row('AI and agents', US.ai, 'Google’s own AI on some plans, and an API'),
    ],
    themBest: [
      'You want a shared agenda that you both write in. livepeople’s file is yours, and has no shared agenda.',
      'You want a blank page with no structure at all, and rich formatting.',
      'You want comments and suggestions on the words themselves.',
      'Your company already keeps its documents, search and retention in Google Workspace.',
    ],
    usBest: [
      'Each catchup is a record with a date, so nothing is lost by scrolling past it.',
      'Actions from every person come together in one list, for one person or everyone, with what is overdue first.',
      'Performance has its own entries in blue, apart from how a conversation felt.',
      'A review pulls in the whole period for you, so you aren’t rereading a year of pages.',
      'A summary email can go to the person with only the agreed actions and the parts you marked.',
    ],
    sections: [
      {
        heading: 'Two kinds of note, kept apart',
        paragraphs: [
          'A shared document is written for two readers, so the note you most need to make often isn’t made. A private document has the opposite trouble: what you agreed never reaches the other person.',
          'livepeople’s file is private, and any section of a catchup can be marked to share. If you set up the summary email, those sections and the agreed actions are all it can hold.',
        ],
      },
      PRIVATE_SECTION,
    ],
    faqs: [
      FREE_FAQ,
      MOVE_FAQ(
        'Google Docs',
        'You can paste each dated section into a catchup of its own, or ask an AI tool connected through MCP to do it as drafts.',
      ),
      {
        q: 'Can we both write in the same notes?',
        a: 'Not as a shared agenda. A person’s file is written by whoever keeps it and anyone they share it with as an Editor. For a page you write together, a livedocuments document can be connected to the person.',
      },
      PERSON_FAQ,
    ],
  },
  {
    slug: 'fellow',
    name: 'Fellow',
    highlights: ['About the person', 'Private notes first', 'Open source'],
    title: 'Fellow alternative for private one to one notes · livepeople',
    description:
      'Fellow is built around meetings, with shared agendas and recordings. livepeople is built around each person: a private file and a timeline of it all.',
    h1: 'An alternative to Fellow built around the person, not the meeting',
    lede: 'Fellow is a meeting tool: shared agendas, notes, recording and AI summaries for every kind of meeting a company has. livepeople does much less about meetings. It keeps one private file for each person you support, and everything you know about them in it.',
    rows: [
      row('Price', US.price, 'A free plan, and paid plans for each user'),
      row('Open source', US.open, 'No, proprietary'),
      row('Built around', US.timeline, 'Meetings, with their agendas, notes and recordings'),
      row(
        'In the conversation',
        US.catchup,
        'An agenda you both add to, with notes and action items',
      ),
      row(
        'Recording',
        'None. You write what matters, or paste notes in',
        'Records and transcribes meetings, with AI summaries',
      ),
      row(
        'Calendar',
        'None connected. A next catchup has a day and no time',
        'Works from your calendar and video calls',
      ),
      row('Reviews', US.reviews, 'Not what it is for'),
      row('The other person', US.other, 'Takes part: they see and add to the agenda'),
    ],
    themBest: [
      'You want a shared agenda that both of you prepare. livepeople has none.',
      'You want meetings recorded, transcribed and summarised for you.',
      'You want it to follow your calendar and your video calls.',
      'You run many kinds of meeting and want them all in one tool.',
    ],
    usBest: [
      'Everything about one person is on one timeline, not spread over a list of meetings.',
      'Performance, good and bad, has a place of its own beside the catchups.',
      'Optional reviews pull in every record from the period.',
      'A file is private to you from the first note, with nobody else invited to it.',
      'Open source under the MIT licence.',
    ],
    sections: [
      {
        heading: 'Notes about someone, or notes with someone',
        paragraphs: [
          'Meeting tools are at their strongest when everyone in the room is writing. A shared agenda is a good thing, and if that is what your catchups need, Fellow is made for it.',
          'livepeople is for the other half: what you noticed, what you promised, what you want to remember to say thank you for. Its meetings are one person’s record, with a date, notes and actions, and nobody else is told about them.',
        ],
      },
      PRIVATE_SECTION,
    ],
    faqs: [
      FREE_FAQ,
      MOVE_FAQ('Fellow', 'You can paste a past meeting’s notes into a catchup and date it.'),
      {
        q: 'Does livepeople record or transcribe meetings?',
        a: 'No. Nothing listens in. You write the notes, or paste them from wherever you took them, and an AI tool you connect can turn pasted notes into a draft catchup.',
      },
      PERSON_FAQ,
    ],
  },
  {
    slug: 'lattice',
    name: 'Lattice',
    highlights: ['For one person to use', 'No rollout needed', 'Open source'],
    title: 'Lattice alternative for your own team’s notes · livepeople',
    description:
      'Lattice is a people platform a company rolls out. livepeople is one you can start alone today: a private file for each person you manage or support.',
    h1: 'If you wanted Lattice for your own team and not a whole company',
    lede: 'Lattice is a platform a company buys for everyone: reviews, goals, engagement surveys and more, run by a people team. livepeople isn’t that. It is a private place for one person to keep good notes about the people they support.',
    rows: [
      row('Price', US.price, 'Paid, for each person in the company'),
      row('Open source', US.open, 'No, proprietary'),
      row(
        'Who sets it up',
        'You, with a free account',
        'A people or HR team, for the whole company',
      ),
      row('One to ones', US.catchup, 'Shared agendas and notes between a person and their lead'),
      row('Reviews', US.reviews, 'Company-wide review cycles with peer and upward feedback'),
      row(
        'Goals and surveys',
        'None. Goals for the next period are a part of a review',
        'Goals, engagement surveys and analytics',
      ),
      row('The other person', US.other, 'Has an account, and takes part'),
      row('Who can see it', US.privacy, 'Set by the company’s administrators'),
    ],
    themBest: [
      'You run reviews for a whole company, with cycles, peer feedback and calibration. livepeople has none of these.',
      'You want goals and engagement surveys next to reviews.',
      'Everyone needs an account and a part to play.',
      'You need it joined to your HR system.',
    ],
    usBest: [
      'One person can start using it in a minute, with no one else to ask.',
      'It holds the everyday notes a formal system rarely sees.',
      'A review written elsewhere is easier when the whole period is already on one screen.',
      'A file is yours, and opens to a team only when you say so.',
      'Open source under the MIT licence.',
    ],
    sections: [
      {
        heading: 'It can sit beside a company’s own system',
        paragraphs: [
          'Many companies already have a place where the official review goes. What goes in it still has to come from somewhere, and for most of us that is memory.',
          'livepeople keeps the raw material: each catchup and each good or bad moment, dated. When the form opens, choose the period and read what happened. Check first that your company is happy for you to keep notes outside its own systems.',
        ],
      },
      PRIVATE_SECTION,
    ],
    faqs: [
      FREE_FAQ,
      MOVE_FAQ('Lattice', 'You can paste past notes into catchups and date them.'),
      {
        q: 'Does livepeople replace an HR system?',
        a: 'No. It holds one person’s notes about the people they support. It has no employee records, pay, absence or approvals, and no review cycle for a company.',
      },
      PERSON_FAQ,
    ],
  },
  {
    slug: '15five',
    name: '15Five',
    highlights: ['Written by you', 'No forms to chase', 'Open source'],
    title: '15Five alternative for private catchup notes · livepeople',
    description:
      '15Five asks everyone to check in, and helps companies run reviews. livepeople asks no one: it is your own private file for each person you support.',
    h1: 'An alternative to 15Five that asks nothing of anyone else',
    lede: '15Five is built on regular check-ins that people fill in, with one to ones, reviews and surveys around them. livepeople has no form to send. You write what you heard and what you agreed, and it is there the next time you talk.',
    rows: [
      row('Price', US.price, 'Paid, for each person'),
      row('Open source', US.open, 'No, proprietary'),
      row(
        'Where notes come from',
        'You, after or during the conversation',
        'Check-ins that each person fills in, and shared one to ones',
      ),
      row(
        'In the conversation',
        US.catchup,
        'An agenda built from the check-in and talking points',
      ),
      row(
        'How it felt',
        'Your own reading of each catchup, from Rough to Great',
        'People rate their own week',
      ),
      row('Reviews', US.reviews, 'Review cycles for the company, with self and peer reviews'),
      row('The other person', US.other, 'Has an account, and answers'),
      row('Who can see it', US.privacy, 'Set by the company, person by person and by role'),
    ],
    themBest: [
      'You want to hear from people in their own words between conversations. livepeople never asks them anything.',
      'You want surveys and engagement scores across a company.',
      'You want review cycles with self and peer reviews.',
      'You want everyone to give each other recognition in one place.',
    ],
    usBest: [
      'Nothing to roll out, and nobody else to remind.',
      'Last time’s notes and open actions beside today’s.',
      'A year as one line, with performance and meetings under it.',
      'A file that is private to you until you share it.',
      'Open source under the MIT licence.',
    ],
    sections: [
      {
        heading: 'Your reading, not their score',
        paragraphs: [
          'A check-in asks someone how they are, which is worth doing. What livepeople keeps is different: how the conversation felt to you. It is a note to yourself, not a score for anyone, and it never leaves the file.',
          'Seen over a year it can still tell you something. Three tough catchups in a row are easy to miss when each one is a fortnight apart.',
        ],
      },
      PRIVATE_SECTION,
    ],
    faqs: [
      FREE_FAQ,
      MOVE_FAQ('15Five', 'You can paste past notes into catchups and date them.'),
      {
        q: 'Can people fill in a check-in before we talk?',
        a: 'Not in livepeople. If you want to ask questions first, a liveplanner form can do it, and you can connect the plan it belongs to.',
      },
      PERSON_FAQ,
    ],
  },
];

export const COMPARISONS: Comparisons = {
  app: 'livepeople',
  siteUrl: SITE_URL,
  updated: UPDATED,
  hub: {
    title: 'Compare livepeople with spreadsheets, documents and 1:1 tools',
    description:
      'How livepeople compares with Google Sheets, Google Docs, Fellow, Lattice and 15Five for keeping one to one notes, and when each is the better choice.',
    heading: 'How livepeople compares',
    lede: 'Where most of us keep these notes already, and the tools made for one to ones. Each page says where the other one is the better choice.',
  },
  alternatives: LIST,
};
