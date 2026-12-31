import { describeApiCore } from '@liveworkspace/editor-suites/api-core-suite';
import { describe, expect, it, vi } from 'vitest';
import { BUILD_ID_HEADER, DOCUMENT_FORMAT, DOCUMENT_FORMAT_HEADER } from '@livehuddle/api-schema';
import type { Tab } from '@livehuddle/document';
import * as core from './core';
import * as reporters from './error-report';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-core-suite'));
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeApiCore({
  noun: 'document',
  core,

  reporters,
  itemFormat: { number: DOCUMENT_FORMAT, header: DOCUMENT_FORMAT_HEADER },
  BUILD_ID_HEADER,
  stampsKind: true,
});

const { tabForWire } = core;

describe('tabForWire: a specialised kind', () => {
  const tab = (over: Partial<Tab> = {}): Tab => ({ id: 't', name: 'T', elements: [], ...over });

  it('stamps the ordinary kind over one this product does not have', () => {
    const foreign = { ...tab(), kind: 'event-storming' } as unknown as Tab;
    expect(tabForWire(foreign).kind).toBe('diagram');
  });
});
