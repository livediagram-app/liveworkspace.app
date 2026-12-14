import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, DOC_C, fakeApi } from '../testing/fake-api';
import { documentLs } from './document';

// `document ls --trash`: the Trash, newest deleted first, each with how long it has left (GET /trash).

const DAY = 86_400_000;
const trash = {
  trash: [
    {
      id: DOC_A,
      name: 'Old one',
      teamId: null,
      teamName: null,
      trashedAt: Date.UTC(2026, 9, 1),
      purgeAt: Date.UTC(2026, 9, 1) + 30 * DAY,
    },
    {
      id: DOC_C,
      name: 'Team one',
      teamId: 't1',
      teamName: 'Platform',
      trashedAt: Date.UTC(2026, 9, 3),
      purgeAt: Date.UTC(2026, 9, 3) + 30 * DAY,
    },
  ],
};

describe('document ls --trash', () => {
  it('lists the Trash newest deleted first, narrowed by a query and cut by --limit', async () => {
    const ctx = contextOf(fakeApi({ '/trash': trash }));
    const all = await documentLs.run!(ctx, documentLs.input.parse({ trash: true }));
    expect(all.documents.map((d) => [d.name, d.library, d.updated])).toEqual([
      ['Team one', 'Platform', '2026-10-03'],
      ['Old one', 'personal', '2026-10-01'],
    ]);
    expect(documentLs.text!(all)[0]).toMatch(
      /"Team one" {2}Platform {2}deleted 2026-10-03 · purged in .+$/,
    );
    const one = await documentLs.run!(ctx, documentLs.input.parse({ trash: true, query: 'OLD' }));
    expect(one).toMatchObject({ query: 'OLD', more: 0 });
    expect(one.documents.map((d) => d.name)).toEqual(['Old one']);
    const cut = await documentLs.run!(ctx, documentLs.input.parse({ trash: true, limit: '1' }));
    expect(cut.more).toBe(1);
  });
});
