import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { nodeItemSql } from '@liveworkspace/index-app/testing';
import { knowledgeKit } from '../routes/knowledge-test-kit';
import {
  agentSeenPersonSchemaStep,
  agentSeenSchemaStep,
  noteAgentSeen,
  seenAgents,
} from './agent-seen';
import { connectedAgents } from './connected-agents';

// Whose agent each connection is (docs/specs/030-knowledgebase/insights.md "Connected agents", Work Tracker 1697): the
// schema step that keeps the person, the note that writes it, and two agents of one name from two people.

describe('the person schema step (V52)', () => {
  it('adds the column once, keeps the rows there, and runs again harmlessly', () => {
    const raw = new DatabaseSync(':memory:');
    const sql = nodeItemSql(raw);
    const exec = (q: string) => sql.exec(q);
    agentSeenSchemaStep(exec);
    raw.exec(
      "INSERT INTO agent_seen (token_id, name, door, read_only, person_role, last_seen) VALUES ('t', 'Claude', 'mcp', 0, 'edit', 1)",
    );
    agentSeenPersonSchemaStep(exec);
    agentSeenPersonSchemaStep(exec);
    // No backfill: the row from before names nobody.
    expect(raw.prepare('SELECT token_id, person FROM agent_seen').all()).toEqual([
      { token_id: 't', person: null },
    ]);
  });
});

describe('noting the person', () => {
  it('keeps two agents of one name from two people apart, each with its own person', async () => {
    const kit = await knowledgeKit();
    // The room's tables are made by the first route that touches it.
    await kit.call('editor', 'GET', '/api/documents/kb/knowledge');
    const now = Date.now();
    const note = (tokenId: string, person: string | null) =>
      noteAgentSeen(
        kit.db.env,
        { tokenId, name: 'Claude Code', door: 'cli', readOnly: false, personRole: 'edit', person },
        now,
      );
    expect(await note('tok-a', 'user_a')).toBe(true);
    expect(await note('tok-b', 'user_b')).toBe(true);
    // Inside the hour and unchanged: nothing written. A changed person is written at once.
    expect(await note('tok-a', 'user_a')).toBe(false);
    expect(await note('tok-a', null)).toBe(true);
    expect(await note('tok-a', 'user_a')).toBe(true);
    const seen = await seenAgents(kit.db.env, now);
    expect(seen.map((s) => s.person).sort()).toEqual(['user_a', 'user_b']);
    const names = new Map([
      ['user_a', { name: 'Ann' }],
      ['user_b', { name: 'Ben', color: '#123456' }],
    ]);
    const agents = connectedAgents({
      seen,
      reads: [],
      titleOf: () => '',
      personOf: (id) => names.get(id),
    });
    expect(agents).toHaveLength(2);
    expect(new Set(agents.map((a) => a.id)).size).toBe(2);
    expect(agents.map((a) => a.person?.name).sort()).toEqual(['Ann', 'Ben']);
    expect(JSON.stringify(agents)).not.toMatch(/user_|tok-/);
    // Without a resolver nobody is named.
    expect(connectedAgents({ seen, reads: [], titleOf: () => '' })[0]).not.toHaveProperty('person');
  });
});
