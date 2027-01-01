import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@liveplanner/project';
import { presetSetup, type PlanBoardSetup } from '@liveplanner/items';
import type { FormDefinition } from '@liveplanner/forms';
import { rebaseLocalEdits, rebaseSnapshot } from './rebase-local-edits';

// docs/specs/012-collaboration/resync-without-reload.md "Fault 2": a resync keeps what was not saved yet.
const el = (id: string, x = 0): Element => ({
  id,
  type: 'text',
  x,
  y: 0,
  width: 10,
  height: 10,
  label: id,
});
const tab = (els: Element[], extra: Partial<Tab> = {}): Tab => ({
  id: 't',
  name: 'T',
  elements: els,
  ...extra,
});

describe('rebaseLocalEdits', () => {
  it("puts this editor's unsaved edits on top of the server's copy, keeping the peer's", () => {
    const baseline = tab([el('mine'), el('gone'), el('theirs')]);
    // Offline here: moved one, deleted one, added one.
    const screen = tab([el('mine', 50), el('theirs'), el('new')]);
    // Meanwhile a peer moved theirs and added another.
    const fetched = tab([el('mine'), el('gone'), el('theirs', 9), el('peer')]);
    const out = rebaseLocalEdits(fetched, screen, baseline);
    expect(out.elements.map((e) => [e.id, (e as { x: number }).x])).toEqual([
      ['mine', 50],
      ['theirs', 9],
      ['peer', 0],
      ['new', 0],
    ]);
  });

  it('counts a peer op that made new but equal objects as no edit, and keeps tab fields changed here', () => {
    const baseline = tab([el('a')], { theme: 'ocean' });
    const screen = tab([{ ...el('a') }], { theme: 'forest' });
    const fetched = tab([el('a', 7)], { theme: 'ocean' });
    const out = rebaseLocalEdits(fetched, screen, baseline);
    expect((out.elements[0] as { x: number }).x).toBe(7);
    expect(out.theme).toBe('forest');
  });

  it('is the fetched copy when nothing here is unsaved', () => {
    const baseline = tab([el('a')]);
    const fetched = tab([el('a', 3)]);
    expect(rebaseLocalEdits(fetched, tab([el('a')]), baseline)).toBe(fetched);
  });

  it('keeps the comments a peer added to an element changed here', () => {
    const said = (...ids: string[]) => ({
      commentThread: {
        comments: ids.map((id) => ({
          id,
          text: id,
          authorName: 'Peer',
          authorColor: '#123456',
          createdAt: 1,
        })),
        resolved: false,
      },
    });
    const baseline = tab([{ ...el('a'), ...said('old') }]);
    const screen = tab([{ ...el('a', 50), ...said('old') }]);
    const fetched = tab([{ ...el('a'), ...said('old', 'theirs') }]);
    const [out] = rebaseLocalEdits(fetched, screen, baseline).elements;
    expect(out).toEqual({ ...el('a', 50), ...said('old', 'theirs') });
    // A comment posted here in the gap joins theirs.
    const both = tab([{ ...el('a'), ...said('old', 'mine') }]);
    expect(rebaseLocalEdits(fetched, both, baseline).elements[0]).toEqual({
      ...el('a'),
      ...said('old', 'theirs', 'mine'),
    });
  });

  it('keeps a tab field cleared here cleared, rather than taking the stored one back', () => {
    const baseline = tab([el('a')], { font: 'serif' });
    const out = rebaseLocalEdits(tab([el('a', 4)], { font: 'serif' }), tab([el('a')]), baseline);
    expect('font' in out).toBe(false);
    expect((out.elements[0] as { x: number }).x).toBe(4);
  });

  it('puts a column set up here onto the board a peer set up meanwhile', () => {
    const setup = presetSetup('bug-triage');
    const board = (columns: PlanBoardSetup['columns']): Tab =>
      tab([
        {
          id: 'b',
          type: 'shape',
          shape: 'plan-board',
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          planBoard: { ...setup, columns },
        },
      ]);
    const [first, second, ...rest] = setup.columns;
    const mine = { ...first!, name: 'Mine' };
    const theirs = { ...second!, name: 'Theirs' };
    const out = rebaseLocalEdits(
      board([first!, theirs, ...rest]),
      board([mine, second!, ...rest]),
      board(setup.columns),
    );
    expect(
      (out.elements[0] as { planBoard: PlanBoardSetup }).planBoard.columns.map((c) => c.name),
    ).toEqual(['Mine', 'Theirs', ...rest.map((c) => c.name)]);
  });
});

describe("the tab's vote", () => {
  const vote = (votes: Record<string, string[]>): Tab['vote'] => ({
    active: true,
    revealed: false,
    votesPerPerson: 3,
    round: 'r1',
    votes,
  });

  it('keeps the dots cast on both sides, and stays cleared once a peer cleared it', () => {
    const baseline = tab([el('a')], { vote: vote({ a: ['pat'] }) });
    const screen = tab([el('a')], { vote: vote({ a: ['pat', 'me'] }) });
    const fetched = tab([el('a')], { vote: vote({ a: ['pat', 'sam'] }) });
    expect(rebaseLocalEdits(fetched, screen, baseline).vote?.votes).toEqual({
      a: ['pat', 'sam', 'me'],
    });
    expect(rebaseLocalEdits(tab([el('a')]), screen, baseline).vote).toBeUndefined();
  });
});

// docs/specs/012-collaboration/collab-race-hardening.md "A form's changes travel with what changed": a resync.
describe('a form read back', () => {
  const form = (a: string, b: string, rounds?: number): Tab => ({
    ...tab([]),
    kind: 'form',
    form: {
      v: 1,
      heading: 'F',
      sections: [
        {
          id: 's',
          title: '',
          questions: [
            { id: 'a', type: 'short', prompt: a },
            { id: 'b', type: 'short', prompt: b },
          ],
        },
      ],
      ...(rounds ? { rounds: Array.from({ length: rounds }, (_, i) => ({ name: `R${i}` })) } : {}),
    } satisfies FormDefinition,
  });
  const words = (t: Tab) => t.form!.sections[0]!.questions.map((q) => q.prompt);

  it('takes what was edited here on top, field by field', () => {
    const out = rebaseLocalEdits(form('a', 'theirs', 2), form('mine', 'b'), form('a', 'b'));
    expect(words(out)).toEqual(['mine', 'theirs']);
    expect(out.form!.rounds).toHaveLength(2);
    // The same field: what was typed here and not saved wins, as before.
    expect(words(rebaseLocalEdits(form('theirs', 'b'), form('mine', 'b'), form('a', 'b')))).toEqual(
      ['mine', 'b'],
    );
    // One it cannot match by id goes on whole, as before.
    const odd = { ...form('mine', 'b') };
    odd.form = { ...odd.form!, sections: [...odd.form!.sections, ...odd.form!.sections] };
    expect(rebaseLocalEdits(form('a', 'theirs'), odd, form('a', 'b')).form).toEqual(odd.form);
    // A form made here where the stored tab has none stays.
    expect(rebaseLocalEdits(tab([]), form('mine', 'b'), tab([])).form).toEqual(
      form('mine', 'b').form,
    );
  });

  it('gives an undo snapshot others’ changes, theirs winning', () => {
    // Saved as 'mine' from 'old', then changed by someone else while this editor was away.
    const out = rebaseSnapshot(form('theirs', 'b', 2), form('old', 'was'), form('mine', 'b'));
    expect(words(out)).toEqual(['theirs', 'was']);
    expect(out.form!.rounds).toHaveLength(2);
    expect(words(rebaseSnapshot(form('a', 'b'), form('a', 'b'), undefined))).toEqual(['a', 'b']);
    const plain = tab([], { name: 'N' });
    expect(rebaseSnapshot(plain, tab([]), tab([])).name).toBe('N');
  });
});
