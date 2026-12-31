// The Drive state the drive tests hand the marks, the sync icon and the pills, for one space (My Work, `my_user_me`) or
// several.
import type { DriveMark, DriveSpaceRun, DriveSpaceState, DriveSyncState } from './sync-state';

export const ME = 'user_me';
export const MY_WORK = `my_${ME}`;

export type SpaceOver = Partial<Omit<DriveSpaceState, 'run'>> & {
  run?: Partial<Omit<DriveSpaceRun, 'byId'>> | null;
  marks?: DriveMark[];
};

export function spaceState({ run, marks = [], ...over }: SpaceOver = {}): DriveSpaceState {
  return {
    space: MY_WORK,
    connectedBy: { name: 'Sam', you: true },
    paused: Boolean(run?.reason),
    run:
      run === null
        ? null
        : {
            status: 'ok',
            reason: null,
            byId: new Map(marks.map((m) => [m.id, m])),
            syncing: false,
            nextPassAt: null,
            lastSyncedAt: null,
            pending: [],
            pendingTotal: 0,
            ...run,
          },
    ...over,
  };
}

export const stateOf = (...spaces: SpaceOver[]): DriveSyncState => ({
  spaces: new Map(spaces.map(spaceState).map((s) => [s.space, s])),
});
