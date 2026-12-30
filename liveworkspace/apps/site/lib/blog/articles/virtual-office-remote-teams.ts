import type { BlogArticle } from '../types';

// Checked against main: livehuddle's Spaces (what-is-livehuddle: rooms, tabs as floors, characters, statuses,
// portals, works without signing in), proximity audio (rooms are private; talking needs a Space saved online),
// cameras and screen sharing, the Meet palette's Boards (Knowledge Board shows a liveknowledge knowledgebase) and the
// `virtual-office` and `team-pod` templates. A Space has no sticky notes, text or drawing, so none is claimed.

const WHAT_IS = 'https://www.livehuddle.app/help/about/what-is-livehuddle/';
const FIRST_SPACE = 'https://www.livehuddle.app/help/getting-started/your-first-space/';
const AUDIO = 'https://www.livehuddle.app/help/collaboration/proximity-audio/';
const CAMERAS = 'https://www.livehuddle.app/help/collaboration/cameras-and-screen-sharing/';
const VIRTUAL_OFFICE = 'https://www.livehuddle.app/help/palette/virtual-office/';
const SESSION_TOOLS = '/help/collaboration/session-tools/';
const OFFICE = 'https://www.livehuddle.app/new?template=virtual-office';

export const virtualOffice: BlogArticle = {
  slug: 'virtual-office-remote-teams',
  title: 'Virtual Offices for Remote Teams: A Practical Guide',
  searchTerm: 'virtual office for remote teams',
  description:
    'When a shared virtual office beats another video call, how to lay one out for a remote team, and the habits that keep people in it. Free, no sign-up to join.',
  lede: 'When a shared Space beats another video call, how to lay one out, and the habits that keep people in it.',
  summary:
    'When a shared Space beats another video call, how to lay one out, and the habits that keep people in it.',
  apps: ['livehuddle', 'liveknowledge'],
  topic: 'remote-work',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'livehuddle',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'virtual-office.webp',
    alt: 'A character standing on the stage of a 3D livehuddle Space, with everyone on the tab able to hear them.',
    tint: 'livehuddle',
  },
  answer: `A virtual office is a shared place in the browser where a remote team can see who is around and talk without booking a call. In livehuddle it is a Space: rooms you walk round as your own character, where you hear the people near you and a meeting room is private. Anyone you send the link to walks straight in, with no account ([What is livehuddle?](${WHAT_IS})).`,
  sections: [
    {
      id: 'when-it-helps',
      title: 'When a Virtual Office Beats Another Call',
      blocks: [
        {
          kind: 'p',
          text: 'Video calls are good for meetings and bad for everything between them. Remote teams lose the two minute question, the overheard answer and the sense of who is free. A virtual office is for those:',
        },
        {
          kind: 'list',
          items: [
            'Quick questions: walk over to someone instead of sending a message and waiting.',
            'Seeing who is free: each character shows a status, such as Available, Focusing, In a Meeting or Away.',
            'Stand-ups and drop-ins that start without a link to find or a calendar invite to send.',
            'New starters, who learn more from being near the team than from any document.',
          ],
        },
        {
          kind: 'p',
          text: 'It is not a replacement for focus time. Make it fine to be away, and the office works for the hours people want company.',
        },
      ],
    },
    {
      id: 'lay-it-out',
      title: 'Lay It Out in Four Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Start from the Virtual Office',
              body: `Open the [Virtual Office](${OFFICE}) template: a reception, desks, a meeting room, a kitchen with coffee, a lounge and a focus room. A smaller team may prefer the [Team Pod](https://www.livehuddle.app/new?template=team-pod): four desks together and a table for the stand-up ([Your First Space](${FIRST_SPACE})).`,
            },
            {
              title: 'Give each team its corner',
              body: `Desks for each team, near the people they work with most. Out on the open floor you hear the people near you and nobody else, and a voice fades as they walk away, so a corner is a team’s own conversation ([Proximity Audio](${AUDIO})).`,
            },
            {
              title: 'Make rooms for private talk',
              body: `Step into a room and it becomes a call of its own, with walls nobody hears through. Keep at least one meeting room and one focus room, and add a floor of its own as a tab, joined by a portal, as the team grows ([Portals](https://www.livehuddle.app/help/palette/tools/portals/)).`,
            },
            {
              title: 'Hang the work on the walls',
              body: `A Board on the wall shows a file from another app, live. Hang a Knowledge Board with your team’s liveknowledge handbook in reception and a Plan Board with this sprint by the stand-up table, so the work is where people meet ([Virtual Office](${VIRTUAL_OFFICE})).`,
            },
          ],
        },
      ],
    },
    { id: 'open-the-office', title: 'Open the Virtual Office', blocks: [{ kind: 'try' }] },
    {
      id: 'habits',
      title: 'The Habits That Keep People In',
      blocks: [
        {
          kind: 'p',
          text: 'A virtual office empties fast if it feels like being watched. These habits keep it useful:',
        },
        {
          kind: 'list',
          items: [
            'Hold the daily stand-up there, at the same table, with a shared Timer to keep it short ([Session Tools](' +
              SESSION_TOOLS +
              ')).',
            'Leads go first. If the people who set the tone are in the office, everyone else follows.',
            'Agree what the statuses mean. Focusing means do not walk over; Available means do.',
            `Turn cameras on for conversations, not for sitting at a desk. A camera or a shared screen shows as a bubble above your character ([Cameras and Screen Sharing](${CAMERAS})).`,
            'Pin the notes a meeting leaves on the room’s Notice Board, so whoever missed it can catch up.',
          ],
        },
      ],
    },
    {
      id: 'what-you-need',
      title: 'What You Need',
      blocks: [
        {
          kind: 'p',
          text: `A browser. There is nothing to install, and a Space always works without signing in: open it, set it up and hand the link to a colleague, who walks straight in ([What is livehuddle?](${WHAT_IS})). To talk, save the Space online with a free account, because a Space kept only in your browser has nobody else in it ([Proximity Audio](${AUDIO})).`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Is a virtual office the same as a video call?',
      answer:
        'No. A call has everyone in one grid. In a Space you hear the people near you, so several conversations can happen at once, as in a real office, and stepping into a room makes it private.',
    },
    {
      question: 'Do people need an account to join?',
      answer: `No. Anyone with the link walks straight in as a guest. The person who sets it up saves it online with a free account, so the call can carry voices ([What is livehuddle?](${WHAT_IS})).`,
    },
    {
      question: 'Can we write on whiteboards in the office?',
      answer:
        'Not in the Space itself: livehuddle has no sticky notes or drawing. Hang a Diagram Board on the wall instead, and draw on the livediagram canvas it shows.',
    },
    {
      question: 'Is it free?',
      answer:
        'Yes. livehuddle is free and open source, and almost every feature works on the free plan.',
    },
  ],
  try: {
    title: 'Open the Virtual Office',
    body: 'Reception, desks, a meeting room, a kitchen and a focus room, ready to walk round. No sign-up needed.',
    action: 'Use This Space',
    href: OFFICE,
    app: 'livehuddle',
    name: 'Virtual Office',
    hint: 'Rooms to walk round, with a meeting room and a focus room.',
  },
  related: ['move-wiki-from-notion', 'sprint-retrospective', 'connect-claude-to-project-board'],
};
