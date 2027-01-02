// The emails about comments and actions, for every editor whose items take them (not livehuddle's).
import { emailSwitch } from '../settings-row-kit';

export const NOTIFY_COMMENTS_ROW = {
  ...emailSwitch('notifyComments', {
    event: { category: 'UI', on: 'NotifyCommentsOn', off: 'NotifyCommentsOff' },
    keywords: 'email comment reply feedback',
  } as const),
} as const;

export const NOTIFY_MENTIONS_ROW = {
  ...emailSwitch('notifyMentions', {
    event: { category: 'UI', on: 'NotifyMentionsOn', off: 'NotifyMentionsOff' },
    keywords: 'email mention tag at comment',
    label: 'Someone Mentions Me in a Comment',
    description: 'A teammate @mentions you in a comment.',
  } as const),
} as const;

export const NOTIFY_ACTION_ASSIGNED_ROW = {
  ...emailSwitch('notifyActionAssigned', {
    event: { category: 'UI', on: 'NotifyActionAssignedOn', off: 'NotifyActionAssignedOff' },
    keywords: 'email action assigned task todo',
    label: 'Someone Assigns Me an Action',
    description: 'A teammate assigns you an action on an element, or a card on a board.',
  } as const),
} as const;
