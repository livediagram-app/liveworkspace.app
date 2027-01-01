// The Drive service as this site's pages call it (liveworkspace/docs/specs/005-drive/drive.md "The service"): `/api/drive` on this
// origin, liveworkspace.app or an app's router, with the person's account token. A guest's token is never
// sent: the service refuses it, so a guest's page asks nothing.
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { createDriveClient, type DriveClient } from '@liveworkspace/drive/client';
import type { ExplorerDriveHost } from '@liveworkspace/explorer';
import { workspaceOrigin } from '../explorer/page-app';
import { workspaceIdentity } from '../explorer/token';
import { ownSpaceOfToken } from '@liveworkspace/index-client/browser';

export const driveClient = createDriveClient({
  getToken: async () => {
    const identity = await workspaceIdentity();
    return identity?.kind === 'account' ? identity.token : null;
  },
});

/** The Explorer's Google Drive (its marks, pills and each space's card), for a signed-in person. */
export const explorerDrive = (): ExplorerDriveHost => ({
  client: driveClient,
  workspaceOrigin: workspaceOrigin(),
  team: driveClient,
});

/** The welcome's Connect step, which offers Google Drive for the person's own space: `myWork` its id, null for a guest. */
export type WelcomeDrive = {
  client: Pick<DriveClient, 'config' | 'teamConnection'>;
  workspaceOrigin: string;
  myWork: () => Promise<string | null>;
};
export const welcomeDrive = (): WelcomeDrive => ({
  client: driveClient,
  workspaceOrigin: workspaceOrigin(),
  myWork: async () => {
    const identity = await workspaceIdentity();
    return identity?.kind === 'account'
      ? (ownSpaceOfToken(identity.token)?.id ?? myWorkId(identity.sub))
      : null;
  },
});
