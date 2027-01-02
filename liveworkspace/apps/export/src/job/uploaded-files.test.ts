// Uploaded files in Download Your Data (liveworkspace/docs/specs/003-accounts/data-export.md "What is in the zip"): each
// byte for byte, under its own name, and never held whole.
import { FILE_APP } from '@liveworkspace/index-client';
import { EXPORT_PART_BYTES, type StartExportCall } from '@liveworkspace/data-export';
import { describe, expect, it } from 'vitest';
import { createSources } from '../sources';
import { testContext, text, unzip, type FakeItem } from '../test-support';
import { newJob, runChunk, startJob } from './steps';
import { objectKey } from './store';

const TEAM: StartExportCall = {
  key: 'team:t1',
  requestedBy: 'user_ada',
  scope: { kind: 'team', teamId: 't1', teamName: 'Works' },
};
const file = (id: string, name: string, bytes: FakeItem['bytes'], extra = {}): FakeItem => ({
  id,
  app: FILE_APP,
  name,
  updatedAt: Date.UTC(2026, 9, 1),
  bytes,
  ...extra,
});
const exported = async (t: ReturnType<typeof testContext>) => {
  await startJob(t.ctx, TEAM, 'ex_1', t.clock.now);
  for (let i = 0; i < 50 && t.store.job()?.status === 'running'; i++) {
    const { alarmAt } = await runChunk(t.ctx);
    t.clock.now = Math.max(t.clock.now, alarmAt ?? 0);
  }
  expect(t.store.job()).toMatchObject({ status: 'ready' });
  return unzip(t.bucket.objects.get(objectKey(newJob(TEAM, 'ex_1', 0).key, 'ex_1'))!);
};
const encode = (value: string) => new TextEncoder().encode(value);

describe('an uploaded file', () => {
  it('is in the zip as it was uploaded, beside the items', async () => {
    const t = testContext();
    t.sources.items = [
      file('f1', 'Contract.pdf', encode('%PDF one')),
      file('f2', 'Contract.pdf', encode('%PDF two')),
      file('f3', '../../evil:name?.html', encode('<script>')),
      file('f4', 'README', encode('')),
      { id: 'i1', app: 'livediagram', name: 'Flow', updatedAt: 1 },
    ];
    const zip = await exported(t);
    const names = [...zip.keys()].filter((n) => n.startsWith('files/'));
    expect(names).toEqual([
      'files/Contract (f1).pdf',
      'files/Contract (f2).pdf',
      'files/.. evil name (f3).html',
      'files/README (f4)',
    ]);
    expect(text(zip.get('files/Contract (f2).pdf')!.data)).toBe('%PDF two');
    expect(zip.has('livediagram/Flow (i1)/Flow.livediagram')).toBe(true);
    expect(text(zip.get('README.txt')!.data)).toContain('5 items');
    expect(t.sources.fileReads[0]).toEqual({
      scope: TEAM.scope,
      requestedBy: 'user_ada',
      id: 'f1',
    });
  });

  it('larger than a part goes through in parts', async () => {
    const t = testContext();
    const big = new Uint8Array(EXPORT_PART_BYTES * 2 + 5).map((_, i) => i % 251);
    t.sources.items = [file('f1', 'Big.mov', big)];
    const zip = await exported(t);
    expect(Buffer.from(zip.get('files/Big (f1).mov')!.data).equals(Buffer.from(big))).toBe(true);
  });

  it('gone since the list adds nothing, and one that can’t be read is named', async () => {
    const t = testContext();
    t.sources.items = [
      file('gone', 'Gone.txt', null),
      file('bad', 'Bad.txt', encode('x'), { fileFails: 9 }),
      file('ok', 'Ok.txt', encode('ok'), { fileFails: 1 }),
    ];
    const zip = await exported(t);
    expect([...zip.keys()].filter((n) => n.startsWith('files/'))).toEqual(['files/Ok (ok).txt']);
    expect(text(zip.get('README.txt')!.data)).toContain(
      '- files: Bad.txt (its file could not be read)',
    );
  });

  it('that breaks off part way is named, and the rest still arrive', async () => {
    const t = testContext();
    t.sources.items = [file('f1', '', encode('x')), file('f2', 'B.txt', encode('b'))];
    const read = t.sources.fileBytes;
    t.sources.fileBytes = async (scope, requestedBy, id) =>
      id === 'f1'
        ? new ReadableStream<Uint8Array>({
            start: (controller) => controller.enqueue(encode('half')),
            pull: (controller) => controller.error(new Error('cut off')),
          })
        : read(scope, requestedBy, id);
    const zip = await exported(t);
    expect([...zip.keys()].filter((n) => n.startsWith('files/'))).toEqual(['files/B (f2).txt']);
    expect(text(zip.get('README.txt')!.data)).toContain('- files: f1 (its file could not be read)');
  });

  it('that changes between its two reads is read again, never half written', async () => {
    const t = testContext();
    // The double counts every file's reads together, so B counts its own.
    let readsOfB = 0;
    t.sources.items = [
      file('f1', 'A.txt', (read) => encode(read === 2 ? 'cut' : 'whole thing')),
      file('f2', 'B.txt', () => (++readsOfB === 2 ? null : encode('b'))),
    ];
    const zip = await exported(t);
    expect(text(zip.get('files/A (f1).txt')!.data)).toBe('whole thing');
    expect(text(zip.get('files/B (f2).txt')!.data)).toBe('b');
    expect(readsOfB).toBeGreaterThan(2);
  });
});

describe('its bytes', () => {
  const sources = (answer: () => Response, seen: Request[] = []) =>
    createSources({
      INDEX_KEY_EXPORT: 'index-key',
      MEDIA: {
        fetch: async (url: string, init: RequestInit) => {
          seen.push(new Request(url, init));
          return answer();
        },
      },
    } as never);
  it('are read from media as the one the export is for, whom it asks the index about', async () => {
    const seen: Request[] = [];
    const s = sources(() => new Response('abc'), seen);
    const body = await s.fileBytes(TEAM.scope, 'user_ada', 'f 1');
    expect(await new Response(body).text()).toBe('abc');
    expect(seen[0]!.url).toBe('https://media/api/previews/files/f%201/content');
    expect(Object.fromEntries(seen[0]!.headers)).toMatchObject({
      authorization: 'Bearer index-key',
      'x-index-app': 'export',
      'x-index-person': 'user_ada',
      'x-index-teams': 't1',
    });
  });
  it('are an empty file when media answers with no body', async () => {
    const body = await sources(() => new Response(null)).fileBytes(TEAM.scope, 'a', 'f');
    expect(body).not.toBeNull();
    expect(await new Response(body).text()).toBe('');
  });
  it('are nothing when it is gone, and a failure when media is down', async () => {
    expect(
      await sources(() => new Response(null, { status: 404 })).fileBytes(TEAM.scope, 'a', 'f'),
    ).toBeNull();
    await expect(
      sources(() => new Response(null, { status: 503 })).fileBytes(TEAM.scope, 'a', 'f'),
    ).rejects.toThrow('503');
  });
});
