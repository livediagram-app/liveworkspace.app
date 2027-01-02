'use client';

// Files in the editor's Explorer panel (liveworkspace/docs/specs/004-index/one-explorer.md "Files"): added and opened over the
// app as the person, through this app's own router. A file's page is liveworkspace.app's; here it opens over the editor and
// the address never changes.

import { useMemo } from 'react';
import { explorerPath } from '@liveworkspace/explorer';
import { filesOfSpaceView, filesOrigin, type FilesHost } from '@liveworkspace/explorer/files';
import { workbench } from '../../bindings';
import { API_BASE } from '../../lib/api/base';
import { useAuthHrefs } from '../../components/chrome/auth-routes';

const getToken = () => workbench.api.currentBearer();
const BASE_URL = `${API_BASE}/previews/files`;

/** What the panel needs to add and open files. `signedIn`: undefined until the session is known. */
export function useExplorerFiles(signedIn: boolean | undefined): FilesHost {
  const { signInHref } = useAuthHrefs();
  return useMemo(
    () => ({ getToken, baseUrl: BASE_URL, signedIn, signInHref }),
    [signedIn, signInHref],
  );
}

/** The uploads panel's Manage Files: the space's files in the whole Explorer, in a tab of its own, so what is open here stays. */
export function manageFiles(teamId: string | null): void {
  window.open(`${filesOrigin()}${explorerPath(filesOfSpaceView(teamId))}`, '_blank', 'noopener');
}

/** The editor's tab bar, for the uploads panel to stand on. */
export const EDITOR_UPLOADS_FLOOR = '3rem';
