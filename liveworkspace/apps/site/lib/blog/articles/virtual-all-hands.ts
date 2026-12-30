import type { BlogArticle } from '../types';

// Checked against main: the All-Hands Hall template, the Stage (docs in palette/virtual-office/stage), Raise Hand and
// Let Speak (docs in collaboration/proximity-audio), and Q&A boards in livediagram. There is no recording and no
// published size for a Space, so the guide says to rehearse and to send notes, and promises neither.

const TEMPLATE = 'https://www.livehuddle.app/new?template=all-hands-hall';
const STAGE = 'https://www.livehuddle.app/help/palette/virtual-office/stage/';
const AUDIO = 'https://www.livehuddle.app/help/collaboration/proximity-audio/';
const SCREENS = 'https://www.livehuddle.app/help/collaboration/cameras-and-screen-sharing/';
const QA = 'https://www.livediagram.app/help/palette/collaborate/qa-boards/';

export const virtualAllHands: BlogArticle = {
  slug: 'virtual-all-hands',
  title: 'How to Run a Virtual All-Hands People Turn Up To',
  searchTerm: 'virtual all hands meeting',
  description:
    'Run a virtual all-hands in 45 minutes: an agenda people care about, questions gathered early, a proper stage and time to talk after. With a free hall to use.',
  lede: 'If people would rather read the slides, send the slides. Meet for the rest.',
  summary: 'A 45-minute agenda, real questions, and a hall people can linger in afterwards.',
  apps: ['livehuddle'],
  topic: 'remote-work',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livehuddle',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'virtual-all-hands.webp',
    alt: 'A 3D all-hands hall in livehuddle, with a stage at the front, rows of seats facing it and a foyer to talk in before and after.',
    tint: 'livehuddle',
  },
  answer:
    'Keep it to 45 minutes and spend at least a third of it on questions. Send the numbers and updates the day before, so the meeting is for what they mean. Collect questions in advance, let people vote on them, and answer the awkward one first. Then leave the room open for ten minutes afterwards, because that is the part of an all-hands that a video call normally cuts off.',
  sections: [
    {
      id: 'why-people-skip-it',
      title: 'Why People Skip It',
      blocks: [
        {
          kind: 'p',
          text: 'Watch what happens at a typical one. Two hundred muted squares, a leader reading slides, eleven minutes on a project most people have never heard of, then “any questions?” and silence. People aren’t disengaged. They are doing their email, which is a sensible use of the time.',
        },
        {
          kind: 'p',
          text: 'People turn up when they get something they can’t get any other way. There are really only three such things: the reasoning behind a decision, an honest answer, and each other. Build the agenda from those and drop the rest.',
        },
      ],
    },
    {
      id: 'the-agenda',
      title: 'A 45-Minute Agenda',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Open the doors',
              minutes: 5,
              body: 'Let people arrive and talk. If you start with a silent countdown, you have told them what sort of meeting it is.',
            },
            {
              title: 'One thing that matters',
              minutes: 10,
              body: 'The most important thing happening in the company, and why. One topic. If you have three, two of them are an email.',
            },
            {
              title: 'Two short stories from the team',
              minutes: 10,
              body: 'Five minutes each from the people who did the work, not their managers. A demo is best. A thing that went wrong is a close second.',
            },
            {
              title: 'Questions',
              minutes: 15,
              body: 'Most voted first. Say “I don’t know, I’ll find out by Friday” when it is true, and then do it.',
            },
            {
              title: 'What to do next',
              minutes: 5,
              body: 'One sentence people can repeat to someone who missed it. Then stay in the room.',
            },
          ],
        },
        {
          kind: 'p',
          text: 'Send the figures the day before, on one page. Presenting a table of numbers out loud takes ten minutes to do what reading does in two.',
        },
      ],
    },
    { id: 'template', title: 'Walk Into the Hall', blocks: [{ kind: 'try' }] },
    {
      id: 'real-questions',
      title: 'Get Real Questions, Not Silence',
      blocks: [
        {
          kind: 'p',
          text: 'Nobody wants to be the first voice in front of the whole company. So don’t ask them to be.',
        },
        {
          kind: 'list',
          items: [
            `Open a question board two days before. In livediagram, anyone with the link can add a question, with or without their name, and everyone votes the best ones up ([Q&A boards](${QA})).`,
            'Tell people you will take the top five, whatever they are, and stick to it.',
            'Answer the uncomfortable one first. Everyone has read the list. If you skip it, they won’t remember anything else you said.',
            'Write down answers to the ones you didn’t reach, and post them the same day.',
          ],
        },
        {
          kind: 'p',
          text: 'Expect the first month to be quiet or a little pointed. Both are fine. People are checking whether it is safe, and they will decide from what you do with the first hard one.',
        },
      ],
    },
    {
      id: 'set-up-the-hall',
      title: 'Set Up the Hall',
      blocks: [
        {
          kind: 'p',
          text: `A Space in livehuddle works like a building. You hear the people near you, which is lovely for a chat and no good for a speech. The Stage solves that: whoever stands on it is heard by everyone in the Space, at full volume, wherever they are ([The Stage](${STAGE})).`,
        },
        {
          kind: 'table',
          head: ['Set this', 'So that'],
          rows: [
            ['Who Can Speak: Editors', 'Only your speakers are heard from the stage'],
            ['Show Cameras: on', 'Everyone sees the speaker and their shared screen'],
            ['Speakers’ links: Editor', 'They can present and share a screen'],
            ['Everyone else’s link: Participant', 'They can walk in, listen and raise a hand'],
          ],
        },
        {
          kind: 'p',
          text: `The audience can’t be heard on the stage, so a barking dog in row six stays in row six. Someone who wants to speak presses Raise Hand, and a speaker lets them ([Proximity audio](${AUDIO})). Only Editors can share a screen with the room ([Cameras and screens](${SCREENS})).`,
        },
        {
          kind: 'p',
          text: 'Rehearse with your speakers the day before, in the same hall, on the machines they will use. Get as many colleagues as you can to join for five minutes of it. You are checking three things: can everyone hear, can everyone see, and does each speaker know where the edge of the stage is.',
        },
      ],
    },
    {
      id: 'afterwards',
      title: 'The Ten Minutes Afterwards',
      blocks: [
        {
          kind: 'p',
          text: 'When a video call ends, everyone vanishes at once. In a real hall, that is when it gets good. Someone from finance catches the person who did the demo. Two people who have only ever emailed say hello.',
        },
        {
          kind: 'p',
          text: 'So don’t close it. Step off the stage, walk to the foyer and say you will be there for ten minutes. People can wander over in twos and threes, and nobody has to listen to anybody else’s conversation. Leaders should be the last to go.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How often should we hold an all-hands?',
      answer:
        'Monthly suits most companies under a couple of hundred people. If you keep struggling to fill the agenda, go to every six weeks rather than padding it.',
    },
    {
      question: 'What about people in other time zones?',
      answer:
        'Move the time round so the same people aren’t always up at midnight, and gather everyone’s questions in advance so nobody has to be there to ask one. Post written answers and a short summary within a day.',
    },
    {
      question: 'Can we record it?',
      answer:
        'livehuddle doesn’t record calls. If you need a recording, use a screen recorder and tell people before you start. Written notes with the questions and answers get read far more often than a 45-minute video gets watched.',
    },
    {
      question: 'Do people need an account to join?',
      answer:
        'No. Save the Space online and share its link, and they can open it in a browser as a guest. Ask them to try the link the day before, so any microphone trouble happens then.',
    },
  ],
  try: {
    title: 'Open the All-Hands Hall',
    body: 'A stage, rows of seats and a foyer, ready to walk round. Save it online when you want company.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'livehuddle',
    name: 'All-Hands Hall',
    hint: 'No sign-up needed to look round.',
  },
  related: ['virtual-office-remote-teams', 'quarterly-business-review', 'org-chart'],
};
