import { describeApiCore } from '@liveworkspace/editor-suites/api-core-suite';
import { vi } from 'vitest';
import {
  BUILD_ID_HEADER,
  DOCUMENT_FORMAT,
  DOCUMENT_FORMAT_HEADER,
} from '@livedocuments/api-schema';
import * as core from './core';
import * as reporters from './error-report';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-core-suite'));
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeApiCore({
  noun: 'document',
  core,
  confinement: core,
  reporters,
  itemFormat: { number: DOCUMENT_FORMAT, header: DOCUMENT_FORMAT_HEADER },
  BUILD_ID_HEADER,
  stampsKind: false,
});
