import { describe, expect, it } from 'vitest';
import {
  CONNECT_AT,
  DRIVE_SLOW_STEP_MS,
  IMPORT_AT,
  OPEN_AT,
  connectSteps,
  importSteps,
  itemNoun,
  openSteps,
  stepStates,
} from './progress';

// The wait screens' steps (liveworkspace/docs/specs/005-drive/drive.md "The wait screens").
const names = (steps: readonly { name: string }[]) => steps.map((s) => s.name);

describe('the wait screens’ steps', () => {
  it('connects in four steps, the last naming where it goes back to', () => {
    expect(names(connectSteps(false))).toEqual([
      'Get a secure link to Google',
      'Choose your account and allow access',
      'Save the connection',
      'Back to Cloud Sync',
    ]);
    expect(connectSteps(true)[CONNECT_AT.back]).toMatchObject({
      name: 'Back to the welcome',
      leaving: 'Going back to the welcome',
    });
    // A team's Connect goes back to the team's page (drive.md "A team's mirror").
    expect(connectSteps(false, true)[CONNECT_AT.back]).toMatchObject({
      name: 'Back to the team',
      leaving: 'Going back to the team',
    });
  });

  it('opens in two, naming the app once the answer does', () => {
    expect(names(openSteps(null))).toEqual([
      'Read the file from Google Drive',
      'Open it in its app',
    ]);
    expect(openSteps('liveplanner')[OPEN_AT.open]).toMatchObject({
      name: 'Open it in liveplanner',
      leaving: 'Opening it in liveplanner',
    });
  });

  it('imports in three, the copy made in the file’s app', () => {
    expect(names(importSteps('livediagram'))).toEqual([
      'Read the file from Google Drive',
      'Make a copy in livediagram',
      'Open the copy',
    ]);
    expect(IMPORT_AT.copy).toBe(1);
  });

  it('names an app’s item in lower case', () => {
    expect(itemNoun('liveplanner')).toBe('plan');
  });

  it('is slow after 8 s', () => {
    expect(DRIVE_SLOW_STEP_MS).toBe(8000);
  });
});

describe('stepStates', () => {
  it('ticks each step before the one running and leaves the rest to come', () => {
    expect(stepStates(4, { at: 2, status: 'run' })).toEqual(['done', 'done', 'now', 'next']);
  });

  it('says the running step is slow, or failed', () => {
    expect(stepStates(3, { at: 1, status: 'slow' })).toEqual(['done', 'slow', 'next']);
    expect(stepStates(3, { at: 0, status: 'fail' })).toEqual(['fail', 'next', 'next']);
  });

  it('shows the last step as the page leaving once done', () => {
    expect(stepStates(2, { at: 1, status: 'done' })).toEqual(['done', 'leaving']);
  });
});
