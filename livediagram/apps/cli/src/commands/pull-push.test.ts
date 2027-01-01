// `pull` and `push` through the whole command (docs/specs/015-api/blueprints/cli.md "Pull and push", CLI27, CLI28, E18 to E20):
// the suite every product CLI runs, over this CLI's pull file.
import { describe, expect, it } from 'vitest';
import { mirrorFileText } from '@livediagram/repository-link';
import { describePullPush, pullPushKit } from '@liveworkspace/cli-kit/testing/suites/pull-push';
import { ITEM } from '../item';
import { run } from '../main';
import { PULL_FILES } from '../sync/pull-file';
import { fakeIo } from '../testing/fake-io';

const facts = {
  item: ITEM,
  files: PULL_FILES,
  fakeIo,
  run,
  format: 2,
  fields: { presentation: null },
  answer: { lint: null },
  words: 'documents',
  unsent: 'name, theme or background',
  writing: false,
};

describePullPush(facts);

const { DOC, host, cli, pulled, pulledFile, edit, square, itemOf } = pullPushKit(facts);

const KEPT =
  'This diagram is kept in GitHub, so it is read only here. Open it in livediagram and unlock it to edit it.';

describe('push to a document kept in GitHub', () => {
  it('says a diagram is kept in GitHub, exits as refused, and leaves the file alone', async () => {
    const { h, io, path } = await pulled({
      refusal: () => Response.json({ error: 'kept_in_github', message: KEPT }, { status: 423 }),
    });
    edit(io, path, (f) => (itemOf(f).tabs[0]!.elements = []));
    const before = io.fileMap.get(path)!.data;
    const { code, out, err } = await cli(['push', path], h.route, io);
    expect([code, out]).toEqual([1, '']);
    expect(err).toContain(KEPT);
    expect(io.fileMap.get(path)!.data).toBe(before);
    expect(h.tabs.get('main')).toMatchObject({ rev: 3, elements: [square('web', 'Web app')] });
  });
});

describe('a mirror file', () => {
  it('pushes like a pull file, its pulledAt staying absent, and reads offline', async () => {
    const h = host();
    const { io } = await cli(['pull', DOC], h.route);
    const { exportedAt: _e, livediagramSync, ...rest } = pulledFile(io);
    const { pulledAt: _p, ...sync } = livediagramSync;
    const path = '/work/diagrams/shop-checkout.livediagram.json';
    const mirror = { ...rest, livediagramSync: sync };
    mirror.document.tabs[0]!.elements.push(square('api', 'API', 200) as never);
    io.fileMap.set(path, { data: mirrorFileText(mirror), mode: 0o644 });
    const pushed = await cli(['push', path], h.route, io);
    expect(pushed.code).toBe(0);
    expect(h.requests.map((r) => r.tabId)).toEqual(['main']);
    const after = pulledFile(io, path);
    expect(after.livediagramSync.tabs.main!.rev).toBe(4);
    expect('pulledAt' in after.livediagramSync).toBe(false);
    // Rewritten in the mirror's canonical form, byte for byte what a sync would write (RL30, RL31).
    expect(io.fileMap.get(path)!.data).toBe(mirrorFileText(after));
    const view = await cli(['document', 'view', path], h.route, io);
    expect([view.code, view.out]).toEqual([0, expect.stringContaining('rev 4')]);
  });
});
