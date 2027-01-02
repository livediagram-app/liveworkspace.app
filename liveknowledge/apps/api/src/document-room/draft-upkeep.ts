// The daily upkeep's share for drafts (docs/specs/030-knowledgebase/editing.md "A draft that is left"): a page's
// draft nobody has changed for DRAFT_KEEP_MS is thrown away as Cancel throws one away, at the next revision, so a
// comment held in it goes too and is never told of. Only tabs holding a draft record older than the cutoff are read, so
// a knowledgebase with no old drafts costs one scan of the `draft.at` field and no parse.
import type { ItemSql } from '@liveworkspace/index-app';
import { DRAFT_KEEP_MS, withDraftDiscarded, type Tab } from '@liveknowledge/document';
import { drawnCountWithWriting } from '../tab-writing';

/** Drop every draft untouched since `now - DRAFT_KEEP_MS`; answers how many pages lost one. Never throws. */
export function dropStaleDrafts(sql: ItemSql, now: number): number {
  try {
    const cutoff = now - DRAFT_KEEP_MS;
    const stale = sql
      .exec(
        `SELECT id FROM tabs WHERE json_type(data, '$.draft.at') IN ('integer', 'real')
           AND json_extract(data, '$.draft.at') <= ?`,
        cutoff,
      )
      .toArray() as { id: string }[];
    for (const { id } of stale) {
      // One body in memory at a time.
      const [row] = sql.exec('SELECT data FROM tabs WHERE id = ?', id).toArray() as {
        data: string;
      }[];
      const tab = withDraftDiscarded(JSON.parse(row!.data) as Tab);
      sql.exec(
        'UPDATE tabs SET data = ?, element_count = ?, rev = rev + 1 WHERE id = ?',
        JSON.stringify(tab),
        drawnCountWithWriting(tab),
        id,
      );
    }
    if (stale.length > 0) console.info('[page-edit] stale drafts dropped', { pages: stale.length });
    return stale.length;
  } catch (error) {
    console.warn('[page-edit] draft upkeep failed', { error: String(error) });
    return 0;
  }
}
