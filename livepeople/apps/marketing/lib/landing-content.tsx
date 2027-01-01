import type { FeatureProps } from '@liveworkspace/marketing-site/components/Section';
import * as Hand from '@/components/feature-art/in-hand';
import * as Time from '@/components/feature-art/over-time';
import * as Plans from '@/components/feature-art/plans';
import * as Records from '@/components/feature-art/records';
import type { SceneKey } from '@/components/scene/FeatureScene';
import { REVIEWS_PLAN, SCALE_PLAN } from './plan';

// The feature categories: the landing page's beats and tiles, /features, and a page each at /features/<id>. Every
// sentence is something a spec under livepeople/docs/specs says is so.

export type LandingSection = {
  id: string;
  label: string;
  /** The headline on the landing page, and the category page's h1. */
  title: string;
  description: string;
  /** 50 to 160 characters, so a search result shows it whole. */
  metaDescription: string;
  cta: string;
  scene: SceneKey;
  /** Told as a beat on the landing page; the others are tiles there. */
  beat?: true;
  /** The cards a beat links to, by title. */
  highlights: string[];
  items: FeatureProps[];
};

export const LANDING_SECTIONS: LandingSection[] = [
  {
    id: 'timeline',
    label: 'Timeline',
    scene: 'timeline',
    beat: true,
    cta: 'Explore the Timeline',
    title: 'Everything about someone, in the order it happened',
    description:
      'Each person has a file, and each file has one timeline: catchups, performance, meetings, comments and journeys, newest first. It opens with your next catchup and what to bring to it, so you never start cold.',
    metaDescription:
      'One private timeline for each person: catchups, performance, meetings and comments, newest first, opening with what to bring to your next catchup.',
    highlights: ['Four kinds of record', 'What to bring', 'Add someone by name'],
    items: [
      {
        art: <Records.KindsArt />,
        title: 'Four kinds of record',
        description:
          'A catchup, a performance entry, a meeting or a comment. Each has a date and its own colour, so a busy month still reads at a glance.',
      },
      {
        art: <Records.ReminderArt />,
        title: 'What to bring',
        description:
          'Reminders wait on the person and come up in the next catchup. Tick one when you have said it, or move it to the catchup after.',
      },
      {
        art: <Records.AddPersonArt />,
        title: 'Add someone by name',
        description:
          'Type any name, or pick someone from a team you are in. Picking copies their name, and their email where the team shows it. It links to nothing and tells no one.',
      },
      {
        art: <Records.StyleArt />,
        title: 'A look for each person',
        description:
          'Eight colours and four backdrops, so you know whose file you are in before you read a word. Add a photo, or keep their initials in that colour.',
      },
      {
        art: <Hand.MarkedArt />,
        title: 'Who wrote it',
        description:
          'In a file you share, every record shows who added it. If an assistant did, it shows that too.',
      },
    ],
  },
  {
    id: 'catchups',
    label: 'Catchups',
    scene: 'catchups',
    beat: true,
    cta: 'Explore Catchups',
    title: 'Walk in knowing what you said last time',
    description:
      'Start a catchup and the last one is beside it: the notes, the themes, the actions still open. Say how it felt, write what matters under headings of your own, and agree who does what by when.',
    metaDescription:
      'Write up a one to one with last time’s notes beside it: how it felt, notes in sections, themes, and actions with a name and a date.',
    highlights: [
      'Last time, beside today',
      'How it felt',
      'Actions with a name and a date',
      'A rhythm for each person',
    ],
    items: [
      {
        art: <Records.LastTimeArt />,
        title: 'Last time, beside today',
        description:
          'The last catchup’s notes, themes and open actions stay in view while you write the new one.',
      },
      {
        art: <Records.PickerArt />,
        title: 'How it felt',
        description:
          'Rough, Tough, Okay, Good or Great. One press, or leave it unset. Over a year, it becomes the line across the top of their file.',
      },
      {
        art: <Records.ActionsArt />,
        title: 'Actions with a name and a date',
        description:
          'What you agreed, who does it and when. For each person you choose where they go: an Inbox, a plan board or only the file.',
      },
      {
        art: <Records.RhythmArt />,
        title: 'A rhythm for each person',
        description:
          'Weekly, fortnightly, monthly or none. When it has been longer than usual, you get one nudge, and only you do. Turn it off for anyone.',
      },
      {
        art: <Records.DraftArt />,
        title: 'Drafts that wait for you',
        description:
          'Save a catchup half written and come back. A draft counts towards nothing until you finish it: not the line, not a review, not an email.',
      },
    ],
  },
  {
    id: 'performance',
    label: 'Performance',
    scene: 'performance',
    beat: true,
    cta: 'Explore Performance',
    title: 'Write it down the day it happens',
    description:
      'The launch that went well and the deadline that slipped, each with its date and what happened. By the time a review comes round, you have the year and not just the last month of it.',
    metaDescription:
      'Note good and bad moments the day they happen, each dated and in its own colour, so a review is written from the whole period and not from memory.',
    highlights: ['Good and bad', 'Saved from a catchup', 'Always blue'],
    items: [
      {
        art: <Records.VerdictsArt />,
        title: 'Good and bad',
        description:
          'Each entry is one or the other, with a title, a date, notes and themes. Both matter, and both are easy to find again.',
      },
      {
        art: <Records.FromCatchupArt />,
        title: 'Saved from a catchup',
        description:
          'Something worth keeping came up while you talked? Save it as an entry of its own. It keeps the date and names the catchup it came from.',
      },
      {
        art: <Records.BlueArt />,
        title: 'Always blue',
        description:
          'Performance is blue on every screen, so an entry about someone’s work never reads as a note about how a catchup felt.',
      },
    ],
  },
  {
    id: 'reviews',
    label: 'Reviews',
    scene: 'reviews',
    beat: true,
    cta: 'Explore Reviews',
    title: 'A review with the evidence already in it',
    description:
      'Choose a period and everything you recorded in it is there to read. Write strengths, areas to improve and goals, pin the highlights, and give a rating. If you never do reviews, they stay out of your way.',
    metaDescription:
      'Optional performance reviews that pull in every record from the period, with strengths, areas to improve, goals, highlights and a rating from 1 to 5.',
    highlights: ['Everything from the period', 'The last one beside it', 'A rating from 1 to 5'],
    items: [
      {
        art: <Time.PeriodArt />,
        title: 'Any period',
        description: `A quarter, a half year, a year or dates of your own, which covers a probation or a first ninety days.${REVIEWS_PLAN}`,
      },
      {
        art: <Time.PulledInArt />,
        title: 'Everything from the period',
        description:
          'Every record dated inside the period is pulled in as it stands now. Pin the ones that make the point.',
      },
      {
        art: <Time.LastReviewArt />,
        title: 'The last one beside it',
        description:
          'The last review you completed sits next to the one you are writing, so you can see what moved.',
      },
      {
        art: <Time.ScaleArt />,
        title: 'A rating from 1 to 5',
        description: `Well Below, Below, On Track, Strong and Outstanding, or a scale of 2 to 10 steps with labels of your own. A finished review keeps the scale it was rated on.${SCALE_PLAN}`,
      },
    ],
  },
  {
    id: 'year',
    label: 'Year',
    scene: 'year',
    beat: true,
    cta: 'Explore the Year',
    title: 'See how someone’s year has gone',
    description:
      'One line through every catchup, from January to now, with performance, meetings and comments beneath it. A dip you half noticed at the time is plain to see, and so is the way back up.',
    metaDescription:
      'A person’s year on one screen: how each catchup felt as a line, with performance, meetings and comments laid out beneath it.',
    highlights: ['The mood line', 'What else was going on', 'What keeps coming up'],
    items: [
      {
        art: <Time.LineArt />,
        title: 'The mood line',
        description:
          'Every finished catchup with a feeling is a point on it. The faces differ in shape as well as colour, so it reads without either alone.',
      },
      {
        art: <Time.LanesArt />,
        title: 'What else was going on',
        description:
          'Performance, meetings and comments run beneath the line on the same dates, so a dip has its context.',
      },
      {
        art: <Time.ThemesArt />,
        title: 'What keeps coming up',
        description:
          'Tag catchups and entries with themes in your own words, and see which ones return.',
      },
    ],
  },
  {
    id: 'journeys',
    label: 'Journeys',
    scene: 'journeys',
    beat: true,
    cta: 'Explore Journeys',
    title: 'Know where someone is heading, and the next step',
    description:
      'A journey is a plan for someone in phases and steps: a new starter’s first months, a move into management, a promotion. Start from a ready-made one, a course or an idea of your own, and tick off steps as they happen.',
    metaDescription:
      'Plans for your people in phases and steps: start from a ready-made journey, a course or your own idea, and turn any step into an action.',
    highlights: ['Ready-made journeys', 'Phases you can see', 'A step becomes an action'],
    items: [
      {
        art: <Plans.ReadyMadeArt />,
        title: 'Ready-made journeys',
        description:
          'New Starter, Team Onboarding, Preparing for Promotion and more. Add someone’s job role and the ones that suit it come first. Change anything before you start.',
      },
      {
        art: <Plans.PhasesArt />,
        title: 'Phases you can see',
        description:
          'Each phase shows how much of it is done, with what comes next marked, so a long plan never feels like one long list.',
      },
      {
        art: <Plans.StepToActionArt />,
        title: 'A step becomes an action',
        description:
          'When a step needs a name and a date, make it an action. Tick either one and both are done.',
      },
      {
        art: <Plans.CourseStepArt />,
        title: 'Courses from your knowledgebases',
        description:
          'Add a course from a liveknowledge knowledgebase in the same space as a step, one press away when they are ready for it.',
      },
    ],
  },
  {
    id: 'actions',
    label: 'Actions',
    scene: 'actions',
    cta: 'Explore Actions',
    title: 'What you both said you would do',
    description:
      'Every action in someone’s file on one tab, with who does it and when. What is overdue comes first, and the tab shows how many are open.',
    metaDescription:
      'Every action from catchups, meetings and journeys on one tab, with who and when. Send them to your Inbox or a plan board, or keep them in the file.',
    highlights: ['From anywhere in the file', 'You choose where they go', 'One list for everyone'],
    items: [
      {
        art: <Plans.FromAnywhereArt />,
        title: 'From anywhere in the file',
        description:
          'Agree one in a catchup or a meeting, make one from a journey’s step, or add one on its own.',
      },
      {
        art: <Plans.WhereTheyGoArt />,
        title: 'You choose where they go',
        description:
          'For each person, actions go to the Inbox of whoever they are for, onto a board in a liveplanner plan, or nowhere outside the file.',
      },
      {
        art: <Time.EveryoneArt />,
        title: 'One list for everyone',
        description:
          'Every action from every person you can open, in one list. Show one person or everyone, with what is overdue first.',
      },
    ],
  },
  {
    id: 'files',
    label: 'Files',
    scene: 'files',
    cta: 'Explore Files',
    title: 'The work you share, next to the notes',
    description:
      'Connect what you both work from, such as a career map, a plan or a document, and it shows live in their file.',
    metaDescription:
      'Connect diagrams, plans and documents from your other liveworkspace apps to a person. Each shows live, with the access of whoever is looking.',
    highlights: ['Files from your other apps', 'Live, not a copy', 'Start one from here'],
    items: [
      {
        art: <Time.FilesArt />,
        title: 'Files from your other apps',
        description:
          'Connect a career map from livediagram, a plan from liveplanner or a document from livedocuments. Each opens with the access of whoever is looking.',
      },
      {
        art: <Time.LiveFileArt />,
        title: 'Live, not a copy',
        description:
          'A connected file shows as it stands now. Change it in its own app and it has changed here too.',
      },
      {
        art: <Time.NewFileArt />,
        title: 'Start one from here',
        description:
          'Make a new file in another app and it is connected to them from the start, kept in the same space.',
      },
    ],
  },
  {
    id: 'sharing',
    label: 'Sharing and Privacy',
    scene: 'sharing',
    cta: 'Explore Sharing and Privacy',
    title: 'Yours alone, until you decide otherwise',
    description:
      'A file you make in your own space can be opened by you and no one else. When you do share one, livepeople says exactly how many records will be seen, and by whom, before you press the button.',
    metaDescription:
      'A person’s file is private to you. Sharing says how many records will be seen and by whom, links need sign-in, and nothing is ever public.',
    highlights: ['Private from the start', 'Told before you share', 'No public links'],
    items: [
      {
        art: <Hand.OnlyYoursArt />,
        title: 'Private from the start',
        description:
          'In your own space, only you can open a file. Every request is checked on the server, and anyone without access is told there is nothing there.',
      },
      {
        art: <Hand.WarningArt />,
        title: 'Told before you share',
        description:
          'Sharing a file, or moving it to a team, opens all of it. You are told how many records that is, and who will see them, first.',
      },
      {
        art: <Hand.RolesArt />,
        title: 'Four roles',
        description:
          'Owner, Editor, Participant and Viewer. A Participant reads, adds comments and ticks their own actions. A Viewer only reads.',
      },
      {
        art: <Hand.SignInArt />,
        title: 'No public links',
        description:
          'Every link to a person needs signing in. A person can’t be published, put on another site or posted to the Community.',
      },
      {
        art: <Hand.SearchArt />,
        title: 'Little to find elsewhere',
        description:
          'Search and the Explorer know a person’s name, how many records there are and when it last changed. No note, mood or rating leaves the file.',
      },
      {
        art: <Hand.ExportArt />,
        title: 'Take it with you',
        description:
          'Export a person as one file with every record, review and reminder in it, or keep a copy in your own Google Drive.',
      },
    ],
  },
  {
    id: 'automations',
    label: 'Automations',
    scene: 'automations',
    cta: 'Explore Automations',
    title: 'The follow-up, without the retyping',
    description:
      'Rules that start when something happens in a file. One of them can email a summary after a catchup, with only the agreed actions and the parts you marked to share.',
    metaDescription:
      'Rules for the follow-up: an optional summary email with only agreed actions and the parts you marked to share, previewed before you turn it on.',
    highlights: ['What starts a rule', 'A summary worth sending', 'What never goes'],
    items: [
      {
        art: <Hand.RuleArt />,
        title: 'What starts a rule',
        description:
          'A catchup finished, a performance entry added, an action agreed or overdue, the day before a catchup, a review’s period ending, or a time you set.',
      },
      {
        art: <Hand.EmailArt />,
        title: 'A summary worth sending',
        description:
          'The date, the actions you agreed and any part you marked to share. It goes only to people you have added an email for.',
      },
      {
        art: <Hand.LeftOutArt />,
        title: 'What never goes',
        description:
          'How it felt, unmarked notes, performance, themes and reminders are never in it. With nothing to send, nothing is sent.',
      },
      {
        art: <Hand.PreviewArt />,
        title: 'Off until you set it up',
        description:
          'Setting it up shows the exact email first. Until then, livepeople sends the person nothing.',
      },
    ],
  },
  {
    id: 'ai-help',
    label: 'AI Help',
    scene: 'ai-help',
    cta: 'Explore AI Help',
    title: 'A first draft, when you ask for one',
    description:
      'Get ideas for the next catchup, tidy rough notes, find the actions in a meeting, start a review or plan a journey. It is always a draft for you to check, and nothing is sent until you press.',
    metaDescription:
      'Optional AI drafts for catchups, meetings, reviews and journeys, sent only when you press, with the AI your space uses or a key of your own.',
    highlights: ['Tidy rough notes', 'Plan a journey', 'Only when you press'],
    items: [
      {
        art: <Plans.TidyNotesArt />,
        title: 'Tidy rough notes',
        description:
          'Turn quick notes into headed topics, themes and actions. Undo puts back exactly what you wrote.',
      },
      {
        art: <Plans.PlanWithAiArt />,
        title: 'Plan a journey',
        description:
          'Say what it is for and how long it should take, and get phases and steps to change before you start.',
      },
      {
        art: <Plans.OnAPressArt />,
        title: 'Only when you press',
        description:
          'Each button says what it sends first. Nothing goes on a timer or because you opened a page, and it never suggests a rating.',
      },
    ],
  },
  {
    id: 'assistants',
    label: 'AI Assistants',
    scene: 'assistants',
    cta: 'Explore AI Assistants',
    title: 'Bring your own assistant',
    description:
      'Connect the AI tool you already use through MCP, or work from a terminal. It can add a record, tick a reminder or read a file back to you, with your access and never more.',
    metaDescription:
      'Connect Claude, ChatGPT or any MCP client to livepeople to write up catchups and find actions, with your own access and its name on what it adds.',
    highlights: ['Notes in, catchup out', 'Marked as its work', 'Some things stay yours'],
    items: [
      {
        art: <Hand.PasteArt />,
        title: 'Notes in, catchup out',
        description:
          'Paste rough notes into your AI tool and ask for a draft catchup. You read it, change it and finish it.',
      },
      {
        art: <Hand.MarkedArt />,
        title: 'Marked as its work',
        description:
          'What an assistant adds carries its name and whose account it used, on the timeline, for as long as the record is there.',
      },
      {
        art: <Hand.NamesArt />,
        title: 'Names first',
        description:
          'Asked who you have files on, it gets names. Reading someone’s file is a step of its own.',
      },
      {
        art: <Hand.RefusedArt />,
        title: 'Some things stay yours',
        description:
          'No tool can send the summary email, share a person or mark a part to share. Those take a human.',
      },
    ],
  },
];

export const LANDING_SECTION_IDS: string[] = LANDING_SECTIONS.map((s) => s.id);
export const BEATS = LANDING_SECTIONS.filter((s) => s.beat);
export const TILES = LANDING_SECTIONS.filter((s) => !s.beat);

export const getLandingSection = (id: string) => LANDING_SECTIONS.find((s) => s.id === id);

/** The cards a section's highlights name. A name no card has is a mistake in this file, so it throws. */
export function sectionHighlights(section: LandingSection): FeatureProps[] {
  return section.highlights.map((title) => {
    const item = section.items.find((i) => i.title === title);
    if (!item) throw new Error(`${section.id}: unknown feature ${title}`);
    return item;
  });
}
