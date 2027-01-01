import { beforeEach, describe, expect, it, vi } from 'vitest';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import type { HeldSelection } from '@liveworkspace/api-kit/changeset-plans';
import type { ChangesetFields } from '../changeset-store';
import { createChangesetSubmit, type SubmitArgs, type SubmitBindings } from './submit';
import type { ChangesetWrite, ChangesetWriteOutcome, StoredTab } from './write';

type El = { id: string; type: string };
type Tab = { name: string; elements: El[]; pages?: number };
type Body =
  { kind: 'replace'; name?: string; theme?: string; finish?: string } | { kind: 'operations' };
type Item = { id: string; tabs: { orderIndex: number }[] };
type Args = SubmitArgs<object, 'item', Item, Body, 'Api'>;
type Compiled = {
  tab: Tab;
  results: string[];
  targets: string[];
  createdIds: string[];
  warnings: { code: string }[];
};
type Lint = { lint: string | null };
type Outcome = ChangesetWriteOutcome<ChangesetFields>;
type Bind = SubmitBindings<
  object,
  'item',
  Item,
  El,
  Tab,
  Body,
  'Api',
  Args,
  Compiled,
  { code: string },
  string,
  string,
  string,
  ChangesetFields,
  Lint
>;

// What ran, in the order it ran: the pipeline's checks answer in one order, so a caller learns nothing early.
let ran: string[];
let stored: StoredTab<Tab> | null;
let selections: HeldSelection[] | null;
let outcomes: Outcome[];
let fieldOutcomes: Awaited<ReturnType<NonNullable<Bind['fields']>['write']>>[];
const compiled: Compiled = {
  tab: { name: 'T', elements: [{ id: 'a', type: 's' }] },
  results: ['r1'],
  targets: ['a'],
  createdIds: ['n'],
  warnings: [{ code: 'w1' }],
};
const written = { id: 'cs_1', tabId: 't1', rev: 5, previousRev: 4, rebasedOver: 0 };
const landed: Outcome = {
  kind: 'written',
  written,
  record: { counts: { added: 1, changed: 0, removed: 0 } } as ChangesetFields,
  text: 'landed',
};
const step =
  <A extends unknown[], T>(name: string, answer: (...args: A) => T) =>
  (...args: A) => {
    ran.push(name);
    return answer(...args);
  };
const later: Promise<unknown>[] = [];
const write = vi.fn(async (_env: object, _w: ChangesetWrite<Tab, 'item'>): Promise<Outcome> =>
  outcomes.shift()!,
);
const after = { run: vi.fn(async () => {}), telemetry: vi.fn(async () => {}) };
const applyReplace = vi.fn<Bind['applyReplace']>(() => compiled);
const applyEdit = vi.fn<Bind['applyEdit']>(() => compiled);
const fields = {
  opsOf: vi.fn(() => ['op']),
  write: vi.fn(async () => fieldOutcomes.shift()!),
  relay: vi.fn(async () => true),
};

const bindings: Bind = {
  noun: 'item',
  tabsOf: (item) => item.tabs,
  readStoredTab: async () => step('read', () => stored)(),
  lastChangesetRev: async () => 3,
  readSelections: async (_env, item, _tab, tag) => {
    const whose = tag === (await personTagFor(item, 'u1')) ? 'u1' : 'nobody';
    return step(`selections:${whose}`, () => selections)();
  },
  checkBase: step('base', () => ({ ok: true as const, warnings: ['no_base'], rebasedOver: 2 })),
  engineRefusal: (errors) => ({ status: 422, body: { error: errors[0]!.code } }),
  formatResultLines: (results) => results,
  footer: (parts, { lint }) => JSON.stringify({ ...parts, lint }),
  writeChangeset: write,
  after,
  prepare: async () => step('prepare', () => 'prepared')(),
  mayNotCreateTab: () => false,
  newTabRefusal: step('new-tab', () => null),
  storedTabRefusal: step('stored-tab', () => null),
  applyReplace,
  applyEdit,
  compiledRefusal: async () => step('compiled', () => null)(),
  withServerRules: step('rules', (tab: Tab) => ({ ...tab, name: `${tab.name} ruled` })),
  finishTab: null,
  lint: step('lint', (tab: Tab) => ({ lint: `lint of ${tab.name}` })),
  noLint: { lint: null },
  answerFields: () => ({ notes: 1 }),
  writeFields: () => ({ own: 'mine' }),
  fields: null,
};
const submit = (over: Partial<Args> = {}, bind: Partial<Bind> = {}) =>
  createChangesetSubmit<
    object,
    'item',
    Item,
    El,
    Tab,
    Body,
    'Api',
    Args,
    Compiled,
    { code: string },
    string,
    string,
    string,
    ChangesetFields,
    Lint
  >({ ...bindings, ...bind }).submitChangeset({
    env: {},
    item: { id: 'I', tabs: [{ orderIndex: 6 }] },
    tabId: 't1',
    request: { body: { kind: 'operations' }, strict: false, summary: 'S' },
    dryRun: false,
    author: { id: 'u1', name: 'A', color: '#000' },
    tokenId: 'tok_1',
    frontDoor: 'Api',
    waitUntil: (p) => void later.push(p),
    ...over,
  });
const replace: Args['request'] = { body: { kind: 'replace' }, strict: false, summary: null };
const based = (rev: number): Args['request'] => ({
  body: { kind: 'operations' },
  base: { rev },
  strict: true,
  summary: null,
});
const refused = (status: number) => async () => ({ status, body: { error: 'own' } });

beforeEach(() => {
  ran = [];
  stored = { tab: { name: 'T', elements: [] }, rev: 4, orderIndex: 2 };
  selections = null;
  outcomes = [landed];
  fieldOutcomes = [{ kind: 'written', rev: 9 }];
  later.length = 0;
  vi.clearAllMocks();
  applyReplace.mockReturnValue(compiled);
  applyEdit.mockReturnValue(compiled);
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('submitChangeset', () => {
  it('checks in one order, writes what the rules left, and answers with the changeset', async () => {
    expect(await submit()).toEqual({
      status: 200,
      body: {
        dryRun: false,
        changeset: written,
        results: ['r1'],
        text: 'landed',
        warnings: ['no_base', 'w1'],
        notes: 1,
        lint: 'lint of T ruled',
      },
    });
    expect(ran).toEqual([
      'prepare',
      'read',
      'selections:u1',
      'stored-tab',
      'compiled',
      'base',
      'rules',
      'lint',
    ]);
    const w = write.mock.calls[0]![1];
    expect(w).toMatchObject({
      itemId: 'I',
      tabId: 't1',
      stored,
      next: { name: 'T ruled' },
      orderIndex: 2,
      tokenId: 'tok_1',
      tokenName: null,
      own: 'mine',
      summary: 'S',
      baseRev: null,
      rebasedOver: 2,
      prevRev: 3,
      revertOf: null,
    });
    expect(w.textFor(written)).toBe(
      'r1\n{"dryRun":false,"previousRev":4,"rev":5,"rebasedOver":0,"changesetId":"cs_1","itemId":"I","lint":"lint of T ruled"}',
    );
    expect(after.run).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        item: { id: 'I', tabs: [{ orderIndex: 6 }] },
        stored: stored!.tab,
        agent: true,
        action: 'Applied',
      }),
    );
  });

  it('refuses a tab id over the cap before it reads anything', async () => {
    expect(await submit({ tabId: 'x'.repeat(129) })).toMatchObject({
      status: 422,
      body: { error: 'invalid_value' },
    });
    expect(ran).toEqual([]);
    expect((await submit({ tabId: 'x'.repeat(128) })).status).toBe(200);
  });

  it('answers a missing tab as not found, except to a replace that may make one', async () => {
    stored = null;
    const gone = { status: 404, body: { error: 'not_found' } };
    expect(await submit()).toEqual(gone);
    expect(await submit({ request: replace }, { mayNotCreateTab: () => true })).toEqual(gone);
    expect(applyReplace).not.toHaveBeenCalled();
    expect(
      await submit({ request: replace }, { newTabRefusal: () => ({ status: 409, body: 'full' }) }),
    ).toEqual({ status: 409, body: 'full' });
    expect(write).not.toHaveBeenCalled();
    expect((await submit({ request: replace, tokenId: null })).status).toBe(200);
    expect(write.mock.calls[0]![1]).toMatchObject({ stored: null, orderIndex: 7 });
    expect(after.run).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ stored: null, agent: false }),
    );
  });

  it('refuses a stored tab the product closes, before the engine sees it', async () => {
    const bind = { storedTabRefusal: () => ({ status: 422, body: 'closed' }) };
    expect(await submit({}, bind)).toEqual({ status: 422, body: 'closed' });
    expect(applyEdit).not.toHaveBeenCalled();
  });

  it("tells the engine what is selected and only then the product's own", async () => {
    selections = [
      { mine: true, elementIds: ['a', 'b'] },
      { mine: false, elementIds: ['z'], name: 'B' },
    ] as unknown as HeldSelection[];
    outcomes = [landed, landed, landed];
    await submit();
    expect(applyEdit.mock.calls[0]![2].selected).toEqual(['a', 'b']);
    expect(applyEdit.mock.calls[0]![3]).toBe('prepared');
    await submit({ request: replace, tokenId: null }, { prepare: null });
    expect(applyReplace.mock.calls[0]![2]).toEqual({
      selected: null,
      log: expect.any(Function),
      tabId: 't1',
      name: 'Tab',
    });
    await submit({
      request: { ...replace, body: { kind: 'replace', name: 'N', theme: 'th', finish: 'f' } },
    });
    expect(applyReplace.mock.calls[1]![2]).toMatchObject({ name: 'N', themeId: 'th', finish: 'f' });
  });

  it('answers an engine refusal, and a conflict over what was read before it', async () => {
    applyEdit.mockReturnValue({ errors: [{ code: 'bad_target' }] });
    const rejected = { status: 422, body: { error: 'bad_target' } };
    expect(await submit()).toEqual(rejected);
    expect(await submit({ request: based(4) })).toEqual(rejected);
    expect(ran).not.toContain('base');
    expect(await submit({ request: based(3) })).toEqual(rejected);
    const checkBase = vi.fn<Bind['checkBase']>(
      () => ({ ok: false, status: 422, error: 'b' }) as never,
    );
    expect(await submit({ request: based(3) }, { checkBase })).toEqual({
      status: 422,
      body: { error: 'b' },
    });
    expect(checkBase).toHaveBeenCalledWith(
      { rev: 3 },
      { name: 'T', elements: [], rev: 4 },
      [],
      [],
      true,
    );
  });

  it("stops at the product's refusal of what was compiled, before the base is told", async () => {
    expect(await submit({}, { compiledRefusal: refused(403) })).toEqual({
      status: 403,
      body: { error: 'own' },
    });
    expect(ran).not.toContain('base');
    expect(write).not.toHaveBeenCalled();
  });

  it("answers a base that moved, counting only a token's conflict", async () => {
    const conflict = (status: number) => ({
      checkBase: () => ({ ok: false, status, conflicts: [{ id: 'a' }] }) as never,
    });
    expect(await submit({}, conflict(409))).toEqual({
      status: 409,
      body: { conflicts: [{ id: 'a' }] },
    });
    expect(after.telemetry).toHaveBeenCalledWith({}, 'Conflicted', 'Api');
    expect((await submit({ tokenId: null }, conflict(412))).status).toBe(412);
    expect((await submit({ waitUntil: undefined }, conflict(412))).status).toBe(412);
    expect((await submit({}, conflict(422))).status).toBe(422);
    expect(after.telemetry).toHaveBeenCalledOnce();
    expect(write).not.toHaveBeenCalled();
  });

  it('holds a token off what somebody has selected, and asks no selections for a person', async () => {
    selections = [
      { mine: false, elementIds: ['a'], name: 'B', color: '#111' },
    ] as unknown as HeldSelection[];
    expect(await submit()).toMatchObject({ status: 409, body: { error: 'elements_held' } });
    expect(after.telemetry).toHaveBeenCalledWith({}, 'Held', 'Api');
    expect((await submit({ waitUntil: undefined })).status).toBe(409);
    expect(write).not.toHaveBeenCalled();
    ran = [];
    expect((await submit({ tokenId: null })).status).toBe(200);
    expect(ran.some((r) => r.startsWith('selections'))).toBe(false);
  });

  it('answers a dry run without the rules or the write', async () => {
    expect(await submit({ dryRun: true })).toEqual({
      status: 200,
      body: {
        dryRun: true,
        changeset: null,
        results: ['r1'],
        text: 'r1\n{"dryRun":true,"rev":4,"lint":"lint of T"}',
        warnings: ['no_base', 'w1'],
        notes: 1,
        lint: 'lint of T',
      },
    });
    stored = null;
    expect(await submit({ dryRun: true, request: replace })).toMatchObject({
      body: { text: expect.stringContaining('"rev":0') },
    });
    expect(ran).not.toContain('rules');
    expect(write).not.toHaveBeenCalled();
  });

  it('finishes the ruled tab where the product does', async () => {
    const finishTab = async (_args: Args, next: Tab) => ({ ...next, name: `${next.name}, done` });
    expect(await submit({}, { finishTab })).toMatchObject({
      body: { lint: 'lint of T ruled, done' },
    });
    expect(write.mock.calls[0]![1].next.name).toBe('T ruled, done');
  });

  it('repeats a lost race once from the read, then says the tab is busy', async () => {
    outcomes = [{ kind: 'stale' }, landed];
    expect((await submit()).status).toBe(200);
    expect(ran.filter((r) => r === 'read')).toHaveLength(2);
    expect(ran.filter((r) => r === 'prepare')).toHaveLength(1);
    outcomes = [{ kind: 'stale' }, { kind: 'stale' }];
    expect(await submit()).toMatchObject({ status: 409, body: { error: 'tab_busy' } });
  });

  it('answers a write over the cap, and one that changed nothing', async () => {
    outcomes = [{ kind: 'too_large' }, { kind: 'unchanged' }];
    expect(await submit()).toMatchObject({ status: 413, body: { error: 'too_large' } });
    expect(await submit()).toMatchObject({
      status: 200,
      body: { changeset: null, text: 'r1\nnothing changed', notes: 1, lint: null },
    });
    expect(after.run).not.toHaveBeenCalled();
  });

  it("relays the tab's own fields beside a changeset, and writes them alone when no element changed", async () => {
    expect((await submit({}, { fields })).status).toBe(200);
    expect(fields.relay).toHaveBeenCalledWith(expect.objectContaining({ tabId: 't1' }), ['op']);
    expect(fields.write).not.toHaveBeenCalled();
    outcomes = [{ kind: 'unchanged' }];
    expect(await submit({ tokenName: 'Bot' }, { fields })).toMatchObject({
      status: 200,
      body: {
        changeset: null,
        text: expect.stringContaining('(rev 9); no element did'),
        lint: 'lint of T ruled',
      },
    });
    expect(fields.write).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ itemId: 'I', tabId: 't1', tokenId: 'tok_1', tokenName: 'Bot' }),
    );
    expect(fields.relay).toHaveBeenCalledTimes(2);
  });

  it("answers a fields write's race and cap as a changeset's", async () => {
    outcomes = [{ kind: 'unchanged' }, { kind: 'unchanged' }];
    fieldOutcomes = [{ kind: 'stale' }, { kind: 'too_large' }];
    expect(await submit({}, { fields })).toMatchObject({ status: 413 });
    expect(fields.relay).not.toHaveBeenCalled();
  });

  it('relays no fields when none changed, or the tab is new', async () => {
    fields.opsOf.mockReturnValueOnce([]);
    await submit({}, { fields });
    fields.opsOf.mockReturnValueOnce([]);
    outcomes = [{ kind: 'unchanged' }];
    expect(await submit({}, { fields })).toMatchObject({ body: { text: 'r1\nnothing changed' } });
    stored = null;
    outcomes = [landed];
    await submit({ request: replace, tokenName: null, waitUntil: undefined }, { fields });
    expect(fields.opsOf).toHaveBeenCalledTimes(2);
    expect(fields.relay).not.toHaveBeenCalled();
  });
});
