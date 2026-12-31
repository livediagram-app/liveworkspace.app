import { describeApiCore } from '@liveworkspace/editor-suites/api-core-suite';
import { vi } from 'vitest';
import { BUILD_ID_HEADER, DESIGN_FORMAT, DESIGN_FORMAT_HEADER } from '@livedesign/api-schema';
import * as core from './core';
import * as reporters from './error-report';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-core-suite'));
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeApiCore({
  noun: 'design',
  core,
  confinement: core,
  reporters,
  itemFormat: { number: DESIGN_FORMAT, header: DESIGN_FORMAT_HEADER },
  BUILD_ID_HEADER,
  stampsKind: true,
});
