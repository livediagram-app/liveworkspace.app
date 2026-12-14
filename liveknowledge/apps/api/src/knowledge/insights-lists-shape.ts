// Insights' lists as the overview sends them (docs/specs/030-knowledgebase/insights.md "The cards"; Work Tracker 1701,
// 1702): the rows insights-lists.ts reads, each named by its page's title and its asker's name, a page no longer in the
// knowledgebase left out. No account id leaves here: a person is a name and a colour (insights-people.ts).
import type { KnowledgeOverviewResponse, KnowledgePersonShown } from '@liveknowledge/api-schema';
import {
  FAVOUR_PAGES,
  commentLine,
  type FollowedRow,
  type LikedRow,
  type OpenThreadRow,
  type WaitingApprovalRow,
} from './insights-lists';

type Lists = Pick<
  Required<KnowledgeOverviewResponse>,
  'openComments' | 'approvals' | 'mostLiked' | 'mostFollowed'
>;

export function insightsLists(read: {
  threads: readonly OpenThreadRow[];
  approvals: readonly WaitingApprovalRow[];
  liked: readonly LikedRow[];
  followed: readonly FollowedRow[];
  titles: ReadonlyMap<string, string>;
  people: ReadonlyMap<string, KnowledgePersonShown>;
}): Lists {
  const { threads, approvals, liked, followed, titles, people } = read;
  const named = <T extends { tab: string }>(rows: readonly T[]) =>
    rows.flatMap((row) => {
      const title = titles.get(row.tab);
      return title === undefined ? [] : [{ row, title }];
    });
  return {
    openComments: {
      total: threads[0]?.total ?? 0,
      threads: named(threads).map(({ row, title }) => ({
        tab: row.tab,
        title,
        id: row.id,
        line: commentLine(row.text),
        author: row.author?.trim() || 'Someone',
        ...(row.ai ? { ai: true as const } : {}),
        ...(row.agent ? { agent: row.agent } : {}),
        createdAt: row.createdAt,
        replies: Math.max(0, row.comments - 1),
      })),
    },
    approvals: {
      total: approvals[0]?.total ?? 0,
      pages: named(approvals).map(({ row, title }) => {
        const by = people.get(row.requestedBy);
        return {
          tab: row.tab,
          title,
          requestedAt: row.requestedAt,
          ...(by ? { by } : {}),
          ...(row.agent ? { agent: row.agent } : {}),
        };
      }),
    },
    mostLiked: named(liked)
      .map(({ row, title }) => ({ ...row, title }))
      .slice(0, FAVOUR_PAGES),
    mostFollowed: named(followed)
      .map(({ row, title }) => ({ tab: row.tab, title, followers: row.followers }))
      .slice(0, FAVOUR_PAGES),
  };
}
