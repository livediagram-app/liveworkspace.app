// Everything that leaves a person's file for the rest of the platform (livepeople/docs/specs/013-workspace/privacy.md).
// Closed by default: each function builds its answer from named fields, and `leaves.test.ts` fails when one is added.
import type { CollabActionInput, ItemSummary } from '@liveworkspace/index-client';
import { agreedIn, sourceWord, type PersonDetails } from '@livepeople/people';
import { isAccountId } from '@liveworkspace/auth-client';
import type { RecordDTO } from '@livepeople/api-schema';

/** What the Explorer and Search are told of a file, besides its name: how many records, their
 *  photo's id, file's colour and team, which the list beside a person draws, and that it isn't empty. A new
 *  person is someone's file from the first moment, so an unused one is never swept into the Trash. */
export const summaryOf = (
  records: number,
  { photo, style, team }: Pick<PersonDetails, 'photo' | 'style' | 'team'>,
): ItemSummary => ({
  records,
  ...(photo ? { photo } : {}),
  colour: style.colour,
  ...(team.trim() ? { team: team.trim() } : {}),
  hasContent: true,
  empty: true,
});

/** The Inbox rows: actions assigned to an account, each with its own text and the day it came from. One
 *  that became a card is on that board instead, and a file that keeps its actions sends none. */
export function inboxActions(
  rows: readonly (Pick<RecordDTO, 'id' | 'record'> & {
    addedAt: number;
    addedById: string;
    addedBy: { name: string };
  })[],
  teamId: string | null,
  now: number,
  actionsTo: PersonDetails['actionsTo'],
): CollabActionInput[] {
  if (actionsTo === 'file') return [];
  return rows.flatMap(({ id, record, addedAt, addedById, addedBy }) =>
    agreedIn(record)
      .filter(
        (action) => action.assignee !== null && isAccountId(action.assignee) && !action.sentTo,
      )
      .map((action) => ({
        elementId: id,
        actionId: action.id,
        elementLabel: sourceWord(record.kind),
        name: action.text,
        status: action.doneOn ? ('done' as const) : ('open' as const),
        assigneeId: action.assignee,
        assignerId: addedById,
        assignerName: addedBy.name,
        teamId,
        ...(action.due ? { due: action.due } : {}),
        createdAt: addedAt,
        updatedAt: now,
      })),
  );
}
