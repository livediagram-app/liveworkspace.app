// The picture of an item on a website (liveworkspace/docs/specs/006-media/previews.md "A site's link"): what its visitor
// may see, with no comment, marker or person, by the export door every preview is drawn through.
import { redactTabForCommunity } from '@liveworkspace/community/app';
import { expect, it, vi } from 'vitest';
import type { DocumentRoom } from '../document-room/document-room';
import { exportImage } from '../document-room/document-room-doors';
import { sqliteD1 } from '../test-sqlite-d1';

vi.mock('@liveworkspace/community/app', async (load) => {
  const real = await load<typeof import('@liveworkspace/community/app')>();
  return { ...real, redactTabForCommunity: vi.fn(real.redactTabForCommunity) };
});

const elements = [
  { id: 'e1', type: 'shape', shape: 'square', x: 0, y: 0, width: 200, height: 80, label: 'Launch' },
  {
    id: 'c1',
    type: 'shape',
    shape: 'comment-pin',
    x: 0,
    y: 120,
    width: 260,
    height: 200,
    commentThread: {
      comments: [
        {
          id: 'm1',
          text: 'Too pricey',
          authorId: 'user_jane',
          authorName: 'Jane Doe',
          authorColor: '#0ea5e9',
          createdAt: 1,
        },
      ],
    },
  },
];

it('draws a website’s visitor no comment and nobody', async () => {
  const { sql, env } = sqliteD1();
  sql
    .prepare(
      "INSERT INTO test_documents (id, owner_id, name, created_at) VALUES ('d1', 'user_a', 'Doc', 1)",
    )
    .run();
  sql
    .prepare(
      "INSERT INTO tabs (id, name, data, updated_at, element_count, rev) VALUES ('t1', 'Tab', ?, 1, 2, 1)",
    )
    .run(JSON.stringify({ elements }));
  sql
    .prepare(
      "INSERT INTO document_tabs (document_id, tab_id, order_index, added_at) VALUES ('d1', 't1', 0, 1)",
    )
    .run();
  const room = {
    bindDocument: () => {},
    requireEnv: () => env,
    documentId: 'd1',
    state: {
      waitUntil: () => {},
      storage: { sql: { exec: (q: string) => ({ toArray: () => sql.prepare(q).all() }) } },
    },
  } as unknown as DocumentRoom;
  const drawn = (site: boolean, tabId: string | null = null) =>
    exportImage(room, 'd1', {
      format: 'svg',
      tabId,
      code: null,
      site,
      appearance: null,
      ifVersion: null,
    });
  const words = async (site: boolean) => {
    const out = await drawn(site);
    return out.status === 'ok' ? String(out.body).replace(/<[^>]*>/g, ' ') : out.status;
  };
  expect(await words(false)).toContain('Launch');
  expect(redactTabForCommunity).not.toHaveBeenCalled();
  const visitor = await words(true);
  expect(redactTabForCommunity).toHaveBeenCalledOnce();
  expect(visitor).toContain('Launch');
  expect(visitor).not.toMatch(/pricey|Jane|JD/);
  // A tab that is gone is no picture, which is how a site knows its file's tab has gone.
  expect((await drawn(true, 'gone')).status).toBe('not_found');
});
