// A tab's own fields read the way every renderer assumes them (docs/specs/006-document/layers.md
// "Data model"): the shared ones (@liveworkspace/model-core/tab-fields: layers, the backdrop's colours and numbers)
// and the dot vote, which livediagram's tabs also carry. The stored-tab migration and a peer's tab patch run this.
import { isRecord } from '@liveworkspace/model-core/is-record';
import { settleTabFields as settleSharedTabFields } from '@liveworkspace/model-core/tab-fields';

// A dot vote as its tallies read it (docs/specs/012-collaboration/session-tools.md): `votes` a map of element id to
// the voters' ids. A vote that is not an object is no vote; its map's entries that are not lists of ids are
// dropped, and a map that is not one reads as no dots. The same vote back when nothing needed doing.
function settleVote(v: unknown): unknown {
  if (!isRecord(v)) return undefined;
  const votes = v.votes;
  if (!isRecord(votes)) return { ...v, votes: {} };
  const ok = (ids: unknown) => Array.isArray(ids) && ids.every((id) => typeof id === 'string');
  if (Object.values(votes).every(ok)) return v;
  return { ...v, votes: Object.fromEntries(Object.entries(votes).filter(([, ids]) => ok(ids))) };
}

/** The tab with its raw-read fields settled: the shared ones, and a dot vote's tallies lists of ids. The same object
 *  when nothing needed doing, so the common read allocates nothing. */
export function settleTabFields<T extends object>(tab: T): T {
  const t = settleSharedTabFields(tab) as T & { vote?: unknown };
  if (t.vote === undefined) return t;
  const vote = settleVote(t.vote);
  if (vote === t.vote) return t;
  const out: Record<string, unknown> = { ...t, vote };
  if (vote === undefined) delete out.vote;
  return out as T;
}
