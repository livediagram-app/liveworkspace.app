import { describeApiCore } from '@liveworkspace/editor-suites/api-core-suite';
import { vi } from 'vitest';
import { BUILD_ID_HEADER, SITE_FORMAT, SITE_FORMAT_HEADER } from '@livesites/api-schema';
import * as core from './core';
import * as reporters from './error-report';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-core-suite'));
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeApiCore({
  noun: 'site',
  core,
  confinement: core,
  reporters,
  itemFormat: { number: SITE_FORMAT, header: SITE_FORMAT_HEADER },
  BUILD_ID_HEADER,
  stampsKind: true,
});
