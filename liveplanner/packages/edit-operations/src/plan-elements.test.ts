import { describe, expect, it } from 'vitest';
import { PLAN_COLUMN_NAME_MAX, PLAN_TITLE_MAX } from '@liveplanner/project';
import {
  PLAN_ELEMENT_ABOUT,
  planBoardCapIssue,
  planElementIssue,
  planSheetIssue,
} from './plan-elements';

// docs/specs/024-agents/edit-operations.md "A board's caps hold for agents".
describe('planBoardCapIssue', () => {
  const board = (planBoard: unknown) => ({ type: 'shape', shape: 'plan-board', planBoard });

  it('names a title over its cap, then a column name over its cap', () => {
    expect(planBoardCapIssue(board({ title: 'y'.repeat(PLAN_TITLE_MAX + 1) }))).toEqual({
      field: 'planBoard',
      rule: `a board title is at most ${PLAN_TITLE_MAX} characters`,
    });
    const long = { id: 'c1', status: 'todo', name: 'z'.repeat(PLAN_COLUMN_NAME_MAX + 1) };
    expect(planBoardCapIssue(board({ title: 'Launch', columns: [long] }))).toEqual({
      field: 'planBoard',
      rule: `a column name is at most ${PLAN_COLUMN_NAME_MAX} characters`,
    });
  });

  it('passes anything at its caps, and leaves every other shape to the set-up checks', () => {
    const name = 'z'.repeat(PLAN_COLUMN_NAME_MAX);
    expect(
      planBoardCapIssue(
        board({
          title: 'y'.repeat(PLAN_TITLE_MAX),
          columns: [{ name }, null, 'todo', { name: 3 }],
        }),
      ),
    ).toBeNull();
    expect(planBoardCapIssue(board({ title: 7, columns: 'todo' }))).toBeNull();
    expect(planBoardCapIssue(board(null))).toBeNull();
    expect(planBoardCapIssue({ type: 'shape', shape: 'plan-view' })).toBeNull();
    expect(planBoardCapIssue(null)).toBeNull();
  });
});

// docs/specs/029-sheets/sheet-store.md "A Sheet element always names its sheet".
describe('planSheetIssue', () => {
  const sheet = { type: 'shape', shape: 'plan-sheet', x: 0, y: 0, width: 960, height: 560 };

  it('refuses a plan-sheet with no planSheet or an empty sheet id, naming add_sheet and the template', () => {
    for (const planSheet of [undefined, null, 'sheet0001', {}, { sheetId: '' }, { sheetId: 7 }]) {
      const issue = planElementIssue({ ...sheet, planSheet });
      expect(issue).toMatch(/^a plan-sheet frames one of the plan's sheets: it needs "planSheet"/);
      expect(issue).toContain('add_sheet');
      expect(issue).toContain('blank-spreadsheet template');
    }
  });

  it('passes a plan-sheet that names its sheet', () => {
    expect(planElementIssue({ ...sheet, planSheet: { sheetId: 'sheet0001' } })).toBeNull();
    expect(planSheetIssue({ sheetId: 'sheet0001', start: 'blank-spreadsheet' })).toBeNull();
  });

  it('says in the schema that a plan-sheet must name its sheet', () => {
    expect(PLAN_ELEMENT_ABOUT['plan-sheet']).toMatch(/must name as planSheet \{ sheetId \}/);
    expect(PLAN_ELEMENT_ABOUT['plan-sheet']).toContain('add_sheet');
  });
});
