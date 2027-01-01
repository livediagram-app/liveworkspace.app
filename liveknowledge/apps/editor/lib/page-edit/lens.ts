// The lens the editor works on a page through (docs/specs/030-knowledgebase/blueprints/editing.md "The choice"): in
// edit mode the page as its draft, the draft's writing under the saved flow's id and the page as tall as the draft, so
// nothing in the article engine knows a draft exists; in read mode the page as it is saved, locked for an Editor so
// nothing of it can change. Every commit and tick on the page being edited is lifted into the lens before its map
// runs and lowered back after it (useEditorDocument), which is how the draft is written. Pure.
import {
  DRAFT_FLOW,
  draftHavingMade,
  draftHavingTaken,
  draftOf,
  elementsAsPlaced,
  holdsDraft,
  pagesOf,
  savedFlowOf,
  touchedDraft,
  withArticlePageHeight,
  withDraftMade,
  withoutDraft,
  zoneMembersLeaving,
  type ArticleFlow,
  type Tab,
  type TabDraft,
  type TakenElement,
} from '@liveknowledge/document';

const editLenses = new WeakMap<Tab, Tab>();
const readLenses = new WeakMap<Tab, Tab>();
const lockedReadLenses = new WeakMap<Tab, Tab>();

const heightOf = (tab: Tab, flow: string): number | undefined =>
  pagesOf(tab).find((p) => p.flow === flow)?.fit?.height;

/** The page as its draft: the real tab itself while it has none, so entering edit mode lays nothing out again. */
export function pageEditLens(tab: Tab): Tab {
  const cached = editLenses.get(tab);
  if (cached) return cached;
  const draft = draftOf(tab);
  const flow = savedFlowOf(tab);
  let lens = tab;
  if (draft && flow) {
    const { [DRAFT_FLOW]: _draft, ...saved } = tab.articles ?? {};
    void _draft;
    const { draft: _record, ...rest } = tab;
    void _record;
    const drafted: Tab = { ...rest, articles: { ...saved, [flow]: draft.flow } };
    lens =
      draft.record.height !== undefined
        ? withArticlePageHeight(drafted, flow, draft.record.height)
        : drafted;
  } else if (holdsDraft(tab)) {
    // Half a draft: it is not shown, and the next change makes a whole one.
    lens = withoutDraft(tab);
  }
  editLenses.set(tab, lens);
  return lens;
}

/** The page as it is saved: no draft, and locked for a person who could otherwise change it (read mode). */
export function pageReadLens(tab: Tab, lock: boolean): Tab {
  const cache = lock ? lockedReadLenses : readLenses;
  const cached = cache.get(tab);
  if (cached) return cached;
  const saved = withoutDraft(tab);
  const lens = lock && saved.locked !== true ? { ...saved, locked: true } : saved;
  cache.set(tab, lens);
  return lens;
}

/** Who is changing the draft, and when, for its record. */
export type LensWriter = { by: string; now: () => number };

// What a change did to which elements the page has: the ids it added, and the ones it took off, each as the saved page
// has it. Not a margin note's marker: that goes with its words (withDraftDiscarded).
type ElementsChange = { added: string[]; gone: TakenElement[] };
const NO_CHANGE: ElementsChange = { added: [], gone: [] };

/** `leaving`: the elements of a drawing this change took out of the writing. They come off the page just after it
 *  (useArticleIntake), when the draft no longer says where the drawing stood, so they are kept now. */
function elementsChange(
  real: Tab,
  before: Tab,
  after: Tab,
  leaving: ReadonlySet<string>,
): ElementsChange {
  // A drag's frames change elements, add none and take none: told apart without a set of ids.
  const same =
    after.elements === before.elements ||
    (after.elements.length === before.elements.length &&
      after.elements.every((el, i) => el.id === before.elements[i]!.id));
  if (same && leaving.size === 0) return NO_CHANGE;
  const had = new Set(before.elements.map((el) => el.id));
  const has = new Set(after.elements.map((el) => el.id));
  const added = after.elements
    .filter((el) => !had.has(el.id) && el.type !== 'article-note')
    .map((el) => el.id);
  if (leaving.size === 0 && before.elements.every((el) => has.has(el.id)))
    return { added, gone: [] };
  // What each stood on is one of the page's own, still on it: not an added one, nor one kept as taken already.
  const record = draftOf(real)?.record;
  const passed = new Set([
    ...(record?.made ?? []),
    ...(record?.taken ?? []).map((t) => t.element.id),
  ]);
  const gone: TakenElement[] = [];
  let under: string | null = null;
  for (const element of elementsAsPlaced(real)) {
    if (element.type === 'article-note' || passed.has(element.id)) continue;
    if (!has.has(element.id) || leaving.has(element.id)) gone.push({ element, after: under });
    under = element.id;
  }
  return { added, gone };
}

const NONE_LEAVING: ReadonlySet<string> = new Set();

const draftHaving = (record: TabDraft, change: ElementsChange): TabDraft =>
  draftHavingMade(draftHavingTaken(record, change.gone), change.added);

/**
 * The real tab after a change made through the edit lens. The saved writing and the saved page's height are put
 * back; what the change wrote under the saved flow's id and the page height it laid out go to the draft, which the
 * first such change makes. Everything else the change made (a rename, an element) is kept as made. The real tab
 * itself when the change made nothing. `typed`: the change is the layout of writing typed here, which may still wait to
 * be written. With no draft yet the height it asks for is that writing's, not the saved page's: the saved page keeps its
 * own, and the draft takes the next layout's once the writing makes one.
 */
export function lowerPage(
  real: Tab,
  lifted: Tab,
  mapped: Tab,
  writer: LensWriter,
  typed = false,
): Tab {
  if (mapped === lifted) return real;
  const flow = savedFlowOf(real);
  if (!flow) return mapped;
  const was = lifted.articles?.[flow];
  const now = mapped.articles?.[flow];
  const writingChanged = now !== undefined && now !== was;
  const heightBefore = heightOf(lifted, flow);
  const heightAfter = heightOf(mapped, flow);
  const heightChanged = heightAfter !== undefined && heightAfter !== heightBefore;
  const draft = draftOf(real);
  const savedWriting = real.articles?.[flow];
  const writingWas = draft?.flow ?? savedWriting;
  const leaving =
    writingChanged && writingWas ? zoneMembersLeaving(real, writingWas, now) : NONE_LEAVING;
  const change = elementsChange(real, lifted, mapped, leaving);
  const elementsChanged = change.added.length > 0 || change.gone.length > 0;
  // No draft and only the saved page's own height settled: that is the saved page's, as it always was.
  if (!draft && !writingChanged && !elementsChanged) {
    if (!typed || !heightChanged) return mapped;
    return mapped.elements === lifted.elements ? real : { ...mapped, pages: real.pages };
  }
  const savedHeight = heightOf(real, flow);
  const keptPages =
    savedHeight !== undefined
      ? withArticlePageHeight(mapped, flow, savedHeight).pages
      : mapped.pages;
  const { [DRAFT_FLOW]: _lensDraft, ...mappedFlows } = mapped.articles ?? {};
  void _lensDraft;
  const base: Tab = {
    ...mapped,
    ...(keptPages ? { pages: keptPages } : {}),
    articles: { ...mappedFlows, ...(savedWriting ? { [flow]: savedWriting } : {}) },
  };
  delete base.draft;
  if (!draft) {
    // Something added or taken off and no word changed (a picture dropped on the page, or deleted) makes one too:
    // Cancel then puts the page back.
    const writing = now ?? savedWriting;
    if (!writing) return mapped;
    const drafted = withDraftMade(
      base,
      writing,
      writer.by,
      writer.now(),
      heightChanged ? heightAfter : undefined,
    );
    return elementsChanged ? { ...drafted, draft: draftHaving(drafted.draft!, change) } : drafted;
  }
  // The record moves only as far as the change asks: a typing stream within a minute keeps it as it is.
  const touched = draftHaving(
    writingChanged ? touchedDraft(draft.record, writer.by, writer.now()) : draft.record,
    change,
  );
  // Unmoved, the stored record itself, so the sync sees nothing to send for it.
  const record = heightChanged
    ? { ...touched, height: heightAfter }
    : touched === draft.record
      ? real.draft!
      : touched;
  return {
    ...base,
    articles: {
      ...base.articles,
      [DRAFT_FLOW]: writingChanged ? now : (real.articles![DRAFT_FLOW] as ArticleFlow),
    },
    draft: record,
  };
}

/** The tabs with the page being edited through its edit lens. The same array when that page is not among them. */
export function liftTabs(ts: Tab[], editing: string): Tab[] {
  const i = ts.findIndex((t) => t.id === editing);
  if (i < 0) return ts;
  const lens = pageEditLens(ts[i]!);
  if (lens === ts[i]) return ts;
  const out = ts.slice();
  out[i] = lens;
  return out;
}

/** The real tabs after a map over the lifted ones: the edited page lowered (lowerPage), the rest as mapped. The real
 *  array itself when nothing changed. */
export function lowerTabs(
  real: Tab[],
  lifted: Tab[],
  mapped: Tab[],
  editing: string,
  writer: LensWriter,
  typed = false,
): Tab[] {
  if (mapped === lifted) return real;
  const lens = lifted.find((t) => t.id === editing);
  const out = mapped.map((t) => {
    if (t.id !== editing || !lens) return t;
    const before = real.find((r) => r.id === editing);
    return before ? lowerPage(before, lens, t, writer, typed) : t;
  });
  return out.length === real.length && out.every((t, i) => t === real[i]) ? real : out;
}
