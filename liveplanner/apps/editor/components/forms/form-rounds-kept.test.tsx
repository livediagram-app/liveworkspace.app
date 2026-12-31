// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { startRound, type FormDefinition } from '@liveplanner/forms';
import type { Item } from '@liveplanner/items';
import type { Tab } from '@liveplanner/project';
import { rebaseLocalEdits } from '@/app/project/[id]/rebase-local-edits';
import { applyRoomOpToTabs } from '@/app/project/[id]/room-op-apply';
import { ItemMeta } from '@/components/plan/ItemPanelLayout';
import {
  historyApplyRemoteOp,
  historyCommit,
  historyRedo,
  historyUndo,
  type History,
} from '@/hooks/canvas/useProjectHistory';
import { mergeImportedTab } from '@/lib/import-merge';
import { responseRoundName } from './response-round';

// An editor's own copy of a form keeps its rounds (docs/specs/030-forms/forms.md "What else meets rounds"): through an
// undo, a peer on an older build, a resync and a rebase; a copy of the form starts with none. And the round on a card.

const FORM: FormDefinition = { v: 1, heading: 'Pulse', sections: [] };
const TWO = startRound(FORM, { now: 5, received: 1, name: 'March' });
const tab = (form: FormDefinition, over: Partial<Tab> = {}): Tab => ({
  id: 'f',
  name: 'Pulse',
  kind: 'form',
  elements: [],
  form,
  ...over,
});
const roundsOf = (tabs: readonly Tab[]) => tabs[0]!.form!.rounds?.length;

afterEach(cleanup);

describe('the rounds this page holds', () => {
  it('stay through an undo and a redo of an edit made before one started', () => {
    const start: History = { past: [], present: [tab(FORM)], future: [] };
    const edited = historyCommit(start, () => [tab({ ...FORM, description: 'Hi' })]);
    const started = { ...edited, present: [tab({ ...TWO, description: 'Hi' })] };
    const undone = historyUndo(started);
    expect(undone.present[0]!.form!.description).toBeUndefined();
    expect(roundsOf(undone.present)).toBe(2);
    expect(roundsOf(historyRedo(undone).present)).toBe(2);
  });

  it('arrive from the room without taking the undo of an earlier edit', () => {
    const start: History = {
      past: [],
      present: [tab({ ...FORM, description: 'Old' })],
      future: [],
    };
    const edited = historyCommit(start, () => [tab({ ...FORM, description: 'New' })]);
    // What the api relays: its whole form, marked as a change to the rounds alone.
    const op = {
      kind: 'tab-meta',
      tabId: 'f',
      patch: { form: { ...TWO, description: 'New' } },
      formRounds: true,
    } as const;
    const started = historyApplyRemoteOp(edited, (tabs) => applyRoomOpToTabs(tabs, op));
    expect(started.present[0]!.form).toMatchObject({ description: 'New', rounds: TWO.rounds });
    const undone = historyUndo(started);
    expect(undone.present[0]!.form).toMatchObject({ description: 'Old', rounds: TWO.rounds });
    expect(historyRedo(undone).present[0]!.form!.description).toBe('New');
  });

  it('stay when a peer on an older build sends the form without them', () => {
    const old = { ...FORM, description: 'Theirs' };
    for (const op of [
      { kind: 'tab-meta', tabId: 'f', patch: { form: old } },
      { kind: 'tab', tabId: 'f', tab: tab(old) },
    ] as const) {
      const [after] = applyRoomOpToTabs([tab(TWO)], op);
      expect(after!.form).toMatchObject({ description: 'Theirs', rounds: TWO.rounds });
    }
    // A round started elsewhere arrives.
    const op = { kind: 'tab-meta', tabId: 'f', patch: { form: TWO } } as const;
    expect(roundsOf(applyRoomOpToTabs([tab(FORM)], op))).toBe(2);
  });

  it('are the server’s when unsaved edits are put on a newer copy', () => {
    const mine = tab({ ...FORM, description: 'Mine' });
    const out = rebaseLocalEdits(tab(TWO), mine, tab(FORM));
    expect(out.form).toMatchObject({ description: 'Mine', rounds: TWO.rounds });
  });

  it('do not come with a form imported from a file', () => {
    const receiving = { id: 'x', name: 'New', elements: [] };
    expect(mergeImportedTab(receiving, tab(TWO)).form!.rounds).toBeUndefined();
  });
});

describe('the round on a response’s card', () => {
  const card = (formRound?: number) =>
    ({
      id: 'c',
      type: 'task',
      createdAt: 5,
      updatedAt: 5,
      fields: { title: 'x', fromForm: 'f:14', ...(formRound ? { formRound } : {}) },
    }) as unknown as Item;

  it('is the form’s name for it, none being the first, and its number when the form is not here', () => {
    expect(responseRoundName(card(2), [tab(TWO)])).toBe('March');
    expect(responseRoundName(card(), [tab(TWO)])).toBe('Round 1');
    expect(responseRoundName(card(2), undefined)).toBe('Round 2');
    expect(responseRoundName(card(), [tab(FORM)])).toBeUndefined();
    expect(responseRoundName(card(9), [tab(TWO)])).toBeUndefined();
    expect(responseRoundName({ fields: {} }, [tab(TWO)])).toBeUndefined();
  });

  it('is said at the foot of Details, and not on a form in no rounds', () => {
    const { rerender } = render(<ItemMeta item={card(2)} now={6} round="March" />);
    expect(screen.getByText(/Form response/).textContent).toBe('Form response #14 · March');
    rerender(<ItemMeta item={card()} now={6} />);
    expect(screen.getByText(/Form response/).textContent).toBe('Form response #14');
  });
});
