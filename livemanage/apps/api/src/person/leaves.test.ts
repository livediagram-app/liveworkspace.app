import { describe, expect, it } from 'vitest';
import { newDetails } from '@livemanage/people';
import { heldCatchup, PAT } from './testing';
import { inboxActions, summaryOf } from './leaves';

// Exact on purpose: a field added to either is a door out of someone's file, and has to be added here first.
describe('what leaves a file', () => {
  it('tells the index how many records there are, how their file looks and their team, and nothing else', () => {
    const details = {
      ...newDetails(),
      title: 'Designer',
      relation: 'Reports to you',
      email: 'priya@example.com',
    };
    expect(summaryOf(3, details)).toEqual({
      records: 3,
      colour: 'gold',
      hasContent: true,
      empty: true,
    });
    expect(summaryOf(0, { ...details, photo: 'img1', team: ' Web ' })).toEqual({
      records: 0,
      photo: 'img1',
      colour: 'gold',
      team: 'Web',
      hasContent: true,
      empty: true,
    });
  });
  it('gives the Inbox assigned actions alone, with nothing of the catchup they came from', () => {
    expect(inboxActions([heldCatchup()], 'team_1', 9, null)).toEqual([
      {
        elementId: 'r1',
        actionId: 'a1',
        elementLabel: 'Catchup',
        name: 'Move the launch',
        status: 'open',
        assigneeId: PAT,
        assignerId: 'user_owner',
        assignerName: 'Olive Owner',
        teamId: 'team_1',
        due: '2026-12-10',
        createdAt: 5,
        updatedAt: 9,
      },
    ]);
  });
  it('gives the Inbox nothing from a file that keeps its actions, and all of them where a board does not yet', () => {
    expect(inboxActions([heldCatchup()], 'team_1', 9, 'file')).toEqual([]);
    const board = { planId: 'p', board: 'b', column: 'c' };
    expect(inboxActions([heldCatchup()], 'team_1', 9, board)).toHaveLength(1);
  });
  it('says when one is done, and leaves out a day it hasn’t got', () => {
    const [row] = inboxActions(
      [
        heldCatchup({
          actions: [{ id: 'a1', text: 'x', due: null, doneOn: '2026-12-09', assignee: PAT }],
        }),
      ],
      null,
      9,
      null,
    );
    expect(row).toMatchObject({ status: 'done', teamId: null });
    expect(row).not.toHaveProperty('due');
  });
  it('keeps back a draft’s, another kind of record’s, and one assigned to someone without an account', () => {
    expect(inboxActions([heldCatchup({ draft: true })], null, 9, null)).toEqual([]);
    expect(
      inboxActions(
        [{ ...heldCatchup(), record: { kind: 'comment', date: '2026-01-01', text: 'x' } }],
        null,
        9,
        null,
      ),
    ).toEqual([]);
    expect(
      inboxActions(
        [
          heldCatchup({
            actions: [{ id: 'a', text: 'x', due: null, doneOn: null, assignee: 'guest1' }],
          }),
        ],
        null,
        9,
        null,
      ),
    ).toEqual([]);
  });
});
