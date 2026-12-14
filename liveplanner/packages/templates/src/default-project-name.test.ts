import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { isUntitledProjectName } from './legacy-untitled';
import { nameAndNumber, numberedName } from './numbered-names';
import { defaultNameForTemplate, isDefaultProjectName } from './templates';

// docs/specs/007-editor/templates-by-mode.md "The project's name": a new plan is named after its template, never
// "Untitled" before it, numbered when a recent plan already has the name, and a template picked on its first tab names
// it while its name is still a default one.
describe('defaultNameForTemplate', () => {
  it('names a project after its template, without Untitled', () => {
    expect(defaultNameForTemplate('kanban')).toBe('Kanban Board');
    expect(defaultNameForTemplate('blank-spreadsheet')).toBe('Spreadsheet');
  });

  it('leaves a blank, or no template, Untitled plan until its first board or card names it', () => {
    expect(defaultNameForTemplate('blank')).toBe('Untitled plan');
    expect(defaultNameForTemplate(null)).toBe('Untitled plan');
  });
});

describe('isDefaultProjectName', () => {
  it("counts every template's name, numbered or not, and the plain, numbered and legacy untitled", () => {
    for (const name of [
      'Untitled project',
      'Untitled diagram',
      'Untitled plan',
      'Untitled plan 2',
      'Untitled Plan',
      'Untitled Spreadsheet',
      'Untitled Kanban Board',
      'Kanban Board',
      'Kanban Board 2',
      'Spreadsheet 14',
    ])
      expect(isDefaultProjectName(name), name).toBe(true);
  });

  it('never counts a name someone gave it', () => {
    for (const name of [
      'Q3 roadmap',
      'Untitled',
      'untitled kanban board',
      'Untitled Kanban Board 2',
      'Kanban Board 1',
      'Kanban Board 02',
      'Kanban Board two',
      'Q3 roadmap 2',
      '',
    ])
      expect(isDefaultProjectName(name), name).toBe(false);
  });
});

describe('isUntitledProjectName', () => {
  it('counts a numbered Untitled plan, never another name numbered', () => {
    expect(isUntitledProjectName('Untitled plan 3')).toBe(true);
    expect(isUntitledProjectName('Untitled plan 1')).toBe(false);
    expect(isUntitledProjectName('Kanban Board 3')).toBe(false);
  });
});

describe('numbered names', () => {
  it('splits a name from its number', () => {
    expect(nameAndNumber('Sprint Board 3')).toEqual(['Sprint Board', 3]);
    expect(nameAndNumber('Sprint Board')).toEqual(['Sprint Board', 1]);
    expect(nameAndNumber('Sprint')).toEqual(['Sprint', 1]);
    expect(nameAndNumber(' 4')).toEqual([' 4', 1]);
    expect(nameAndNumber('Board ')).toEqual(['Board ', 1]);
    expect(nameAndNumber('Board 1')).toEqual(['Board 1', 1]);
    expect(nameAndNumber('Board 1234567')).toEqual(['Board 1234567', 1]);
  });

  it('takes the first free number, never one a recent plan has', () => {
    expect(numberedName('Sprint Board', [])).toBe('Sprint Board');
    expect(numberedName('Sprint Board', ['Hiring Pipeline'])).toBe('Sprint Board');
    expect(numberedName('Sprint Board', ['Sprint Board'])).toBe('Sprint Board 2');
    expect(numberedName('Sprint Board', ['Sprint Board', 'Sprint Board 2', 'Sprint Board 4'])).toBe(
      'Sprint Board 3',
    );
  });

  it('reads a long worst-case name quickly', () => {
    const long = `${'9'.repeat(50_000)} ${'9'.repeat(50_000)}`;
    expect(cpuMsOf(() => nameAndNumber(long))).toBeLessThan(cpuBudgetMs(50));
    expect(cpuMsOf(() => isDefaultProjectName(`${' '.repeat(50_000)}1`))).toBeLessThan(
      cpuBudgetMs(50),
    );
  });
});
