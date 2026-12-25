// A tab's own fields read the way every renderer assumes them (docs/specs/006-project/layers.md
// "Data model"): the shared ones (@liveworkspace/model-core/tab-fields: layers, the backdrop's colours and numbers),
// the dot vote, which liveplanner's tabs also carry, and the fields of retired features (a tab's pages and their
// writing), dropped as they are read. The stored-tab migration and a peer's tab patch run this.
import { isRecord } from '@liveworkspace/model-core/is-record';
import { settleTabFields as settleSharedTabFields } from '@liveworkspace/model-core/tab-fields';
import { CUSTOM_FIELD_ID_PATTERN } from '@liveplanner/items';

// What a tab carried for Pages mode, which nothing reads any more.
const RETIRED_FIELDS = ['pages', 'articles', 'pageOrientation'] as const;

// A dot vote as its tallies read it (docs/specs/012-collaboration/session-tools.md): `votes` a map of element id to
// the voters' ids. A vote that is not an object is no vote; its map's entries that are not lists of ids are
// dropped, and a map that is not one reads as no dots. The same vote back when nothing needed doing.
// Its `voteField` (Count In) is a custom field's id or nothing: anything else is dropped, so the tally counts in the
// built-in Votes.
function settleVote(v: unknown): unknown {
  if (!isRecord(v)) return undefined;
  const field = v.voteField;
  if (field !== undefined && !(typeof field === 'string' && CUSTOM_FIELD_ID_PATTERN.test(field))) {
    const { voteField: _dropped, ...rest } = v;
    return settleVote(rest);
  }
  const votes = v.votes;
  if (!isRecord(votes)) return { ...v, votes: {} };
  const ok = (ids: unknown) => Array.isArray(ids) && ids.every((id) => typeof id === 'string');
  if (Object.values(votes).every(ok)) return v;
  return { ...v, votes: Object.fromEntries(Object.entries(votes).filter(([, ids]) => ok(ids))) };
}

/** The tab with its raw-read fields settled: the shared ones, a dot vote's tallies lists of ids, and no retired
 *  field. The same object when nothing needed doing, so the common read allocates nothing. */
export function settleTabFields<T extends object>(tab: T): T {
  const t = settleSharedTabFields(tab) as T & Record<string, unknown>;
  const vote = t.vote === undefined ? undefined : settleVote(t.vote);
  const retired = RETIRED_FIELDS.filter((k) => t[k] !== undefined);
  if (vote === t.vote && retired.length === 0) return t;
  const out: Record<string, unknown> = { ...t, vote };
  if (vote === undefined) delete out.vote;
  for (const k of retired) delete out[k];
  return out as T;
}
