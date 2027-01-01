import { describe, expect, it, vi } from 'vitest';
import { ANONYMISED_NAME, ANONYMISED_PERSON } from '@liveworkspace/index-app';
import { knowledgeKit } from '../routes/knowledge-test-kit';
import { anonymiseDocument } from './document-anonymise';

// A closed account (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an account"; docs/specs/
// 015-api/api.md "Owner-keyed data"): the knowledgebase's own rows about its pages keep no id or name of theirs,
// and a published page that named them as a writer is drawn again.
vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
  };
});

const CLOSED = 'user_p';
const GUEST = 'guest_p';
const OTHER = 'user_o';

describe('anonymiseDocument, the knowledgebase rows', () => {
  it("takes a closed account's id and name off every page row, and leaves everyone else's", async () => {
    const kit = await knowledgeKit();
    const { sql } = kit.db;
    sql.exec(`
      DELETE FROM page_authors; DELETE FROM page_editors; DELETE FROM page_approvals;
      DELETE FROM knowledge_email_marks; DELETE FROM published_dirty;
      INSERT INTO page_authors (tab, created_by, created_at, updated_by, updated_at)
        VALUES ('deploys', '${CLOSED}', 1, '${OTHER}', 2), ('rollbacks', '${OTHER}', 1, '${GUEST}', 2),
               ('holidays', '${OTHER}', 1, '${OTHER}', 2);
      INSERT INTO page_editors (tab, who, by, kind, agent, first_at, last_at) VALUES
        ('deploys', '${CLOSED}', '${CLOSED}', 'human', NULL, 1, 1),
        ('deploys', '${GUEST}', '${GUEST}', 'human', NULL, 2, 2),
        ('deploys', 'ai:Coding Agent', '${CLOSED}', 'ai', 'Coding Agent', 3, 3),
        ('deploys', 'ai:${CLOSED}:Coding Agent', '${CLOSED}', 'ai', 'Coding Agent', 5, 5),
        ('deploys', '${OTHER}', '${OTHER}', 'human', NULL, 4, 4),
        ('holidays', '${OTHER}', '${OTHER}', 'human', NULL, 1, 1),
        ('rollbacks', '${GUEST}', 'guest:Priya (Guest)', 'human', NULL, 1, 1),
        ('rollbacks', 'guest_other', 'guest:Priya (Guest)', 'human', NULL, 2, 2);
      INSERT INTO page_approvals (tab, state, requested_by, requested_at, decided_by, decided_at) VALUES
        ('deploys', 'pending', '${CLOSED}', 1, NULL, NULL),
        ('rollbacks', 'approved', '${OTHER}', 1, '${GUEST}', 2);
      INSERT INTO page_trash (tab_id, document_id, parent, order_index, trashed_at, trashed_by, trashed_by_name)
        VALUES ('holidays', 'kb', NULL, 0, 1, '${CLOSED}', 'Priya'), ('rollbacks', 'kb', NULL, 0, 1, '${OTHER}', 'Olu');
      INSERT INTO page_required_reading (tab, audience, people, set_by, set_at, asked_at)
        VALUES ('deploys', 'everyone', '[]', '${CLOSED}', 1, 1);
      INSERT INTO published_site (id, address, root, noindex, show_writers, published_by, published_at)
        VALUES (1, 'handbook', NULL, 0, 1, '${CLOSED}', 1);
      INSERT INTO published_pages (tab, address, parent, position, title, icon, description, html, text, writers, saved_at)
        VALUES ('deploys', 'deploys', NULL, 0, 'Deploys', NULL, '', '', 'x', '["Priya","Olu"]', 1),
               ('holidays', 'holidays', NULL, 1, 'Holidays', NULL, '', '', 'x', '["Olu"]', 1),
               ('rollbacks', 'rollbacks', NULL, 2, 'Rollbacks', NULL, '', '', 'x', '["Priya"]', 1);
      DELETE FROM published_dirty;
      INSERT INTO knowledge_email_marks (kind, key, at) VALUES
        ('review-owner', '${CLOSED}', 1), ('review-owner', '${OTHER}', 1),
        ('watch-digest', '${GUEST}', 1), ('watch-reach', '${CLOSED}', 1),
        ('reading-remind', 'deploys ${CLOSED}', 1), ('reading-remind', 'deploys ${OTHER}', 1),
        ('review-page', 'deploys', 1);
    `);

    await anonymiseDocument(kit.db.env, 'kb', CLOSED, [GUEST]);

    const rows = (query: string) => sql.prepare(query).all();
    expect(rows('SELECT tab, created_by, updated_by FROM page_authors ORDER BY tab')).toEqual([
      { tab: 'deploys', created_by: ANONYMISED_PERSON, updated_by: OTHER },
      { tab: 'holidays', created_by: OTHER, updated_by: OTHER },
      { tab: 'rollbacks', created_by: OTHER, updated_by: ANONYMISED_PERSON },
    ]);
    // The account and its guest on one page become one anonymised writer; an agent they ran keeps one row, its key
    // (which named them: page-editors.ts editorKey) naming the anonymised person, an old `ai:<name>` row folded in.
    expect(
      rows("SELECT who, by, kind FROM page_editors WHERE tab = 'deploys' ORDER BY who"),
    ).toEqual([
      { who: `ai:${ANONYMISED_PERSON}:Coding Agent`, by: ANONYMISED_PERSON, kind: 'ai' },
      { who: ANONYMISED_PERSON, by: ANONYMISED_PERSON, kind: 'human' },
      { who: OTHER, by: OTHER, kind: 'human' },
    ]);
    // A page they saved as a guest is theirs by its key, whatever name it shows; another guest of that name keeps theirs.
    expect(
      rows("SELECT who, by FROM page_editors WHERE tab = 'rollbacks' ORDER BY first_at"),
    ).toEqual([
      { who: ANONYMISED_PERSON, by: ANONYMISED_PERSON },
      { who: 'guest_other', by: 'guest:Priya (Guest)' },
    ]);
    expect(rows('SELECT tab, requested_by, decided_by FROM page_approvals ORDER BY tab')).toEqual([
      { tab: 'deploys', requested_by: ANONYMISED_PERSON, decided_by: null },
      { tab: 'rollbacks', requested_by: OTHER, decided_by: ANONYMISED_PERSON },
    ]);
    expect(
      rows('SELECT tab_id, trashed_by, trashed_by_name FROM page_trash ORDER BY tab_id'),
    ).toEqual([
      { tab_id: 'holidays', trashed_by: ANONYMISED_PERSON, trashed_by_name: ANONYMISED_NAME },
      { tab_id: 'rollbacks', trashed_by: OTHER, trashed_by_name: 'Olu' },
    ]);
    expect(rows('SELECT set_by FROM page_required_reading')).toEqual([
      { set_by: ANONYMISED_PERSON },
    ]);
    expect(rows('SELECT published_by FROM published_site')).toEqual([
      { published_by: ANONYMISED_PERSON },
    ]);
    // Only the published pages they wrote are drawn again.
    expect(rows('SELECT tab FROM published_dirty ORDER BY tab')).toEqual([
      { tab: 'deploys' },
      { tab: 'rollbacks' },
    ]);
    expect(rows('SELECT kind, key FROM knowledge_email_marks ORDER BY kind, key')).toEqual([
      { kind: 'reading-remind', key: `deploys ${OTHER}` },
      { kind: 'review-owner', key: OTHER },
      { kind: 'review-page', key: 'deploys' },
    ]);

    // Running it again changes nothing.
    expect(await anonymiseDocument(kit.db.env, 'kb', CLOSED, [GUEST])).toBe(0);
  });

  it('reaches a page in the Trash, whose comments would come back with it', async () => {
    const kit = await knowledgeKit();
    const { sql } = kit.db;
    const comment = { id: 'c1', text: 'Hi', authorId: CLOSED, authorName: 'Priya', ts: 1 };
    sql
      .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 'holidays'")
      .run(JSON.stringify({ elements: [{ id: 'e1', comments: [comment] }] }));
    sql.exec(`DELETE FROM document_tabs WHERE tab_id = 'holidays';
      INSERT INTO page_trash (tab_id, document_id, parent, order_index, trashed_at, trashed_by, trashed_by_name)
        VALUES ('holidays', 'kb', NULL, 0, 1, '${OTHER}', 'Olu');`);

    await anonymiseDocument(kit.db.env, 'kb', CLOSED, []);

    const { data } = sql.prepare("SELECT data FROM tabs WHERE id = 'holidays'").get() as {
      data: string;
    };
    const page = JSON.parse(data) as { elements: { comments: unknown[] }[] };
    expect(page.elements[0]!.comments[0]).toMatchObject({
      authorId: ANONYMISED_PERSON,
      authorName: ANONYMISED_NAME,
      text: 'Hi',
    });
    expect(await anonymiseDocument(kit.db.env, 'kb', CLOSED, [])).toBe(0);
  });

  it('takes them off Recent and forgets the agents they connected', async () => {
    const kit = await knowledgeKit();
    const { sql } = kit.db;
    sql.exec(`DELETE FROM page_activity; DELETE FROM agent_seen;
      INSERT INTO page_activity (tab, tab_name, kind, actor_id, actor_name, agent, first_at, at) VALUES
        ('deploys', 'Deploys', 'saved', '${CLOSED}', 'Priya', '', 1, 1),
        ('deploys', 'Deploys', 'saved', '${GUEST}', 'Pri', 'Claude', 2, 2),
        ('deploys', 'Deploys', 'saved', '${OTHER}', 'Olu', '', 3, 3);
      INSERT INTO agent_seen (token_id, name, door, person_role, last_seen, person) VALUES
        ('t1', 'Claude', 'mcp', 'edit', 1, '${CLOSED}'), ('t2', 'Claude', 'mcp', 'edit', 1, '${OTHER}');`);

    await anonymiseDocument(kit.db.env, 'kb', CLOSED, [GUEST]);

    expect(sql.prepare('SELECT actor_id, actor_name FROM page_activity ORDER BY at').all()).toEqual(
      [
        { actor_id: ANONYMISED_PERSON, actor_name: ANONYMISED_NAME },
        { actor_id: ANONYMISED_PERSON, actor_name: ANONYMISED_NAME },
        { actor_id: OTHER, actor_name: 'Olu' },
      ],
    );
    expect(sql.prepare('SELECT token_id FROM agent_seen').all()).toEqual([{ token_id: 't2' }]);
    expect(await anonymiseDocument(kit.db.env, 'kb', CLOSED, [GUEST])).toBe(0);
  });

  it('takes them off the courses they made, asked for, wrote questions in or sign off', async () => {
    const kit = await knowledgeKit();
    const { sql } = kit.db;
    const signOff = { style: 'sign_off', signer: CLOSED, signerName: 'Priya', what: 'A deploy' };
    sql.exec(`
      INSERT INTO courses (id, title, asked_by, asked_at, created_by, created_at, updated_at)
        VALUES ('c1', 'Deploying', '${GUEST}', 1, '${CLOSED}', 1, 1),
               ('c2', 'Holidays', '${OTHER}', 1, '${OTHER}', 1, 1);
      INSERT INTO course_questions (id, course, step, position, prompt, body, author, created_at)
        VALUES ('q1', 'c1', 's1', 0, 'Done?', '${JSON.stringify(signOff)}',
                '{"kind":"person","id":"${CLOSED}"}', 1);`);

    await anonymiseDocument(kit.db.env, 'kb', CLOSED, [GUEST]);

    expect(sql.prepare('SELECT id, asked_by, created_by FROM courses ORDER BY id').all()).toEqual([
      { id: 'c1', asked_by: ANONYMISED_PERSON, created_by: ANONYMISED_PERSON },
      { id: 'c2', asked_by: OTHER, created_by: OTHER },
    ]);
    const q = sql.prepare('SELECT body, author FROM course_questions').get() as {
      body: string;
      author: string;
    };
    expect(JSON.parse(q.body)).toEqual({
      ...signOff,
      signer: ANONYMISED_PERSON,
      signerName: ANONYMISED_NAME,
    });
    expect(JSON.parse(q.author)).toEqual({ kind: 'person', id: ANONYMISED_PERSON });
    expect(await anonymiseDocument(kit.db.env, 'kb', CLOSED, [GUEST])).toBe(0);
  });
});
