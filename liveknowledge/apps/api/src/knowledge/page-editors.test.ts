import { describe, expect, it } from 'vitest';
import { knowledgeKit } from '../routes/knowledge-test-kit';
import { editorKey, pageEditorStatement, readPageEditors } from './page-editors';

// docs/specs/030-knowledgebase/page-surface.md "Who made the page" (Work Tracker 1888): two people's agents of one name
// are two writers, each its owner's; a row from before they were keyed by owner folds into its owner's newer one.

describe('page editors', () => {
  it('keys an agent by the person it acts for and its name, a person by their id', () => {
    expect(editorKey({ kind: 'ai', by: 'user_a', agent: 'Claude' })).toBe('ai:user_a:Claude');
    expect(editorKey({ kind: 'ai', by: 'user_a', agent: null })).toBe('ai:user_a:');
    expect(editorKey({ kind: 'human', by: 'user_a' })).toBe('user_a');
  });

  it("keeps two people's Claude on one page apart, each with its owner and when it first wrote", async () => {
    const kit = await knowledgeKit();
    await kit.call('editor', 'GET', '/api/documents/kb/knowledge');
    const env = kit.db.env;
    const write = (by: string, at: number) =>
      pageEditorStatement(env, 'fresh', { kind: 'ai', by, agent: 'Claude' }, at).run();
    await write('user_ada', 1);
    await write('user_ben', 2);
    await write('user_ada', 3);
    expect(await readPageEditors(env, 'fresh')).toEqual([
      { by: 'user_ada', at: 1, kind: 'ai', agent: 'Claude' },
      { by: 'user_ben', at: 2, kind: 'ai', agent: 'Claude' },
    ]);
  });

  it('folds an old `ai:<name>` row into its owner’s newer row, with no migration', async () => {
    const kit = await knowledgeKit();
    await kit.call('editor', 'GET', '/api/documents/kb/knowledge');
    const env = kit.db.env;
    kit.db.sql
      .prepare(
        `INSERT INTO page_editors (tab, who, by, kind, agent, first_at, last_at)
         VALUES ('fresh', 'ai:Claude', 'user_ben', 'ai', 'Claude', 1, 1)`,
      )
      .run();
    await pageEditorStatement(
      env,
      'fresh',
      { kind: 'ai', by: 'user_ben', agent: 'Claude' },
      5,
    ).run();
    await pageEditorStatement(
      env,
      'fresh',
      { kind: 'ai', by: 'user_ada', agent: 'Claude' },
      6,
    ).run();
    expect(await readPageEditors(env, 'fresh')).toEqual([
      { by: 'user_ben', at: 1, kind: 'ai', agent: 'Claude' },
      { by: 'user_ada', at: 6, kind: 'ai', agent: 'Claude' },
    ]);
  });
});
