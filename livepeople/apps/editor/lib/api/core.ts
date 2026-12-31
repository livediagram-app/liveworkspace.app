// Every request the editor makes to its own API: the shared client, told this is livepeople. There is no guest: a request
// is a signed-in person's or it carries nobody.
import { BUILD_ID_HEADER, PERSON_FORMAT_HEADER } from '@livepeople/api-schema';
import { createSnapshotFence } from '@liveworkspace/snapshots/client';
import { createApiCore } from '@liveworkspace/workbench/lib/api/core';
import { noteServerBuild, noteServerFormat } from '@liveworkspace/workbench/lib/server-release';
import {
  markReported,
  reportApiError,
  reportApiWarning,
  reportNetworkError,
  reportNoSessionToken,
} from './error-report';

export { API_BASE } from '@liveworkspace/workbench/lib/api/base';
export { ApiError } from '@liveworkspace/workbench/lib/api/api-error';

export const {
  apiFetch,
  apiHeaders,
  apiDelete,
  currentBearer,
  expectOk,
  expectOkOrNull,
  expectOkVoid,
  getLastKnownToken,
  readCachedSharePassword,
  registerTokenProvider,
  setTokenProvider,
  writeCachedSharePassword,
} = createApiCore({
  readGuestToken: () => null,
  report: {
    apiError: reportApiError,
    apiWarning: reportApiWarning,
    networkError: reportNetworkError,
    noSessionToken: reportNoSessionToken,
    markReported,
  },
  // The API asks the index itself, so a grant is never held here.
  withGrant: async (_base, _input, init) => init,
  noteResponse: (res) => {
    noteServerFormat(res.headers.get(PERSON_FORMAT_HEADER));
    noteServerBuild(res.headers.get(BUILD_ID_HEADER));
  },
  fence: createSnapshotFence('persons'),
  sharePasswordCachePrefix: 'livepeople:share-password:',
});
