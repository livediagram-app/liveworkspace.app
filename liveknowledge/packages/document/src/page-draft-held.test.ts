import { describe, expect, it } from 'vitest';
import {
  actionsToTell,
  asSeeded,
  commentsToTell,
  elementsWithoutWaiting,
  heldElementIds,
  waitsForSave,
  withDraftDiscarded,
  withDraftSaved,
  withWaiting,
  type ArticleFlow,
  type Element,
  type Tab,
} from './index';

// docs/specs/030-knowledgebase/editing.md "Who hears of a comment or an action, and when".

const ANA = 'user_ana';
const BO = 'user_bo';

const words = (note?: string): ArticleFlow => ({
  blocks: [{ id: 'a', type: 'paragraph', runs: [{ text: 'Hi', ...(note ? { note } : {}) }] }],
});
const el = (id: string, more: object = {}, type = 'article-note') =>
  ({ id, type, x: 0, y: 0, width: 32, height: 32, ...more }) as unknown as Element;
const thread = (...comments: object[]) => ({
  commentThread: {
    resolved: false,
    comments: comments.map((c) => ({
      text: 't',
      createdAt: 1,
      authorName: 'N',
      authorColor: '#000',
      ...c,
    })),
  },
});
const action = (more: object = {}) => ({
  action: {
    id: 'x1',
    name: 'Check',
    description: '',
    assignee: { userId: BO, name: 'Bo' },
    teamId: 'team1',
    assignerId: ANA,
    assignerName: 'Ana',
    status: 'open',
    createdAt: 1,
    updatedAt: 1,
    tell: { email: true },
    ...more,
  },
});
const page = (
  elements: Element[],
  saved = words(),
  draft?: ArticleFlow,
  record: object = {},
): Tab =>
  ({
    id: 't1',
    name: 'Page',
    elements,
    pages: [{ id: 'p1', orientation: 'portrait', kind: 'article', flow: 'art-1' }],
    articles: { 'art-1': saved, ...(draft ? { draft } : {}) },
    ...(draft ? { draft: { by: 'Ana', at: 1, base: {}, ...record } } : {}),
  }) as unknown as Tab;

describe('what a draft holds', () => {
  it('is the notes only its writing marks, and what was added while editing', () => {
    const elements = [el('n1'), el('n2'), el('pic', {}, 'image'), el('old', {}, 'image')];
    const tab = page(elements, words('n1'), words('n2'), { made: ['pic'] });
    expect([...heldElementIds(tab)].sort()).toEqual(['n2', 'pic']);
  });

  it('is nothing on a page with no draft, whose elements come back as they are', () => {
    const tab = page([el('n1')], words('n1'));
    expect(heldElementIds(tab).size).toBe(0);
    expect(elementsWithoutWaiting(tab)).toBe(tab.elements);
  });

  it('waits for Save: what is held, and while editing a note no saved writing marks yet', () => {
    const tab = page([el('n1'), el('new'), el('pic', {}, 'image')], words('n1'));
    expect(['n1', 'new', 'pic', 'gone'].map((id) => waitsForSave(tab, id, true))).toEqual([
      false,
      true,
      false,
      false,
    ]);
    expect(waitsForSave(tab, 'new', false)).toBe(false);
    expect(waitsForSave(page([el('n2')], words(), words('n2')), 'n2', false)).toBe(true);
  });
});

// A run of writes by these people, as the api stores them, and what each tells of.
function writing() {
  let stored: Tab | null = null;
  const write = (tab: Tab, by = ANA, agent = false) => {
    const was = stored;
    const next = withWaiting(tab, was, agent ? null : by);
    stored = next;
    return [
      ...commentsToTell(next, was, { id: by, agent }).map(
        (g) => `${g.authorId}${g.agent ? ' (agent)' : ''}: ${g.comments.map((c) => c.id).join()}`,
      ),
      ...actionsToTell(next, was).map((a) => `${a.elementId} to ${a.action.assignee.userId}`),
    ];
  };
  return { write, stored: () => stored! };
}

describe('the comments a save tells of', () => {
  const note = el('n1', thread({ id: 'c1', authorId: ANA }));
  const draft = page([note], words(), words('n1'));
  const before = page([el('n1')], words('n1'));

  it('are none while a draft holds them, and each once it is saved, whoever saves, then none again', () => {
    const { write, stored } = writing();
    expect([write(draft), write(draft, BO)]).toEqual([[], []]);
    expect(elementsWithoutWaiting(stored())).toEqual([el('n1', thread())]);
    expect(write(withDraftSaved(draft), BO)).toEqual([`${ANA}: c1`]);
    expect(JSON.stringify(stored())).not.toContain('waits');
    expect([write(withDraftSaved(draft)), write(draft), write(withDraftSaved(draft))]).toEqual([
      [],
      [],
      [],
    ]);
  });

  it('go when the draft was never stored, and not at all when it is thrown away', () => {
    expect(writing().write(withDraftSaved(draft))).toEqual([`${ANA}: c1`]);
    const { write } = writing();
    write(draft);
    expect(withDraftDiscarded(draft).elements).toEqual([]);
    expect(write(withDraftDiscarded(draft))).toEqual([]);
  });

  it('go at once on what the saved page has, and not again when the saved words alone go and come back', () => {
    const { write, stored } = writing();
    write(before);
    expect(write(page([note], words('n1'), words('n1')))).toEqual([`${ANA}: c1`]);
    // An agent's write takes the words off the saved page under the draft; the Save brings them back.
    expect(write(draft)).toEqual([]);
    expect(elementsWithoutWaiting(stored())).toEqual([note]);
    expect(write(withDraftSaved(draft))).toEqual([]);
  });

  it('are not told of again when Cancel puts back what the draft took off', () => {
    const shape = el('s', thread({ id: 'c1', authorId: ANA }), 'shape');
    const taken = page([], words(), words(), { taken: [{ element: shape, after: null }] });
    const { write } = writing();
    write(taken);
    expect(write(page([shape]))).toEqual([]);
  });

  it('are the writer’s own only, when the save brings them in; an agent’s are an agent’s', () => {
    const both = page([
      el(
        's',
        thread({ id: 'c1', authorId: ANA }, { id: 'c2', authorId: BO }, { id: 'c3' }),
        'shape',
      ),
    ]);
    expect(writing().write(both)).toEqual([`${ANA}: c1`]);
    expect(writing().write(both, ANA, true)).toEqual([`${ANA} (agent): c1`]);
    const held = page(
      [el('n1', thread({ id: 'c1', authorId: BO, ai: true }))],
      words(),
      words('n1'),
    );
    const { write } = writing();
    write(held, BO, true);
    expect(write(withDraftSaved(held))).toEqual([`${BO} (agent): c1`]);
  });

  it('take the server’s word for what waits, never the save’s', () => {
    const { write, stored } = writing();
    const sent = el('n1', thread({ id: 'c1', authorId: ANA, waits: true }));
    expect(write(page([sent], words('n1')))).toEqual([`${ANA}: c1`]);
    expect(JSON.stringify(stored())).not.toContain('waits');
  });

  it('wait for their author’s own save when the room credited them first', () => {
    const at = (c: object, held: boolean) => {
      const on = [el('n1', thread({ id: 'c1', roomCredited: true, ...c }))];
      return held ? page(on, words(), words('n1')) : page(on, words('n1'));
    };
    const { write, stored } = writing();
    expect(write(at({}, true), BO)).toEqual([]);
    expect(elementsWithoutWaiting(stored())).toEqual([el('n1', thread())]);
    expect(write(at({}, false), BO)).toEqual([]);
    expect(write(at({ authorId: ANA }, false))).toEqual([`${ANA}: c1`]);
    const late = writing();
    late.write(at({}, true), BO);
    expect(late.write(at({ authorId: ANA }, true))).toEqual([]);
    expect(late.write(at({ authorId: ANA }, false), BO)).toEqual([`${ANA}: c1`]);
    // One from before author ids is nobody's to announce again.
    const old = writing();
    old.write(page([el('s', thread({ id: 'c1' }), 'shape')]));
    expect(old.write(page([el('s', thread({ id: 'c1', authorId: ANA }), 'shape')]))).toEqual([]);
  });
});

describe('the assignments a save tells of', () => {
  const draftWith = (more?: object) => page([el('n1', action(more))], words(), words('n1'));
  const tellOf = (tab: Tab) => (tab.elements[0] as { action?: { tell?: object } }).action?.tell;

  it('are none in a draft, one at Save, none after, whoever saves', () => {
    const { write, stored } = writing();
    expect(write(draftWith())).toEqual([]);
    expect(elementsWithoutWaiting(stored())).toEqual([el('n1')]);
    expect(write(withDraftSaved(draftWith()), BO)).toEqual([`n1 to ${BO}`]);
    expect(tellOf(stored())).toEqual({ email: true, told: true });
    expect(elementsWithoutWaiting(stored())).toHaveLength(1);
    expect([write(withDraftSaved(draftWith())), write(draftWith())]).toEqual([[], []]);
    expect(elementsWithoutWaiting(stored())).toEqual(stored().elements);
    expect(write(withDraftSaved(draftWith()))).toEqual([]);
    expect(writing().write(withDraftSaved(draftWith()))).toEqual([`n1 to ${BO}`]);
  });

  it('are the last assignee only, and none for one closed, taken away or asked for at once', () => {
    const after = (save: Tab) => {
      const { write } = writing();
      write(draftWith());
      return write(save);
    };
    const cy = { assignee: { userId: 'user_cy', name: 'Cy' } };
    expect(after(withDraftSaved(draftWith(cy)))).toEqual(['n1 to user_cy']);
    expect(after(withDraftSaved(draftWith({ status: 'done' })))).toEqual([]);
    expect(after(withDraftSaved(page([el('n1')], words(), words('n1'))))).toEqual([]);
    expect(after(withDraftSaved(draftWith({ tell: undefined })))).toEqual([]);
    expect(after(withDraftDiscarded(draftWith()))).toEqual([]);
  });

  it('go in nobody’s name but the assigner’s: another’s save, an agent’s or a claim of `told` counts for nothing', () => {
    const { write, stored } = writing();
    expect(write(draftWith(), BO)).toEqual([]);
    expect(tellOf(stored())).toBeUndefined();
    // Saved by somebody else first: the assigner's own save, just behind it, tells.
    expect(write(withDraftSaved(draftWith()), BO)).toEqual([]);
    expect(write(withDraftSaved(draftWith({ tell: { email: false, told: true } })))).toEqual([
      `n1 to ${BO}`,
    ]);
    expect(writing().write(withDraftSaved(draftWith()), ANA, true)).toEqual([]);
    const sent = writing();
    sent.write(draftWith({ tell: { email: true, told: true } }));
    expect(tellOf(sent.stored())).toEqual({ email: true });
  });
});

describe('what a create brings in', () => {
  it('speaks for its maker only, and nothing of it waits', () => {
    const own = page([el('n1', { ...thread({ id: 'c1', authorId: ANA }) })]);
    expect(asSeeded(own, ANA)).toBe(own);
    const held = page(
      [el('n1', { ...thread({ id: 'c1', authorId: BO, waits: true }), ...action() })],
      words(),
      words('n1'),
    );
    expect(JSON.stringify(asSeeded(held, BO))).not.toMatch(/waits|tell/);
    expect(JSON.stringify(asSeeded(held, ANA))).toContain('tell');
  });
});
