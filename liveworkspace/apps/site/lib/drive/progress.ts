// The Drive pages' wait screens (liveworkspace/docs/specs/005-drive/drive.md "The wait screens"): the real steps of
// a connect, an open and an import, and what each step shows from where the screen is. Pure, so every state is
// tested; components/drive/DriveProgress.tsx draws them.
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';

/** A step still running after this long says so, with a way back. */
export const DRIVE_SLOW_STEP_MS = 8_000;

/** Which picture a step's disc shows. */
export type StepKey = 'link' | 'google' | 'save' | 'back' | 'read' | 'copy' | 'open';

export type DriveStep = { key: StepKey; name: string; leaving?: string };

/** Where a wait screen is: the step running (`at`, an index) and how it is going. `done`: every step before the last
 *  is done and the last is the page leaving. */
export type WaitAt = { at: number; status: 'run' | 'slow' | 'fail' | 'done' };

export type StepState = 'done' | 'now' | 'slow' | 'fail' | 'next' | 'leaving';

/** Connecting, one set across /drive/connect and /drive/connected. Its last step names the page it goes back to: the
 *  welcome, a team's page (its Google Drive card), or Cloud Sync. */
export function connectSteps(toWelcome: boolean, toTeam = false): readonly DriveStep[] {
  const back = toWelcome ? 'the welcome' : toTeam ? 'the team' : 'Cloud Sync';
  return [
    { key: 'link', name: 'Get a secure link to Google' },
    { key: 'google', name: 'Choose your account and allow access' },
    { key: 'save', name: 'Save the connection' },
    { key: 'back', name: `Back to ${back}`, leaving: `Going back to ${back}` },
  ];
}

/** The steps' indexes, so a page says where it is by name. */
export const CONNECT_AT = { link: 0, google: 1, save: 2, back: 3 } as const;
export const OPEN_AT = { read: 0, open: 1 } as const;
export const IMPORT_AT = { read: 0, copy: 1, open: 2 } as const;

/** Opening: the app is named once the open answer says which. */
export function openSteps(app: AppName | null): readonly DriveStep[] {
  const where = app ?? 'its app';
  return [
    { key: 'read', name: 'Read the file from Google Drive' },
    { key: 'open', name: `Open it in ${where}`, leaving: `Opening it in ${where}` },
  ];
}

/** Importing, after Import as a copy: the read is already done by the open answer. */
export function importSteps(app: AppName): readonly DriveStep[] {
  return [
    { key: 'read', name: 'Read the file from Google Drive' },
    { key: 'copy', name: `Make a copy in ${app}` },
    { key: 'open', name: 'Open the copy', leaving: 'Opening the copy' },
  ];
}

/** Each step's state from where the screen is. */
export function stepStates(count: number, where: WaitAt): StepState[] {
  return Array.from({ length: count }, (_, i) => {
    if (i < where.at) return 'done';
    if (i > where.at) return 'next';
    if (where.status === 'done') return 'leaving';
    return where.status === 'run' ? 'now' : where.status;
  });
}

/** A link or disc's look in the picture: lit once done, running while it runs, faint before it is reached. */
export type Look = 'done' | 'now' | 'slow' | 'fail' | 'next';

/** The app's word for one of its items, lower case ("plan"). */
export function itemNoun(app: AppName): string {
  return APP_ITEMS[app].noun.toLowerCase();
}
