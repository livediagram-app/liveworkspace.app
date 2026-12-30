// GET form-link with a grant and no caller (docs/specs/015-api/api.md "grant (read; changes need edit)"): how livesites
// lists a plan's forms in Connect Content, asking with the person's index grant alone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormLinkResponse } from '@liveplanner/api-schema';
import type { PlanGrant } from '../index-service';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { stubFormIndex } from '../forms/test-form-index';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

let sql: SqliteD1;

async function ask(method: string, door: string, level: PlanGrant['level'] | null) {
  const res = await handleProjects(
    makeTestRouteContext(method, `/api/projects/d1/tabs/ftab/${door}`, {
      env: sql.env,
      owner: null,
      grant: level && ({ item: 'd1', level, tab: null, shareCode: null } as PlanGrant),
      ...(method === 'PUT' ? { body: { open: false } } : {}),
    }),
  );
  return { status: res.status, body: await res.json<FormLinkResponse>() };
}

afterEach(() => vi.unstubAllGlobals());

beforeEach(() => {
  sql = sqliteD1(stubFormIndex().env);
  const run = (q: string) => sql.sql.prepare(q).run();
  run(
    `INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at) VALUES ('d1', 'owner', 'Ops', 1, 1, 1)`,
  );
  run(
    `INSERT INTO tabs (id, name, data, updated_at) VALUES ('ftab', 'Bug Report', '{"kind":"form","elements":[],"form":{"v":1,"heading":"Bug","sections":[]}}', 1)`,
  );
  run(`INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('d1', 'ftab', 0, 1)`);
  run(
    `INSERT INTO form_links (code, project_id, tab_id, open, created_at) VALUES ('CODE', 'd1', 'ftab', 1, 1)`,
  );
});

describe('a form link read with a grant alone', () => {
  it('gives an Editor the code, and a Participant or a Viewer only that it is published', async () => {
    const edit = await ask('GET', 'form-link', 'edit');
    expect(edit.status).toBe(200);
    expect(edit.body).toMatchObject({ link: { code: 'CODE', open: true }, unseen: 0 });
    for (const level of ['participate', 'view'] as const) {
      const seen = await ask('GET', 'form-link', level);
      expect([seen.status, seen.body.link?.code]).toEqual([200, '']);
    }
  });

  it('refuses a caller with no grant, and every door that acts as someone', async () => {
    expect([403, 404]).toContain((await ask('GET', 'form-link', null)).status);
    for (const [method, door] of [
      ['POST', 'form-link'],
      ['PUT', 'form-link'],
      ['DELETE', 'form-link'],
      ['POST', 'form-seen'],
      ['POST', 'form-preview'],
    ] as const)
      expect((await ask(method, door, 'edit')).status, `${method} ${door}`).toBe(400);
  });
});
