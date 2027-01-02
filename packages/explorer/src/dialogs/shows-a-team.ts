// Files that are private notes about someone (livemanage's people), and what is said before one goes into a team
// (livemanage/docs/specs/013-workspace/sharing.md "Before it is shared").

import { isPrivateFile, type Item } from '@liveworkspace/index-client';
import { isOwnSpace, isSharedSpace, spacesHere } from '@liveworkspace/ui/own-space';
import { isolated } from '../quoted';

type Place = { teamId: string | null };

/** The reader's own space is named by null or by its id. */
const isSamePlace = (a: string | null, b: string | null) =>
  a === b || (isOwnSpace(spacesHere(), a) && isOwnSpace(spacesHere(), b));

/** Whether moving this file there shows a private record to people who couldn't open it. */
export const showsATeam = (item: Pick<Item, 'app' | 'teamId'>, to: Place): boolean =>
  isPrivateFile(item.app) &&
  isSharedSpace(spacesHere(), to.teamId) &&
  !isSamePlace(item.teamId ?? null, to.teamId);

/** How many records the index says are in the file, or null where it doesn't know. */
export const recordsIn = (item: { summary?: Item['summary'] }): number | null => {
  const records = item.summary?.records;
  return typeof records === 'number' && records > 0 ? records : null;
};

const howMuch = (records: number | null) =>
  records === null
    ? 'everything'
    : records === 1
      ? 'the 1 record'
      : `all ${records.toLocaleString()} records`;

const WHOLE_FILE =
  'every catchup and how it felt, private notes, performance, reviews, meetings, journeys, actions and comments, past and future.';

/** What a pass to a person's file opens, said above the button that makes one. */
export const passShows = (name: string, records: number | null) => ({
  lead: `Whoever opens a pass sees ${howMuch(records)} about ${isolated(name)}:`,
  rest: `${WHOLE_FILE} They must sign in first, and nothing tells ${isolated(name)}.`,
});

/** The one sentence said wherever a person is about to go into a team. */
export const teamWillSee = (name: string, team: string, records: number | null) =>
  `Everyone in ${isolated(team)}, now and in future, will see ${howMuch(records)} about ${isolated(name)}: ${WHOLE_FILE}`;

/** The same, for a folder holding some. */
export const folderWillShow = (people: number, team: string) =>
  `${people === 1 ? '1 person goes' : `${people.toLocaleString()} people go`} with it. Everyone in ${isolated(team)}, now and in future, will see everything about ${people === 1 ? 'them' : 'each of them'}: ${WHOLE_FILE}`;

/** The same, for a space of the reader's own holding some, before anyone is added to it. */
export const OWN_SPACE_WILL_SHOW = `It holds people. Whoever you add sees everything about each of them: ${WHOLE_FILE}`;
