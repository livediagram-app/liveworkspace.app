import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  PageLabelsResponse,
  KnowledgeLabelChangeResponse,
  KnowledgeLabelsResponse,
  KnowledgePageReadResponse,
  KnowledgePagesResponse,
  KnowledgeSearchResponse,
} from '@liveknowledge/api-schema';
import { MAX_KNOWLEDGEBASE_LABELS, MAX_PAGE_LABELS } from '@liveknowledge/document';
import { fakeClaude, knowledgeKit, PAGES, type Kit, type Who } from './knowledge-test-kit';

// Page labels (docs/specs/030-knowledgebase/page-surface.md "Page labels", search-and-ask.md "By label"): the
// knowledgebase's labels kept once beside its Review Period, a page carrying their ids, and search, Ask and the
// agents' reads scoped by them.
vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const LABELS = '/api/documents/kb/labels';
// Deploys and Rollbacks are Engineering's; Holidays is People's.
const LABELLED = PAGES.map((p) => ({
  ...p,
  labels: p.id === 'holidays' ? ['lbl_people'] : ['lbl_eng'],
}));

async function labelledKit(base = {}): Promise<Kit> {
  const kit = await knowledgeKit(base, LABELLED);
  for (const [id, name] of [
    ['lbl_eng', 'Engineering'],
    ['lbl_people', 'People'],
  ] as const) {
    const res = await kit.call('editor', 'POST', LABELS, { id, name });
    if (res.status !== 201) throw new Error(`label: ${res.status}`);
  }
  return kit;
}

const labelsOf = async (kit: Kit, who: Who = 'viewer') =>
  (await (await kit.call(who, 'GET', LABELS)).json<KnowledgeLabelsResponse>()).labels;
const tabRows = (kit: Kit) =>
  JSON.stringify(kit.db.sql.prepare('SELECT id, data, rev, updated_at FROM tabs').all());

describe('GET labels', () => {
  it('lists none for a knowledgebase without, for every role that reads it', async () => {
    const kit = await knowledgeKit();
    for (const who of ['editor', 'participant', 'viewer', 'link', 'agent-read-only'] as const)
      expect(await labelsOf(kit, who)).toEqual([]);
  });

  it('lists the labels most used first, each with its page count', async () => {
    const kit = await labelledKit();
    expect(await labelsOf(kit)).toEqual([
      { id: 'lbl_eng', name: 'Engineering', colour: 'blue', pages: 2 },
      { id: 'lbl_people', name: 'People', colour: 'green', pages: 1 },
    ]);
    const read = await (
      await kit.call('viewer', 'GET', '/api/documents/kb')
    ).json<{
      document: { knowledgeSettings: unknown; tabs: { id: string; labels?: string[] }[] };
    }>();
    expect(read.document.knowledgeSettings).toMatchObject({ reviewEvery: 90 });
    expect(read.document.tabs.find((t) => t.id === 'holidays')?.labels).toEqual(['lbl_people']);
  });

  it('is closed to a link confined to one page and to a stranger', async () => {
    const kit = await knowledgeKit();
    for (const who of ['page-link', 'stranger'] as const)
      expect((await kit.call(who, 'GET', LABELS)).status).toBe(403);
  });
});

describe('changing labels', () => {
  it.each(['editor', 'participant'] as const)(
    '%s makes, renames, recolours and deletes one',
    async (who) => {
      const kit = await knowledgeKit();
      const made = await kit.call(who, 'POST', LABELS, { name: '  Onboarding ' });
      expect(made.status).toBe(201);
      const { label } = await made.json<KnowledgeLabelChangeResponse>();
      expect(label).toMatchObject({ name: 'Onboarding', colour: 'blue' });
      expect(label!.id).toMatch(/^lbl_[0-9a-z]{10}$/);
      const renamed = await kit.call(who, 'PUT', `${LABELS}/${label!.id}`, {
        name: 'New Starters',
        colour: '#AA00CC',
      });
      expect(await renamed.json<KnowledgeLabelChangeResponse>()).toEqual({
        label: { id: label!.id, name: 'New Starters', colour: '#aa00cc' },
        labels: [{ id: label!.id, name: 'New Starters', colour: '#aa00cc' }],
      });
      const gone = await kit.call(who, 'DELETE', `${LABELS}/${label!.id}`);
      expect(await gone.json<KnowledgeLabelChangeResponse>()).toEqual({ labels: [] });
      expect(await labelsOf(kit)).toEqual([]);
    },
  );

  it.each(['viewer', 'link', 'agent-read-only', 'viewer-agent'] as const)(
    'refuses %s',
    async (who) => {
      const kit = await labelledKit();
      expect((await kit.call(who, 'POST', LABELS, { name: 'Sales' })).status).toBe(403);
      expect((await kit.call(who, 'PUT', `${LABELS}/lbl_eng`, { name: 'X' })).status).toBe(403);
      expect((await kit.call(who, 'DELETE', `${LABELS}/lbl_eng`)).status).toBe(403);
      expect(await labelsOf(kit)).toHaveLength(2);
    },
  );

  it('refuses each bad change by name, writing nothing', async () => {
    const kit = await labelledKit();
    const status = async (method: string, path: string, body?: unknown) => {
      const res = await kit.call('editor', method, path, body);
      return [res.status, (await res.json<{ error: string }>()).error];
    };
    expect(await status('POST', LABELS, { name: 'engineering' })).toEqual([
      409,
      'label_name_taken',
    ]);
    expect(await status('POST', LABELS, { name: '' })).toEqual([400, 'invalid_label_name']);
    expect(await status('POST', LABELS, { name: 'X', colour: 'navy' })).toEqual([
      400,
      'invalid_label_colour',
    ]);
    expect(await status('POST', LABELS, { name: 'X', id: 'no spaces' })).toEqual([
      400,
      'invalid_label_id',
    ]);
    expect(await status('POST', LABELS, [1])).toEqual([400, 'invalid_body']);
    expect(await status('PUT', `${LABELS}/lbl_eng`, {})).toEqual([400, 'invalid_body']);
    expect(await status('PUT', `${LABELS}/lbl_eng`, { name: 'People' })).toEqual([
      409,
      'label_name_taken',
    ]);
    expect(await status('PUT', `${LABELS}/lbl_none`, { name: 'Y' })).toEqual([
      404,
      'unknown_label',
    ]);
    expect(await status('DELETE', `${LABELS}/lbl_none`)).toEqual([404, 'unknown_label']);
    expect((await kit.call('editor', 'PATCH', `${LABELS}/lbl_eng`, {})).status).toBe(405);
    expect((await kit.call('editor', 'DELETE', LABELS)).status).toBe(405);
    expect((await kit.call('editor', 'GET', `${LABELS}/lbl_eng`)).status).toBe(405);
    expect((await labelsOf(kit)).map((l) => l.name)).toEqual(['Engineering', 'People']);
  });

  it('holds at most 100 labels', async () => {
    const kit = await knowledgeKit();
    for (let n = 0; n < MAX_KNOWLEDGEBASE_LABELS; n++)
      await kit.call('editor', 'POST', LABELS, { name: `Label ${n}`, colour: 'red' });
    const res = await kit.call('editor', 'POST', LABELS, { name: 'One More' });
    expect([res.status, (await res.json<{ error: string }>()).error]).toEqual([409, 'label_limit']);
  });

  it('renames and deletes in one write, rewriting no page however many carry it', async () => {
    const kit = await labelledKit();
    const before = tabRows(kit);
    await kit.call('editor', 'PUT', `${LABELS}/lbl_eng`, { name: 'Platform' });
    await kit.call('editor', 'DELETE', `${LABELS}/lbl_people`);
    expect(tabRows(kit)).toBe(before);
    const { page } = await (
      await kit.call('agent', 'GET', '/api/documents/kb/pages/holidays')
    ).json<KnowledgePageReadResponse>();
    expect(page.labels).toBeUndefined();
    const deploys = await (
      await kit.call('agent', 'GET', '/api/documents/kb/pages/deploys')
    ).json<KnowledgePageReadResponse>();
    expect(deploys.page.labels).toEqual(['Platform']);
  });

  it('keeps the labels when the Review Period changes, and the period when the labels do', async () => {
    const kit = await labelledKit();
    await kit.call('editor', 'PUT', '/api/documents/kb/knowledge-settings', { reviewEvery: 30 });
    expect(await labelsOf(kit)).toHaveLength(2);
    await kit.call('editor', 'POST', LABELS, { name: 'Sales' });
    const settings = await (
      await kit.call('viewer', 'GET', '/api/documents/kb/knowledge-settings')
    ).json<{ knowledgeSettings: { reviewEvery: number; labels: unknown[] } }>();
    expect(settings.knowledgeSettings.reviewEvery).toBe(30);
    expect(settings.knowledgeSettings.labels).toHaveLength(3);
  });

  it('tells every open editor in the document-meta op, with the labels', async () => {
    const relayed: string[] = [];
    const rooms = {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async (_url: string, init?: RequestInit) => {
          if (typeof init?.body === 'string') relayed.push(init.body);
          return new Response(null, { status: 204 });
        },
      }),
    };
    const kit = await knowledgeKit({ DOCUMENT_ROOM: rooms } as never);
    relayed.length = 0;
    await kit.call('participant', 'POST', LABELS, { id: 'lbl_x', name: 'Sales', colour: 'pink' });
    const metas = relayed.join('\n');
    expect(metas).toContain('"kind":"document-meta"');
    expect(metas).toContain('"labels":[{"id":"lbl_x","name":"Sales","colour":"pink"}]');
  });
});

describe('reads by label', () => {
  const search = async (kit: Kit, query: string, who: Who = 'viewer') => {
    const res = await kit.call(who, 'GET', `/api/documents/kb/search?${query}`);
    return res.status === 200
      ? (await res.json<KnowledgeSearchResponse>()).results.map((r) => r.tab)
      : [res.status, (await res.json<{ error: string; message: string }>()).message];
  };

  it('searches only the pages carrying any of the labels, by id or by name', async () => {
    const kit = await labelledKit();
    expect(new Set(await search(kit, 'q=deploy'))).toEqual(new Set(['deploys', 'rollbacks']));
    expect(await search(kit, 'q=deploy&labels=people')).toEqual([]);
    expect(new Set(await search(kit, 'q=deploy&labels=lbl_people,ENGINEERING'))).toEqual(
      new Set(['deploys', 'rollbacks']),
    );
    expect(await search(kit, 'q=december&labels=People')).toEqual(['holidays']);
    expect(await search(kit, 'q=deploy&labels=Sales')).toEqual([
      400,
      'No label is called "Sales". Labels here: Engineering, People.',
    ]);
  });

  it('records no question for a scoped search that found nothing', async () => {
    const kit = await labelledKit();
    await search(kit, 'q=deploy&labels=People', 'agent-stored');
    expect(kit.db.sql.prepare('SELECT * FROM questions').all()).toEqual([]);
  });

  it('says a knowledgebase with no labels has none', async () => {
    const kit = await knowledgeKit();
    expect(await search(kit, 'q=deploy&labels=Engineering')).toEqual([
      400,
      'This knowledgebase has no labels.',
    ]);
  });

  it("lists an agent the pages of a label, each row with its labels' names", async () => {
    const kit = await labelledKit();
    const all = await (
      await kit.call('agent', 'GET', '/api/documents/kb/pages')
    ).json<KnowledgePagesResponse>();
    expect(all.pages.map((p) => [p.tab, 'labels' in p ? p.labels : undefined])).toEqual([
      ['deploys', ['Engineering']],
      ['rollbacks', ['Engineering']],
      ['holidays', ['People']],
    ]);
    const people = await (
      await kit.call('agent', 'GET', '/api/documents/kb/pages?labels=people')
    ).json<KnowledgePagesResponse>();
    expect(people.pages.map((p) => p.tab)).toEqual(['holidays']);
    expect((await kit.call('agent', 'GET', '/api/documents/kb/pages?labels=x')).status).toBe(400);
  });

  it('answers a question only from the pages of its labels, and records no gap for it', async () => {
    const claude = fakeClaude('<answer>Nothing here says.</answer><gap>When do we deploy?</gap>');
    vi.stubGlobal('fetch', claude.fetch);
    const kit = await labelledKit({ AI_KEY_SECRET: 'test-ai-key-secret' });
    await kit.call('editor', 'PUT', '/api/documents/kb/ai/key', {
      key: 'sk-ant-test-0123456789abcdefghij-4f2a',
    });
    const res = await kit.call('viewer', 'POST', '/api/documents/kb/ask', {
      question: 'When do we deploy on Tuesdays?',
      labels: ['People'],
    });
    expect(res.status).toBe(200);
    await res.text();
    const sent = claude.sent.at(-1)!.body;
    expect(sent).not.toContain('Tuesdays after the morning standup');
    expect(kit.db.sql.prepare('SELECT * FROM questions').all()).toEqual([]);
    const refused = await kit.call('viewer', 'POST', '/api/documents/kb/ask', {
      question: 'When?',
      labels: ['Sales'],
    });
    expect([refused.status, (await refused.json<{ error: string }>()).error]).toEqual([
      400,
      'unknown_label',
    ]);
  });
});

// An agent labels pages as a person does (docs/specs/024-agents/knowledgebase-for-agents.md "Labels for agents", Work
// Tracker 1679): by name, making the labels the knowledgebase lacks, at every AI Editing level, never a Viewer's.
describe('labels on a page by name', () => {
  const labelPage = (kit: Kit, who: Who, body: unknown, tab = 'holidays') =>
    kit.call(who, 'PUT', `/api/documents/kb/pages/${tab}/labels`, body);
  const pageLabels = async (kit: Kit, tab = 'holidays') =>
    (
      await (
        await kit.call('editor', 'GET', `/api/documents/kb/pages/${tab}`)
      ).json<KnowledgePageReadResponse>()
    ).page.labels;
  // The page's body without its labels: its writing and everything else.
  const writingOf = (kit: Kit, tab = 'holidays') => {
    const row = kit.db.sql.prepare('SELECT data FROM tabs WHERE id = ?').get(tab) as {
      data: string;
    };
    const { labels: _labels, ...rest } = JSON.parse(row.data) as Record<string, unknown>;
    return JSON.stringify(rest);
  };

  it.each(['suggest', 'unverified', 'any'] as const)(
    'puts labels on and takes them off under %s, making those it lacks, writing nothing else',
    async (aiEditing) => {
      const kit = await knowledgeKit({}, LABELLED, { aiEditing });
      await kit.call('editor', 'POST', LABELS, { id: 'lbl_people', name: 'People' });
      const writing = writingOf(kit);
      const res = await labelPage(kit, 'agent-stored', { add: ['people', 'Vegan', 'Breakfast'] });
      expect(res.status).toBe(200);
      const answer = await res.json<PageLabelsResponse>();
      expect(answer).toMatchObject({
        page: { id: 'holidays', title: 'Holidays' },
        labels: ['People', 'Vegan', 'Breakfast'],
      });
      expect(answer.made.map((l) => [l.name, l.colour])).toEqual([
        ['Vegan', 'green'],
        ['Breakfast', 'orange'],
      ]);
      expect(await pageLabels(kit)).toEqual(['People', 'Vegan', 'Breakfast']);
      const off = await labelPage(kit, 'agent-stored', { remove: ['VEGAN'] });
      expect((await off.json<PageLabelsResponse>()).labels).toEqual(['People', 'Breakfast']);
      expect((await labelsOf(kit)).map((l) => [l.name, l.pages])).toEqual([
        ['Breakfast', 1],
        ['People', 1],
        ['Vegan', 0],
      ]);
      expect(writingOf(kit)).toBe(writing);
    },
  );

  it.each(['editor', 'participant', 'agent', 'participant-agent'] as const)(
    'lets %s label',
    async (who) => {
      const kit = await labelledKit();
      const res = await labelPage(kit, who, { add: ['Engineering'] });
      expect(res.status).toBe(200);
      expect(await pageLabels(kit)).toEqual(['People', 'Engineering']);
    },
  );

  it.each(['viewer', 'link', 'agent-read-only', 'viewer-agent', 'page-edit-link'] as const)(
    'refuses %s, writing nothing',
    async (who) => {
      const kit = await labelledKit();
      const res = await labelPage(
        kit,
        who,
        { add: ['Sales'] },
        who === 'page-edit-link' ? 'rollbacks' : 'holidays',
      );
      expect(res.status).toBe(403);
      expect(await labelsOf(kit)).toHaveLength(2);
      expect(await pageLabels(kit)).toEqual(['People']);
    },
  );

  it('refuses each bad edit in words, writing nothing', async () => {
    const kit = await labelledKit();
    const refusal = async (body: unknown) => {
      const res = await labelPage(kit, 'agent', body);
      const { error, message } = await res.json<{ error: string; message: string }>();
      return [res.status, error, message];
    };
    expect(await refusal({ remove: ['Sales'] })).toEqual([
      404,
      'unknown_label',
      'No label is called "Sales". Labels here: Engineering, People.',
    ]);
    expect(await refusal({ add: ['Fish, Chips'] })).toEqual([
      400,
      'invalid_label_name',
      '"Fish, Chips": A label\'s name is 1 to 40 characters, with no comma.',
    ]);
    for (const body of [
      {},
      { add: [] },
      { add: 'Vegan' },
      { add: [1] },
      [1],
      { remove: Array(101).fill('x') },
    ])
      expect((await refusal(body))[1]).toBe('invalid_body');
    const many = Array.from({ length: MAX_PAGE_LABELS }, (_, i) => `Tag ${i}`);
    expect(await refusal({ add: many })).toEqual([
      409,
      'page_label_limit',
      `A page carries at most ${MAX_PAGE_LABELS} labels. "Holidays" has 1, and this adds ${MAX_PAGE_LABELS}: take one off first.`,
    ]);
    // One it carries already adds nothing, and one taken off is said.
    expect((await refusal({ add: ['People', ...many] }))[2]).toContain(
      `"Holidays" has 1, and this adds ${MAX_PAGE_LABELS}: take one off first.`,
    );
    expect((await refusal({ remove: ['People'], add: [...many, 'More', 'Most'] }))[2]).toContain(
      `"Holidays" has 1, and this takes off 1 and adds ${MAX_PAGE_LABELS + 2}: take 2 off first.`,
    );
    expect(
      (await kit.call('agent', 'POST', `/api/documents/kb/pages/holidays/labels`, {})).status,
    ).toBe(405);
    expect((await labelPage(kit, 'agent', { add: ['X'] }, 'nowhere')).status).toBe(404);
    expect(await labelsOf(kit)).toHaveLength(2);
    expect(await pageLabels(kit)).toEqual(['People']);
  });

  it('refuses a label past the hundred the knowledgebase holds', async () => {
    const kit = await knowledgeKit();
    for (let n = 0; n < MAX_KNOWLEDGEBASE_LABELS; n++)
      await kit.call('editor', 'POST', LABELS, { name: `Label ${n}`, colour: 'red' });
    const res = await labelPage(kit, 'agent', { add: ['One More'] });
    expect([res.status, (await res.json<{ error: string }>()).error]).toEqual([409, 'label_limit']);
  });

  it("merges into the labels as stored, keeping a person's made since the request's read", async () => {
    const kit = await labelledKit();
    // The person's label lands between the agent's read of the knowledgebase and its write.
    kit.db.sql.exec(
      'UPDATE document SET knowledge_settings = json_set(knowledge_settings, \'$.labels[#]\', json(\'{"id":"lbl_late","name":"Late","colour":"red"}\'))',
    );
    await labelPage(kit, 'agent', { add: ['Vegan'] });
    expect((await labelsOf(kit)).map((l) => l.name).sort()).toEqual([
      'Engineering',
      'Late',
      'People',
      'Vegan',
    ]);
    const settings = await (
      await kit.call('viewer', 'GET', '/api/documents/kb/knowledge-settings')
    ).json<{ knowledgeSettings: { reviewEvery: number } }>();
    expect(settings.knowledgeSettings.reviewEvery).toBe(90);
  });

  it('says the label it made when the page changed meanwhile and the write goes again', async () => {
    const sql: { exec: (text: string) => void }[] = [];
    // The room hears of the new label before the page is written: a person's edit to the page lands just then.
    const rooms = {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async (_url: string, init?: RequestInit) => {
          if (typeof init?.body === 'string' && init.body.includes('"kind":"document-meta"'))
            sql.pop()?.exec("UPDATE tabs SET rev = rev + 1 WHERE id = 'holidays'");
          return new Response(null, { status: 204 });
        },
      }),
    };
    const kit = await knowledgeKit({ DOCUMENT_ROOM: rooms } as never);
    sql.push(kit.db.sql);
    const warned = vi.spyOn(console, 'warn');
    const answer = await (
      await labelPage(kit, 'agent', { add: ['Vegan'] })
    ).json<PageLabelsResponse>();
    expect(warned).toHaveBeenCalledWith('[knowledge] page labels stale-retry', expect.anything());
    expect(answer.labels).toEqual(['Vegan']);
    expect(answer.made.map((l) => l.name)).toEqual(['Vegan']);
  });

  it('tells every open editor of the label made and of the page', async () => {
    const relayed: string[] = [];
    const rooms = {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async (_url: string, init?: RequestInit) => {
          if (typeof init?.body === 'string') relayed.push(init.body);
          return new Response(null, { status: 204 });
        },
      }),
    };
    const kit = await knowledgeKit({ DOCUMENT_ROOM: rooms } as never);
    relayed.length = 0;
    await labelPage(kit, 'agent', { add: ['Vegan'] });
    const ops = relayed.join('\n');
    expect(ops).toContain('"kind":"document-meta"');
    expect(ops).toContain('"kind":"tab-meta"');
    expect(ops).toMatch(/"patch":\{"labels":\["lbl_[0-9a-z]{10}"\]\}/);
  });
});

describe('a knowledgebase made with its labels', () => {
  it('keeps the labels a create carries, and the pages carrying them', async () => {
    const kit = await knowledgeKit();
    const res = await kit.call('agent', 'POST', '/api/documents', {
      id: 'recipes',
      name: 'Recipes',
      knowledgeSettings: { labels: [{ id: 'lbl_veg', name: 'Vegan', colour: 'green' }] },
      tabs: [{ id: 'soup', name: 'Soup', elements: [], labels: ['lbl_veg'] }],
    });
    expect(res.status).toBeLessThan(300);
    const { labels } = await (
      await kit.call('agent', 'GET', '/api/documents/recipes/labels')
    ).json<KnowledgeLabelsResponse>();
    expect(labels).toEqual([{ id: 'lbl_veg', name: 'Vegan', colour: 'green', pages: 1 }]);
  });
});
