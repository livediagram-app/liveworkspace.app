import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addQuestion,
  deleteQuestion,
  moveQuestion,
  patchForm,
  startRound,
  updateQuestion,
  type FormDefinition,
} from '@liveplanner/forms';
import { formPatch, type Tab } from '@liveplanner/project';
import type { RoomOp } from '@liveplanner/api-schema';
import {
  historyApplyRemoteOp,
  historyCommit,
  historyRedo,
  historyTick,
  historyUndo,
  type History,
} from '@/hooks/canvas/useProjectHistory';
import { applyRoomOpToTabs } from './room-op-apply';
import { receiveRoomOp } from './room-op-receive';
import {
  baselineAfterSave,
  closeSaveWindow,
  createRemoteOpJournal,
  foldRemoteOpIntoBaseline,
  openSaveWindow,
  type SaveBaselineRefs,
} from './save-baseline';
import { prepareTabSave, saveTabAndRelay, type SaveRoom } from './tab-save-flow';
import { createOwnElementWrites } from './own-element-writes';
import type { RoomConnectionOptions } from './useRoomConnection.types';

// docs/specs/012-collaboration/collab-race-hardening.md "A form's changes travel with what changed": editors on one
// form, each with its own screen, undo history, save baseline and held writes, through one room that orders and relays
// every op, each op taken by the real receiver (receiveRoomOp).

const FORM: FormDefinition = {
  v: 1,
  heading: 'Pulse',
  sections: [
    {
      id: 's1',
      title: '',
      questions: [
        { id: 'q1', type: 'short', prompt: 'Name' },
        { id: 'q2', type: 'single', prompt: 'Team', options: ['Red', 'Blue', 'Green'] },
        { id: 'q3', type: 'paragraph', prompt: 'Why' },
      ],
    },
    { id: 's2', title: 'More', questions: [{ id: 'q4', type: 'number', prompt: 'Age' }] },
  ],
};

const SHEET = { tabId: 'sheet', sheetId: 'sh1', columns: { '#': 'A', at: 'B', q1: 'C' } };

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const settle = async () => {
  for (let i = 0; i < 20; i += 1) await tick();
};

function world(form: FormDefinition = FORM) {
  let stored: Tab = { id: 'f', name: 'Pulse', kind: 'form', elements: [], form };
  const sent: { from: string; op: RoomOp }[] = [];
  const clients: { name: string; receive: (op: RoomOp) => void }[] = [];
  const toRoom = (from: string, op: RoomOp): Promise<void> =>
    new Promise((resolve) =>
      setTimeout(() => {
        const wire = JSON.parse(JSON.stringify(op)) as RoomOp;
        sent.push({ from, op: wire });
        for (const c of clients) if (c.name !== from) setTimeout(() => c.receive(wire), 0);
        setTimeout(resolve, 0);
      }, 0),
    );

  // `old`: an editor loaded before forms travelled with what changed. It sends the whole form and takes a whole one.
  function join(name: string, { old = false } = {}) {
    let history: History = { past: [], present: [structuredClone(stored)], future: [] };
    const refs: SaveBaselineRefs = {
      tabs: { current: [structuredClone(stored)] },
      name: { current: 'Plan' },
      journal: { current: createRemoteOpJournal() },
    };
    const writes = createOwnElementWrites();
    const asSent = (op: RoomOp): RoomOp => {
      if (!old || op.kind !== 'tab-meta') return op;
      const { formPatch: _new, ...rest } = op;
      return rest;
    };
    const room: SaveRoom = {
      send: (msg) => {
        if (msg.kind === 'op') void toRoom(name, asSent(msg.op));
      },
      sequence: (op) => toRoom(name, asSent(op)).then(() => true),
    };
    const applyRemoteOp = (apply: (tabs: Tab[]) => Tab[]) => {
      history = historyApplyRemoteOp(history, apply);
    };
    const opts = {
      markSeen: () => {},
      saveBaseline: refs,
      ownWrites: writes,
      countAppliedOp: () => {},
      applyRemoteOp,
      loadedTabIdsRef: { current: new Set(['f']) },
    } as unknown as RoomConnectionOptions;
    clients.push({
      name,
      receive: (op) => {
        if (old) {
          const plain = asSent(op);
          applyRemoteOp((tabs) => applyRoomOpToTabs(tabs, plain));
          foldRemoteOpIntoBaseline(refs, plain);
          return;
        }
        receiveRoomOp(name, op, {} as never, opts, { current: new Map() });
      },
    });
    const on = (change: (f: FormDefinition) => FormDefinition) => (tabs: Tab[]) =>
      tabs.map((t) => ({ ...t, form: change(t.form!) }));
    const client = {
      form: () => history.present[0]!.form!,
      prompt: (id: string) => prompts(history.present[0]!.form!)[id],
      edit: (change: (f: FormDefinition) => FormDefinition) => {
        history = historyCommit(history, on(change));
      },
      quietly: (change: (f: FormDefinition) => FormDefinition) => {
        history = historyTick(history, on(change));
      },
      undo: () => (history = historyUndo(history)),
      redo: () => (history = historyRedo(history)),
      save: async () => {
        const tab = history.present[0]!;
        const mark = openSaveWindow(refs.journal.current);
        const before = refs.tabs.current[0]!;
        await saveTabAndRelay(
          before,
          tab,
          () => room,
          () => {
            stored = tab;
            return Promise.resolve(stored);
          },
          prepareTabSave(before, tab, writes),
        );
        refs.tabs.current = baselineAfterSave(refs.journal.current, mark, [tab], 'Plan').tabs;
        closeSaveWindow(refs.journal.current);
      },
      // One change made, saved, and seen by everyone.
      change: async (change: (f: FormDefinition) => FormDefinition) => {
        client.edit(change);
        await client.save();
        await settle();
      },
      undoAndSave: async () => {
        client.undo();
        await client.save();
        await settle();
      },
      redoAndSave: async () => {
        client.redo();
        await client.save();
        await settle();
      },
    };
    return client;
  }
  return {
    join,
    sent,
    storedForm: () => stored.form!,
    // An op the api relays.
    system: async (op: RoomOp) => {
      await toRoom('system', op);
      await settle();
    },
  };
}

const prompts = (f: FormDefinition) =>
  Object.fromEntries(f.sections.flatMap((s) => s.questions.map((q) => [q.id, q.prompt])));
const reword = (id: string, prompt: string) => (f: FormDefinition) =>
  updateQuestion(f, id, { prompt });

beforeEach(() => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
});

const everywhere = (w: ReturnType<typeof world>, ...people: { form: () => FormDefinition }[]) => [
  ...people.map((c) => c.form()),
  w.storedForm(),
];
const optionsOf = (f: FormDefinition) =>
  f.sections[0]!.questions.find((q) => q.id === 'q2')!.options;
const order = (f: FormDefinition) =>
  f.sections.map((x) => x.questions.map((q) => q.id).join(' ')).join(' | ');

describe('two people on one form', () => {
  it('undo and redo take back and bring back only your own edit', async () => {
    const w = world();
    const ana = w.join('ana');
    const ben = w.join('ben');
    await ana.change(reword('q1', 'Full Name'));
    await ben.change(reword('q3', 'Why now'));
    await ana.undoAndSave();
    for (const f of everywhere(w, ana, ben))
      expect(prompts(f)).toMatchObject({ q1: 'Name', q3: 'Why now' });
    // What the undo sent is the undone part alone.
    expect(w.sent.at(-1)).toMatchObject({
      from: 'ana',
      op: { formPatch: { questions: { q1: { set: { prompt: 'Name' } } } } },
    });
    await ben.change(reword('q3', 'Why ever'));
    await ana.redoAndSave();
    for (const f of everywhere(w, ana, ben))
      expect(prompts(f)).toMatchObject({ q1: 'Full Name', q3: 'Why ever' });
    // And Ben's still takes back Ben's.
    await ben.undoAndSave();
    for (const f of everywhere(w, ana, ben))
      expect(prompts(f)).toMatchObject({ q1: 'Full Name', q3: 'Why now' });
  });

  it('on the same question, undo never brings back an old copy of the other’s change', async () => {
    const w = world();
    const ana = w.join('ana');
    const ben = w.join('ben');
    await ana.change((f) => updateQuestion(f, 'q1', { prompt: 'Full Name', help: 'As written' }));
    await ben.change(reword('q1', 'Your Name'));
    await ana.undoAndSave();
    for (const f of everywhere(w, ana, ben)) {
      expect(f.sections[0]!.questions[0]).toEqual({ id: 'q1', type: 'short', prompt: 'Your Name' });
    }
  });

  it('on the options of one question, each keeps the other’s', async () => {
    const w = world();
    const ana = w.join('ana');
    const ben = w.join('ben');
    const set = (options: string[]) => (f: FormDefinition) => updateQuestion(f, 'q2', { options });
    await ana.change(set(['Rouge', 'Blue', 'Green']));
    await ben.change(set(['Rouge', 'Blue', 'Green', 'Pink']));
    await ana.undoAndSave();
    for (const f of everywhere(w, ana, ben))
      expect(optionsOf(f)).toEqual(['Red', 'Blue', 'Green', 'Pink']);
    await ana.redoAndSave();
    // The same option worded again by Ben stays Ben's.
    await ben.change(set(['Rose', 'Blue', 'Green', 'Pink']));
    await ana.undoAndSave();
    for (const f of everywhere(w, ana, ben))
      expect(optionsOf(f)).toEqual(['Rose', 'Blue', 'Green', 'Pink']);
  });

  it('on added, removed and moved questions, and the form’s settings', async () => {
    const w = world();
    const ana = w.join('ana');
    const ben = w.join('ben');
    await ana.change((f) => addQuestion(f, 'short', 'q1', () => 'qa').form);
    await ben.change((f) => addQuestion(f, 'short', 'qa', () => 'qb').form);
    await ana.undoAndSave();
    for (const f of everywhere(w, ana, ben)) expect(order(f)).toBe('q1 qb q2 q3 | q4');

    await ana.change((f) => moveQuestion(f, 'q3', -1));
    await ben.change((f) => moveQuestion(f, 'q1', 1));
    await ana.undoAndSave();
    for (const f of everywhere(w, ana, ben)) expect(order(f)).toBe('qb q1 q2 q3 | q4');

    await ana.change((f) => deleteQuestion(f, 'q4'));
    await ben.change((f) => patchForm(f, { limit: 5, description: 'Hello' }));
    await ana.undoAndSave();
    for (const f of everywhere(w, ana, ben)) {
      expect(order(f)).toBe('qb q1 q2 q3 | q4');
      expect(f).toMatchObject({ limit: 5, description: 'Hello' });
    }
  });

  it('changes made at the same moment both land, and the same field ends the same everywhere', async () => {
    const w = world();
    const ana = w.join('ana');
    const ben = w.join('ben');
    ana.edit((f) => reword('q1', 'A')(reword('q3', 'From Ana')(f)));
    ben.edit((f) => reword('q1', 'B')(reword('q4', 'From Ben')(f)));
    await Promise.all([ana.save(), ben.save()]);
    await settle();
    expect(ana.form()).toEqual(ben.form());
    expect(prompts(ana.form())).toMatchObject({ q3: 'From Ana', q4: 'From Ben' });
  });

  it('keeps what you have not saved yet when someone else’s change arrives', async () => {
    const w = world();
    const ana = w.join('ana');
    const ben = w.join('ben');
    ana.edit(reword('q1', 'Typing'));
    await ben.change(reword('q3', 'Why now'));
    expect(prompts(ana.form())).toMatchObject({ q1: 'Typing', q3: 'Why now' });
    await ana.save();
    await settle();
    for (const f of everywhere(w, ana, ben))
      expect(prompts(f)).toMatchObject({ q1: 'Typing', q3: 'Why now' });
  });
});

describe('an agent or the api', () => {
  const agentForm = reword('q3', 'Why now')(reword('q1', 'Full Name')(FORM));
  it.each(['new', 'older'])('from a %s api, leaves your undo your own edit', async (age) => {
    const w = world();
    const ana = w.join('ana');
    await ana.change(reword('q1', 'Full Name'));
    const patch = formPatch(ana.form(), agentForm)!;
    await w.system({
      kind: 'tab-meta',
      tabId: 'f',
      patch: { form: agentForm },
      ...(age === 'new' ? { formPatch: patch } : {}),
    });
    await ana.undoAndSave();
    expect(prompts(ana.form())).toMatchObject({ q1: 'Name', q3: 'Why now' });
    ana.redo();
    expect(prompts(ana.form())).toMatchObject({ q1: 'Full Name', q3: 'Why now' });
  });
});

describe('an older editor beside newer ones', () => {
  it('is sent a whole form it can use, and its own lands as a change', async () => {
    const w = world();
    const ana = w.join('ana');
    const old = w.join('old', { old: true });
    await ana.change(reword('q1', 'Full Name'));
    expect(prompts(old.form())).toMatchObject({ q1: 'Full Name' });
    await old.change(reword('q3', 'Why now'));
    expect(w.sent.at(-1)!.op).not.toHaveProperty('formPatch');
    await ana.undoAndSave();
    for (const f of everywhere(w, ana, old))
      expect(prompts(f)).toMatchObject({ q1: 'Name', q3: 'Why now' });
  });

  it('that knows nothing of rounds takes none away', async () => {
    const w = world(startRound(FORM, { now: 5, received: 1 }));
    const ana = w.join('ana');
    const { rounds: _r, ...without } = reword('q3', 'Why now')(ana.form());
    await w.system({ kind: 'tab-meta', tabId: 'f', patch: { form: without } });
    expect(prompts(ana.form())['q3']).toBe('Why now');
    expect(ana.form().rounds).toHaveLength(2);
  });

  it('or a form that cannot be compared is taken whole', async () => {
    const w = world();
    const ana = w.join('ana');
    const twice = { ...FORM, sections: [FORM.sections[1]!, FORM.sections[1]!] };
    await w.system({ kind: 'tab-meta', tabId: 'f', patch: { form: twice } });
    expect(ana.form()).toEqual(twice);
  });
});

describe('what no undo takes back', () => {
  it('a survey round, from an api that says what changed or one that says only formRounds', async () => {
    for (const says of ['formPatch', 'formRounds'] as const) {
      const w = world();
      const ana = w.join('ana');
      await ana.change(reword('q1', 'Full Name'));
      const next = startRound(ana.form(), { now: 5, received: 1, name: 'March' });
      await w.system({
        kind: 'tab-meta',
        tabId: 'f',
        patch: { form: next },
        ...(says === 'formPatch'
          ? { formPatch: formPatch(ana.form(), next)! }
          : { formRounds: true as const }),
      });
      await ana.undoAndSave();
      expect(prompts(ana.form())['q1']).toBe('Name');
      for (const f of everywhere(w, ana)) expect(f.rounds).toEqual(next.rounds);
      await ana.redoAndSave();
      expect(ana.form().rounds).toEqual(next.rounds);
    }
  });

  it('the columns the form remembers in its sheet', async () => {
    const w = world({ ...FORM, sheet: SHEET });
    const ana = w.join('ana');
    const ben = w.join('ben');
    await ana.change((f) => addQuestion(f, 'short', 'q1', () => 'qa').form);
    // The builder finds a column by itself, with no step; Ben's finds another.
    const remember = (key: string, col: string) => (f: FormDefinition) => ({
      ...f,
      sheet: { ...f.sheet!, columns: { ...f.sheet!.columns, [key]: col } },
    });
    ana.quietly(remember('q2', 'D'));
    await ana.save();
    await settle();
    ben.quietly(remember('q3', 'E'));
    await ben.save();
    await settle();
    await ana.undoAndSave();
    for (const f of everywhere(w, ana, ben)) {
      expect(order(f)).toBe('q1 q2 q3 | q4');
      expect(f.sheet!.columns).toEqual({ ...SHEET.columns, q2: 'D', q3: 'E' });
    }
    // Another sheet's are its own.
    await ana.change((f) => patchForm(f, { sheet: { tabId: 'sheet', sheetId: 'sh2' } }));
    await ana.undoAndSave();
    expect(ana.form().sheet).toMatchObject({ sheetId: 'sh1', columns: { q2: 'D' } });
  });
});
