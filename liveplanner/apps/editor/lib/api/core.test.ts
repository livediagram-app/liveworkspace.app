import { describeApiCore } from '@liveworkspace/editor-suites/api-core-suite';
import { describe, expect, it, vi } from 'vitest';
import { BUILD_ID_HEADER, PROJECT_FORMAT, PROJECT_FORMAT_HEADER } from '@liveplanner/api-schema';
import type { Tab } from '@liveplanner/project';
import * as core from './core';
import * as reporters from './error-report';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-core-suite'));
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeApiCore({
  noun: 'project',
  core,
  confinement: core,
  reporters,
  itemFormat: { number: PROJECT_FORMAT, header: PROJECT_FORMAT_HEADER },
  BUILD_ID_HEADER,
  stampsKind: true,
});

const { tabForWire } = core;

describe('tabForWire: a specialised kind', () => {
  const tab = (over: Partial<Tab> = {}): Tab => ({ id: 't', name: 'T', elements: [], ...over });

  it('keeps a specialised kind', () => {
    expect(tabForWire(tab({ kind: 'board' })).kind).toBe('board');
  });
});
