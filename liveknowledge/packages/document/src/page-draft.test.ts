import { describe, expect, it } from 'vitest';
import {
  DRAFT_FLOW,
  DRAFT_KEEP_MS,
  DRAFT_TOUCH_MS,
  blockPrint,
  DRAFT_MADE_MAX,
  draftDiffers,
  DRAFT_TAKEN_CHARS,
  DRAFT_TAKEN_MAX,
  draftHavingMade,
  draftHavingTaken,
  draftWithBoth,
  elementsAsPlaced,
  zoneMembersLeaving,
  draftIsStale,
  draftOf,
  holdsDraft,
  isDraftFlow,
  layOutPages,
  mergeDraftOverSaved,
  pagesOf,
  pageTitleOf,
  parseTabDraft,
  printsOf,
  savedArticleOf,
  savedArticlesOf,
  savedChangesUnderDraft,
  savedFlowOf,
  touchedDraft,
  withDraftDiscarded,
  withDraftMade,
  withDraftSaved,
  withoutDraft,
  withoutDraftData,
  withPageTitle,
  type ArticleBlock,
  type ArticleFlow,
  type Tab,
} from './index';

// docs/specs/030-knowledgebase/editing.md; blueprint blueprints/editing.md "Interfaces and contracts".

const para = (id: string, text: string, style?: 'title'): ArticleBlock => ({
  id,
  type: 'paragraph',
  ...(style ? { style } : {}),
  runs: text ? [{ text }] : [],
});

const flowOf = (...blocks: ArticleBlock[]): ArticleFlow => ({ blocks });

const page = (blocks: ArticleBlock[], extra: Partial<Tab> = {}): Tab => ({
  id: 't1',
  name: 'Onboarding',
  elements: [],
  pages: [
    {
      id: 'p1',
      orientation: 'portrait',
      kind: 'article',
      flow: 'art-1',
      size: 'fit',
      fit: { width: 856, height: 400 },
    },
  ],
  articles: { 'art-1': flowOf(...blocks) },
  ...extra,
});

const saved = [para('t', 'Onboarding', 'title'), para('a', 'First'), para('b', 'Second')];

describe('the saved writing', () => {
  it('never includes the draft', () => {
    const tab = withDraftMade(page(saved), flowOf(para('t', 'Draft', 'title')), 'Priya', 1);
    expect(Object.keys(savedArticlesOf(tab))).toEqual(['art-1']);
    expect(savedFlowOf(tab)).toBe('art-1');
    expect(savedArticleOf(tab)?.blocks.map((b) => b.id)).toEqual(['t', 'a', 'b']);
    // The title and name follow the saved writing, not the draft.
    expect(pageTitleOf(tab)).toBe('Onboarding');
  });

  it('keeps its object while the articles do', () => {
    const tab = withDraftMade(page(saved), flowOf(para('t', 'x')), 'Priya', 1);
    expect(savedArticlesOf(tab)).toBe(savedArticlesOf(tab));
    const plain = page(saved);
    expect(savedArticlesOf(plain)).toBe(savedArticlesOf(plain));
  });

  it('falls back to the first saved flow when no page names one', () => {
    const tab = { ...page(saved), pages: [] } as Tab;
    expect(savedFlowOf(tab)).toBe('art-1');
    expect(savedFlowOf({ id: 'x', name: '', elements: [] } as Tab)).toBeUndefined();
    expect(savedArticleOf({ id: 'x', name: '', elements: [] } as Tab)).toBeUndefined();
  });
});

describe('the draft record', () => {
  it('reads defensively', () => {
    expect(parseTabDraft(null)).toBeUndefined();
    expect(parseTabDraft([])).toBeUndefined();
    expect(parseTabDraft({ by: 1, at: 1 })).toBeUndefined();
    expect(parseTabDraft({ by: 'a', at: Number.NaN })).toBeUndefined();
    expect(
      parseTabDraft({ by: 'x'.repeat(200), at: 5, height: -3, base: { a: 'p', b: 2, '': 'q' } }),
    ).toEqual({ by: 'x'.repeat(80), at: 5, base: { a: 'p' } });
    expect(parseTabDraft({ by: 'a', at: 1, height: 900, base: [] })).toEqual({
      by: 'a',
      at: 1,
      height: 900,
      base: {},
    });
  });

  it('caps the base at the article block limit', () => {
    const base = Object.fromEntries(Array.from({ length: 5100 }, (_, i) => [`b${i}`, 'p']));
    expect(Object.keys(parseTabDraft({ by: 'a', at: 1, base })!.base)).toHaveLength(5000);
  });

  it('is touched at most once a minute by the same person', () => {
    const r = { by: 'Priya', at: 1000, base: {} };
    expect(touchedDraft(r, 'Priya', 1000 + DRAFT_TOUCH_MS - 1)).toBe(r);
    expect(touchedDraft(r, 'Priya', 1000 + DRAFT_TOUCH_MS)).toEqual({
      ...r,
      at: 1000 + DRAFT_TOUCH_MS,
    });
    expect(touchedDraft(r, 'Sam', 1001)).toEqual({ by: 'Sam', at: 1001, base: {} });
  });
});

describe('making, discarding and stripping a draft', () => {
  it('makes both halves, with the saved blocks as its base', () => {
    const tab = withDraftMade(page(saved), flowOf(...saved, para('c', 'Third')), 'Priya', 7, 610);
    const draft = draftOf(tab)!;
    expect(draft.flow.blocks.map((b) => b.id)).toEqual(['t', 'a', 'b', 'c']);
    expect(draft.record).toEqual({
      by: 'Priya',
      at: 7,
      height: 610,
      base: printsOf(flowOf(...saved)),
    });
    expect(holdsDraft(tab)).toBe(true);
    expect(holdsDraft(page(saved))).toBe(false);
  });

  it('answers no draft for a half of one', () => {
    const tab = withDraftMade(page(saved), flowOf(...saved), 'Priya', 7);
    expect(draftOf({ ...tab, draft: undefined })).toBeNull();
    expect(draftOf({ ...page(saved), draft: { by: 'a', at: 1, base: {} } })).toBeNull();
  });

  it('discards and strips both halves, and keeps a tab with none as it is', () => {
    const plain = page(saved);
    const tab = withDraftMade(plain, flowOf(...saved), 'Priya', 7);
    const gone = withDraftDiscarded(tab);
    expect(holdsDraft(gone)).toBe(false);
    expect(gone.articles).toEqual(plain.articles);
    expect(withoutDraft(plain)).toBe(plain);
    const recordOnly = { ...plain, draft: { by: 'a', at: 1, base: {} } };
    expect(holdsDraft(withoutDraft(recordOnly))).toBe(false);
    expect(withoutDraft(recordOnly).articles).toBe(plain.articles);
  });

  it('drops the margin notes only the draft marked, and keeps those the saved writing marks', () => {
    const marked = (id: string, note: string): ArticleBlock => ({
      id,
      type: 'paragraph',
      runs: [{ text: 'on-call', note, nk: 'action' }],
    });
    const marker = (id: string) => ({ id, type: 'article-note', kind: 'action', x: 0, y: 0 });
    const plain = page([...saved, marked('c', 'kept')], {
      elements: [
        marker('kept'),
        marker('draft-only'),
        { id: 'box', type: 'shape' },
      ] as unknown as Tab['elements'],
    });
    const tab = withDraftMade(
      plain,
      flowOf(...saved, marked('c', 'kept'), marked('d', 'draft-only')),
      'Priya',
      7,
    );
    expect(withDraftDiscarded(tab).elements.map((e) => e.id)).toEqual(['kept', 'box']);
    // Saved, the draft's note is the page's own.
    expect(withDraftSaved(tab).elements.map((e) => e.id)).toEqual(['kept', 'draft-only', 'box']);
  });

  it('keeps a note with a conversation whose saved words went under the draft, on Save and on Discard', () => {
    // page-comments.md "Detached": a note started on saved words, holding a comment, whose words an agent's
    // write_article (or a restore) took from the saved page while the draft was open.
    const marked: ArticleBlock = {
      id: 'c',
      type: 'paragraph',
      runs: [{ text: 'on-call', note: 'held' }],
    };
    const thread = {
      resolved: false,
      comments: [
        { id: 'k1', text: 'Who covers this?', createdAt: 1, authorName: 'A', authorColor: '#000' },
      ],
    };
    const held = {
      id: 'held',
      type: 'article-note',
      kind: 'comment',
      x: 0,
      y: 0,
      commentThread: thread,
    };
    const started = { ...held, id: 'started' };
    const plain = page([...saved, marked], {
      elements: [held, started] as unknown as Tab['elements'],
    });
    const drafted = withDraftMade(
      plain,
      flowOf(...saved, marked, {
        id: 'd',
        type: 'paragraph',
        runs: [{ text: 'new', note: 'started' }],
      }),
      'Priya',
      7,
    );
    const agentWrote = {
      ...drafted,
      articles: { ...drafted.articles, 'art-1': flowOf(...saved, para('c', 'on-call')) },
    } as Tab;
    expect(withDraftSaved(agentWrote).elements.map((e) => e.id)).toEqual(['held', 'started']);
    // Discarded, the note started on the draft's own words goes with them (editing.md "Cancel"); the other stays.
    expect(withDraftDiscarded(agentWrote).elements.map((e) => e.id)).toEqual(['held']);
  });

  it('says whether the draft differs from the saved page', () => {
    expect(draftDiffers(page(saved))).toBe(false);
    expect(draftDiffers(withDraftMade(page(saved), flowOf(...saved), 'P', 1))).toBe(false);
    expect(
      draftDiffers(withDraftMade(page(saved), flowOf(para('t', 'New', 'title')), 'P', 1)),
    ).toBe(true);
    const noSaved = withDraftMade(
      { id: 't', name: '', elements: [] },
      flowOf(para('x', 'y')),
      'P',
      1,
    );
    expect(draftDiffers(noSaved)).toBe(true);
  });

  it('is stale after thirty days untouched', () => {
    const tab = withDraftMade(page(saved), flowOf(...saved), 'P', 1000);
    expect(draftIsStale(tab, 1000 + DRAFT_KEEP_MS - 1)).toBe(false);
    expect(draftIsStale(tab, 1000 + DRAFT_KEEP_MS)).toBe(true);
    expect(draftIsStale(page(saved), Number.MAX_SAFE_INTEGER)).toBe(false);
  });
});

describe('Save', () => {
  it('makes the draft the saved page, names the page from its Title and takes its height', () => {
    const draft = flowOf(
      para('t', 'Getting Started', 'title'),
      para('a', 'First, edited'),
      para('c', 'New'),
    );
    const tab = withDraftMade(page(saved), draft, 'Priya', 1, 980);
    const out = withDraftSaved(tab);
    expect(holdsDraft(out)).toBe(false);
    expect(out.articles!['art-1']!.blocks).toEqual(draft.blocks);
    expect(out.name).toBe('Getting Started');
    expect(out.pages![0]!.fit!.height).toBe(980);
  });

  it('keeps the name when the Title is blank, and the height when the draft has none', () => {
    const tab = withDraftMade(page(saved), flowOf(para('t', '', 'title'), para('a', 'x')), 'P', 1);
    const out = withDraftSaved(tab);
    expect(out.name).toBe('Onboarding');
    expect(out.pages![0]!.fit!.height).toBe(400);
  });

  it('answers a tab with no draft as it is, and drops a stray half', () => {
    const plain = page(saved);
    expect(withDraftSaved(plain)).toBe(plain);
    const stray = { ...plain, draft: { by: 'a', at: 1, base: {} } };
    expect(holdsDraft(withDraftSaved(stray))).toBe(false);
    const noFlow = withDraftMade(
      { id: 't', name: 'n', elements: [] },
      flowOf(para('x', 'y')),
      'P',
      1,
    );
    expect(holdsDraft(withDraftSaved(noFlow))).toBe(false);
  });
});

describe('an agent writing under a draft', () => {
  const base = printsOf(flowOf(...saved));

  it('is nothing to merge when nothing moved', () => {
    const draft = flowOf(para('a', 'Mine'));
    expect(mergeDraftOverSaved(base, draft, flowOf(...saved))).toBe(draft);
    expect(mergeDraftOverSaved(base, draft, undefined)).toBe(draft);
  });

  it("keeps the draft's changed blocks and the agent's others", () => {
    // The draft changed `a`; the agent changed `a` and `b`, and added `n` after `b`.
    const draft = flowOf(saved[0]!, para('a', 'Mine'), saved[2]!);
    const agent = flowOf(
      saved[0]!,
      para('a', 'Agent'),
      para('b', 'Agent b'),
      para('n', 'Agent new'),
    );
    const out = mergeDraftOverSaved(base, draft, agent);
    expect(
      out.blocks.map((b) => [b.id, (b as { runs: { text: string }[] }).runs[0]?.text]),
    ).toEqual([
      ['t', 'Onboarding'],
      ['a', 'Mine'],
      ['b', 'Agent b'],
      ['n', 'Agent new'],
    ]);
  });

  it("keeps the agent's removal of a block the draft left alone, and the draft's removal of one", () => {
    // The agent removed `b`; the draft removed `a`.
    const draft = flowOf(saved[0]!, saved[2]!, para('d', 'Draft new'));
    const agent = flowOf(saved[0]!, saved[1]!, para('z', 'Agent first'));
    const out = mergeDraftOverSaved(base, draft, agent);
    expect(out.blocks.map((b) => b.id)).toEqual(['t', 'z', 'd']);
  });

  it('puts a block the agent added at the top first', () => {
    const agent = flowOf(para('top', 'Agent top'), ...saved);
    const out = mergeDraftOverSaved(base, flowOf(...saved), agent);
    expect(out.blocks.map((b) => b.id)).toEqual(['top', 't', 'a', 'b']);
  });

  it('counts the blocks the agent changed', () => {
    const tab = withDraftMade(page(saved), flowOf(...saved), 'P', 1);
    expect(savedChangesUnderDraft(tab)).toBe(0);
    const agentWrote = {
      ...tab,
      articles: { ...tab.articles, 'art-1': flowOf(saved[0]!, para('a', 'Agent')) },
    } as Tab;
    // `a` changed and `b` went.
    expect(savedChangesUnderDraft(agentWrote)).toBe(2);
    expect(savedChangesUnderDraft(page(saved))).toBe(0);
    expect(withDraftSaved(agentWrote).articles!['art-1']!.blocks.map((b) => b.id)).toEqual([
      't',
      'a',
    ]);
  });

  it('prints the same value the same, and tells two values apart', () => {
    expect(blockPrint(para('a', 'x'))).toBe(blockPrint(para('a', 'x')));
    expect(blockPrint(para('a', 'x'))).not.toBe(blockPrint(para('a', 'y')));
  });

  it('never names a draft flow as a generated one', () => {
    expect(DRAFT_FLOW).not.toMatch(/^art-/);
    expect(isDraftFlow(DRAFT_FLOW)).toBe(true);
    expect(isDraftFlow('art-1')).toBe(false);
  });
});

describe('withoutDraftData', () => {
  it('takes the draft out of stored JSON, and leaves any other text as it is', () => {
    const stored = JSON.stringify({
      elements: [],
      articles: { main: { blocks: [] }, [DRAFT_FLOW]: { blocks: [] } },
      draft: { by: 'Priya', at: 1 },
    });
    expect(JSON.parse(withoutDraftData(stored))).toEqual({
      elements: [],
      articles: { main: { blocks: [] } },
    });
    const plain = JSON.stringify({ elements: [], articles: { main: { blocks: [] } } });
    expect(withoutDraftData(plain)).toBe(plain);
    const mentions = JSON.stringify({ elements: [], name: '"draft"' });
    expect(withoutDraftData(mentions)).toBe(mentions);
    expect(withoutDraftData('{"draft": oops')).toBe('{"draft": oops');
    expect(withoutDraftData('["draft"]')).toBe('["draft"]');
  });
});

describe('a rename under an open draft', () => {
  // The page tree's Rename writes the saved Title (withPageTitle); with a draft open it renames the draft's too.
  const drafted = () =>
    withDraftMade(
      page(saved),
      flowOf(para('t', 'Onboarding', 'title'), para('a', 'First, edited'), para('b', 'Second')),
      'Priya',
      1,
    );

  it('is not an agent changing the saved page, and Save keeps the new name', () => {
    const renamed = withPageTitle({ ...drafted(), name: 'Welcome' }, 'Welcome');
    expect(pageTitleOf(renamed)).toBe('Welcome');
    expect(savedChangesUnderDraft(renamed)).toBe(0);
    expect(draftOf(renamed)?.flow.blocks[0]).toMatchObject({ runs: [{ text: 'Welcome' }] });
    // The draft's other writing is kept, and Save keeps the name.
    const done = withDraftSaved(renamed);
    expect(done.name).toBe('Welcome');
    expect(pageTitleOf(done)).toBe('Welcome');
    expect(savedArticleOf(done)?.blocks[1]).toMatchObject({ runs: [{ text: 'First, edited' }] });
  });

  it('still flags an agent’s real write under the draft', () => {
    const renamed = withPageTitle(drafted(), 'Welcome');
    const agent: Tab = {
      ...renamed,
      articles: {
        ...renamed.articles,
        'art-1': flowOf(...savedArticleOf(renamed)!.blocks.slice(0, 2), para('b', 'Agent wrote')),
      },
    };
    expect(savedChangesUnderDraft(agent)).toBe(1);
  });

  it('renames a draft whose Title the writer had changed, and one the draft has no Title for', () => {
    const typed = withDraftMade(
      page(saved),
      flowOf(para('t', 'Typed', 'title'), para('a', 'x')),
      'P',
      1,
    );
    const renamed = withPageTitle(typed, 'Welcome');
    expect(draftOf(renamed)?.flow.blocks[0]).toMatchObject({ runs: [{ text: 'Welcome' }] });
    expect(savedChangesUnderDraft(renamed)).toBe(0);
    const untitled = withDraftMade(page(saved), flowOf(para('a', 'x')), 'P', 1);
    const out = withPageTitle(untitled, 'Welcome');
    expect(draftOf(out)?.flow.blocks).toHaveLength(1);
    expect(savedChangesUnderDraft(out)).toBe(0);
  });

  it('moves the base when the saved Title already said the name', () => {
    const base = drafted();
    const same = withPageTitle(base, 'Onboarding');
    expect(savedChangesUnderDraft(same)).toBe(0);
  });
});

describe('what a draft did to the elements on the page, thrown away with it', () => {
  // docs/specs/030-knowledgebase/editing.md "Cancel": elements are the page's own, so Cancel takes back what was added.
  const { x: left, y: top } = layOutPages(pagesOf(page(saved)))[0]!.rect;
  const zone = (id: string, y: number, more: object = {}): ArticleBlock => ({
    id,
    type: 'zone',
    zone: 'drawing',
    width: 300,
    height: 100,
    at: { page: 'p1', x: 40, y },
    ...more,
  });
  const box = (id: string, y: number, more: object = {}) =>
    ({
      id,
      type: 'shape',
      shape: 'square',
      x: left + 60,
      y: top + y,
      width: 50,
      height: 50,
      ...more,
    }) as Tab['elements'][number];
  const drafted = (
    elements: Tab['elements'],
    writing: ArticleBlock[],
    made: string[],
    savedBlocks: ArticleBlock[],
  ) => {
    const tab = withDraftMade(page(savedBlocks, { elements }), flowOf(...writing), 'Priya', 1);
    return { ...tab, draft: draftHavingMade(tab.draft!, made) };
  };

  it('takes off the ones added, and never one that was there, even inside a drawing the draft added', () => {
    const tab = drafted(
      [box('float', 120), box('new', 130)],
      [...saved, zone('n', 100)],
      ['new', 'undone'],
      saved,
    );
    expect(draftDiffers(tab)).toBe(true);
    const back = withDraftDiscarded(tab);
    expect(back.elements).toEqual([box('float', 120)]);
    expect(holdsDraft(back)).toBe(false);
    // Saved, they are the page's own.
    expect(withDraftSaved(tab).elements).toHaveLength(2);
  });

  it('puts a drawing the draft pushed down back where the saved writing has it, and an object at its size', () => {
    const object = (y: number, more: object = {}) =>
      zone('o', y, { zone: 'object', width: 50, height: 50, ...more });
    const was = [...saved, zone('z', 100), object(300)];
    const tab = drafted(
      [
        box('in', 420),
        { ...box('pic', 600), x: left + 40, width: 80, height: 80 } as Tab['elements'][number],
      ],
      [...saved, para('c', 'More'), zone('z', 400), object(600, { width: 80, height: 80 })],
      [],
      was,
    );
    expect(withDraftDiscarded(tab).elements).toMatchObject([
      { id: 'in', x: left + 60, y: top + 120, width: 50 },
      { id: 'pic', x: left + 40, y: top + 300, width: 50, height: 50 },
    ]);
  });

  it('answers the same elements when the draft touched none', () => {
    const tab = drafted(
      [box('in', 120)],
      [...saved, zone('z', 100)],
      [],
      [...saved, zone('z', 100)],
    );
    expect(withDraftDiscarded(tab).elements).toBe(tab.elements);
  });

  it('frees the end of an arrow that stays and ran to one added', () => {
    const line = (to: object) =>
      ({
        id: 'l',
        type: 'arrow',
        from: { kind: 'free', x: 0, y: 0 },
        to,
      }) as Tab['elements'][number];
    const tab = drafted(
      [box('new', 0), line({ kind: 'pinned', elementId: 'new', anchor: 'w' })],
      saved,
      ['new'],
      saved,
    );
    expect(withDraftDiscarded(tab).elements).toEqual([
      line({ kind: 'free', x: left + 60, y: top + 25 }),
    ]);
    const on = drafted([box('new', 0), line({ kind: 'free', x: 5, y: 5 })], saved, ['new'], saved);
    expect(withDraftDiscarded(on).elements).toEqual([line({ kind: 'free', x: 5, y: 5 })]);
  });

  it('keeps the newest names when there are too many, and reads the record back', () => {
    const record = { by: 'a', at: 1, base: {} };
    expect(draftHavingMade(record, [])).toBe(record);
    const ids = Array.from({ length: DRAFT_MADE_MAX + 5 }, (_, i) => `e${i}`);
    const made = draftHavingMade(draftHavingMade(record, ['old']), ids).made!;
    expect([made.length, made[0]]).toEqual([DRAFT_MADE_MAX, 'e5']);
    expect(parseTabDraft({ ...record, made: ['a', 3, ''] })!.made).toEqual(['a']);
    expect(parseTabDraft({ ...record, made: 'a' })).toEqual(record);
    expect(parseTabDraft({ ...record, made: [] })).toEqual(record);
  });

  const took = (
    tab: Tab,
    ...taken: { element: Tab['elements'][number]; after: string | null }[]
  ) => ({
    ...tab,
    draft: draftHavingTaken(tab.draft!, taken),
  });

  it('puts a drawing cut and pasted elsewhere back in its place, its copy gone', () => {
    const was = [...saved, zone('z', 100)];
    const real = page(was, { elements: [box('under', 700), box('in', 120), box('over', 800)] });
    const cut = took(
      drafted(
        [box('under', 700), box('over', 800), box('copy', 420)],
        [...saved, zone('n', 400)],
        ['copy'],
        was,
      ),
      { element: box('in', 120), after: 'under' },
    );
    expect(draftDiffers(cut)).toBe(true);
    expect(withDraftDiscarded(cut)).toEqual(real);
    expect(withDraftSaved(cut).elements.map((e) => e.id)).toEqual(['under', 'over', 'copy']);
  });

  it('puts each back at its own depth, whatever was taken before or after it', () => {
    const start = drafted([box('a', 0), box('e', 0)], saved, [], saved);
    // From a b c d e: b and c first, then d, then a at the bottom, then e once nothing it stood on is left.
    const one = took(
      start,
      { element: box('b', 0), after: 'a' },
      { element: box('c', 0), after: 'b' },
    );
    const two = took(one, { element: box('d', 0), after: 'a' });
    const three = took({ ...two, elements: [box('e', 0)] }, { element: box('a', 0), after: null });
    expect(withDraftDiscarded(three).elements.map((e) => e.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    const lost = took(start, { element: box('x', 0), after: 'nowhere' });
    expect(withDraftDiscarded(lost).elements.map((e) => e.id)).toEqual(['a', 'e', 'x']);
  });

  it('says nothing changed once what was taken is back, and never puts it there twice', () => {
    const taken = { element: box('a', 0), after: null };
    const gone = took(drafted([], saved, [], saved), taken);
    expect(draftDiffers(gone)).toBe(true);
    const undone = { ...gone, elements: [box('a', 5)] };
    expect(draftDiffers(undone)).toBe(false);
    // Still on the page though its drawing left the writing: as the saved page had it.
    expect(withDraftDiscarded(undone).elements).toEqual([box('a', 0)]);
    // Put back through the edit, it is the page's own again and not an added one.
    const record = draftHavingMade(gone.draft, ['a', 'new']);
    expect([record.made, record.taken]).toEqual([['new'], undefined]);
    const both = draftHavingTaken(gone.draft, [{ element: box('b', 0), after: null }]);
    expect(draftHavingMade(both, ['a'])).toMatchObject({ taken: [{ element: { id: 'b' } }] });
    expect(draftHavingMade(both, ['a']).made).toBeUndefined();
  });

  it('keeps nothing of an added one taken off again', () => {
    const record = draftHavingMade({ by: 'a', at: 1, base: {} }, ['new']);
    expect(draftHavingTaken(record, [{ element: box('new', 0), after: null }])).toBe(record);
    // Nor of one it holds already, which was kept where the saved page has it.
    const held = draftHavingTaken(record, [{ element: box('a', 0), after: null }]);
    expect(draftHavingTaken(held, [{ element: box('a', 90), after: 'b' }])).toBe(held);
  });

  it('leaves every element as it stands once more was taken than it keeps', () => {
    const many = Array.from({ length: DRAFT_TAKEN_MAX + 1 }, (_, i) => ({
      element: box(`e${i}`, 0),
      after: null,
    }));
    const big = [{ element: box('big', 0, { label: 'x'.repeat(DRAFT_TAKEN_CHARS) }), after: null }];
    for (const gone of [many, big]) {
      const tab = took(drafted([box('copy', 0)], saved, ['copy'], saved), ...gone);
      expect(tab.draft).toEqual({ by: 'Priya', at: 1, base: tab.draft.base, loose: true });
      expect(draftHavingMade(tab.draft, ['more'])).toBe(tab.draft);
      expect(draftHavingTaken(tab.draft, big)).toBe(tab.draft);
      expect(draftDiffers(tab)).toBe(true);
      expect(withDraftDiscarded(tab).elements).toBe(tab.elements);
    }
  });

  it('reads what was taken back defensively', () => {
    const record = { by: 'a', at: 1, base: {} };
    const taken = [{ element: box('a', 0), after: null }];
    expect(parseTabDraft({ ...record, taken, loose: true })).toEqual({
      ...record,
      taken,
      loose: true,
    });
    const bad = [
      null,
      { after: null },
      { element: { id: 1, type: 'shape' }, after: null },
      { element: { id: 'a' }, after: null },
      { element: box('a', 0), after: 3 },
    ];
    expect(parseTabDraft({ ...record, taken: bad, loose: 'yes' })).toEqual(record);
    expect(parseTabDraft({ ...record, taken: 'a' })).toEqual(record);
  });

  it('answers where the saved writing has a drawing the draft moved', () => {
    const was = [...saved, zone('z', 100)];
    const tab = drafted([box('in', 420)], [...saved, para('c', 'More'), zone('z', 400)], [], was);
    expect(elementsAsPlaced(tab)).toMatchObject([{ id: 'in', y: top + 120 }]);
    const plain = page(was, { elements: [box('in', 120)] });
    expect(elementsAsPlaced(plain)).toBe(plain.elements);
  });

  it('names the elements of the drawings a change takes out of the writing', () => {
    const tab = page([...saved, zone('z', 100), zone('y', 400)], {
      elements: [box('in', 120), box('other', 420), box('out', 700)],
    });
    const was = tab.articles!['art-1'] as ArticleFlow;
    const without = (...ids: string[]) => ({
      blocks: was.blocks.filter((b) => !ids.includes(b.id)),
    });
    expect([...zoneMembersLeaving(tab, was, without('z'))]).toEqual(['in']);
    expect([...zoneMembersLeaving(tab, was, without('a'))]).toEqual([]);
    // A drawing not laid out yet has no place to look in.
    const unplaced = { blocks: [...was.blocks, { ...zone('x', 0), at: undefined }] } as ArticleFlow;
    expect([...zoneMembersLeaving(tab, unplaced, was)]).toEqual([]);
  });
});

// docs/specs/030-knowledgebase/editing.md "Edit mode": a draft two people changed at once.
describe('draftWithBoth', () => {
  const draft = (made?: string[], taken?: string[]) => ({
    by: 'a',
    at: 1,
    base: {},
    ...(made ? { made } : {}),
    ...(taken ? { taken: taken.map((id) => ({ element: { id }, at: 0 })) } : {}),
  });
  type D = Parameters<typeof draftWithBoth>[0];
  const both = (theirs: unknown, mine: unknown, was: unknown) =>
    draftWithBoth(theirs as D, mine as D, was as D);

  it('says what each of them added and took off, each once', () => {
    const out = both(draft(['x', 'y']), draft(['y', 'z'], ['gone']), draft());
    expect([...(out!.made ?? [])].sort()).toEqual(['x', 'y', 'z']);
    expect(out!.taken!.map((t) => t.element.id)).toEqual(['gone']);
    expect(both(draft(['x']), draft(), draft())).toEqual(draft(['x']));
    expect(both(draft(), draft(['z']), draft())).toEqual(draft(['z']));
  });

  it('is gone once they ended it, and a new one stands where there was none', () => {
    expect(both(undefined, draft(['z']), draft())).toBeUndefined();
    expect(both(undefined, draft(['z']), undefined)).toEqual(draft(['z']));
  });

  it('undone here, is gone unless they have changed it since', () => {
    expect(both(draft(), undefined, draft())).toBeUndefined();
    expect(both(draft(['x']), undefined, draft())).toEqual(draft(['x']));
  });
});
