import { describe, expect, it } from 'vitest';
import {
  createElementAction,
  createShape,
  type BoxedElement,
  type ElementAction,
} from '@livedocuments/document';
import { actionRowsFromElements, commentRowsFromElements } from './CollaboratePanel';
import { rowsFor } from '@liveworkspace/workbench/components/panels/collaborate/collaborate-model';

// Every action on the tab is a row (docs/specs/012-collaboration/assigned-actions.md §5), read through
// elementActions. The bug this pins: an action completed then reopened never came back.

const mk = (name: string, status: 'open' | 'done' = 'open'): ElementAction => ({
  ...createElementAction({
    name,
    description: '',
    assignee: { userId: 'u', name: 'Sam' },
    teamId: null,
    assigner: { id: 'x', name: 'Priya' },
  }),
  status,
});

const box = (id: string, action: ElementAction): BoxedElement => ({
  ...createShape('square', 0, 0),
  id,
  action,
});

const openNames = (els: BoxedElement[]) =>
  rowsFor('open', 'all', [], actionRowsFromElements(els, null)).map((r) =>
    r.kind === 'action' ? r.action.actionName : null,
  );

describe('actionRowsFromElements', () => {
  it('lists each element’s action, one row each', () => {
    const rows = actionRowsFromElements([box('one', mk('First')), box('two', mk('Second'))], null);
    expect(rows.map((r) => [r.elementId, r.actionName])).toEqual(
      expect.arrayContaining([
        ['one', 'First'],
        ['two', 'Second'],
      ]),
    );
  });

  it('keeps a completed-then-reopened action listed (Open, Resolved, Open)', () => {
    const a = mk('First');
    expect(openNames([box('one', a)])).toEqual(['First']);
    const done = box('one', { ...a, status: 'done' });
    expect(openNames([done])).toEqual([]);
    expect(rowsFor('resolved', 'all', [], actionRowsFromElements([done], null)).length).toBe(1);
    expect(openNames([box('one', { ...a, status: 'open' })])).toEqual(['First']);
  });
});

describe('a margin note’s row (docs/specs/007-editor/article-pages.md "Its name")', () => {
  const note = (id: string, extra: Record<string, unknown>): BoxedElement =>
    ({ id, type: 'article-note', x: 0, y: 0, width: 32, height: 32, ...extra }) as BoxedElement;

  it('is named by the words it is on, never Untitled', () => {
    const thread = {
      resolved: false,
      comments: [
        { id: 'c', text: 'Confirmed?', authorName: 'Olive', authorColor: '#f59e0b', createdAt: 1 },
      ],
    };
    const quotes = new Map([['n1', 'quarter']]);
    const [comment] = commentRowsFromElements([note('n1', { commentThread: thread })], quotes);
    expect(comment!.label).toBe('“quarter”');
    const [action] = actionRowsFromElements([note('n1', { action: mk('Check') })], null, quotes);
    expect(action!.label).toBe('“quarter”');
  });
});
