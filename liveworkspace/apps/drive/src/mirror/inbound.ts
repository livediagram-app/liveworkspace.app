// Reading Drive (liveworkspace/docs/specs/005-drive/drive.md "One way", "Folders"): its change feed since the last pass,
// for team.ts readBack to put right, and, after a (re)connect, the files the space's sync made earlier.

import { DRIVE_PROP_ORIGIN, DRIVE_PROP_TEAM, planAdoption } from '@liveworkspace/drive';
import { DriveApiError, type DriveChange } from '@liveworkspace/drive/server';
import { driveLog, driveWarn } from '../log';
import type { PassState } from './pass-state';
import { namesNoSpaceIsOurs } from './team';

/** After a (re)connect, the files the service made earlier: recorded instead of made a second time. */
export async function adoptExisting(state: PassState): Promise<number> {
  const { origin } = state.rt.deps;
  const files = await state.rt.drive.listFiles(
    `appProperties has { key='${DRIVE_PROP_ORIGIN}' and value='${origin}' }`,
  );
  // Only this space's own. A My Work sync made before syncs belonged to spaces tagged its files with none (move.ts).
  const untagged = namesNoSpaceIsOurs(state.rt);
  const own = files.filter((f) => {
    const space = f.appProperties[DRIVE_PROP_TEAM];
    return space === undefined ? untagged : space === state.rt.space.id;
  });
  const { adopt, ambiguous } = planAdoption(own, state.snapshot);
  for (const row of adopt) state.record(row);
  if (ambiguous.length > 0) driveWarn('adopt-ambiguous', { items: ambiguous.length });
  driveLog('adopt-existing', { files: files.length, adopted: adopt.length });
  return adopt.length;
}

type InboundRead =
  { changes: DriveChange[]; nextToken: string } | { rejected: true; startToken: string };

/** Every change since `pageToken`, or `rejected` when Drive no longer takes the token. */
export async function readChanges(state: PassState, pageToken: string): Promise<InboundRead> {
  const { drive } = state.rt;
  const changes: DriveChange[] = [];
  let token = pageToken;
  for (;;) {
    let page;
    try {
      page = await drive.listChanges(token);
    } catch (err) {
      if (err instanceof DriveApiError && (err.status === 400 || err.status === 404)) {
        driveWarn('page-token-rejected', { status: err.status });
        return { rejected: true, startToken: await drive.getStartPageToken() };
      }
      throw err;
    }
    changes.push(...page.changes);
    if (page.nextPageToken) token = page.nextPageToken;
    else return { changes, nextToken: page.newStartPageToken ?? token };
  }
}
