// The livemanage help catalogue: its categories and the articles only livemanage has
// (livemanage/docs/specs/018-help/help.md). Articles several apps share live in ./shared/, each naming livemanage in its
// `apps` where it is true of a person's file. Three feature categories are livemanage's alone: People, Catchups and
// Reviews.

import type { Article, Category } from '../types';

export const categories: Category[] = [
  {
    slug: 'about',
    title: 'About livemanage',
    description:
      'Get to know livemanage: a free, open-source app that keeps a private file for each person you manage or support.',
    articleCount: 4,
  },
  {
    slug: 'getting-started',
    title: 'Getting Started',
    description:
      'Add your first person and set up liveworkspace, with what every new user needs to know.',
    articleCount: 3,
  },
  {
    slug: 'account-and-data',
    title: 'Account and Data',
    description:
      'Stay in control of your work: signing in, the Trash, deleting your data, API tokens, AI keys, Google Drive and notifications.',
    articleCount: 11,
  },
  {
    slug: 'privacy-and-security',
    title: 'Privacy and Security',
    description:
      'How records about people are kept private, what we collect, and how your data is protected.',
    articleCount: 5,
  },
  {
    slug: 'developers',
    title: 'Developers',
    description:
      'Work with your people from an AI assistant, the command line or your own scripts, with your own access.',
    articleCount: 5,
  },
  {
    slug: 'troubleshooting',
    title: 'Troubleshooting',
    description:
      'Get unstuck fast: a file that will not open, a summary that did not go, nudges, imports and sign-in.',
    articleCount: 9,
  },
  {
    slug: 'supported-devices',
    title: 'Supported Devices',
    description:
      'How livemanage works on a computer, a tablet and a phone, and what to expect on each.',
    articleCount: 3,
  },
  {
    slug: 'policies',
    title: 'Policies',
    description:
      'How to report a vulnerability. The terms and privacy policy are liveworkspace’s, on liveworkspace.app.',
    articleCount: 1,
  },
  {
    slug: 'contact',
    title: 'Contact',
    description: 'Get in touch, report a bug, or request a feature.',
    articleCount: 0,
  },
  {
    slug: 'people',
    title: 'People',
    description:
      'Everything in a person’s file: the Timeline, details, performance, the Year, Actions, Journeys, connected files, Style and help from AI.',
    articleCount: 12,
    kind: 'feature',
  },
  {
    slug: 'catchups',
    title: 'Catchups',
    description:
      'Log a one-to-one, keep up with actions and reminders, plan the next one and send a summary.',
    articleCount: 11,
    kind: 'feature',
  },
  {
    slug: 'reviews',
    title: 'Reviews',
    description:
      'Write a performance review from the evidence of a whole period, on the standard scale or your own.',
    articleCount: 5,
    kind: 'feature',
  },
  {
    slug: 'collaboration',
    title: 'Collaboration',
    description:
      'Share a person’s file with care, choose what each role can do, and work with teams.',
    articleCount: 4,
    kind: 'feature',
  },
  {
    slug: 'explorer',
    title: 'Explorer',
    description: 'Find, file and organise your people beside the rest of your work.',
    articleCount: 12,
    kind: 'feature',
  },
  {
    slug: 'tools',
    title: 'Tools',
    description: 'Rules that run by themselves on a person’s file, and light and dark mode.',
    articleCount: 3,
    kind: 'feature',
  },
  {
    slug: 'search-panel',
    title: 'Search Panel',
    description: 'Find a person, a command or a help guide from anywhere.',
    articleCount: 1,
    kind: 'feature',
  },
  {
    slug: 'user-interface',
    title: 'User Interface',
    description: 'Where everything is in a person’s file, and your settings.',
    articleCount: 2,
    kind: 'feature',
  },
];

export const articles: Article[] = [
  {
    slug: 'what-is-livemanage',
    title: 'What Is livemanage?',
    description:
      'livemanage keeps a private file for each person you manage or support: catchups, actions, performance and reviews on one timeline.',
    keywords:
      'about overview introduction manager management one-to-one 1:1 one to one hr people file',
    category: 'About livemanage',
    categorySlug: 'about',
    apps: ['livemanage'],
  },
  {
    slug: 'why-livemanage',
    title: 'Why Use livemanage?',
    description:
      'One private place for one-to-ones, actions and evidence, so a review is written from the whole period and not from memory.',
    keywords: 'why benefits reasons compare alternative manager notes spreadsheet doc',
    category: 'About livemanage',
    categorySlug: 'about',
    apps: ['livemanage'],
  },
  {
    slug: 'add-your-first-person',
    title: 'Add Your First Person',
    description:
      'Create a person by typing a name or picking someone from your teams. It is private to you, and adding someone never tells them.',
    keywords:
      'new person create person start begin first add someone team member direct report employee',
    category: 'Getting Started',
    categorySlug: 'getting-started',
    apps: ['livemanage'],
  },
  {
    slug: 'person-details',
    title: 'A Person’s Details',
    description:
      'Change a name, job role, team, how you know them, since when and their email. Type each, or pick a job role or a team. Only a name and team are needed.',
    keywords:
      'edit name rename job title role team since start date email address picture photo avatar portrait relation',
    category: 'People',
    categorySlug: 'people',
    group: 'The File',
    apps: ['livemanage'],
  },
  {
    slug: 'journeys',
    title: 'Journeys',
    description:
      'A journey is a plan for someone, in phases with steps to tick. Start from a ready-made one, a course or a plan AI writes.',
    keywords:
      'journey onboarding new starter team plan phases steps milestones 30 60 90 days promotion template course training job role ai action',
    category: 'People',
    categorySlug: 'people',
    group: 'The File',
    apps: ['livemanage'],
  },
  {
    slug: 'person-timeline',
    title: 'The Timeline',
    description:
      'Every catchup, performance entry, meeting and comment about a person, newest first, with what to bring to the next catchup at the top.',
    keywords: 'timeline history records feed log order newest list month',
    category: 'People',
    categorySlug: 'people',
    group: 'The File',
    apps: ['livemanage'],
  },
  {
    slug: 'performance-entries',
    title: 'Performance Entries',
    description:
      'Write down a good or a bad thing on the day it happens, so a review later is built on evidence and not on what you remember.',
    keywords: 'performance feedback praise good bad concern achievement incident evidence note',
    category: 'People',
    categorySlug: 'people',
    group: 'Records',
    apps: ['livemanage'],
  },
  {
    slug: 'meetings-and-comments',
    title: 'Meetings and Comments',
    description:
      'Keep a meeting worth remembering, or a line about someone, on their timeline. Nobody else is invited, involved or told.',
    keywords: 'meeting note comment remark memo observation calendar invite',
    category: 'People',
    categorySlug: 'people',
    group: 'Records',
    apps: ['livemanage'],
  },
  {
    slug: 'person-year',
    title: 'The Year View',
    description:
      'See a whole year with someone on one screen: how each catchup went, performance, meetings, comments and files, month by month.',
    keywords: 'year overview annual mood chart graph trend calendar history months',
    category: 'People',
    categorySlug: 'people',
    group: 'Views',
    apps: ['livemanage'],
  },
  {
    slug: 'person-files',
    title: 'Connected Files',
    description:
      'Connect diagrams, plans, docs and more to a person. Each file keeps its own sharing, so others only see what they already can.',
    keywords:
      'connect file attach link embed diagram plan document design knowledgebase site call attachment upload',
    category: 'People',
    categorySlug: 'people',
    group: 'Views',
    apps: ['livemanage'],
  },
  {
    slug: 'person-ai',
    title: 'Help From AI',
    description:
      'Where AI can draft for you in a person’s file, exactly what each button sends, and who can use it. Nothing is sent until you press.',
    keywords:
      'ai generate draft write prepare tidy notes find actions plan built-in own key privacy what is sent lightbulb',
    category: 'People',
    categorySlug: 'people',
    group: 'The File',
    apps: ['livemanage'],
  },
  {
    slug: 'person-style',
    title: 'Style',
    description:
      'Give each person their own colour and backdrop, so you can tell whose file you are in at a glance. Eight colours, four backdrops.',
    keywords:
      'style colour color theme backdrop background appearance gold forest ocean customise look',
    category: 'People',
    categorySlug: 'people',
    group: 'The File',
    apps: ['livemanage'],
  },
  {
    slug: 'export-a-person',
    title: 'Export a Person',
    description:
      'Save a person as a file you keep, and see what it holds and what Google Drive and Offline keep.',
    keywords: 'export download backup file livemanage json markdown copy drive offline',
    category: 'People',
    categorySlug: 'people',
    group: 'The File',
    apps: ['livemanage'],
  },
  {
    slug: 'person-snapshots',
    title: 'Snapshots of a Person',
    description:
      'Save a person’s whole file before a big change, and put it all back in one step if you need to.',
    keywords:
      'snapshot save point restore revert undo backup version history rollback go back earlier deleted record',
    category: 'People',
    categorySlug: 'people',
    group: 'The File',
    apps: ['livemanage'],
  },
  {
    slug: 'people-limits',
    title: 'Free and Pro Limits',
    description:
      'People, records and actions have no limit on Free. Pro removes the limit of two reviews a person and adds your own rating scale.',
    keywords: 'limits free pro plan price pricing quota maximum how many upgrade downgrade',
    category: 'People',
    categorySlug: 'people',
    group: 'The File',
    apps: ['livemanage'],
  },
  {
    slug: 'log-a-catchup',
    title: 'Log a Catchup',
    description:
      'Write up a one-to-one while you talk or afterwards: how the person seemed, notes, themes, actions, and a reminder for next time.',
    keywords: 'one-to-one 1:1 one to one meeting log write notes start catchup finish 121',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'The Catchup',
    apps: ['livemanage'],
  },
  {
    slug: 'catchup-drafts',
    title: 'Drafts',
    description:
      'Save Draft keeps an unfinished catchup without it counting. Finish Catchup is what adds it to the rhythm, the mood line and reviews.',
    keywords: 'draft save unfinished incomplete finish later resume half written',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'The Catchup',
    apps: ['livemanage'],
  },
  {
    slug: 'catchup-sentiment',
    title: 'How Someone Is Doing',
    description:
      'Pick Rough, Tough, Okay, Good or Great for a catchup, or leave it unset. It is your view of the day, and it is never sent to anyone.',
    keywords: 'sentiment mood feeling emotion rough tough okay good great face rating happy',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'The Catchup',
    apps: ['livemanage'],
  },
  {
    slug: 'catchup-notes',
    title: 'Notes and Parts to Share',
    description:
      'Write notes under headings, and mark only the parts you are happy to share. Everything else stays out of the summary email.',
    keywords: 'notes write headings sections share part mark private agenda minutes',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'The Catchup',
    apps: ['livemanage'],
  },
  {
    slug: 'catchup-themes',
    title: 'Themes and What Keeps Coming Up',
    description:
      'Tag records with a word or two, and livemanage counts how many catchups each theme came up in, so patterns are easy to see.',
    keywords: 'theme tag label topic pattern recurring what keeps coming up count',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'The Catchup',
    apps: ['livemanage'],
  },
  {
    slug: 'person-actions',
    title: 'Actions',
    description:
      'Write down what you agreed, who will do it and by when. An action assigned to someone with an account shows in their Inbox.',
    keywords: 'action task to do todo follow up assign due date overdue agreed owner complete tick',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'Following Up',
    apps: ['livemanage'],
  },
  {
    slug: 'the-action-list',
    title: 'The Action List',
    description:
      'Every action for every person you can open, in one list, with what is overdue first. Show one person or everyone.',
    keywords: 'action list all actions everyone overdue filter tasks across people',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'Following Up',
    apps: ['livemanage'],
  },
  {
    slug: 'catchup-reminders',
    title: 'Reminders',
    description:
      'Set something to bring up and it waits in the next catchup until you tick it, or move it on to the one after.',
    keywords: 'reminder remember bring up next time agenda carry over postpone snooze',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'Following Up',
    apps: ['livemanage'],
  },
  {
    slug: 'next-catchup',
    title: 'The Next Catchup',
    description:
      'Plan its day, and the Timeline opens with it and what to bring: reminders, open actions and last time.',
    keywords: 'next catchup plan schedule prepare agenda upcoming today date time start catchup',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'Keeping in Touch',
    apps: ['livemanage'],
  },
  {
    slug: 'rhythm-and-nudges',
    title: 'Rhythm and Nudges',
    description:
      'Set how often you catch up with someone. If a gap runs longer than usual you get one nudge, and only you. Change or turn it off for each person.',
    keywords:
      'rhythm cadence frequency weekly fortnightly monthly nudge notification overdue how often gap reminder',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'Keeping in Touch',
    apps: ['livemanage'],
  },
  {
    slug: 'summary-email',
    title: 'The Summary Email',
    description:
      'Send someone the actions you agreed and the notes you marked to share. It is off until you set it up, and you see the exact email first.',
    keywords: 'summary email send share recap follow up automatic preview automation what is sent',
    category: 'Catchups',
    categorySlug: 'catchups',
    group: 'Keeping in Touch',
    apps: ['livemanage'],
  },
  {
    slug: 'start-a-review',
    title: 'Start a Review',
    description:
      'Pick a quarter, half year, year or your own dates, and livemanage pulls in every record from that period for you to write from.',
    keywords:
      'review appraisal performance review start period quarter half year annual probation 30-60-90 dates',
    category: 'Reviews',
    categorySlug: 'reviews',
    apps: ['livemanage'],
  },
  {
    slug: 'review-evidence',
    title: 'Evidence and Pinning',
    description:
      'Everything from the period sits beside your review. Pin the records that matter most to keep them as highlights.',
    keywords: 'evidence pin highlight star records support examples pulled in',
    category: 'Reviews',
    categorySlug: 'reviews',
    apps: ['livemanage'],
  },
  {
    slug: 'write-a-review',
    title: 'Write a Review',
    description:
      'Strengths, Areas to Improve, Goals for Next Period, a summary and a rating, with last time’s completed review beside it.',
    keywords: 'write strengths areas to improve goals summary feedback review text export print',
    category: 'Reviews',
    categorySlug: 'reviews',
    apps: ['livemanage'],
  },
  {
    slug: 'rating-scales',
    title: 'Ratings and Your Own Scale',
    description:
      'Rate from 1 to 5, or on Pro set your own scale for a person: 2 to 10 steps, each with your own label.',
    keywords:
      'rating score scale custom customise labels grade 1 to 5 well below outstanding strong pro',
    category: 'Reviews',
    categorySlug: 'reviews',
    apps: ['livemanage'],
  },
  {
    slug: 'complete-and-reopen-a-review',
    title: 'Complete and Reopen a Review',
    description:
      'Complete a review to keep it as it was, with the scale it was rated on. Reopen it if you need to change something.',
    keywords: 'complete finish reopen edit status draft in progress completed lock',
    category: 'Reviews',
    categorySlug: 'reviews',
    apps: ['livemanage'],
  },
  {
    slug: 'person-roles',
    title: 'Sharing Roles for a Person',
    description:
      'What an Owner, Editor, Participant and Viewer can each do with a person’s file. Everyone you share with can read all of it.',
    keywords: 'roles permissions owner editor participant viewer access who can see edit share',
    category: 'Collaboration',
    categorySlug: 'collaboration',
    group: 'Sharing',
    apps: ['livemanage'],
  },
  {
    slug: 'before-you-share-a-person',
    title: 'Before You Share a Person',
    description:
      'Sharing a person or moving them to a team shows every record in the file. What to check first, and what to do instead.',
    keywords:
      'before share move team warning everything visible careful privacy handover new manager',
    category: 'Collaboration',
    categorySlug: 'collaboration',
    group: 'Sharing',
    apps: ['livemanage'],
  },
  {
    slug: 'records-about-people',
    title: 'Records About People',
    description:
      'Exactly what can leave a person’s file and who gets it: Search, notifications, previews, AI, telemetry, Drive and the summary email.',
    keywords:
      'privacy private confidential gdpr data protection ai search notifications telemetry embed who can see leak secret hr personal data',
    category: 'Privacy and Security',
    categorySlug: 'privacy-and-security',
    apps: ['livemanage'],
  },
  {
    slug: 'people-automations',
    title: 'Automations for People',
    description:
      'What starts a rule in livemanage: a finished catchup, a performance entry, an action, a catchup tomorrow or a review period ending.',
    keywords: 'automation rule trigger when then notify overdue remind summary email catchup saved',
    category: 'Tools',
    categorySlug: 'tools',
    apps: ['livemanage'],
  },
  {
    slug: 'people-assistants',
    title: 'Assistants and the CLI',
    description:
      'Let an AI assistant or the command line add catchups, actions and reviews with your own access. What it can do, and what it can’t.',
    keywords:
      'mcp claude chatgpt assistant agent ai cli command line terminal api integration automate',
    category: 'Developers',
    categorySlug: 'developers',
    apps: ['livemanage'],
  },
  {
    slug: 'livemanage-commands',
    title: 'livemanage CLI Commands',
    description: 'People, their records, actions, reminders and reviews, from a terminal.',
    keywords:
      'cli terminal command line person record catchup action overdue reminder review export backup script',
    category: 'Developers',
    categorySlug: 'developers/cli',
    parentSlug: 'cli',
    apps: ['livemanage'],
  },
  {
    slug: 'person-layout',
    title: 'Finding Your Way Around a Person’s File',
    description:
      'The people beside it, the banner, the views at the foot, and where things go on a phone, a tablet and a wide screen.',
    keywords: 'layout interface navigation tabs views header banner buttons where phone screen',
    category: 'User Interface',
    categorySlug: 'user-interface',
    apps: ['livemanage'],
  },
  {
    slug: 'person-will-not-open',
    title: 'A Person’s File Will Not Open',
    description:
      'If a link says a person does not exist, you are signed out, on another account, or no longer have access. How to tell which.',
    keywords: 'not found 404 does not exist access denied link broken will not open missing person',
    category: 'Troubleshooting',
    categorySlug: 'troubleshooting',
    apps: ['livemanage'],
  },
  {
    slug: 'summary-email-not-sent',
    title: 'The Summary Email Was Not Sent',
    description:
      'Work through the reasons a catchup summary does not go: a draft, no email address, nothing to send, or a rule that is off.',
    keywords: 'summary email not sent missing did not arrive spam rule off no address',
    category: 'Troubleshooting',
    categorySlug: 'troubleshooting',
    apps: ['livemanage'],
  },
  {
    slug: 'catchup-not-counting',
    title: 'A Catchup Is Not Counting',
    description:
      'If a catchup is missing from the mood line, your rhythm, a theme count or a review, it is a draft, has no feeling set, or has another date.',
    keywords: 'missing not counted mood line year review evidence draft date wrong',
    category: 'Troubleshooting',
    categorySlug: 'troubleshooting',
    apps: ['livemanage'],
  },
  {
    slug: 'nudges-missing-or-too-many',
    title: 'Nudges Are Missing or Too Many',
    description:
      'Why a nudge did not come, or came when you had already met, and how to change when it comes for each person.',
    keywords: 'nudge notification not received too many stop turn off late early',
    category: 'Troubleshooting',
    categorySlug: 'troubleshooting',
    apps: ['livemanage'],
  },
];
