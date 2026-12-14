import { describe, expect, it } from 'vitest';
import type { VersionSummary } from '@livedocuments/api-schema';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { versionLs, versionRestore } from './version';

// The version verbs (docs/specs/015-api/cli.md "Commands"): list_versions and restore_version on the CLI.
const ONE = 'tab-one-0000';
const TWO = 'tab-two-0000';
const versionsPath = (tab: string) => `/documents/${DOC_A}/tabs/${tab}/versions`;

const version = (id: string, more: Partial<VersionSummary> = {}): VersionSummary => ({
  id,
  tabId: ONE,
  rev: 7,
  kind: 'idle',
  name: null,
  author: null,
  savedAt: Date.UTC(2026, 10, 2, 9, 30),
  createdAt: Date.UTC(2026, 10, 2, 9, 31),
  bytes: 10,
  elementCount: 2,
  ...more,
});

const VERSIONS = [
  version('7c1e2a90-0000', {
    rev: 9,
    kind: 'manual',
    name: 'Before review',
    author: { name: 'Sam Lee', color: '#000' },
  }),
  version('7c1f0000-0000'),
  version('a0b1c2d3-0000', { rev: 3, kind: 'agent' }),
];

function setUp(restore: (r: Request) => Response | Promise<Response> = () => Response.json({})) {
  const posted: string[] = [];
  const api = fakeApi({
    ...library,
    ...tabsOfA,
    [versionsPath(ONE)]: { versions: VERSIONS },
    [versionsPath(TWO)]: { versions: [] },
    [`${versionsPath(ONE)}/7c1e2a90-0000/restore`]: (r: Request) => {
      posted.push(`${r.method} ${new URL(r.url).pathname}`);
      return restore(r);
    },
  });
  return { ctx: contextOf(api), posted };
}

describe('version ls', () => {
  it("lists the tab's versions, newest first, by revision, kind, name, author, time and id", async () => {
    const { ctx } = setUp();
    const out = await versionLs.run!(ctx, versionLs.input.parse({ doc: DOC_A }));
    expect(out).toMatchObject({ tabId: ONE, tabName: 'Overview' });
    expect(out.versions[0]).toEqual({
      id: '7c1e2a90-0000',
      rev: 9,
      kind: 'manual',
      name: 'Before review',
      author: 'Sam Lee',
      savedAt: '2026-11-02T09:30:00.000Z',
    });
    expect(versionLs.text!(out)).toEqual([
      'rev 9  manual  "Before review"  Sam Lee  2026-11-02 09:30  7c1e2a90-0000',
      'rev 7  idle    -                -        2026-11-02 09:30  7c1f0000-0000',
      'rev 3  agent   -                -        2026-11-02 09:30  a0b1c2d3-0000',
    ]);
    expect(versionLs.quiet!(out)).toEqual(VERSIONS.map((v) => v.id));
  });

  it('says when a tab has none yet', async () => {
    const { ctx } = setUp();
    const out = await versionLs.run!(ctx, versionLs.input.parse({ doc: DOC_A, tab: 'Details' }));
    expect(versionLs.text!(out)).toEqual(['no versions of "Details" yet']);
  });
});

describe('version restore', () => {
  it('restores a version by a unique id prefix and prints the restore that undoes it', async () => {
    const { ctx, posted } = setUp(() =>
      Response.json({
        restored: { tabId: ONE, rev: 12, changesetId: 'cs_9', undoVersionId: 'undo-1' },
      }),
    );
    const out = await versionRestore.run!(
      ctx,
      versionRestore.input.parse({ doc: DOC_A, version: '7c1e' }),
    );
    expect(posted).toEqual([`POST /api${versionsPath(ONE)}/7c1e2a90-0000/restore`]);
    expect(out).toMatchObject({ restored: true, rev: 12, changesetId: 'cs_9' });
    expect(versionRestore.text!(out)).toEqual([
      `~ tab "Overview" restored to version 7c1e2a90-0000 (rev 9) · now rev 12\nundo: livedocuments version restore ${DOC_A} undo-1 --tab ${ONE}`,
    ]);
    expect(versionRestore.quiet!(out)).toEqual(['undo-1']);
  });

  it('says when the version is already the tab’s content', async () => {
    const { ctx } = setUp(() => Response.json({ restored: null }));
    const out = await versionRestore.run!(
      ctx,
      versionRestore.input.parse({ doc: DOC_A, version: '7c1e2a90-0000', tab: 'Overview' }),
    );
    expect(out.restored).toBe(false);
    expect(versionRestore.text!(out)).toEqual([
      '= tab "Overview" already holds version 7c1e2a90-0000 (rev 9)',
    ]);
    expect(versionRestore.quiet!(out)).toEqual(['7c1e2a90-0000']);
  });

  it('refuses an unknown, a short or an ambiguous version, naming the list', async () => {
    const { ctx, posted } = setUp();
    const run = (v: string) =>
      versionRestore.run!(ctx, versionRestore.input.parse({ doc: DOC_A, version: v })).catch(
        (e: unknown) => e,
      );
    expect(await run('ffff')).toMatchObject({
      code: 'not_found',
      message: 'no version "ffff" of "Overview"',
      hint: `list them with: livedocuments version ls ${DOC_A} --tab ${ONE}`,
    });
    // Three characters name nothing, even when they begin an id.
    expect(await run('7c1')).toMatchObject({ code: 'not_found', lines: [] });
    expect(posted).toEqual([]);
  });

  it('names both when a prefix matches two', async () => {
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [versionsPath(ONE)]: { versions: [version('beef0001'), version('beef0002')] },
    });
    await expect(
      versionRestore.run!(
        contextOf(api),
        versionRestore.input.parse({ doc: DOC_A, version: 'beef' }),
      ),
    ).rejects.toMatchObject({
      code: 'ambiguous',
      message: '"beef" matches 2 versions of "Overview"',
      lines: ['rev 7  idle  beef0001', 'rev 7  idle  beef0002'],
    });
  });

  it('refuses a version gone before the restore, and passes the api’s other refusals on', async () => {
    const gone = setUp(() => Response.json({ error: 'not_found' }, { status: 404 }));
    await expect(
      versionRestore.run!(gone.ctx, versionRestore.input.parse({ doc: DOC_A, version: '7c1e' })),
    ).rejects.toMatchObject({
      code: 'not_found',
      message: 'no version "7c1e2a90-0000" of "Overview"',
    });
    const busy = setUp(() =>
      Response.json({ error: 'tab_busy', message: 'The tab kept changing.' }, { status: 409 }),
    );
    await expect(
      versionRestore.run!(busy.ctx, versionRestore.input.parse({ doc: DOC_A, version: '7c1e' })),
    ).rejects.toMatchObject({ status: 409 });
  });
});
