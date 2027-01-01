import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handlePublicSite } from '../publishing/public-site';
import { notePageWrites } from '../knowledge/page-authors';
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import { knowledgeKit, OWNER, page, type Kit, type Who } from './knowledge-test-kit';

vi.mock('../person/profiles', () => import('../test-profiles'));
vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
  };
});
vi.mock('@liveknowledge/knowledge', async (original) => ({
  ...(await original<typeof import('@liveknowledge/knowledge')>()),
  publishingOffered: () => true,
}));

// page-surface.md "Who made the page": one guest is one disc however often they save, two guests of one name are two,
// and a guest's id, which is how they prove who they are, stays in the api.
const SAM = 'guest_2';
const OTHER_SAM = 'guest_3';
const NAME = 'guest:Sam Twin (Guest)';
const TAB = 'rollbacks';

type Stamp = { by: string; at: number; kind: string };
type Health = { created?: Stamp; updated?: Stamp; editors?: Stamp[] };

const relayed: string[] = [];
let kit: Kit;
beforeEach(async () => {
  clearTestProfiles();
  setTestProfile(OWNER, 'Olive Owner');
  setTestProfile(SAM, 'Sam Twin');
  setTestProfile(OTHER_SAM, 'Sam Twin');
  relayed.length = 0;
  kit = await knowledgeKit({
    DOCUMENT_ROOM: {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async (_input: RequestInfo, init?: RequestInit) => {
          if (typeof init?.body === 'string') relayed.push(init.body);
          return new Response(null, { status: 204 });
        },
      }),
    },
  } as never);
  await kit.call('editor', 'GET', '/api/documents/kb/knowledge');
  kit.db.sql.exec('DELETE FROM page_editors; DELETE FROM page_authors');
});
afterEach(() => vi.restoreAllMocks());

let words = 0;
const save = async (who: Who) => {
  words += 1;
  const res = await kit.call(who, 'PUT', `/api/documents/kb/tabs/${TAB}`, {
    ...page(TAB, 'Rollbacks', [
      { id: 'b2', type: 'paragraph', runs: [{ text: `Saved ${words}` }] },
    ]),
    parent: 'deploys',
  });
  expect(res.status).toBeLessThan(300);
  return res.text();
};
const health = async (who: Who = 'editor') =>
  (await kit.call(who, 'GET', `/api/documents/kb/pages/${TAB}/health`)).json<Health>();
const madeBy = async (who?: Who) => (await health(who)).editors?.map((e) => e.by);
const makes = (by: string, at = 1) => notePageWrites(kit.db.env, [TAB], { by, kind: 'human' }, at);
/** A save from before a guest's row was keyed by their id: by their name alone. */
const savedByName = (at: number, name = NAME) =>
  kit.db.sql
    .prepare(
      `INSERT INTO page_editors (tab, who, by, kind, agent, first_at, last_at) VALUES (?, ?, ?, 'human', NULL, ?, ?)`,
    )
    .run(TAB, name, name, at, at);

describe('who made the page, when guests did', () => {
  it('is one guest once, who made it and then saved it twice', async () => {
    await makes(SAM);
    await save('edit-link');
    await save('edit-link');
    expect(await madeBy()).toEqual([NAME]);
    expect((await health()).editors![0]!.at).toBe(1);
  });

  it('is two guests of one name twice, after its creator, in the order they first saved', async () => {
    await makes(OWNER);
    await save('edit-link');
    await save('page-edit-link');
    await save('edit-link');
    expect(await madeBy()).toEqual([OWNER, NAME, NAME]);
    // Updated By reads the name they saved under, as it did.
    expect((await health()).updated!.by).toBe(NAME);
  });

  it('keeps a guest one person under a new name, and under a write that brings no name', async () => {
    await save('edit-link');
    setTestProfile(SAM, 'Max Twin');
    await save('edit-link');
    expect(await madeBy()).toEqual(['guest:Max Twin (Guest)']);
    clearTestProfiles();
    await makes(SAM, 9);
    expect(await madeBy()).toEqual(['guest:Max Twin (Guest)']);
  });

  it('reads a page stored before with the name alone as the one guest of that name', async () => {
    // Made, and then saved: two rows, one person.
    await makes(SAM);
    savedByName(2);
    expect(await madeBy()).toEqual([NAME]);
    await save('edit-link');
    expect(await madeBy()).toEqual([NAME]);
    // A second of the name is still a second.
    await save('page-edit-link');
    expect(await madeBy()).toEqual([NAME, NAME]);
  });

  it('keeps the older row’s place, and one whose guest never came back', async () => {
    savedByName(1);
    savedByName(2, 'guest:Ada (Guest)');
    await makes(OWNER, 3);
    await save('edit-link');
    expect(await madeBy()).toEqual([NAME, 'guest:Ada (Guest)', OWNER]);
    expect((await health()).editors![0]!.at).toBe(1);
  });
});

describe('a guest’s id', () => {
  it('leaves the api on no path that says who made a page', async () => {
    const said: string[] = [];
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const)
      vi.spyOn(console, level).mockImplementation(
        (...args) => void said.push(JSON.stringify(args)),
      );
    await makes(SAM);
    const answers: Record<string, string> = {
      'the save': await save('edit-link'),
      'the second guest’s save': await save('page-edit-link'),
    };
    const ask = async (who: Who, path: string) => {
      const res = await kit.call(who, 'GET', `/api/documents/kb${path}`);
      answers[`${who} ${path}`] = await res.text();
      return res.status;
    };
    for (const who of ['editor', 'participant', 'viewer', 'link', 'edit-link', 'agent'] as const) {
      expect(await ask(who, `/pages/${TAB}/health`), who).toBe(200);
      await ask(who, '/knowledge');
      await ask(who, '');
      await ask(who, `/tabs/${TAB}`);
    }
    // What a change to the page's own fields tells everyone with it open.
    answers.verify = await (
      await kit.call('editor', 'POST', `/api/documents/kb/pages/${TAB}/verify`)
    ).text();
    const published = await kit.call('editor', 'PUT', '/api/documents/kb/publishing', {
      address: 'handbook',
      root: null,
      noindex: false,
      showWriters: true,
    });
    expect(published.status).toBe(200);
    for (const path of ['', '/rollbacks', '/search?q=saved', '/sitemap.xml']) {
      const request = new Request(`https://www.liveknowledge.app/kb/handbook${path}`);
      const res = await handlePublicSite(request, kit.db.env, () => {});
      answers[`published ${path}`] = await res.text();
    }
    answers['the published page as kept'] = JSON.stringify(
      kit.db.sql.prepare('SELECT * FROM published_pages').all(),
    );
    answers['the room'] = relayed.join('\n');
    answers['the log'] = said.join('\n');
    expect(JSON.parse(answers[`editor /pages/${TAB}/health`]!)).toMatchObject({
      editors: [{ by: NAME }, { by: NAME }],
    });
    expect(relayed.length).toBeGreaterThan(0);
    for (const [where, text] of Object.entries(answers))
      for (const id of [SAM, OTHER_SAM])
        expect(text.includes(id), `${where} holds ${id}`).toBe(false);
  });

  it('puts no more guests’ names on a published page than it did: one who made it, by their profile', async () => {
    await makes(SAM);
    await save('edit-link');
    setTestProfile(OTHER_SAM, 'Only Saved');
    await save('page-edit-link');
    await kit.call('editor', 'PUT', '/api/documents/kb/publishing', {
      address: 'handbook',
      root: null,
      noindex: false,
      showWriters: true,
    });
    const { writers } = kit.db.sql
      .prepare('SELECT writers FROM published_pages WHERE tab = ?')
      .get(TAB) as { writers: string };
    expect(JSON.parse(writers)).toEqual(['Sam Twin']);
  });
});
