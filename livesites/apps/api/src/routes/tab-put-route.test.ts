import { describeTabSave } from '@liveworkspace/api-core/testing/tab-save-suite';
import { OWNER, tabSaveKit } from '@liveworkspace/api-core/testing/tab-save-kit';
import { describe, expect, it, vi } from 'vitest';
import { CHANGESET_MERGE_WINDOW_MS, tabSaveChangesHeader } from '@livesites/api-schema';
import { elementFingerprint, type Tab } from '@livesites/design';
import { bakerySite } from '@livesites/site-build/testing';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';

const kit = tabSaveKit({
  item: 'site',
  handleItems: handleSites,
  makeTestRouteContext,
  sqliteD1,
  shape: 'square',
  elementFingerprint,
});
const { itemWith, save } = kit;

describeTabSave(kit, {
  mergeWindowMs: CHANGESET_MERGE_WINDOW_MS,
  storeOf: (db) => (db as SqliteD1).env.SITE_DB,
  malformed: { shape: 'step', label: 5 },
  tokenRefusal:
    'Agents and scripts change a site by its pages and sections, never a whole tab: change_site, livesites site change, or POST /api/sites/D/tabs/t1/site',
  visitor: { owner: 'user_v', accountUserId: 'user_v', verifiedUserId: 'user_v' },
  workbenches: true,
  images: true,
  components: true,
  elementComments: true,
  pages: {
    changes: (before, after) => tabSaveChangesHeader(before as Tab, after as Tab),
    page: (id) => ({ id, orientation: 'landscape' }),
    articles: false,
  },
});

describe('the tab PUT', () => {
  it("never stores a Contact form's old setting, and hands it on as the writer's only once the save is let through", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await itemWith([]);
    const site = bakerySite();
    const contact = site.sections.find((s) => s.kind === 'contact')!;
    const plan = { kind: 'plan' as const, planId: 'p1', cardTypeId: 'lead', status: 'new' };
    Object.assign(contact, { sendTo: { ...plan, chosenBy: 'mallory' } });
    const noteOld = vi.fn();
    Object.assign(db.env, { ENQUIRIES: { noteOld } });
    expect((await save(db, [], { 'X-Allow-Empty': '1' }, { site })).status).toBe(200);
    const stored = db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string;
    expect(stored).toContain(contact.id);
    expect(stored).not.toContain('sendTo');
    expect(noteOld.mock.calls).toEqual([[contact.id, { ...plan, chosenBy: 'mallory' }, OWNER]]);
    // One that is refused (an empty tab over a full one) hands on nothing.
    noteOld.mockClear();
    db.sql
      .prepare(
        "UPDATE tabs SET element_count = 5, data = json_set(data, '$.elements', json('[{}]')), rev = rev + 1",
      )
      .run();
    expect((await save(db, [], {}, { site })).status).toBeGreaterThanOrEqual(400);
    expect(noteOld).not.toHaveBeenCalled();
  });
});
