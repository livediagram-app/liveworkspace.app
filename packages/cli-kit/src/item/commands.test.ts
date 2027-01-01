// The commands over one item, through the whole run of cli-kit's own product: the suites every product CLI runs, and
// what only some products ask of them.
import { describe, expect, it } from 'vitest';
import { fakeIo } from '../testing/livetest';
import { capabilities, EVENTS, FILES, ITEM, run } from '../testing/livetest-item';
import { describeExportViews, exportViewsKit, type LooseTab } from '../testing/suites/export-views';
import { describePullPush, pullPushKit } from '../testing/suites/pull-push';
import { describeStreamCommands, streamKit } from '../testing/suites/stream-commands';
import { createPush } from './push';
import { createWait, WAIT_SETTLE_MS } from './wait';

const cli = { item: ITEM, fakeIo, run };

describeStreamCommands({
  ...cli,
  capabilities,
  trashedClose: 4004,
  missed: (ref) => `what changed meanwhile: livetest tab diff "${ref}"`,
  keepsCopies: true,
});

const pullPush = {
  ...cli,
  files: FILES,
  format: 2,
  fields: {},
  answer: {},
  words: 'items',
  unsent: 'name, writing, theme or background',
  writing: true,
};
describePullPush(pullPush);

const exportViews = {
  ...cli,
  files: FILES,
  host: 'https://livetest.app',
  fields: {},
  counted: { one: 'item', many: 'items' },
  texts: [{ format: 'md', extension: 'md' }],
  drawn: 'SVG and Markdown',
  unknownFormat: 'gif',
  withoutAll: 'add --all',
  fileTabs: (flow: LooseTab) => [flow, { id: 'other-01', name: 'Other', elements: [] }],
  jsonView: ['layout', '--coarse'],
};
describeExportViews(exportViews);

describe('an event only one product’s room has', () => {
  const { DOC, tick, start, op } = streamKit({ ...cli, capabilities });

  it('ends a wait for a comment when it is one, and never a wait for a change', async () => {
    const comment = await start(['wait', DOC, '--for', 'comment']);
    op(comment.io, { kind: 'note', text: 'Hi' });
    expect(await comment.exit).toBe(0);
    expect(comment.io.out()).toBe('note on Shop: Hi\n');
    const change = await start(['wait', DOC, '--for', 'change', '--timeout', '9']);
    op(change.io, { kind: 'note', text: 'Hi' });
    await change.io.advance(WAIT_SETTLE_MS);
    await change.io.advance(9_000);
    expect(await change.exit).toBe(0);
    expect(change.io.out()).toBe('nothing new in 9 s\n');
  });

  it('is printed by watch, read from the op itself or by what was there before, on any tab', async () => {
    const { io, exit } = await start(['watch', DOC, '--tab', 'Main']);
    op(io, { kind: 'note', text: 'Hi', later: 'Again' });
    await tick();
    io.interrupt();
    expect(await exit).toBe(0);
    expect(io.out()).toBe('note: Hi\nnote: Again\n');
  });

  it('passes over whatever the same op brings after the one that ended the wait', async () => {
    const { io, exit } = await start(['wait', DOC, '--for', 'comment']);
    op(io, { kind: 'note', text: 'First', later: 'Second' });
    op(io, { kind: 'note', text: 'Third' });
    expect(await exit).toBe(0);
    expect(io.out()).toBe('note on Shop: First\n');
  });
});

describe('a product without read copies, or writing, or anything to send back', () => {
  it('names a change by its revision alone', async () => {
    const answer = { api: {}, copies: null, log: () => {}, notice: () => {} };
    const io = fakeIo({});
    const waitFor = createWait({
      item: ITEM,
      events: EVENTS,
      itemOf: async () => ({ id: 'a', name: 'Shop', tabs: [] }),
      resolveTab: () => ({ id: 't' }),
      reader: null,
      missed: () => '',
      revOfEtag: () => 4,
      threadLines: () => [],
      ownAnswer: null,
    });
    const api = {
      json: async () => ({ ticket: 'tk' }),
      text: async () => ({ body: '', etag: 'W/"4"' }),
    };
    const ended = waitFor(io, { ...answer, api } as never, 'https://livetest.app/api', {
      item: 'a',
      for: 'change',
    });
    for (let i = 0; i < 20 && io.sockets.length === 0; i++)
      await new Promise((resolve) => setTimeout(resolve, 0));
    io.sockets[0]!.open();
    io.sockets[0]!.send({ kind: 'op', from: 'p', op: { kind: 'tab', tabId: 't1' } });
    await io.advance(WAIT_SETTLE_MS);
    expect(await ended).toEqual({ lines: ['tab "t1" changed · rev 4'], exit: 0 });
  });

  it('refuses a file changed here naming --force alone', async () => {
    const { DOC, host, cli: call, edit } = pullPushKit(pullPush);
    const h = host();
    const { io } = await call(['pull', DOC], h.route);
    const path = '/work/shop-checkout.livetest.json';
    edit(io, path, (file) => file.item.tabs[0]!.elements.pop());
    const refused = await call(['pull', DOC, '--pull-only'], h.route, io);
    expect([refused.code, refused.err]).toEqual([
      1,
      `error: ${path} was changed here since it was pulled; not overwritten\nhint: drop those changes: livetest pull "${DOC}" --force\n`,
    ]);
  });

  it('names a tab’s other fields as they are, its writing among them', async () => {
    const notices: string[] = [];
    const push = createPush({
      item: ITEM,
      files: FILES,
      submit: async () => ({ text: 'made', changeset: { rev: 1 } }),
      unsent: 'name',
      writing: null,
    });
    const tab = { id: 't1', name: 'Main', elements: [], articles: {} };
    const sync = { host: 'https://livetest.app', pulledAt: 1, tabs: {} };
    const text = FILES.text({
      kind: 'livetest.item',
      schemaVersion: 1,
      item: { id: 'a', name: 'Shop', tabs: [tab] },
      livetestSync: sync,
    });
    const ctx = {
      api: { json: async () => ({ item: { id: 'a', name: 'Shop', tabs: [] } }) },
      log: () => {},
      notice: (line: string) => notices.push(line),
    };
    const io = fakeIo({ files: { 'a.json': text } });
    expect(await push(io, ctx as never, 'https://livetest.app', { file: 'a.json' })).toEqual({
      lines: ['tab "Main"', 'made'],
      exit: 0,
    });
    expect(notices).toEqual([
      'not pushed: articles of tab "Main", which is made from its name and elements',
    ]);
  });
});

describe('export --format png', () => {
  it('draws each tab once, as a PNG beside the SVG it came from', async () => {
    const { host, cli: call, docs } = exportViewsKit(exportViews);
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="12"><rect width="9"/></svg>';
    const notes = host({ 'cccc0003-doc': docs['cccc0003-doc']! });
    let renders = 0;
    const { code, io, out } = await call(
      ['export', '--all', '--to', 'b', '--format', 'png,svg'],
      (request, url) => {
        if (!url.pathname.endsWith('/render.svg')) return notes(request, url);
        renders += 1;
        return new Response(svg);
      },
    );
    expect([code, renders]).toEqual([0, 1]);
    expect(out).toBe('b/notes/n.png\nb/notes/n.svg\n1 item · 2 files\n');
    expect([...io.byteMap.get('b/notes/n.png')!.slice(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
  });
});
