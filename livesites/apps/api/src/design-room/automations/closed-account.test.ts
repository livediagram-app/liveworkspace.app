import { describe, expect, it } from 'vitest';
import { sqliteD1 } from '../../test-sqlite-d1';
import { anonymiseDesign } from '../design-anonymise';

// liveworkspace/docs/specs/018-automations/automations.md "When an account closes": the wiring here; what is cleared is
// @liveworkspace/automations' (room/app/anonymise.ts).
describe("anonymiseDesign, a site's rules", () => {
  it('takes a closed account off the rules, the triggers that wait and the Audit Trail, once', async () => {
    const db = sqliteD1();
    const by = { id: 'user_gone', name: 'Gone Person', color: '#2563eb' };
    const stamp = { by, at: 1 };
    const put = (sql: string, body: object) => db.sql.prepare(sql).run(JSON.stringify(body));
    put("INSERT INTO automation_rules (id, body, enabled, position) VALUES ('r', ?, 1, 0)", {
      id: 'r',
      name: 'Tidy the Site',
      made: stamp,
      edited: stamp,
      replaced: stamp,
    });
    const event = { id: 'e', kind: 'manual', at: 1, by };
    put('INSERT INTO automation_queue (event, at) VALUES (?, 1)', event);
    put("INSERT INTO automation_waiting (id, rule_id, at, event) VALUES ('w', 'r', 1, ?)", event);
    put(
      "INSERT INTO automation_runs (id, rule_id, at, result, body) VALUES ('n', 'r', 1, 'done', ?)",
      {
        id: 'n',
        steps: [{ kind: 'trigger', text: 'Gone Person ran it', by }],
      },
    );
    expect(await anonymiseDesign(db.env, 'd1', 'user_gone')).toBe(4);
    for (const table of ['rules', 'queue', 'waiting', 'runs']) {
      const kept = JSON.stringify(db.sql.prepare(`SELECT * FROM automation_${table}`).all());
      expect(kept).toContain('Deleted account');
      expect(kept).not.toMatch(/user_gone|Gone Person/);
    }
    expect(await anonymiseDesign(db.env, 'd1', 'user_gone')).toBe(0);
  });
});
