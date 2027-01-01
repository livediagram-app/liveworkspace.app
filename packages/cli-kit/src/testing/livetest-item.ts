// `livetest`'s own item and the commands over it, so the modules in `src/item` are tested where they live: the run, the
// verbs and the reads a product's CLI would hand them, each as small as they allow.

import { z } from 'zod';
import { createAddressing } from '@liveworkspace/agent-verbs/addressing';
import { createReadCopies } from '@liveworkspace/agent-verbs/copies';
import { createFind } from '@liveworkspace/agent-verbs/find';
import { createWrite } from '@liveworkspace/agent-verbs/write';
import { createRoute } from '../app/route';
import { createRun } from '../app/run';
import { fileReadCopies } from '../app/read-copies';
import type { AnyVerb } from '../app/verb';
import { aMinute, createExport, createPatiently, type ExportInput } from '../item/export';
import { cliItem, itemPath, tabPathOf, type ItemAnswer } from '../item/item';
import { createPull, createSnapshot } from '../item/pull';
import { createPullFile, type EnvelopeFailure } from '../item/pull-file';
import { createCanvasView, createPullFileViews, type ViewInput } from '../item/pull-file-views';
import { createPush, type PushInput } from '../item/push';
import { componentEvents, createRoomEvents, str } from '../item/room-events';
import { missedByDiff, type StreamContext } from '../item/stream';
import { createWait, type WaitInput } from '../item/wait';
import { createWatch } from '../item/watch';
import { hostCapabilities } from './fake-io';
import { PRODUCT } from './livetest';

export type Tab = {
  id: string;
  name: string;
  elements: { id: string; type?: string; label?: string; x?: number }[];
};
export type Envelope = {
  kind: string;
  schemaVersion: number;
  item: { id: string; name: string; tabs: Tab[] };
};
type Read = { ok: true; envelope: Envelope } | { ok: false; failure: EnvelopeFailure };

export const ITEM = cliItem(PRODUCT, 'item', 'items', { word: 'item', arg: 'item' });

const sorted = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, held]) => [key, sorted(held)]),
  );
};
export const canonicalJson = (value: unknown) => JSON.stringify(sorted(value));

function parseEnvelope(text: string): Read {
  let read: Envelope & { livetestSync?: unknown };
  try {
    read = JSON.parse(text) as Envelope;
  } catch {
    return { ok: false, failure: 'not_json' };
  }
  const { livetestSync: _sync, ...envelope } = read;
  if (envelope.kind !== 'livetest.item') return { ok: false, failure: 'wrong_kind' };
  if (envelope.schemaVersion > 1) return { ok: false, failure: 'unsupported_version' };
  return Array.isArray(envelope.item.tabs)
    ? { ok: true, envelope }
    : { ok: false, failure: 'malformed' };
}

export const FILES = createPullFile({
  item: ITEM,
  syncKey: 'livetestSync',
  parseEnvelope,
  itemOf: (envelope: Envelope) => envelope.item,
  isValidTab: (tab) =>
    (tab as Tab).elements.every((el) => el.type !== 'shape' || el.x !== undefined),
  canonicalJson,
  wrongKind: 'not a livetest item',
});

// A note is an event only this product's room has, and counts as a comment.
export type Note = { kind: 'note'; text: string };

export const EVENTS = createRoomEvents<'item', Note>({
  noun: 'item',
  elementOps: ['vote'],
  tabOps: ['layers'],
  ownEvents: (kind, op) => {
    if (kind === 'component') return componentEvents(op);
    return kind === 'note' ? [{ kind: 'note', text: str(op, 'text') ?? '' }] : null;
  },
  ownComments: ['note'],
  ownLines: (event) => [`note: ${event.text}`],
});

const AGENT = { cli: 'livetest', noun: 'item', collection: 'items' } as const;
const revOfEtag = (etag: string | null) => Number(/"(\d+)"/.exec(etag ?? '')?.[1] ?? NaN) || null;
const find = createFind<
  { id: string; name: string; savedAt: number },
  { id: string; name: string },
  'items'
>(AGENT);
const { resolveFile, resolveTab } = createAddressing({
  product: AGENT,
  listAllFiles: find.listAllFiles,
});
const { baseFromCopy, recordCopy } = createReadCopies<Tab>({
  product: AGENT,
  fingerprint: JSON.stringify,
  revOfEtag,
});
const write = createWrite<Tab>({ product: AGENT, baseFromCopy, recordCopy, summaryMax: 200 });

const itemOf = async (ctx: StreamContext<Tab>, ref: string) => {
  const resolved = await resolveFile(ctx.api, ref, ctx.host, ctx.log);
  const { item } = await ctx.api.json<{ item: ItemAnswer }>(itemPath(ITEM, resolved.id));
  return { ...resolved, tabs: item.tabs.map(({ folder: _folder, ...tab }) => tab) };
};

// `notes`: each op's own notes a second time, as a reader that knows what was there before would add them.
const STREAM = {
  item: ITEM,
  events: EVENTS,
  itemOf,
  resolveTab,
  reader: async (ctx: StreamContext<Tab>, itemId: string, comments: boolean) => {
    ctx.log(`notes of ${itemId} ${comments}`);
    return (op: unknown) => {
      const text = (op as { later?: string }).later;
      return text === undefined ? [] : [{ kind: 'note' as const, text }];
    };
  },
  missed: missedByDiff,
};

const readSnapshot = createSnapshot({
  item: ITEM,
  fieldsOf: ({ id, name }: ItemAnswer) => ({ id, name }),
  tabHashes: FILES.tabHashes,
  revOfEtag,
});
// `unsent` null is a CLI that sends nothing back (livesites'); `pullOnly` is that one.
const pullWith = (unsent: string | null) =>
  createPull({
    item: ITEM,
    files: FILES,
    resolveItem: resolveFile,
    readSnapshot,
    fileFor: (fields, tabs, sync) => ({
      kind: 'livetest.item',
      schemaVersion: 1,
      exportedAt: sync.pulledAt,
      item: { ...fields, tabs },
      livetestSync: sync,
    }),
    unsent,
  });

const pushFile = createPush({
  item: ITEM,
  files: FILES,
  submit: (ctx, { itemId, tabId, tabName }, replace, flags) =>
    write.submitChangeset<{
      text: string;
      warnings: string[];
      changeset: { rev: number; rebasedOver: number } | null;
    }>(ctx, { fileId: itemId, tabId, tabName, ref: itemId }, { replace }, flags),
  unsent: 'name, writing, theme or background',
  writing: {
    field: 'articles',
    holds: (tab) => JSON.stringify(tab).match(/"text":"[^"]|divider/) !== null,
  },
});

const waitFor = createWait({
  ...STREAM,
  revOfEtag,
  threadLines: (thread: { ref: string; label: string }) => [
    `${thread.ref} "${thread.label}" · open · 1 · tab "Main"`,
    '  c1 Sam 2026-10-05: "Idempotent?"',
  ],
  ownAnswer: (_ctx, named, event) => [`note on ${named.name}: ${event.text}`],
});
const watch = createWatch({ ...STREAM, computeRefs: () => ({ refOf: (id) => id }) });

const exportAll = createExport<ItemAnswer, Tab & { folder?: string }>({
  item: ITEM,
  suffix: FILES.suffix,
  formats: ['json', 'svg', 'png', 'md'],
  texts: { md: { extension: 'md', write: (tab) => tab.elements.map((el) => el.label).join('\n') } },
  listAll: find.listAllFiles,
  envelopeText: ({ id, name }, tabs, now) =>
    JSON.stringify({
      kind: 'livetest.item',
      schemaVersion: 1,
      exportedAt: now,
      item: { id, name, tabs },
    }),
  patiently: createPatiently(aMinute),
});

const views = createPullFileViews({
  item: ITEM,
  files: FILES,
  logged: 'item',
  resolveTab,
  tabListOf: (tabs) => tabs,
  headerFactsOf: (tab, { rev }) => `"${tab.name}" · rev ${rev}`,
  overviewView: ({ name }, tabs) => ({ text: [name, ...tabs.map((t) => t.facts)].join('\n') }),
  savedAtOf: (file) => file.livetestSync.pulledAt,
  tabView: createCanvasView({
    renderView: (request: { ref?: string; only?: string }, tab: Tab, { rev }) => {
      if (request.only === 'link')
        return {
          ok: false,
          refusal: { error: 'invalid_value', message: 'only takes an element, not an arrow' },
        };
      if (request.ref !== undefined && !tab.elements.some((el) => el.id === request.ref))
        return { ok: false, refusal: { error: 'unknown_ref' } };
      const text = `tab · rev ${rev}\n${tab.elements.map((el) => `"${el.label}"`).join('\n')}`;
      return { ok: true, text, json: { header: text } };
    },
    required: { show: 'ref', find: 'q' },
    invalidValue: 'invalid_value',
  }),
});

// ── The verbs, as a product's catalogue declares them ──

const lines = { text: (out: unknown) => (out as { lines: string[] }).lines };
const exit = { exitCode: (out: unknown) => (out as { exit: number }).exit };
const item = z.string();
const text = z.string().optional();
const flag = z.boolean().optional();
const count = z.coerce.number().max(86_400).optional();
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const verb = (
  id: string,
  positionals: string[],
  input: z.ZodRawShape,
  more: Partial<AnyVerb>,
): AnyVerb => ({
  id,
  summary: id,
  description: id,
  behaviour: 'read',
  input: z.object(input),
  output: z.unknown(),
  cli: { positionals, examples: ['', ''], prints: '' },
  ...more,
});
const VERBS = [
  verb('item.view', ['item'], { item }, { text: (out) => [(out as { text: string }).text] }),
  verb(
    'tab.ls',
    ['item'],
    { item },
    {
      text: (out) => (out as { tabs: Tab[] }).tabs.map((t) => JSON.stringify(t.name)),
    },
  ),
  verb(
    'tab.view',
    ['item'],
    {
      item,
      tab: text,
      view: z.string().default('outline'),
      ref: text,
      text,
      budget: count,
      only: text,
      coarse: flag,
      style: flag,
      all: flag,
      raw: flag,
      json: flag,
    },
    {
      text: (out) => {
        const view = out as { text?: string; json?: unknown };
        return [view.text ?? JSON.stringify(view.json)];
      },
      json: (out) => (out as { json: unknown }).json,
    },
  ),
  verb('element.rm', ['item', 'element'], { item, element: text }, {}),
  verb(
    'wait',
    ['item'],
    { item, for: z.enum(['comment', 'change']), tab: text, timeout: count },
    {
      local: true,
      ...lines,
      ...exit,
    },
  ),
  verb(
    'watch',
    ['item'],
    { item, tab: text },
    {
      local: true,
      ...lines,
      ...exit,
      json: () => undefined,
    },
  ),
  verb(
    'pull',
    ['item'],
    { item, to: text, svg: flag, force: flag, pullOnly: flag },
    {
      local: true,
      files: true,
      text: (out) => (out as { paths: string[] }).paths,
    },
  ),
  verb(
    'push',
    ['file'],
    { file: z.string(), dryRun: flag, summary: text, waitHeld: count },
    {
      local: true,
      files: true,
      ...lines,
      ...exit,
    },
  ),
  verb(
    'export',
    [],
    { all: flag, to: z.string(), format: z.string().default('json') },
    {
      local: true,
      files: true,
      text: (out) => {
        const { paths, items } = out as { paths: string[]; items: number };
        return [...paths, `${plural(items, 'item')} · ${plural(paths.length, 'file')}`];
      },
      ...exit,
    },
  ),
];
const verbsOf = (resource: string) => VERBS.filter((v) => v.id.startsWith(`${resource}.`));

export const run = createRun<import('./fake-io').FakeIo, Tab>({
  product: PRODUCT,
  items: { collection: 'items', words: 'items', formatKey: 'itemFormat', format: 2 },
  route: createRoute(PRODUCT, {
    COMMAND_ALIASES: {},
    RESOURCE_ALIASES: {},
    RESOURCES: [{ name: 'item' }, { name: 'tab' }, { name: 'element' }],
    TOP_LEVEL: ['wait', 'watch', 'pull', 'push', 'export'],
    verbById: (id) => VERBS.find((v) => v.id === id),
    verbsOf,
  }),
  help: { topHelp: () => '', resourceHelp: () => '', verbHelp: () => '' },
  guides: { names: [], topics: {} },
  skill: { name: 'livetest', directories: [], render: () => '' },
  pairing: { itemScope: 'item', originOf: () => '', nameOf: () => '' },
  words: (line) => line,
  pullFile: async (io, asked, input, log) => {
    const file = await views.pullFileOf(io, input);
    return file
      ? { output: views.pullFileView(asked, input as ViewInput, file, io.now(), log) }
      : null;
  },
  readCopies: fileReadCopies,
  prepare: async () => null,
  commands: {
    export: ({ io, ctx, profile }, input) => exportAll(io, ctx, profile.host, input as ExportInput),
    pull: ({ io, ctx }, input) =>
      pullWith(input.pullOnly ? null : 'name, writing, theme or background')(io, ctx, input),
    push: ({ io, ctx, profile }, input) => pushFile(io, ctx, profile.host, input as PushInput),
    wait: ({ io, ctx, apiBase }, input) => waitFor(io, ctx, apiBase, input as WaitInput),
    watch: ({ io, ctx, apiBase, json }, input) => watch(io, ctx, apiBase, input, json),
  },
});

export const capabilities = hostCapabilities({
  apiBase: 'https://livetest.app/api',
  authEnabled: true,
  itemFormat: 2,
});

// The path a tab is read at, for the tests that answer it themselves.
export const tabRoute = (id: string, tabId: string) => `/api${tabPathOf(ITEM, id, tabId)}`;
