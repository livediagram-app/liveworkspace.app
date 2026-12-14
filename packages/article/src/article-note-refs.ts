// The margin notes an article's writing names (livedocuments/docs/specs/007-editor/article-pages.md "Comments and
// actions"): a run's `note` mark is the id of the marker element that carries its comment thread or action. When a
// tab's elements take fresh ids (a Duplicate), the marks must follow their markers, or the copy's text names markers
// left on the source tab and its comments come loose from the words they are about.

/**
 * `articles` (a tab's flows, by flow id) with every run's `note` mark re-pointed through `ids` (old element id to
 * new). A mark whose marker is not in `ids` is left as it is. The same object back when nothing is re-pointed, so a
 * tab without notes costs one walk and no copy.
 */
export function withNoteRefsRemapped<T>(articles: T, ids: ReadonlyMap<string, string>): T {
  if (ids.size === 0 || articles === null || typeof articles !== 'object') return articles;
  return remap(articles, ids) as T;
}

// Runs sit in paragraphs, list items, quotes and table cells alike, so the walk reads every array and object and
// re-points any run (an object with its `text`) that carries a `note`.
function remap(value: unknown, ids: ReadonlyMap<string, string>): unknown {
  if (Array.isArray(value)) {
    let out: unknown[] | null = null;
    for (let i = 0; i < value.length; i++) {
      const next = remap(value[i], ids);
      if (next !== value[i]) (out ??= value.slice())[i] = next;
    }
    return out ?? value;
  }
  if (value === null || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  if (typeof record.text === 'string' && typeof record.note === 'string') {
    const moved = ids.get(record.note);
    return moved ? { ...record, note: moved } : value;
  }
  let out: Record<string, unknown> | null = null;
  for (const key of Object.keys(record)) {
    const next = remap(record[key], ids);
    if (next !== record[key]) (out ??= { ...record })[key] = next;
  }
  return out ?? value;
}
