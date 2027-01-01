// A space Dashboard's cards in words: each one's name, and the line Add Widget says of it.

import type { SpaceCardId } from './space-layout';

export const CARD_NAMES: Record<SpaceCardId, string> = {
  changed: 'Recently Changed',
  links: 'Shared by Link',
  images: 'Most Used Images',
  storage: 'Image Storage',
  people: 'People',
  trash: 'Trash',
  activity: 'Activity',
  live: 'Live Now',
  waiting: 'Waiting on Me',
  due: 'Due Soon',
  calls: 'Calls',
  pinned: 'Pinned',
  forms: 'Form Responses',
  automations: 'Automations',
  used: 'Most Used',
  pro: 'Upgrade to Pro',
};
export const CARD_LINES: Record<SpaceCardId, string> = {
  changed: 'The files changed last, and who changed them.',
  links: 'Files open to anyone with their link, the riskiest first.',
  images: 'The images used most here.',
  storage: 'How much image storage this space uses.',
  people: 'Who is in the space, and what each is doing.',
  trash: 'What is in the Trash, and what leaves it soonest.',
  activity: 'The latest edits, comments and shares.',
  live: 'What is being worked on right now, and who by.',
  waiting: 'Mentions, questions, actions and requests that need you.',
  due: 'Your cards due in the next seven days, and any past due.',
  calls: 'Calls going on in this work, and the ones you’re invited to.',
  pinned: 'Your pinned files here, in your order.',
  forms: 'New responses to forms on your plans.',
  automations: 'What your Automations told you lately.',
  used: 'What you open most here over two weeks.',
  pro: 'What Pro adds here, and how to upgrade.',
};
