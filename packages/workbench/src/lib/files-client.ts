// The Explorer's files (liveworkspace/docs/specs/006-media/files.md), reached on this site's own origin under the previews
// its router already forwards, with the person's own Bearer: the account's access token when signed in, else the guest's.
import { createFilesClient, type FilesClient } from '@liveworkspace/files/client';
import { workbench } from '../bindings';

export const filesClient: FilesClient = createFilesClient({
  getToken: () => workbench.api.currentBearer(),
});
