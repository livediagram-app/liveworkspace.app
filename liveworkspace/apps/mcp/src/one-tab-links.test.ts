// A share link to one tab (liveworkspace/docs/specs/021-mcp/mcp.md "A link to one tab"), through every app's own tools
// over its real api routes: the tab reads, and changes as the link's role allows, by the item's id and by the link's
// address; a second tab stays hidden, and naming it or anything on it is refused as something unknown is.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AppId } from './apps';
import {
  HIDDEN,
  ITEM,
  NOWHERE,
  OPEN,
  loadApp,
  oneTabWorld,
  wordsWithout,
  type Level,
  type World,
} from './testing/one-tab-kit';

// The PNG renderer, which plain node cannot load.
vi.mock('@liveworkspace/mcp-kit/render', () => ({ svgToPngBase64: async () => 'AAAA' }));

afterEach(() => vi.restoreAllMocks());

/** Loads the app before a block's tests, so none of them spends its own 5 s on it. */
const loadsFirst = (app: AppId) => beforeAll(() => loadApp(app), 60_000);

const LEVELS: Level[] = ['view', 'participate', 'edit'];
const EMPTY = { elements: [] };

async function ok(world: World, name: string, args: Record<string, unknown> = {}, address = false) {
  const answer = await world.tool(name, args, address);
  expect(answer.isError, `${name}: ${answer.text}`).toBe(false);
  return answer.text;
}

/** `hidden` is refused, in the words something unknown is refused in. */
async function refusedAlike(
  world: World,
  name: string,
  args: (given: string) => Record<string, unknown>,
  hidden: string,
) {
  const real = await world.tool(name, args(hidden));
  const unknown = await world.tool(name, args(NOWHERE));
  expect(real.isError, `${name}: ${real.text}`).toBe(true);
  expect(wordsWithout(real, hidden), name).toBe(wordsWithout(unknown, NOWHERE));
}

const box = (id: string, label: string) => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 200,
  height: 100,
  label,
});

type Row = { id: string; ref: string; title: string };
type Thread = { id: string };

/** A plan whose `OPEN` tab holds a Sheet and one Plan card with a thread, and whose hidden tab holds the same and a
 *  board, which shows every card. */
async function planWorld() {
  const world = await oneTabWorld('liveplanner', { open: EMPTY, hidden: EMPTY });
  for (const [tabId, title, cell] of [
    [OPEN.id, 'Budget', 'Rent'],
    [HIDDEN.id, 'Salaries', 'Bonus'],
  ] as const)
    await ok(world, 'add_sheet', { tabId, title, rows: [[cell, '1200']] });
  await ok(world, 'change_card_types', { changes: [{ op: 'add', name: 'Job' }] });
  await ok(world, 'add_board', { tabId: HIDDEN.id, title: 'Hush', columns: ['To Do', 'Done'] });
  await ok(world, 'change_items', {
    changes: ['Open job', 'Hidden job'].map((title) => ({
      op: 'add',
      title,
      type: 'job',
      status: 'To Do',
    })),
  });
  const { items } = JSON.parse(await ok(world, 'list_items')) as { items: Row[] };
  const card = items.find((i) => i.title === 'Open job')!;
  const hiddenCard = items.find((i) => i.title === 'Hidden job')!;
  const tab = world.sql.prepare('SELECT data FROM tabs WHERE id = ?').get(OPEN.id)!;
  const { elements } = JSON.parse(tab.data as string) as { elements: unknown[] };
  const planCard = { ...box('card-1', ''), shape: 'plan-card', planCard: { itemId: card.id } };
  world.sql
    .prepare(
      "UPDATE tabs SET data = json_set(data, '$.elements', json(?)), rev = rev + 1 WHERE id = ?",
    )
    .run(JSON.stringify([...elements, planCard]), OPEN.id);
  await ok(world, 'change_threads', {
    changes: [
      { op: 'start', item: card.ref, text: 'Seen by all' },
      { op: 'start', item: hiddenCard.ref, text: 'Between us' },
    ],
  });
  const threadOf = async (item: string) =>
    (JSON.parse(await ok(world, 'list_threads', { item })) as { threads: Thread[] }).threads[0]!.id;
  const sheets = JSON.parse(await ok(world, 'list_sheets')) as {
    sheets: { id: string; title: string }[];
  };
  return {
    ...world,
    card,
    hiddenCard,
    thread: await threadOf(card.ref),
    hiddenThread: await threadOf(hiddenCard.ref),
    hiddenSheet: sheets.sheets.find((s) => s.title === 'Salaries')!.id,
  };
}

const write = { changes: [{ op: 'set', at: 'A2', rows: [['Travel']] }] };
const SECRETS = [HIDDEN.name, 'Salaries', 'Bonus', 'Hush', 'Hidden job', 'Between us'];
const keepsQuiet = (text: string) => {
  for (const secret of SECRETS) expect(text).not.toContain(secret);
};

describe('a plan’s one tab', () => {
  loadsFirst('liveplanner');

  it.each(LEVELS)('reads through every reading tool, on a %s link', async (level) => {
    const plan = await planWorld();
    plan.asOneTab(level);
    for (const address of [false, true]) {
      const read = async (name: string, args: Record<string, unknown> = {}) => {
        const text = await ok(plan, name, args, address);
        keepsQuiet(text);
        return text;
      };
      expect(await read('read_project')).toContain(OPEN.name);
      expect(await read('read_project')).not.toContain(HIDDEN.id);
      expect(await read('list_sheets')).toContain('Budget');
      expect(await read('read_sheet', { sheet: 'Budget' })).toContain('Rent');
      expect(await read('list_items')).toContain('Open job');
      expect(await read('list_threads')).toContain('Seen by all');
      expect(await read('list_threads', { item: plan.card.ref })).toContain('Seen by all');
    }
  });

  it.each([
    { level: 'view', takesPart: false, edits: false },
    { level: 'participate', takesPart: true, edits: false },
    { level: 'edit', takesPart: true, edits: true },
  ] as const)('changes as a $level link allows', async ({ level, takesPart, edits }) => {
    const plan = await planWorld();
    plan.asOneTab(level);
    const may = async (allowed: boolean, name: string, args: Record<string, unknown>) => {
      const answer = await plan.tool(name, args);
      expect(!answer.isError, `${name}: ${answer.text}`).toBe(allowed);
      keepsQuiet(answer.text);
    };
    await may(takesPart, 'change_sheet', { sheet: 'Budget', ...write });
    expect((await plan.tool('read_sheet', { sheet: 'Budget' })).text.includes('Travel')).toBe(
      takesPart,
    );
    await may(takesPart, 'change_items', {
      changes: [{ op: 'set', item: plan.card.ref, fields: { title: 'Open job, renamed' } }],
    });
    await may(takesPart, 'change_threads', {
      changes: [{ op: 'reply', thread: plan.thread, text: 'Noted' }],
    });
    await may(takesPart, 'change_threads', {
      changes: [{ op: 'start', item: plan.card.ref, text: 'Another' }],
    });
    await may(edits, 'add_sheet', { tabId: OPEN.id, title: 'More' });
    // By the link's address too.
    expect((await plan.tool('change_sheet', { sheet: 'Budget', ...write }, true)).isError).toBe(
      !takesPart,
    );
    // What the editor keeps from a one-tab link, whatever its role.
    for (const [name, args] of [
      ['rename_project', { name: 'Mine now' }],
      ['add_tab', { name: 'New', elements: [] }],
      ['change_card_types', { changes: [{ op: 'add', name: 'Chore' }] }],
      ['list_rules', {}],
    ] as const)
      await may(false, name, args);
  });

  it.each(LEVELS)('leaves nothing said of another tab, on a %s link', async (level) => {
    const plan = await planWorld();
    plan.asOneTab(level);
    for (const given of [HIDDEN.id, HIDDEN.name]) {
      await refusedAlike(plan, 'read_project', (tabId) => ({ tabId }), given);
      await refusedAlike(plan, 'list_sheets', (tabId) => ({ tabId }), given);
      await refusedAlike(plan, 'add_sheet', (tabId) => ({ tabId, title: 'X' }), given);
      await refusedAlike(plan, 'read_form', (tab) => ({ tab }), given);
    }
    for (const given of [plan.hiddenSheet, 'Salaries']) {
      await refusedAlike(plan, 'read_sheet', (sheet) => ({ sheet }), given);
      await refusedAlike(plan, 'change_sheet', (sheet) => ({ sheet, ...write }), given);
    }
    for (const given of [plan.hiddenCard.id, plan.hiddenCard.ref]) {
      await refusedAlike(plan, 'list_threads', (item) => ({ item }), given);
      await refusedAlike(
        plan,
        'change_items',
        (item) => ({ changes: [{ op: 'set', item, fields: { title: 'x' } }] }),
        given,
      );
      await refusedAlike(
        plan,
        'change_threads',
        (item) => ({ changes: [{ op: 'start', item, text: 'x' }] }),
        given,
      );
    }
    await refusedAlike(
      plan,
      'change_threads',
      (thread) => ({ changes: [{ op: 'reply', thread, text: 'x' }] }),
      plan.hiddenThread,
    );
    // Nothing of it changed.
    plan.asOwner();
    expect(await ok(plan, 'read_sheet', { sheet: 'Salaries' })).not.toContain('Travel');
    expect(await ok(plan, 'list_items')).toContain('"Hidden job"');
  });
});

describe('a plan’s one Form tab', () => {
  loadsFirst('liveplanner');

  it.each([
    { level: 'view', edits: false },
    { level: 'participate', edits: false },
    { level: 'edit', edits: true },
  ] as const)('reads on a $level link, and changes: $edits', async ({ level, edits }) => {
    const plan = await oneTabWorld('liveplanner', { open: EMPTY, hidden: EMPTY });
    const form = async (name: string) =>
      (
        JSON.parse(
          await ok(plan, 'add_form', { name, questions: [{ type: 'short', prompt: `${name}?` }] }),
        ) as { tabId: string }
      ).tabId;
    const open = await form('Feedback');
    const hidden = await form('Grievances');
    plan.asOneTab(level, open);
    for (const address of [false, true])
      for (const [name, args] of [
        ['read_form', {}],
        ['read_form', { tab: 'Feedback' }],
        ['read_form_results', { tab: open }],
      ] as const) {
        const text = await ok(plan, name, args, address);
        expect(text).toContain('Feedback?');
        expect(text).not.toContain('Grievances');
      }
    const ask = (prompt: string) => ({
      changes: [{ op: 'add_question', question: { type: 'short', prompt } }],
    });
    const changed = await plan.tool('change_form', { tab: open, ...ask('Why?') });
    expect(!changed.isError, changed.text).toBe(edits);
    for (const given of [hidden, 'Grievances'])
      for (const [name, more] of [
        ['read_form', {}],
        ['read_form_results', {}],
        ['change_form', ask('x')],
        ['share_form', { action: 'publish' }],
      ] as const)
        await refusedAlike(plan, name, (tab) => ({ tab, ...more }), given);
  });
});

// Every other app whose items take a link to one tab: its reading tools, a comment, and a change of its look.
const CANVASES = [
  { app: 'livediagram', read: 'read_document', style: 'style_document', rename: 'rename_document' },
  {
    app: 'livedocuments',
    read: 'read_document',
    style: 'style_document',
    rename: 'rename_document',
  },
  { app: 'livedesign', read: 'read_design', style: 'style_design', rename: 'rename_design' },
  { app: 'livesites', read: 'read_site', style: 'style_site', rename: 'rename_site' },
] as const;

describe.each(CANVASES)('one tab in $app', ({ app, read, style, rename }) => {
  loadsFirst(app);

  it.each([
    { level: 'view', comments: false, edits: false },
    { level: 'participate', comments: true, edits: false },
    { level: 'edit', comments: true, edits: true },
  ] as const)('on a $level link', async ({ level, comments, edits }) => {
    const world = await oneTabWorld(app, {
      open: { elements: [box('open-box', 'Hello')] },
      hidden: { elements: [box('hidden-box', 'Psst')] },
    });
    const comment = (tabId: string, ref: string, text: string) => ({
      changes: [{ op: 'start', tabId, ref, text }],
    });
    await ok(world, 'change_threads', comment(HIDDEN.id, 'hidden-box', 'Between us'));
    world.asOneTab(level);
    for (const address of [false, true])
      for (const [name, args] of [
        [read, app === 'livesites' ? { format: 'json' } : {}],
        ['view_tab', {}],
        ['list_threads', {}],
      ] as const) {
        const text = await ok(world, name, args, address);
        for (const secret of [HIDDEN.name, HIDDEN.id, 'Psst', 'Between us'])
          expect(text, name).not.toContain(secret);
        if (name === read) expect(text).toContain('Hello');
      }
    const commented = await world.tool('change_threads', comment(OPEN.id, 'open-box', 'Hi'));
    expect(!commented.isError, commented.text).toBe(comments);
    const styled = await world.tool(style, { theme: 'slate' });
    expect(!styled.isError, styled.text).toBe(edits);
    expect((await world.tool(rename, { name: 'Mine now' })).isError).toBe(true);
    for (const given of [HIDDEN.id, HIDDEN.name])
      for (const name of [read, 'view_tab', 'list_threads', style])
        await refusedAlike(
          world,
          name,
          (tabId) => ({ tabId, ...(name === style ? { theme: 'slate' } : {}) }),
          given,
        );
    await refusedAlike(
      world,
      'change_threads',
      (tabId) => comment(tabId, 'hidden-box', 'x'),
      HIDDEN.id,
    );
  });
});

describe('one page in liveknowledge', () => {
  loadsFirst('liveknowledge');

  it.each(LEVELS)('on a %s link', async (level) => {
    const world = await oneTabWorld('liveknowledge', { open: EMPTY, hidden: EMPTY });
    world.asOneTab(level);
    for (const address of [false, true]) {
      const tree = await ok(world, 'list_pages', {}, address);
      expect(JSON.parse(tree)).toMatchObject({
        count: 1,
        pages: [{ page: OPEN.id, title: OPEN.name }],
      });
      for (const [name, args] of [
        ['list_pages', { under: OPEN.name }],
        ['read_page', { page: OPEN.id }],
        ['read_page', { page: OPEN.name }],
        ['search_pages', { query: OPEN.name }],
        ['list_page_comments', { page: OPEN.id }],
        ['list_threads', {}],
      ] as const) {
        const text = await ok(world, name, args, address);
        expect(text).not.toContain(HIDDEN.name);
        expect(text).not.toContain(HIDDEN.id);
      }
    }
    const change = (page: string) => ({ page, changes: [{ op: 'start', text: 'Hi' }] });
    const commented = await world.tool('change_page_comments', change(OPEN.id));
    expect(!commented.isError, commented.text).toBe(level !== 'view');
    for (const given of [HIDDEN.id, HIDDEN.name]) {
      await refusedAlike(world, 'read_page', (page) => ({ page }), given);
      await refusedAlike(world, 'list_pages', (under) => ({ under }), given);
      await refusedAlike(world, 'list_page_comments', (page) => ({ page }), given);
      await refusedAlike(world, 'change_page_comments', change, given);
    }
  });
});

describe('somebody with the whole item', () => {
  loadsFirst('liveplanner');

  it('is asked for nothing more, and named no tab', async () => {
    const plan = await planWorld();
    const callsOf = async (name: string, args: Record<string, unknown> = {}) => {
      plan.calls.length = 0;
      const answer = await plan.tool(name, args);
      return { answer, calls: plan.calls.map((c) => c.replace(ITEM, 'P')).toSorted() };
    };
    for (const as of [plan.asOwner, () => plan.asWhole('edit'), () => plan.asWhole('view')]) {
      as();
      const sheet = await callsOf('read_sheet', { sheet: 'Salaries' });
      expect(sheet.answer.text).toContain('Bonus');
      expect(sheet.calls).toEqual(['GET /api/projects/P/sheets']);
      expect((await callsOf('list_items')).calls).toEqual([
        'GET /api/projects/P/items',
        'GET /api/projects/P/plan',
      ]);
      expect((await callsOf('list_threads')).calls).toEqual([
        'GET /api/projects/P/items',
        'GET /api/projects/P/plan',
        'GET /api/projects/P/threads',
      ]);
    }
    // A Viewer's refused change is not looked into.
    expect((await callsOf('change_sheet', { sheet: 'Budget', ...write })).calls).toEqual([
      'GET /api/projects/P/sheets',
      expect.stringContaining('/writes'),
    ]);
  });

  it('finds a one-tab link’s tab with one read of the item, or none by the link’s address', async () => {
    const plan = await planWorld();
    plan.asOneTab('view');
    plan.calls.length = 0;
    await ok(plan, 'list_items');
    expect(plan.calls.filter((c) => c === `GET /api/projects/${ITEM}`)).toHaveLength(1);
    plan.calls.length = 0;
    await ok(plan, 'list_items', {}, true);
    expect(plan.calls.filter((c) => c === `GET /api/projects/${ITEM}`)).toHaveLength(0);
  });
});
