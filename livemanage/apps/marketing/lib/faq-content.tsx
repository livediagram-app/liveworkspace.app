import type { FaqCategory } from '@liveworkspace/marketing-site/lib/faq';
import {
  lucideClipboardCheck,
  lucideLock,
  lucideMessagesSquare,
  lucideSparkles,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@/site';
import { FREE_FAQ, PERSON_FAQ } from './alternatives-facts';
import { REVIEWS_PLAN, SCALE_PLAN } from './plan';

// The questions on /faq, in its search and in its FAQPage data. Answers are plain strings, so the three can't differ.

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: 'start',
    title: 'Getting started',
    blurb: 'What it is, who it is for and what it costs.',
    icon: lucideGlyph(lucideUsers, 18),
    items: [
      {
        q: 'What is livemanage?',
        a: 'A private file for each person you manage or support. Catchups, performance, meetings and comments go on one timeline, with the actions you agreed, and a journey plans what comes next in phases and steps. When the next catchup starts, the last one is beside it.',
      },
      {
        q: 'Do I have to be a manager?',
        a: 'No. Mentors, coaches, team leads and anyone else who has regular conversations with someone can use it. How you relate to a person is a line you type yourself, or leave empty.',
      },
      FREE_FAQ,
      {
        q: 'Do I need an account?',
        a: 'Yes, to keep people in your account, share them or be reminded. An account is free and works in every liveworkspace app. Someone kept only in your own browser doesn’t need one, but has no backup and can’t be shared.',
      },
      {
        q: 'How do I add someone?',
        a: 'Type any name, or pick someone from a team you are in. Picking copies their name, and their email if the team shows it, once. It makes no link to their account, shares nothing and tells no one.',
      },
      {
        q: 'Does it work on a phone?',
        a: 'Yes. The timeline, the year and a catchup are all laid out for a phone, and you can add livemanage to your home screen.',
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy',
    blurb: 'Who can see what you write, and who is told.',
    icon: lucideGlyph(lucideLock, 18),
    items: [
      {
        q: 'Who can see what I write about someone?',
        a: 'In your own space, only you. If you share the file, the people you share it with. If you move it to a team, everyone in that team. livemanage says how many records will become visible, and to whom, before you do either.',
      },
      PERSON_FAQ,
      {
        q: 'What am I responsible for?',
        a: 'What you write, and following the law and your employer’s rules where you are. In many places someone can ask to see what is recorded about them. Keep to what is fair, accurate and needed, and delete what no longer is. The privacy page says more.',
      },
      {
        q: 'Can a file be made public by mistake?',
        a: 'No. A person has no public link: every link needs signing in, and access. A person can’t be published, embedded in another site or posted to the Community. A preview of a link shows a plain card with no name on it.',
      },
      {
        q: 'What do search and notifications show?',
        a: 'Search knows a person’s name, how many records there are and when the file last changed. A notification says that an action was given to you, or that it is time for a catchup with someone. None of them carries a note, a mood or a rating.',
      },
      {
        q: 'Can I export or delete a file?',
        a: 'Yes, both, at any time. An export is one JSON file with every record, review and reminder. Deleting a person puts the file in Trash first, and deleting your account deletes the files you own.',
      },
    ],
  },
  {
    id: 'catchups',
    title: 'Catchups and actions',
    blurb: 'Notes, reminders, rhythm and follow-up.',
    icon: lucideGlyph(lucideMessagesSquare, 18),
    items: [
      {
        q: 'What goes in a catchup?',
        a: 'The date, how it felt, a headline, notes under headings of your own, themes and actions. Only the date is needed. How it felt is Rough, Tough, Okay, Good or Great, or not set.',
      },
      {
        q: 'Where do actions go?',
        a: 'You choose for each person. They can go to the Inbox of whoever each is for, to a plan board, or stay only in the file. A card on a board holds the action’s words, its date and who it is for, never the name of the person the file is about.',
      },
      {
        q: 'What is a journey?',
        a: 'A plan for someone, in phases with steps to tick, such as a first 90 days or getting ready for a bigger role. Start from a ready-made one, a course or a plan AI drafts, or write your own. A step that needs a date can become an action.',
      },
      {
        q: 'What happens to reminders?',
        a: 'A reminder waits on the person and comes up in the next catchup. It stays until you tick it or move it to the catchup after that.',
      },
      {
        q: 'Will it nag me?',
        a: 'Once for each gap, and only you. Each person has a rhythm: weekly, fortnightly, monthly or none. When it has been longer than usual, with a few days’ grace, you get one nudge. You can set your own number of days, or turn it off for anyone.',
      },
      {
        q: 'Can I send the person a summary?',
        a: 'If you want to. A rule can email one after a catchup, and it is off until you set it up. It holds the date, the agreed actions and the parts you marked to share. How it felt, your other notes, performance, themes and reminders are never in it.',
      },
      {
        q: 'Can two people run a meeting together in livemanage?',
        a: 'No. A meeting here is one person’s record of it, with a date, notes and actions, and nobody else is told. For a call or a shared board, use livehuddle or livediagram.',
      },
    ],
  },
  {
    id: 'reviews',
    title: 'Performance and reviews',
    blurb: 'Entries, ratings and periods.',
    icon: lucideGlyph(lucideClipboardCheck, 18),
    items: [
      {
        q: 'Do I have to use reviews?',
        a: `No. If you never start one, all you see is the way in, and nothing else in the file changes.${REVIEWS_PLAN}`,
      },
      {
        q: 'What does a review pull in?',
        a: 'Every record dated in the period you choose, as it stands now. The period can be a quarter, a half year, a year or dates of your own.',
      },
      {
        q: 'Can I change the rating scale?',
        a: `It starts as 1 to 5: Well Below, Below, On Track, Strong and Outstanding. For each person it can be 2 to 10 steps with your own labels. A finished review keeps the scale it was rated on.${SCALE_PLAN}`,
      },
      {
        q: 'Does livemanage rate people for me?',
        a: 'No. It never works out a rating, a ranking or a prediction. It shows you what you wrote, in order, and the judgement is yours.',
      },
    ],
  },
  {
    id: 'ai',
    title: 'AI and other apps',
    blurb: 'Assistants, connected files and the terminal.',
    icon: lucideGlyph(lucideSparkles, 18),
    items: [
      {
        q: 'Can I connect my own AI assistant, like Claude?',
        a: 'Yes, through liveworkspace’s MCP server, or a command line tool. It has your access and never more, and what it adds is marked with its name. What it reads goes to the AI tool you connected, under that tool’s own terms.',
      },
      {
        q: 'Does AI read my files on its own?',
        a: 'No. AI in livemanage reads records only when you or an editor press a button asking for a draft. It sends what is on that form, their records, or both, to the AI the space uses. Nothing about a person is a source for Ask. An assistant reads a file only when you have connected it and asked for that person, and it never reads inside the files connected to them on its own.',
      },
      {
        q: 'Which AI does it use?',
        a: 'The one your space uses: liveworkspace’s built-in AI, or your own Anthropic or OpenAI key. It drafts only when you or an editor press a button for it, and it never suggests a rating.',
      },
      {
        q: 'What can an assistant not do?',
        a: 'It can’t send the summary email, share a person or mark a part to share. There is no tool for any of them.',
      },
      {
        q: 'Which files can I connect to a person?',
        a: 'Files from your other liveworkspace apps, such as a diagram, a plan or a document. Each opens with the access of whoever is looking, so sharing a person never gives anyone a file they couldn’t open. Another person can’t be connected.',
      },
    ],
  },
];
