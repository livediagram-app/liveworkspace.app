// A resync's fetched tab with this editor's unsaved edits put back on top (docs/specs/012-collaboration/
// resync-without-reload.md "Fault 2"). A resync re-reads a tab because ops were missed, but what was edited
// here and not yet saved (offline, or inside the debounce) is not on the server: overwriting with the fetched
// copy threw it away. Each element changed, added or deleted here since the last save (judged against the save
// baseline, by content, since a peer's op makes new objects on both sides) is applied to the fetched elements, but
// for the content everyone shares on it (resync-shared-fields.ts); so is each tab field changed here. The baseline then moves to the fetched copy, so the next save sends exactly
// these edits. Pure.
import {
  mergeThread,
  mergeTicks,
  rebaseSharedFields,
  takeMine,
} from '@liveworkspace/workbench/lib/resync-shared-fields';
import {
  COMMENTS_MAX,
  applyArticleOps,
  articlesOf,
  diffArticleFlow,
  type ArticleFlow,
  type Element,
  type Tab,
} from '@liveknowledge/document';

// What everyone shares on an element, which travels as deltas and not with it.
const SHARED = {
  commentThread: mergeThread(COMMENTS_MAX),
  action: takeMine,
  checklistItems: mergeTicks,
};
const rebaseElement = (theirs: Element, mine: Element, was: Element) =>
  rebaseSharedFields(theirs, mine, was, SHARED);

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function rebaseLocalEdits(fetched: Tab, screen: Tab, baseline: Tab | undefined): Tab {
  if (!baseline) return fetched;
  const baseById = new Map(baseline.elements.map((e) => [e.id, e] as const));
  const screenIds = new Set(screen.elements.map((e) => e.id));
  const changed = new Map<string, { el: Element; was: Element }>();
  const added: Element[] = [];
  for (const el of screen.elements) {
    const was = baseById.get(el.id);
    if (!was) added.push(el);
    else if (!same(was, el)) changed.set(el.id, { el, was });
  }
  const deleted = new Set(baseline.elements.filter((e) => !screenIds.has(e.id)).map((e) => e.id));
  const fields: Partial<Tab> = {};
  // A field cleared here is a field the screen no longer has (a tab look reset deletes its font or
  // finish, the last swatch override cleared drops them), so the keys come from both sides: one only
  // the baseline holds is an edit too, and the fetched copy must lose it.
  const cleared: (keyof Tab)[] = [];
  const keys = new Set([...Object.keys(screen), ...Object.keys(baseline)] as (keyof Tab)[]);
  for (const key of keys) {
    if (key === 'elements') continue;
    if (same(screen[key], baseline[key])) continue;
    // The writing goes back block by block, as a peer's article ops do (docs/specs/007-editor/article-pages.md
    // "Collaboration"): taking the whole field dropped the blocks a peer wrote while this editor was away, and the
    // next save then sent their removal to everyone.
    if (key === 'articles') {
      Object.assign(fields, { articles: rebaseArticles(fetched, screen, baseline) });
      continue;
    }
    if (key in screen) Object.assign(fields, { [key]: screen[key] });
    else cleared.push(key);
  }
  if (
    changed.size === 0 &&
    added.length === 0 &&
    deleted.size === 0 &&
    Object.keys(fields).length === 0 &&
    cleared.length === 0
  )
    return fetched;
  const fetchedIds = new Set(fetched.elements.map((e) => e.id));
  const elements = [
    ...fetched.elements
      .filter((e) => !deleted.has(e.id))
      .map((e) => {
        const own = changed.get(e.id);
        return own ? rebaseElement(e, own.el, own.was) : e;
      }),
    ...added.filter((e) => !fetchedIds.has(e.id)),
  ];
  const out: Tab = { ...fetched, ...fields, elements };
  for (const key of cleared) delete out[key];
  if (out.articles === undefined) delete out.articles;
  return out;
}

// The fetched articles with what was written here since the last save applied to them: each article changed here
// as its ops from the baseline, each removed here removed. Undefined when none is left.
function rebaseArticles(
  fetched: Tab,
  screen: Tab,
  baseline: Tab,
): Record<string, ArticleFlow> | undefined {
  const was = articlesOf(baseline);
  const now = articlesOf(screen);
  const out = { ...articlesOf(fetched) };
  for (const flow of Object.keys(was)) if (!(flow in now)) delete out[flow];
  for (const [flow, doc] of Object.entries(now)) {
    if (was[flow] !== undefined && same(was[flow], doc)) continue;
    out[flow] = applyArticleOps(out[flow], diffArticleFlow(was[flow], doc));
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** A peer's whole-tab op on screen: `applied` is `prev` with the op, and `savedBefore` the save baseline from before it.
 *  The op is the peer's tab as they saved it, so what was edited here and not saved yet is put back on top, or a paste
 *  of many elements would take it off the screen and, the baseline moving too, out of every save. */
export function keepUnsavedEdits(
  prev: Tab[],
  applied: Tab[],
  savedBefore: readonly Tab[],
  tabId: string,
): Tab[] {
  const mine = prev.find((t) => t.id === tabId);
  const saved = savedBefore.find((t) => t.id === tabId);
  if (!mine || !saved || mine === saved) return applied;
  return applied.map((t) => (t.id === tabId ? rebaseLocalEdits(t, mine, saved) : t));
}
