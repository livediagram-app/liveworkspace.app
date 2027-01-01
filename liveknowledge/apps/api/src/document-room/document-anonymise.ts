// A closed account's name off a document that outlives them (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an
// account"): the index tells the app which documents name them (POST /api/internal/people/:id/purge), and each document's
// Durable Object runs this over what it stores, with @liveworkspace/index-app's anonymiseJsonText: the comments and
// assignments in each tab's elements and articles and in its versions, the changesets they wrote and the versions
// that name them, the email claims they sent, the knowledgebase's own rows about its pages (threads, reactions,
// watches, reading, courses, authors, writers, approvals, the page Trash and the pages in it, the site's publisher,
// the emails' marks), and the document's owner when it was their team document. Only rows that mention them are read
// and rewritten, in one batch; running it again changes nothing.
//
// The person is every id they had: the account's and the guests merged into it (the door's `guests`, Work Tracker
// 1241), so what they left as a guest reads Deleted account as theirs does. Their comment reactions are found by the
// reaction person the room stamps on each (`reactionPersonFor`, docs/specs/012-collaboration/comment-reactions.md).
//
// The room's side is every room's (@liveworkspace/index-app room/storage/anonymise.ts); this names the document's tables
// and the rows only it keeps.

import {
  ANONYMISED_NAME,
  ANONYMISED_PERSON,
  isAnySql,
  mentionsAnySql,
} from '@liveworkspace/index-app';
import { anonymiseRules } from '@liveworkspace/automations/room';
import { clearSnapshotAuthors } from '@liveworkspace/snapshots/server';
import {
  anonymiseRoom,
  type AnonymiseContext,
} from '@liveworkspace/index-app/room/storage/anonymise';
import { anonymiseNamedVersions } from '../db/named-versions';
import type { DocumentEnv } from '../types';

// The page threads at each page's foot (docs/specs/030-knowledgebase/page-comments.md), stored beside the tabs and not
// in them: their comments, and who started each thread. Every row is this knowledgebase's.
async function pageThreadWrites(
  db: D1Database,
  ctx: AnonymiseContext,
): Promise<D1PreparedStatement[]> {
  const pageThreads = await db
    .prepare(
      `SELECT tab, id, comments, created_by FROM page_threads
        WHERE ${mentionsAnySql('comments', '?1')} OR ${isAnySql('created_by', '?2')}`,
    )
    .bind(ctx.needles, ctx.idList)
    .all<{ tab: string; id: string; comments: string; created_by: string }>();
  return (pageThreads.results ?? []).flatMap((thread) => {
    const comments = ctx.rewrite(thread.comments);
    const startedBy = ctx.ids.includes(thread.created_by) ? ANONYMISED_PERSON : thread.created_by;
    if (comments === null && startedBy === thread.created_by) return [];
    return [
      db
        .prepare('UPDATE page_threads SET comments = ?, created_by = ? WHERE tab = ? AND id = ?')
        .bind(comments ?? thread.comments, startedBy, thread.tab, thread.id),
    ];
  });
}

// The pages in the page Trash: they keep their body and have no link row, so the room's own pass over the tabs never
// meets them, and a page put back inside its 30 days came back with the person's comments and assignments still
// naming them.
async function trashedPageWrites(
  db: D1Database,
  ctx: AnonymiseContext,
): Promise<D1PreparedStatement[]> {
  const { results } = await db
    .prepare(
      `SELECT t.id, t.data, t.rev FROM tabs t JOIN page_trash p ON p.tab_id = t.id
        WHERE ${mentionsAnySql('t.data', '?1')}
          AND NOT EXISTS (SELECT 1 FROM document_tabs l WHERE l.tab_id = t.id)`,
    )
    .bind(ctx.needles)
    .all<{ id: string; data: string; rev: number }>();
  return (results ?? []).flatMap((tab) => {
    const data = ctx.rewrite(tab.data);
    return data === null
      ? []
      : [
          db
            .prepare('UPDATE tabs SET data = ?, rev = ? WHERE id = ? AND rev = ?')
            .bind(data, tab.rev + 1, tab.id, tab.rev),
        ];
  });
}

// Courses' questions (courses.md): who wrote one, and a Sign-off's signer, by id and by name.
async function courseQuestionWrites(
  db: D1Database,
  ctx: AnonymiseContext,
): Promise<D1PreparedStatement[]> {
  const { results } = await db
    .prepare(
      `SELECT id, body, author FROM course_questions
        WHERE ${mentionsAnySql('body', '?1')} OR ${mentionsAnySql('author', '?1')}`,
    )
    .bind(ctx.needles)
    .all<{ id: string; body: string; author: string }>();
  return (results ?? []).flatMap((q) => {
    const body = ctx.rewrite(q.body);
    const author = ctx.rewrite(q.author);
    return body === null && author === null
      ? []
      : [
          db
            .prepare('UPDATE course_questions SET body = ?, author = ? WHERE id = ?')
            .bind(body ?? q.body, author ?? q.author, q.id),
        ];
  });
}

// The knowledgebase's own rows about its pages, beside the page threads.
function knowledgeWrites(db: D1Database, { idList }: AnonymiseContext): D1PreparedStatement[] {
  return [
    // Their reactions on pages (docs/specs/030-knowledgebase/page-reactions.md): a tap, not content, so they go.
    db.prepare(`DELETE FROM page_reactions WHERE ${isAnySql('person')}`).bind(idList),
    // Their watches (docs/specs/030-knowledgebase/watching.md): nobody is left to tell.
    db.prepare(`DELETE FROM page_watchers WHERE ${isAnySql('person')}`).bind(idList),
    // Their I've Read This marks, and their place on any page's chosen list (required-reading.md "What it is").
    db.prepare(`DELETE FROM page_read_confirmations WHERE ${isAnySql('person')}`).bind(idList),
    db
      .prepare(
        `UPDATE page_required_reading SET
               people = (SELECT json_group_array(value) FROM json_each(page_required_reading.people)
                          WHERE value NOT IN (SELECT value FROM json_each(?1)))
             WHERE EXISTS (SELECT 1 FROM json_each(page_required_reading.people) WHERE value IN (SELECT value FROM json_each(?1)))`,
      )
      .bind(idList),
    // Their course answers, finished pages and starts, and their place on any course's chosen list (courses.md
    // "Agents build, people answer").
    db.prepare(`DELETE FROM course_answers WHERE ${isAnySql('person')}`).bind(idList),
    db.prepare(`DELETE FROM course_step_done WHERE ${isAnySql('person')}`).bind(idList),
    db.prepare(`DELETE FROM course_learners WHERE ${isAnySql('person')}`).bind(idList),
    db
      .prepare(
        `UPDATE courses SET
               people = (SELECT json_group_array(value) FROM json_each(courses.people)
                          WHERE value NOT IN (SELECT value FROM json_each(?1)))
             WHERE EXISTS (SELECT 1 FROM json_each(courses.people) WHERE value IN (SELECT value FROM json_each(?1)))`,
      )
      .bind(idList),
    // Who made a course and who last asked its audience to complete it.
    db
      .prepare(
        `UPDATE courses SET
               created_by = CASE WHEN ${isAnySql('created_by', '?2')} THEN ?1 ELSE created_by END,
               asked_by = CASE WHEN ${isAnySql('asked_by', '?2')} THEN ?1 ELSE asked_by END
             WHERE ${isAnySql('created_by', '?2')} OR ${isAnySql('asked_by', '?2')}`,
      )
      .bind(ANONYMISED_PERSON, idList),
    // And who they were in what changed on watched pages: their ids and their names leave the updates.
    db
      .prepare(
        `UPDATE watch_updates SET
               actor_ids = (SELECT json_group_array(value) FROM json_each(watch_updates.actor_ids)
                             WHERE value NOT IN (SELECT value FROM json_each(?1))),
               actors = (SELECT json_group_array(json(value)) FROM json_each(watch_updates.actors)
                          WHERE json_extract(value, '$.id') NOT IN (SELECT value FROM json_each(?1)))
             WHERE EXISTS (SELECT 1 FROM json_each(watch_updates.actor_ids) WHERE value IN (SELECT value FROM json_each(?1)))`,
      )
      .bind(idList),
    // Who made and last changed each page (page-authors.ts) and everyone who wrote it (page-editors.ts): the stamp
    // stays, naming the anonymised person. A published page that shows them as a writer is drawn again first, so the
    // public site drops their name at its next read (published-snapshot.ts nameWriters). Their ids and an id they had
    // as a guest can land on one page's row: OR REPLACE keeps one. An agent's key names the person it acts for
    // (page-editors.ts editorKey), so it is rewritten too, and a guest's row is theirs by its key, whatever name it
    // shows.
    db
      .prepare(
        `INSERT OR IGNORE INTO published_dirty (tab)
               SELECT DISTINCT e.tab FROM page_editors e JOIN published_pages p ON p.tab = e.tab
                WHERE ${isAnySql('e.by', '?1')} OR ${isAnySql('e.who', '?1')}`,
      )
      .bind(idList),
    db
      .prepare(
        `UPDATE OR REPLACE page_editors SET who = CASE WHEN kind = 'ai' THEN 'ai:' || ?1 || ':' || COALESCE(agent, '') ELSE ?1 END, by = ?1
              WHERE ${isAnySql('by', '?2')} OR ${isAnySql('who', '?2')}`,
      )
      .bind(ANONYMISED_PERSON, idList),
    db
      .prepare(
        `UPDATE page_authors SET
               created_by = CASE WHEN ${isAnySql('created_by', '?2')} THEN ?1 ELSE created_by END,
               updated_by = CASE WHEN ${isAnySql('updated_by', '?2')} THEN ?1 ELSE updated_by END
             WHERE ${isAnySql('created_by', '?2')} OR ${isAnySql('updated_by', '?2')}`,
      )
      .bind(ANONYMISED_PERSON, idList),
    // A page's approval as Home's Waiting for Your Approval reads it (page-approvals.ts), which mirrors the field in
    // the tab rewritten above.
    db
      .prepare(
        `UPDATE page_approvals SET
               requested_by = CASE WHEN ${isAnySql('requested_by', '?2')} THEN ?1 ELSE requested_by END,
               decided_by = CASE WHEN ${isAnySql('decided_by', '?2')} THEN ?1 ELSE decided_by END
             WHERE ${isAnySql('requested_by', '?2')} OR ${isAnySql('decided_by', '?2')}`,
      )
      .bind(ANONYMISED_PERSON, idList),
    // Recent's log of what they did (page-activity.ts), and the agents they connected, whose tokens went with the
    // account (agent-seen.ts).
    db
      .prepare(
        `UPDATE page_activity SET actor_id = ?1, actor_name = ?2 WHERE ${isAnySql('actor_id', '?3')}`,
      )
      .bind(ANONYMISED_PERSON, ANONYMISED_NAME, idList),
    db.prepare(`DELETE FROM agent_seen WHERE ${isAnySql('person')}`).bind(idList),
    // Who put a page in the Trash, by id and by name (page-trash.ts).
    db
      .prepare(
        `UPDATE page_trash SET trashed_by = ?1, trashed_by_name = ?2 WHERE ${isAnySql('trashed_by', '?3')}`,
      )
      .bind(ANONYMISED_PERSON, ANONYMISED_NAME, idList),
    // Who made a page Required Reading (page-reading.ts); the chosen list was cleared of them above.
    db
      .prepare(`UPDATE page_required_reading SET set_by = ?1 WHERE ${isAnySql('set_by', '?2')}`)
      .bind(ANONYMISED_PERSON, idList),
    // Who published the site (published-snapshot.ts); never shown on it.
    db
      .prepare(
        `UPDATE published_site SET published_by = ?1 WHERE ${isAnySql('published_by', '?2')}`,
      )
      .bind(ANONYMISED_PERSON, idList),
    // The emails' marks kept by person (email-marks.ts): their Review Due day, their watch digest and reach checks,
    // and each Required Reading reminder (`<page> <person>`). Nobody is left to email.
    db
      .prepare(
        `DELETE FROM knowledge_email_marks
              WHERE (kind IN ('review-owner', 'watch-digest', 'watch-reach') AND ${isAnySql('key', '?1')})
                 OR (kind = 'reading-remind'
                     AND EXISTS (SELECT 1 FROM json_each(?1) j
                                  WHERE substr(knowledge_email_marks.key, -length(j.value) - 1) = ' ' || j.value))`,
      )
      .bind(idList),
  ];
}

export function anonymiseDocument(
  env: DocumentEnv,
  documentId: string,
  personId: string,
  guestIds: readonly string[] = [],
): Promise<number> {
  const db = env.DOCUMENT_DB;
  return anonymiseRoom({
    db,
    clearSnapshotAuthors,
    itemId: documentId,
    personId,
    guestIds,
    ...anonymiseRules(env, db, async (ctx) => [
      ...(await trashedPageWrites(db, ctx)),
      ...(await pageThreadWrites(db, ctx)),
      ...(await courseQuestionWrites(db, ctx)),
      ...knowledgeWrites(db, ctx),
    ]),
    // The versions they wrote and hold (docs/specs/006-document/version-history.md), then the named versions' (VH24).
    // A document snapshot's body is the owner's file, and stays.
    versions: (ctx) =>
      anonymiseNamedVersions(env, {
        needles: ctx.needles,
        mentionsSql: mentionsAnySql('c.data'),
        rewrite: ctx.rewrite,
      }),
  });
}
