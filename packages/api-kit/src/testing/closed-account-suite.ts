// liveworkspace/docs/specs/018-automations/automations.md "When an account closes": each product's wiring of it; what is
// cleared is @liveworkspace/automations' (room/app/anonymise.ts).
import type { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';

export function describeClosedAccountRules<Env>(f: {
  sqliteD1: () => { env: Env; sql: Pick<DatabaseSync, 'prepare'> };
  /** The room's `anonymise…`: how many rows it cleared. */
  anonymise: (env: Env, itemId: string, ownerId: string) => Promise<number>;
}): void {
  describe('a closed account and the rules', () => {
    it('takes a closed account off the rules, the triggers that wait and the Audit Trail, once', async () => {
      const db = f.sqliteD1();
      const by = { id: 'user_gone', name: 'Gone Person', color: '#2563eb' };
      const stamp = { by, at: 1 };
      const put = (sql: string, body: object) => db.sql.prepare(sql).run(JSON.stringify(body));
      put("INSERT INTO automation_rules (id, body, enabled, position) VALUES ('r', ?, 1, 0)", {
        id: 'r',
        name: 'Tidy',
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
      expect(await f.anonymise(db.env, 'd1', 'user_gone')).toBe(4);
      for (const table of ['rules', 'queue', 'waiting', 'runs']) {
        const kept = JSON.stringify(db.sql.prepare(`SELECT * FROM automation_${table}`).all());
        expect(kept).toContain('Deleted account');
        expect(kept).not.toMatch(/user_gone|Gone Person/);
      }
      expect(await f.anonymise(db.env, 'd1', 'user_gone')).toBe(0);
    });
  });
}
