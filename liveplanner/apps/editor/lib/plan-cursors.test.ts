import { describe, expect, it } from 'vitest';
import type { Tab } from '@liveplanner/project';
import { planCursorSpace, planHidesCursors } from './plan-cursors';

const tab = (over: Partial<Tab>) => ({ id: 't', name: 'T', elements: [], ...over });

describe('participant cursors on Plan tabs', () => {
  it("are not the canvas's on Board and Sheet tabs and any other Plan tab", () => {
    expect(planHidesCursors(tab({ kind: 'board' }))).toBe(true);
    expect(planHidesCursors(tab({ kind: 'sheet' }))).toBe(true);
    expect(planHidesCursors(tab({ kind: 'form' }))).toBe(true);
    expect(planHidesCursors(tab({}))).toBe(true);
  });

  it('show on a Dashboard, and with no tab', () => {
    expect(planHidesCursors(tab({ kind: 'dashboard' }))).toBe(false);
    expect(planHidesCursors(undefined)).toBe(false);
  });
});

// docs/specs/012-collaboration/README.md "Cursors on board and sheet tabs".
describe('where a tab carries cursors', () => {
  it("rides a Board's or Sheet's page, a Dashboard's canvas, and nothing elsewhere", () => {
    expect(planCursorSpace(tab({ kind: 'board' }))).toBe('content');
    expect(planCursorSpace(tab({ kind: 'sheet' }))).toBe('content');
    expect(planCursorSpace(tab({ kind: 'dashboard' }))).toBe('canvas');
    expect(planCursorSpace(tab({ kind: 'form' }))).toBe('none');
    expect(planCursorSpace(tab({}))).toBe('none');
  });
});
