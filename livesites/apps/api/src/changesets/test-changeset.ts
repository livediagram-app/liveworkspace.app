// A changeset as an agent's element edit recorded it before livesites dropped its canvas (docs/specs/024-agents/
// agent-changesets.md "What still writes one"): what the history, a revert and the merge on save still read. Tests only.
import type { ChangesetWritten } from '@livesites/api-schema';
import type { Element } from '@livesites/design';
import { lastChangesetRev } from '../db';
import type { SiteEnv } from '../types';
import { readStoredTab } from './stored-tab';
import { writeChangeset } from './write';

export async function recordChangeset(
  env: SiteEnv,
  edit: (elements: Element[]) => Element[],
  {
    siteId = 'D',
    tabId = 't1',
    authorId = 'user_owner',
    tokenId = 'tok_1',
  }: { siteId?: string; tabId?: string; authorId?: string; tokenId?: string | null } = {},
): Promise<ChangesetWritten> {
  const stored = (await readStoredTab(env, siteId, tabId))!;
  const out = await writeChangeset(env, {
    siteId,
    tabId,
    stored,
    next: { ...stored.tab, elements: edit(stored.tab.elements) },
    author: { id: authorId, name: 'Webber', color: '#123456' },
    tokenId,
    baseRev: null,
    prevRev: await lastChangesetRev(env, tabId),
    textFor: (w) => `changeset ${w.id}`,
    revertOf: null,
  });
  if (out.kind !== 'written') throw new Error(out.kind);
  return out.written;
}
