import { describe, expect, it } from 'vitest';
import type { InboxAction, InboxForm, InboxThread } from '@liveworkspace/index-client';
import { dueSoon, formRows, inSpace, noticeRows, waitingRows } from './more-cards-model';

const any = () => true;
const team = { all: false, team: 't1' } as const;
const mine = { all: false, team: null } as const;
const home = { all: true } as const;

const thread = (over: Partial<InboxThread>): InboxThread =>
  ({
    app: 'livediagram',
    itemId: 'i1',
    itemTitle: 'Plan',
    itemTeamId: 't1',
    tabId: 'tab',
    tabName: 'Tab',
    elementId: 'e1',
    elementLabel: 'Box',
    resolved: false,
    mentionsYou: true,
    youCommented: false,
    onYourItem: false,
    latestAt: 10,
    latestText: 'Can you look?',
    latestAuthorName: 'Sam',
    ...over,
  }) as InboxThread;

const card = (due: string, teamId: string | null): InboxAction =>
  ({
    app: 'liveplanner',
    itemId: `p-${due}`,
    itemTitle: 'Board',
    itemTeamId: teamId,
    tabId: 'tab',
    tabName: 'Tab',
    elementId: 'e',
    actionId: `a-${due}`,
    name: 'Card',
    status: 'open',
    assigneeId: 'me',
    due,
    createdAt: 1,
    updatedAt: 1,
    card: { id: `c-${due}`, title: 'Card', due, column: { name: 'To Do', done: false } },
  }) as unknown as InboxAction;

describe('the Inbox-based dashboard widgets', () => {
  it('keeps each row to the space it is drawn in, and Home to every space', () => {
    expect(inSpace(team, 't1')).toBe(true);
    expect(inSpace(team, null)).toBe(false);
    expect(inSpace(mine, null)).toBe(true);
    expect(inSpace(home, 't9')).toBe(true);
  });

  it('waits on the reader only for open mentions and questions, the newest first', () => {
    const rows = waitingRows(
      {
        threads: [
          thread({ latestAt: 5 }),
          thread({ elementId: 'e2', latestAt: 9 }),
          thread({ elementId: 'e3', resolved: true }),
          thread({ elementId: 'e4', mentionsYou: false }),
          thread({ elementId: 'e5', itemTeamId: null }),
        ],
      },
      'me',
      team,
      any,
    );
    expect(rows.map((r) => r.at)).toEqual([9, 5]);
  });

  it('lists the cards due within a week or past, never later ones or another space’s', () => {
    const now = new Date('2026-12-13T12:00:00').getTime();
    const cards = dueSoon(
      [
        card('2026-12-10', 't1'),
        card('2026-12-18', 't1'),
        card('2027-01-30', 't1'),
        card('2026-12-14', null),
      ],
      'me',
      team,
      any,
      now,
    );
    expect(cards.map((c) => c.card.due)).toEqual(['2026-12-10', '2026-12-18']);
  });

  it('lists forms with unseen responses only', () => {
    const form = (unseen: number): InboxForm => ({
      app: 'liveplanner',
      itemId: `f${unseen}`,
      itemTitle: 'Survey',
      itemTeamId: null,
      tabId: 't',
      heading: 'Feedback',
      boardTabId: null,
      unseen,
      latestAt: unseen,
    });
    expect(formRows([form(0), form(3)], mine, any).map((f) => f.unseen)).toEqual([3]);
  });

  it('keeps a notice with no team said (an older index) to Home', () => {
    const n = {
      id: 'n',
      app: 'liveplanner' as const,
      itemId: 'i',
      itemTitle: 'x',
      rule: 'r',
      text: 't',
      at: 1,
    };
    expect(noticeRows([n], mine, any)).toEqual([]);
    expect(noticeRows([n], home, any)).toHaveLength(1);
  });
});
