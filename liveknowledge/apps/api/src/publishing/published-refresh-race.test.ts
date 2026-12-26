// A change that lands while the published snapshot is being drawn (blueprint publishing.md P10): the refresh waits on
// the network for writers' names, and what it is about to clear must not take the change's mark with it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { knowledgeKit, type Kit } from '../routes/knowledge-test-kit';
import { handlePublicSite } from './public-site';

let meanwhile: (() => unknown) | null = null;
vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
  };
});
vi.mock('../person/profiles', async (original) => ({
  ...(await original<typeof import('../person/profiles')>()),
  getParticipants: async () => {
    const run = meanwhile;
    meanwhile = null;
    await run?.();
    return new Map();
  },
}));

afterEach(() => {
  meanwhile = null;
});

const PUBLISHING = '/api/documents/kb/publishing';
const publish = (kit: Kit, over: object = {}) =>
  kit.call('editor', 'PUT', PUBLISHING, {
    address: 'handbook',
    root: null,
    noindex: false,
    showWriters: true,
    ...over,
  });
const read = async (kit: Kit, path: string) => {
  const res = await handlePublicSite(
    new Request(`https://www.liveknowledge.app${path}`),
    kit.db.env,
    () => {},
  );
  return { status: res.status, text: await res.text() };
};
const rename = (kit: Kit, name: string) =>
  kit.call('editor', 'PUT', '/api/documents/kb/tabs/holidays/name', { name });

describe('a change while the snapshot is drawn', () => {
  it('shows a page renamed meanwhile at the next read', async () => {
    const kit = await knowledgeKit();
    await publish(kit);
    await rename(kit, 'Days Off');
    meanwhile = () => rename(kit, 'Time Away');
    await read(kit, '/kb/handbook');
    expect(meanwhile).toBeNull();
    expect((await read(kit, '/kb/handbook')).text).toContain('Time Away');
  });

  it('shows the newest name when a later read finished first', async () => {
    const kit = await knowledgeKit();
    await publish(kit);
    await rename(kit, 'Days Off');
    // While the first read waits, the page is renamed and a second read draws it and clears its mark.
    meanwhile = async () => {
      await rename(kit, 'Time Away');
      await read(kit, '/kb/handbook');
    };
    await read(kit, '/kb/handbook');
    expect(meanwhile).toBeNull();
    const now = (await read(kit, '/kb/handbook')).text;
    expect(now).toContain('Time Away');
    expect(now).not.toContain('Days Off');
  });

  it('takes a page put in the Trash meanwhile off the site at the next read', async () => {
    const kit = await knowledgeKit();
    await publish(kit);
    await rename(kit, 'Days Off');
    meanwhile = () => kit.db.sql.exec("DELETE FROM document_tabs WHERE tab_id = 'holidays'");
    await read(kit, '/kb/handbook');
    expect(meanwhile).toBeNull();
    expect((await read(kit, '/kb/handbook/days-off')).status).toBe(404);
    expect((await read(kit, '/kb/handbook')).text).not.toContain('Days Off');
  });

  it('never puts back what a publish of one section, or an Unpublish, took off meanwhile', async () => {
    const kit = await knowledgeKit();
    await publish(kit);
    await rename(kit, 'Days Off');
    meanwhile = () => publish(kit, { root: 'deploys' });
    await read(kit, '/kb/handbook');
    expect(meanwhile).toBeNull();
    expect((await read(kit, '/kb/handbook/days-off')).status).toBe(404);

    await publish(kit);
    await rename(kit, 'Leave');
    meanwhile = () => kit.call('editor', 'DELETE', PUBLISHING);
    await read(kit, '/kb/handbook');
    expect(kit.db.sql.prepare('SELECT count(*) AS n FROM published_pages').get()).toEqual({ n: 0 });
  });
});
