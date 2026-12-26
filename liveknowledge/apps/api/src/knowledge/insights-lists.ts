// Insights' lists from what the room already keeps (docs/specs/030-knowledgebase/insights.md "The cards"; Work
// Tracker 1701, 1702): open comment threads and pages waiting for approval for Needs Attention, and the pages people
// react to and follow for Reading. Each is one bounded statement in the overview's one read, no request more; a page
// no longer in the knowledgebase is left out. Pure SQL over the room's tables: the route names the pages and people.
import { cutText } from '@liveknowledge/document';
import type { DocumentEnv } from '../types';

const DAY_MS = 86_400_000;
/** The most open threads, and waiting approvals, the read carries (each with its total). Safe range 10 to 200. */
export const ATTENTION_LIST_MAX = 50;
/** The most pages Most Liked and Most Followed ask for, before the route leaves out a page that is gone. */
const FAVOUR_ASKED = 10;
/** Most Liked counts reactions made in this many days. */
export const MOST_LIKED_DAYS = 30;
/** The pages Most Liked and Most Followed list. */
export const FAVOUR_PAGES = 5;
/** The longest first line an open comment shows. */
export const COMMENT_LINE_CHARS = 160;

export type OpenThreadRow = {
  tab: string;
  id: string;
  createdAt: number;
  text: string | null;
  author: string | null;
  ai: number | null;
  agent: string | null;
  comments: number;
  total: number;
};

/** The open comment threads of the knowledgebase's pages, the oldest first, each with only what its row shows out of
 *  the comments' JSON (the first comment's words, its writer and the number of comments), and how many in all. */
export async function openThreadsRead(
  env: DocumentEnv,
  documentId: string,
): Promise<OpenThreadRow[]> {
  const { results } = await env.DOCUMENT_DB.prepare(
    `SELECT th.tab AS tab, th.id AS id, th.created_at AS createdAt,
            substr(json_extract(th.comments, '$[0].text'), 1, 400) AS text,
            json_extract(th.comments, '$[0].authorName') AS author,
            json_extract(th.comments, '$[0].ai') AS ai,
            json_extract(th.comments, '$[0].agent') AS agent,
            json_array_length(th.comments) AS comments,
            COUNT(*) OVER () AS total
       FROM page_threads th JOIN document_tabs dt ON dt.tab_id = th.tab AND dt.document_id = ?
      WHERE th.resolved = 0 AND json_valid(th.comments)
      ORDER BY th.created_at, th.id LIMIT ${ATTENTION_LIST_MAX}`,
  )
    .bind(documentId)
    .all<OpenThreadRow>();
  return results ?? [];
}

export type WaitingApprovalRow = {
  tab: string;
  requestedAt: number;
  requestedBy: string;
  agent: string | null;
  total: number;
};

/** The pages waiting for approval, the longest waiting first (the `page_approvals_waiting` index), and how many. */
export async function waitingApprovalsRead(
  env: DocumentEnv,
  documentId: string,
): Promise<WaitingApprovalRow[]> {
  const { results } = await env.DOCUMENT_DB.prepare(
    `SELECT ap.tab AS tab, ap.requested_at AS requestedAt, ap.requested_by AS requestedBy,
            ap.requested_agent AS agent, COUNT(*) OVER () AS total
       FROM page_approvals ap JOIN document_tabs dt ON dt.tab_id = ap.tab AND dt.document_id = ?
      WHERE ap.state = 'pending'
      ORDER BY ap.requested_at, ap.tab LIMIT ${ATTENTION_LIST_MAX}`,
  )
    .bind(documentId)
    .all<WaitingApprovalRow>();
  return results ?? [];
}

export type LikedRow = { tab: string; reactions: number; emoji: string; emojiCount: number };

/** The pages with the most reactions made in the last MOST_LIKED_DAYS, most first (a tie the latest reacted to), each
 *  with its most used emoji (a tie the latest, then the emoji) and that emoji's count. */
export async function mostLikedRead(env: DocumentEnv, now: number): Promise<LikedRow[]> {
  const { results } = await env.DOCUMENT_DB.prepare(
    `WITH e AS (
       SELECT tab, emoji, COUNT(*) AS n, MAX(at) AS last FROM page_reactions WHERE at > ? GROUP BY tab, emoji
     ), r AS (
       SELECT tab, emoji, n, SUM(n) OVER (PARTITION BY tab) AS reactions, MAX(last) OVER (PARTITION BY tab) AS latest,
              ROW_NUMBER() OVER (PARTITION BY tab ORDER BY n DESC, last DESC, emoji) AS place
         FROM e
     )
     SELECT tab, reactions, emoji, n AS emojiCount FROM r WHERE place = 1
      ORDER BY reactions DESC, latest DESC, tab LIMIT ${FAVOUR_ASKED}`,
  )
    .bind(now - MOST_LIKED_DAYS * DAY_MS)
    .all<LikedRow>();
  return results ?? [];
}

export type FollowedRow = { tab: string; followers: number };

/** The pages the most people follow, either scope (the page alone, or with its subpages), most first, a tie the one
 *  followed most recently. */
export async function mostFollowedRead(env: DocumentEnv): Promise<FollowedRow[]> {
  const { results } = await env.DOCUMENT_DB.prepare(
    `SELECT tab, COUNT(*) AS followers FROM page_watchers GROUP BY tab
      ORDER BY followers DESC, MAX(at) DESC, tab LIMIT ${FAVOUR_ASKED}`,
  ).all<FollowedRow>();
  return results ?? [];
}

/** A comment's first line, cut to COMMENT_LINE_CHARS with an ellipsis. */
export function commentLine(text: string | null): string {
  const line =
    (text ?? '')
      .split('\n')
      .map((l) => l.trim())
      .find(Boolean) ?? '';
  return line.length > COMMENT_LINE_CHARS
    ? `${cutText(line, COMMENT_LINE_CHARS - 1).trimEnd()}…`
    : line;
}
