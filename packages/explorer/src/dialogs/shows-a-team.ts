// Files that are private notes about someone (livepeople's people), and what is said before one goes into a team
// (livepeople/docs/specs/013-workspace/sharing.md "Before it is shared").

import type { Item } from '@liveworkspace/index-client';
import { isolated } from '../quoted';

type Place = { teamId: string | null };

/** Whether moving this file there shows a private record to people who couldn't open it. */
export const showsATeam = (item: Pick<Item, 'app' | 'teamId'>, to: Place): boolean =>
  item.app === 'livepeople' && to.teamId !== null && to.teamId !== item.teamId;

/** How many records the index says are in the file, or null where it doesn't know. */
export const recordsIn = (item: Pick<Item, 'summary'>): number | null => {
  const records = item.summary?.records;
  return typeof records === 'number' && records > 0 ? records : null;
};

/** The one sentence said wherever a person is about to go into a team. */
export const teamWillSee = (name: string, team: string, records: number | null) =>
  `Everyone in ${isolated(team)}, now and in future, will see ${
    records === null
      ? 'everything'
      : records === 1
        ? 'the 1 record'
        : `all ${records.toLocaleString()} records`
  } about ${isolated(name)}: every catchup and how it felt, private notes, performance, reviews, meetings and comments, past and future.`;
