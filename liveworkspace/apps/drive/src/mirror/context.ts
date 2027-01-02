// What a space's sync runs on (liveworkspace/docs/specs/005-drive/drive.md "The service"): its store, its alarm, Google, the
// index, the apps' doors and the clock, all injected, so the Durable Object is a thin shell and the tests run the
// same code on node:sqlite, the fake Google and in-memory stand-ins.

import type { DriveEnvironment } from '@liveworkspace/drive';
import type { DriveClient, GoogleConfig } from '@liveworkspace/drive/server';
import type { AppDoors } from '../app-doors';
import type { IndexApi, SpaceIndex } from '../index-api';
import type { UploadedFiles } from '../uploaded-files';
import type { Rasterise } from '../thumbnail';
import type { SubrequestMeter } from './meter';
import type { MirrorStore } from './store';
import type { TokenSource } from './tokens';

/** The object's alarm: when its next pass runs. */
export interface Scheduler {
  getAlarm(): Promise<number | null>;
  setAlarm(at: number): Promise<void>;
  deleteAlarm(): Promise<void>;
}

export type MirrorDeps = {
  store: MirrorStore;
  scheduler: Scheduler;
  google: GoogleConfig;
  // DRIVE_TOKEN_KEY: seals refresh tokens.
  tokenKey: string;
  // liveworkspace's origin in this environment: the files' lwOrigin.
  origin: string;
  environment: DriveEnvironment;
  index: IndexApi;
  doors: AppDoors;
  files: UploadedFiles;
  rasterise: Rasterise;
  now: () => number;
  // Tests: a meter of another budget, or one to watch. A pass or call otherwise gets DRIVE_PASS_SUBREQUEST_BUDGET.
  newMeter?: () => SubrequestMeter;
};

/** The space a sync copies, and the admin it acts as (who connected it, or who is connecting it now). */
export type SpaceScope = { id: string; adminId: string };

/** A space's sync at work: its deps, its tokens, and its Drive client, index and doors, every request of theirs charged
 *  to `meter` (meter.ts), and a check that it still stands. */
export type Runtime = {
  deps: MirrorDeps;
  // The object's key, `team:<spaceId>` (the sealing's associated data).
  key: string;
  space: SpaceScope;
  tokens: TokenSource;
  meter: SubrequestMeter;
  // Every request asks `guard` first, so none is sent once the sync has stopped.
  drive: DriveClient;
  index: SpaceIndex;
  doors: AppDoors;
  // Throws PassAborted once the sync was stopped or disconnected since this work began.
  guard: () => void;
};

/** The work in hand belongs to a sync that has since stopped. */
export class PassAborted extends Error {
  constructor() {
    super('drive: pass aborted');
    this.name = 'PassAborted';
  }
}
