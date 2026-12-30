import { describeRequestFailure } from '@liveworkspace/api-kit/testing/request-failure-suite';
import { vi } from 'vitest';

// What the worker answers when a request throws (docs/specs/015-api/api.md "When a request fails"): the suite every
// product's api runs, over this one's worker with its identity steps and the folder list mocked.
vi.mock('./auth/accounts', () => ({ getPersonIdentity: async () => null }));
const { resolveApiTokenMock, handleFoldersMock, reportServerEventMock } = vi.hoisted(() => ({
  resolveApiTokenMock: vi.fn(),
  handleFoldersMock: vi.fn(),
  reportServerEventMock: vi.fn(async () => {}),
}));
vi.mock('./db', () => ({ resolveApiToken: resolveApiTokenMock }));
vi.mock('./routes/folders', () => ({ handleFolders: handleFoldersMock }));
vi.mock('./server-telemetry', () => ({
  reportServerEvent: reportServerEventMock,
  telemetryEnabled: () => true,
}));

import { DOCUMENT_FORMAT_HEADER } from '@livedocuments/api-schema';
import worker from './index';

describeRequestFailure({
  worker,
  formatHeader: DOCUMENT_FORMAT_HEADER,
  resolveApiToken: resolveApiTokenMock,
  handleFolders: handleFoldersMock,
  reportServerEvent: reportServerEventMock,
});
