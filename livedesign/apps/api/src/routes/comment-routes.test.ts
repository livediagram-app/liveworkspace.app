import { describeCommentRoutes } from '@liveworkspace/api-core/testing/comment-routes-suite';
import { afterEach, beforeEach, vi } from 'vitest';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import * as db from '../db';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';
import { resetProfiles, seedProfile } from '../test-profiles';
vi.mock('../accounts/profiles', async () =>
  (await import('../test-profiles')).fakeProfilesModule(),
);

let sql: SqliteD1;

beforeEach(() => {
  resetProfiles();
  seedProfile('owner', 'Webber', '#3b82f6');
  sql = sqliteD1();
  resetProfiles();
  seedProfile('owner', 'Webber', '#3b82f6');
  sql.sql.exec(`
    INSERT INTO test_designs (id, owner_id, name, shareable, saved_at, created_at)
      VALUES ('d1', 'owner', 'Payments', 1, 1, 1);
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Main', '{"elements":[]}', 1);
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('t2', 'Detail', '{"elements":[]}', 1);
    INSERT INTO design_tabs (design_id, tab_id, order_index, added_at) VALUES ('d1', 't1', 0, 1);
    INSERT INTO design_tabs (design_id, tab_id, order_index, added_at) VALUES ('d1', 't2', 1, 1);
    INSERT INTO test_share_links (code, design_id, role, level, tab_id, created_at) VALUES ('VIEW', 'd1', 'view', 'participate', NULL, 1);
    INSERT INTO test_share_links (code, design_id, role, level, tab_id, created_at) VALUES ('TAB2', 'd1', 'view', 'participate', 't2', 1);
    INSERT INTO test_share_links (code, design_id, role, tab_id, created_at) VALUES ('LOOK', 'd1', 'view', NULL, 1);
  `);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describeCommentRoutes({
  item: 'design',
  db,
  makeTestRouteContext,
  handleItems: handleDesigns,
  OWNER: 'owner',
  sql: () => sql,
  room: 'DESIGN_ROOM',
  setProfile: seedProfile,
});
